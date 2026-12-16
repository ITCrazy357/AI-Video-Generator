import {allow,notify,workspaceProfile} from '../../common/ai-ui.js'
const $=id=>document.getElementById(id),el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
const note=t=>$('notice').textContent=t
const empty=()=>({title:'Dự án mới',idea:'',style:'',ratio:'9:16',count:3,secs:4,audio:false,guide:'',shots:[]})
const demo={...empty(),sample:true,title:'Thung lũng thức giấc',idea:'Theo chân một khinh khí cầu đỏ và vàng bay qua thung lũng lúc mặt trời mọc.',ratio:'16:9',style:'Hoạt hình 2D, tranh du lịch cổ điển',guide:'Layered plum hills, apricot dawn, red-and-gold striped balloon, swallows, stylized animated landscape.',shots:[
{beat:'Khinh khí cầu nhô lên khỏi thung lũng phủ sương.',prompt:'Wide shot. A striped balloon rises above rows of purple pine forests as the golden sun emerges. Slow lateral tracking.',line:'Bình minh chạm vào rừng thông.'},
{beat:'Máy quay tiến gần, đàn chim lướt qua.',prompt:'Close tracking shot of the red-and-gold balloon floating across the warm sky, birds crossing in front of a huge amber sun.',line:'Gió đưa ta rời mặt đất.'},
{beat:'Khinh khí cầu bay qua mặt trời rồi thu nhỏ dần.',prompt:'Pull back to a wide view. The balloon drifts across the sun and away, above the misty violet hills.',line:'Thung lũng đã thức giấc.'}
].map((s,i)=>({...s,file:'demo/'+(i+1)+'.mp4'}))}

