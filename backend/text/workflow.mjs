import {randomUUID as uid} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {all,one,run,tx,now} from '../database.mjs'
import {commit,current,read} from '../repository.mjs'
import {check,PublicError} from '../errors.mjs'
import {text} from '../validators.mjs'
import {authorizeAI,executeText} from '../ai/gateway.mjs'
import {activateText,lookUpText,recordTextInvoice,submitText,textQuote} from '../ai/text-live.mjs'
import {markContent,usageEntry} from '../ai/ledger.mjs'
import {schema,schemas,screenplay,brief,locks,review} from './schema.mjs'
import {defaults,config,models} from './config.mjs'
import {prompt} from './prompts.mjs'
import {allocateFrames,durationReport,intelligenceOutput,intelligencePrompt,intelligenceSteps,mergeChapters,mockIntelligence} from './intelligence.mjs'
import {library,load as libraryState} from '../library.mjs'
import {blank,norm} from '../../shared/creative.mjs'

import {inspect,manage,cloudEnabled} from '../access.mjs'
import {decision} from '../../shared/ai-contract.mjs'
import {sessionFor,startRequest,cancel} from './session.mjs'
const json=JSON.stringify
const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
const pipelineContext=Symbol('pipeline text context')
export function studioForPipeline(body,client,context){
 return studio({...body,[pipelineContext]:context},client)
}
export function initial(p){
 const fields=Object.keys(schemas.CreativeBrief.properties)
 const brief=Object.fromEntries(fields.map(k=>[k,'']))
 Object.assign(brief,{title:p.title,idea:p.idea,aspect:p.ratio,style:p.style,language:'Tiếng Việt',dialogue:'auto',narration:'auto',duration:60,characters:-1,creativity:65})
 return {brief,config:{...defaults},status:'DRAFT',ideas:[],favorites:[],selected:[],locked:[],decisions:{},stages:{},mode:'STANDARD'}
}
function checkIdea(i){
 schema(schemas.GeneratedIdea,i)
 check(i.id.trim()&&i.title.trim()&&i.logline.trim()&&i.duration>0&&i.sceneCount>0,'Ý tưởng không hợp lệ.')
}
function reset(s){
 s.status='DRAFT';s.decisions={};delete s.proposal;delete s.review;delete s.continuity
}
function edited(s){
 reset(s)
 // Continuing from an edited screenplay must never regenerate the upstream outline.
 s.stages={direction:s.direction?'DONE':'SKIPPED',outline:s.outline?'DONE':'SKIPPED',screenplay:'DONE',dialogue:'SKIPPED'}
}
async function record(p,s,reason,extra={}){
 s.meta={parent:p.rev,created:now(),reason,...extra}
 const result=await commit(p.id,{...p,studio:s})
 return await view(result)
}
const log=async id=>await all('SELECT * FROM usage_logs WHERE project=? AND job IS NULL ORDER BY rowid DESC',id)
const hold=r=>JSON.parse(r.meta||'{}').hold??r.estimate??0
const spent=rows=>rows.reduce((sum,r)=>sum+(r.cost??hold(r)),0)
function accounting(usage,budget){
 const totals={requests:usage.length,input:0,output:0,total:0,elapsed:0,actual:0,estimated:0,reserved:0,unknown:0,unpriced:0}
 for(const r of usage){
  totals.input+=r.input_tokens??0;totals.output+=r.output_tokens??0;totals.total+=r.total_tokens??0
  totals.elapsed+=r.elapsed_ms??0
  if(r.cost===null){totals.unknown++;totals.reserved+=hold(r)}else totals.actual+=r.cost
  if(r.estimate===null||JSON.parse(r.meta||'{}').hold==null)totals.unpriced++;else totals.estimated+=r.estimate
 }
 totals.remaining=budget-spent(usage)
 return totals
}
async function view(p){
 const s=p.studio||initial(p),usage=await log(p.id)
 return {id:p.id,rev:p.rev,title:p.title,studio:s,models,usage,accounting:accounting(usage,s.config.budget),state:usage.some(r=>r.status==='GENERATING')?'GENERATING':s.status,spent:spent(usage),warning:spent(usage)>=s.config.budget*s.config.threshold/100,
 versions:await all(`SELECT rev,created,json_extract(doc,'$.studio.status') status,json_extract(doc,'$.studio.meta.reason') reason
 FROM scripts WHERE project=? AND json_type(doc,'$.studio')='object' ORDER BY rev DESC`,p.id)}
}
async function local(b){
 const p=await current(b),s=p.studio||initial(p)
 const {op}=b
 if(op==='manual'){
  check(!s.script,'Dự án đã có kịch bản.',409)
  const blank=schema=>Object.fromEntries(Object.keys(schema.properties).map(k=>[k,'']))
  const duration=s.brief.duration||p.secs||4
  s.script=screenplay({...blank(schemas.Screenplay),title:s.brief.title,characters:[],locations:[],factChecks:[],totalDuration:duration,
   scenes:[{...blank(schemas.ScriptScene),sceneId:uid(),sceneNumber:1,title:'Cảnh 1',characters:[],dialogue:[],narration:{text:''},soundEffects:[],startTime:0,endTime:duration,duration}]},s.brief,false)
  edited(s)
  return await record(p,s,'Tự soạn kịch bản')
 }else if(op==='save'){
  if(b.config)s.config=config(b.config)
  if(b.mode){check(['STANDARD','QUICK','PROFESSIONAL'].includes(b.mode));s.mode=b.mode}
  if(b.brief&&!equal(s.brief,b.brief)){
   s.brief=brief(b.brief);s.stages={};delete s.outline;delete s.direction;reset(s)
  }
  if(b.ideas){
   check(Array.isArray(b.ideas)&&s.ideas.length===b.ideas.length)
   b.ideas.forEach((i,k)=>{checkIdea(i);check(i.id===s.ideas[k].id)})
   if(s.selected.some(id=>!equal(s.ideas.find(i=>i.id===id),b.ideas.find(i=>i.id===id)))){
    s.stages={};delete s.outline;delete s.direction;reset(s)
   }
   s.ideas=b.ideas
  }
  for(const key of ['selected','favorites'])if(b[key]){
   check(Array.isArray(b[key])&&b[key].every(id=>s.ideas.some(i=>i.id===id)))
   if(key==='selected'&&!equal(b[key],s.selected)){s.stages={};delete s.outline;delete s.direction;reset(s)}
   s[key]=[...new Set(b[key])]
  }
  if(b.outline&&!equal(b.outline,s.outline)){
   s.outline=schema(schemas.StoryOutline,b.outline)
   check(s.outline.beats.length>0,'Dàn ý trống.')
   s.stages={direction:s.direction?'DONE':'SKIPPED',outline:'DONE'};reset(s)
  }
  if(b.script&&!equal(b.script,s.script)){
   locks(s.script,b.script,s.locked)
   s.script=screenplay(b.script,s.brief,false)
   edited(s)
  }
 }else if(op==='lock'){
  check(s.script?.scenes.some(a=>a.sceneId===b.sceneId))
  s.locked=s.locked.includes(b.sceneId)?s.locked.filter(x=>x!==b.sceneId):[...s.locked,b.sceneId]
 }else if(op==='decide'){
  check(['accepted','rejected'].includes(b.choice)&&s.review?.criteria.some(c=>c.name===b.name&&c.suggestions[b.index]))
  s.decisions[b.name+'-'+b.index]=b.choice
 }else if(op==='reconcile'){
  check(b.confirmed===true&&uuid(b.request),'Cần đối soát riêng.')
  check(!await usageEntry(b.request),'Xem đối soát ở Kiểm thử AI văn bản.',409)
  const result=await run("UPDATE usage_logs SET status='FAILED' WHERE project=? AND id=? AND job IS NULL AND status='UNKNOWN'",p.id,b.request)
  check(result.changes===1,'Không tìm thấy tác vụ chưa rõ.')
 }else if(op==='publish-profile'){
  const data=await libraryState(p.id)
  const type={characters:'character',environments:'environment'}[b.type]
  const proposal=s.intelligence?.proposals?.[b.type+':project']
  const item=proposal?.data[b.type]?.find(entry=>entry.name===b.name)
  check(type&&item&&proposal.request===b.request,'Đề xuất hồ sơ không còn khớp.',409)
  const existing=data.items.find(a=>a.type===type&&norm(a.name)===norm(item.name))
  check(!existing,'Hồ sơ đã có trong thư viện. Mở hồ sơ để đối chiếu và giữ khóa.',409)
  const profile=blank(type,item.name)
  const map=type==='character'?{role:'Vai trò',ageGroup:'Tuổi',appearance:'Ngoại hình mô tả',hairstyle:'Kiểu tóc',outfit:'Mô tả trang phục',
   accessories:'Phụ kiện',personality:'Tính cách',speakingStyle:'Cách nói',relationships:'Quan hệ',distinctive:'Dấu hiệu',continuity:'Quy tắc',references:'Yêu cầu ảnh tham chiếu'}:
   {time:'Thời điểm',weather:'Thời tiết',architecture:'Kiến trúc',lighting:'Ánh sáng',palette:'Bảng màu',atmosphere:'Không khí',spatialLayout:'Bố cục',props:'Đạo cụ đề xuất'}
  profile.fields=Object.fromEntries(Object.entries(map).map(([key,label])=>[label,text([item[key]].flat().join(' · '),12000)]))
  await library({op:'save',id:p.id,rev:p.rev,seq:data.seq,item:profile})
  return view(p)
 }else if(op==='save-text-prompt'){
  const key=b.kind+':'+b.sceneId
  const saved=s.intelligence?.proposals?.[key]
  check(['enhance','motion'].includes(b.kind)&&saved&&saved.request===b.request&&s.script?.scenes.some(scene=>scene.sceneId===b.sceneId),
   'Prompt không tồn tại hoặc đã thay phiên bản.',409)
  if(b.locked===false)saved.locked=false
  else{
   check(!saved.locked,'Mở khóa prompt trước khi sửa.')
   if(b.prompt!==undefined){check(typeof b.prompt==='string'&&b.prompt.trim(),'Nhập nội dung prompt.');saved.data.prompt=text(b.prompt,12000)}
   if(b.locked===true)saved.locked=true
  }
 }else if(op==='assemble-chapters'){
  const combined=mergeChapters(s)
  if(s.script){
   locks(s.script,combined,s.locked)
   s.beforeProposal=s.status;s.proposal={script:combined,reason:'Ghép các chương đã hoàn thành'};s.status='REVISION_REQUESTED'
  }else{
   s.script=combined;edited(s)
  }
 }else if(op==='reset-chapter-plan'){
  if(s.intelligence)delete s.intelligence.chapters
 }else if(op==='approve'){
  screenplay(s.script,s.brief)
  check(!s.proposal,'Cần xử lý đề xuất trước.')
  s.status='APPROVED'
 }else if(op==='archive')s.status='ARCHIVED'
 else if(op==='apply'||op==='discard'){
  check(s.proposal,'Không có bản sửa.')
  if(op==='apply'){
   locks(s.script,s.proposal.script,s.locked)
   s.script=screenplay(s.proposal.script,s.brief)
   const reason=s.proposal.reason
   edited(s)
   return await record(p,s,reason,{source:p.rev})
  }
  s.status=s.beforeProposal||'DRAFT';delete s.proposal
 }else if(op==='restore'){
  check(Number.isInteger(b.version))
  const old=(await read(p.id,b.version)).studio
  check(old,'Bản cũ chưa có kịch bản.')
  return await record(p,{...old,config:s.config,status:'DRAFT'},'Khôi phục #'+b.version)
 }else check(false)
 return await record(p,s,op)
}
function context(s,b){
 const selected=s.ideas.filter(i=>s.selected.includes(i.id))
 const task={instruction:text(b.instruction,4000),sceneId:text(b.sceneId,100),selected:text(b.selected,10000),start:Number.isInteger(b.start)?b.start:undefined,end:Number.isInteger(b.end)?b.end:undefined}
 check(!task.selected||task.sceneId,'Thiếu cảnh được chọn.')
 if(b.step==='ideas'){
  check([1,3,5,10].includes(b.count)&&(![1].includes(b.count)||selected.length>0))
  if(task.instruction==='combine')check(selected.length>=2,'Chọn ít nhất hai ý tưởng.')
  if(task.instruction==='variation')check(selected.length===1,'Chọn một ý tưởng.')
 }
 if(['dialogue','review','continuity','revision'].includes(b.step))check(s.script,'Chưa có kịch bản.')
 if(b.step==='revision'){
  check(task.instruction.trim(),'Nhập yêu cầu sửa.')
  if(task.sceneId){
   const scene=s.script.scenes.find(a=>a.sceneId===task.sceneId)
   check(scene&&!s.locked.includes(task.sceneId),'Cảnh đã khóa hoặc không tồn tại.')
   if(task.selected)check(Number.isInteger(task.start)&&Number.isInteger(task.end)&&task.start>=0&&task.end<=scene.action.length&&scene.action.slice(task.start,task.end)===task.selected,'Đoạn chọn đã đổi.')
  }
 }
 return {brief:s.brief,selected,prior:s.ideas.map(i=>i.logline),count:b.count,task,direction:s.direction,outline:s.outline,script:s.script,locked:s.locked}
}
function integrate(s,step,x,c){
 if(step==='ideas'){
  check(x.ideas.length===c.count,'Số ý tưởng sai.')
  const key=v=>v.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  for(const i of x.ideas){
   checkIdea(i)
   check(!s.ideas.some(j=>j.id===i.id||key(j.logline)===key(i.logline)||key(j.title)===key(i.title)),'Trùng ý tưởng.')
   s.ideas.push(i)
  }
 }else if(step==='direction'||step==='outline'){
  if(step==='outline')check(x.beats.length&&x.beats.every(v=>v.trim()),'Dàn ý trống.')
  s[step]=x
  if(step==='direction'){s.stages={};delete s.outline}
  else s.stages={direction:s.stages.direction||'SKIPPED'}
 }else if(step==='review'||step==='continuity'){
  s[step]=review(x,s.script)
  if(step==='review'){s.decisions={};if(s.status!=='APPROVED')s.status='IN_REVIEW'}
 }else{
  const script=screenplay(step==='revision'?x.script:x,s.brief)
  locks(s.script,script,s.locked)
  if(step==='dialogue'){
   const strip=d=>({...d,scenes:d.scenes.map(({dialogue,narration,...rest})=>rest)})
   check(equal(strip(s.script),strip(script)),'Bước thoại đã thay đổi cảnh.')
  }
  if(step==='revision'&&c.task.sceneId){
   const {sceneId,selected,start,end}=c.task
   const filter=d=>({...d,scenes:d.scenes.filter(a=>a.sceneId!==sceneId)})
   const a=s.script.scenes.find(a=>a.sceneId===sceneId),z=script.scenes.find(a=>a.sceneId===sceneId)
   check(z&&equal(filter(s.script),filter(script)),'Đã thay đổi ngoài cảnh chọn.')
   if(selected)check(equal({...a,action:z.action},z)&&z.action.startsWith(a.action.slice(0,start))&&z.action.endsWith(a.action.slice(end)),'Đã sửa ngoài đoạn chọn.')
  }
  if(step==='revision'||s.status==='APPROVED'){
   s.beforeProposal=s.status;s.proposal={script,reason:x.reason||step};s.status='REVISION_REQUESTED'
  }else{
   s.script=script;reset(s);delete s.stages.review;delete s.stages.continuity
   if(step==='screenplay'){
    s.stages.direction||='SKIPPED';s.stages.outline||='SKIPPED'
    delete s.stages.dialogue
   }
  }
 }
 s.stages[step]='DONE'
}
async function prepare(b,client){
 const capability={motion:'motionText',enhance:'visualText',director:'shots'}[b.step]??b.step
 const access=authorizeAI(client,'text',capability)
 const p=await current(b),s=p.studio||initial(p)
 const live=access.state==='READY'
 check(live||s.config.provider==='mock'||b.expectedProvider==='mock','Chọn rõ chế độ MOCK trước khi tạo.')
 let cfg=config({...s.config,provider:access.provider,model:access.model,...(live?{requests:1,retries:0}:{})})
 check(uuid(b.token)&&uuid(b.operation),'Thiếu ID yêu cầu.')
 check(!s.proposal,'Xử lý bản sửa trước khi tạo tiếp.')
 check(!await one('SELECT id FROM usage_logs WHERE id=?',b.token),'Yêu cầu trùng.',409)
 const session=live?sessionFor('text',client):null
 if(live){
  check(session?.active&&session.info.ready,'Live chưa bật hoặc đã ngắt. Hãy kiểm tra kết nối.',403)
  check(b.expectedModel===cfg.model&&b.expectedProvider===cfg.provider,'Model đã thay đổi. Xác nhận lại.')
 }
 if(b.expectedProvider)check(b.expectedProvider===cfg.provider,'Chế độ đã thay đổi. Tải lại trang.')
 const rows=await log(p.id)
 check(!rows.some(r=>r.status==='GENERATING'),'Đang tạo nội dung.',409)
 check(!rows.some(r=>r.status==='UNKNOWN'&&r.provider!=='mock'&&r.step===b.step&&!JSON.parse(r.meta||'{}').metered),'Tác vụ cũ chưa rõ kết quả. Đối soát trước.')
 check(rows.filter(r=>r.operation===b.operation).length<cfg.requests,'Đã hết lượt của thao tác.')
 if(b.step==='revision')check(rows.filter(r=>r.step==='revision').length<cfg.revisions,'Đã hết lượt sửa của dự án.')
 const ctx=context(s,b)
 const special=intelligenceSteps.includes(b.step)?b.step:live&&b.step==='revision'&&ctx.task.sceneId?'scenePatch':null
 check(!['enhance','motion'].includes(special)||!s.intelligence?.proposals?.[special+':'+ctx.task.sceneId]?.locked,'Prompt đã khóa.',409)
 check(!live||b.step!=='screenplay'||s.brief.duration<=90,'Dùng dàn ý và chia chương với kịch bản dài hơn 90 giây.',422)
 let t
 if(special){
  const assets=(await libraryState(p.id)).items.filter(a=>!a.archived).map(({id,name,type,fields,locks})=>({id,name,type,fields,locks}))
  t=intelligencePrompt(special,s,{...ctx.task,chapter:b.chapter,fps:b.fps},assets)
  cfg={...cfg,maxTokens:Math.min(cfg.maxTokens,t.tokenBudget)}
 }else t=prompt(b.step,ctx)
 check(!b[pipelineContext]?.promptVersion||b[pipelineContext].promptVersion===t.version,
  'Phiên bản prompt đã thay đổi. Tạo lần sản xuất mới để dùng phiên bản hiện tại.',409)
 if(b.outputLimit!==undefined){
  check(Number.isInteger(b.outputLimit)&&b.outputLimit>=128&&b.outputLimit<=cfg.maxTokens,'Giới hạn token không hợp lệ.')
  cfg={...cfg,maxTokens:b.outputLimit}
 }
 const plan={client,project:p.id,revision:p.rev,step:b.step,count:ctx.count,prompt:t,options:cfg,token:b.token,operation:b.operation,model:b.modelId,...b[pipelineContext]}
 return {p,s,ctx,t,cfg,session,access,live,plan,rows,special}
}
async function reserve(b,client){
 const prepared=await prepare(b,client),{p,s,ctx,t,cfg,live,plan,rows}=prepared
 const quote=live?await textQuote(plan,b.confirmation||'missing'):null
 const estimate=quote?quote.estimate/1e9:null
 const hold=quote?quote.maximum/1e9:cfg.reserve
 if(!live)check(spent(rows)+hold<=cfg.budget+1e-10,'Vượt ngân sách đã đặt.')
 const meta={hold,metered:live,provider:cfg.provider,model:cfg.model,prompt:t.name,promptVersion:t.version,config:cfg,brief:s.brief,selected:s.selected,task:ctx.task}
 await run(`INSERT INTO usage_logs(id,project,rev,operation,step,provider,model,status,estimate,created,meta)
 VALUES(?,?,?,?,?,?,?,'GENERATING',?,?,?)`,b.token,p.id,p.rev,b.operation,b.step,cfg.provider,cfg.model,estimate,now(),json(meta))
 return {...prepared,meta,quote}
}
const metric=x=>Number.isFinite(x)&&x>=0?x:null
async function generate(b,client){
 const {p,s,ctx,t,meta,cfg,session,access,quote,special}=await tx(async ()=>await reserve(b,client)),started=Date.now()
 const task=startRequest(b.id,client,b.token,cfg.timeout)
 let usage={}
 async function finish(status,rev){
  await run(`UPDATE usage_logs SET status=?,rev=?,input_tokens=?,output_tokens=?,total_tokens=?,cost=?,elapsed_ms=? WHERE id=?`,
   status,rev,metric(usage.prompt_tokens),metric(usage.completion_tokens),metric(usage.total_tokens),metric(usage.cost),Date.now()-started,b.token)
 }
 try{
  const signal=session?AbortSignal.any([task.signal,session.controller.signal]):task.signal
  const apply=content=>{
   const data=JSON.parse(content)
   if(!special){
    const validated=schema(schemas[t.output],data)
    if(quote&&b.step==='ideas')for(const idea of validated.ideas)idea.id=uid()
    if(quote&&b.step==='screenplay'){
     check(new Set(validated.scenes.map(scene=>scene.sceneId)).size===validated.scenes.length&&
      validated.scenes.every((scene,index)=>scene.sceneId.trim()&&scene.sceneNumber===index+1),'Trùng mã hoặc sai thứ tự cảnh.')
     for(const scene of validated.scenes)scene.sceneId=uid()
     if(!s.script?.scenes?.length&&s.brief.duration>0){
      const fps=b[pipelineContext]?.fps??24
      const frames=Math.round(s.brief.duration*fps)
      const allocated=allocateFrames(validated.scenes.map(scene=>scene.duration),frames)
      let mark=0
      validated.scenes.forEach((scene,index)=>{
       const start=mark;mark+=allocated[index]
       Object.assign(scene,{startTime:start/fps,endTime:mark/fps,duration:allocated[index]/fps})
      })
      validated.totalDuration=frames/fps
     }
    }
    return integrate(s,b.step,validated,ctx)
   }
   const result=intelligenceOutput(special,data,s,t)
   if(special==='scenePatch'){
    const script={...s.script,scenes:s.script.scenes.map(scene=>scene.sceneId===ctx.task.sceneId?result.scene:scene)}
    return integrate(s,b.step,{script,reason:result.reason},ctx)
   }
   s.intelligence??={}
   if(special==='chapter'){
    const plan=s.intelligence.chapters??={outline:JSON.stringify(s.outline),duration:s.brief.duration,fps:result.frameRange.fps,items:{}}
    plan.items[result.section]={...result,request:b.token,template:t.version,provider:cfg.provider,model:cfg.model}
   }else{
    const target=special+':'+(ctx.task.sceneId||'project')
    s.intelligence.proposals??={}
    s.intelligence.proposals[target]={data:result,request:b.token,template:t.version,revision:p.rev,mode:quote?'CLOUD':'MOCK'}
   }
  }
  if(quote){
   const row=await submitText(quote,{token:b.token,project:p.id,operation:b.operation,runId:b[pipelineContext]?.runId,stage:b[pipelineContext]?.stage},t,cfg,signal,apply)
   const receipt=JSON.parse(row.snapshot).receipt??{}
   usage={prompt_tokens:receipt.input,completion_tokens:receipt.output,total_tokens:receipt.total,cost:row.actual==null?null:row.actual/1e9}
  }else if(special){
   usage={cost:0};apply(json(mockIntelligence(special,s,t)))
  }else{
   const result=await executeText(access,{config:cfg,session,signal,prompt:t,step:b.step,ctx,fault:b.fault})
   usage=result.usage;apply(result.content)
  }
  signal.throwIfAborted()
  const committed=await tx(async ()=>{
   await current(b)
   s.origins={...s.origins,[b.step]:{provider:cfg.provider,model:cfg.model,request:b.token}}
   const v=await record(p,s,b.step,{...meta,request:b.token})
   await finish('DONE',v.rev)
   if(quote)await markContent(b.token,'COMMITTED')
   return await view(await read(p.id))
  })
  if(quote)session.generated=true
  return committed
 }catch(e){
  const row=quote&&await usageEntry(b.token)
  if(quote){
   const receipt=row?JSON.parse(row.snapshot).receipt??{}:{}
   usage={prompt_tokens:receipt.input,completion_tokens:receipt.output,total_tokens:receipt.total,
    cost:row?.state==='RELEASED'||!row?0:row.actual==null?null:row.actual/1e9}
   if(row&&row.state!=='RELEASED')await markContent(b.token,'FAILED')
  }else usage={...usage,cost:0}
  if(session&&(e.state||e.unknown)){
   e.state??='CONNECTION_ERROR'
   e.access=decision('text','cloud',cfg.provider,cfg.model,e.state,e.state==='QUOTA_EXCEEDED'?undefined:e.message)
   if(['INVALID_API_KEY','INSUFFICIENT_CREDITS','QUOTA_EXCEEDED'].includes(e.state)){
    session.info.ready=false;session.info.state=e.state;session.info.error=e.access.reason;session.key=''
   }
  }
  const unknown=quote?row?.state==='UNKNOWN'&&e.code==='UNKNOWN_EXECUTION':e.unknown||!(e instanceof PublicError||e instanceof SyntaxError)
  await finish(unknown?'UNKNOWN':'FAILED',p.rev)
  throw e instanceof PublicError?e:new PublicError('Phản hồi lỗi hoặc không đủ JSON. Đã giữ phiên bản trước.',422)
 }finally{task.close()}
}
async function action(b,client){
 if(b.op==='get')return await view(await read(b.id))
 if(b.op==='preview')return textQuote((await prepare(b,client)).plan)
 if(['reconcile-live','invoice-live'].includes(b.op)){
  await read(b.id)
  const outcome=b.op==='reconcile-live'?await lookUpText(client,b.id,b.request):
   await recordTextInvoice(client,b.id,b.request,b.usd,b.reference)
  await run("UPDATE usage_logs SET cost=?,status=CASE WHEN status='UNKNOWN' THEN 'FAILED' ELSE status END WHERE id=? AND project=?",
   outcome.actual/1e9,outcome.id,b.id)
  return outcome
 }
 if(b.op!=='generate')return await tx(async ()=>await local(b))
 const cfg=(await read(b.id)).studio?.config
 const max=inspect(client,'text').state==='MOCK'&&cfg?.provider==='mock'?cfg.retries:0
 for(let i=0;;i++){
  try{return await generate(b,client)}
  catch(e){
   if(i>=max||!['MOCK • rate','MOCK • unavailable'].includes(e.message))throw e
   b={...b,token:uid()}
  }
 }
}

