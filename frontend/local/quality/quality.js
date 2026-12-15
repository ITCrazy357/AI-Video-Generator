import {notify,workspaceProfile} from '../../common/ai-ui.js'
import {download,tc} from '../../common/board-media.js'
import {comparison} from './quality-compare.js'

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const labels={PENDING:'Đang chờ',RUNNING:'Đang phân tích',COMPLETED:'Hoàn tất',FAILED:'Lỗi tác vụ',CANCELLED:'Đã hủy',CANCEL_REQUESTED:'Đang hủy',
 NOT_CHECKED:'Chưa kiểm tra',ANALYZING:'Đang phân tích',NEEDS_REVIEW:'Cần xem lại',CHANGES_REQUESTED:'Yêu cầu sửa',APPROVED:'Đã duyệt',
 APPROVED_WITH_EXCEPTIONS:'Duyệt có ngoại lệ',REJECTED:'Từ chối',OUTDATED:'Kết quả cũ'}
const groupNames={technical:'Kỹ thuật',visual:'Hình ảnh',temporal:'Chuyển động',metadata:'Metadata',cinematic:'Liên tục',prompt:'Đúng prompt',human:'Duyệt thủ công'}
let project=params.get('id'),overview,board,version,manifest,takes=[],current,run,state,view,stream,online=false,loading=false,token,versionId
const selected=new Set(),marked=new Set()
let reloadStamp='',detailEpoch=0,takesRefreshFor,takesRefreshAt=0
const make=(name,cls,...content)=>{
 const n=document.createElement(name);n.className=cls;n.append(...content.filter(x=>x!=null));return n
}
const div=(cls,...xs)=>make('div',cls,...xs),p=x=>make('p','',x),small=x=>make('small','',x),pre=x=>make('pre','',JSON.stringify(x,null,2))
const row=(...xs)=>div('row',...xs)
const badge=x=>make('span','tag',x)
const label=(n,x)=>make('label','',n,x)
const currentShot=()=>manifest?.shots.find(x=>x.id===current)
const cannot=e=>{
 if(e.access)return
 const x=$('toast');x.textContent=e.message||e;x.hidden=false;clearTimeout(x.timer);x.timer=setTimeout(()=>x.hidden=true,5200)
 const msg=$('popupError');if(msg)msg.textContent=e.message||e
}
const act=fn=>async x=>{try{await fn(x)}catch(e){cannot(e)}}
function button(text,fn,cls=''){
 const e=make('button',cls,text);e.onclick=act(fn);return e
}
const select=(items,value,fn)=>{
 const e=make('select','');for(const [k,v] of items)e.add(new Option(v,k))
 if(value!=null)e.value=value
 if(fn)e.onchange=act(()=>fn(e.value))
 return e
}
const field=(kind,value)=>{
 const e=make('input','');e.type=kind
 if(kind==='checkbox')e.checked=!!value;else e.value=value??''
 return e
}
const pathLink=(title,path,file)=>{
 const e=make('a','',title);e.href='./'+path
 if(file)e.download=file
 return e
}
function modal(title,...content){
 $('popup').replaceChildren(div('space',make('h2','',title),button('Đóng',()=>$('popup').close())),div('err'),...content)
 $('popup').children[1].id='popupError'
 if(!$('popup').open)$('popup').showModal()
}
async function api(op,x={},route='quality'){
 const response=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:project,op,...x})})
 const result=await response.json()
 if(!response.ok){if(result.access)notify(result.access,'Phân tích Vision Cloud');throw Object.assign(Error(result.error),{access:result.access,status:response.status})}
 return result
}
const options=()=>board?{board,version}:{}
const itemFor=shot=>state?.items.find(x=>x.target.shot===shot&&(!versionId||x.target.take===versionId))
const takeFor=shot=>takes.find(x=>x.shot===shot&&(shot===current&&versionId?x.id===versionId:x.selected))
const formatStat=x=>labels[x]||x
const text=v=>v==null?'Chưa xác định':typeof v==='object'?JSON.stringify(v):String(v)
const buildTime=t=>new Date(t).toLocaleTimeString('vi')
function boardSelect(){
 $('board').replaceChildren(new Option('Không chọn bảng',''),...overview.boards.map(x=>new Option(x.title+' · v'+x.version,x.board+'/'+x.version)))
 $('board').value=board?board+'/'+version:''
 $('batch').replaceChildren(new Option('Chọn batch',''),...overview.batches.filter(x=>x.board===board&&x.version===version).map(x=>new Option(buildTime(x.created)+' · '+x.id.slice(0,8),x.id)))
 $('runs').replaceChildren(new Option('Chọn đợt',''),...overview.runs.map(x=>new Option(buildTime(x.created)+' · '+x.scope+' · '+x.completed+'/'+x.total,x.id)))
 $('runs').value=run||''
}
function externalList(){
 const type=$('scope').value,rough=type==='rough'
 $('targetLabel').hidden=!['rough','import'].includes(type)
 $('external').replaceChildren(...(rough?overview.roughs.map(x=>new Option(buildTime(x.updated)+' · '+x.file.split('/').at(-1),x.file)):
  overview.imports.map(x=>new Option(x.name,x.id))))
 const hint=params.get('rough')||state?.items[0]?.target.file
 if(rough&&overview.roughs.some(x=>x.file===hint))$('external').value=hint
}
function stats(){
 const items=state?.items||[],total=manifest?.shots.length??0
 const complete=items.filter(x=>x.state==='COMPLETED'),pending=items.filter(x=>x.state==='PENDING').length
 const running=items.filter(x=>['RUNNING','CANCEL_REQUESTED'].includes(x.state))
 const errors=items.filter(x=>x.errors||x.state==='FAILED').length,warnings=complete.filter(x=>!x.errors&&x.warnings).length
 const eligible=complete.filter(x=>['APPROVED','APPROVED_WITH_EXCEPTIONS'].includes(x.approval)).length
 const summary=[total+' shot',complete.length+' đã phân tích',eligible+' đã duyệt',warnings+' cảnh báo',errors+' lỗi',
  state?.scope==='rough'||state?.scope==='import'?'Đợt kiểm tra một video':(total?Math.max(0,total-complete.filter(x=>x.target.shot).length):0)+' shot chưa kiểm tra trong đợt',items.reduce((n,x)=>n+(x.reviewed||0),0)+' vấn đề đã xem',pending+' chờ',running.length+' xử lý',online?'Trực tiếp':'Polling']
 $('counts').replaceChildren(...summary.map(badge))
 $('pause').disabled=!state||state.done||state.state!=='RUNNING'
 $('resume').disabled=state?.state!=='PAUSED'
 $('cancel').disabled=!state||state.done||!['RUNNING','PAUSED'].includes(state.state)
}
function sidebar(){
 const q=$('search').value.toLowerCase().trim(),severity=$('severity').value,type=$('type').value,source=$('source').value
 const groups=new Map()
 const shots=(manifest?.shots||[]).map(x=>({id:x.id,label:x.number+' · '+x.title,scene:x.scene}))
 for(const item of state?.items||[])if(!item.target.shot)shots.push({id:item.id,label:item.target.label,scene:'external',fixed:item})
 for(const a of shots){
  const item=a.fixed||state?.items.find(x=>x.target.shot===a.id)
  if(q&&!a.label.toLowerCase().includes(q))continue
  if((severity||type||source)&&(!item||!(item.findings||[]).some(x=>(!severity||x.severity===severity)&&(!type||x.type===type)&&(!source||x.source===source))))continue
  const thumb=(takeFor(a.id)?.doc.thumbnail||item?.target.thumbnail),img=thumb&&make('img','')
  if(img){img.src='./'+thumb;img.loading='lazy';img.alt=''}
  const label=a.scene==='external'?'Video ngoài storyboard':manifest?.scenes.find(x=>x.sceneId===a.scene)?.title||a.scene
  const existing=groups.get(label)||[]
  const input=field('checkbox',selected.has(a.id));input.ariaLabel='Chọn '+a.label
  input.onchange=()=>input.checked?selected.add(a.id):selected.delete(a.id)
  const stateText=item?(item.state==='COMPLETED'?formatStat(item.approval):formatStat(item.state)):'Chưa kiểm tra'
  const btn=button('',()=>openTarget(a.id,a.fixed),a.id===current?'active':'')
  btn.append(row(img,make('span','',a.label,make('br',''),small(stateText+(item?.issues?' · '+item.issues+' vấn đề':'')))))
  existing.push(div('q-shot',a.fixed?null:input,btn));groups.set(label,existing)
 }
 const box=$('shots'),scroll=box.scrollTop,open=new Map([...box.querySelectorAll('details')].map(el=>[el.dataset.key,el.open]))
 box.replaceChildren(...[...groups].map(([k,v])=>{
  const d=make('details','',make('summary','',k),...v);d.dataset.key=k;d.open=open.get(k)??true;return d
 }));box.scrollTop=scroll
}
function markers(){
 const nodes=[]
 const end=view?.report?.meta?.seconds||$('player').duration
 if(end>0)for(const finding of view?.issues||[]){
  const f=finding.issue
  if(!f.from)continue
  const btn=button('',()=>seek(f.from.time));btn.style.left=(2+96*Math.min(1,f.from.time/end))+'%';btn.title=f.type+' · '+f.from.time+' s'
  btn.dataset.level=f.severity;btn.ariaLabel=btn.title;nodes.push(btn)
 }
 $('markers').replaceChildren(...nodes)
}
function seek(time){
 const video=$('player');if(!Number.isFinite(video.duration))return
 video.pause();video.currentTime=Math.max(0,Math.min(time,video.duration));clock()
}
const clock=()=>{$('timecode').textContent=tc(Math.floor($('player').currentTime*(Math.round(view?.report?.meta?.fps||manifest?.output.fps||24))),Math.round(view?.report?.meta?.fps||manifest?.output.fps||24))}
function renderPreview(source){
 const v=$('player')
 if(v.getAttribute('src')!==(source?'./'+source:null)){
  if(source)v.src='./'+source
  else{v.removeAttribute('src');v.load()}
 }
 $('noVideo').hidden=!!source
 markers()
}
function titleFor(item){
 const available=takes.filter(t=>t.shot===current&&!t.archived)
 const picker=available.length?label('Take để kiểm tra',select(available.map((t,i)=>[t.id,'Take '+(available.length-i)+(t.selected?' · Đang dùng':'')]),versionId||available.find(t=>t.selected)?.id||available[0].id,value=>openTarget(current,null,value))):null
 $('takeChoice').replaceChildren(...(picker?[picker]:[]))
 $('title').textContent=item?.target.label||currentShot()?.title||'Kiểm tra chất lượng'
 $('status').textContent=item?(item.state==='COMPLETED'?formatStat(item.approval):formatStat(item.state)):'Chưa kiểm tra'
 $('repair').disabled=!takeFor(current)
 $('reanalyze').disabled=!item&&!takeFor(current)
 $('compare').disabled=!item?.target.file&&!takeFor(current)
 $('frames').disabled=!view?.report?.meta
}
async function openTarget(id,fixed,takeId=null){
 current=id;versionId=takeId;marked.clear()
 params.set('shot',id);history.replaceState(null,'','?'+params)
 reloadStamp=''
 await showDetail(fixed)
 sidebar()
}
async function showDetail(fixed){
 const item=fixed||itemFor(current)||state?.items.find(x=>x.id===current)
 const stamp=[current,versionId,item?.id,item?.updated,item?.approval,item?.reviewed].join('|')
 if(stamp===reloadStamp)return
 const turn=++detailEpoch
 reloadStamp=stamp
 titleFor(item)
 const take=takeFor(current)
 if(item?.state==='COMPLETED'){
  const data=await api('detail',{item:item.id})
  if(turn!==detailEpoch)return
  view=data
  $('status').textContent=formatStat(data.status)
 }else view=null
 renderPreview(view?.target.file||item?.target.file||take?.doc.trimmed)
 $('frames').disabled=!view?.report?.meta
 inspector()
}
function evidenceResult(result){
 const img=make('img','');img.src='./'+result.file;img.alt='Khung hình '+result.index
 $('framePanel').replaceChildren(img,p('Frame '+result.index+' · '+result.time.toFixed(3)+' s'+(result.timeEstimated?' · thời gian ước lượng':'')),pathLink('Tải ảnh',result.file,'Frame-'+result.index+'.jpg'))
 seek(result.time)
}
async function showFrame(finding,keep){
 if(!view?.report.meta)throw Error('Cần một video đã giải mã.')
 if(finding.issue.from)seek(finding.issue.from.time)
 const result=await api('evidence',{item:view.id,issue:finding.id,keep})
 evidenceResult(result)
}
function findingReview(ids){
 if(!ids.length)throw Error('Đánh dấu ít nhất một vấn đề.')
 const type=select(['IN_REVIEW','CONFIRMED','ACCEPTED','IGNORED','FIXED','REOPENED','OUTDATED'].map(x=>[x,x]),'CONFIRMED')
 const intent=select([['','Chọn lý do nếu có'],...overview.intents.map(x=>[x,x])])
 const note=make('textarea','');note.placeholder='Ghi chú xem xét'
 modal('Xử lý '+ids.length+' vấn đề',label('Trạng thái',type),label('Chủ đích',intent),note,button('Lưu đánh giá',async()=>{
  await api('findings',{issues:ids,status:type.value,intent:intent.value,notes:note.value})
  $('popup').close();marked.clear();reloadStamp='';await refresh()
 },'gold'))
}
function approval(scope){
 if(!view)throw Error('Chọn kết quả cần duyệt.')
 const notes=make('textarea','');notes.placeholder='Nhập lý do, bắt buộc khi duyệt ngoại lệ'
 const status=select(['APPROVED','APPROVED_WITH_EXCEPTIONS','CHANGES_REQUESTED','REJECTED'].map(x=>[x,formatStat(x)]))
 modal('Duyệt chất lượng',label('Quyết định',status),notes,button('Lưu quyết định',async()=>{
  await api('approve',{status:status.value,notes:notes.value,...(scope==='item'?{item:view.id}:{run,scene:scope==='scene'?view.target.scene:undefined})})
  $('popup').close();reloadStamp='';await refresh()
 },'gold'))
}
function inspector(){
 const m=view?.report?.meta,metrics=view?.report?.metrics
 $('scores').replaceChildren(...(view?[p('Điểm cục bộ '+(view.metrics.overall??'—')+' · '+view.metrics.coverage.checked+' tiêu chí đã kiểm tra'),
  row(...Object.entries(view.metrics.groups).map(([k,v])=>badge(groupNames[k]+' '+(v.value??v.state))))]:[]))
 $('insights').replaceChildren()
 if(m){
  $('insights').append(p(m.width+' × '+m.height+' · '+m.fps+' FPS · '+m.frames+' frame · '+m.seconds+' s'),
   small(m.method+' · '+m.codec+' · '+text(m.audioCodec)+' · '+(view.durationMs||0)+' ms'+(view.report.cacheFrom?' · dùng cache':'')))
  const inf=make('details','',make('summary','','Metadata kỹ thuật'),pre(m))
  $('insights').append(inf)
 }
 if(metrics){
  const frame=view.report.first,chart=div('q-chart')
  const palette=div('q-colors')
  for(const v of frame?.hist||[]){const bar=make('i','');bar.style.height=Math.min(100,v*260)+'%';chart.append(bar)}
  for(const c of frame?.colors||[]){const t=make('i','');t.style.background=c.hex;t.title=c.hex;palette.append(t)}
  $('insights').append(p('Mẫu '+metrics.sampled+' frame · sáng TB '+metrics.meanLuminance+' · nét TB '+metrics.meanSharpness),
   small('Histogram độ sáng và màu phổ biến của frame đầu'),chart,palette,make('details','',make('summary','','Chi tiết phép đo'),pre(metrics)))
 }
 const list=$('findings')
 const issues=(view?.issues||[]).filter(x=>(!$('severity').value||x.issue.severity===$('severity').value)&&(!$('type').value||x.issue.type===$('type').value)&&(!$('source').value||x.issue.source===$('source').value))
 list.replaceChildren(...issues.map(x=>{
  const f=x.issue,check=field('checkbox',marked.has(x.id))
  check.ariaLabel='Đánh dấu '+f.type;check.onchange=()=>check.checked?marked.add(x.id):marked.delete(x.id)
  return div('q-issue',row(check,badge(f.severity),small(f.source+' · '+x.status)),p(f.type+(f.from?' · '+f.from.time+'–'+f.to.time+' s':'')),small(f.action),
   p('Kỳ vọng '+text(f.expected)+' · Quan sát '+text(f.actual)),x.notes?p(x.notes):null,row(
    f.from?button('Xem frame',()=>showFrame(x,false)):null,f.from?button('Giữ bằng chứng',()=>showFrame(x,true)):null,
    button('Ghi nhận',()=>findingReview([x.id]))))
 }))
 $('review').replaceChildren(...(view?[p(view.techReady?'Đủ điều kiện kỹ thuật':'Cần xử lý hoặc kiểm tra lại kỹ thuật'),
  view.notes?small(view.notes):null,row(button('Xử lý đã chọn',()=>findingReview([...marked])),button('Duyệt video',()=>approval('item'),'gold'),
   view.target.scene?button('Duyệt cảnh',()=>approval('scene')):null,button('Duyệt đợt',()=>approval('run')))]:[]).filter(Boolean))
}
function queue(){
 const items=state?.items||[],xs=items.slice(0,60)
 $('jobs').replaceChildren(...(xs.length?xs.map(x=>div('queue-row',button(x.target.label,()=>openTarget(x.target.shot||x.id,x.target.shot?undefined:x)),
  badge(formatStat(x.state)),small('Lượt '+x.attempts),x.duration_ms!=null?small(x.duration_ms+' ms'):null,
  x.progress!=null&&x.state==='RUNNING'?Object.assign(make('progress',''),{value:x.progress}):null,small(x.error||''),
  ['FAILED','CANCELLED'].includes(x.state)?button('Thử lại',async()=>{await api('queue',{run,action:'retry',item:x.id});await refresh()}):null,
  ['PENDING','RUNNING'].includes(x.state)?button('Hủy',async()=>{await api('queue',{run,action:'cancel',item:x.id});await refresh()}):null)): [p('Chưa có đợt kiểm tra.')]))
 if(items.length>60)$('jobs').append(small('Hiển thị 60 trên '+items.length+' mục. Tất cả có trong báo cáo.'))
}
async function refresh(){
 if(loading)return
 loading=true
 try{
  if(run){
   const received=await api('state',{run})
   if(received.id!==run)return
   state=received
   if(state.done&&board&&(state.id!==takesRefreshFor||Date.now()-takesRefreshAt>5000)){
    takes=(await api('state',options(),'production')).takes
    takesRefreshFor=state.id;takesRefreshAt=Date.now()
   }
   const match=overview.runs.find(x=>x.id===run)
   if(match){match.completed=state.items.filter(x=>x.state==='COMPLETED').length;match.total=state.items.length;match.state=state.state}
   if(!current&&state.items.length)current=state.items[0].target.shot||state.items[0].id
   const type=$('type').value
   const types=[...new Set(state.items.flatMap(x=>(x.findings||[]).map(f=>f.type)))].sort()
   $('type').replaceChildren(new Option('Mọi loại',''),...types.map(k=>new Option(k,k)));$('type').value=types.includes(type)?type:''
  }else state=null
  stats();sidebar();queue();await showDetail()
 }finally{loading=false}
}
function flow(scope,forced=false){
 if(scope==='rough')return {...options(),scope,file:$('external').value,force:forced}
 if(scope==='import')return {scope,importId:$('external').value,force:forced}
 if(!board)throw Error('Chọn storyboard.')
 const x={...options(),scope,force:forced}
 if(scope==='batch'){if(!$('batch').value)throw Error('Chọn batch sản xuất.');x.batch=$('batch').value}
 if(scope==='take'&&currentShot()){x.shots=[current];if(takeFor(current))x.take=takeFor(current).id}
 else if(scope==='take')throw Error('Chọn video hoặc đổi phạm vi kiểm tra.')
 if(scope==='scene'){if(!currentShot())throw Error('Chọn shot thuộc cảnh.');x.scene=currentShot().scene}
 if(scope==='shots')x.shots=[...selected]
 return x
}
async function enqueue(x){
 const payload={...x,priority:+$('priority').value,settings:{mode:$('mode').value}}
 const key=JSON.stringify(payload)
 if(token?.key!==key)token={key,value:crypto.randomUUID()}
 const result=await api('enqueue',{...payload,token:token.value})
 token=null;run=result.id
 if(['rough','import'].includes(x.scope))current=null
 params.set('run',run);history.replaceState(null,'','?'+params)
 overview=await api('overview');boardSelect();await refresh()
}
function presetModal(){
 const name=field('text',overview.preset.name),list=select([...Object.keys(overview.presets).map(k=>[k,k]),...overview.savedPresets.map(x=>['saved:'+x.name,'Đã lưu · '+x.name])],overview.preset.name)
 const area=make('textarea','');area.rows=16;area.cols=64;area.value=JSON.stringify(overview.preset.settings,null,2)
 list.onchange=()=>{const k=list.value;name.value=k.replace(/^saved:/,'');area.value=JSON.stringify(overview.savedPresets.find(p=>'saved:'+p.name===k)?.settings||overview.presets[k],null,2)}
 modal('Preset kiểm tra',p('Điều chỉnh ngưỡng, nhóm kiểm tra, độ nặng và trọng số. Áp dụng cho lần phân tích tiếp theo.'),list,label('Tên preset',name),area,
  button('Lưu preset',async()=>{overview.preset=await api('preset',{name:name.value,value:JSON.parse(area.value)});$('mode').value=overview.preset.settings.mode;$('popup').close()},'gold'))
}
function compareModal(){
 const t=takeFor(current),target=view?.target,file=target?.file||t?.doc.trimmed
 if(!file)throw Error('Chọn video trước khi so sánh.')
 const video=(id,name,path)=>path?{id,name,path,video:true,fps:manifest?.output.fps}:null
 const image=(id,name,path)=>path?{id,name,path,video:false}:null
 const a=[video('now','Video hiện tại',file),image('first','Khung đầu thực tế',target?.first||t?.doc.first),image('last','Khung cuối thực tế',target?.last||t?.doc.last)].filter(Boolean)
 const idx=manifest?.shots.findIndex(s=>s.id===current)??-1,neighbors=idx>=0?[manifest.shots[idx-1],manifest.shots[idx+1]].filter(Boolean):[]
 const list=[video('original','Video gốc',target?.original||t?.doc.original),...neighbors.flatMap((n,i)=>{
  const r=takes.find(x=>x.shot===n.id&&x.selected)
  return [video('neighbor'+i,n.title,r?.doc.trimmed),image('neighbor-still'+i,n.title+' · khung nối',i===0?r?.doc.last:r?.doc.first)]
 }),...takes.filter(x=>x.shot===current&&!x.archived).map(x=>video(x.id,'Take '+x.id.slice(0,8),x.doc.trimmed)),
 ...((target?.refs||[]).map((id,i)=>image(id,'Ảnh thư viện '+(i+1),'reference/'+project+'/'+id))),...a].filter(Boolean)
 modal('So sánh khung hình',comparison($('popup'),[...a,...list],list))
}
async function repairModal(){
 const t=takeFor(current);if(!t)throw Error('Chọn take Phase 06.')
 const controls=Object.fromEntries(Object.entries({height:t.doc.processed.height,speed:1,trimIn:0,brightness:0,contrast:1,saturation:1}).map(([k,v])=>[k,field('number',v)]))
 for(const x of Object.values(controls))x.step='any'
 const fit=select([['pad','Đệm khung'],['crop','Cắt khung']],'pad'),hold=field('checkbox',false),original=field('checkbox',false)
 const names={height:'Chiều cao',speed:'Tốc độ',trimIn:'Cắt đầu (frame)',brightness:'Độ sáng',contrast:'Tương phản',saturation:'Bão hòa'}
 modal('Tạo take sửa kỹ thuật',p('Video nguồn được giữ. Xem song song và chọn take mới sau khi FFmpeg xử lý.'),
  div('pairs',...Object.entries(controls).map(([k,v])=>label(names[k],v)),label('Căn khung',fit)),
  row(label('Giữ khung cuối nguồn ngắn',hold),label('Dùng video gốc',original)),button('Tạo bản để so sánh',async()=>{
   const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,+v.value]))
   const r=await api('repair',{take:t.id,token:crypto.randomUUID(),useOriginal:original.checked,settings:{...values,fit:fit.value,hold:hold.checked}})
   modal('Bản sửa đang xử lý',pathLink('Mở hàng đợi Sản xuất video','video-production.html?id='+project+'&board='+board+'&version='+version+'&shot='+current+'&batch='+r.id))
  },'gold'))
}
function htmlReport(data){
 const body=make('article','',make('h1','','Báo cáo kiểm tra chất lượng'),p(data.title+' · '+buildTime(data.run.created)),
  p('Storyboard '+(data.run.version||'—')+' · '+data.run.preset.name+' / '+data.run.preset.settings.mode+' · '+data.items.length+' mục'),
  p('Mức độ '+text(data.summary.severity)+' · '+data.summary.accepted+' ngoại lệ · '+data.summary.elapsedMs+' ms'))
 for(const v of data.items){
  const a=make('article','',make('h2','',v.target.label),p(formatStat(v.status)+' · '+v.metrics.coverage.checked+' tiêu chí · điểm cục bộ '+(v.metrics.overall??'—')))
  const m=v.report?.meta
  if(m)a.append(p(m.width+' × '+m.height+' · '+m.frames+' frame · '+m.fps+' FPS · '+m.seconds+' s · '+m.method),small('SHA-256 '+m.sha))
  if(v.report?.metrics)a.append(p('Sáng trung bình '+v.report.metrics.meanLuminance+' · Nét trung bình '+v.report.metrics.meanSharpness))
  if(v.notes)a.append(p(v.notes))
  for(const x of v.issues){
   const f=x.issue
   a.append(p(f.severity+' · '+f.type+' · '+x.status+(f.from?' · '+f.from.time+' s':'')),
    small(f.action+' Kỳ vọng '+text(f.expected)+' · Quan sát '+text(f.actual)+(x.notes?' · '+x.notes:'')))
   const ev=JSON.parse(x.evidence)
   if(ev?.file){const img=make('img','');img.src='./'+ev.file;img.alt='Bằng chứng '+f.type;a.append(img)}
  }
  body.append(a)
 }
 return body
}
async function exports(){
 if(!run&&!board)throw Error('Chọn đợt kiểm tra.')
 const manifest=button('Quality Approval Manifest',async()=>download('Quality-Approval-Manifest.json',JSON.stringify(await api('manifest',options()),null,2)))
 manifest.disabled=!board
 if(!run){modal('Xuất báo cáo',manifest);return}
 const data=await api('report',{run}),body=htmlReport(data)
 const csv=()=>[ ['Hạng mục','Loại','Nguồn','Mức độ','Trạng thái','Giây','Ghi chú'],
  ...data.items.flatMap(v=>v.issues.map(x=>[v.target.label,x.issue.type,x.issue.source,x.issue.severity,x.status,x.issue.from?.time??'',x.notes]))
 ].map(line=>line.map(a=>'"'+String(a).replace(/^[+\-=@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n')
 modal('Xuất báo cáo',row(
  button('In hoặc lưu PDF',async()=>{const article=$('printReport');article.replaceChildren(body.cloneNode(true));article.hidden=false;$('popup').close()
   await Promise.allSettled([...article.querySelectorAll('img')].map(x=>x.decode()));window.print()}),
  button('Report JSON',()=>download('Quality-Report.json',JSON.stringify(data,null,2))),
  button('Issue CSV',()=>download('Quality-Issues.csv','\ufeff'+csv())),
  button('Summary HTML',()=>download('Quality-Summary.html',new Blob(['<!doctype html><meta charset="utf-8"><title>Báo cáo chất lượng</title><style>body{font:15px system-ui;max-width:800px;margin:2em auto}article{margin-bottom:1em}img{max-width:220px}</style>',body.outerHTML],{type:'text/html;charset=utf-8'}))),
  button('Frame Evidence ZIP',async()=>{const r=await api('zip',{run});modal('Bằng chứng đã giữ',p(r.evidence+' ảnh'),pathLink('Tải ZIP',r.file,'Quality-Evidence.zip'))}),manifest))
}
async function boot(){
 const official=(await workspaceProfile()).portfolioMode==='official'
 const projects=(await api('list',{},'list')).filter(p=>p.status==='ACTIVE')
 if(!projects.some(x=>x.id===project))project=projects[0]?.id
 $('project').replaceChildren(...projects.map(x=>new Option(x.title,x.id)));$('project').value=project||''
 $('project').onchange=()=>location.assign('?id='+$('project').value)
 if(!project)return
 overview=await api('overview')
 const chosen=overview.boards.find(x=>x.board===params.get('board')&&x.version===+params.get('version'))||overview.boards[0]
 board=chosen?.board;version=chosen?.version
 const recent=overview.runs.find(x=>x.id===params.get('run'))||overview.runs.find(x=>x.board===board&&x.version===version)
 run=recent?.id
 $('production').href='./video-production.html?id='+project+(board?'&board='+board+'&version='+version:'')
 $('timeline').href='./timeline.html?id='+project+(board?'&board='+board+'&version='+version:'')
 if(board){
  manifest=(await api('plan',options(),'production')).manifest
  takes=(await api('state',options(),'production')).takes
  current=manifest.shots.find(s=>s.id===params.get('shot'))?.id||manifest.shots[0]?.id
 }
 if(recent&&['rough','import'].includes(recent.scope)&&!params.has('shot'))current=null
 boardSelect();$('board').onchange=()=>{const [b,v]=$('board').value.split('/');location.assign('?id='+project+'&board='+b+'&version='+v)}
 if(params.has('rough')||recent?.scope==='rough')$('scope').value='rough'
 else if(recent?.scope==='import')$('scope').value='import'
 else if(!board)$('scope').value='import'
 $('scope').onchange=externalList;externalList()
 $('runs').onchange=act(async()=>{run=$('runs').value||undefined;const found=overview.runs.find(x=>x.id===run)
  if(found?.board&&(found.board!==board||found.version!==version)){location.assign('?id='+project+'&board='+found.board+'&version='+found.version+'&run='+run);return}
  if(['rough','import'].includes(found?.scope))current=null
  token=null;reloadStamp='';await refresh()
 })
 $('mode').value=overview.preset.settings.mode
 $('start').onclick=act(async()=>{const e=$('start');e.disabled=true;try{await enqueue(flow($('scope').value))}finally{e.disabled=false}})
 for(const action of ['pause','resume','cancel'])$(action).onclick=act(async()=>{await api('queue',{run,action});await refresh()})
 $('presets').onclick=act(presetModal);$('export').onclick=act(exports)
 $('search').oninput=sidebar
 for(const id of ['source','type','severity'])$(id).onchange=()=>{sidebar();inspector()}
 $('player').ontimeupdate=clock
 $('fullscreen').onclick=act(()=>$('player').requestFullscreen())
 for(const [key,delta] of [['stepBack',-1],['stepForward',1]])$(key).onclick=()=>seek($('player').currentTime+delta/(view?.report?.meta?.fps||manifest?.output.fps||24))
 for(const [key,delta] of [['prev',-1],['next',1]])$(key).onclick=act(()=>{
  const n=manifest?.shots.findIndex(x=>x.id===current)
  const target=manifest?.shots[n+delta]
  if(target)return openTarget(target.id)
 })
 $('compare').onclick=act(compareModal)
 $('frames').onclick=act(()=>{
  const meta=view?.report?.meta
  if(!meta)throw Error('Chưa có metadata giải mã.')
  const n=field('number',Math.floor($('player').currentTime*meta.fps));n.min=0;n.max=meta.frames-1
  const ex=async index=>{evidenceResult(await api('evidence',{item:view.id,index}));$('popup').close()}
  modal('Trích xuất khung hình',label('Số frame',n),row(button('Đầu',()=>ex(0)),button('Giữa',()=>ex(Math.floor(meta.frames/2))),button('Cuối',()=>ex(meta.frames-1)),button('Trích xuất frame',()=>ex(+n.value))))
 })
 $('repair').onclick=act(repairModal)
 $('reanalyze').onclick=act(async()=>{
  if(view?.target.kind==='ROUGH'){await enqueue({...options(),scope:'rough',file:view.target.file,force:true});return}
  if(view?.target.kind==='IMPORT'){await enqueue({scope:'import',importId:view.target.importId,force:true});return}
  await enqueue(flow('take',true))
 })
 $('vision').onclick=official?act(()=>api('vision',{mode:'cloud'})):()=>modal('Vision AI',p('Mô phỏng chỉ hiển thị kịch bản định trước và không tính điểm chất lượng.'),
  row(button('Kiểm tra quyền Vision Cloud',()=>api('vision',{mode:'cloud'})),
   button('Xem Mock Vision',async()=>modal('Kết quả MOCK',pre(await api('vision',{mode:'mock',scenario:'continuity'}))))))
 if(matchMedia('(max-width:660px)').matches)$('inspector').open=false
 stream=new EventSource('./production-events/'+project)
 stream.onopen=()=>{online=true;refresh().catch(cannot)}
 stream.onerror=()=>{online=false;stats()}
 stream.addEventListener('update',()=>refresh().catch(cannot))
 setInterval(()=>refresh().catch(cannot),4000)
 await refresh()
}
boot().catch(cannot)
