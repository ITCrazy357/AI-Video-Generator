import {randomUUID,createHash} from 'node:crypto'
import {all,one,run,tx,now} from '../database.mjs'
import {check} from '../errors.mjs'
import {signalProject} from '../project-events.mjs'
import {stageGraph,completed,transitions} from '../../shared/pipeline.mjs'
import {estimateBrief} from './brief.mjs'
import {activeTime} from '../../shared/pipeline-eta.mjs'
import {ordered,claimQuery,expiredQuery,historyQuery} from './queries.mjs'

export const json=JSON.stringify
export const digest=value=>createHash('sha256').update(json(value)).digest('hex')
export function tokenFor(...parts){
 const h=digest(parts)
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)
}
const parsed=row=>row&&({...row,doc:JSON.parse(row.doc)})
export const getRun=async id=>parsed(await one('SELECT * FROM pipeline_runs WHERE id=?',id))
export const stagesOf=async id=>(await all('SELECT * FROM pipeline_stages WHERE run_id=? ORDER BY position',id)).map(parsed)
export const history=async id=>await all(historyQuery,id)
export async function event(pipeline,stage,state,message=state){
 await run('INSERT INTO pipeline_events(id,run_id,stage,state,message,created) VALUES(?,?,?,?,?,?)',randomUUID(),pipeline.id,stage,state,message,now())
 signalProject(pipeline.project)
}
export async function setRun(pipeline,state,doc=pipeline.doc,mode=pipeline.mode){
 const time=now()
 const active=state==='RUNNING'?pipeline.doc.activeSince??time:null
 const activeMs=state==='RUNNING'?pipeline.doc.activeMs??0:activeTime(pipeline,Date.parse(time))
 await run('UPDATE pipeline_runs SET state=?,doc=?,mode=?,revision=revision+1,updated=? WHERE id=?',state,json({...doc,activeSince:active,activeMs}),mode,time,pipeline.id)
 signalProject(pipeline.project)
}
export async function createRun(project,token,fingerprint,configuration,owned,ai){
 const id=randomUUID(),stamp=now()
 const doc={configuration,owned,ai,estimate:estimateBrief(configuration.brief,configuration.provider,configuration.input),regenerations:0}
 await run('INSERT INTO pipeline_runs(id,project,token,fingerprint,mode,state,revision,doc,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)',id,project,token,fingerprint,configuration.mode,'CREATED',1,json(doc),stamp,stamp)
 const rows=ordered.map((key,i)=>[randomUUID(),id,key,i,'CREATED',json({dependencies:stageGraph[key],generation:0,retries:0,ai:ai.stages[key]})])
 await run('INSERT INTO pipeline_stages(id,run_id,stage,position,state,doc) VALUES '+rows.map(()=>'(?,?,?,?,?,?)').join(','),...rows.flat())
 const value={id,project};await event(value,null,'CREATED','Đã lưu yêu cầu sản xuất.')
 return value
}
export async function move(stage,state,doc=stage.doc,{lease=null,expires=null,next=null,progress=stage.progress,attempt=stage.attempt}={}){
 check(transitions[stage.state]?.includes(state)||state===stage.state,'Không thể chuyển trạng thái công đoạn.',409)
 const finished=completed.includes(state)||['FAILED','CANCELLED','UNKNOWN','BLOCKED','WAITING_APPROVAL'].includes(state)?now():null
 const started=state==='RUNNING'?(stage.started||now()):stage.started
 const result=await run('UPDATE pipeline_stages SET state=?,doc=?,lease=?,expires=?,next_at=?,started=?,finished=?,progress=?,attempt=? '+
  'WHERE id=? AND state=? AND lease IS NOT DISTINCT FROM ?',state,json(doc),lease,expires,next,started,finished,progress,attempt,
  stage.id,stage.state,stage.lease)
 check(result.changes===1,'Công đoạn đã được tiến trình khác cập nhật.',409)
}
export async function claim(expires){
 const stamp=now()
 // Idle polling is read-only. Recheck the candidate after acquiring the write lock.
 const recover=await one("SELECT 1 FROM pipeline_stages WHERE state='RUNNING' AND expires<=? LIMIT 1",stamp)
 if(!recover&&!await one(claimQuery,stamp))return null
 return tx(async()=>{
  for(const stage of (await all(expiredQuery,stamp)).map(parsed)){
   const pipeline=await getRun(stage.run_id)
   const state=pipeline.state==='CANCELLED'?'CANCELLED':pipeline.state==='PAUSED'?'PAUSED':'READY'
   await move(stage,state,stage.doc)
   await event(pipeline,stage.stage,state,'Khôi phục quyền xử lý đã hết hạn.')
  }
  const candidate=await one(claimQuery,stamp)
  if(candidate){
   const pipeline=await getRun(candidate.run_id)
   const stages=await stagesOf(pipeline.id)
   const ready=stages.find(s=>s.id===candidate.id)
   if(ready.state!=='READY'){
    await move(ready,'READY')
    ready.state='READY'
   }
   const lease=randomUUID(),outputs=Object.fromEntries(stages.filter(s=>completed.includes(s.state)).map(s=>[s.stage,s.doc.output]))
   const selection=pipeline.doc.ai?.stages[ready.stage]
   const doc={...ready.doc,inputFingerprint:digest({stage:ready.stage,generation:ready.doc.generation,
    configuration:pipeline.doc.configuration,selection,inputs:ready.doc.dependencies.map(k=>outputs[k]??null)}),
    ...(selection?{ai:{...ready.doc.ai,...selection}}:{})}
   if(pipeline.doc.activeSince)doc.activeBaseMs??=activeTime(pipeline,Date.now())
   delete doc.configuration
   await move(ready,'RUNNING',doc,{lease,expires,attempt:ready.attempt+(ready.doc.checkpoint?0:1)})
   return {pipeline,stage:{...ready,state:'RUNNING',doc,lease,expires},outputs}
  }
  return null
 })
}
