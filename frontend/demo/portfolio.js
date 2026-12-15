import {analyze,blank} from '../../shared/creative.mjs'
import {plan,edit as editShot,timeline as shotsAt} from '../../shared/planning.mjs'
import {defaults,clip,validate,locate,move,trim,split,remove,lengthOf,exportSRT} from '../../shared/timeline-model.mjs'
import {TimelinePreview} from '../common/timeline-preview.js'
import {createDemoTour} from '../common/demo-tour.js'

const $=id=>document.getElementById(id)
const storageKey='khung-hinh-demo-v1',maxSize=192*1024,maxProjects=6,blockSize=96
const stages=[['script','Kịch bản'],['assets','Nhân vật & bối cảnh'],['story','Storyboard'],['queue','Hàng đợi Mock'],['quality','Kiểm tra chất lượng'],['timeline','Timeline & phụ đề']]
let samples=[],state={projects:[],selected:null},storageOn=true,tab='script',preview,progressTimer,clipId,playhead=0,noticeTimer,saving=false,watch
let guideProject
const assets=new Map()
const scoreId='a0000000-0000-4000-8000-000000000099'
function node(tag,txt='',kids=[]){
 const el=document.createElement(tag)
 if(txt)el.textContent=txt
 el.append(...kids.filter(Boolean))
 return el
}
const box=(cls,...kids)=>Object.assign(node('div','',kids),{className:cls})
const inner=(...kids)=>box('inner',...kids)
const actions=(...kids)=>box('actions',...kids)
const text=(s,cls='')=>Object.assign(node('p',s),{className:cls})
function action(label,fn,cls=''){
 const b=Object.assign(node('button',label),{type:'button',className:cls})
 b.addEventListener('click',async()=>{try{await fn()}catch(e){notice(e.message)}})
 return b
}
function label(name,input){const el=node('label',name,[input]);input.setAttribute('aria-label',name);return el}
function input(value,length=160,type='text'){
 return Object.assign(node('input'),{value,maxLength:length,type})
}
function area(value,length=500){
 return Object.assign(node('textarea'),{value,maxLength:length,rows:3})
}
function num(value,min,max){return Object.assign(input(value,80,'number'),{min,max,step:1,required:true})}
function pick(options,value){
 const x=node('select','',options.map(([id,caption])=>new Option(caption,id)))
 x.value=value;return x
}
function form(fn,...fields){
 const f=node('form','',fields)
 f.onsubmit=e=>{e.preventDefault();try{fn()}catch(error){notice(error.message)}}
 return f
}
function notice(message){
 $('notice').value=message
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('notice').value=''},6700)
}
const active=()=>state.projects.find(p=>p.id===state.selected)
function encode(value){
 const data=JSON.stringify(value)
 if(new TextEncoder().encode(data).length>maxSize)throw Error('Kho bản nháp đã đạt giới hạn 192 KiB. Tải bản nháp trước khi khôi phục Demo.')
 return data
}
function persist(next){
 const data=encode(next)
 if(storageOn)try{localStorage.setItem(storageKey,data)}catch{storageOn=false;storageMessage()}
 state=next
}
function storageMessage(){
 $('storageState').textContent=storageOn?'Bản nháp lưu trong trình duyệt này.':'Trình duyệt đang chặn lưu trữ. Bản nháp chỉ tồn tại trong tab đang mở.'
}
function restoreState(){
 try{
  const raw=localStorage.getItem(storageKey)
  if(!raw)return
  const restored=JSON.parse(raw)
  if(raw.length>maxSize||!Array.isArray(restored.projects)||restored.projects.length>maxProjects)throw Error()
  for(const p of restored.projects){
   if(!p||typeof p.title!=='string'||!Array.isArray(p.items)||!Array.isArray(p.ideas)||!Array.isArray(p.jobs)||!p.timeline)throw Error()
   validate(p.timeline)
  }
  state=restored
 }catch{storageOn=false}
}
function update(fn,{redraw=true}={}){
 const next=structuredClone(state)
 fn(next.projects.find(p=>p.id===next.selected),next)
 persist(next)
 if(redraw)render()
}
function fromSample(sample){
 const characters=sample.characters
 const script={title:sample.title,totalDuration:12,characters,locations:[...new Set(sample.scenes.map(s=>s[1]))],scenes:sample.scenes.map(([title,location,body,speaker,line],i)=>({
  sceneId:'S0'+(i+1),sceneNumber:i+1,startTime:i*4,endTime:(i+1)*4,duration:4,title,location,action:body,visualDescription:body,
  characters,dialogue:speaker?[{speaker,line}]:[],narration:{text:speaker?'':line},soundEffects:[],cameraSuggestion:['Toàn cảnh','Cận cảnh','Trung cảnh'][i],
  emotion:'',timeOfDay:'',backgroundMusic:'',continuityNotes:''
 }))}
 const p=empty(sample.title,sample.genre)
 Object.assign(p,{sample:sample.key,idea:sample.idea,script})
 p.items=makeAssets(script)
 p.board=buildBoard(p)
 p.timeline=buildTimeline(p,true)
 return p
}
function empty(title,genre){return {id:crypto.randomUUID(),title,genre,idea:'',sample:null,script:null,items:[],board:null,jobs:[],quality:null,ideas:[],timeline:defaults(title)}}
const makeAssets=script=>analyze({rev:1,script}).filter(x=>['character','environment'].includes(x.type))
const buildBoard=p=>plan({items:p.items,links:[],history:{},images:[]},{rev:1,script:p.script},{preferred:4,clips:'4',max:4})
function buildTimeline(p,seed=false){
 const doc=defaults(p.title,24,640,360),subtitle=doc.tracks[2]
 if(!p.board)return doc
 const rows=shotsAt(p.board)
 for(const [i,x] of rows.entries()){
  const shot=p.board.shots[i],length=shot.frames??Math.round(shot.duration*24)
  const example=sampleAsset(p)
  const take=seed||p.jobs.some(j=>j.shot===shot.id&&jobStatus(j)==='COMPLETED')
  const source=take&&example
  const trimFrame=(i%3)*blockSize
  const frames=x.frames??length
  const start=x.start
  if(!Number.isInteger(frames)||!Number.isInteger(start))throw Error('Không đọc được mốc storyboard.')
  doc.tracks[0].clips.push(source?clip('video',start,frames,{trim:trimFrame,source:example.id,label:shot.title,muted:true,shot:shot.id})
   :clip('placeholder',start,frames,{label:shot.title,shot:shot.id}))
  const line=shot.dialogue?.split(' • ').at(-1)||shot.narration
  if(line)subtitle.clips.push(clip('subtitle',start,frames,{text:line,label:line.slice(0,100)}))
 }
 const frames=lengthOf(doc)
 if(p.sample&&frames>0)doc.tracks[1].clips.push(clip('audio',0,Math.min(frames,288),{source:scoreId,label:'Nhạc minh họa',volume:.6}))
 validate(doc)
 return doc
}
function sampleAsset(p){return [...assets.values()].find(a=>a.sample===(p.sample||({'Quảng cáo':'product','Giáo dục':'water'})[p.genre]||'train'))}
function openProject(p,newCopy=true){
 if(newCopy&&state.projects.length>=maxProjects)throw Error('Tối đa 6 bản nháp Demo. Hãy tải JSON và khôi phục Demo để tạo thêm.')
 update((_,next)=>{
  if(newCopy)next.projects.push(p)
  next.selected=p.id
 },{redraw:false})
 tab='script';playhead=0;clipId=null;renderAll()
 $('workspace').scrollIntoView({block:'start'})
}
function download(name,data,type){
 const href=URL.createObjectURL(new Blob([data],{type})),a=node('a')
 a.href=href;a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(href),1200)
}
function showSample(sample,index){
 const v=$('featuredVideo')
 if(sample.key==='train')v.poster='/portfolio-media/train.r1.jpg'
 else v.removeAttribute('poster')
 v.src='/portfolio-media/'+sample.key+'.r1.mp4';v.setAttribute('aria-label','Video mẫu '+sample.title)
 const caption=v.parentElement.querySelector('figcaption')
 caption.replaceChildren(node('span',sample.title),node('span',sample.tag+' · 12 giây · Video mẫu'))
 if(index){v.scrollIntoView({block:'center'});v.play().catch(()=>{})}
}
function renderAll(){
 $('drafts').replaceChildren(...state.projects.map(p=>action(p.title,()=>openProject(p,false),'draft-item')))
 render()
}
function pending(p){return p.jobs.some(j=>jobStatus(j)!=='COMPLETED')}
// Khi chuyển bước từ cuối kịch bản dài, đưa phần mới vào vùng nhìn thấy.
// Lưu hoặc chỉnh sửa trong cùng bước vẫn giữ nguyên vị trí cuộn.
function goToStage(id){
 tab=id
 render()
 const nav=$('stageNav')
 const selected=nav.querySelector('[aria-pressed="true"]')
 selected.focus({preventScroll:true})
 const {top,bottom}=nav.getBoundingClientRect()
 if(top<0||bottom>innerHeight/2)nav.scrollIntoView({block:'start',behavior:'instant'})
 selected.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
}
function render(){
 clearTimeout(progressTimer)
 if(preview){preview.pause();preview.seekToken++;preview.editView();preview.context?.close().catch(()=>{});preview=null}
 watch?.pause();watch=null
 const p=guideProject||active()
 $('workspace').hidden=!p
 if(!p){$('editor').replaceChildren();return}
 $('projectTitle').textContent=p.title;$('projectGenre').textContent=p.genre
 $('stageNav').replaceChildren(...stages.map(([id,name])=>{
  const b=action(name,()=>goToStage(id),id===tab?'selected':'')
  b.setAttribute('aria-pressed',String(id===tab));return b
 }))
 $('exportSrt').disabled=!p.timeline.tracks.find(t=>t.kind==='subtitle')?.clips.length
 const progress=[p.script||p.ideas.length,p.items.length,p.board?.shots.length,p.jobs.length&&!pending(p),p.quality,lengthOf(p.timeline)]
 $('pipelineSteps').replaceChildren(...stages.map(([key,name],i)=>node('li','',[action(name,()=>goToStage(key)),text(progress[i]?'Có dữ liệu':'Đang chờ','muted')])))
 $('editor').replaceChildren(({script:scriptEditor,assets:assetEditor,story:boardEditor,queue:queueEditor,quality:qualityEditor,timeline:timelineEditor})[tab](p))
 if(tab==='queue')refreshQueue()
}
async function generate(p,step,idea){
 if(saving)return
 saving=true
 try{
  const response=await fetch('/demo/mock',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({step,title:p.title,idea,genre:p.genre}),signal:AbortSignal.timeout(8000)})
  const data=await response.json()
  if(!response.ok)throw Error(data.error)
  const current=active()
  if(current?.id!==p.id)return
  update(next=>{
   next.idea=idea
   if(step==='ideas')next.ideas=data.result.ideas
   else{
    next.script=data.result
    next.items=makeAssets(next.script)
    next.board=null;next.jobs=[];next.quality=null
   }
  })
  notice('Đã nhận kết quả MOCK. Chi phí API bằng 0.')
 }finally{saving=false}
}
function scriptEditor(p){
 const idea=area(p.idea)
 const write=action('Tạo kịch bản · MOCK',()=>{
  if(p.script&&!window.confirm('Tạo kịch bản mới sẽ thay phần kịch bản và storyboard của bản nháp này. Tiếp tục?'))return
  return generate(p,'screenplay',idea.value)
 })
 write.dataset.demoFocus='write'
 const fields=inner(label('Ý tưởng video',idea),actions(action('Lưu ý tưởng',()=>update(n=>{n.idea=idea.value})),
  action('Đề xuất ý tưởng · MOCK',()=>generate(p,'ideas',idea.value),'primary'),
  write))
 const cards=p.ideas.map(x=>inner(node('h3',x.title),text(x.logline),action('Dùng ý tưởng này',()=>update(n=>{n.idea=x.synopsis.slice(0,500)}))))
 const scenes=p.script?.scenes.map((s,i)=>{
  const description=area(s.action),line=area(s.dialogue[0]?.line||s.narration.text,240),title=input(s.title,100)
  const f=form(()=>update(next=>{
   const a=next.script.scenes[i]
   a.title=title.value.trim()||s.title;a.action=description.value.trim()||s.action
   if(a.dialogue.length&&line.value.trim())a.dialogue[0].line=line.value.trim()
   else{a.dialogue=[];a.narration.text=line.value.trim()}
  }),label('Tên cảnh',title),label('Hành động',description),label('Lời thoại / lời dẫn',line),node('button','Lưu cảnh'))
  return inner(node('h3','Cảnh '+s.sceneNumber+' · '+s.startTime+'–'+s.endTime+' giây'),f)
 })||[]
 const structure=p.script?inner(node('h3','Kịch bản'),text('Thay đổi kịch bản được lưu ngay. Có thể lập lại storyboard từ cảnh đã sửa.'),...scenes,
  action('Lập storyboard từ kịch bản',()=>{
   if(p.board&&!window.confirm('Lập lại sẽ thay storyboard và hàng đợi của bản nháp này. Tiếp tục?'))return
   update(next=>{next.board=buildBoard(next);next.jobs=[];next.quality=null},{redraw:false})
   goToStage('story')
  },'primary')):inner(text('Nhập ý tưởng rồi tạo kịch bản để bắt đầu.'))
 return box('editor-grid',box('',fields,...cards),structure)
}
function assetEditor(p){
 const rows=p.items.map((a,i)=>{
  const name=input(a.name,100)
  const notes=area(a.fields['Ghi chú demo']||'',400)
  return inner(node('h3',a.type==='character'?'Nhân vật':'Bối cảnh'),form(()=>update(n=>{
   n.items[i].name=name.value.trim()||a.name;n.items[i].fields['Ghi chú demo']=notes.value
  }),label('Tên',name),label('Mô tả / ghi chú',notes),node('button','Lưu hồ sơ')))
 })
 return box('',actions(...[['character','Thêm nhân vật'],['environment','Thêm bối cảnh']].map(([type,name])=>action(name,()=>update(n=>{
  if(n.items.length>=18)throw Error('Tối đa 18 hồ sơ Demo.')
  n.items.push(blank(type,type==='character'?'Nhân vật mới':'Bối cảnh mới',1))
 })))),box('editor-grid',...rows))
}
function boardEditor(p){
 if(!p.board)return inner(text('Tạo kịch bản rồi lập storyboard.'),action('Về Kịch bản',()=>goToStage('script')))
 const grid=p.board.shots.map((s,i)=>{
  const title=input(s.title,100),prompt=area(s.prompt||s.action||'',900)
  const card=inner(node('h3','Shot '+(i+1)),form(()=>update(n=>{
   const entry=n.board.shots[i]
   entry.title=title.value.trim()||entry.title;entry.prompt=prompt.value.trim()
   n.quality=null
  }),label('Tên shot',title),label('Prompt',prompt),node('button','Lưu shot')),text(s.camera?.size||s.action||'','muted'),
   actions(action('Đưa lên trước',()=>update(n=>{
    if(i===0)return
    editShot(n.board,'move',i,i-1)
   })),action('Xem clip mẫu',()=>watchClip(p,i))))
  if(i===0)card.querySelector('form').dataset.demoFocus='shot'
  return card
 })
 return box('',inner(text('Công cụ lập kế hoạch dùng chung với Local Mode. Chỉnh tên, prompt và thứ tự shot trên bản sao.'),
  action('Đến hàng đợi',()=>goToStage('queue'),'primary')),box('editor-grid',...grid))
}
function jobStatus(job){
 const t=Date.now()-job.start
 return t<500?'PENDING':t<1700?'RUNNING':'COMPLETED'
}
function enqueue(p){
 if(!p.board?.shots.length)throw Error('Cần storyboard để tạo hàng đợi.')
 if(pending(p))throw Error('Hàng đợi đang chạy mô phỏng.')
 update(n=>{
  n.jobs=n.board.shots.map((s,i)=>({id:crypto.randomUUID(),shot:s.id,title:s.title,start:Date.now()+i*650}))
  n.quality=null
 })
}
function watchClip(p,i){
 watch?.pause()
 const source=sampleAsset(p),v=node('video')
 v.controls=true;v.playsInline=true;v.src='/'+source.path+'#t='+String((i%3)*4)+','+String((i%3+1)*4)
 watch=v
 const modal=$('shotDialog')
 modal.querySelector('.shot-preview').replaceChildren(v)
 modal.showModal();v.play().catch(()=>{})
}
function queueEditor(p){
 return inner(text('MOCK · Hàng đợi chạy trong trình duyệt. Clip trả về là đoạn có sẵn, được chọn theo thể loại; prompt chỉnh sửa không tạo clip mới.'),
  actions(action('Đưa vào hàng đợi · MOCK',()=>enqueue(p),'primary'),action('Gắn clip mẫu vào Timeline',()=>{
   if(!p.jobs.length||pending(p))throw Error('Chờ hàng đợi MOCK hoàn tất.')
   if(p.timeline.tracks.some(t=>t.clips.length)&&!window.confirm('Tạo bản dựng từ storyboard sẽ thay track đang chỉnh. Tiếp tục?'))return
   update(n=>{n.timeline=buildTimeline(n)},{redraw:false})
   playhead=0;clipId=null;goToStage('timeline')
  })),node('div','',[...p.jobs.map((j,i)=>box('list',node('strong',j.title),
   Object.assign(node('progress'),{max:1700,value:0,id:'job-'+i}),box('actions',Object.assign(node('span'),{id:'job-status-'+i}),action('Xem clip mẫu',()=>watchClip(p,i)))))].filter(Boolean)))
}
function refreshQueue(){
 const p=guideProject||active()
 if(!p||tab!=='queue')return
 for(const [i,j] of p.jobs.entries()){
  const state=jobStatus(j),status=$('job-status-'+i),bar=$('job-'+i)
  if(!status||!bar)continue
  status.textContent={PENDING:'Đang chờ',RUNNING:'Đang chạy mô phỏng',COMPLETED:'Hoàn tất · video mẫu'}[state]
  bar.value=Math.min(1700,Math.max(0,Date.now()-j.start))
 }
 if(pending(p))progressTimer=setTimeout(refreshQueue,200)
}
function qualityEditor(p){
 function inspect(){
  if(!p.board?.shots.length)throw Error('Cần storyboard.')
  update(n=>{
   const ids=new Set(n.timeline.tracks[0]?.clips.map(x=>x.shot))
   n.quality={checked:n.board.shots.length,findings:n.board.shots.flatMap(s=>[
    ...(!s.prompt?.trim()?[s.title+' · Prompt chưa có hoặc chưa kiểm tra.']:[]),
    ...(!ids.has(s.id)?[s.title+' · Chưa gắn vào bản dựng.']:[])
   ])}
  })
 }
 return inner(text('Kiểm tra thật các liên kết shot và prompt của bản nháp. Độ tương đồng hình ảnh dựa trên ví dụ MOCK, không phân tích pixel của clip.'),
  action('Kiểm tra dữ liệu bản dựng',inspect,'primary'),
  p.quality?node('div','',[text('Đã kiểm tra '+p.quality.checked+' shot.'),node('ul','',p.quality.findings.map(s=>node('li',s))),
   text(p.quality.findings.length?'Mở Storyboard hoặc Timeline để xử lý.':'Các liên kết đang khớp.')]):null,
  inner(node('h3','Ví dụ QC · MOCK'),text('Tính liên tục — Kiểm tra đạo cụ còn ở cùng một tay qua điểm cắt.'),action('Đánh dấu đã xem',()=>notice('Đã xem ví dụ kiểm tra.'))))
}
function timelineEditor(p){
 const monitor=node('div','',[node('div'),node('div'),node('p','Chưa gắn clip mẫu'),node('video')])
 monitor.id='monitor'
 const [layers,caption,placeholder,rendered]=monitor.children
 layers.id='layers';caption.id='caption';placeholder.id='placeholder';rendered.id='rendered';rendered.hidden=true
 const play=action('Phát',()=>{$('demoScore').pause();preview.toggle()}),clock=node('output'),total=node('span'),editPreview=action('Về Timeline',()=>preview.editView())
 editPreview.hidden=true
 const scrub=Object.assign(node('input'),{type:'range',min:0,max:lengthOf(p.timeline),value:playhead})
 scrub.setAttribute('aria-label','Đầu phát Timeline')
 preview=new TimelinePreview({monitor,layers,caption,placeholder,rendered,play,clock,total,editPreview},
  frame=>{playhead=frame;scrub.value=frame},{primeVideo:true})
 scrub.oninput=()=>{preview.pause();preview.seek(+scrub.value)}
 preview.configure(p.timeline,assets)
 preview.seek(playhead)
 const selected=locate(p.timeline,clipId)
 const list=p.timeline.tracks.flatMap(t=>[
  node('strong',t.label),
  ...t.clips.map(c=>action((c.label||c.text)+' · '+(c.start/24).toFixed(2)+' giây',()=>{
   clipId=c.id;playhead=c.start;render()
  },clipId===c.id?'selected':''))
 ])
 const mix=p.timeline.tracks.find(t=>t.kind==='audio')
 const setChanged=fn=>update(next=>{fn(next.timeline);validate(next.timeline);next.quality=null})
 const tools=actions(action('Thêm phụ đề tại đầu phát',()=>setChanged(d=>{
  const end=lengthOf(d)
  const start=Math.min(playhead,Math.max(0,end-24))
  const c=clip('subtitle',start,24,{text:'Phụ đề mới',label:'Phụ đề mới'})
  d.tracks.find(t=>t.kind==='subtitle').clips.push(c);clipId=c.id
 })),action(mix?.muted?'Bật nhạc nền':'Tắt nhạc nền',()=>setChanged(d=>{d.tracks.find(t=>t.kind==='audio').muted=!mix.muted})),
 action('Nghe âm mẫu',()=>{const el=$('demoScore');preview.pause();return el.play()}))
 const sound=Object.assign(node('audio'),{id:'demoScore',src:'/portfolio-media/score.r1.m4a',controls:true,preload:'none'})
 sound.onplay=()=>preview.pause()
 return box('editor-grid',inner(monitor,actions(play,clock,total,editPreview),scrub,tools,sound),inner(node('h3','Track và clip'),box('list clip-table',...list),
  selected?clipEditor(selected,setChanged):text('Chọn một clip để chỉnh mốc, cắt hoặc sửa lời.')))
}
function clipEditor({clip:c,track:t},change){
 const start=num(c.start,0,288),duration=num(c.length,1,288),caption=c.kind==='subtitle'?area(c.text,300):null
 return inner(form(()=>change(d=>{
  if(!Number.isInteger(+start.value)||!Number.isInteger(+duration.value)||+start.value+ +duration.value>288)throw Error('Mốc clip Demo phải nằm trong 288 frame.')
  const entry=locate(d,c.id).clip
  if(+start.value!==entry.start)move(d,c.id,t.id,+start.value)
  if(+duration.value!==entry.length){
   if(entry.source&&entry.trim+ +duration.value>288)throw Error('Độ dài vượt clip mẫu.')
   trim(d,c.id,'end',+start.value+ +duration.value)
  }
  if(caption){entry.text=caption.value.trim();entry.label=entry.text.slice(0,100)}
 }),label('Bắt đầu (frame)',start),label('Độ dài (frame)',duration),caption?label('Nội dung phụ đề',caption):null,node('button','Lưu clip')),
  actions(action('Tách tại đầu phát',()=>change(d=>{clipId=split(d,c.id,playhead).id})),
   action('Xóa clip',()=>change(d=>{remove(d,c.id);clipId=null}))))
}
function installGuide(){
 const steps=[
  {target:'#newProject',heading:'Đặt tên và chọn thể loại',body:'Đặt tên dự án theo chủ đề, chọn Thể loại rồi bấm Tạo dự án tạm. Bạn cũng có thể mở một dự án mẫu để thực hành.'},
  {stage:'script',target:'#editor [aria-label="Ý tưởng video"]',heading:'Nhập hoặc tìm ý tưởng',body:'Viết ý tưởng của bạn hoặc bấm Đề xuất ý tưởng · MOCK. Chọn Dùng ý tưởng này để đưa phương án đã chọn vào ô ý tưởng.'},
  {stage:'script',target:'[data-demo-focus="write"]',heading:'Tạo kịch bản',body:'Bấm Tạo kịch bản · MOCK để chia nội dung thành các cảnh. Bạn có thể sửa tên cảnh, hành động và lời thoại trước khi lập storyboard.'},
  {stage:'assets',target:'#editor .actions',heading:'Chuẩn bị nhân vật và bối cảnh',body:'Tạo hồ sơ rồi ghi rõ ngoại hình, trang phục hoặc địa điểm. Dùng những chi tiết này khi viết prompt cho các cảnh liên quan.'},
  {stage:'story',target:'[data-demo-focus="shot"]',heading:'Lập storyboard và chỉnh prompt',body:'Chọn Lập storyboard từ kịch bản. Sửa prompt để mô tả hình ảnh, hành động hoặc góc máy, rồi lưu shot.'},
  {stage:'queue',target:'#editor .actions',heading:'Thử hàng đợi video',body:'Bấm Đưa vào hàng đợi · MOCK, chờ hoàn tất rồi gắn clip mẫu vào Timeline. Bản xem nhanh dùng clip có sẵn theo thể loại.'},
  {stage:'quality',target:'#editor button',heading:'Kiểm tra bản dựng',body:'Bấm Kiểm tra dữ liệu bản dựng để tìm shot thiếu prompt hoặc chưa gắn vào Timeline. Sửa các mục được báo trước khi xem lại.'},
  {stage:'timeline',target:'#monitor',heading:'Xem Timeline và chỉnh phụ đề',body:'Dùng đầu phát để xem thứ tự clip. Chọn track hoặc clip để chỉnh mốc, thêm phụ đề và thử nhạc nền.'},
  {stage:'timeline',target:'#exportSrt',heading:'Tải phụ đề và bản nháp',body:'Tải SRT hoặc JSON từ thanh dự án. Để ghép và tải MP4 của bản dựng, dùng Timeline trong bản Demo đầy đủ.'}
 ]
 const fields=()=>[...$('editor').querySelectorAll('input,select,textarea')]
 const trigger=$('demoGuide')
 let saved
 createDemoTour({steps,trigger,prepare({stage}){
  if(stage&&(!guideProject||stage!==tab)){
   if(!guideProject){
    saved={tab,clipId,playhead,fields:fields().map(field=>field.value)}
    guideProject=fromSample(samples[0]);clipId=null;playhead=0
   }
   tab=stage;render()
  }
  return true
 },onClose(){
  if(!guideProject)return
  guideProject=null;({tab,clipId,playhead}=saved);render()
  fields().forEach((field,index)=>{if(saved.fields[index]!==undefined)field.value=saved.fields[index]})
 }})
 trigger.disabled=false
}
async function boot(){
 const [result,settings]=await Promise.all([fetch('/portfolio-media/samples.r1.json').then(r=>r.json()),fetch('/demo/config').then(r=>r.json())])
 if(settings.mode!=='demo')throw Error('Không mở được cấu hình Demo.')
 samples=result
 samples.forEach((sample,i)=>{
  const id='a0000000-0000-4000-8000-00000000000'+(i+1)
  assets.set(id,{id,kind:'video',audio:true,path:'portfolio-media/'+sample.key+'.r1.mp4',sample:sample.key,seconds:12,frames:288,fps:24,label:sample.title})
 })
 assets.set(scoreId,{id:scoreId,kind:'audio',audio:true,path:'portfolio-media/score.r1.m4a',seconds:12,samples48:576000,label:'Nhạc minh họa'})
 if(settings.repository){const a=$('repository');a.href=settings.repository;a.rel='noopener noreferrer';a.hidden=false}
 restoreState();storageMessage()
 $('samplesList').replaceChildren(...samples.map(sample=>Object.assign(node('article','',[
  node('h3',sample.title),text(sample.tag,'warning'),text(sample.idea),
  actions(action('Mở bản mẫu',()=>openProject(fromSample(sample)),'primary'),action('Xem video mẫu',()=>showSample(sample,true)))
 ]),{className:'sample-card'})))
 $('newProject').onsubmit=e=>{
  e.preventDefault()
  const title=new FormData(e.target).get('title').trim(),genre=new FormData(e.target).get('genre')
  if(!title)return
  try{openProject(empty(title,genre));e.target.reset()}catch(error){notice(error.message)}
 }
 $('exportJson').onclick=()=>download('khung-hinh-demo.json',JSON.stringify({format:'khung-hinh-demo-v1',project:active()},null,2),'application/json')
 $('exportSrt').onclick=()=>download('phu-de-demo.srt',exportSRT(active().timeline),'application/x-subrip')
 $('reset').onclick=()=>$('resetDialog').showModal()
 $('resetDialog').onclose=()=>{
  if($('resetDialog').returnValue!=='reset')return
  if(storageOn)try{localStorage.removeItem(storageKey)}catch{storageOn=false}
  state={projects:[],selected:null};storageMessage();renderAll();notice('Đã khôi phục Demo trong trình duyệt này.')
 }
 $('shotDialog').onclose=()=>{watch?.pause();$('shotDialog').querySelector('.shot-preview').replaceChildren();watch=null}
 renderAll()
 installGuide()
}
boot().catch(error=>notice(error.message))
