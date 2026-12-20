import {stageKeys,reviewStages} from '../../../shared/pipeline.mjs'
import {presetOutput} from '../../../shared/export-profile.mjs'
import {allow,notify,workspaceProfile} from '../../common/ai-ui.js'
import {confirmTextQuote} from '../settings/text-test.js'

const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const labels=Object.fromEntries(stageKeys.map((key,i)=>[key,[
 'Kiểm tra yêu cầu','Phát triển ý tưởng','Viết kịch bản','Duyệt kịch bản','Trích xuất tài sản',
 'Lập kế hoạch nhân vật','Lập kế hoạch bối cảnh','Lập storyboard','Chia shot','Soạn prompt',
 'Chuẩn bị tham chiếu','Sản xuất clip','Kiểm tra chất lượng','Xử lý shot lỗi','Dựng thô',
 'Lắp Timeline','Tạo lời đọc','Trộn âm thanh','Tạo phụ đề','Xuất MP4','Kiểm tra bản xuất','Đóng gói bàn giao'
][i]]))
const states={CREATED:'Mới tạo',PENDING:'Đang chờ',READY:'Sẵn sàng',RUNNING:'Đang chạy',WAITING_APPROVAL:'Chờ duyệt',
 PAUSED:'Tạm dừng',BLOCKED:'Cần xử lý',RETRYING:'Thử lại',FAILED:'Lỗi',CANCELLED:'Đã hủy',COMPLETED:'Hoàn tất',
 SKIPPED:'Bỏ qua',OUTDATED:'Đã cũ',UNKNOWN:'Cần đối soát'}
const fields={general:['title','topic','genre','audience','idea','duration','language'],content:['shotSeconds'],visual:['style','camera'],
 audio:['voiceMode','voice','subtitles','musicAsset','dialogue'],output:['ratio','fps'],limits:['allowDraft']}
const aliases={voiceMode:'voice',voice:'voiceName',musicAsset:'music',allowDraft:'draft'}
const numeric=new Set(['duration','shotSeconds','fps'])
const checkbox=new Set(['subtitles','allowDraft'])
const handoffParts={video:'MP4 và ảnh đại diện',script:'Kịch bản',storyboard:'Storyboard',shots:'Danh sách shot',
 prompts:'Prompt',subtitles:'SRT và VTT',audio:'WAV',quality:'Báo cáo QC',report:'Báo cáo sản xuất'}
const keysPending=new Set()
const aiTasks=['idea','script','video','speech']
let modelCatalog
let defaults={},data,runId,projectId,stream,refreshTimer,focusStage,actionBusy=false,loading=false,guest,templates=[]
let createToken,textPending
let eta
const wizard = [...document.querySelectorAll('.wizard-step')]
const stepHints = [
 'Mô tả chủ đề và điều bạn muốn người xem ghi nhớ.',
 'Kiểm tra tên dự án, thời lượng và ngôn ngữ.',
 'Chọn tỉ lệ khung hình, phong cách và ảnh tham chiếu nếu có.',
 'Chọn lời đọc, nhạc nền và phụ đề nếu cần.',
 'Để thử miễn phí, chọn Mock cho cả video và văn bản.',
 'Kiểm tra đầu vào → Ước tính → Bắt đầu sản xuất. Theo dõi tiến độ để duyệt và tải MP4 hoặc ZIP.'
]
wizard.forEach((section,index)=>{
 const hint=el('p',`Bước ${index+1}/${wizard.length} · ${stepHints[index]}`,'wizard-hint')
 section.querySelector('h3').after(hint)
})
let currentStep = 0
const groupNames = ['Ý tưởng và kịch bản','Nhân vật và bối cảnh','Storyboard và prompt','Tạo video','Kiểm tra chất lượng','Dựng phim','Âm thanh và phụ đề','Xuất và bàn giao']
const groupEnds = [4,7,11,12,14,16,19,22]
const stageGroups = groupNames.map((name,index) => {
 const group = el('details',null,'stage-group')
 const summary = el('summary',name)
 const buttons = el('div',null,'stage-buttons')
 const status = el('small')
 summary.append(status)
 group.append(summary,buttons)
 $('stages').append(group)
 return { group, buttons, status, keys: stageKeys.slice(groupEnds[index-1]??0,groupEnds[index]) }
})
let renderedRun
const mediaKeys=['characters','environments','references']
const artifactLabels={idea:'Ý tưởng',brief:'Production Brief',script:'Kịch bản',characters:'Hồ sơ nhân vật',environments:'Hồ sơ bối cảnh',
 storyboard:'Storyboard',shots:'Shot List',prompts:'Prompt List',references:'Ảnh tham chiếu',videos:'Video theo shot',rough:'Rough cut',
 'rough-export':'Rough cut đã xuất',
 timeline:'Timeline',audio:'Âm thanh',subtitles:'Phụ đề',render:'Cấu hình xuất',project:'Dự án'}