let projects=[],p,busy=false,stop=false,mock=true,dirty=false,timer,saving,failed=false,portfolioMode
const ref=()=>({id:p.id,rev:p.rev})
function session(k,v){try{const key=portfolioMode?'kh-'+portfolioMode+'-'+k:k;if(v===undefined)return sessionStorage.getItem(key);sessionStorage.setItem(key,v)}catch{}}
async function api(path,b={}){
 const headers={'Content-Type':'application/json'}

 const res=await fetch('./'+path,{method:'POST',headers,body:JSON.stringify(b)})
 const j=await res.json()
 if(!res.ok){if(j.access)notify(j.access,'Tạo video');throw Error(j.error)}
 return j
}
function portable(doc){
 const {title,idea,style,guide,secs,ratio,count,audio,sample,final,shots}=doc
 return {title,idea,style,guide,secs,ratio,count,audio,sample,final,shots:shots.map(({beat,line,prompt,file,job})=>{
  const j=doc.jobs?.find(j=>j.id===job)
  return {beat,line,prompt,file,job:j?.provider==='openrouter'?j.external:undefined}
 })}
}
function state(message){$('saveState').textContent=message}
function save(){
 dirty=true
 state('Có thay đổi chưa được lưu')
 if(!/sk-or-[\w-]+/i.test(JSON.stringify(p)))session('draft:'+p.id,JSON.stringify(p))
 clearTimeout(timer)
 if(!failed)timer=setTimeout(()=>flush().catch(()=>{}),450)
}
function problem(e){
 failed=true;dirty=true
 state('Lưu thất bại')
 $('retryBar').hidden=false
 $('warning').textContent=e.message
}
async function flush(){
 clearTimeout(timer)
 if(saving)return saving
 if(failed)throw Error('Hãy xử lý bản nháp chưa lưu.')
 saving=(async()=>{
  while(dirty){
   dirty=false;state('Đang lưu…')
   const result=await api('save',{...ref(),doc:portable(p)})
   if(!dirty){
    result.shots=result.shots.map((s,i)=>Object.assign(p.shots[i]||{},s));p=result;session('draft:'+p.id,'')
   }else{
    p.rev=result.rev
    if(!/sk-or-[\w-]+/i.test(JSON.stringify(p)))session('draft:'+p.id,JSON.stringify(p))
   }
   state(dirty?'Có thay đổi chưa được lưu':'Đã lưu')
  }
 })().catch(e=>{problem(e);throw e}).finally(()=>{saving=null})
 return saving
}
window.addEventListener('pagehide',()=>{if(dirty&&!failed)flush().catch(()=>{})})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!failed)flush().catch(()=>{})})
function lock(v){
 busy=v
 document.querySelectorAll('button,input,select,textarea').forEach(e=>{
  if(!e.closest('.kh-rail,.kh-drawer,.kh-palette')&&!e.matches('.kh-toggle,.kh-topbar .kh-icon'))e.disabled=v
 })
 $('stop').disabled=false
 if(!v)$('stop').hidden=true
 if(p?.status!=='ACTIVE'){
  document.querySelectorAll('main button,main textarea,main select,main input,#apply').forEach(e=>e.disabled=true)
  for(const k of ['backup','srt','restore','import'])$(k).disabled=v
 }
 for(const t of document.querySelectorAll('.scene[data-job] textarea'))t.disabled=true
}
async function run(fn,skip=false){
 if(busy)return
 stop=false;note('');lock(true)
 try{if(!skip)await flush();await fn()}
 catch(e){note(e.message);if(e.message.includes('tab khác'))problem(e)}
 finally{lock(false)}
}
function options(){
 const q=$('search').value.toLowerCase()
 const rows=projects.map((x,i)=>({...x,i})).filter(x=>x.status===$('filter').value&&x.title.toLowerCase().includes(q))
 $('projects').replaceChildren(...rows.map(x=>new Option(x.title,x.i,false,x.id===p?.id)))
 if(!rows.some(x=>x.id===p?.id))$('projects').prepend(new Option(rows.length?'Chọn dự án':'Không có kết quả','',true,true))
 renderProjects(rows)
}
$('search').oninput=options
$('filter').onchange=options
$('projectSort').onchange=options
for(const [key,view] of [['projectGrid','grid'],['projectList','list']]){
 $(key).onclick=()=>{
  $('projectResults').dataset.view=view
  $('projectGrid').setAttribute('aria-pressed',view==='grid')
  $('projectList').setAttribute('aria-pressed',view==='list')
 }
}
function renderProjects(rows){
 const list=$('projectResults')
 list.setAttribute('aria-busy','false')
 const ordered=[...rows].sort((a,b)=>$('projectSort').value==='title'?a.title.localeCompare(b.title,'vi'):
  String(b.updated).localeCompare(String(a.updated)))
 const cards=ordered.map(item=>{
  const active=item.id===p?.id
  const card=el('article',undefined,'dash-project')
  card.toggleAttribute('data-active',active)
  const thumbnail=el('div',undefined,'dash-thumbnail')
  const media=active&&(p.final||p.shots.find(shot=>shot.file)?.file)
  if(media){
   const preview=video(media)
   preview.controls=false;preview.muted=true;preview.tabIndex=-1
   preview.setAttribute('aria-hidden','true')
   preview.addEventListener('error',()=>{thumbnail.textContent='Không tải được hình xem trước'},{once:true})
   thumbnail.append(preview)
  }else {
   thumbnail.classList.add('dash-placeholder')
   thumbnail.setAttribute('aria-hidden','true')
   thumbnail.textContent=Array.from(item.title.replace(/^Mẫu · /,'').trim())[0]?.toLocaleUpperCase('vi')||'▶'
  }
  const status=({ACTIVE:'Đang làm',ARCHIVED:'Đã lưu trữ',DELETED:'Thùng rác'})[item.status]
  const meta=[status,item.updated?new Date(item.updated).toLocaleDateString('vi'):null,active?p.count*p.secs+' giây':null]
  const button=el('button',active?'Tiếp tục':'Mở dự án','kh-btn')
  button.setAttribute('aria-label',(active?'Tiếp tục ':'Mở ')+item.title)
  button.onclick=()=>run(async()=>{
   if(!active)await openProject(await api('get',{id:item.id}))
   $('projectEditor').scrollIntoView({block:'start'})
   $('projectEditor').focus({preventScroll:true})
  })
  const menu=el('details',undefined,'dash-project-menu')
  const summary=el('summary','Thao tác')
  summary.setAttribute('aria-label','Thao tác với '+item.title)
  const actions=el('div',undefined,'kh-row')
  for(const [op,label] of (item.status==='ACTIVE'?[['rename','Đổi tên'],['duplicate','Nhân bản'],['archive','Lưu trữ'],['delete','Thùng rác']]:
   item.status==='ARCHIVED'?[['restore','Phục hồi'],['duplicate','Nhân bản'],['delete','Thùng rác']]:[['restore','Phục hồi']])){
   const action=el('button',label,'kh-btn')
   action.onclick=()=>run(async()=>{
    const current=active?p:await api('get',{id:item.id})
    await manageProject(op,current)
   })
   actions.append(action)
  }
  menu.append(summary,actions)
  const content=el('div');content.append(el('h3',item.title),el('p',meta.filter(Boolean).join(' · ')),button,menu)
  card.append(thumbnail,content)
  return card
 })
 list.replaceChildren(...(cards.length?cards:[el('p','Không có dự án phù hợp với tìm kiếm và bộ lọc.','kh-empty')]))
}
function dashboardActivity(){
 const id=p.id,final=$('dashFinished')
 const file=p.final
 final.replaceChildren()
 if(file){
  const media=video(file);media.preload='none'
  const row=el('div',undefined,'kh-row')
  const timeline=el('a','Mở Timeline','kh-btn');timeline.href='./timeline.html?id='+id
  const duplicate=el('button','Nhân bản','kh-btn');duplicate.onclick=()=>$('duplicate').click()
  row.append(link(file,'Tải MP4'),timeline,duplicate)
  final.append(el('strong',p.title),media,row)
 }else final.textContent='Chưa có video đã ghép trong dự án đang mở.'
 const runs=$('dashRuns')
 runs.textContent=portfolioMode==='official'?'Theo dõi tiến độ trong trang Sản xuất video.':'Đang tải các lần sản xuất…'
 if(portfolioMode==='official'){
  const open=el('a','Mở Sản xuất video','kh-btn');open.href='./video-production.html?id='+id;runs.append(open);return
 }
 api('pipeline',{op:'list',id}).then(({runs:items})=>{
  if(p.id!==id)return
  const current=items.find(item=>['RUNNING','WAITING_APPROVAL','PAUSED','READY','FAILED'].includes(item.state))
  if(!current){runs.textContent='Dự án đang mở chưa có lần sản xuất cần theo dõi.';return}
  const labels={RUNNING:'Đang chạy',WAITING_APPROVAL:'Chờ duyệt',PAUSED:'Tạm dừng',READY:'Đang chờ',FAILED:'Có lỗi'}
  const open=el('a','Xem tiến độ và ETA','kh-btn');open.href='./pipeline.html?id='+id+'&run='+current.id
  runs.replaceChildren(el('strong',p.title),el('span',labels[current.state],'kh-chip'),open)
 }).catch(()=>{if(p.id===id)runs.textContent='Chưa tải được tiến độ. Mở lại dự án để thử lại.'})
}
async function openProject(doc){
 projects=await api('list')
 p=doc
 document.body.dataset.khProject=p.id
 $('filter').value=p.status;$('search').value=''
 session('current',p.id)
 if(!portfolioMode)try{localStorage.setItem('khung-current',p.id)}catch{}
 dirty=failed=false
 $('retryBar').hidden=true
 $('warning').textContent=p.missing.length?'Thiếu media • '+p.missing.join(', '):''
 $('history').open=$('recovery').open=$('look').open=false
 $('ideas').replaceChildren();$('result').textContent=''
 state('Đã lưu')
 const draft=session('draft:'+p.id)
 if(draft){
  const old=JSON.parse(draft)
  if(JSON.stringify(portable(old))===JSON.stringify(portable(p)))session('draft:'+p.id,'')
  else if(p.status==='ACTIVE'){
   const rev=p.rev;p=old
   if(old.rev===rev)save()
   else problem(Error('Có bản nháp từ phiên bản cũ. Giữ thành bản sao hoặc tải lại.'))
  }
 }
 render()
 dashboardActivity()
}
const add=async doc=>openProject(await api('create',{doc}))
function compose(){
 const idea=$('newIdea').value.trim(),duration=Number($('newDuration').value)
 return {idea,duration,ratio:$('newRatio').value,genre:$('newGenre').value,style:$('newStyle').value.trim(),
  mode:$('newMode').value,title:idea.split(/[\n.!?]/,1)[0].trim().slice(0,90)||'Dự án mới'}
}
async function openCreation(suggest){
 const input=compose()
 if(suggest&&!await allow('text','ideas','Gợi ý ý tưởng'))return
 const manual=portfolioMode==='official'||input.mode==='MANUAL'||suggest
 const secs=input.duration%4===0?4:6
 await add({...empty(),title:input.title,idea:input.idea,ratio:input.ratio,style:input.style,count:input.duration/secs,secs})
 if(manual){location.assign('./studio.html?id='+p.id+'#'+(suggest?'ideas':'brief'));return}
 sessionStorage.setItem('kh-phase12-compose:'+p.id,JSON.stringify(input))
 location.assign('./pipeline.html?id='+p.id+'&compose=1')
}
function composeAction(suggest){
 $('dashNotice').textContent=''
 if(!suggest&&!$('newIdea').value.trim()){
  $('dashNotice').textContent='Nhập ý tưởng hoặc kịch bản để bắt đầu.'
  $('newIdea').focus()
  return
 }
 return run(async()=>{
  try{await openCreation(suggest)}
  catch(error){$('dashNotice').textContent=error.message;throw error}
 })
}
function showNextStep(){
 $('nextHint').textContent=portfolioMode==='official'||$('newMode').value==='MANUAL'
  ?'Mở Xưởng biên kịch để viết và duyệt từng cảnh.'
  :'Xem lại thiết lập trong Xưởng tự động trước khi chạy.'
}
$('newMode').onchange=showNextStep
$('newBrief').onsubmit=event=>{event.preventDefault();composeAction(false)}
$('newSuggest').onclick=()=>composeAction(true)
$('newImport').onclick=()=>$('newScriptFile').click()
$('newScriptFile').onchange=async()=>{
 const file=$('newScriptFile').files[0]
 if(!file)return
 const max=$('newIdea').maxLength
 if(!/\.txt$/i.test(file.name)||file.size>max*4){$('dashNotice').textContent='Chọn tệp TXT có tối đa '+max+' ký tự.';return}
 const content=await file.text()
 $('newScriptFile').value=''
 if(content.length>max){$('dashNotice').textContent='Kịch bản vượt quá '+max+' ký tự.';return}
 $('newIdea').value=content;$('dashNotice').textContent='Đã nạp kịch bản '+file.name
}
$('templateChoices').onclick=event=>{
 const choice=event.target.closest('button[data-genre]')
 if(!choice)return
 for(const [key,id] of [['genre','newGenre'],['ratio','newRatio'],['duration','newDuration']])$(id).value=choice.dataset[key]
 $('creativeOptions').open=true
 $('newIdea').focus()
}
$('projects').onchange=()=>{
 const id=projects[$('projects').value]?.id
 if(id)run(async()=>openProject(await api('get',{id}))).finally(options)
}
$('create').onclick=()=>run(async()=>{
 const title=prompt('Tên dự án','Dự án '+projects.length)
 if(title?.trim())await add({...empty(),title:title.trim()})
})
$('retry').onclick=()=>run(async()=>{
 failed=false;await flush();$('retryBar').hidden=true;$('warning').textContent='';render()
},true)
$('fork').onclick=()=>run(async()=>{
 const id=p.id,doc=await api('create',{doc:{...portable(p),title:p.title+' • Bản nháp'}})
 session('draft:'+id,'');await openProject(doc)
},true)
$('reload').onclick=()=>run(async()=>{
 if(confirm('Bỏ thay đổi chưa lưu ở tab này?')){
  const doc=await api('get',ref());session('draft:'+p.id,'');await openProject(doc)
 }
},true)
async function manageProject(op,project){
 const title=op==='rename'?prompt('Tên mới',project.title)?.trim():project.title
 if(!title||op==='delete'&&!confirm('Chuyển dự án vào thùng rác?'))return
 await openProject(await api(op,{id:project.id,rev:project.rev,title}))
}
for(const [id,op] of Object.entries({rename:'rename',duplicate:'duplicate',archive:'archive',trash:'delete',undo:'restore'})){
 $(id).onclick=()=>run(()=>manageProject(op,p))
}
function spec(){return {ratio:p.ratio,secs:p.secs,count:p.count,audio:p.audio}}

