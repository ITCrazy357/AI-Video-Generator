import {stageGraph,orderedStages,completed} from './pipeline.mjs'

const order=orderedStages(stageGraph)
const videoWork=new Set(['VIDEO_GENERATION','QUALITY_CONTROL','ROUGH_CUT','FINAL_RENDER','FINAL_VERIFICATION'])
const timeWork=new Set(['VOICE_PRODUCTION','AUDIO_MIXING','SUBTITLE_GENERATION','DELIVERY'])
const ratioOf=value=>{const [w,h]=value.split(':').map(Number);return w/h}
export function workload(configuration,estimated,frames,availableWorkers=Infinity){
 const {brief,provider,input={}}=configuration,o=brief.output,p=o.profile
 const height=p?(p.aspect==='9:16'?Number(p.size)*16/9:Number(p.size)):o.height
 const ratio=ratioOf(p?.aspect??o.ratio)
 const [n,d]=(p?.fps&&p.fps!=='source'?p.fps:o.fps+'/1').split('/').map(Number)
 return {provider,codec:p?.codec??'h264',encoder:p?.encoder??'cpu',seconds:frames?frames/(n/d):brief.general.duration,
  fps:n/d,pixels:height*height*ratio,shots:estimated?.shots??1,workers:Math.max(1,Math.min(brief.limits.concurrency,availableWorkers)),
  route:input.sequence||input.rough||input.roughExport?'existing-picture':input.board?'board':'creative',
  audio:Boolean(input.audio?.length||brief.audio.musicAsset||brief.audio.voiceMode!=='none'||brief.audio.requireAudio),
  captions:Boolean(input.subtitles||brief.audio.subtitles)}
}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const median=values=>{
 const order=values.sort((a,b)=>a-b),half=Math.floor(order.length/2)
 return order.length%2?order[half]:(order[half-1]+order[half])/2
}
function estimateStage(key,target,history){
 const candidates=history.flatMap(({work,stages})=>{
  const ms=stages[key]
  if(!Number.isFinite(ms)||ms<0||work.provider!==target.provider)return []
  if(key==='FINAL_RENDER'&&(work.codec!==target.codec||work.encoder!==target.encoder))return []
  if((videoWork.has(key)||timeWork.has(key))&&work.route!==target.route)return []
  const frameRatio=target.seconds*target.fps/(work.seconds*work.fps)
  const distance=Math.abs(Math.log(frameRatio))+Math.abs(Math.log(target.pixels/work.pixels))+
   Math.abs(Math.log(target.workers/work.workers))+(work.route===target.route?0:4)+
   (work.audio===target.audio?0:2)+(work.captions===target.captions?0:2)
  const concurrency=['VIDEO_GENERATION','QUALITY_CONTROL'].includes(key)?clamp(work.workers/target.workers,.5,2):1
  const scale=videoWork.has(key)?clamp(frameRatio*Math.sqrt(target.pixels/work.pixels)*concurrency,.2,5):
   timeWork.has(key)?clamp(target.seconds/work.seconds,.25,4):clamp((target.shots+5)/(work.shots+5),.4,2.5)
  return [{ms:ms*scale,distance}]
 }).sort((a,b)=>a.distance-b.distance).slice(0,7)
 return candidates.length>=2?Math.round(median(candidates.map(x=>x.ms))):null
}
export function activeTime(run,now){
 const doc=run.doc
 return (doc.activeMs??0)+(doc.activeSince&&run.state==='RUNNING'?Math.max(0,now-Date.parse(doc.activeSince)):0)
}
export function estimatePipeline(run,stages,history,now=Date.now(),availableWorkers=Infinity){
 const work=workload(run.doc.configuration,run.doc.estimate,null,availableWorkers)
 const elapsedMs=activeTime(run,now),byStage=new Map(stages.map(s=>[s.stage,s]))
 const estimates={},finish={}
 let completeModel=true
 for(const key of order){
  const s=byStage.get(key)
  if(!s||completed.includes(s.state)){finish[key]=0;continue}
  const historical=estimateStage(key,work,history)
  const age=Number.isFinite(s.doc.activeBaseMs)?Math.max(0,elapsedMs-s.doc.activeBaseMs):0
  const inProgress=run.state==='RUNNING'&&['READY','RUNNING'].includes(s.state)&&s.progress>=.15&&s.progress<1
  const observed=inProgress?age*(1-s.progress)/s.progress:null
  const expected=historical==null?null:Math.max(0,historical-age)
  const remaining=observed==null?expected:expected==null?observed:(observed+expected)/2
  estimates[key]={expectedMs:historical,remainingMs:remaining==null?null:Math.round(remaining)}
  if(remaining==null)completeModel=false
  const dependencies=stageGraph[key]
  finish[key]=dependencies.some(k=>finish[k]==null)||remaining==null?null:
   Math.max(0,...dependencies.map(k=>finish[k]))+remaining
 }
 const pending=Object.keys(estimates)
 // The current scheduler claims one stage per run. The DAG supplies a lower bound,
 // while the sum accounts for branches that share the pipeline's single worker.
 const remainingMs=!pending.length?0:completeModel&&run.state==='RUNNING'?
  pending.reduce((sum,key)=>sum+estimates[key].remainingMs,0):null
 const video=byStage.get('VIDEO_GENERATION'),render=byStage.get('FINAL_RENDER')
 const shotCount=video?.doc.output?.shots?.length??video?.doc.checkpoint?.jobs?.filter(j=>j.state==='COMPLETED').length??0
 const measured=s=>s?.doc.measuredMs??(Number.isFinite(s?.doc.activeBaseMs)?elapsedMs-s.doc.activeBaseMs:0)
 const videoMs=measured(video),renderMs=measured(render)
 const decoded=render?.doc.output?.frames??(render?.progress?Math.floor(work.seconds*work.fps*render.progress):0)
 const renderFps=renderMs>0&&decoded?decoded/(renderMs/1000):null
 return {elapsedMs,estimates,remainingMs,completeAt:remainingMs==null||run.state!=='RUNNING'?null:new Date(now+remainingMs).toISOString(),
  criticalPathMs:completeModel&&pending.length?Math.max(...pending.map(k=>finish[k])):null,
  shotsPerMinute:shotCount&&videoMs>0?shotCount*60000/videoMs:null,renderFps,renderSpeed:renderFps==null?null:renderFps/work.fps,
  evaluation:run.doc.etaEvaluation??null}
}
