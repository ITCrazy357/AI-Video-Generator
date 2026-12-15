import {all,one} from '../database.mjs'
import {estimatePipeline,workload} from '../../shared/pipeline-eta.mjs'
import {stagesOf} from './store.mjs'
import {MAX_MEDIA_WORKERS,renderRunning,qualityRunning} from '../worker-runtime.mjs'

const included="SELECT id,doc FROM pipeline_runs WHERE state='COMPLETED' AND id<>? ORDER BY updated DESC LIMIT 40"
const stageSamples="SELECT run_id,stage,state,json_extract(doc,'$.measuredMs') measured FROM pipeline_stages WHERE state IN ('COMPLETED','SKIPPED') "+
 "AND run_id IN ("+included.replace('id,doc','id')+")"
let cache
export function resetEtaHistory(){cache=null}
async function history(id){
 const includedAt=Date.now()
 if(cache?.exclude===id&&includedAt-cache.time<15000)return cache.values
 const [runs,samples]=await Promise.all([all(included,id),all(stageSamples,id)])
 const byRun=new Map(runs.map(({id,doc})=>{
  const {configuration,estimate}=JSON.parse(doc)
  return [id,{work:workload(configuration,estimate,null,MAX_MEDIA_WORKERS),stages:{}}]
 }))
 for(const s of samples){
  const record=byRun.get(s.run_id)
  if(record&&s.measured!=null)record.stages[s.stage]=s.state==='SKIPPED'?0:Number(s.measured)
 }
 const values=[...byRun.values()]
 cache={exclude:id,time:includedAt,values}
 return values
}
export async function pipelineEta(run,stages,now=Date.now()){
 const data=stages??await stagesOf(run.id)
 const competing=run.state==='RUNNING'?(await one(
  "SELECT (SELECT count(*) FROM generation_jobs WHERE project<>? AND batch IS NOT NULL AND status IN ("+renderRunning+"))+"+
  "(SELECT count(*) FROM quality_items WHERE project<>? AND state IN ("+qualityRunning+"))+"+
  "(SELECT count(*) FROM timeline_renders WHERE project<>? AND state IN ('RUNNING','CANCEL_REQUESTED')) AS n",
  run.project,run.project,run.project)).n:0
 return estimatePipeline(run,data,await history(run.id),now,MAX_MEDIA_WORKERS-competing)
}
