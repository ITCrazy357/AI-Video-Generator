import fs from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {all,one,run,tx,now} from './database.mjs'
import {read} from './repository.mjs'
import {check,PublicError} from './errors.mjs'
import {local,clip,copy,mkdir} from './storage.mjs'
import {capabilities} from './video-providers.mjs'
import {canonical,makePlan,boardChoices,preferences,checkedPreferences,isOutdated,importRow,json} from './video-plan.mjs'
import {batchRow,batchAction,createBatch,jobAction,readTake,takeRow,unpack} from './video-queue.mjs'
import {fileOK,uuid,directory,upload,inputPath,inspectVideo,renderImages,normalize,concatVideo,proxyVideo} from './video-media.mjs'
import {signalProject} from './project-events.mjs'
import {shotPackage,suggestMapping} from './video-package.mjs'

const supported=['mp4','mov','webm','mkv','avi']
const maxBytes=512*1024*1024
export async function receiveVideo(id,req){
 const p=await read(id)
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 let name
 try{name=decodeURIComponent(req.headers['x-file-name']||'')}catch{throw new PublicError('Tên tệp không hợp lệ.')}
 check(name.length>0&&name.length<=250&&!/[\\/\x00-\x1f]/.test(name),'Tên tệp không hợp lệ.')
 const bytes=Number(req.headers['content-length']),ext=name.split('.').at(-1).toLowerCase()
 check(!bytes||bytes<=maxBytes,'Video tối đa 512 MiB.',413)
 check(supported.includes(ext),'Chọn MP4, MOV, WEBM, MKV hoặc AVI.')
 return storeImport(id,name,ext,file=>upload(req,file,maxBytes))
}
export async function storeImport(id,name,ext,write){
 const key=uid(),file=inputPath(id,key,ext)
 let meta
 try{
  mkdir(directory(id)+'/imports')
  await write(file)
  meta=await inspectVideo(file,{quality:true})
 }catch(error){
  fs.rmSync(local(file),{force:true})
  throw new PublicError(error.message)
 }
 const rows=await all('SELECT * FROM video_imports WHERE project=?',id)
 const existing=rows.find(row=>JSON.parse(row.meta).sha===meta.sha&&fileOK(row.file))
 if(existing&&existing.name===name){
  fs.rmSync(local(file),{force:true});return {...existing,meta:JSON.parse(existing.meta)}
 }
 await run('INSERT INTO video_imports VALUES(?,?,?,?,?,?)',key,id,now(),name,file,json(meta))
 signalProject(id)
 return await importRow(id,key)
}
const summaries=async id=>await all(`SELECT b.id,b.board,b.version,b.state,b.created, count(j.id) total,
 count(CASE WHEN j.status='COMPLETED' THEN 1 END) completed,
 count(CASE WHEN j.status='FAILED' THEN 1 END) failed,
 count(CASE WHEN j.status='UNKNOWN' THEN 1 END) unknown
 FROM generation_batches b LEFT JOIN generation_jobs j ON j.batch=b.id
 WHERE b.project=? GROUP BY b.id ORDER BY b.created DESC LIMIT 100`,id)
