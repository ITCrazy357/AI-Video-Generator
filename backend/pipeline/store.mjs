import {randomUUID,createHash} from 'node:crypto'
import {all,one,run,tx,now} from '../database.mjs'
import {check} from '../errors.mjs'
import {signalProject} from '../project-events.mjs'
import {stageGraph,orderedStages,completed,transitions} from '../../shared/pipeline.mjs'
import {estimateBrief} from './brief.mjs'

export const json=JSON.stringify
export const digest=value=>createHash('sha256').update(json(value)).digest('hex')
export function tokenFor(...parts){
 const h=digest(parts)
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)
}
const parsed=row=>row&&({...row,doc:JSON.parse(row.doc)})
export const getRun=async id=>parsed(await one('SELECT * FROM pipeline_runs WHERE id=?',id))
export const stagesOf=async id=>(await all('SELECT * FROM pipeline_stages WHERE run_id=? ORDER BY position',id)).map(parsed)
export const history=async id=>await all('SELECT stage,state,message,created FROM pipeline_events WHERE run_id=? ORDER BY created DESC,id DESC LIMIT 160',id)
export async function event(pipeline,stage,state,message=state){
 await run('INSERT INTO pipeline_events(id,run_id,stage,state,message,created) VALUES(?,?,?,?,?,?)',randomUUID(),pipeline.id,stage,state,message,now())
 signalProject(pipeline.project)
}
export async function setRun(pipeline,state,doc=pipeline.doc,mode=pipeline.mode){
 await run('UPDATE pipeline_runs SET state=?,doc=?,mode=?,revision=revision+1,updated=? WHERE id=?',state,json(doc),mode,now(),pipeline.id)
 signalProject(pipeline.project)
}
export async function createRun(project,token,fingerprint,configuration,owned){
 const id=randomUUID(),stamp=now()
 const doc={configuration,owned,estimate:estimateBrief(configuration.brief,configuration.provider,configuration.input),regenerations:0}
 await run('INSERT INTO pipeline_runs(id,project,token,fingerprint,mode,state,revision,doc,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)',id,project,token,fingerprint,configuration.mode,'CREATED',1,json(doc),stamp,stamp)
 for(const [i,key] of orderedStages(stageGraph).entries()){
  await run('INSERT INTO pipeline_stages(id,run_id,stage,position,state,doc) VALUES(?,?,?,?,?,?)',
   randomUUID(),id,key,i,'CREATED',json({dependencies:stageGraph[key],generation:0,retries:0}))
 }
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
 return tx(async()=>{
  for(const stage of (await all("SELECT * FROM pipeline_stages WHERE state='RUNNING' AND expires<=?",now())).map(parsed)){
   const pipeline=await getRun(stage.run_id)
   const state=pipeline.state==='CANCELLED'?'CANCELLED':pipeline.state==='PAUSED'?'PAUSED':'READY'
   await move(stage,state,stage.doc)
   await event(pipeline,stage.stage,state,'Khôi phục quyền xử lý đã hết hạn.')
  }
  const pipelines=(await all("SELECT r.* FROM pipeline_runs r JOIN projects p ON r.project=p.id WHERE r.state='RUNNING' "+
   "AND p.status='ACTIVE' ORDER BY r.updated ASC LIMIT 40")).map(parsed)
  for(const pipeline of pipelines){
   const stages=await stagesOf(pipeline.id)
   if(stages.some(x=>x.state==='RUNNING'))continue
   const ready=stages.find(s=>['PENDING','READY','RETRYING'].includes(s.state)&&(!s.next_at||s.next_at<=now())&&
    s.doc.dependencies.every(key=>stages.some(d=>d.stage===key&&completed.includes(d.state))))
   if(!ready)continue
   if(ready.state!=='READY'){
    await move(ready,'READY')
    ready.state='READY'
   }
   const lease=randomUUID(),outputs=Object.fromEntries(stages.filter(s=>completed.includes(s.state)).map(s=>[s.stage,s.doc.output]))
   const doc={...ready.doc,inputFingerprint:digest({stage:ready.stage,configuration:pipeline.doc.configuration,
    inputs:ready.doc.dependencies.map(k=>outputs[k]??null)}),configuration:pipeline.doc.configuration}
   await move(ready,'RUNNING',doc,{lease,expires,attempt:ready.attempt+(ready.doc.checkpoint?0:1)})
   return {pipeline,stage:{...ready,state:'RUNNING',doc,lease,expires},outputs}
  }
  return null
 })
}
