import {one,run,tx,now,databaseContention} from '../database.mjs'
import {check,PublicError} from '../errors.mjs'
import {watchWorker,wakeWorker,watchHeartbeat,drainWorker,MAX_MEDIA_WORKERS} from '../worker-runtime.mjs'
import {signalProject} from '../project-events.mjs'
import {completed,stageKeys} from '../../shared/pipeline.mjs'
import {activeTime} from '../../shared/pipeline-eta.mjs'
import {claim,digest,event,getRun,move,setRun,tokenFor} from './store.mjs'
import {preproduction,done} from './preproduction.mjs'
import {mediaStages} from './media-stages.mjs'
import {delivery} from './delivery.mjs'
import {pipelineEta,resetEtaHistory} from './eta.mjs'
import {reserve,beginSubmit,settle} from '../ai/ledger.mjs'

const actions={...preproduction,...mediaStages,DELIVERY:delivery}
const external=new Set(['ROUGH_CUT','VOICE_PRODUCTION','FINAL_VERIFICATION','DELIVERY'])
const leaseMs=30000
const expiry=()=>new Date(Date.now()+leaseMs).toISOString()
let stopped=true,active,inFlight
// The ledger is the durable claim. Never persist session credentials or replay
// a paid submission from the general retry loop. A poll is a separate action.
const interactive=new Map()
export function runAuthorizedTask(project,slot,execute){
 const key=project+'/'+slot
 check(!stopped,'Worker đang tắt. Kiểm tra cấu hình máy chủ.',409)
 check(!interactive.has(key),'Đang xử lý yêu cầu này. Hãy kiểm tra kết quả trước khi gửi tiếp.',409)
 check(interactive.size<MAX_MEDIA_WORKERS,'Đang xử lý yêu cầu khác. Chờ hoàn tất rồi kiểm tra lại.',429)
 return new Promise((resolve,reject)=>{
  const work=async()=>{
   try{resolve(await execute())}
   catch(error){reject(error)}
   finally{interactive.delete(key);signalProject(project)}
  }
  interactive.set(key,work)
  wakeWorker(work,'Tạo tư liệu')
 })
}
async function poll(){
 const task=tick()
 inFlight=task
 try{
  if(await task&&!stopped)setImmediate(wakePipeline).unref()
 }finally{if(inFlight===task)inFlight=null}
}
export const wakePipeline=()=>wakeWorker(poll,'Pipeline')
export function interruptPipeline(id){if(active?.id===id)active.controller.abort()}
export function startPipeline(){
 stopped=false
 const stop=watchWorker(wakePipeline,450)
 return async()=>{
  stopped=true;stop();active?.controller.abort()
  await Promise.allSettled([inFlight,...[...interactive.values()].map(drainWorker)])
 }
}
export async function tick(){
 if(stopped||active)return
 const lease=await claim(expiry())
 if(!lease)return
 const {pipeline,stage,outputs}=lease,controller=new AbortController()
 if(stopped){await release(stage);return}
 active={id:pipeline.id,controller}
 const c={id:pipeline.project,pipeline,stage,outputs,settings:pipeline.doc.configuration,signal:controller.signal}
 c.publishFile=install=>tx(async()=>{c.signal.throwIfAborted();await owns(c);install()})
 const hold=watchHeartbeat(async()=>{
  const updated=await run("UPDATE pipeline_stages SET expires=? WHERE id=? AND lease=? AND state='RUNNING' AND expires>? "+
   "AND EXISTS (SELECT 1 FROM pipeline_runs r WHERE r.id=pipeline_stages.run_id AND r.state='RUNNING')",
   expiry(),stage.id,stage.lease,now())
  if(!updated.changes)controller.abort()
 },()=>controller.abort())
 try{
  const execute=()=>action(c)
  if(external.has(stage.stage)){
   const value=await execute()
   return await tx(()=>publish(c,value))
  }
  return await tx(async()=>{
   await owns(c)
   return publish(c,await execute())
  })
 }catch(error){
  if(!stopped){
   const actual=await getRun(pipeline.id)
   if(actual?.state==='RUNNING'&&!controller.signal.aborted&&!databaseContention(error)){
    const safe=error instanceof PublicError||error instanceof Error&&!/^(?:SQLITE|SQLSTATE|pg_)/i.test(error.code||'')?
     String(error.message).replace(/(?:[a-z]:[\\/]|\/(?:home|root|Users|tmp|var)\/)[^\s"<>|]*/gi,'[tệp cục bộ]').slice(0,350):'Lỗi hệ thống khi chạy công đoạn.'
    const retry=/^MOCK • (?:rate|unavailable)/i.test(safe)&&stage.doc.retries<c.settings.brief.limits.retries
    await tx(()=>publish(c,{state:retry?'RETRYING':'FAILED',message:safe}))
   }
  }
 }finally{
  clearInterval(hold)
  try{if(stopped)await release(stage)}finally{active=null}
 }
}
async function release(stage){
 await run("UPDATE pipeline_stages SET state='READY',lease=NULL,expires=NULL,next_at=NULL "+
  "WHERE id=? AND state='RUNNING' AND lease=?",stage.id,stage.lease)
}
async function owns(c){
 const row=await one("SELECT s.*,r.state AS run_state FROM pipeline_stages s JOIN pipeline_runs r ON s.run_id=r.id WHERE s.id=? AND s.lease=? AND s.state='RUNNING'",c.stage.id,c.stage.lease)
 check(row?.run_state==='RUNNING'&&row.expires>now(),'Worker đã mất lease.',409)
 return {...row,doc:JSON.parse(row.doc)}
}
async function action(c){
 c.signal.throwIfAborted()
 const elapsed=Date.now()-Date.parse(c.pipeline.doc.startedAt||c.pipeline.updated)
 if(elapsed>c.settings.brief.limits.timeoutSeconds*1000)return {state:'BLOCKED',message:'Vượt thời gian xử lý đã đặt.'}
 if(c.stage.doc.approval?.status==='APPROVED'&&c.stage.doc.output&&
  !['SCRIPT_REVIEW','STORYBOARD_GENERATION','FINAL_RENDER'].includes(c.stage.stage))return done(c.stage.doc.output)
 return actions[c.stage.stage](c)
}
async function publish(c,value){
 if(stopped)return
 c.signal.throwIfAborted()
 const current=await owns(c),pipeline=await getRun(c.pipeline.id)
 const key=c.stage.stage,{message,checkpoint,output}=value
 let state=value.state
 const automaticGate=c.settings.approvals.includes(key)&&state==='COMPLETED'&&current.doc.approval?.status!=='APPROVED'
 if(automaticGate)state='WAITING_APPROVAL'
 const prior=current.doc
 const next={...prior,checkpoint:checkpoint??prior.checkpoint??null,
  ...(output!==undefined?{output,outputFingerprint:digest(output)}:{}),
  ...(state==='RETRYING'?{retries:prior.retries+1,generation:prior.generation+1}:{}),
  message:message??null}
 if(prior.ai)next.ai={...prior.ai,state,
  actualCost:prior.ai.mode==='CLOUD'?output?.actual??null:completed.includes(state)||state==='WAITING_APPROVAL'?0:null,
  request:output?.request??(checkpoint??prior.checkpoint)?.job??null,
  providerJob:output?.providerJob??null,billing:output?.billing??null,artifact:output?.file??output?.sequence??output?.rev??null}
 const mocked=prior.ai?.mode==='MOCK'&&value.state==='COMPLETED'&&
  ['MOCK','mock','MOCK_GENERATION','MIXED'].includes(output?.source)
 if(mocked&&!prior.ai.usageId){
  const token=tokenFor(current.id,prior.generation,'usage')
  await reserve({token,project:c.id,runId:pipeline.id,stage:key,operation:current.id,
   task:prior.ai.task,selection:prior.ai.selection,inputHash:prior.inputFingerprint})
  if(await beginSubmit(token))await settle(token,{state:'SETTLED',actual:0})
  next.ai.usageId=token
 }
 if(completed.includes(state)&&Number.isFinite(prior.activeBaseMs))
  next.measuredMs=Math.max(0,activeTime(pipeline,Date.now())-prior.activeBaseMs)
 await move(current,state,next,{next:state==='READY'||state==='RETRYING'?new Date(Date.now()+(state==='RETRYING'?1100:350)).toISOString():null,
  progress:completed.includes(state)?1:value.progress??current.progress})
 if(state==='READY'){
  if(!prior.checkpoint||(value.progress!=null&&value.progress!==current.progress))signalProject(pipeline.project)
  return
 }
 await event(pipeline,key,state,message)
 if(['WAITING_APPROVAL','FAILED','BLOCKED','UNKNOWN'].includes(state))await setRun(pipeline,state)
 else if(key===stageKeys.at(-1)&&completed.includes(state)){
  const estimate=await pipelineEta(pipeline)
  const baseline=pipeline.doc.etaBaseline
  const evaluation=baseline?{predictedMs:baseline.predictedMs,actualMs:Math.max(0,estimate.elapsedMs-baseline.elapsedMs),
   errorMs:Math.max(0,estimate.elapsedMs-baseline.elapsedMs)-baseline.predictedMs}:null
  await setRun(pipeline,'COMPLETED',{...pipeline.doc,etaEvaluation:evaluation})
  resetEtaHistory()
 }
 else if(pipeline.mode==='MANUAL'&&completed.includes(state))await setRun(pipeline,'PAUSED')
 else if(!pipeline.doc.etaBaseline&&['REFERENCE_PREPARATION','TIMELINE_ASSEMBLY','SUBTITLE_GENERATION'].includes(key)&&completed.includes(state)){
  const estimate=await pipelineEta(pipeline)
  if(estimate.remainingMs>0){
   const doc={...pipeline.doc,etaBaseline:{stage:key,predictedMs:estimate.remainingMs,elapsedMs:estimate.elapsedMs}}
   await run('UPDATE pipeline_runs SET doc=? WHERE id=?',JSON.stringify(doc),pipeline.id)
  }
 }
 return completed.includes(state)
}