export async function studio(b,client,key){
 if(b.op==='cancel')return cancel(b.id,client,b.token)
 if(['activate','connect','mock','disconnect'].includes(b.op)){
  const p=await current(b)
  if(b.op==='connect')await manage({...b,op:'test',group:'text',mode:'cloud'},key,client)
  if(b.op==='disconnect')await manage({op:'disconnect',group:'text'},null,client)
  if(b.op==='mock')await manage({op:'save',group:'text',mode:'mock',provider:'mock'},null,client)
  if(['activate','mock'].includes(b.op)){
   const a=inspect(client,'text')
   check(b.op==='mock'||a.state==='READY'&&b.confirm===true&&a.model===b.model&&a.provider===b.provider,'Kiểm tra kết nối trước khi bật Live.')
   const verified=sessionFor('text',client)
   if(b.op==='activate')activateText(client,a.provider,a.model,true)
   const next={...(p.studio?.config||defaults),provider:a.provider,model:a.model,requests:1,retries:0}
   await tx(async ()=>await local({...b,op:'save',config:next}))
   if(b.op==='activate'){
    check(verified===sessionFor('text',client),'Kết nối đã thay đổi.',409)
    activateText(client,a.provider,a.model)
   }
  }
  return studio({op:'get',id:p.id},client)
 }
 if(['preview','reconcile-live','invoice-live'].includes(b.op))return action(b,client)
 const result=await action(b,client)
 result.offline=!cloudEnabled(client)
 result.access=inspect(client,'text')
 const session=sessionFor('text',client)
 result.connection={ready:false,...session?.info,active:Boolean(session?.active&&result.access.state==='READY')}
 if(result.studio.script)result.duration=result.studio.script.scenes.map(scene=>({scene:scene.sceneId,...durationReport(scene)}))
 return result
}



