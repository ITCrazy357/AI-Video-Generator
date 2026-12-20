import fs from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {randomUUID as uid} from 'node:crypto'
import {all,one,run,tx,now,databaseContention} from './database.mjs'
import {local} from './storage.mjs'
import {check,PublicError} from './errors.mjs'
import {signalProject} from './project-events.mjs'
import {watchHeartbeat,MAX_MEDIA_WORKERS,leaseExpiry as expiry,workersBusy,timelineBusy,wakeWorker,watchWorker,drainWorker} from './worker-runtime.mjs'
import {guard} from './access.mjs'
import {config} from './config.mjs'
import {adapters,cloudModes} from './video-providers.mjs'
import {fileOK,takeDir,normalize,derivatives,inspectVideo,sha256} from './video-media.mjs'
import {makePlan,hash,json,importRow,selectedTake,preferences} from './video-plan.mjs'

export const pack=value=>gzipSync(json(value))
export const unpack=value=>JSON.parse(gunzipSync(value))
const live=['VALIDATING','RUNNING','DOWNLOADING','VERIFYING','PROCESSING','CANCEL_REQUESTED']
const runnable=['PENDING','WAITING_DEPENDENCY','READY']
const runningSql=live.map(x=>"'"+x+"'").join(',')
const readySql=runnable.map(x=>"'"+x+"'").join(',')
const workers=new Map(),pendingResumes=new Set(),tasks=new Set()
let stopping=false
export const batchRow=async (project,id)=>await one('SELECT * FROM generation_batches WHERE project=? AND id=?',project,id)
const jobRow=async (project,id)=>await one('SELECT * FROM generation_jobs WHERE project=? AND id=? AND batch IS NOT NULL',project,id)
export const takeRow=async (project,id)=>await one('SELECT * FROM video_versions WHERE project=? AND id=?',project,id)
export const projectActive=async id=>await one("SELECT 1 FROM generation_jobs WHERE project=? AND batch IS NOT NULL AND status IN ("+runningSql+','+readySql+") LIMIT 1",id)
export const readTake=row=>({...row,doc:JSON.parse(row.doc)})
const transitions={
 VALIDATING:['RUNNING','DOWNLOADING','VERIFYING','PROCESSING','COMPLETED','FAILED','UNKNOWN','CANCELLED'],
 RUNNING:['DOWNLOADING','FAILED','UNKNOWN','CANCELLED'],
 DOWNLOADING:['VERIFYING','FAILED','CANCELLED'],
 VERIFYING:['PROCESSING','FAILED','CANCELLED'],
 PROCESSING:['COMPLETED','FAILED','CANCELLED'],
 CANCEL_REQUESTED:['CANCELLED']
}
async function attempt(job,kind,result='STARTED'){
 return (await run('INSERT INTO generation_attempts(job,kind,created,result) VALUES(?,?,?,?)',job,kind,now(),result)).lastInsertRowid
}
const endAttempt=async (id,result)=>await run("UPDATE generation_attempts SET result=? WHERE id=? AND result='STARTED'",result,id)
async function updateJob(j,state,stage,error=null){
 const current=await jobRow(j.project,j.id)
 check(current?.lease===j.lease,'Lease đã hết.')
 check(transitions[current.status]?.includes(state),'Trạng thái tác vụ đã đổi.')
 return await run('UPDATE generation_jobs SET status=?,stage=?,updated=?,error=?,progress=? WHERE id=? AND lease=?',
  state,stage,now(),error,state==='COMPLETED'?1:null,j.id,j.lease)
}
async function change(j,state,stage,error){
 await updateJob(j,state,stage,error)
 signalProject(j.project)
}
function queueTick(){if(!stopping)wakeWorker(schedule,'Production scheduler')}
export async function createBatch(b,client){
 check(typeof b.token==='string'&&/^[a-f0-9-]{36}$/.test(b.token),'Cần mã chống gửi trùng.')
 check(b.priority===undefined||[0,1,2].includes(b.priority))
 check(b.maxConcurrent===undefined||Number.isInteger(b.maxConcurrent)&&b.maxConcurrent>=1&&b.maxConcurrent<=MAX_MEDIA_WORKERS,
  'Số worker batch vượt giới hạn cấu hình.')
 const tag=hash({board:b.board,version:b.version,settings:b.settings,shots:b.shots,scene:b.scene,scope:b.scope,shotSettings:b.shotSettings,priority:b.priority,reuse:b.reuse,manifest:b.manifest,maxConcurrent:b.maxConcurrent})
 const existing=await one('SELECT id,fingerprint FROM generation_batches WHERE project=? AND token=?',b.id,b.token)
 if(existing){check(existing.fingerprint===tag,'Mã batch đã dùng với đầu vào khác.',409);return {id:existing.id,repeated:true}}
 const plan=await makePlan(b)
 if(plan.items.some(i=>i.setting?.mode==='MOCK_GENERATION')){
  if(config.features.portfolioMode==='official')guard(client,'video','generate')
  check(config.features.portfolioMode==='demo'||config.mode==='test'&&!config.localControl,'Mock chỉ dùng trong Demo và kiểm thử.',403)
 }
 if(plan.items.some(i=>cloudModes.includes(i.setting?.mode))){
  const access=guard(client,'video','generate')
  check(false,access.mode==='mock'?'Chọn chế độ MOCK rõ ràng trong Video Production.':'Dùng bước Clip để duyệt ảnh, dự toán và xác nhận Veo.',403)
 }
 check(!plan.errors.length,plan.errors.map(x=>x.message).slice(0,8).join(' | '))
 check(plan.items.length,'Không có shot phù hợp.')
 check(plan.items.every(x=>plan.limits.shotBudget==null||x.setting.estimated!=null&&x.setting.estimated<=plan.limits.shotBudget),'Vượt ngân sách shot.')
 check(plan.limits.batchBudget==null||plan.estimated!=null&&plan.estimated<=plan.limits.batchBudget,'Vượt ngân sách batch.')
 const storage=fs.statfsSync(local('storage'))
 const needed=plan.items.reduce((n,i)=>n+i.setting.generation*i.setting.width*i.setting.height/64,0)
 check(storage.bavail*storage.bsize>Math.max(64*1024*1024,needed),'Không đủ dung lượng kho video.')
 const id=uid(),time=now()
 const result=await tx(async ()=>{
  const prior=await one('SELECT id,fingerprint FROM generation_batches WHERE project=? AND token=?',b.id,b.token)
  if(prior){check(prior.fingerprint===tag,'Mã batch đã dùng với đầu vào khác.',409);return {id:prior.id,repeated:true}}
  check((await one('SELECT status FROM projects WHERE id=?',b.id))?.status==='ACTIVE','Dự án chưa hoạt động.')
  const cost=(await one("SELECT coalesce(sum(cost),0) AS cost FROM usage_logs WHERE project=? AND json_extract(meta,'$.copiedFrom') IS NULL",b.id)).cost
  check(plan.limits.projectBudget==null||plan.estimated!=null&&cost+plan.estimated<=plan.limits.projectBudget,'Vượt ngân sách dự án.')
  await run('INSERT INTO generation_batches VALUES(?,?,?,?,?,?,?,?,?)',id,b.id,b.board,b.version,time,b.paused?'PAUSED':'RUNNING',b.token,tag,pack(plan))
  for(const i of plan.items){
   const provider=i.setting.mode,j=uid(),request={...i.setting,reuse:b.reuse===true,batchLimit:b.maxConcurrent}
   await run(`INSERT INTO generation_jobs(id,project,batch,shot,provider,model,request,status,priority,fingerprint,created,updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,j,b.id,id,i.shot,provider,adapters[provider].getCapabilities().model,json(request),
       i.setting.dependency?'WAITING_DEPENDENCY':'PENDING',b.priority??1,i.setting.fingerprint,time,time)
  }
  return {id,repeated:false}
 })
 signalProject(b.id);queueTick()
 return result
}
export async function batchAction(b){
 const row=await batchRow(b.id,b.batch)
 check(row&&row.state!=='ARCHIVED','Không tìm thấy batch có thể thao tác.',404)
 if(b.action==='pause'){
  check(row.state==='RUNNING','Batch không đang chạy.')
  await run("UPDATE generation_batches SET state='PAUSED' WHERE id=?",row.id)
 }else if(b.action==='resume'){
  check(row.state==='PAUSED','Batch không đang tạm dừng.')
  await run("UPDATE generation_batches SET state='RUNNING' WHERE id=?",row.id)
 }else if(b.action==='stop'){
  await tx(async ()=>{
   await run("UPDATE generation_batches SET state='STOPPED' WHERE id=?",row.id)
   await run("UPDATE generation_jobs SET status='CANCELLED',stage='stop',updated=? WHERE batch=? AND status IN ("+readySql+")",now(),row.id)
  })
 }else{check(false)}
 signalProject(b.id);queueTick()
 return {ok:true}
}
export async function jobAction(b){
 const j=await jobRow(b.id,b.job)
 check(j,'Không có tác vụ.',404)
 if(b.action==='cancel'){
  if(runnable.includes(j.status))await run("UPDATE generation_jobs SET status='CANCELLED',updated=?,error=NULL WHERE id=?",now(),j.id)
  else if(live.includes(j.status)){
   await run("UPDATE generation_jobs SET status='CANCEL_REQUESTED',updated=? WHERE id=?",now(),j.id)
   if(workers.has(j.id))workers.get(j.id).abort()
  }else check(false,'Chỉ hủy tác vụ đang chờ hoặc đang chạy.')
 }else if(b.action==='retry'){
  check(j.status==='FAILED','Chỉ thử lại tác vụ lỗi. UNKNOWN cần đối soát.')
  check(j.retries+1<(await preferences(b.id)).limits.attempts,'Đã đạt giới hạn số lượt.')
  const request=JSON.parse(j.request)
  const retryStage=['download','validate','process'].includes(j.stage)?j.stage:'render'
  request.retryStage=b.stage||retryStage
  check(['render','download','validate','process','poll'].includes(request.retryStage),'Giai đoạn thử lại không hợp lệ.')
  const files=takeDir(j.project,j.id)
  if(j.provider!=='MANUAL_IMPORT'&&request.retryStage!=='render')check(fileOK(files+'/original.mp4'),'Không có video đã tạo để tiếp tục.')
  await run("UPDATE generation_jobs SET status='PENDING',stage=NULL,error=NULL,retries=retries+1,request=?,updated=? WHERE id=?",json(request),now(),j.id)
 }else if(b.action==='resolve'){
  check(j.status==='UNKNOWN'&&b.confirmed===true,'Cần xác nhận đã đối soát.')
  await run("UPDATE generation_jobs SET status='CANCELLED',stage='reconciled',error=NULL,updated=? WHERE id=?",now(),j.id)
 }else check(false)
 signalProject(b.id);queueTick()
 return {ok:true}
}
async function recoverExpired(){
 const expired=await all("SELECT * FROM generation_jobs WHERE batch IS NOT NULL AND status IN ("+runningSql+") AND (lease IS NULL OR stage IS NULL OR json_extract(request,'$.expires')<=?)",now())
 for(const j of expired){
  await run("UPDATE generation_attempts SET result='INTERRUPTED' WHERE job=? AND result='STARTED'",j.id)
  const req=JSON.parse(j.request)
  if(j.status!=='CANCEL_REQUESTED')delete req.retryStage
  await run("UPDATE generation_jobs SET status=?,stage='recovered',lease=NULL,request=?,updated=?,progress=NULL,error=NULL WHERE id=?",
   j.status==='CANCEL_REQUESTED'?'CANCELLED':'PENDING',json(req),now(),j.id)
  await attempt(j.id,'RECOVER','RECOVERED');pendingResumes.add(j.project)
 }
}
async function claim(){
 const jobs=await all("SELECT j.* FROM generation_jobs j JOIN generation_batches b ON b.id=j.batch JOIN projects p ON p.id=j.project "+
  "WHERE b.state='RUNNING' AND p.status='ACTIVE' AND j.status IN ("+readySql+") ORDER BY j.priority DESC,j.created,j.rowid")
 const running=await all("SELECT project,provider,batch FROM generation_jobs WHERE batch IS NOT NULL AND status IN ("+runningSql+")")
 const checking=await workersBusy('quality')
 if(running.length+checking+await timelineBusy()>=MAX_MEDIA_WORKERS)return null
 const prefs=new Map(), batchJobs=new Map()
 for(const j of jobs){
  if(!prefs.has(j.project))prefs.set(j.project,(await preferences(j.project)).limits)
  const limits=prefs.get(j.project),busy=running.filter(x=>x.project===j.project)
  if(busy.length>=limits.total||busy.filter(x=>j.provider==='MOCK_GENERATION'?x.provider==='MOCK_GENERATION':x.provider!=='MOCK_GENERATION').length>=(j.provider==='MOCK_GENERATION'?limits.mock:limits.local))continue
  const request=JSON.parse(j.request)
  if(request.batchLimit&&busy.filter(x=>x.batch===j.batch).length>=request.batchLimit)continue
  let parent=request.pinnedParent
  if(request.dependency&&!parent){
   if(!batchJobs.has(j.batch))batchJobs.set(j.batch,new Map((await all('SELECT id,shot,status FROM generation_jobs WHERE batch=?',j.batch)).map(x=>[x.shot,x])))
   const source=batchJobs.get(j.batch).get(request.dependency)
   if(source?.status==='COMPLETED')parent=(await one('SELECT id FROM video_versions WHERE job=?',source.id))?.id
   if(!parent){
    const msg=['FAILED','CANCELLED','UNKNOWN'].includes(source?.status)?'Shot nguồn cần xử lý trước.':null
    if(j.status!=='WAITING_DEPENDENCY'||j.error!==msg){
     await run("UPDATE generation_jobs SET status='WAITING_DEPENDENCY',error=?,updated=? WHERE id=?",msg,now(),j.id)
     pendingResumes.add(j.project)
    }
    continue
   }
  }
  const lease=uid()
  await run("UPDATE generation_jobs SET status='VALIDATING',stage='validate',dependency_take=?,lease=?,request=?,error=NULL,updated=? WHERE id=?",
   parent||null,lease,json({...request,expires:expiry()}),now(),j.id)
  return {...j,lease,dependency_take:parent,request}
 }
 return null
}
async function schedule(){
 if(stopping||workers.size>=MAX_MEDIA_WORKERS)return
 const work=await tx(async ()=>{await recoverExpired();return await claim()})
 for(const id of pendingResumes)signalProject(id)
 pendingResumes.clear()
 if(work){
  if(stopping){await expire(work);return}
  const ctl=new AbortController();workers.set(work.id,ctl)
  signalProject(work.project)
  const task=execute(work,ctl).catch(e=>console.error('Production job:',e.message)).finally(()=>{
   tasks.delete(task)
   workers.delete(work.id);signalProject(work.project);queueTick()
  })
  tasks.add(task)
  queueTick()
 }
}
export function startScheduler(){
 stopping=false
 const stop=watchWorker(queueTick,500)
 return async()=>{
  stopping=true;stop()
  for(const controller of workers.values())controller.abort()
  await drainWorker(schedule)
  await Promise.allSettled(tasks)
 }
}
async function expire(j){
 const state=await jobRow(j.project,j.id)
 if(state?.lease!==j.lease)return
 const request={...JSON.parse(state.request),expires:now()}
 await run('UPDATE generation_jobs SET request=? WHERE id=? AND lease=?',json(request),j.id,j.lease)
}
async function existingSubmission(j){
 return await one("SELECT 1 FROM generation_attempts WHERE job=? AND kind='SUBMIT'",j.id)
}
async function getRefs(j,snapshot,shot,parent,setting){
 const refs=await all('SELECT r.image,a.path FROM reference_images r JOIN assets a ON a.id=r.asset WHERE r.project=?',j.project)
 const byID=new Map(refs.map(x=>[x.image,x.path]))
 const refsIds=[shot.first,shot.layout.background,...shot.refs,...shot.assets.map(a=>a.image),shot.last]
 const chosen=[...new Set(refsIds.map(id=>byID.get(id)).filter(Boolean))]
 const expected=new Map(snapshot.manifest.images.map(r=>[r.image,r.sha]))
 const chosenFiles=chosen.slice(0,parent?7:8)
 return Promise.all([...new Set(refsIds)].filter(id=>chosenFiles.includes(byID.get(id))).map(async id=>{
  const path=byID.get(id)
  check(await sha256(path)===expected.get(id),'Ảnh tham chiếu đã thay đổi hoặc thiếu.')
 })).then(()=>parent?[parent.doc.last,...chosenFiles]:chosenFiles)
}
async function execute(j,ctl){
 const {signal}=ctl,settings=j.request,provider=adapters[j.provider]
 let step='validate',entry,parent,cacheId
 const beat=watchHeartbeat(async ()=>{
  if(stopping)return
  const row=await jobRow(j.project,j.id)
  if(row?.status==='CANCEL_REQUESTED'||row?.lease!==j.lease){ctl.abort();return}
  await run("UPDATE generation_jobs SET request=json_set(request,'$.expires',?) WHERE id=? AND lease=?",expiry(),j.id,j.lease)
 },()=>ctl.abort())
 let last=0
 const onFrame=async frames=>{
  if(Date.now()-last<300||signal.aborted)return
  const total=step==='process'?settings.frames:settings.generation
  const progress=Math.min(1,frames/total)
  last=Date.now()
  try{await run('UPDATE generation_jobs SET progress=?,updated=? WHERE id=? AND lease=?',progress,now(),j.id,j.lease)}catch{ctl.abort();return}
  signalProject(j.project)
 }
 const record=async (kind,state,stage)=>{
  entry=await tx(async ()=>{await owns();await updateJob(j,state,stage);return await attempt(j.id,kind)})
  step=stage;signalProject(j.project)
 }
 const finish=async (state='OK')=>{if(entry!==undefined)await endAttempt(entry,state);entry=undefined}
 const owns=async()=>{
  signal.throwIfAborted()
  const current=await jobRow(j.project,j.id)
  check(current?.lease===j.lease&&current.status!=='CANCEL_REQUESTED'&&JSON.parse(current.request).expires>now(),
   'Quyền xử lý video đã hết hạn.',409)
 }
 const publish=install=>tx(async()=>{await owns();install()})
 try{
  const batch=await batchRow(j.project,j.batch),plan=unpack(batch.snapshot)
  const shot=plan.manifest.shots.find(s=>s.id===j.shot)
  const dir=takeDir(j.project,j.id)
  const input=await importRow(j.project,settings.importId)
  if(j.dependency_take){
   const source=await takeRow(j.project,j.dependency_take)
   check(source,'Take nguồn đã mất.')
   parent=readTake(source)
   check(fileOK(parent.doc.last),'Khung cuối của shot nguồn bị thiếu.')
  }
  const fingerprint=hash([settings.fingerprint,parent?.doc.processed.sha??null])
  let doc
  if(settings.reuse){
   const cached=await one('SELECT * FROM video_versions WHERE project=? AND fingerprint=? AND archived=0 ORDER BY created DESC LIMIT 1',j.project,fingerprint)
   if(cached){
    const old=JSON.parse(cached.doc)
    if(fileOK(old.original)&&fileOK(old.trimmed)&&fileOK(old.last)&&await sha256(old.trimmed)===old.processed.sha&&await sha256(old.original)===old.input.sha){
     doc={...old,reusedFrom:cached.id,parentShot:settings.dependency,parentTake:parent?.id||null}
     cacheId=cached.id
    }
   }
  }
  if(!doc){
   const original=j.provider==='MANUAL_IMPORT'?input?.file:dir+'/original.mp4'
   check(original,'Thiếu video nhập.')
   const retry=j.retries>0
   const resume=['download','validate','process','poll'].includes(settings.retryStage)
   if(j.provider!=='MANUAL_IMPORT'&&!resume&&(!fileOK(original)||settings.retryStage==='render')){
    const images=await getRefs(j,plan,shot,parent,settings)
    const submitted=await existingSubmission(j)
    await record(submitted?'PROCESS':'SUBMIT','RUNNING','render')
    await provider.submitGeneration({destination:original,settings,images,signal,onFrame,publish,retry,labels:{scene:settings.sceneNumber,shot:shot.number,local:j.provider==='LOCAL_RENDER'}})
    await finish()
   }
   if(settings.retryStage==='poll'){
    await record('POLL','DOWNLOADING','poll');await provider.getJobStatus({job:j.id,signal});await finish()
   }else await record('DOWNLOAD','DOWNLOADING','download')
   const remote=await provider.downloadResult({original,settings,input,retry,signal})
   await finish()
   await record('VALIDATE','VERIFYING','validate')
   const sourceMeta=await inspectVideo(remote,{signal,quality:true})
   if(input)check(sourceMeta.sha===input.meta.sha,'Video gốc đã đổi.')
   await finish()
   const trimmed=dir+'/trimmed.mp4'
   await record('PROCESS','PROCESSING','process')
   const processed=await normalize(remote,trimmed,settings,sourceMeta,{signal,onFrame,publish})
   await derivatives(dir,trimmed,settings,{signal,publish})
   await finish()
   const warnings=(settings.ignoredHints||[]).map(name=>name+' được giữ trong storyboard; adapter hiện tại không dùng chỉ dẫn này.')
   if(sourceMeta.seconds*settings.fps+1<settings.frames+settings.trimIn)warnings.push('Nguồn ngắn theo FPS đầu ra. Đã dùng chính sách được chọn.')
   if(sourceMeta.seconds*settings.fps-1>settings.frames+settings.trimIn)warnings.push('Nguồn dài hơn đoạn dùng.')
   if(sourceMeta.width!==settings.width||sourceMeta.height!==settings.height)warnings.push('Đã chuẩn hóa khung hình.')
   if(sourceMeta.timingUncertain)warnings.push('FPS và timestamp nguồn cần chuẩn hóa; có thể là VFR.')
   if(sourceMeta.black.length)warnings.push('Phát hiện đoạn gần đen; kiểm tra chủ đích.')
   if(sourceMeta.freeze.length)warnings.push('Phát hiện đoạn ít đổi; có thể do ảnh tĩnh.')
   doc={provider:j.provider,model:j.model,original:remote,trimmed,first:dir+'/first.jpg',last:dir+'/last.jpg',thumbnail:dir+'/thumb.jpg',
    input:sourceMeta,processed,warnings,parentShot:settings.dependency,parentTake:parent?.id||null,
    timing:{frames:settings.frames,trimIn:settings.trimIn,trimOut:Math.max(0,Math.round(sourceMeta.seconds/settings.speed*settings.fps)-settings.trimIn-settings.frames)},
    settings,shotRevision:shot.revision,prompt:shot.prompts,assets:shot.assets,cost:0}
  }
  signal.throwIfAborted()
  const id=uid(),m=plan.manifest
  await tx(async ()=>{
   await owns()
   check((await updateJob(j,'COMPLETED',cacheId?'reuse':'done')).changes===1,'Tác vụ video đã thay đổi.',409)
   if(cacheId)await attempt(j.id,'REUSE','OK')
   const has=await selectedTake(j.project,m,j.shot)
   await run(`INSERT INTO video_versions(id,project,batch,board,version,shot,job,fingerprint,created,selected,doc)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`,id,j.project,j.batch,m.storyboardId,m.storyboardVersion,j.shot,j.id,fingerprint,now(),has?0:1,json(doc))
   await run(`INSERT INTO usage_logs(id,job,project,rev,operation,step,provider,model,status,cost,estimate,created,meta)
    VALUES(?,?,?,?,?,'production-video',?,?,'DONE',0,0,?,?)`,uid(),j.id,j.project,m.scriptVersion,j.batch,j.provider,j.model,now(),json({reused:!!cacheId}))
   await run('UPDATE generation_jobs SET cost=0,lease=NULL WHERE id=?',j.id)
  })
 }catch(error){
  if(stopping){await expire(j);return}
  const state=await jobRow(j.project,j.id)
  if(state?.lease!==j.lease)return
  if(databaseContention(error)||JSON.parse(state.request).expires<=now())return
  const cancelled=signal.aborted||state.status==='CANCEL_REQUESTED'
  const {message,unknown}=provider.mapProviderError(error)
  await tx(async ()=>{
   await finish(cancelled?'CANCELLED':unknown?'UNKNOWN':'ERROR')
   await updateJob(j,cancelled?'CANCELLED':unknown?'UNKNOWN':'FAILED',step,cancelled?null:message.slice(0,450))
   await run('UPDATE generation_jobs SET lease=NULL WHERE id=?',j.id)
  })
 }finally{clearInterval(beat)}
}
