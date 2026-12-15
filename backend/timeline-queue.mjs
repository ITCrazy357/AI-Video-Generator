import {all,one,run,tx,now,databaseContention} from './database.mjs'
import {check} from './errors.mjs'
import {signalProject} from './project-events.mjs'
import {watchHeartbeat,MAX_MEDIA_WORKERS,leaseExpiry,workersBusy,wakeWorker,watchWorker,drainWorker} from './worker-runtime.mjs'
import {collectSources,getVersion,sequenceRow,timelineQuality} from './timeline-store.mjs'
import {available} from './timeline-media.mjs'
import {audioPlan,secondsAt} from '../shared/audio-model.mjs'
import {audioTasks} from './audio-media.mjs'
import {renderAudio} from './audio-engine.mjs'
import {renderTimeline} from './timeline-render.mjs'
import {lengthOf} from '../shared/timeline-model.mjs'
import {hash} from './video-plan.mjs'
import {config} from './config.mjs'
import {normalizeOutput} from '../shared/export-profile.mjs'

function localOutput(value){
 check(config.appMode==='local'&&!config.features.portfolioGuest,'Xuất nâng cao chỉ có ở chế độ Local.',403)
 const output=normalizeOutput(value)
 check(output,'Cấu hình xuất MP4 không hợp lệ.')
 return output
}
let stopping=false
const busy=new Map()
const row=async (project,id)=>await one('SELECT * FROM timeline_renders WHERE project=? AND id=?',project,id)
export async function renders(id,sequence){
 return (await all('SELECT id,sequence,revision,state,progress,attempts,created,updated,file,result,error,request FROM timeline_renders WHERE project=? AND sequence=? ORDER BY created DESC LIMIT 60',id,sequence))
  .map(r=>({...r,result:JSON.parse(r.result),request:JSON.parse(r.request)}))
}
export async function activeTimeline(project){return await one("SELECT 1 FROM timeline_renders WHERE project=? AND state IN ('PENDING','RUNNING','CANCEL_REQUESTED') LIMIT 1",project)}
export async function enqueueRender(b){
 const spec={preview:b.preview===true,burnSubtitles:b.burnSubtitles!==false,allowDraft:b.allowDraft===true,
  audio:b.audio===true,stems:b.audio===true&&b.stems===true,language:typeof b.language==='string'&&/^[a-zA-Z0-9-]{1,16}$/.test(b.language)?b.language:null}
 if(b.output!==undefined){
  check(!spec.audio&&!spec.preview,'Chỉ áp dụng cấu hình xuất cho MP4 hoàn chỉnh.')
  spec.output=localOutput(b.output)
 }
 const opts=hash([b.sequence,b.revision,spec])
 const previous=async ()=>await one('SELECT id,request_hash FROM timeline_renders WHERE project=? AND token=?',b.id,b.token)
 const result=existing=>{check(existing.request_hash===opts,'Token dùng cho bản render khác.',409);return {id:existing.id,repeated:true}}
 const existing=await previous()
 if(existing)return result(existing)
 check(typeof b.token==='string'&&/^[a-f0-9-]{36}$/.test(b.token)&&Number.isInteger(b.revision)&&b.revision>0,'Mã render hoặc revision không hợp lệ.')
 const seq=await sequenceRow(b.id,b.sequence)
 const saved=seq&&await getVersion(b.id,b.sequence,b.revision)
 check(saved,'Không tìm thấy phiên bản timeline.',404)
 const doc=saved.doc
 check(lengthOf(doc)>0,'Timeline chưa có clip.')
 if(config.features.portfolioGuest)check(lengthOf(doc)<=1440&&secondsAt(doc,lengthOf(doc))<=60&&
  Math.max(doc.width,doc.height)<=1280&&Math.min(doc.width,doc.height)<=720,
  'Portfolio hỗ trợ xuất tối đa 60 giây, 1.440 khung hình và độ phân giải đến 720p.')
 const visible=activeSources(doc)
 const assets=await collectSources(b.id,visible)
 const audioIds=new Set(spec.audio?audioPlan(doc,assets).clips.map(c=>c.source):assets.keys())
 check([...audioIds].every(id=>available(assets.get(id))),'Media không còn khả dụng.')
 const qc=await timelineQuality(b.id,seq,doc)
 const pending=Object.values(qc).filter(q=>q.qualityStatus!=='READY_FOR_TIMELINE')
 const missing=visible.tracks.flatMap(x=>x.clips).filter(c=>c.kind==='placeholder').length
 check(spec.audio||(!pending.length&&!missing)||spec.allowDraft,'Có take chưa duyệt, cũ hoặc còn khung thiếu. Xác nhận xuất bản dựng nháp.',409)
 const id=crypto.randomUUID(),date=now()
 const r=await tx(async ()=>{
  const repeat=await previous()
  if(repeat)return result(repeat)
  check(await one("SELECT 1 FROM projects WHERE id=? AND status='ACTIVE'",b.id),'Dự án chưa hoạt động.')
  await run(`INSERT INTO timeline_renders(id,project,sequence,revision,token,request_hash,request,state,created,updated)
       VALUES(?,?,?,?,?,?,?,'PENDING',?,?)`,id,b.id,b.sequence,b.revision,b.token,opts,
   JSON.stringify({...spec,qcWarnings:pending.length,missing}),date,date)
  return {id,repeated:false}
 })
 wake();signalProject(b.id);return r
}
function activeSources(doc){return {...doc,tracks:doc.tracks.filter(t=>!t.hidden)}}
export async function renderAction(b){
 const j=await row(b.id,b.job)
 check(j,'Không tìm thấy job render.',404)
 if(b.action==='cancel'){
  const status=j.state==='PENDING'?'CANCELLED':'CANCEL_REQUESTED'
  check(['PENDING','RUNNING'].includes(j.state),'Tác vụ đã kết thúc.',409)
  await run('UPDATE timeline_renders SET state=?,updated=? WHERE project=? AND id=?',status,now(),b.id,b.job)
  busy.get(j.id)?.abort()
 }else if(b.action==='retry'){
  check(['FAILED','CANCELLED'].includes(j.state)&&j.attempts<4,'Không thể thử lại job này.')
  await run("UPDATE timeline_renders SET state='PENDING',error=NULL,progress=0,lease=NULL,expires=NULL,updated=? WHERE project=? AND id=?",now(),b.id,b.job)
 }else check(false)
 signalProject(b.id);wake();return {ok:true}
}
async function schedule(){
 if(stopping||busy.size)return
 const next=await tx(async ()=>{
  await run("UPDATE timeline_renders SET state=CASE state WHEN 'RUNNING' THEN 'PENDING' ELSE 'CANCELLED' END,lease=NULL,expires=NULL,progress=0,updated=? WHERE state IN ('RUNNING','CANCEL_REQUESTED') AND expires<=?",now(),now())
  const claimed=await one("SELECT 1 FROM timeline_renders WHERE state IN ('RUNNING','CANCEL_REQUESTED')")
  if(claimed||await workersBusy('video')+await workersBusy('quality')+audioTasks()>=Math.max(1,MAX_MEDIA_WORKERS-1))return
  const j=await one(`SELECT j.* FROM timeline_renders j JOIN projects p ON p.id=j.project
   WHERE j.state='PENDING' AND p.status='ACTIVE' ORDER BY j.created,j.rowid LIMIT 1`)
  if(!j)return
  const lease=crypto.randomUUID()
  await run("UPDATE timeline_renders SET state='RUNNING',lease=?,expires=?,attempts=attempts+1,updated=? WHERE id=?",lease,leaseExpiry(),now(),j.id)
  return {...j,lease}
 })
 if(next&&stopping){await releaseRender(next);return}
 if(next){
  const controller=new AbortController()
  busy.set(next.id,controller);signalProject(next.project)
  const task=execute(next,controller).catch(e=>console.error('Timeline worker:',e.message)).finally(()=>{
   tasks.delete(task)
   busy.delete(next.id)
   if(!stopping){signalProject(next.project);wake()}
  })
  tasks.add(task)
 }
}
function wake(){if(!stopping)wakeWorker(schedule,'Timeline queue')}
const tasks=new Set()
async function releaseRender(j){
 await run("UPDATE timeline_renders SET state=CASE state WHEN 'CANCEL_REQUESTED' THEN 'CANCELLED' ELSE 'PENDING' END,"+
  "lease=NULL,expires=NULL,progress=0,updated=? WHERE id=? AND lease=?",now(),j.id,j.lease)
}
export function startTimeline(){
 stopping=false
 const stop=watchWorker(wake,500)
 return async()=>{
  stopping=true
  stop()
  for(const controller of busy.values())controller.abort()
  await drainWorker(schedule)
  await Promise.allSettled(tasks)
 }
}
async function execute(j,controller){
 const {signal}=controller
 const heartbeat=watchHeartbeat(async ()=>{
  if(stopping)return
  const current=await row(j.project,j.id)
  if(current?.lease!==j.lease||current.state==='CANCEL_REQUESTED')controller.abort()
  else await run('UPDATE timeline_renders SET expires=? WHERE id=? AND lease=?',leaseExpiry(),j.id,j.lease)
 },()=>controller.abort())
 try{
  const {doc}=await getVersion(j.project,j.sequence,j.revision)
  const assets=await collectSources(j.project,activeSources(doc)),total=lengthOf(doc)
  let last=0
  const request=JSON.parse(j.request),render=request.audio?renderAudio:renderTimeline
  if(request.output){
   request.output=localOutput(request.output)
   const seq=await sequenceRow(j.project,j.sequence)
   const qc=await timelineQuality(j.project,seq,doc)
   request.qcWarnings=Object.values(qc).filter(q=>q.qualityStatus!=='READY_FOR_TIMELINE').length
   check(request.allowDraft||!request.qcWarnings,'QC đã thay đổi. Hãy kiểm tra lại trước khi xuất.')
  }
  const publish=install=>tx(async()=>{
   signal.throwIfAborted()
   const state=await row(j.project,j.id)
   check(state?.lease===j.lease&&state.state==='RUNNING'&&state.expires>now(),'Lease render đã hết hạn.',409)
   install()
  })
  const result=await render(j.project,j.id,doc,assets,request,{signal,attempt:j.lease,publish,onFrame:async n=>{
   if(stopping||Date.now()-last<350)return
   last=Date.now()
   try{await run('UPDATE timeline_renders SET progress=?,updated=? WHERE id=? AND lease=?',Math.min(.98,n/total),now(),j.id,j.lease)}
   catch(error){if(!databaseContention(error))controller.abort();return}
   signalProject(j.project)
  }})
  signal.throwIfAborted()
  const stamp=now()
  const saved=await run("UPDATE timeline_renders SET state='COMPLETED',progress=1,file=?,result=?,lease=NULL,expires=NULL,updated=? WHERE id=? AND lease=? AND state='RUNNING' AND expires>?",
   result.file,JSON.stringify(result),stamp,j.id,j.lease,stamp)
  check(saved.changes===1,'Tác vụ đã đổi.')
 }catch(e){
  if(stopping){await releaseRender(j);return}
  const current=await row(j.project,j.id)
  if(current?.lease===j.lease){
   if(databaseContention(e)||current.expires<=now())return
   const cancelled=signal.aborted||current.state==='CANCEL_REQUESTED'
   await run('UPDATE timeline_renders SET state=?,error=?,lease=NULL,expires=NULL,updated=? WHERE id=? AND lease=?',
    cancelled?'CANCELLED':'FAILED',cancelled?null:String(e.message).slice(0,500),now(),j.id,j.lease)
  }
 }finally{clearInterval(heartbeat)}
}
