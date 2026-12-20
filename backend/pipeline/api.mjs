import {all,one,run,tx,now} from '../database.mjs'
import {check} from '../errors.mjs'
import {config} from '../config.mjs'
import {create,read} from '../repository.mjs'
import {guard,cloudEnabled} from '../access.mjs'
import {board} from '../storyboard.mjs'
import {production} from '../video-production.mjs'
import {quality} from '../quality.mjs'
import {timeline} from '../timeline.mjs'
import {schemas,schema} from '../text/schema.mjs'
import {modes,stageKeys,stageGraph,affectedStages,productionTemplates,completed,transitions} from '../../shared/pipeline.mjs'
import {input as shotInput} from '../../shared/production.mjs'
import {configuration,estimateBrief,isUuid,parseBrief,productionBrief} from './brief.mjs'
import {createRun,digest,event,getRun,history,json,move,setRun,stagesOf,tokenFor} from './store.mjs'
import {delivery,deliveryParts} from './delivery.mjs'
import {interruptPipeline,wakePipeline} from './worker.mjs'
import {workspaceResources} from './resources.mjs'
import {pipelineEta} from './eta.mjs'
import {acceptedIntake,inspectIntake,listRoughCuts} from './intake.mjs'
import {pipelineModels,requestedAI} from '../ai/pipeline-models.mjs'
import {studioForPipeline} from '../text/workflow.mjs'
import {sessionFor} from '../text/session.mjs'
import {storyAction} from './story.mjs'