const visibleVideos=new IntersectionObserver(records=>{
 for(const {target,isIntersecting} of records){
  if(!isIntersecting)continue
  target.preload='metadata'
  visibleVideos.unobserve(target)
 }
},{rootMargin:'160px'})
function video(file,lazy=false){
 const v=el('video')
 v.src='./'+file
 v.controls=true
 v.playsInline=true
 v.preload=lazy?'none':'metadata'
 if(lazy)visibleVideos.observe(v)
 return v
}
function link(file,label){const a=el('a',label,'link');a.href='./'+file;a.download=file.split('/').pop();return a}
function download(data,name){const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function field(s,name,label,rows){let l=el('label',label),t=el('textarea');t.rows=rows;t.value=s[name]||'';t.oninput=()=>{s[name]=t.value;save()};l.append(t);return l}
function showTime(){ $('length').textContent='Dự kiến '+p.count*p.secs+' giây  ·  '+p.ratio+'  ·  720p' }
function render(){
 options()
 $('undo').hidden=p.status==='ACTIVE'
 $('archive').hidden=p.status!=='ACTIVE'
 $('trash').hidden=p.status==='DELETED'
 $('rename').hidden=p.status!=='ACTIVE'
 $('writer').hidden=p.status!=='ACTIVE'
 $('jobList').textContent=p.jobs.map(j=>[j.status,j.provider,j.external||j.id,j.error].filter(Boolean).join(' • ')).join('\n')||'Chưa có tác vụ.'
 for(const k of ['idea','style','ratio','count','secs','guide'])$(k).value=p[k]
 $('audio').checked=p.audio;showTime()
 $('title').textContent=p.title+({ARCHIVED:' • Đã lưu trữ',DELETED:' • Thùng rác'}[p.status]||'')
 $('openProjectName').textContent=p.title
 $('progress').textContent=p.shots.filter(s=>s.file).length+' / '+p.shots.length+' cảnh đã có video'
 $('status').textContent=p.sample?'Bản mẫu cục bộ • 12 giây • Tạo dự án mới để bắt đầu từ trang trắng.':p.shots.length?'Sửa mô tả trước khi dựng. Nếu sửa prompt của clip đã có, hãy chọn Dựng lại để cập nhật video.':'Nhập ý tưởng ở mục 01 hoặc chọn Tự soạn từng cảnh.'
 $('actions').hidden=!p.shots.length;$('actions').style.display=p.shots.length?'flex':'none';$('look').hidden=!p.shots.length
 $('player').replaceChildren()
 if(p.final)$('player').append(video(p.final),link(p.final,'Tải phim hoàn chỉnh'))
 for(const video of $('cards').querySelectorAll('video'))visibleVideos.unobserve(video)
 $('cards').replaceChildren()
 p.shots.forEach((s,i)=>{
 const card=el('div',undefined,'scene'),bar=el('div',undefined,'bar'),box=el('div',undefined,'box'),info=el('div'),more=el('details'),ctrl=el('div',undefined,'row')
 bar.append(el('span','CẢNH '+String(i+1).padStart(2,'0')+'  /  '+i*p.secs+'–'+(i+1)*p.secs+'s','num'),el('small',s.job?'Đang có tác vụ':s.file?'Đã có clip':'Chưa dựng'))
 info.append(field(s,'beat','Nội dung',2),field(s,'line','Lời đọc hoặc phụ đề',2))
 box.append(s.file?video(s.file,true):el('div','Khung xem trước','placeholder'),info)
 more.append(el('summary',mock?'Chỉnh prompt (mô phỏng)':'Chỉnh prompt video'),field(s,'prompt','Mô tả chính xác hình ảnh và chuyển động',4))
 if(!s.file)more.open=true
 const btn=el('button',s.job?'Kiểm tra tác vụ':mock?'Mô phỏng cảnh này':s.file?'Dựng lại cảnh này':'Dựng cảnh này')
 btn.onclick=()=>run(()=>generate([i]));ctrl.append(btn)
 if(s.generation?.provider==='mock')ctrl.append(el('small','Clip mẫu • mô phỏng'))
 if(s.file)ctrl.append(link(s.file,'Tải clip'))
 if(s.job){card.dataset.job=s.job;const job=p.jobs.find(j=>j.id===s.job);const j=el('small',job.status+' • '+(job.external||s.job));j.style.overflowWrap='anywhere';ctrl.append(j)}
 card.append(bar,box,more,ctrl);$('cards').append(card)
 })
 lock(busy)
}
for(const k of ['idea','style','guide'])$(k).oninput=()=>{p[k]=$(k).value;save()}
for(const k of ['count','ratio','secs','audio'])$(k).onchange=()=>run(async()=>{
 let v=k==='audio'?$(k).checked:k==='ratio'?$(k).value:k==='count'?Math.max(1,Math.min(30,Math.round(+$(k).value)||1)):+$(k).value
 if(v===p[k])return render()
 if(p.shots.length){if(!confirm('Tạo bản mới theo thông số này? Bản cũ vẫn được giữ.'))return render()
 return add({...empty(),...spec(),title:p.title+' • Bản mới',idea:p.idea,style:p.style,[k]:v})}
 p[k]=v;save();render()
})
async function writer(step){
 if(!await allow('text',step,step==='ideas'?'Gợi ý 3 ý tưởng':'Viết kịch bản'))return
 await flush()
 location.assign('./studio.html?id='+p.id+(step==='ideas'?'#ideas':'#script'))
}
$('suggest').onclick=()=>run(()=>writer('ideas'),true)
async function plan(j){
 if(p.shots.length)return add({...empty(),...spec(),style:p.style,idea:p.idea,...j})
 else{Object.assign(p,j);save();await flush();render()}
}
$('manual').onclick=()=>run(()=>plan({title:p.shots.length?p.title+' • Tự soạn':p.title,guide:p.style,shots:Array.from({length:p.count},()=>({beat:'',line:'',prompt:''}))}))
$('write').onclick=()=>run(()=>writer('screenplay'),true)
$('stop').onclick=()=>{stop=true;note('Đang dừng chờ. Tác vụ đã gửi vẫn có thể được tính phí.')}
async function generate(ids){
 if(!ids.length)throw Error('Các cảnh đều đã có clip.')
 const permit=await allow('video','generate','Dựng video')
 if(!permit)return
 mock=permit.state==='MOCK'
 if(ids.some(i=>!p.shots[i].job&&!p.shots[i].prompt.trim()))throw Error('Điền prompt cho cảnh cần dựng.')

 $('stop').hidden=false
 for(const i of ids){
  if(stop)return
  const s=p.shots[i],existing=p.jobs.find(j=>j.id===s.job)
  if(existing?.status==='UNKNOWN'){
   const external=prompt('Sau khi đối soát, nhập mã tác vụ đã nhận. Để trống nếu chắc chắn chưa gửi.')
   if(external===null||!confirm(external?'Tiếp tục bằng mã này?':'Xác nhận nhà cung cấp chưa nhận yêu cầu?'))return
   p=await api('reconcile',{...ref(),job:s.job,external,confirmed:true});render();return
  }
  if(!s.job){
   p=await api('start',{...ref(),scene:s.id,token:crypto.randomUUID()});render()
  }
  for(let k=0;k<150;k++){
   if(stop)return
   const job=p.shots[i].job
   if(!job)break
   if(p.jobs.find(j=>j.id===job)?.status!=='RUNNING')throw Error('Cần đối soát tác vụ trước khi tiếp tục.')
   note('Chờ cảnh '+(i+1)+' • '+job)
   p=await api('poll',{...ref(),job});render()
   if(!p.shots[i].job){
    if(p.jobs.find(j=>j.id===job)?.status!=='COMPLETED')throw Error('Tác vụ thất bại.')
    break
   }
   await new Promise(ok=>setTimeout(ok,mock?550:6000))
  }
  if(p.shots[i].job)throw Error('Đã lưu mã tác vụ. Chọn Kiểm tra tác vụ để tiếp tục.')
 }
 note(mock?'Đã sao chép video mẫu. Không gọi AI.':'Đã tải clip về máy.')
}
$('all').onclick=()=>run(()=>generate(p.shots.map((s,i)=>!s.file||s.job?i:-1).filter(i=>i>=0)))
$('join').onclick=()=>run(async()=>{
 note('Đang ghép các cảnh…')
 p=await api('join',ref())
 render();note('Đã ghép xong.');$('player').scrollIntoView({behavior:'smooth'})
})
$('backup').onclick=()=>download(JSON.stringify(portable(p),null,2),'kich-ban.json')
$('restore').onclick=()=>$('import').click()
$('import').onchange=e=>run(async()=>{
 try{await add(JSON.parse(await e.target.files[0].text()))}
 catch{note('Chọn JSON đã lưu từ Khung Hình.')}
 finally{e.target.value=''}
})
$('srt').onclick=()=>{
 const stamp=t=>new Date(t*1000).toISOString().slice(11,19)+',000'
 let n=0;const lines=p.shots.map((s,i)=>{
  const line=String(s.line??'').trim()
  return line?[++n,stamp(i*p.secs)+' --> '+stamp((i+1)*p.secs),line].join('\n'):''
 }).filter(Boolean)
 if(!n)return note('Điền lời đọc hoặc phụ đề trước.')
 download('\ufeff'+lines.join('\n\n')+'\n','phu-de.srt')
}
let versions=[]
async function preview(){
 const v=versions[$('versions').value]
 if(!v)return
 const doc=v.doc||await api('script',{id:p.id,rev:v.rev})
 if(v!==versions[$('versions').value])return
 $('preview').textContent=v.doc?[doc.beat,doc.line,doc.prompt,JSON.stringify(doc.generation||'')].join('\n'):[doc.title,doc.idea,doc.guide,...doc.shots.map(s=>[s.beat,s.line,s.prompt].join('\n'))].join('\n')
 if(doc.file)$('preview').append(video(doc.file))
}
$('history').ontoggle=()=>{
 if(!$('history').open)return
 run(async()=>{
  const h=await api('history',ref())
  versions=[...h.scripts,...h.versions]
  $('versions').replaceChildren(...versions.map((v,i)=>{
   const idx=p.shots.findIndex(s=>s.id===v.scene)
   const label=v.doc?'Cảnh '+(v.doc.id&&idx>=0?idx+1:'cũ')+(p.shots[idx]?.version===v.id?' ✓':''):'Kịch bản #'+v.rev
   return new Option(label+' • '+new Date(v.created).toLocaleString('vi-VN'),i)
  }))
  await preview()
 })
}
$('versions').onchange=()=>preview().catch(e=>note(e.message))
$('apply').onclick=()=>run(async()=>{
 const v=versions[$('versions').value]
 await openProject(await api('select',{...ref(),version:v.id,script:v.rev}))
})
async function copies(){
 const rows=await api('snapshots',ref())
 $('copies').replaceChildren(...rows.map(v=>new Option((v.checksum?'Kèm media':'Trạng thái')+' • #'+v.rev+' • '+new Date(v.created).toLocaleString('vi-VN'),v.id)))
}
$('recovery').ontoggle=()=>{if($('recovery').open)copies().catch(e=>note(e.message))}
for(const [k,op] of Object.entries({snapshot:'snapshot',bundle:'backup',database:'database-backup'})){
 $(k).onclick=()=>run(async()=>{
  $('result').textContent='Đang sao lưu…'
  try{
   const a=await api(op,ref());await copies()
   $('result').textContent='Đã lưu • '+(a.file||a.dir||a.id)
  }catch(e){$('result').textContent=e.message}
 })
}
for(const k of ['verify','recover'])$(k).onclick=()=>run(async()=>{
 const snapshot=$('copies').value
 if(!snapshot)return $('result').textContent='Chưa chọn bản sao.'
 try{
  const r=await api('recover',{id:p.id,snapshot,verify:k==='verify'})
  if(r.verified)$('result').textContent='Đã kiểm tra '+r.count+' tệp.'
  else await openProject(r)
 }catch(e){$('result').textContent=e.message}
})
async function boot(){
 lock(true)
 const h=await workspaceProfile()
 portfolioMode=h.portfolioMode
 $('quickGuide').hidden=Boolean(portfolioMode)
 showNextStep()
 if(portfolioMode==='official')$('newMode').closest('label').hidden=true
 $('pipeline').hidden=portfolioMode==='official'
 if(portfolioMode){
  document.querySelector('header .pill').textContent=portfolioMode==='demo'?'DEMO · MOCK':'XƯỞNG CHỈNH SỬA'
  $('warning').textContent='Dữ liệu tạm thời, riêng theo phiên. Tải JSON để giữ bản nháp.'
  $('workspaceEntry').hidden=false
  $('database').hidden=true
 }
 mock=h.videoMode==='mock'
 $('ff').textContent=h.hasFF?'✓ FFmpeg đã sẵn sàng':'Cài FFmpeg để ghép MP4.'
 $('provider').textContent=mock?'MOCK • Dựng thử bằng clip mẫu 4 giây.':'Tác vụ AI cần API key và model phù hợp.'
 $('all').textContent=mock?'Mô phỏng cảnh còn thiếu':'Dựng các cảnh còn thiếu'
 let preferred=new URLSearchParams(location.search).get('id')||session('current'),warning=''
 if(!portfolioMode)try{
  preferred ||= localStorage.getItem('khung-current')
  const raw=localStorage.getItem('khung-1')
  if(raw){
   const r=await api('migrate',{raw})
   if(!preferred)preferred=r.ids[r.index]||r.ids[0]
   if(!r.repeated)note('Đã đối chiếu và nhập '+r.ids.length+' dự án. Bản cũ được giữ nguyên.')
  }
 }catch(e){warning='Chưa nhập được dữ liệu cũ. Bản gốc vẫn còn. '+e.message}
 const rows=await api('list')
 const row=rows.find(x=>x.id===preferred)||rows.find(x=>x.status==='ACTIVE')||rows[0]
 if(row)await openProject(await api('get',{id:row.id}))
 else await add(portfolioMode==='official'?empty():demo)
 if(warning)$('warning').textContent+=warning
 lock(false)
}
boot().catch(e=>{
 $('warning').textContent='Không mở được dự án. '+e.message
 $('projectResults').setAttribute('aria-busy','false')
 $('projectResults').replaceChildren(el('p','Không tải được dự án. Kiểm tra máy chủ rồi tải lại trang.','kh-empty'))
})


window.addEventListener('message',async e=>{
 if(e.origin!==location.origin||e.data!=='kh-access-refresh')return
 const h=await fetch('./health').then(r=>r.json())
 mock=h.videoMode==='mock'
 $('provider').textContent=mock?'MOCK • Clip mẫu cục bộ.':'Cấu hình API • '+h.videoMode.toUpperCase()
 $('all').textContent=mock?'Mô phỏng cảnh còn thiếu':'Dựng các cảnh còn thiếu'
 document.querySelectorAll('.scene button').forEach((b,i)=>{
  if(!p.shots[i]?.job)b.textContent=mock?'Mô phỏng cảnh này':'Dựng cảnh này'
 })
})
$('production').onclick=()=>run(()=>location.assign('./video-production.html?id='+p.id))
$('pipeline').onclick=()=>run(()=>location.assign('./pipeline.html?id='+p.id))
$('timeline').onclick=()=>run(()=>location.assign('./timeline.html?id='+p.id))
$('storyboard').onclick=()=>run(()=>location.assign('./storyboard.html?id='+p.id))
$('library').onclick=()=>run(()=>location.assign('./library.html?id='+p.id))
$('writer').onclick=()=>run(()=>location.assign('./studio.html?id='+p.id))