function el(tag,text,cls){
 const node=document.createElement(tag)
 if(text!=null)node.textContent=text
 if(cls)node.className=cls
 return node
}
function report(message){
 const node=$('notice')
 node.textContent=message;node.hidden=false
 clearTimeout(node.timer)
 node.timer=setTimeout(()=>node.hidden=true,8500)
}
function safe(fn){
 return async event=>{
  try{await fn(event)}
  catch(e){if(e.access)notify(e.access,'Xưởng sản xuất tự động');else report(e.message)}
 }
}
async function api(op,body={},route='pipeline'){
 const res=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...body})})
 const value=await res.json()
 if(!res.ok)throw Object.assign(Error(value.error||'Không thể xử lý yêu cầu.'),{status:res.status,access:value.access})
 return value
}
function button(name,fn,primary=false){
 const b=el('button',name,primary?'gold':null)
 b.type='button';b.onclick=safe(fn);return b
}
function link(name,path,download){
 const a=el('a',name);a.href='./'+path
 if(download)a.download=download
 return a
}
const display=key=>labels[key]??key
function select(id,values,remember){
 const node=$(id),value=remember??node.value
 node.replaceChildren(...values.map(([key,name])=>new Option(name,key)))
 if(values.some(([id])=>id===value))node.value=value
}
function apply(brief){
 defaults=structuredClone(brief)
 for(const [group,props] of Object.entries(fields))for(const prop of props){
  const v=brief[group]?.[prop],input=$(aliases[prop]??prop)
  if(v==null)continue
  if(checkbox.has(prop))input.checked=v
  else input.value=v
 }
 $('advanced').value=JSON.stringify(brief,null,2)
}
function buildBrief(){
 const brief=structuredClone(defaults)
 for(const [group,props] of Object.entries(fields)){
  brief[group]??={}
  for(const prop of props){
   const input=$(aliases[prop]??prop)
   brief[group][prop]=checkbox.has(prop)?input.checked:numeric.has(prop)?Number(input.value):input.value
  }
 }
 brief.audio.musicAsset=brief.audio.musicAsset||null
 if($('profile').value)brief.output.profile=presetOutput($('profile').value)
 if(guest)brief.limits.timeoutSeconds=900
 return brief
}
function usesCloud(){
 return $('provider').value==='cloud'||$('textMode').value==='CLOUD'
}
function showSummary(){
 const brief=buildBrief(),names={mock:'Mock · mô phỏng',local:'Local',cloud:'Cloud · cần quyền AI'}
 const {duration,title}=brief.general,{ratio,fps,profile}=brief.output
 const values=[['Dự án',title||'Chưa nhập tên'],['Thời lượng',duration+' giây'],['Khung hình',ratio+' · '+fps+' FPS'],
  ['Độ phân giải',profile?String(profile.resolution):'Theo Timeline'],['Nguồn xử lý',names[$('provider').value]],
  ['Văn bản',$('textMode').selectedOptions[0].textContent],['Chi phí API',usesCloud()?'Kiểm tra dự toán trước khi xác nhận':'0 USD']]
 $('briefSummary').replaceChildren(...values.flatMap(([label,value])=>[el('dt',label),el('dd',value)]))
 $('briefWarnings').textContent=!title?'Cần nhập tên dự án trước khi tiếp tục.':
  $('provider').value==='mock'?'Video Mock dùng hình mô phỏng để thử quy trình.':''
}
function showStep(index,focus=false){
 currentStep=index
 wizard.forEach((section,i)=>{
  section.hidden=i!==index
  const control=$('wizardSteps').children[i].firstElementChild
  if(i===index)control.setAttribute('aria-current','step')
  else control.removeAttribute('aria-current')
 })
 $('wizardPrevious').disabled=index===0
 $('wizardNext').hidden=index===wizard.length-1
 $('wizardReview').hidden=index!==wizard.length-1
 for(const id of ['estimation','intakePlan'])$(id).hidden=index!==wizard.length-1
 if(index===wizard.length-1)showSummary()
 if(focus)wizard[index].querySelector('h3').focus({preventScroll:true})
}
for(const [i,control] of [...$('wizardSteps').querySelectorAll('button')].entries()){
 control.onclick=()=>showStep(i,true)
}
$('wizardPrevious').onclick=()=>showStep(currentStep-1,true)
$('wizardNext').onclick=()=>showStep(currentStep+1,true)
$('quickSetup').onclick=()=>{
 if(!$('title').value.trim()&&$('idea').value.trim())$('title').value=$('idea').value.trim().split(/[\n.!?]/,1)[0].slice(0,120)
 if(!$('title').value.trim()){showStep(0,true);$('idea').focus();report('Nhập ý tưởng để dùng thiết lập nhanh.');return}
 showStep(wizard.length-1,true)
}
$('suggestBrief').onclick=safe(async()=>{
 if(!await allow('text','ideas','Gợi ý ý tưởng'))return
 const project=$('project').value
 if(!project){showStep(1,true);$('project').focus();return report('Chọn dự án để mở phần gợi ý trong Xưởng biên kịch.') }
 const target='./studio.html?id='+encodeURIComponent(project)+'#ideas'
 if(!window.open(target,'_blank'))report('Cho phép mở thẻ Xưởng biên kịch để giữ yêu cầu đang nhập.')
})
$('brief').addEventListener('invalid',event=>{
 const section=event.target.closest('.wizard-step')
 if(section?.hidden)showStep(Number(section.dataset.step))
},true)
showStep(0)
async function configuration(){
 const selectedBoard=$('board').value.split(':')
 const file=$('scriptFile').files[0],input=$('intakeJSON').value.trim()?JSON.parse($('intakeJSON').value):{}
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('JSON đầu vào cần là một object.')
 if($('scriptRev').value)input.scriptRev=Number($('scriptRev').value)
 if(selectedBoard[0]){input.board=selectedBoard[0];input.boardVersion=Number(selectedBoard[1])}
 if($('sequence').value)input.sequence=$('sequence').value
 if($('rough').value)input.rough=$('rough').value
 if($('roughExport').value)input.roughExport=$('roughExport').value
 for(const key of ['videos',...mediaKeys]){
  const values=[...$(key).selectedOptions].map(x=>x.value)
  if(values.length)input[key]=values
 }
 if(file){
  if(file.size>1024*1024)throw Error('Tệp kịch bản vượt quá 1 MiB.')
  const raw=await file.text()
  if(/\.json$/i.test(file.name))input.importedScript=JSON.parse(raw)
  else input.sourceText=raw
 }
 const captions=$('subtitleFile').files[0]
 if(captions){
  if(captions.size>600000)throw Error('Tệp phụ đề vượt giới hạn.')
  input.subtitles={format:/\.vtt$/i.test(captions.name)?'vtt':'srt',text:await captions.text()}
 }
 const models=Object.fromEntries([...$('pipelineModels').querySelectorAll('select')].filter(node=>node.value).map(node=>[node.dataset.task,node.value]))
 return {id:$('project').value||undefined,mode:$('mode').value,provider:$('provider').value,startAt:$('startAt').value,input,brief:buildBrief(),
  ai:{profile:$('aiProfile').value,models,...($('textMode').value?{textMode:$('textMode').value}:{})},
  approvals:[...$('approvals').querySelectorAll('input:checked')].map(x=>x.value)}
}
function showModelChoices(prior){
 if(!modelCatalog)return
 const panel=$('pipelineModels')
 const previous=prior??Object.fromEntries([...panel.querySelectorAll('select')].map(node=>[node.dataset.task,node.value]))
 panel.replaceChildren()
 for(const task of aiTasks){
  const [group,capability,label]=modelCatalog.tasks[task]
  const mode=(['idea','script'].includes(task)&&$('textMode').value|| (task==='speech'?$('voice').value:$('provider').value)).toUpperCase()
  const options=modelCatalog.models.filter(m=>m.category===group&&m.mode===mode&&m.capabilities.includes(capability)&&!['UNAVAILABLE','DEPRECATED','DISABLED'].includes(m.availability))
  if(!options.length||mode==='LOCAL'||task!=='speech'&&mode!=='MOCK')continue
  const field=el('select');field.dataset.task=task
  field.add(new Option('Theo mặc định',''))
  for(const m of options)field.add(new Option(m.name,m.id))
  if(options.some(m=>m.id===previous[task]))field.value=previous[task]
  const wrapper=el('label',label);wrapper.append(field);panel.append(wrapper)
 }
 if(!panel.childElementCount)panel.append(el('p','Chọn chế độ Mock để thấy lựa chọn model khả dụng.'))
}
async function sources(){
 const id=$('project').value
 const [result,assets,rough]=id?await Promise.all([api('list',{id},'timeline'),api('get',{id},'library'),api('rough-cuts',{id})]):
  [{timelines:[],boards:[],sources:[]},{items:[],images:[]},{cuts:[]}]
 if($('project').value!==id)return
 select('board',[['','Lập storyboard mới'],...result.boards.map(x=>[x.board+':'+x.version,x.title+' · v'+x.version])])
 select('sequence',[['','Lập bản dựng mới'],...result.timelines.map(x=>[x.id,x.title+' · v'+x.revision])])
 select('videos',result.sources.filter(x=>x.kind==='video'&&!x.shot).map(x=>[x.id,x.label]))
 select('rough',[['','Dùng bản dựng từ shot'],...result.sources.filter(x=>x.kind==='video').map(x=>[x.id,x.label])])
 select('roughExport',[['','Chọn khi có bản dựng thô'],...rough.cuts.map(x=>[x.id,new Date(x.updated).toLocaleString('vi')+' · '+x.id.slice(0,8)])])
 select('characters',assets.items.filter(x=>x.type==='character'&&!x.archived).map(x=>[x.id,x.name]))
 select('environments',assets.items.filter(x=>x.type==='environment'&&!x.archived).map(x=>[x.id,x.name]))
 select('references',assets.images.filter(x=>x.ok).map(x=>[x.image,x.name??x.image.slice(0,8)]))
 select('music',[['','Giữ âm thanh nguồn'],...result.sources.filter(x=>x.kind==='audio').map(x=>[x.id,x.label])])
}
async function loadProjects(id){
 const results=await api('list',{},'list')
 select('project',[['','Dự án mới'],...results.filter(x=>x.status==='ACTIVE').map(x=>[x.id,x.title])],id)
 await sources()
}
async function loadRuns(id){
 const {runs}=await api('list',{id:$('project').value||undefined})
 select('runs',[['','Chọn lần sản xuất'],...runs.map(x=>[x.id,new Date(x.updated).toLocaleString('vi')+' · '+states[x.state]])],id)
}
function schedule(){
 clearTimeout(refreshTimer)
 refreshTimer=setTimeout(()=>refresh().catch(e=>report(e.message)),180)
}
async function pickRun(id){
 runId=id;focusStage=null;data=null;eta=null
 stream?.close();stream=null
 if(id){await refresh();await refreshEta()}
 else{projectId=null;render()}
}
async function refresh(){
 if(loading||!runId)return
 const id=runId
 loading=true
 try{
  const next=await api('get',{run:id})
  if(id!==runId)return
  if(data&&JSON.stringify(next)===JSON.stringify(data))return
  data=next
  if(projectId!==next.run.project||!stream){
   projectId=next.run.project
   stream?.close()
   stream=new EventSource('./production-events/'+projectId)
   stream.addEventListener('update',schedule)
  }
  render()
 }finally{
  loading=false
  if(id!==runId&&runId)schedule()
 }
}
async function send(op,args={}){
 if(!data||actionBusy)return
 const {id,revision}=data.run
 actionBusy=true
 try{
  data=await api(op,{run:id,revision,...args})
  render()
  await loadRuns(id)
 }catch(e){
  if(e.status===409)await refresh()
  throw e
 }finally{actionBusy=false}
}
function nav(stage){
 const id=data.run.project,outputs=Object.fromEntries(data.stages.map(x=>[x.stage,x.doc.output]))
 const b=outputs.STORYBOARD_GENERATION,t=outputs.FINAL_RENDER??outputs.TIMELINE_ASSEMBLY
 const board=b?'&board='+b.board+'&version='+b.version:''
 if(stage==='SCRIPT_REVIEW'||stage==='SCRIPT_GENERATION'||stage==='IDEA_GENERATION')return ['Mở Xưởng biên kịch','studio.html?id='+id]
 if(stage==='CHARACTER_PLANNING'||stage==='ENVIRONMENT_PLANNING')return ['Mở thư viện tài sản','library.html?id='+id]
 if(['STORYBOARD_GENERATION','SHOT_PLANNING','PROMPT_GENERATION','REFERENCE_PREPARATION'].includes(stage))
  return ['Mở Storyboard','storyboard.html?id='+id+board]
 if(stage==='VIDEO_GENERATION'||stage==='SHOT_REPAIR')return ['Mở Sản xuất video','video-production.html?id='+id+board]
 if(stage==='QUALITY_CONTROL')return ['Mở Kiểm tra chất lượng','quality.html?id='+id+board]
 if(stageKeys.indexOf(stage)>=stageKeys.indexOf('ROUGH_CUT'))return ['Mở Timeline','timeline.html?id='+id+(t?.sequence?'&sequence='+t.sequence:'')]
 return null
}
async function regenerate(stage,shots=[],configuration,aiModel){
 const key=stage+shots.join()
 if(keysPending.has(key))return
 keysPending.add(key)
 try{
  const impact=await api('impact',{run:runId,stage,shots,latest:stage==='VIDEO_GENERATION'})
  const description=impact.stages.map(display).join(', ')
  if(confirm('Thực hiện lại '+description+'?'+(impact.storyboard?' Dùng storyboard v'+impact.storyboard.version+'.':'')+
   (shots.length||impact.storyboard?' Giữ '+impact.reused.length+' shot, xử lý '+impact.targetSeconds+' giây hình.':'')))
   await send('regenerate',{stage,shots,aiModel,...(impact.storyboard?{version:impact.storyboard.version}:{}),...(configuration?{brief:configuration}:{})})
 }finally{keysPending.delete(key)}
}
async function loadRunBrief(run){
 if($('project').value!==run.project)await loadProjects(run.project)
 const spec=run.doc.configuration
 apply(spec.brief)
 $('mode').value=spec.mode
 $('provider').value=spec.provider
 $('aiProfile').value=run.doc.ai?.profile??'BALANCED'
 $('textMode').value=run.doc.ai?.textMode??''
 showModelChoices(run.doc.ai?.models??{})
 $('startAt').value=spec.startAt
 $('profile').value=''
 $('intakeJSON').value=JSON.stringify(spec.input,null,2)
 $('scriptFile').value=''
 $('subtitleFile').value=''
 $('scriptRev').value=spec.input.scriptRev??''
 $('board').value=spec.input.board?spec.input.board+':'+spec.input.boardVersion:''
 $('sequence').value=spec.input.sequence??''
 $('rough').value=spec.input.rough??''
 $('roughExport').value=spec.input.roughExport??''
 for(const key of ['videos',...mediaKeys])for(const option of $(key).options)
  option.selected=Boolean(spec.input[key]?.includes(option.value))
 for(const item of $('approvals').querySelectorAll('input'))item.checked=spec.approvals.includes(item.value)
 if(currentStep===wizard.length-1)showSummary()
}
function render(){
 const {run,stages,events,progress}=data??{stages:[],events:[],progress:0}
 $('runStatus').textContent=run?states[run.state]+' · '+Math.round(progress*100)+'% · v'+run.revision:'Chọn hoặc tạo một lần sản xuất.'
 const runOption=[...$('runs').options].find(option=>option.value===run?.id)
 if(runOption)runOption.textContent=new Date(run.updated).toLocaleString('vi')+' · '+states[run.state]
 const production=stages.find(s=>s.stage==='VIDEO_GENERATION')
 const jobs=production?.doc.checkpoint?.jobs??[],shots=production?.doc.output?.shots??[]
 const began=stages.find(s=>s.started)?.started
 const elapsed=began?Math.max(0,Math.floor(((run.state==='RUNNING'?Date.now():Date.parse(run.updated))-Date.parse(began))/1000)):0
 const current=stages.find(s=>s.state==='RUNNING'||s.state==='READY')
 const activeSeconds=current?.started?Math.max(0,(Date.now()-Date.parse(current.started))/1000):0
 const stageEta=run?.state==='RUNNING'&&current?.progress>=.1&&current.progress<1&&activeSeconds>0?
  Math.ceil(activeSeconds*(1-current.progress)/current.progress):null
 $('runMetrics').textContent=run?[run.doc.configuration.brief.general.title,current?'Công đoạn hiện tại · '+display(current.stage):null,elapsed?elapsed+' s đã trôi qua':null,
  (shots.length||jobs.length)?(shots.length||jobs.filter(j=>j.state==='COMPLETED').length)+' shot hoàn tất':null,
  jobs.some(j=>j.state==='FAILED')?jobs.filter(j=>j.state==='FAILED').length+' shot lỗi':null,
  stageEta!=null?'Công đoạn hiện tại còn khoảng '+stageEta+' s':null,run.doc.ai?.textMode==='CLOUD'?'Phí Cloud · Xem sổ chi phí':'Chi phí API 0'].filter(Boolean).join(' · '):''
 renderEta()
 $('progress').value=progress
 const inspectorOpen=new Set([...$('inspector').querySelectorAll('details[open]')].map(x=>x.querySelector('summary').textContent))
 const priorInspector=$('inspectorTitle').textContent
 const stageFocus = document.activeElement?.closest('.stage')?.dataset.key
 const panelScroll=['shots','events'].map(id=>[$(id),$(id).scrollTop])
 for(const id of ['controls','inspector','shots','events','delivery'])$(id).replaceChildren()
 for(const {group,buttons} of stageGroups){group.hidden=!run;buttons.replaceChildren()}
 for(const id of ['stages','inspector','shots'])$(id).parentElement.hidden=!run
 if(!run){renderedRun=null;return}
 const active=stages.find(s=>!['COMPLETED','SKIPPED'].includes(s.state))
 const selected=stages.find(s=>s.stage===focusStage)??active??stages.at(-1)
 const controls=$('controls'),args={stage:active?.stage}
 if(run.state==='CREATED')controls.append(button(run.mode==='MANUAL'?'Chạy công đoạn':'Bắt đầu',()=>send(run.mode==='MANUAL'?'run-stage':'start',args),true))
 if(run.state==='RUNNING')controls.append(button('Tạm dừng',()=>send('pause',args)))
 if(run.state==='PAUSED')controls.append(button(run.mode==='MANUAL'?'Chạy công đoạn tiếp theo':'Tiếp tục',()=>send(run.mode==='MANUAL'?'run-stage':'resume',args),true))
 if(run.state==='WAITING_APPROVAL')controls.append(button('Duyệt và tiếp tục',()=>send('approve',args),true),
  button('Từ chối',()=>{if(confirm('Dừng công đoạn này và trả lại để xử lý?'))return send('reject',args)}))
 if(['FAILED','CANCELLED','BLOCKED'].includes(run.state))controls.append(button('Thử lại công đoạn',()=>send('retry',args)))
 if(run.state==='UNKNOWN')controls.append(button('Xác nhận đã đối soát',()=>{if(confirm('Đã đối soát toàn bộ tác vụ ở module liên quan?'))return send('reconcile',{...args,confirmed:true})}))
 if(!['CANCELLED','COMPLETED'].includes(run.state))controls.append(button('Hủy lần sản xuất',()=>{if(confirm('Dừng lần sản xuất hiện tại?'))return send('cancel',args)}))
 if(!['RUNNING','CANCELLED','UNKNOWN'].includes(run.state)){
  const mode=el('select')
  mode.setAttribute('aria-label','Đổi chế độ lần sản xuất')
  for(const [key,name] of [['FULL_AUTO','Tự động'],['SEMI_AUTO','Bán tự động'],['MANUAL','Thủ công']])mode.add(new Option(name,key))
  mode.value=run.mode;mode.onchange=safe(()=>send('mode',{mode:mode.value}))
  controls.append(mode)
 }
 controls.append(button('Nạp Brief',async()=>{
  await loadRunBrief(run)
  $('setup').scrollIntoView({block:'start'})
 }))
 controls.append(button('Nhân bản cấu hình',async()=>{
  const next=await api('duplicate',{run:run.id,token:crypto.randomUUID()});await loadRuns(next.id);await pickRun(next.id)
 }))
 const stageMap=new Map(stages.map(stage=>[stage.stage,stage]))
 for(const {group,buttons,status,keys} of stageGroups){
  const items=keys.map(key=>stageMap.get(key)).filter(Boolean)
  const finished=items.filter(x=>['COMPLETED','SKIPPED'].includes(x.state)).length
  status.textContent=finished+' / '+items.length
  if(renderedRun!==run.id)group.open=items.includes(selected)
  for(const s of items){
  const b=button(display(s.stage),()=>{
   focusStage=s.stage;render()
  })
  b.classList.add('stage');b.dataset.state=s.state;b.dataset.key=s.stage;b.setAttribute('aria-pressed',s===selected)
  const duration=el('small')
  duration.dataset.eta=s.stage;duration.dataset.base=states[s.state]+(s.durationMs!=null?' · '+(s.durationMs/1000).toFixed(1)+' s':'')
  duration.textContent=duration.dataset.base
  b.append(duration)
  buttons.append(b)
  if(s.stage===stageFocus)b.focus({preventScroll:true})
  }
 }
 renderedRun=run.id
 const inspector=$('inspector')
 $('inspectorTitle').textContent=display(selected.stage)
 const ai=selected.doc.ai??run.doc.ai?.stages[selected.stage]
 if(ai?.selection)inspector.append(el('p',ai.mode+' · '+ai.selection.model+' · '+
  (ai.actualCost!=null?(ai.actualCost/1e9).toLocaleString('vi',{maximumFractionDigits:9})+' USD API':ai.billing==='UNKNOWN'?'UNKNOWN BILLING':'Chưa có chi phí thực tế')))
 if(ai?.mode==='CLOUD'&&selected.state==='BLOCKED'){
  const cancelText=button('Hủy yêu cầu Text AI',async()=>{
   if(textPending?.run===run.id)await api('cancel',{id:run.project,token:textPending.token},'studio')
  })
  cancelText.hidden=textPending?.run!==run.id
  inspector.append(button('Xem dự toán Text AI',async()=>{
   if(actionBusy)return
   actionBusy=true
   const args={run:run.id,revision:run.revision,stage:selected.stage,token:crypto.randomUUID()}
   try{
    const quote=await api('text-preview',args)
    if(!await confirmTextQuote(quote))return
    textPending={run:run.id,token:args.token}
    cancelText.hidden=false;report('Đang đợi nhà cung cấp Text AI…')
    await api('text-submit',{...args,confirmation:quote.nonce})
    report('Đã lưu bản phản hồi. Chọn Tiếp tục để dùng kết quả trong Pipeline.')
   }finally{textPending=null;cancelText.hidden=true;actionBusy=false}
  }),cancelText,link('Cấu hình và bật Text AI','api-settings.html#text-testing?project='+encodeURIComponent(run.project)))
 }
 const jump=nav(selected.stage)
 if(jump)inspector.append(link(...jump))
 if(selected.doc.message)inspector.append(el('p',selected.doc.message))
 if(selected.doc.dependencies.length)inspector.append(el('p','Sau '+selected.doc.dependencies.map(display).join(', ')))
 if(selected.attempt)inspector.append(el('p','Lượt '+selected.attempt+
  (selected.started?' · Bắt đầu '+new Date(selected.started).toLocaleTimeString('vi'):'')+
  (selected.finished?' · Ghi kết quả '+new Date(selected.finished).toLocaleTimeString('vi'):'')))
 if(selected.started&&['COMPLETED','FAILED','BLOCKED','PAUSED'].includes(run.state)){
  const actions=el('div',null,'row')
  const modelOptions=ai?.task&&modelCatalog?.models.filter(model=>model.mode===ai.mode&&model.category===ai.group&&model.capabilities.includes(ai.capability)&&
   !['DEPRECATED','DISABLED','UNAVAILABLE'].includes(model.availability))
  const model=el('select')
  if(modelOptions?.length){
   model.add(new Option('Giữ model đã chọn',''))
   for(const item of modelOptions)model.add(new Option(item.name,item.id))
   const label=el('label','Model khi tạo lại');label.append(model);actions.append(label)
  }
  actions.append(button('Tạo lại công đoạn',()=>regenerate(selected.stage,[],null,model.value||undefined)))
  if(!guest&&['AUDIO_MIXING','FINAL_RENDER'].includes(selected.stage)){
   actions.append(button(selected.stage==='AUDIO_MIXING'?'Tạo lại với nhạc nền đã chọn':'Xuất lại với cấu hình MP4 đã chọn',()=>{
    const brief=structuredClone(run.doc.configuration.brief)
    if(selected.stage==='AUDIO_MIXING')brief.audio.musicAsset=$('music').value||null
    if(selected.stage==='FINAL_RENDER')brief.output.profile=$('profile').value?presetOutput($('profile').value):null
    return regenerate(selected.stage,[],brief)
   }))
  }
  inspector.append(actions)
 }
 const detail=selected.doc.output??selected.doc.checkpoint
 if(detail){
  const fold=el('details');fold.append(el('summary','Đầu ra và checkpoint'),el('pre',JSON.stringify(detail,null,2)));inspector.append(fold)
 }
 const activity=events.filter(event=>event.stage===selected.stage)
 if(selected.doc.inputFingerprint||selected.doc.previous?.length||activity.length){
  const metadata=el('details')
  metadata.append(el('summary','Đầu vào, lịch sử và lần thử'))
  if(selected.doc.inputFingerprint)metadata.append(el('p','SHA-256 đầu vào '+selected.doc.inputFingerprint))
  if(selected.doc.retries)metadata.append(el('p','Đã thử lại '+selected.doc.retries+' lần'))
  const prior=selected.doc.previous??[]
  if(prior.length)metadata.append(el('pre',JSON.stringify(prior,null,2)))
  if(activity.length)metadata.append(el('ol',null,'stage-log'))
  for(const entry of activity)metadata.lastElementChild.append(el('li',new Date(entry.created).toLocaleTimeString('vi')+' · '+entry.message))
  inspector.append(metadata)
 }
 if(priorInspector===display(selected.stage))
  for(const section of inspector.querySelectorAll('details'))section.open=inspectorOpen.has(section.querySelector('summary').textContent)
 const qc=stages.find(s=>s.stage==='QUALITY_CONTROL')?.doc.output
 const qualityFor=new Map((qc?.shots??[]).map(x=>[x.shot,x]))
 const promptFor=new Map((stages.find(s=>s.stage==='PROMPT_GENERATION')?.doc.output?.shots??[]).map(x=>[x.id,x.prompt]))
 for(const [index,take] of shots.entries()){
  const row=el('div',null,'shot')
  const img=el('img');img.alt='';img.loading='lazy';if(take.thumb)img.src='./'+take.thumb
  const quality=qualityFor.get(take.shot)
  const copy=el('div');copy.append(el('p','Shot '+(index+1)+(take.title?' · '+take.title:'')),
   el('small',['Take '+take.id.slice(0,8),take.frames+' frame',take.provider,
    quality?.technicalReady?'QC kỹ thuật đạt':quality?'Cần kiểm tra QC':null].filter(Boolean).join(' · ')))
  if(take.file)copy.append(' · ',link('Mở clip',take.file))
  if(run.state==='COMPLETED')copy.append(' ',button('Tạo lại shot',()=>regenerate('VIDEO_GENERATION',[take.shot])))
  if(promptFor.has(take.shot)){
   const details=el('details');details.append(el('summary','Prompt'),el('p',promptFor.get(take.shot)));copy.append(details)
  }
  row.append(take.thumb?img:el('span'),copy);$('shots').append(row)
 }
 if(!shots.length)for(const [index,job] of jobs.entries())
  $('shots').append(el('p','Shot '+(index+1)+' · '+(states[job.state]??job.state)+' · '+Math.round(job.progress*100)+'%'))
 if(qc?.run)$('shots').prepend(link('Xem báo cáo QC',nav('QUALITY_CONTROL')[1]+'&run='+qc.run))
 for(const event of events.slice(0,80))$('events').append(el('li',new Date(event.created).toLocaleTimeString('vi')+' · '+
  (event.stage?display(event.stage)+' · ':'')+event.message))
 const video=stages.find(s=>s.stage==='FINAL_VERIFICATION')?.doc.output
 const delivery=stages.find(s=>s.stage==='DELIVERY')?.doc.output
 const preview=$('preview')
 if(video?.file){
  if(preview.getAttribute('src')!=='./'+video.file)preview.src='./'+video.file
  preview.hidden=false;$('delivery').append(link('Tải MP4',video.file,'Khung-Hinh.mp4'))
 }else{preview.hidden=true;preview.removeAttribute('src')}
 if(delivery?.file){
  $('delivery').append(link('Tải gói ZIP',delivery.file,'Khung-Hinh.zip'),el('small',delivery.entries.length+' tệp'))
  if(delivery.excluded?.length)$('delivery').append(el('small','Gói tự động giữ bản phối tổng để vừa giới hạn 240 MiB. Các tệp còn trên máy ngoài ZIP gồm '+delivery.excluded.join(', ')))
  if(!guest)$('delivery').append(button('Chọn nội dung ZIP',()=>choosePackage(run.id)))
 }
 for(const [panel,scrollTop] of panelScroll)panel.scrollTop=scrollTop
 renderEta()
}
const seconds=ms=>Math.max(0,Math.round(ms/1000))+' s'
function renderEta(){
 $('etaMetrics').textContent=!data?'':!eta&&data.run.state==='RUNNING'?'Đang ước tính':[
  data.run.state==='RUNNING'?(eta?.remainingMs==null?'Đang ước tính':'Còn khoảng '+seconds(eta.remainingMs)+
   ' · Dự kiến xong '+new Date(eta.completeAt).toLocaleTimeString('vi')):null,
  eta?.elapsedMs?'Đã xử lý '+seconds(eta.elapsedMs):null,
  eta?.shotsPerMinute?eta.shotsPerMinute.toFixed(1)+' shot/phút':null,
  eta?.renderFps?eta.renderFps.toFixed(1)+' FPS · '+eta.renderSpeed.toFixed(2)+'× thời lượng thực':null,
  eta?.evaluation?'Sai số ETA '+(eta.evaluation.errorMs/1000).toFixed(1)+' s':null
 ].filter(Boolean).join(' · ')
 for(const row of document.querySelectorAll('[data-eta]')){
  const duration=eta?.estimates[row.dataset.eta]?.expectedMs
  row.textContent=row.dataset.base+(duration!=null?' · Dự kiến '+seconds(duration):'')
 }
}
async function refreshEta(){
 const id=runId
 if(!id)return
 const next=await api('eta',{run:id})
 if(runId===id){eta=next;renderEta()}
}
async function refreshResources(){
 if(guest||!$('resources').open)return
 const value=await api('resources')
 const {process,disk,ffmpeg,queues,database}=value,mb=bytes=>(bytes/1048576).toFixed(1)+' MiB'
 const pending=queues.filter(x=>['PENDING','READY','WAITING_DEPENDENCY'].includes(x.state)).reduce((sum,x)=>sum+x.n,0)
 const failed=queues.filter(x=>['FAILED','UNKNOWN','BLOCKED'].includes(x.state)).reduce((sum,x)=>sum+x.n,0)
 $('resourceStats').textContent=[Math.round(process.cpuCores*100)+'% của một lõi (Node)',mb(process.rssBytes)+' RAM (Node)',
  mb(disk.freeBytes)+' trống',mb(disk.bytes)+(disk.sampled?' kho đã lấy mẫu':' kho dự án'),
  disk.temporaryFiles+' tệp tạm',ffmpeg.active+' FFmpeg',value.activeWorkers+' worker',pending+' đang chờ',failed+' lỗi hoặc bị chặn',
  value.sseConnections+' SSE',database.connections+' kết nối DB',disk.stale?disk.stale+' tệp tạm cần xem':null,
  value.warnings.includes('LOW_DISK')?'Sắp hết dung lượng':null,ffmpeg.stalled?'FFmpeg chậm gửi tiến độ':null].filter(Boolean).join(' · ')
}
function choosePackage(run){
 const dialog=$('packageDialog')
 const parts=$('packageParts')
 const options=Object.entries(handoffParts).map(([key,name])=>{
  const label=el('label',null,'inline'),input=el('input')
  input.type='checkbox';input.value=key;input.checked=true
  label.append(input,name);return label
 })
 parts.replaceChildren(...options)
 $('packageCustom').onclick=safe(async()=>{
  const selected=[...parts.querySelectorAll('input:checked')].map(x=>x.value)
  if(!selected.length){report('Chọn ít nhất một nhóm tệp.');return}
  const submit=$('packageCustom');submit.disabled=true
  try{
   const result=await api('package',{run,parts:selected})
   link('Tải ZIP đã chọn',result.file,'Khung-Hinh-Tuy-Chon.zip').click()
   dialog.close()
  }finally{submit.disabled=false}
 })
 dialog.showModal()
}
function download(){
 const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(buildBrief(),null,2)],{type:'application/json'}))
 a.download='production-brief.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function modeDefaults(){
 const manual=$('mode').value==='SEMI_AUTO'
 for(const x of $('approvals').querySelectorAll('input'))x.checked=manual&&['SCRIPT_REVIEW','STORYBOARD_GENERATION'].includes(x.value)
}
async function loadTemplates(){
 const {builtin,custom}=await api('templates')
 templates=builtin.concat(custom.map(x=>({id:x.id,name:x.name,brief:x.doc,custom:true})))
 select('template',templates.map(x=>[x.id,x.name]),'custom')
}
async function boot(){
 const profile=await workspaceProfile()
 guest=profile.portfolioMode==='demo'
 $('textModeLabel').hidden=Boolean(profile.portfolioMode)
 $('textMode').onchange=()=>showModelChoices()
 $('badge').textContent=guest?'DEMO · MOCK':'LOCAL'
 if(guest){
  for(const item of document.querySelectorAll('.localOnly'))item.hidden=true
  $('provider').replaceChildren(new Option('Mock · mô phỏng','mock'))
  $('voice').querySelector('[value=local]').remove()
  $('duration').max=30
 }
 select('startAt',stageKeys.map(key=>[key,display(key)]),'BRIEF_VALIDATION')
 for(const key of reviewStages){
  const label=el('label',null,'inline'),x=el('input')
  x.type='checkbox';x.value=key;label.append(x,display(key));$('approvals').append(label)
 }
 await Promise.all([loadProjects(query.get('id')),loadTemplates()])
 modelCatalog=await api('catalog',{},'ai-settings').catch(()=>null)
 showModelChoices()
 if(query.get('compose')==='1'&&query.get('id')){
  const key='kh-phase12-compose:'+query.get('id')
  const saved=sessionStorage.getItem(key)
  if(saved!=null){
   const brief=JSON.parse(saved)
   for(const field of ['idea','title','genre','duration','ratio','style','mode'])$(field).value=brief[field]
   modeDefaults()
  }
 }
 await loadRuns(query.get('run'))
 if(query.get('run')){
  await pickRun(query.get('run'))
  await loadRunBrief(data.run)
  showStep(5)
 }
}
$('project').onchange=safe(async()=>{await Promise.all([sources(),loadRuns('')]);await pickRun('')})
$('runs').onchange=safe(()=>pickRun($('runs').value))
$('mode').onchange=modeDefaults
$('provider').onchange=()=>showModelChoices()
$('voice').onchange=()=>showModelChoices()
$('template').onchange=()=>{
 const template=templates.find(x=>x.id===$('template').value)
 apply(template.brief)
 $('updateTemplate').disabled=!template.custom
}
$('parse').onclick=safe(async()=>{
 const {brief}=await api('parse',{prompt:$('prompt').value})
 apply(brief);$('parsed').textContent='Đã điền theo quy tắc. Kiểm tra lại yêu cầu trước khi lưu.'
})
$('loadJson').onclick=safe(()=>apply(JSON.parse($('advanced').value)))
$('exportJson').onclick=download
$('saveTemplate').onclick=safe(async()=>{
 const name=prompt('Tên mẫu cá nhân');if(!name?.trim())return
 const result=await api('save-template',{name,brief:buildBrief()});await loadTemplates()
 $('template').value=result.id;$('updateTemplate').disabled=false
})
$('updateTemplate').onclick=safe(async()=>{
 const selected=templates.find(x=>x.id===$('template').value&&x.custom)
 if(!selected)return
 const name=prompt('Tên mẫu cá nhân',selected.name)
 if(!name?.trim())return
 await api('save-template',{template:selected.id,name,brief:buildBrief()})
 await loadTemplates();$('template').value=selected.id
})
$('estimate').onclick=safe(async()=>{
 const value=await api('estimate',await configuration())
 $('estimation').value=[value.scenes==null?null:value.scenes+' cảnh dự kiến',value.shots==null?null:value.shots+' shot dự kiến',
  value.duration+' giây',value.diskBytes==null?null:'MP4 khoảng '+Math.ceil(value.diskBytes/1048576)+' MiB',
  !usesCloud()&&value.estimatedCost===0?'0 chi phí API':'Chưa có ước tính chi phí API đầy đủ'].filter(Boolean).join(' · ')
})
$('preflight').onclick=safe(async()=>{
 const value=await api('preflight',await configuration())
 const plan=$('intakePlan')
 plan.replaceChildren(...value.artifacts.map(x=>el('li',(artifactLabels[x.key]??x.key)+' · '+(x.state==='AVAILABLE'?'Có sẵn':'Cần xử lý'))),
  ...value.missing.map(x=>el('li',x.reason)),...value.stages.filter(x=>x.action!=='RUN').map(x=>el('li',display(x.key)+' · '+(x.action==='REUSE'?'Dùng dữ liệu có sẵn':'Cần xác nhận'))))
})
$('resources').addEventListener('toggle',safe(refreshResources))
$('brief').addEventListener('input',()=>{
 createToken=null
 $('intakePlan').replaceChildren()
 $('estimation').value=''
})
$('brief').onsubmit=safe(async event=>{
 event.preventDefault()
 const submit=event.submitter
 if(submit.disabled)return
 submit.disabled=true
 try{
  createToken??=crypto.randomUUID()
  const next=await api('create',{...await configuration(),token:createToken})
  await loadProjects(next.project);await loadRuns(next.id);await pickRun(next.id)
  if(query.get('compose')==='1'){
   sessionStorage.removeItem('kh-phase12-compose:'+next.project)
   const locationWithRun=new URL(location.href)
   locationWithRun.searchParams.delete('compose')
   locationWithRun.searchParams.set('id',next.project)
   locationWithRun.searchParams.set('run',next.id)
   history.replaceState(history.state,'',locationWithRun)
  }
  if(submit.id==='startProduction'){
   const active=data.stages.find(s=>!['COMPLETED','SKIPPED'].includes(s.state))
   if(data.run.state==='CREATED')await send(data.run.mode==='MANUAL'?'run-stage':'start',{stage:active?.stage})
  }
  $('monitor').scrollIntoView({block:'start'})
 }finally{submit.disabled=false}
})
setInterval(()=>{if(runId&&document.visibilityState==='visible')refresh().catch(e=>report(e.message))},5000)
setInterval(()=>{if(document.visibilityState==='visible'){refreshEta().catch(()=>{});refreshResources().catch(()=>{})}},9000)
window.addEventListener('pagehide',()=>stream?.close())
boot().catch(e=>report(e.message))
