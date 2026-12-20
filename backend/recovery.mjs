import {packTimelines,verifyTimelines,restoreTimelines,hasTimeline} from './timeline-recovery.mjs'
import {packQuality,verifyQuality,restoreQuality} from './quality-recovery.mjs'
import {packProduction,verifyProduction,restoreProduction} from './video-recovery.mjs'
import {packBoards,restoreBoards,lastSeq} from './board-store.mjs'
import {bundle,restoreLibrary} from './images.mjs'
import fs from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {databaseDriver,sqliteBackup,one,all,run,tx,now} from './database.mjs'
import {local,hash,mkdir,copy,digest,target,exists,clip} from './storage.mjs'
import {check} from './errors.mjs'
import {current,init,commit,detail} from './repository.mjs'
import {validate} from './validators.mjs'
export async function databaseBackup(){
 check(databaseDriver==='sqlite','Dùng pg_dump để sao lưu PostgreSQL.',409)
 mkdir('data/backups')
 const file='data/backups/'+uid()+'.sqlite'
 await sqliteBackup(local(file))
 const sha=digest(file)
 fs.writeFileSync(local(file+'.sha256'),sha,{flag:'wx'})
 return {file,sha}
}
const folder=(project,id)=>'storage/'+project+'/backups/'+id
export async function snapshots(id){
 return await all('SELECT id,project,rev,created,checksum,library_seq,board_seq FROM project_snapshots WHERE project=? ORDER BY rowid DESC',id)
}
export function snapshot(b,media){return tx(()=>captureSnapshot(b,media))}
async function captureSnapshot(b,media){
 const p=await current(b,false),id=uid(),dir=folder(p.id,id)
 const seq=(await one('SELECT max(seq) n FROM library_versions WHERE project=?',p.id)).n||0
 const boardSeq=await lastSeq(p.id)
 let checksum=null,qualityState=null,timelineState=null
 if(media){
  mkdir(dir)
  const files=(await all("SELECT path FROM assets WHERE project=? AND path LIKE '%.mp4'", p.id)).map(({path},i)=>{
   check(exists(path),'Thiếu video '+path)
   const name=i+'.mp4',sha=digest(path)
   copy(path,dir+'/'+name)
   check(sha===digest(dir+'/'+name),'Bản sao media không khớp.')
   return {path,name,sha}
  })
  const scripts=await all('SELECT rev,created,doc FROM scripts WHERE project=? ORDER BY rev',p.id)
  const jobs=await all('SELECT * FROM generation_jobs WHERE project=?',p.id)
  const attempts=await all('SELECT a.* FROM generation_attempts a JOIN generation_jobs j ON j.id=a.job WHERE j.project=?',p.id)
  const textUsage=await all('SELECT * FROM usage_logs WHERE project=? AND job IS NULL',p.id)
  const data=JSON.stringify({schema:1,timeline:await packTimelines(p.id,dir),quality:await packQuality(p.id,dir),production:await packProduction(p.id,dir),boards:await packBoards(p.id,boardSeq),library:await bundle(p.id,seq,dir),project:p,files,scripts,jobs,attempts,textUsage})
  fs.writeFileSync(local(dir+'/manifest.json'),data,{flag:'wx',flush:true})
  checksum=hash(data)
  fs.writeFileSync(local(dir+'/manifest.sha256'),checksum,{flag:'wx'})
 }
 if(!media&&await one('SELECT 1 FROM quality_runs WHERE project=? UNION SELECT 1 FROM quality_presets WHERE project=?',p.id,p.id))qualityState=JSON.stringify({quality:await packQuality(p.id),production:await packProduction(p.id)})
 if(!media&&await hasTimeline(p.id))timelineState=JSON.stringify({timeline:await packTimelines(p.id),production:qualityState?null:await packProduction(p.id)})
 await run('INSERT INTO project_snapshots(id,project,rev,created,checksum,library_seq,board_seq,quality_state,timeline_state) VALUES(?,?,?,?,?,?,?,?,?)',id,p.id,p.rev,now(),checksum,seq,boardSeq,qualityState,timelineState)
 return {id,checksum,dir:media?dir:null}
}
export async function restore(b){
 const snap=await one('SELECT * FROM project_snapshots WHERE project=? AND id=?',b.id,b.snapshot)
 check(snap,'Không có bản sao.')
 return await restoreSnapshot(b,snap)
}
// Offline only. The operator supplies a SHA-256 retained outside the database.
export async function offline(id,snapshot,checksum){
 check([id,snapshot].every(v=>/^[a-f0-9-]{36}$/.test(v))&&/^[a-f0-9]{64}$/.test(checksum))
 return await restoreSnapshot({id},{id:snapshot,checksum})
}
export async function duplicateLibrary(p){
 return await restoreSnapshot({id:p.id},{rev:p.rev,created:now(),duplicate:true})
}
async function restoreSnapshot(b,snap){
 const dir=folder(b.id,snap.id)
 let boards,library,scripts,files,production,quality,timeline,textUsage=[]
 if(snap.checksum){
  const data=fs.readFileSync(local(dir+'/manifest.json'))
  check(hash(data)===snap.checksum,'Metadata không khớp.')
  const bundle=JSON.parse(data)
  check(bundle.schema===1&&bundle.project.id===b.id&&bundle.scripts.length===(snap.rev??bundle.project.rev))
  production=bundle.production;quality=bundle.quality;timeline=bundle.timeline
  boards=bundle.boards
  library=bundle.library
  scripts=bundle.scripts;files=bundle.files
  textUsage=bundle.textUsage||[]
  const paths=new Set(files.map(f=>f.path))
  check(files.every((f,i)=>f.name===i+'.mp4'&&/^[a-f0-9]{64}$/.test(f.sha)))
  for(const row of scripts){
   const doc=validate(JSON.parse(row.doc))
   check([doc.final,...doc.shots.map(s=>s.file)].every(f=>!f||paths.has(f)),'Thiếu mục media trong bản sao.')
  }
 }else{
  if(snap.duplicate){production=await packProduction(b.id);quality=await packQuality(b.id);timeline=await packTimelines(b.id)}
  else if(snap.quality_state)({production,quality}=JSON.parse(snap.quality_state))
  if(snap.timeline_state){const saved=JSON.parse(snap.timeline_state);timeline=saved.timeline;production=production||saved.production}
  boards=await packBoards(b.id,snap.board_seq)
  library=await bundle(b.id,snap.library_seq)
  scripts=await all('SELECT doc,created FROM scripts WHERE project=? AND rev<=? ORDER BY rev',b.id,snap.rev)
  textUsage=await all('SELECT * FROM usage_logs WHERE project=? AND job IS NULL AND rev<=? AND created<=?',b.id,snap.rev,snap.created)
  const paths=new Set()
  for(const {doc} of scripts){
   const p=JSON.parse(doc)
   for(const f of [p.final,...p.shots.map(s=>s.file)])if(f)paths.add(f)
  }
  files=[...paths].map(path=>({path}))
 }
 for(const f of files){
  check(clip.test(f.path))
  const source=f.name?dir+'/'+f.name:f.path
  check(fs.existsSync(local(source))&&(!f.sha||digest(source)===f.sha),'Thiếu hoặc hỏng media '+f.path)
 }
 const mediaDir=snap.checksum?dir:null
 const videoCount=verifyProduction(production,mediaDir,b.id)+verifyQuality(quality,mediaDir,b.id)+verifyTimelines(timeline,mediaDir,b.id)
 if(b.verify){
  await restoreLibrary(library,null,mediaDir)
  return {verified:true,count:files.length+(library?.files.length||0)+videoCount}
 }
 return await tx(async ()=>{
  const name=JSON.parse(scripts.at(-1).doc).title+(snap.duplicate?' • Bản sao':' • Phục hồi')
  const id=await init(name),paths=new Map(),versions=new Map()
  for(const f of files){
   const dst=target(id,f.path.includes('/exports/')?'exports':'videos')
   copy(f.name?dir+'/'+f.name:f.path,dst)
   if(f.sha)check(digest(dst)===f.sha,'Sao chép lỗi.')
   paths.set(f.path,dst)
  }
  for(const row of scripts){
   const doc=JSON.parse(row.doc)
   validate(doc)
   doc.final=paths.get(doc.final)
   const old=doc.shots.map(s=>s.version)
   for(const s of doc.shots){s.file=paths.get(s.file);s.version=versions.get(s.version)}
   const p=await commit(id,doc,{time:row.created})
   p.shots.forEach((s,i)=>versions.set(old[i],s.version))
  }
  await restoreLibrary(library,id,mediaDir)
  await restoreBoards(id,boards)
  const mapped=await restoreProduction(production,id,mediaDir)
  await restoreQuality(quality,id,mediaDir,mapped)
  const mediaIds=await restoreTimelines(timeline,id,mediaDir,mapped)
  const project=await detail(id)
  if(project.story){
   const d=project.story
   const ref=key=>key?(mediaIds?.get(key)||mapped?.ids.get(key)||null):null
   delete d.run
   d.voices=d.voices.map(ref).filter(Boolean)
   d.music=ref(d.music)
   for(const scene of d.scenes){
    scene.image=ref(scene.image)
    scene.pictures=(scene.pictures||[]).map(ref).filter(Boolean)
    scene.refs=scene.refs.map(ref).filter(Boolean)
    if(!scene.image)scene.accepted=false
    for(const q of scene.shots){
     q.video=ref(q.video)
     q.takes=(q.takes||[]).map(ref).filter(Boolean)
     if(!q.video)q.approved=false
    }
   }
  }
  for(const r of textUsage){
   await run(`INSERT INTO usage_logs(id,project,rev,operation,step,provider,model,status,input_tokens,output_tokens,total_tokens,cost,estimate,elapsed_ms,created,meta)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,uid(),id,r.rev,r.operation,r.step,r.provider,r.model,r.status==='GENERATING'?'UNKNOWN':r.status,
    r.input_tokens,r.output_tokens,r.total_tokens,r.cost,r.estimate,r.elapsed_ms,r.created,JSON.stringify({...JSON.parse(r.meta||'{}'),copiedFrom:r.id}))
  }
  await commit(id,{...project,title:name})
  return await detail(id)
 })
}