const listSql='SELECT id,project,mode,state,revision,created,updated FROM pipeline_runs'
const locked=['RUNNING','CANCELLED','UNKNOWN']
const revision=(r,b)=>check(Number.isInteger(b.revision)&&r.revision===b.revision,'Quy trình đã thay đổi ở tab khác. Tải lại trạng thái.',409)
const allowed=()=>check(!config.features.portfolioGuest||config.features.portfolioMode==='demo','Xưởng tự động công khai chỉ mở trong bản Demo.',403)
function limits(settings){
 if(config.features.portfolioMode==='official'){
  const {brief:b,provider}=settings
  check(provider==='local'&&b.general.duration<=60&&b.output.fps===24&&!b.output.profile&&b.audio.voiceMode==='none',
   'Phiên dùng thử chỉ dựng từ tư liệu đã chọn, tối đa 60 giây ở 24 fps.',403)
 }else if(config.features.portfolioGuest){
  const {brief:b,provider}=settings
  check(provider==='mock'&&b.general.duration<=30&&b.general.duration*b.output.fps<=1440&&b.output.height<=540&&
   !b.output.profile&&b.audio.voiceMode!=='local'&&b.limits.concurrency===1&&b.limits.timeoutSeconds<=900,
   'Demo chỉ dùng Mock, tối đa 30 giây, 1.440 frame, một worker và không có cấu hình MP4 nâng cao.',403)
 }
 if((config.mode!=='test'||config.localControl)&&!config.features.portfolioGuest){
  check(settings.provider!=='mock'&&settings.brief.audio.voiceMode==='none','Local dùng clip thật và giọng nhập ngoài.',403)
 }
 const {input}=settings
 if(input.importedScript!==null)schema(schemas.Screenplay,input.importedScript)
}
async function full(id){
 const r=await getRun(id)
 check(r,'Không tìm thấy lần sản xuất.',404)
 const [stages,events]=await Promise.all([stagesOf(id),history(id)])
 return {run:{...r,token:undefined,fingerprint:undefined},stages:stages.map(s=>({...s,lease:undefined,expires:undefined,
  durationMs:s.doc.measuredMs??(s.started&&s.finished?Date.parse(s.finished)-Date.parse(s.started):null)})),events,
  progress:stages.reduce((n,s)=>n+s.progress,0)/stages.length}
}
async function add(b,client){
 check(isUuid(b.token),'Cần token tạo quy trình.')
 const spec=configuration(b)
 let ai=requestedAI(b.ai)
 limits(spec)
 if(ai.textMode==='CLOUD'){
  const access=guard(client,'text','screenplay')
  check(!config.features.portfolioGuest&&access.state==='READY'&&sessionFor('text',client)?.active,'Kiểm tra kết nối và bật Live Text AI trước.',403)
  const id=access.provider+':'+access.model
  check(['idea','script'].every(key=>!ai.models[key]||ai.models[key]===id),'Model cần khớp kết nối Text AI của phiên.')
  ai={...ai,models:{...ai.models,idea:id,script:id}}
 }
 if(spec.provider==='cloud'){
  guard(client,'video','generate')
  check(false,'Tạo từng clip qua dự toán Kling trong bước Clip. Không gửi cả quy trình lên Cloud.',403)
 }
 const fingerprint=digest({project:b.id||null,spec,...(b.ai?{ai}:{})})
 return tx(async()=>{
  const existing=await one('SELECT id,project,fingerprint FROM pipeline_runs WHERE token=?',b.token)
  if(existing){
   check(existing.fingerprint===fingerprint,'Token đã dùng cho đầu vào khác.',409)
   return {id:existing.id,project:existing.project,repeated:true}
  }
  if(config.features.portfolioGuest){
   const {n}=await one('SELECT count(*) AS n FROM pipeline_runs')
   check(n<4,'Mỗi phiên dùng thử hỗ trợ tối đa bốn lần sản xuất.',429)
  }
  const project=b.id?await read(b.id):await create({title:spec.brief.general.title||'Dự án sản xuất',ratio:spec.brief.output.ratio==='9:16'?'9:16':'16:9',
   count:3,secs:4,audio:true,shots:[],idea:spec.brief.general.idea,style:spec.brief.visual.style})
  check(project.status==='ACTIVE','Dự án chưa hoạt động.')
  const plan=await inspectIntake(project.id,spec)
  return createRun(project.id,b.token,fingerprint,{...spec,input:acceptedIntake(plan)},!b.id,await pipelineModels(project.id,spec,ai))
 })
}
async function impact(r,b){
 const stage=b.stage??'VIDEO_GENERATION'
 check(stageKeys.includes(stage),'Công đoạn không hợp lệ.')
 const affected=affectedStages([stage]),stages=await stagesOf(r.id)
 let result=[]
 const picked=b.shots??[],assets=b.assets??[]
 check(Array.isArray(picked)&&picked.length<=500&&picked.every(isUuid)&&Array.isArray(assets)&&assets.length<=100&&assets.every(isUuid),'Danh sách shot hoặc tài sản không hợp lệ.')
 if(stage==='VIDEO_GENERATION'&&(picked.length||assets.length||b.version||b.latest)){
  const ref=stages.find(s=>s.stage==='STORYBOARD_GENERATION').doc.output
  check(ref?.board,'Chưa có storyboard để tính ảnh hưởng.')
  let doc=await board({id:r.project,op:'get',board:ref.board,version:b.version??(b.latest?undefined:ref.version)})
  if(b.latest&&!b.version&&!['APPROVED','READY_FOR_GENERATION'].includes(doc.status))
   doc=await board({id:r.project,op:'get',board:ref.board,version:ref.version})
  const chosen=new Set([...picked,...doc.shots.filter(s=>s.assets.some(a=>assets.includes(a.id))).map(s=>s.id)])
  check(picked.every(id=>doc.shots.some(s=>s.id===id))&&(!assets.length||chosen.size>0),'Shot hoặc tài sản không thuộc storyboard.')
  const newVersion=doc.version!==ref.version
  if(newVersion){
   const old=await board({id:r.project,op:'get',board:ref.board,version:ref.version})
   check(doc.script===old.script,'Kịch bản đã đổi revision. Chọn lại đầu vào trong lần sản xuất mới.')
   const prior=new Map(old.shots.map(s=>[s.id,digest([shotInput(old,s),s.prompts])]))
   for(const shot of doc.shots)if(prior.get(shot.id)!==digest([shotInput(doc,shot),shot.prompts]))chosen.add(shot.id)
  }else if(!picked.length&&!assets.length)for(const shot of doc.shots)chosen.add(shot.id)
  let changed=true
  while(changed){
   const size=chosen.size
   for(const shot of doc.shots)if(chosen.has(shot.depends?.id))chosen.add(shot.id)
   changed=chosen.size!==size
  }
  check(['APPROVED','READY_FOR_GENERATION'].includes(doc.status),'Chọn phiên bản storyboard đã duyệt.')
  result=doc.shots.filter(s=>chosen.has(s.id)).map(s=>s.id)
  const targetSeconds=doc.shots.filter(s=>chosen.has(s.id)).reduce((n,s)=>n+s.frames/doc.options.fps,0)
  return {stages:newVersion?affectedStages(['SHOT_PLANNING']):affected,shots:result,reused:doc.shots.filter(s=>!chosen.has(s.id)).map(s=>s.id),
   storyboard:newVersion?{...ref,version:doc.version,count:doc.shots.length}:null,estimatedCost:r.doc.ai?.stages?.VIDEO_GENERATION?.mode==='CLOUD'?null:0,targetSeconds}
 }
 return {stages:affected,shots:result,reused:[],estimatedCost:affected.some(key=>r.doc.ai?.stages?.[key]?.mode==='CLOUD')?null:0,estimatedSeconds:null}
}
async function controlChild(r,s,action){
 const checkpoint=s?.doc.checkpoint
 if(!checkpoint?.job)return
 const id=r.project,job=checkpoint.job
 if(checkpoint.engine==='create'){
  const state=await production({id,op:'state',batch:job})
  if(action==='retry'){
   if(state.batch.state==='STOPPED')return 'new'
   for(const item of state.jobs.filter(x=>x.status==='FAILED')){
    const repair=item.provider==='MOCK_GENERATION'&&item.stage==='validate'&&/FFmpeg.*giải mã/i.test(item.error??'')
    await production({id,op:'job',job:item.id,action,...(repair?{stage:'render'}:{})})
   }
   return
  }
  if(action==='cancel')for(const item of state.jobs.filter(x=>['VALIDATING','RUNNING','DOWNLOADING','VERIFYING','PROCESSING'].includes(x.status)))
   await production({id,op:'job',job:item.id,action:'cancel'})
  const next=action==='cancel'?'stop':action
  if(action==='resume'?state.batch.state==='PAUSED':action==='pause'?state.batch.state==='RUNNING':['RUNNING','PAUSED'].includes(state.batch.state))
   await production({id,op:'batch',batch:job,action:next})
 }else if(checkpoint.engine==='enqueue'){
  const state=await quality({id,op:'state',run:job})
  if(action==='retry'){
   if(state.state==='CANCELLED')return 'new'
   for(const item of state.items.filter(x=>['FAILED','CANCELLED'].includes(x.state)))await quality({id,op:'queue',run:job,item:item.id,action})
  }else if(!state.done&&(action==='cancel'||action==='pause'&&state.state==='RUNNING'||action==='resume'&&state.state==='PAUSED')){
   await quality({id,op:'queue',run:job,action})
  }
 }else if(checkpoint.engine==='render'&&['cancel','retry'].includes(action)){
  const state=await one('SELECT state FROM timeline_renders WHERE project=? AND id=?',id,job)
  if((action==='cancel'?['PENDING','RUNNING']:['FAILED','CANCELLED']).includes(state?.state))
   await timeline({id,op:'job',job,action})
 }
}
async function command(b){
 const direction=await tx(async()=>{
  const r=await getRun(b.run)
  check(r,'Không tìm thấy quy trình.',404)
  revision(r,b)
  const stages=await stagesOf(r.id),current=stages.find(s=>!completed.includes(s.state))
  const selected=b.stage?stages.find(s=>s.stage===b.stage):current
  check(!b.stage||selected,'Công đoạn không hợp lệ.')
  const doc={...r.doc},op=b.op
  if(op==='mode'){
   check(!locked.includes(r.state)&&modes.includes(b.mode),'Tạm dừng rồi chọn chế độ hợp lệ.')
   doc.configuration={...doc.configuration,mode:b.mode}
   await setRun(r,r.state,doc,b.mode)
  }else if(op==='start'||op==='resume'||op==='run-stage'){
   check(['CREATED','PAUSED'].includes(r.state)||op==='resume'&&r.state==='BLOCKED','Quy trình chưa thể tiếp tục.',409)
   if(op==='run-stage')check(r.mode==='MANUAL'&&selected&&(!b.stage||b.stage===selected.stage)&&stageGraph[selected.stage].every(k=>stages.some(s=>s.stage===k&&completed.includes(s.state))),
    'Công đoạn chưa đủ đầu vào.',409)
   for(const s of stages.filter(x=>x.state==='CREATED'))await move(s,'PENDING')
   if(selected&&['PAUSED','BLOCKED'].includes(selected.state))await move(selected,'READY',selected.doc)
   if(op==='resume')await controlChild(r,selected,'resume')
   doc.startedAt=now()
   await setRun(r,'RUNNING',doc)
  }else if(op==='pause'||op==='cancel'){
   check(!b.stage||selected===current,'Chọn công đoạn đang xử lý.',409)
   check(op==='pause'?r.state==='RUNNING':!['COMPLETED','CANCELLED'].includes(r.state),'Không thể dừng quy trình.',409)
   await controlChild(r,selected,op)
   const target=op==='pause'?'PAUSED':'CANCELLED'
   if(selected&&transitions[selected.state]?.includes(target))await move(selected,target)
   await setRun(r,target,doc)
  }else if(op==='approve'||op==='reject'){
   check(r.state==='WAITING_APPROVAL'&&selected?.state==='WAITING_APPROVAL','Không có công đoạn đang chờ duyệt.',409)
   const approved=op==='approve'
   await move(selected,approved?'READY':'FAILED',{...selected.doc,approval:{status:approved?'APPROVED':'REJECTED',at:now(),
    note:typeof b.note==='string'?b.note.slice(0,300).replace(/sk-[\w-]+/gi,'[đã ẩn]'):''}})
   await setRun(r,approved?'RUNNING':'FAILED',doc)
  }else if(op==='retry'){
   check(selected&&['FAILED','BLOCKED','CANCELLED'].includes(selected.state)&&r.state!=='RUNNING','Không thể thử lại công đoạn.',409)
   check(selected.doc.retries<doc.configuration.brief.limits.retries,'Đã hết lượt thử lại.')
   const fresh=await controlChild(r,selected,'retry')==='new'
   const next={...selected.doc,retries:selected.doc.retries+1,message:null,
    checkpoint:fresh?null:selected.doc.checkpoint,generation:selected.doc.generation+(!selected.doc.checkpoint||fresh?1:0)}
   await move(selected,'READY',next)
   await setRun(r,'RUNNING',{...doc,startedAt:now()})
  }else if(op==='reconcile'){
   check(r.state==='UNKNOWN'&&selected?.state==='UNKNOWN'&&b.confirmed===true,'Xác nhận đã đối soát ở trình chỉnh sửa tương ứng.',409)
   if(selected.doc.checkpoint?.engine==='create'){
    const state=await production({id:r.project,op:'state',batch:selected.doc.checkpoint.job})
    check(!state.jobs.some(j=>j.status==='UNKNOWN'),'Hãy đối soát từng job trước.')
   }
   await move(selected,'READY',{...selected.doc,checkpoint:null,generation:selected.doc.generation+1})
   await setRun(r,'PAUSED',doc)
  }else if(op==='regenerate'){
   check(!locked.includes(r.state)&&doc.regenerations<doc.configuration.brief.limits.maxRegenerations,'Tạm dừng hoặc kiểm tra giới hạn tạo lại.')
   const preview=await impact(r,b),key=b.stage??'VIDEO_GENERATION'
   const prior=stages.find(s=>s.stage===key)
   check(prior?.started,'Chỉ tạo lại công đoạn đã bắt đầu.')
   if(b.aiModel){
    const task=doc.ai?.stages[key]?.task
    check(task,'Công đoạn này chưa có cấu hình model được lưu.')
    check(doc.ai.stages[key].mode!=='CLOUD','Tạo lần sản xuất mới để đổi model Cloud đã ghim.',409)
    const ai=requestedAI({profile:doc.ai.profile,textMode:doc.ai.textMode,models:{...doc.ai.models,[task]:b.aiModel}})
    const latest=await pipelineModels(r.project,doc.configuration,ai)
    doc.ai={...doc.ai,models:latest.models,stages:{...doc.ai.stages,[key]:latest.stages[key]}}
   }
   if(b.brief){
    const next=productionBrief(b.brief),old=doc.configuration.brief
    const permitted=key==='FINAL_RENDER'?{...old,output:{...old.output,profile:next.output.profile,burnSubtitles:next.output.burnSubtitles}}:
     key==='AUDIO_MIXING'?{...old,audio:{...old.audio,musicAsset:next.audio.musicAsset,targetLufs:next.audio.targetLufs}}:old
    check(digest(next)===digest(permitted),'Thay đổi nằm ngoài phạm vi công đoạn.')
    doc.configuration={...doc.configuration,brief:next};limits(doc.configuration)
   }
   if(preview.storyboard){
    const storyboard=stages.find(s=>s.stage==='STORYBOARD_GENERATION')
    await move(storyboard,storyboard.state,{...storyboard.doc,output:preview.storyboard,outputFingerprint:digest(preview.storyboard)},{progress:1})
   }
   for(const s of stages.filter(s=>preview.stages.includes(s.stage)&&s.state!=='CREATED')){
    if(s.state!=='OUTDATED')await move(s,'OUTDATED')
    await move({...s,state:'OUTDATED',lease:null},'PENDING',{dependencies:s.doc.dependencies,generation:s.doc.generation+1,retries:0,
     previous:[...(s.doc.previous??[]),{output:s.doc.output,outputFingerprint:s.doc.outputFingerprint,completed:s.finished}].slice(-8)},{progress:0})
   }
   doc.regenerations++;doc.startedAt=now()
   delete doc.etaBaseline
   delete doc.etaEvaluation
   if(key==='VIDEO_GENERATION')doc.affectedShots=preview.storyboard?null:preview.shots
   await setRun(r,'RUNNING',doc)
  }else check(false,'Lệnh điều phối không hợp lệ.')
  await event(r,b.stage??null,op.toUpperCase(),'Lệnh '+op)
  return {id:r.id,stop:['pause','cancel'].includes(op)}
 })
 if(direction.stop)interruptPipeline(direction.id)
 wakePipeline()
 return full(direction.id)
}
export async function pipeline(b,client){
 if(b.op==='story')return storyAction(b,client,add,command)
 allowed()
 if(b.op==='resources'){
  check(!config.features.portfolioGuest,'Chỉ mở số liệu hệ thống ở Local.',403)
  return workspaceResources()
 }
 if(b.op==='parse')return parseBrief(b.prompt)
 if(b.op==='estimate'){
  const settings=configuration(b);limits(settings);return estimateBrief(settings.brief,settings.provider,settings.input)
 }
 if(b.op==='preflight'){
  const spec=configuration(b);limits(spec)
  const {artifacts,missing,stages,requestedStart}=await inspectIntake(b.id,spec)
  return {artifacts,missing,stages,requestedStart}
 }
 if(b.op==='rough-cuts'){
  check(isUuid(b.id),'Dự án không hợp lệ.')
  await read(b.id)
  return {cuts:await listRoughCuts(b.id)}
 }
 if(b.op==='templates')return {builtin:productionTemplates,custom:(await all('SELECT * FROM pipeline_templates ORDER BY updated DESC LIMIT 50')).map(x=>({...x,doc:JSON.parse(x.doc)}))}
 if(b.op==='save-template'){
  check(!config.features.portfolioGuest,'Mẫu cá nhân chỉ lưu ở Local.',403)
  const id=b.template??crypto.randomUUID(),doc=productionBrief(b.brief)
  check(isUuid(id)&&typeof b.name==='string'&&b.name.trim().length>0&&b.name.length<=100&&!/sk-[\w-]{6,}/i.test(b.name),'Tên mẫu không hợp lệ.')
  await run('INSERT INTO pipeline_templates(id,name,doc,updated) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,doc=excluded.doc,updated=excluded.updated',id,b.name.trim(),json(doc),now())
  return {id}
 }
 if(b.op==='create')return add(b,client)
 if(b.op==='list'){
  const page=b.limit??80
  check(Number.isInteger(page)&&page>=1&&page<=80,'Giới hạn trang cần từ 1 đến 80.')
  const conditions=[],params=[]
  if(b.id){check(isUuid(b.id),'Dự án không hợp lệ.');conditions.push('project=?');params.push(b.id)}
  if(b.before){
   const {updated,id}=b.before
   check(isUuid(id)&&typeof updated==='string'&&updated.length===24&&Number.isFinite(Date.parse(updated)),'Mốc phân trang không hợp lệ.')
   conditions.push('(updated<? OR (updated=? AND id<?))');params.push(updated,updated,id)
  }
  const rows=await all(listSql+(conditions.length?' WHERE '+conditions.join(' AND '):'')+' ORDER BY updated DESC,id DESC LIMIT ?',...params,page+1)
  const runs=rows.slice(0,page),last=runs.at(-1)
  return {runs,next:rows.length>page?{updated:last.updated,id:last.id}:null}
 }
 if(b.op==='get')return full(b.run)
 const r=await getRun(b.run)
 check(r,'Không tìm thấy quy trình.',404)
 if(['text-preview','text-submit'].includes(b.op)){
  check(!config.features.portfolioGuest&&cloudEnabled(client),'Chỉ hỗ trợ Text AI Live trong Local.',403)
  check(r.state==='BLOCKED','Công đoạn chưa chờ xác nhận.',409)
  revision(r,b)
  const stage=(await stagesOf(r.id)).find(s=>s.stage===b.stage&&s.state==='BLOCKED')
  const selected=r.doc.ai?.stages[b.stage]
  const step={IDEA_GENERATION:'ideas',SCRIPT_GENERATION:'screenplay'}[b.stage]
  check(selected?.mode==='CLOUD'&&stage&&step,'Công đoạn này không dùng Text AI Cloud.')
  const project=await read(r.project)
  const {selection}=selected
  const args={op:b.op==='text-preview'?'preview':'generate',id:r.project,rev:project.rev,step,
   count:step==='ideas'?3:undefined,expectedProvider:selection.provider,expectedModel:selection.providerModel,
   modelId:selection.model,token:b.token,confirmation:b.confirmation,
   operation:tokenFor(stage.id,step,stage.doc.generation)}
  return studioForPipeline(args,client,{runId:r.id,stage:stage.stage,pinned:selection,promptVersion:selected.promptVersion,
   fps:r.doc.configuration.brief.output.fps})
 }
 if(b.op==='eta')return pipelineEta(r)
 if(b.op==='duplicate')return add({...r.doc.configuration,id:r.project,token:b.token,...(r.doc.ai?{ai:{profile:r.doc.ai.profile,textMode:r.doc.ai.textMode,models:r.doc.ai.models}}:{})},client)
 if(b.op==='impact')return impact(r,b)
 if(b.op==='package'){
  check(!config.features.portfolioGuest,'Dùng gói có sẵn trong bản Demo.',403)
  check(r.state==='COMPLETED'&&Array.isArray(b.parts)&&b.parts.every(p=>deliveryParts.includes(p)),'Gói bàn giao chưa sẵn sàng.')
  const outputs=Object.fromEntries((await stagesOf(r.id)).filter(s=>completed.includes(s.state)).map(s=>[s.stage,s.doc.output]))
  return (await delivery({id:r.project,pipeline:r,settings:r.doc.configuration,outputs},[...new Set(b.parts)])).output
 }
 return command(b)
}
