import {packTimelines,verifyTimelines,restoreTimelines,hasTimeline} from './timeline-recovery.mjs'
import {packQuality,verifyQuality,restoreQuality} from './quality-recovery.mjs'
import {packProduction,verifyProduction,restoreProduction} from './video-recovery.mjs'
import {packBoards,restoreBoards,lastSeq} from './board-store.mjs'
import {bundle,restoreLibrary} from './images.mjs'
import fs from 'node:fs'
import {DatabaseSync,backup} from 'node:sqlite'
import {randomUUID as uid} from 'node:crypto'
import {db,one,all,run,tx,now} from './database.mjs'
import {local,hash,mkdir,copy,digest,target,exists,clip} from './storage.mjs'
import {check} from './errors.mjs'
import {current,init,commit,detail} from './repository.mjs'
import {validate} from './validators.mjs'
export async function databaseBackup(){
 mkdir('data/backups')
 const file='data/backups/'+uid()+'.sqlite'
 await backup(db,local(file))
 const snapshot=new DatabaseSync(local(file),{readOnly:true})
 try{
  check(snapshot.prepare('PRAGMA integrity_check').get().integrity_check==='ok'&&!snapshot.prepare('PRAGMA foreign_key_check').get(),'Database sao lưu bị lỗi.')
 }finally{snapshot.close()}
 const sha=digest(file)
 fs.writeFileSync(local(file+'.sha256'),sha,{flag:'wx'})
 return {file,sha}
}
const folder=(project,id)=>'storage/'+project+'/backups/'+id
export function snapshots(id){
 return all('SELECT id,project,rev,created,checksum,library_seq,board_seq FROM project_snapshots WHERE project=? ORDER BY rowid DESC',id)
}
export function snapshot(b,media){
 const p=current(b,false),id=uid(),dir=folder(p.id,id)
 const seq=one('SELECT max(seq) n FROM library_versions WHERE project=?',p.id).n||0
 const boardSeq=lastSeq(p.id)
 let checksum=null,qualityState=null,timelineState=null
 if(media){
  mkdir(dir)
  const files=all("SELECT path FROM assets WHERE project=? AND path LIKE '%.mp4'", p.id).map(({path},i)=>{
   check(exists(path),'Thiếu video '+path)
   const name=i+'.mp4',sha=digest(path)
   copy(path,dir+'/'+name)
   check(sha===digest(dir+'/'+name),'Bản sao media không khớp.')
   return {path,name,sha}
  })
  const scripts=all('SELECT rev,created,doc FROM scripts WHERE project=? ORDER BY rev',p.id)
  const jobs=all('SELECT * FROM generation_jobs WHERE project=?',p.id)
  const attempts=all('SELECT a.* FROM generation_attempts a JOIN generation_jobs j ON j.id=a.job WHERE j.project=?',p.id)
  const textUsage=all('SELECT * FROM usage_logs WHERE project=? AND job IS NULL',p.id)
  const data=JSON.stringify({schema:1,timeline:packTimelines(p.id,dir),quality:packQuality(p.id,dir),production:packProduction(p.id,dir),boards:packBoards(p.id,boardSeq),library:bundle(p.id,seq,dir),project:p,files,scripts,jobs,attempts,textUsage})
  fs.writeFileSync(local(dir+'/manifest.json'),data,{flag:'wx',flush:true})
  checksum=hash(data)
  fs.writeFileSync(local(dir+'/manifest.sha256'),checksum,{flag:'wx'})
 }
 if(!media&&one('SELECT 1 FROM quality_runs WHERE project=? UNION SELECT 1 FROM quality_presets WHERE project=?',p.id,p.id))qualityState=JSON.stringify({quality:packQuality(p.id),production:packProduction(p.id)})
 if(!media&&hasTimeline(p.id))timelineState=JSON.stringify({timeline:packTimelines(p.id),production:qualityState?null:packProduction(p.id)})
 run('INSERT INTO project_snapshots(id,project,rev,created,checksum,library_seq,board_seq,quality_state,timeline_state) VALUES(?,?,?,?,?,?,?,?,?)',id,p.id,p.rev,now(),checksum,seq,boardSeq,qualityState,timelineState)
 return {id,checksum,dir:media?dir:null}
}
export function restore(b){
 const snap=one('SELECT * FROM project_snapshots WHERE project=? AND id=?',b.id,b.snapshot)
 check(snap,'Không có bản sao.')
 return restoreSnapshot(b,snap)
}
// Offline only. The operator supplies a SHA-256 retained outside the database.
export function offline(id,snapshot,checksum){
 check([id,snapshot].every(v=>/^[a-f0-9-]{36}$/.test(v))&&/^[a-f0-9]{64}$/.test(checksum))
 return restoreSnapshot({id},{id:snapshot,checksum})
}
export function duplicateLibrary(p){
 return restoreSnapshot({id:p.id},{rev:p.rev,created:now(),duplicate:true})
}
function restoreSnapshot(b,snap){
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
  if(snap.duplicate){production=packProduction(b.id);quality=packQuality(b.id);timeline=packTimelines(b.id)}
  else if(snap.quality_state)({production,quality}=JSON.parse(snap.quality_state))
  if(snap.timeline_state){const saved=JSON.parse(snap.timeline_state);timeline=saved.timeline;production=production||saved.production}
  boards=packBoards(b.id,snap.board_seq)
  library=bundle(b.id,snap.library_seq)
  scripts=all('SELECT doc,created FROM scripts WHERE project=? AND rev<=? ORDER BY rev',b.id,snap.rev)
  textUsage=all('SELECT * FROM usage_logs WHERE project=? AND job IS NULL AND rev<=? AND created<=?',b.id,snap.rev,snap.created)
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
  restoreLibrary(library,null,mediaDir)
  return {verified:true,count:files.length+(library?.files.length||0)+videoCount}
 }
 return tx(()=>{
  const name=JSON.parse(scripts.at(-1).doc).title+(snap.duplicate?' • Bản sao':' • Phục hồi')
  const id=init(name),paths=new Map(),versions=new Map()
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
   const p=commit(id,doc,{time:row.created})
   p.shots.forEach((s,i)=>versions.set(old[i],s.version))
  }
  restoreLibrary(library,id,mediaDir)
  restoreBoards(id,boards)
  const mapped=restoreProduction(production,id,mediaDir)
  restoreQuality(quality,id,mediaDir,mapped)
  restoreTimelines(timeline,id,mediaDir,mapped)
  for(const r of textUsage){
   run(`INSERT INTO usage_logs(id,project,rev,operation,step,provider,model,status,input_tokens,output_tokens,total_tokens,cost,estimate,elapsed_ms,created,meta)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,uid(),id,r.rev,r.operation,r.step,r.provider,r.model,r.status==='GENERATING'?'UNKNOWN':r.status,
    r.input_tokens,r.output_tokens,r.total_tokens,r.cost,r.estimate,r.elapsed_ms,r.created,JSON.stringify({...JSON.parse(r.meta||'{}'),copiedFrom:r.id}))
  }
  commit(id,{...detail(id),title:name})
  return detail(id)
 })
}

