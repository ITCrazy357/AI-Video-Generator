import {one,run,tx,now} from '../database.mjs'
import {check,PublicError} from '../errors.mjs'
import {watchWorker,wakeWorker,watchHeartbeat} from '../worker-runtime.mjs'
import {signalProject} from '../project-events.mjs'
import {completed,stageKeys} from '../../shared/pipeline.mjs'
import {claim,digest,event,getRun,move,setRun} from './store.mjs'
import {preproduction,done} from './preproduction.mjs'
import {mediaStages} from './media-stages.mjs'
import {delivery} from './delivery.mjs'

const actions={...preproduction,...mediaStages,DELIVERY:delivery}
const external=new Set(['ROUGH_CUT','VOICE_PRODUCTION','FINAL_VERIFICATION','DELIVERY'])
const expiry=()=>new Date(Date.now()+30000).toISOString()
let stopped=true,active
export const wakePipeline=()=>wakeWorker(tick,'Pipeline')
export function interruptPipeline(id){if(active?.id===id)active.controller.abort()}
export function startPipeline(){
 stopped=false
 const stop=watchWorker(wakePipeline,450)
 return ()=>{stopped=true;stop();active?.controller.abort()}
}
export async function tick(){
 if(stopped||active)return
 const lease=await claim(expiry())
 if(!lease||stopped)return
 const {pipeline,stage,outputs}=lease,controller=new AbortController()
 active={id:pipeline.id,controller}
 const c={id:pipeline.project,pipeline,stage,outputs,settings:pipeline.doc.configuration,signal:controller.signal}
 const hold=watchHeartbeat(async()=>{
  const updated=await run("UPDATE pipeline_stages SET expires=? WHERE id=? AND lease=? AND state='RUNNING' AND expires>?",
   expiry(),stage.id,stage.lease,now())
  if(!updated.changes||(await getRun(pipeline.id)).state!=='RUNNING')controller.abort()
 },()=>controller.abort())
 try{
  const execute=()=>action(c)
  if(external.has(stage.stage)){
   const value=await execute()
   await tx(()=>publish(c,value))
  }else await tx(async()=>{
   await owns(c)
   await publish(c,await execute())
  })
 }catch(error){
  if(!stopped){
   const actual=await getRun(pipeline.id)
   if(actual.state==='RUNNING'&&!controller.signal.aborted){
    const safe=error instanceof PublicError||error instanceof Error&&!/^(?:SQLITE|SQLSTATE|pg_)/i.test(error.code||'')?
     String(error.message).replace(/(?:[a-z]:[\\/]|\/(?:home|root|Users|tmp|var)\/)[^\s"<>|]*/gi,'[tệp cục bộ]').slice(0,350):'Lỗi hệ thống khi chạy công đoạn.'
    const retry=/^MOCK • (?:rate|unavailable)/i.test(safe)&&stage.doc.retries<c.settings.brief.limits.retries
    await tx(()=>publish(c,{state:retry?'RETRYING':'FAILED',message:safe}))
   }
  }
 }finally{clearInterval(hold);active=null}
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
 await move(current,state,next,{next:state==='READY'||state==='RETRYING'?new Date(Date.now()+(state==='RETRYING'?1100:350)).toISOString():null,
  progress:completed.includes(state)?1:value.progress??current.progress})
 if(state==='READY'){
  if(!prior.checkpoint||(value.progress!=null&&value.progress!==current.progress))signalProject(pipeline.project)
  return
 }
 await event(pipeline,key,state,message)
 if(['WAITING_APPROVAL','FAILED','BLOCKED','UNKNOWN'].includes(state))await setRun(pipeline,state)
 else if(key===stageKeys.at(-1)&&completed.includes(state))await setRun(pipeline,'COMPLETED')
 else if(pipeline.mode==='MANUAL'&&completed.includes(state))await setRun(pipeline,'PAUSED')
}
