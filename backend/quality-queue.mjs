import {randomUUID as uid} from 'node:crypto'
import {one,all,run,tx,now,databaseContention} from './database.mjs'
import {check} from './errors.mjs'
import {signalProject} from './project-events.mjs'
import {watchHeartbeat,MAX_MEDIA_WORKERS,leaseExpiry as expiry,workersBusy,timelineBusy,wakeWorker,watchWorker,drainWorker} from './worker-runtime.mjs'
import {analysisInput,analyze,validateSettings} from './quality-analysis.mjs'

export const itemOf=async (project,id)=>await one('SELECT * FROM quality_items WHERE project=? AND id=?',project,id)
export const runOf=async (project,id)=>await one('SELECT * FROM quality_runs WHERE project=? AND id=?',project,id)
export const issuesOf=async id=>(await all('SELECT * FROM quality_issues WHERE item=? ORDER BY rowid',id)).map(row=>({...row,issue:JSON.parse(row.issue)}))
const workers=new Map()
const tasks=new Set()
let stopping=false
async function release(row){
 await run("UPDATE quality_items SET state=CASE state WHEN 'CANCEL_REQUESTED' THEN 'CANCELLED' ELSE 'PENDING' END,"+
  "lease=NULL,expires=NULL,progress=NULL,updated=? WHERE id=? AND lease=?",now(),row.id,row.lease)
}
async function scanQueue(){
 if(stopping)return
 const up=[]
 const claimed=await tx(async ()=>{
  const stale=await all("SELECT id,project,state FROM quality_items WHERE state IN ('RUNNING','CANCEL_REQUESTED') AND expires<=?",now())
  for(const row of stale){
   await run("UPDATE quality_items SET state=?,updated=?,error=?,lease=NULL,expires=NULL,progress=NULL WHERE id=?",
    row.state==='CANCEL_REQUESTED'?'CANCELLED':'PENDING',now(),'Phục hồi sau khi lease hết hạn.',row.id)
   up.push(row.project)
  }
  const running=await all("SELECT project,run FROM quality_items WHERE state IN ('RUNNING','CANCEL_REQUESTED')")
  const production=await workersBusy('video')
  if(running.length>=2||running.length+production+await timelineBusy()>=MAX_MEDIA_WORKERS)return
  const available=await all(`SELECT i.*,r.preset FROM quality_items i JOIN quality_runs r ON r.id=i.run JOIN projects p ON p.id=i.project
   WHERE i.state='PENDING' AND r.state='RUNNING' AND p.status='ACTIVE' ORDER BY r.priority DESC,r.created,i.position LIMIT 40`)
  for(const row of available){
   const opts=JSON.parse(row.preset)
   const concurrent=running.filter(x=>x.project===row.project).length
   if(concurrent>=opts.settings.maxConcurrent)continue
   const lease=uid()
   await run("UPDATE quality_items SET state='RUNNING',lease=?,expires=?,updated=?,attempts=attempts+1,progress=0,error=NULL WHERE id=?",lease,expiry(),now(),row.id)
   return {...row,lease,settings:validateSettings(opts.settings)}
  }
 })
 for(const id of new Set(up))signalProject(id)
 if(claimed&&!workers.has(claimed.id)){
  if(stopping){await release(claimed);return}
  const controller=new AbortController()
  workers.set(claimed.id,controller)
  signalProject(claimed.project)
  const task=perform(claimed,controller).catch(error=>console.error('Quality scheduler:',error.message)).finally(()=>{
   tasks.delete(task)
   workers.delete(claimed.id)
   signalProject(claimed.project)
   wake()
  })
  tasks.add(task)
  wake()
 }
}
export function wake(){
 if(!stopping)wakeWorker(scanQueue,'Quality queue')
}
export function startQuality(){
 stopping=false
 const stop=watchWorker(wake,450)
 return async()=>{
  stopping=true;stop()
  for(const controller of workers.values())controller.abort()
  await drainWorker(scanQueue)
  await Promise.allSettled(tasks)
 }
}
async function perform(row,controller){
 const {signal}=controller,target=JSON.parse(row.target),preset=row.settings
 const heartbeat=watchHeartbeat(async ()=>{
  if(stopping)return
  const current=await itemOf(row.project,row.id)
  if(current?.lease!==row.lease||current.state==='CANCEL_REQUESTED')controller.abort()
  else await run('UPDATE quality_items SET expires=? WHERE id=? AND lease=?',expiry(),row.id,row.lease)
 },()=>controller.abort())
 let notified=0
 const progress=async value=>{
  if(Date.now()-notified<300)return
  notified=Date.now()
  try{await run('UPDATE quality_items SET progress=? WHERE id=? AND lease=?',value,row.id,row.lease)}
  catch(error){if(!databaseContention(error))controller.abort();return}
  signalProject(row.project)
 }
 const start=performance.now(),memoryStart=process.memoryUsage.rss(),cpuStart=process.cpuUsage()
 const queueMs=Date.now()-Date.parse((await runOf(row.project,row.run)).created)
 try{
  const input=await analysisInput(row.project,target,preset,signal)
  const cached=input.fingerprint&&!target.force&&await one(
   "SELECT id,report FROM quality_items WHERE project=? AND fingerprint=? AND state='COMPLETED' AND id!=? ORDER BY updated DESC LIMIT 1",row.project,input.fingerprint,row.id)
  const result=cached?{report:{...JSON.parse(cached.report),cacheFrom:cached.id},
   issues:(await issuesOf(cached.id)).map(x=>x.issue)}:await analyze(row.project,target,preset,input,signal,progress)
  signal.throwIfAborted()
  const {report,issues}=result,end=now(),cpu=process.cpuUsage(cpuStart)
  report.performance={queueMs,nodeRssStart:memoryStart,nodeRssEnd:process.memoryUsage.rss(),nodePeakRssKiB:process.resourceUsage().maxRSS,nodeCpuMs:(cpu.user+cpu.system)/1000}
  await tx(async ()=>{
   const current=await itemOf(row.project,row.id)
   check(current?.lease===row.lease&&current.state==='RUNNING'&&current.expires>now(),'Tác vụ đã thay đổi.')
   await run(`UPDATE quality_items SET state='COMPLETED',progress=1,approval='NEEDS_REVIEW',lease=NULL,expires=NULL,
    updated=?,report=?,fingerprint=?,duration_ms=? WHERE id=?`,end,JSON.stringify(report),input.fingerprint,Math.round(performance.now()-start),row.id)
   for(const finding of issues){
    const blocking=finding.source==='TECHNICAL'&&['MISSING_MEDIA','DECODE_ERROR','HASH_MISMATCH','HASH_CHANGED'].includes(finding.type)
    const issue={...finding,severity:blocking?'CRITICAL':preset.severity[finding.type]??finding.severity}
    await run('INSERT INTO quality_issues(id,item,issue,updated) VALUES(?,?,?,?)',uid(),row.id,JSON.stringify(issue),end)
   }
  })
 }catch(error){
  if(stopping){await release(row);return}
  const current=await itemOf(row.project,row.id)
  if(current?.lease!==row.lease)return
  if(databaseContention(error)||current.expires<=now())return
  const state=signal.aborted||current.state==='CANCEL_REQUESTED'?'CANCELLED':'FAILED'
  await run('UPDATE quality_items SET state=?,lease=NULL,expires=NULL,updated=?,error=? WHERE id=?',state,now(),state==='FAILED'?error.message.slice(0,256):null,row.id)
 }finally{clearInterval(heartbeat)}
}
export async function queueAction(project,id,action,item){
 const parent=await runOf(project,id)
 check(parent&&parent.state!=='ARCHIVED','Không tìm thấy lượt có thể thao tác.',404)
 const row=item&&await itemOf(project,item)
 check(!item||row?.run===id)
 const date=now()
 if(action==='pause'){
  check(parent.state==='RUNNING');await run("UPDATE quality_runs SET state='PAUSED' WHERE id=?",id)
 }else if(action==='resume'){
  check(parent.state==='PAUSED');await run("UPDATE quality_runs SET state='RUNNING' WHERE id=?",id)
 }else if(action==='cancel'){
  await tx(async ()=>{
   if(!row)await run("UPDATE quality_runs SET state='CANCELLED' WHERE id=?",id)
   const candidates=row?[row]:await all('SELECT id,state FROM quality_items WHERE run=?',id)
   for(const j of candidates){
    if(j.state==='PENDING')await run("UPDATE quality_items SET state='CANCELLED',updated=? WHERE id=?",date,j.id)
    else if(j.state==='RUNNING')await run("UPDATE quality_items SET state='CANCEL_REQUESTED',updated=? WHERE id=?",date,j.id)
   }
  })
  if(row)workers.get(row.id)?.abort()
 }else if(action==='retry'){
  check(row&&['FAILED','CANCELLED'].includes(row.state)&&row.attempts<6,'Chỉ thử lại lượt lỗi hoặc đã hủy, tối đa 6 lần.')
  await tx(async ()=>{
   if(parent.state==='CANCELLED')await run("UPDATE quality_runs SET state='PAUSED' WHERE id=?",id)
   await run("UPDATE quality_items SET state='PENDING',error=NULL,updated=?,progress=NULL WHERE id=?",date,row.id)
  })
 }else check(false)
 signalProject(project);wake();return {ok:true}
}
