import {allow,notify,workspaceProfile} from '../../common/ai-ui.js'
import {tc,download} from '../../common/board-media.js'

const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const modeNames={LOCAL_RENDER:'Local FFmpeg',MOCK_GENERATION:'Mock • thử nghiệm',MANUAL_IMPORT:'Nhập video',
 TEXT_TO_VIDEO:'Cloud • văn bản',IMAGE_TO_VIDEO:'Cloud • ảnh',FIRST_LAST_FRAME:'Cloud • khung đầu/cuối',
 REFERENCE_TO_VIDEO:'Cloud • ảnh tham chiếu',VIDEO_TO_VIDEO:'Cloud • video',VIDEO_EXTENSION:'Cloud • nối dài'}
const names={PENDING:'Chờ',WAITING_DEPENDENCY:'Chờ shot nguồn',VALIDATING:'Kiểm tra',RUNNING:'Render',DOWNLOADING:'Nhận tệp',
 VERIFYING:'Giải mã',PROCESSING:'Chuẩn hóa',COMPLETED:'Hoàn thành',FAILED:'Lỗi',CANCEL_REQUESTED:'Đang hủy',CANCELLED:'Đã hủy',UNKNOWN:'Cần đối soát'}
let project=query.get('id'),overview,manifest,plan,state,current,batch,board,version,selectedTake,source,official=false
let refreshInProgress=false,refreshAgain=false,connected=false,queuePage=0,pendingToken=null
const chosen=new Set()
const node=(name,cls,...children)=>{
 const e=document.createElement(name);e.className=cls;e.append(...children.filter(x=>x!=null));return e
}
const div=(cls,...children)=>node('div',cls,...children)
const small=(text)=>node('small','',text)
const badge=t=>node('span','tag',t)
const row=(...children)=>div('row',...children)
const p=t=>node('p','',t)
const shot=()=>manifest?.shots.find(s=>s.id===current)
const label=(t,e)=>node('label','',t,e)
const err=e=>{if(e.access)return;const box=$('toast');box.textContent=e.message||e;box.hidden=false;clearTimeout(box.delay);box.delay=setTimeout(()=>box.hidden=true,6500);if($('popup').open)$('popupError').textContent=e.message||e}
const handle=fn=>async e=>{try{await fn(e)}catch(error){err(error)}}
function button(title,fn,cls=''){
 const b=node('button',cls,title);b.onclick=handle(fn);return b
}
const select=(items,value,fn)=>{
 const n=node('select','')
 for(const [v,t] of items)n.add(new Option(t,v))
 if(value!==undefined)n.value=value
 if(fn)n.onchange=handle(()=>fn(n.value))
 return n
}
const input=(type,value)=>{
 const n=node('input','');n.type=type
 if(type==='checkbox')n.checked=!!value
 else n.value=value??''
 return n
}
const link=(title,path,save,cls='')=>{
 if(!path)return null
 const a=node('a',cls,title);a.href='./'+path;if(save)a.download=typeof save==='string'?save:''
 return a
}
function modal(title,...content){
 $('popup').replaceChildren(div('space',node('h2','',title),button('Đóng',()=>$('popup').close())),div('err'),...content)
 $('popup').children[1].id='popupError'
 if(!$('popup').open)$('popup').showModal()
}
async function api(op,opts={},route='production'){
 const res=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id:project,...opts})})
 const data=await res.json()
 if(!res.ok){
  if(data.access)notify(data.access,'Tạo video')
  throw Object.assign(Error(data.error||'Không thể xử lý.'),{status:res.status,access:data.access})
 }
 return data
}
const scopeParams=()=>{
 const o={board,version}
 const scope=$('scope').value
 if(scope==='one')o.shots=current?[current]:[]
 if(scope==='marked')o.shots=[...chosen]
 if(scope==='scene')o.scene=shot()?.scene
 if(scope==='failed'||scope==='missing')o.scope=scope
 return o
}
const opts=()=>({board,version})
const refreshOverview=async()=>{overview=await api('overview',opts());return overview}
function batchOptions(){
 const relevant=(state?.batches||overview.batches).filter(b=>b.board===board&&b.version===version)
 if(!relevant.some(b=>b.id===batch))batch=relevant[0]?.id
 $('batches').replaceChildren(new Option('Chưa có batch',''),...relevant.map(b=>new Option(new Date(b.created).toLocaleTimeString('vi')+' · '+b.completed+'/'+b.total+' · '+(b.completed===b.total?'Hoàn thành':b.state),b.id)))
 $('batches').value=batch||''
}
function stats(){
 const j=state.jobs,waiting=j.filter(x=>['PENDING','WAITING_DEPENDENCY'].includes(x.status)).length
 const complete=j.filter(x=>x.status==='COMPLETED').length,failed=j.filter(x=>['FAILED','UNKNOWN'].includes(x.status)).length
 const active=j.length-waiting-complete-failed-j.filter(x=>x.status==='CANCELLED').length
 const t=state.batch?Math.max(0,Math.round(((active||waiting?Date.now():Math.max(...j.map(x=>Date.parse(x.updated)),Date.parse(state.batch.created)))-Date.parse(state.batch.created))/1000)):0
 $('status').textContent=manifest.scenes.length+' cảnh · '+manifest.shots.length+' shot · '+manifest.summary.seconds+' s | '+complete+' xong · '+waiting+' chờ · '+active+' xử lý · '+failed+' lỗi/đối soát'+(state.batch?' · '+t+' s':'')+' | Phí API '+state.costs.total+' USD · '+(connected?'Trực tiếp':'Polling')
 $('pause').disabled=state.batch?.state!=='RUNNING'||waiting+active===0;$('resume').disabled=state.batch?.state!=='PAUSED'
 $('stop').disabled=!['RUNNING','PAUSED'].includes(state.batch?.state)||waiting+active===0
}
async function refresh(){
 if(!manifest)return
 if(refreshInProgress){refreshAgain=true;return}
 refreshInProgress=true
 try{
  do{
   refreshAgain=false
   const before=batch
   state=await api('state',{...opts(),batch})
   batchOptions()
   if(before!==batch){refreshAgain=true;continue}
   stats();shotList();queue();takes(false)
  }while(refreshAgain)
 }finally{refreshInProgress=false}
}
function shotList(){
 const box=$('shotList'),scroll=box.scrollTop,expanded=new Map([...box.querySelectorAll('details')].map(x=>[x.dataset.scene,x.open]))
 const jobMap=new Map(state.jobs.map(j=>[j.shot,j])),activeTake=new Map(state.takes.filter(t=>t.selected).map(t=>[t.shot,t]))
 const q=$('search').value.trim().toLowerCase(),filter=$('filter').value
 const content=[]
 for(const scene of manifest.scenes){
  const shots=manifest.shots.filter(s=>s.scene===scene.sceneId&&(!q||(s.title+' '+s.id).toLowerCase().includes(q))&&(!filter||jobMap.get(s.id)?.status===filter))
  if(!shots.length)continue
  const details=node('details','',node('summary','',scene.sceneNumber+'. '+scene.title))
  details.dataset.scene=scene.sceneId;details.open=expanded.get(scene.sceneId)??true
  for(const s of shots){
   const j=jobMap.get(s.id),t=activeTake.get(s.id)
   const check=input('checkbox',chosen.has(s.id));check.setAttribute('aria-label','Chọn shot '+s.number)
   check.onchange=()=>check.checked?chosen.add(s.id):chosen.delete(s.id)
   const title=button('',()=>openShot(s.id),s.id===current?'active':'')
   title.textContent=''
   const thumb=t?node('img',''):null
   if(thumb){thumb.src='./'+t.doc.thumbnail;thumb.alt='';thumb.loading='lazy'}
   title.append(...[thumb,div('shot-text',s.number+' · '+s.title,small(t?.outdated?'OUTDATED':names[j?.status]||(t?'Có take':'Chưa có video')))].filter(Boolean))
   details.append(div('shot-entry',check,title))
  }
  content.push(details)
 }
 box.replaceChildren(...content);box.scrollTop=scroll
}
function playbackPath(path){
 const v=$('player')
 if(v.getAttribute('src')!==(path?'./'+path:null)){
  if(path)v.src='./'+path
  else{v.removeAttribute('src');v.load()}
 }
 $('empty').hidden=!!path
}
function takeActions(t){
 const d=t.doc
 const review=async(action,x={})=>{await api('review',{take:t.id,action,...x});await refresh();takes(true)}
 return row(button(t.selected?'Take đang dùng':'Chọn take chính',()=>review('select'),t.selected?'active':''),
  button(t.approved?'Bỏ duyệt':'Duyệt take',()=>review('approve',{value:!t.approved})),
  button(t.favorite?'Bỏ yêu thích':'Yêu thích',()=>review('favorite',{value:!t.favorite})),
  button(t.archived?'Khôi phục':'Lưu trữ',()=>review(t.archived?'restore':'archive')),
  button('Ghi chú',()=>{
   const note=node('textarea','');note.value=t.notes
   modal('Ghi chú take',note,button('Lưu ghi chú',async()=>{await review('notes',{notes:note.value});$('popup').close()}))
  }),button('Bản gốc',()=>playbackPath(d.original)),button('Bản trim',()=>playbackPath(d.trimmed)),
  button('Proxy',async()=>playbackPath((await api('proxy',{take:t.id})).file)),
  link('Tải bản gốc',d.original,true),link('Tải bản trim',d.trimmed,true))
}
function takes(force){
 const options=state.takes.filter(t=>t.shot===current)
 const target=options.find(t=>t.id===selectedTake)||options.find(t=>t.selected)||options[0]
 const changed=selectedTake!==target?.id;selectedTake=target?.id
 const box=$('takes'),signature=options.map(t=>[t.id,t.selected,t.approved,t.favorite,t.archived,t.outdated].join(':')).join('|')
 if(!force&&!changed&&box.dataset.signature===signature)return
 box.dataset.signature=signature
 box.replaceChildren(options.length?label('Phiên bản video',select(options.map((t,i)=>[t.id,'Take '+(options.length-i)+(t.selected?' · Chính':'')+(t.approved?' · Đã duyệt':'')+(t.favorite?' · ★':'')+(t.archived?' · Lưu trữ':'')+(t.outdated?' · OUTDATED':'')+' · '+modeNames[t.doc.provider]]),selectedTake,v=>{selectedTake=v;takes(true)})):p('Shot này chưa có take.'))
 $('compare').disabled=options.length<2
 $('mediaActions').replaceChildren(...(target?[takeActions(target)]:[]))
 const d=target?.doc
 $('player').poster=d?.first?'./'+d.first:''
 playbackPath(d?.trimmed)
 $('meta').replaceChildren(...(d?[node('h2','','Thông số take'),p(d.processed.width+' × '+d.processed.height+' · '+d.processed.fps+' FPS · '+d.processed.frames+' frame · '+d.processed.codec+' · '+d.processed.pixel),
  p('Nguồn '+d.input.seconds+' s · '+d.input.bytes+' byte · '+d.input.codec+' · '+(d.input.audio||'Không âm thanh')),small('SHA-256 '+d.input.sha),...d.warnings.map(p)]:[]))
 $('frames').replaceChildren()
 for(const [key,title] of [['first','Khung đầu'],['last','Khung cuối']]){
  const ref=d?.[key]||(shot()?.[key]&&shot()[key]!=='layout'?'reference/'+project+'/'+shot()[key]:null)
  if(!ref)continue
  const img=node('img','');img.src='./'+ref;img.alt=title
  $('frames').append(div('panel',img,link(title,ref,true)))
 }
}
function prompt(){
 const s=shot();$('promptActions').replaceChildren()
 if(!s)return
 const preview=node('textarea','');preview.readOnly=true
 const opts=[['video','Video'],['motion','Chuyển động'],['image','Hình ảnh'],['combined','Tổng hợp']]
 const kinds=select(opts,'video',key=>preview.value=s.prompts[key]?.text||'')
 preview.value=s.prompts.video.text
 const links=[...new Set([s.first,s.last,...s.refs,...s.assets.map(a=>a.image)])].filter(x=>x&&x!=='layout')
 $('promptActions').append(node('h2','','Prompt và tham chiếu'),kinds,preview,button('Sao chép prompt',()=>navigator.clipboard.writeText(preview.value)),
  p('Kế hoạch '+s.frames+' frame dùng / '+s.timing.generation+' frame tạo · '+manifest.output.fps+' FPS · '+manifest.output.ratio),
  small([s.camera?.size,s.camera?.angle,s.camera?.movement].filter(Boolean).join(' · ')),
  ...links.map((r,i)=>link('Tải ảnh tham chiếu '+(i+1),'reference/'+project+'/'+r,true)))
}
function openShot(id){
 current=id;selectedTake=null
 $('qualityLink').href='./quality.html?id='+project+'&board='+board+'&version='+version+'&shot='+id
 $('timelineLink').href='./timeline.html?id='+project+'&board='+board+'&version='+version
 $('shotTitle').textContent=shot().number+' · '+shot().title
 query.set('shot',id);history.replaceState(null,'','?'+query)
 shotList();takes(true);prompt();settings()
}
function settings(values){
 const s=shot(),prefs=overview.preferences
 const inherited={mode:'LOCAL_RENDER',height:360,fit:'pad',effect:'static',transition:'cut',speed:1,hold:false,scenario:'success',delay:0,...prefs.project,...(s?prefs.scenes[s.scene]:{}),...(s?prefs.shots[s.id]:{})}
 const scope=$('configScope').value
 const base={mode:'LOCAL_RENDER',height:360,fit:'pad',effect:'static',transition:'cut',speed:1,hold:false,scenario:'success',delay:0}
 const cur=values||(scope==='project'?{...base,...prefs.project}:scope==='scene'?{...base,...prefs.project,...prefs.scenes[s?.scene]}:inherited)
 const form=$('settings')
 const mode=select(Object.entries(modeNames).filter(([id])=>!official||id!=='MOCK_GENERATION'),cur.mode,v=>settings({...settingsValue(false),mode:v}))
 mode.id='method'
 const num=(key,value,min,max,step=1)=>{
  const n=input('number',value);n.dataset.key=key;n.min=min;n.max=max;n.step=step;return n
 }
 const dropdown=(k,items,v)=>{const n=select(items,v);n.dataset.key=k;return n}
 const toggle=(k,name,value)=>{const n=input('checkbox',value);n.dataset.key=k;return node('label','inline',n,name)}
 const fields=[label('Chế độ',mode)]
 const caps=overview.capabilities.modes[cur.mode]
 if(!caps){fields.push(p('Cloud video chưa có adapter. Có thể kiểm tra quyền và mở trang cấu hình.'),p('Dự toán API chưa xác định.'))}
 else{
  fields.push(label('Chiều cao đầu ra (px)',num('height',cur.height,144,1080,2)),
   label('Căn khung',dropdown('fit',[['pad','Giữ nội dung và đệm'],['crop','Cắt kín khung']],cur.fit)))
  if(cur.mode==='MANUAL_IMPORT')fields.push(label('Video trong kho',dropdown('importId',[['','Chọn video'],...overview.imports.map(i=>[i.id,i.name+' · '+i.meta.seconds+' s'])],cur.importId||'')),
   label('Tốc độ',num('speed',cur.speed,.5,2,.05)),label('Trim đầu (frame)',num('trimIn',cur.trimIn,0,14400)),
   label('Trim cuối (frame, tùy chọn)',num('trimOut',cur.trimOut,0,14400)),toggle('hold','Giữ khung cuối nếu nguồn ngắn',cur.hold))
  else fields.push(label('Hiệu ứng ảnh',dropdown('effect',[['static','Ảnh tĩnh'],['pan','Pan'],['zoom','Zoom'],['ken-burns','Ken Burns']],cur.effect)),
   label('Nối nhiều ảnh',dropdown('transition',[['cut','Cắt'],['crossfade','Crossfade']],cur.transition)),toggle('fade','Fade đầu và cuối',cur.fade))
  if(cur.mode==='MOCK_GENERATION')fields.push(label('Kịch bản lỗi',dropdown('scenario',overview.capabilities.scenarios.map(x=>[x,x]),cur.scenario)),label('Chờ mô phỏng (ms)',num('delay',cur.delay,0,30000,100)))
  fields.push(toggle('withoutDependency','Bỏ phụ thuộc nếu đã kiểm tra thủ công',cur.withoutDependency),small(caps.model+' · 0 USD phí API. Seed và điều khiển AI chưa có trong adapter này.'))
 }
 form.replaceChildren(...fields)
}
function settingsValue(required=true){
 const result={mode:$('method').value}
 for(const el of $('settings').querySelectorAll('[data-key]')){
  if(required&&!el.checkValidity())throw Error('Kiểm tra giá trị '+el.closest('label').textContent)
  if(el.type==='checkbox')result[el.dataset.key]=el.checked
  else if(el.value!=='')result[el.dataset.key]=el.type==='number'?+el.value:el.value
 }
 return result
}
function saveConfig(){
 const scope=$('configScope').value,key=scope==='scene'?shot()?.scene:current
 const prefs=structuredClone(overview.preferences),value=settingsValue()
 if(scope==='project')prefs.project=value
 else if(key)prefs[scope==='scene'?'scenes':'shots'][key]=value
 else throw Error('Chọn shot hoặc cảnh.')
 return api('preferences',{value:prefs}).then(saved=>{overview.preferences=saved;$('status').textContent='Đã lưu cấu hình '+scope;return saved})
}
function queue(){
 const entries=state.jobs,idx=Math.max(0,Math.min(queuePage,Math.floor((entries.length-1)/16)))
 const controls=(j)=>{
  const action=async(a,args={})=>{await api('job',{job:j.id,action:a,...args});await refresh()}
  return row(button('Nhật ký',async()=>{const log=await api('log',{job:j.id});modal('Nhật ký tác vụ',node('pre','',JSON.stringify(log,null,2)))}),
   !['COMPLETED','FAILED','CANCELLED','UNKNOWN'].includes(j.status)?button('Hủy',()=>action('cancel')):null,
   j.status==='FAILED'?button('Thử lại',()=>action('retry')):null,
   j.status==='UNKNOWN'?button('Đã đối soát',()=>{if(confirm('Xác nhận đóng tác vụ này sau khi đối soát?'))return action('resolve',{confirmed:true})}):null)
 }
 const cards=entries.slice(idx*16,idx*16+16).map(j=>{
  const s=manifest.shots.find(x=>x.id===j.shot)
  const bar=j.progress==null?null:node('progress','');if(bar)bar.value=j.progress
  return div('queue-row',button(s?'Shot '+s.number:j.shot,()=>s&&openShot(s.id)),badge(names[j.status]||j.status),small(j.stage||''),small(modeNames[j.provider]||j.provider),bar,
   j.error?small(j.error):null,controls(j))
 })
 $('queue').replaceChildren(...(cards.length?cards:[p('Chưa có tác vụ trong batch này.')]),...(entries.length>16?[row(button('‹ Trước',()=>{queuePage=idx-1;queue()}),small((idx+1)+' / '+Math.ceil(entries.length/16)),button('Sau ›',()=>{queuePage=idx+1;queue()}))]:[]))
}
async function imports(){
 await refreshOverview()
 const files=input('file');files.multiple=true;files.accept='.mp4,.mov,.webm,.mkv,.avi'
 const drop=div('drop-zone',p('Thả một hoặc nhiều video, hoặc chọn tệp.'),files)
 const dock=div(''),result=div('')
 async function update(items){
  const mapping=await api('mapping',{...opts(),imports:items.map(x=>x.id)})
  const maps=mapping.map(m=>{
   const target=select([['','Chọn shot'],...manifest.shots.map(s=>[s.id,s.number+' · '+s.title])],m.shot||'')
   return {m,target}
  })
  dock.replaceChildren(node('h3','','Xác nhận ánh xạ'),
   ...maps.map(({m,target})=>div('mapping',node('span','',m.name+(m.ambiguous?' · Nhiều kết quả':'')),target)),
   button('Dùng ánh xạ và tạo batch',async()=>{
    const picks=maps.filter(x=>x.target.value)
    if(!picks.length||new Set(picks.map(x=>x.target.value)).size!==picks.length)throw Error('Chọn một video cho mỗi shot.')
    const shotSettings=Object.fromEntries(picks.map(({m,target})=>[target.value,{mode:'MANUAL_IMPORT',importId:m.id}]))
    await submit({...opts(),shots:Object.keys(shotSettings),shotSettings});$('popup').close()
   },'gold'))
 }
 async function send(list){
  const valid=[]
  result.replaceChildren()
  for(const [i,f] of [...list].entries()){
   result.append(p('Đang kiểm tra '+(i+1)+' · '+f.name))
   try{
    const res=await fetch('./production-upload/'+project,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(f.name)},body:f})
    const data=await res.json()
    if(!res.ok)throw Error(data.error)
    valid.push(data);result.append(small(data.name+' · '+data.meta.frames+' frame · '+data.meta.width+' × '+data.meta.height+' · '+data.meta.seconds+' s'))
   }catch(e){result.append(p(f.name+' · '+e.message))}
  }
  await refreshOverview()
  if(valid.length)await update(valid)
 }
 files.onchange=handle(()=>send(files.files))
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
 drop.ondragleave=()=>drop.classList.remove('drag')
 drop.ondrop=handle(e=>{e.preventDefault();drop.classList.remove('drag');return send(e.dataTransfer.files)})
 const known=select([['','Chọn video đã nhập'],...overview.imports.map(x=>[x.id,x.name])],'',id=>id&&update(overview.imports.filter(x=>x.id===id)))
 const assets=select([['','Video từ kho dự án'],...overview.media.map(x=>[x.id,x.path.split('/').at(-1)])],'',async id=>{if(id)await update([await api('adopt',{asset:id})])})
 modal('Nhập video vào shot',drop,known,assets,result,dock)
}
function comparison(){
 const versions=state.takes.filter(t=>t.shot===current)
 const videos=[],panels=[]
 for(let i=0;i<2;i++){
  const video=node('video','');video.controls=true;video.playsInline=true
  const choices=versions.map((x,index)=>[x.doc.trimmed,'Take '+(versions.length-index)])
  const picker=select(choices,choices[i][0],v=>video.src='./'+v)
  video.poster='./'+versions[i].doc.first
  video.src='./'+picker.value
  videos.push(video);panels.push(div('panel',picker,video))
 }
 const sync=button('Phát cùng lúc',async()=>{
  const t=Math.min(...videos.map(v=>v.currentTime))
  for(const v of videos)v.currentTime=t
  await Promise.all(videos.map(v=>v.play()))
 })
 modal('So sánh hai take',div('wide',...panels),row(sync,button('Tạm dừng cả hai',()=>videos.forEach(v=>v.pause()))))
 $('popup').addEventListener('close',()=>videos.forEach(v=>v.pause()),{once:true})
}
async function submit(payload){
 const key=JSON.stringify({...payload,priority:+$('priority').value,reuse:$('reuse').checked})
 if(pendingToken?.key!==key)pendingToken={key,token:crypto.randomUUID()}
 try{
  const r=await api('create',{...payload,token:pendingToken.token,priority:+$('priority').value,reuse:$('reuse').checked})
  pendingToken=null;batch=r.id;queuePage=0;await refresh();return r
 }catch(e){if(e.status&&e.status<500)pendingToken=null;throw e}
}
function planDialog(data){
 const ids=new Map(manifest.shots.map(s=>[s.id,s.number]))
 modal('Kế hoạch sản xuất',p(data.items.length+' shot · '+(data.estimated===null?'Chi phí chưa xác định':data.estimated+' USD phí API')),
  ...data.errors.map(e=>div('panel',p(e.message),e.shot?button('Xem shot '+ids.get(e.shot),()=>{openShot(e.shot);$('popup').close()}):null,
   link('Mở Storyboard','storyboard.html?id='+project+'&board='+board+(e.shot?'&shot='+e.shot:'')))),
  node('pre','',data.items.map(s=>'Shot '+s.number+' · '+(modeNames[s.setting?.mode]||'Cần sửa')+ ' · '+s.frames+' frame'+(s.setting?.ignoredHints.length?' · chỉ dẫn AI chưa dùng: '+s.setting.ignoredHints.join(', '):'')).join('\n')))
}
async function boot(){
 official=(await workspaceProfile()).portfolioMode==='official'
 const projects=(await api('list',{},'list')).filter(p=>p.status==='ACTIVE')
 project=projects.some(p=>p.id===project)?project:projects[0]?.id
 $('projects').replaceChildren(...projects.map(p=>new Option(p.title,p.id)));$('projects').value=project||''
 $('projects').onchange=()=>location.assign('?id='+$('projects').value)
 $('qualityLink').href='./quality.html?id='+encodeURIComponent(project||'')
 $('boardLink').href='./storyboard.html?id='+encodeURIComponent(project||'')
 if(!project){$('status').textContent='Tạo dự án và duyệt storyboard để bắt đầu.';return}
 overview=await refreshOverview()
 const requested=overview.boards.find(b=>b.board===query.get('board')&&b.version===+query.get('version'))
 const initial=requested||overview.boards[0]
 if(!initial){$('status').textContent='Chưa có storyboard đã duyệt.';return}
 board=initial.board;version=initial.version
 query.set('id',project);query.set('board',board);query.set('version',version);history.replaceState(null,'','?'+query)
 $('boards').replaceChildren(...overview.boards.map(b=>new Option(b.title+' · v'+b.version,b.board+'/'+b.version)))
 $('boards').value=board+'/'+version
 $('boards').onchange=()=>{const [key,v]=$('boards').value.split('/');location.assign('?id='+project+'&board='+key+'&version='+v)}
 $('batches').onchange=handle(()=>{batch=$('batches').value;queuePage=0;return refresh()})
 plan=await api('plan',opts());manifest=plan.manifest
 batch=query.get('batch')||batch
 batchOptions();await refresh()
 const first=manifest.shots.find(s=>s.id===query.get('shot'))||manifest.shots[0]
 if(first)openShot(first.id)
 $('filter').append(...Object.entries(names).map(([v,t])=>new Option(t,v)))
 $('search').oninput=shotList;$('filter').onchange=shotList
 $('configScope').onchange=()=>settings()
 $('saveSettings').onclick=handle(saveConfig)
 $('limits').onclick=()=>{const prefs=structuredClone(overview.preferences),boxes={}
  for(const [k,t] of Object.entries({local:'Song song Local',mock:'Song song Mock',total:'Giới hạn đồng thời',attempts:'Lượt tối đa',shotBudget:'Ngân sách shot',batchBudget:'Ngân sách batch',projectBudget:'Ngân sách dự án'})){
   if(official&&k==='mock')continue
   const n=input('number',prefs.limits[k]);n.min=0;n.step=k.endsWith('Budget')?'0.01':'1';boxes[k]=label(t,n)
  }
  modal('Giới hạn tài nguyên và chi phí',div('pairs',...Object.values(boxes)),button('Lưu giới hạn',async()=>{
   for(const [k,v] of Object.entries(boxes))prefs.limits[k]=v.lastElementChild.value===''?null:+v.lastElementChild.value
   overview.preferences=await api('preferences',{value:prefs});$('popup').close()
  }))
 }
 $('plan').onclick=handle(async()=>{await saveConfig();planDialog(await api('plan',scopeParams()))})
 $('start').onclick=handle(async()=>{
  if(official&&overview.capabilities.cloudModes.includes($('method').value)&&!await allow('video','generate','Tạo video'))return
  $('start').disabled=true
  try{await saveConfig();await submit(scopeParams())}finally{$('start').disabled=false}
 })
 for(const action of ['pause','resume','stop'])$(action).onclick=handle(async()=>{await api('batch',{batch,action});await refresh()})
 $('player').ontimeupdate=()=>{$('timecode').textContent=tc(Math.round($('player').currentTime*manifest.output.fps),manifest.output.fps)}
 for(const [id,delta] of [['backFrame',-1],['forwardFrame',1]])$(id).onclick=()=>{
  const v=$('player');v.pause();if(v.src)v.currentTime=Math.max(0,v.currentTime+delta/manifest.output.fps)
 }
 $('full').onclick=handle(()=>$('player').requestFullscreen())
 $('compare').onclick=comparison;$('import').onclick=handle(imports)
 $('package').onclick=handle(async()=>{const result=await api('package',{...opts(),shots:chosen.size?[...chosen]:[current]});modal('Shot Package',link('Tải ZIP',result.file,'Shot-Package.zip'))})
 $('report').onclick=handle(async()=>{
  const report=await api('assembly',opts())
  download('Video-Assembly-Manifest.json',JSON.stringify(report,null,2))
 })
 $('rough').onclick=()=>{
  const allow=input('checkbox',false),quality=input('checkbox',false)
  modal('Xuất Rough Cut',p('Ghép theo thứ tự storyboard. Shot thiếu sẽ chặn xuất trừ khi dùng khung ghi rõ PLACEHOLDER.'),
   node('label','inline',allow,'Cho phép placeholder'),node('label','inline',quality,'Xác nhận xuất nháp nếu kiểm tra chất lượng chưa đạt'),button('Ghép MP4',async e=>{
    e.target.disabled=true;const btn=e.target
    try{
     const result=await api('rough',{...opts(),placeholder:allow.checked,confirmQuality:quality.checked,...(chosen.size?{shots:[...chosen]}:{})})
     modal('Rough Cut',p(result.meta.frames+' frame · '+result.meta.seconds+' s · '+result.meta.width+' × '+result.meta.height),
      link('Tải Rough Cut',result.file,'Rough-Cut.mp4'),link('Kiểm tra Rough Cut','quality.html?id='+project+'&board='+board+'&version='+version+'&rough='+encodeURIComponent(result.file)))
    }finally{btn.disabled=false}
   },'gold'))
 }
 if(matchMedia('(max-width:640px)').matches)document.querySelector('.inspector').open=false
 for(const id of ['plan','start','import','package','rough','report'])$(id).disabled=false
 source=new EventSource('./production-events/'+project)
 source.onopen=()=>{connected=true;refresh().catch(err)}
 source.onerror=()=>{connected=false}
 source.addEventListener('update',()=>refresh().catch(err))
 setInterval(()=>refresh().catch(err),4000)
 window.addEventListener('pagehide',()=>source?.close())
}
for(const id of ['plan','start','pause','resume','stop','import','package','rough','report','compare','saveSettings','limits'])$(id).disabled=true
boot().then(()=>{if(manifest)for(const id of ['saveSettings','limits'])$(id).disabled=false}).catch(err)