async function queueState(b){
 const batch=b.batch?await batchRow(b.id,b.batch):null
 check(!b.batch||batch,'Không tìm thấy batch.',404)
 const jobs=batch?await all(`SELECT id,shot,provider,model,status,created,updated,error,cost,retries,priority,stage,progress,dependency_take
 FROM generation_jobs WHERE batch=? ORDER BY rowid`,batch.id):[]
 const takes=b.board?(await all('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? ORDER BY created DESC',b.id,b.board,b.version)).map(readTake):[]
 const picked=new Map(takes.filter(t=>t.selected).map(t=>[t.shot,{...t,doc:json(t.doc)}]))
 for(const take of takes){
  take.outdated=isOutdated({...take,doc:json(take.doc)},null,picked)
  take.available=fileOK(take.doc.trimmed)
  delete take.doc.prompt
  delete take.doc.assets
 }
 return {batches:await summaries(b.id),batch:batch&&{id:batch.id,state:batch.state,created:batch.created},jobs,takes,
  costs:await one("SELECT count(*) AS operations,coalesce(sum(cost),0) AS total FROM usage_logs WHERE project=? AND step='production-video' AND json_extract(meta,'$.copiedFrom') IS NULL",b.id)}
}
async function review(b){
 const row=await takeRow(b.id,b.take)
 check(row,'Không tìm thấy take.',404)
 await tx(async ()=>{
  if(b.action==='select'){
   check(!row.archived&&fileOK(JSON.parse(row.doc).trimmed),'Take đã lưu trữ hoặc thiếu tệp.')
   await run('UPDATE video_versions SET selected=0 WHERE project=? AND board=? AND version=? AND shot=?',row.project,row.board,row.version,row.shot)
   await run('UPDATE video_versions SET selected=1 WHERE id=?',row.id)
  }else if(b.action==='archive')await run('UPDATE video_versions SET archived=1,selected=0 WHERE id=?',row.id)
  else if(b.action==='restore')await run('UPDATE video_versions SET archived=0 WHERE id=?',row.id)
  else if(b.action==='approve'){
   check(!row.archived&&fileOK(JSON.parse(row.doc).trimmed),'Take không còn khả dụng.')
   await run('UPDATE video_versions SET approved=? WHERE id=?',b.value===false?0:1,row.id)
  }else if(b.action==='favorite')await run('UPDATE video_versions SET favorite=? WHERE id=?',b.value===false?0:1,row.id)
  else if(b.action==='notes'){
   check(typeof b.notes==='string'&&b.notes.length<=2000&&!/sk-[\w-]{6,}/i.test(b.notes))
   await run('UPDATE video_versions SET notes=? WHERE id=?',b.notes,row.id)
  }else check(false)
 })
 signalProject(b.id)
 return {ok:true}
}
const exportBusy=new Set()
async function assembly(b,{signal,outputId,publish}={}){
 const m=await canonical(b.id,b.board,b.version)
 const versions=await all('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? AND selected=1 AND archived=0',b.id,b.board,b.version)
 const picked=new Map(versions.map(t=>[t.shot,t]))
 check(!b.shots||Array.isArray(b.shots)&&b.shots.every(id=>m.shots.some(s=>s.id===id)),'Danh sách shot xuất không hợp lệ.')
 const shots=m.shots.filter(s=>!b.shots||b.shots.includes(s.id)).map(s=>{
  const row=picked.get(s.id),take=row&&readTake(row),d=take?.doc
  const outdated=row&&isOutdated(row,m,picked),missing=!d||!fileOK(d.trimmed)
  return {scene:s.scene,shot:s.id,number:s.number,frames:s.frames,take:take?.id||null,source:missing?null:d.trimmed,
   trimIn:d?.timing.trimIn??s.timing.trimIn,trimOut:d?.timing.trimOut??s.timing.trimOut,fps:m.output.fps,
   width:d?.processed.width??null,height:d?.processed.height??null,duration:s.frames/m.output.fps,
   audio:d?.processed.audio??null,transition:s.continuity,approval:!!take?.approved,
   validation:missing?'MISSING':outdated?'OUTDATED':'VALIDATED',wantsPlaceholder:missing&&b.placeholder===true}
 })
 const report={schemaVersion:'1.0',projectId:b.id,storyboardId:b.board,storyboardVersion:b.version,sceneOrder:m.scenes.map(s=>s.sceneId),
  shots,contentReady:m.contentReady,missing:shots.filter(s=>s.validation==='MISSING').map(s=>s.shot),
  processingRequirements:['H.264 yuv420p, AAC stereo 48 kHz, CFR']}
 if(b.op==='assembly')return report
 const {roughQuality}=await import('./quality.mjs')
 const qc=await roughQuality(b.id,shots)
 check(!qc.length||b.confirmQuality===true,'Có '+qc.length+' shot đã kiểm tra nhưng chưa đủ điều kiện duyệt. Xác nhận xuất bản nháp.',409)
 report.qualityWarnings=qc
 check(shots.length,'Chọn shot để ghép.')
 check(m.contentReady,'Storyboard cần được cập nhật hoặc duyệt lại.')
 check(shots.every(s=>s.validation!=='OUTDATED'),'Có take phụ thuộc đã cũ. Chọn lại take phù hợp.')
 check(!report.missing.length||b.placeholder===true,'Còn thiếu '+report.missing.length+' shot. Bật placeholder nếu cần xem nháp.')
 check(!exportBusy.has(b.id)&&exportBusy.size<2,'Đang chạy một lượt xuất khác.',409)
 exportBusy.add(b.id)
 const dir=directory(b.id)+'/exports',temporary=[]
 try{
  const fps=m.output.fps,h=shots.find(s=>s.height)?.height||288,[x,y]=m.output.ratio.split(':').map(Number)
  const width=Math.round(h*x/y/2)*2
  const clips=[]
  for(const s of shots){
   let file=s.source
   if(!file||s.width!==width||s.height!==h){
    const cfg={width,height:h,fps,frames:s.frames,generation:s.frames,trimIn:0,speed:1,hold:false,fit:'pad',effect:'static'}
    if(!file){
     file=dir+'/'+uid()+'.mp4';temporary.push(file)
     await renderImages(file,cfg,[],{name:'PLACEHOLDER',scene:m.scenes.findIndex(x=>x.sceneId===s.scene)+1,shot:s.number},{signal})
    }
    const normalized=dir+'/'+uid()+'.mp4';temporary.push(normalized)
    await normalize(file,normalized,cfg,await inspectVideo(file,{signal}),{signal})
    file=normalized
   }
   clips.push({file,frames:s.frames})
  }
  const result=await concatVideo(b.id,clips,{frames:shots.reduce((n,s)=>n+s.frames,0),width,height:h,fps},{signal,outputId,publish})
  return {...result,report}
 }finally{
  for(const path of temporary)fs.rmSync(local(path),{force:true})
  exportBusy.delete(b.id)
 }
}
export async function production(b,client,internal){
 const p=await read(b.id)
 if(b.op==='overview')return {id:b.id,title:p.title,boards:await boardChoices(b.id),...await queueState(b),preferences:await preferences(b.id),
  imports:(await all('SELECT * FROM video_imports WHERE project=? ORDER BY created DESC LIMIT 1000',b.id)).map(r=>({...r,meta:JSON.parse(r.meta)})),
  media:(await all("SELECT id,path FROM assets WHERE project=? AND path LIKE '%.mp4'",b.id)).filter(x=>clip.test(x.path)),
  capabilities:capabilities()}
 if(b.op==='state')return await queueState(b)
 if(b.op==='log'){
  const j=await one('SELECT * FROM generation_jobs WHERE batch IS NOT NULL AND project=? AND id=?',b.id,b.job)
  check(j,'Không có job.',404)
  return {job:j,attempts:await all('SELECT kind,created,result FROM generation_attempts WHERE job=? ORDER BY id',j.id)}
 }
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 if(b.op==='plan')return await makePlan(b)
 if(b.op==='create')return await createBatch(b,client)
 if(b.op==='batch')return await batchAction(b)
 if(b.op==='job')return await jobAction(b)
 if(b.op==='review')return await review(b)
 if(b.op==='preferences'){
  const prefs=checkedPreferences(b.value)
  await run('INSERT INTO production_preferences VALUES(?,?) ON CONFLICT(project) DO UPDATE SET doc=excluded.doc',b.id,json(prefs))
  return prefs
 }
 if(b.op==='adopt'){
  const source=(await one('SELECT path FROM assets WHERE project=? AND id=?',b.id,b.asset))?.path
  check(source&&clip.test(source),'Video không thuộc dự án.')
  return storeImport(b.id,source.split('/').at(-1),'mp4',async file=>{
   const {mkdir}=await import('./storage.mjs')
   mkdir(directory(b.id)+'/imports');copy(source,file)
  })
 }
 if(b.op==='package'||b.op==='mapping'){
  const plan=await makePlan(b)
  if(b.op==='package')return shotPackage(plan.manifest,b.shots,Object.fromEntries(plan.items.map(x=>[x.shot,x])))
  check(Array.isArray(b.imports)&&b.imports.length<=1000,'Danh sách video không hợp lệ.')
  const items=await Promise.all(b.imports.map(id=>importRow(b.id,id)))
  check(items.every(Boolean),'Video không thuộc dự án.')
  return suggestMapping(plan.manifest,items)
 }
 if(b.op==='assembly'||b.op==='rough')return assembly(b,internal)
 if(b.op==='proxy'){
  const take=await takeRow(b.id,b.take)
  check(take,'Không có take.',404)
  const d=JSON.parse(take.doc)
  const dir=d.trimmed.slice(0,d.trimmed.lastIndexOf('/')),file=dir+'/proxy.mp4'
  if(!fileOK(file))await proxyVideo(d.trimmed,file)
  return {file}
 }
 check(false,'Thao tác sản xuất không hợp lệ.')
}
