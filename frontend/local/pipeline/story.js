import {page,$,api,story,withAIProgress,project,params,esc,download,button,field,link,upload,check,report,safe,go,portfolio} from './workspace.js'
import {scene,shot,line,firstEmptyScene,emptySceneMessage,splitScript,shotsOf,ready,readings,retime,fitVoices,lengthFrames,captions} from '../../../shared/story.mjs'
import {allow} from '../../common/ai-ui.js'

const steps=['Kịch bản','Hình ảnh','Clip','Lồng tiếng và xuất']
const mapped={'studio.html':1,'library.html':2,'storyboard.html':2,'video-production.html':3,'quality.html':3,'timeline.html':4}
let p,d,index=0,part=0,role='',timer,dirty=false,work=Promise.resolve(),busy=false,events,poll,pack
const req=()=>({id:p.id,rev:p.rev})
const current=()=>d.scenes[index]
const selected=()=>current()?.shots[part]
const source=id=>p.sources.find(x=>x.id===id)
const seconds=n=>(n/24).toFixed(2).replace(/\.00$/,'')
const duration=()=>d.voices.reduce((n,k)=>n+(source(k)?.samples48??Math.round((source(k)?.seconds||0)*48000)),0)/48000
const img=m=>m?'<img loading="lazy" decoding="async" src="./'+esc(m.path)+'" alt="Ảnh đã chọn">':''
const watch=file=>'<video controls playsinline preload="auto" src="./'+esc(file)+'"></video>'
const row=(...items)=>'<div class="row">'+items.join('')+'</div>'
const option=(id,label,value)=>'<option value="'+esc(id)+'" '+(value===id?'selected':'')+'>'+esc(label)+'</option>'
const picker=(kind,key,selected)=>'<label>Dùng lại tư liệu<select data-key="'+key+'">'+option('','Chọn trong dự án',selected)+p.sources.filter(x=>x.kind===kind&&!x.archived).map(x=>option(x.id,x.label,selected)).join('')+'</select></label>'
const draft=()=> 'kh-story-'+p.id
function changed(){
 dirty=true
 pack=null
 clearTimeout(timer)
 const content=JSON.stringify({rev:p.rev,story:d,title:p.title})
 if(/sk-[\w-]{6,}|Bearer\s+\S+|-----BEGIN .*PRIVATE KEY|[?&](?:x-goog-signature|x-amz-signature|token|sig|key)=/i.test(content))
  return report('Bỏ khóa hoặc liên kết riêng khỏi bản nháp trước khi lưu.',true)
 sessionStorage.setItem(draft(),content)
 report('Đang lưu…')
 timer=setTimeout(()=>safe(flush),500)
}
function flush(){
 clearTimeout(timer)
 work=work.catch(()=>{}).then(async()=>{
  if(!dirty)return
  const snapshot=JSON.stringify([d,p.title])
  const r=await story('save',{...req(),title:p.title,story:d})
  p.rev=r.rev
  if(snapshot===JSON.stringify([d,p.title])){
   if(!r.story.run&&p.result){p.result=null;monitor()}
   d=r.story
   dirty=false
   sessionStorage.removeItem(draft())
   report('Đã lưu')
  }else changed()
 })
 return work
}
async function refresh(){
 p=await story('open',{id:p.id})
 d=p.story
}
function revealSelection(){
 const selected=page.querySelector('aside button.selected')
 if(!selected)return
 const list=selected.parentElement,box=list.getBoundingClientRect(),item=selected.getBoundingClientRect()
 // Scroll only the scene list, never the page or the editor.
 if(item.top<box.top||item.bottom>box.bottom)list.scrollTop+=(item.top+item.bottom-box.top-box.bottom)/2
 if(item.left<box.left||item.right>box.right)list.scrollLeft+=(item.left+item.right-box.left-box.right)/2
}
function render(){
 const s=current(),items=shotsOf(d)
 if(d.step!==4)clearTimeout(poll)
 if(selected())sessionStorage.setItem('kh-shot-'+p.id,selected().id)
 const aside=d.step>1&&d.step<4
 for(const media of page.querySelectorAll('audio,video')){media.pause();media.removeAttribute('src');media.load()}
 page.innerHTML='<div class="row between title">'+field('Tên dự án','title',p.title,'text','maxlength="160"')+'<small>'+seconds(lengthFrames(d))+' giây · '+esc(d.ratio)+'</small></div>'+
 (p.mediaReady===false?'<p role="status">Thiếu FFmpeg hoặc FFprobe. Đặt cả hai trong tools/ hoặc cấu hình FFMPEG_PATH và FFPROBE_PATH rồi mở lại. Bạn vẫn có thể viết kịch bản, lấy lời đọc và tải phim đã xuất.</p>':'')+
 '<div class="steps">'+steps.map((name,i)=>'<button data-do="step:'+i+'" '+(d.step===i+1?'aria-current="step"':'')+'><b>'+(i+1)+'</b> '+name+'</button>').join('')+'</div>'+
 (d.approved?'<div class="tools">'+readingPanel()+'</div>':'')+
 '<div class="'+(aside?'board':'stack')+'">'+(aside?'<aside><h3>Cảnh</h3>'+d.scenes.map((a,i)=>'<button data-do="select:'+i+'" class="'+(index===i?'selected':'')+'">'+img(source(a.image))+'<span>'+(i+1)+'. '+esc((a.lines[0]?.text||a.visual).replace(/^(.{35}).{4,}$/u,'$1…'))+'<small>'+seconds(a.shots.reduce((n,x)=>n+x.frames,0))+' giây · '+(d.step===2?(a.accepted?'Đã duyệt':'Chờ chọn'):a.shots.some(x=>p.pending.includes(x.id))?'Đang chờ clip':a.shots.filter(ready).length+'/'+a.shots.length+' đã duyệt')+'</small></span></button>').join('')+'</aside>':'')+
 (d.step===1?scriptPanel():d.step===2?images(s):d.step===3?clips(s,items):delivery(items))+'</div>'+
 (d.approved&&d.step!==4?'<details class="panel"><summary>Lồng tiếng trước khi tạo clip · '+duration().toFixed(2)+' giây</summary>'+voicePanel()+'</details>':'')
 if(aside)revealSelection()
 if(d.step===4)monitor()
}
function readingPanel(){
 const roles=[...new Set(d.scenes.flatMap(s=>s.lines.map(l=>l.role)).filter(Boolean))]
 if(!roles.includes(role))role=''
 return row(roles.length?'<select aria-label="Vai đọc" id="role">'+option('','Tất cả vai',role)+roles.map(x=>option(x,x,role)).join('')+'</select>':'',button('Sao chép lời đọc','copy'),button('Tải lời đọc','read'),button('Hướng dẫn đọc','guide'),button('Kịch bản TXT','script'))
}
function scriptPanel(){
 const editor=d.scenes.length?'<div class="stack">'+d.scenes.map((s,i)=>'<section class="panel stack" data-scene="'+i+'">'+
 row('<h3>Cảnh '+(i+1)+'</h3>',button('↑','up:'+i),button('↓','down:'+i),button('Bỏ cảnh','remove:'+i))+
 s.lines.map((l,j)=>'<div class="lines" data-line="'+j+'">'+field('Vai','role',l.role,'text','placeholder="Lời dẫn"')+field('Lời đọc','text',l.text,'area')+field('Cách đọc','note',l.note,'text','placeholder="Cảm xúc, ngắt nghỉ"')+'</div>').join('')+
 row(button('＋ Câu thoại','line:'+i),field('Hành động, nhân vật và bối cảnh','visual',s.visual,'area'))+'</section>').join('')+row(button('＋ Thêm cảnh','add'))+'</div>':''
 return '<div class="writing"><section class="panel stack"><h2>Nội dung của bạn</h2>'+
 field('Dán kịch bản · mỗi dòng là một cảnh','source',d.source,'area','placeholder="Nhập nguyên văn hoặc ghi Tên vai: lời thoại"')+
 row(upload('Mở TXT','txt','.txt'),button('Dùng nguyên văn','split',!editor))+
 '<details '+(!editor&&!d.source?'open':'')+'><summary>Viết từ ý tưởng với OpenAI</summary>'+
 field('Ý tưởng','idea',d.idea,'area')+button('Xem dự toán kịch bản','text')+'</details></section>'+
 '<section class="panel stack"><h2>Khung phim</h2>'+
 field('Thời lượng mong muốn (giây)','duration',d.duration,'number','min="1" max="'+(portfolio?60:7200)+'" step="0.1"')+
 '<label>Tỷ lệ<select data-key="ratio">'+option('9:16','9:16 · Dọc',d.ratio)+option('16:9','16:9 · Ngang',d.ratio)+'</select></label>'+
 field('Phong cách','style',d.style,'text','placeholder="Tùy chọn"')+(editor?button('Khớp cảnh với thời lượng','fit'):'')+'</section></div>'+editor+
 (editor?'<div class="dock">'+button('Duyệt nội dung và chọn hình','approve',true)+'</div>':'')
}
function images(s){
 const refs=[...new Set(d.scenes.flatMap(a=>a.pictures||[]))].filter(id=>source(id))
 return '<div class="work"><div class="screen">'+(img(source(s.image))||'<div><p>Chọn ảnh cho cảnh '+(index+1)+'</p>'+upload('Tải ảnh tham chiếu','image','image/png,image/jpeg,image/webp')+'</div>')+'</div>'+
 '<section class="panel stack"><h2>Hình cảnh '+(index+1)+'</h2>'+field('Mô tả hình, góc máy và trang phục','visual',s.visual,'area')+
 picker('image','image',s.image)+row(upload('Thay ảnh','image','image/png,image/jpeg,image/webp'),button(s.image?'Tạo lại ảnh':'Tạo với OpenAI','imageAI'))+
 (refs.length?'<details><summary>Chọn tối đa 4 ảnh đã duyệt gửi kèm</summary>'+refs.map(id=>check('<span class="thumb">'+img(source(id))+'</span>'+esc(source(id).label),'ref:'+id,s.refs.includes(id))).join('')+'</details>':'')+
 '<p>'+esc(s.lines.map(l=>l.text).join(' '))+'</p>'+button(s.accepted?'Tiếp tục':'Dùng ảnh này','accept',true)+button('Chuyển sang clip có sẵn','skip')+'</section></div>'
}
function klingButton(label,op){
 return portfolio?'<button disabled title="Kling AI chưa mở trên bản dùng thử">'+label+'</button>':button(label,op)
}
function clips(s,items){
 const q=selected(),m=source(q.video)
 const pending=p.pending.includes(q.id)
 const legacyPending=p.legacyPending?.includes(q.id)
 const count=items.filter(x=>x.shot.video).length
 return '<div class="work"><div class="stack"><div class="screen">'+(m?watch(m.path):img(source(s.image))||'<p>Chưa có clip</p>')+'</div>'+
 row(...s.shots.map((x,i)=>button((part===i?'● ':'')+'Clip '+(i+1),'part:'+i)),button('＋ Thêm clip','addShot'))+'</div>'+
 '<section class="panel stack"><h2>Đã có '+count+'/'+items.length+' clip</h2><small>'+d.scenes.filter(a=>a.shots.some(x=>!ready(x))).length+' cảnh cần xử lý</small>'+
 (legacyPending?'<p>Tác vụ Veo cũ. Kiểm tra tại Google Cloud, nhập clip và đối soát bằng chứng từ trong Cài đặt.</p>':
  pending?row('<span class="ai-wait">Kling đang xử lý</span>',button('Kiểm tra tác vụ Kling','poll',true)):'')+
 (m?row(button(ready(q)?'Tiếp tục':'Duyệt clip','approveClip',true),ready(q)?button('Tải clip sạch','single'):''):'')+
 field('Chuyển động và góc máy','motion',s.motion,'area')+field('Giây dùng trong bản dựng','seconds',seconds(q.frames),'number','min="0.04" max="7200" step="0.01"')+
 (m?'<small>'+esc(m.label)+' · nguồn '+m.seconds+' giây</small>':'')+
 row(upload(m?'Thay clip':'Nhập clip','video','.mp4,.mov,.webm,.mkv,.avi'),pending?'':klingButton('Dự toán Kling','kling'))+
 (s.accepted?button('Dựng ảnh tĩnh bằng FFmpeg','still'):'')+
 picker('video','video',q.video)+(p.legacy[index]?button('Nhập clip từ dự án cũ','legacy'):'')+
 '<details><summary>Tùy chỉnh</summary>'+klingButton('Dự toán lần lượt clip còn thiếu','remaining')+(s.shots.length>1&&!pending?button('Bỏ clip này','removeShot'):'')+
 ((q.takes||[]).length>1?'<h3>Các bản clip đã lưu</h3>'+q.takes.map((id,i)=>button('Bản '+(i+1)+(q.video===id?' · đang chọn':''),'take:'+i)).join(''):'')+'</details>'+
 button('Tải tư liệu cho CapCut','capcut')+'</section></div>'
}
function voicePanel(){
 const diff=duration()-lengthFrames(d)/24
 return '<div class="stack"><div class="drop" id="drop">'+upload('Chọn giọng đọc','voice','.wav,.mp3,.m4a',true)+' hoặc thả tệp vào đây</div>'+
 (d.voices.length?'<p>Giọng '+duration().toFixed(2)+' giây · '+(Math.abs(diff)<.00001?'khớp thời lượng hình':(diff>0?'dài hơn':'ngắn hơn')+' hình '+Math.abs(diff).toFixed(2)+' giây')+'</p>'+
 d.voices.map((id,i)=>{const m=source(id);return row('<span>'+(i+1)+' · '+esc(m?.label||'Thiếu tệp')+'</span>',m?'<audio controls preload="none" src="./'+esc(m.path)+'"></audio>':'',button('↑','voiceUp:'+i),button('↓','voiceDown:'+i),button('Bỏ','voiceRemove:'+i))}).join('')+
 (d.voices.length>1&&d.voices.length!==d.scenes.length?'<p>Số tệp khác số cảnh. Kiểm tra tệp thiếu và thứ tự ghép liên tục.</p>':'')+
 row(check('Xác nhận ghép đủ tệp theo thứ tự trên','confirmed',d.confirmed),button('Khớp hình theo giọng','fitVoice')):'')+
 button('Chờ tôi nhập giọng','wait')+'</div>'
}
function delivery(items){
 const missing=items.filter(x=>!ready(x.shot)).map(x=>x.stem)
 const cap=d.output==='capcut'
 return '<div class="choices">'+['Dựng tự động bằng FFmpeg','Tải tư liệu cho CapCut'].map((t,i)=>'<button class="'+(cap===!!i?'selected':'')+'" data-do="output:'+i+'">'+t+'</button>').join('')+'</div>'+
 (missing.length?'<p>Chưa đủ cảnh · '+missing.join(', ')+'</p>':'')+
 '<div class="writing"><section class="panel stack">'+(cap?'<h2>Tư liệu theo thứ tự dựng</h2><p>Clip đã duyệt, hình, tiếng, SRT và lời đọc. Giải nén rồi nhập vào CapCut.</p>':
 '<h2>Giọng đọc bên ngoài</h2>'+voicePanel()+check('Xuất không lời','silent',d.silent)+'<details><summary>Nhạc nền và phụ đề</summary>'+upload('Nhập nhạc','music','.wav,.mp3,.m4a')+
 (d.music?row(esc(source(d.music)?.label),button('Bỏ nhạc','removeMusic'))+field('Âm lượng nhạc (dB)','gain',d.gain,'range','min="-48" max="6"')+check('Hạ nhạc khi có lời','duck',d.duck):'')+
 upload('Nhập SRT hoặc VTT','subs','.srt,.vtt')+field('Mốc phụ đề · để trống để ước lượng theo cảnh','subtitles',d.subtitles,'area')+check('Ghi phụ đề vào hình','burn',d.burn)+'</details>')+
 check('Giữ tiếng gốc của clip','keep',d.keep)+row(button('Tải SRT'+(d.subtitles?'':' ước lượng'),'srt'),cap?button(missing.length?'Tải phần có sẵn':'Tải bộ tư liệu','zip',true):button('Dựng và xem MP4','render',true))+'</section>'+
 '<div class="stack"><section class="panel stack" id="result"></section><div id="downloads"></div></div></div>'
}

function monitor(){
 clearTimeout(poll)
 const box=$('#result')
 if(!box)return
 const r=p.result
 if(r&&!r.file&&!r.error){
  // Keep keyboard focus on Cancel through SSE updates.
  if(!box.querySelector('[data-progress]'))box.innerHTML='<p data-progress role="status"></p>'+button('Hủy dựng phim','cancelRender')
  box.querySelector('[data-progress]').textContent='Đang dựng · '+r.progress+'%'
 }else box.innerHTML=r?.file?watch(r.file)+link('Tải MP4',r.file,p.title+'.mp4'):r?'<p>'+esc(r.error)+'</p>':'<h3>'+shotsOf(d).filter(x=>ready(x.shot)).length+' clip đã duyệt</h3><p>'+seconds(lengthFrames(d))+' giây · 24 FPS · '+d.ratio+'</p>'
 if(pack)$('#downloads').innerHTML=pack.folder?'Đã xuất thư mục Local · '+esc(pack.folder):row(...pack.files.map((f,i)=>link('Tải ZIP '+(i+1)+' / '+pack.files.length,f,'Tu-lieu-'+(i+1)+'.zip')))
 if(r&&!r.file&&!r.error)poll=setTimeout(()=>safe(status),1500)
}
let readingProgress=false
async function status(){
 if(readingProgress||d.step!==4||!p.result||p.result.file||p.result.error)return
 // SSE bursts and the fallback timer share one read. Never repeat the render command.
 readingProgress=true
 clearTimeout(poll)
 const seen=p.result
 try{
  const {result}=await story('status',req())
  if(p.result!==seen||d.step!==4)return
  p.result=result
  monitor()
  if(result?.file)report('Đã kiểm tra MP4. Bạn có thể xem và tải phim.')
  else if(result?.error)report(result.error,true)
 }catch(error){
  if(p.result!==seen||d.step!==4)return
  if(error.status===429||error.status>=500||error instanceof TypeError){
   poll=setTimeout(()=>safe(status),3000)
   return
  }
  throw error
 }finally{readingProgress=false}
}
function updateURL(){
 const u=new URL(location.href)
 u.pathname=u.pathname.replace(/[^/]*$/,'pipeline.html')
 u.searchParams.set('id',p.id)
 u.searchParams.set('step',d.step)
 history.replaceState(null,'',u)
 document.querySelectorAll('header a,#palette a').forEach(a=>{
  const target=new URL(a.href)
  if(/(pipeline|api-settings)\.html$/.test(target.pathname))a.href=go(target.pathname.split('/').pop(),p.id)
 })
}
async function saveView(){
 pack=null
 changed()
 await flush()
 updateURL()
 render()
}
function showEmptyScene(i){
 const section=page.querySelector('[data-scene="'+i+'"]')
 const message=emptySceneMessage(i)
 report(message,true)
 if(!section)return
 section.classList.add('empty-scene')
 const input=section.querySelector('[data-key=text]')
 input.setAttribute('aria-invalid','true')
 input.setAttribute('aria-describedby','message')
 requestAnimationFrame(()=>{
  if(!section.isConnected)return
  section.scrollIntoView({block:'center'})
  input.focus({preventScroll:true})
 })
}
function setStep(step){
 if(step>1&&!d.approved)throw Error('Duyệt kịch bản trước khi tiếp tục.')
 d.step=step
 part=0
 window.scrollTo(0,0)
}
function swap(a,i,delta){
 const j=i+delta
 if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]]
}
async function addFiles(kind,files){
 if(!files.length)return
 const s=current(),q=selected()
 if(['subs','txt'].includes(kind)){
  if(files[0].size>1000000)throw Error('Tệp văn bản quá lớn.')
  d[kind==='txt'?'source':'subtitles']=await files[0].text()
  return saveView()
 }
 const voice=kind==='voice',audio=voice||kind==='music'
 if(voice&&files.length+d.voices.length>100)throw Error('Tối đa 100 tệp tiếng. Chưa nhập thêm tệp nào.')
 for(const [i,file] of files.entries()){
  report('Đang kiểm tra tệp '+(i+1)+' / '+files.length)
  const r=await fetch('./'+(audio?'audio':'timeline')+'-upload/'+p.id,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file})
  const m=await r.json()
  if(!r.ok)throw Error(m.error)
  if(voice&&m.sha&&d.voices.some(k=>source(k)?.sha===m.sha))throw Error('Tệp giọng trùng. Đã giữ các tệp đã nhập trước đó.')
  p.sources.unshift(m.path?m:{...m,...m.meta,path:m.file,label:m.name,kind:'video'})
  if(voice){d.voices.push(m.id);d.confirmed=false;d.silent=false}
  else if(kind==='music')d.music=m.id
  else if(kind==='image'){s.image=m.id;s.accepted=false}
  else {q.video=m.id;q.approved=false}
  changed()
  await flush()
 }
 pack=null
 render()
}
function confirmSend(preview){
 return new Promise(resolve=>{
  const box=document.createElement('dialog')
  box.id='consent'
  box.innerHTML='<h2>'+'Xem trước yêu cầu có phí'+'</h2>'+row(...preview.images.map(id=>img(source(id))))+
   '<pre>'+esc(preview.summary)+'</pre><form method="dialog" class="row"><button value="cancel" autofocus>Hủy</button><button class="main" value="send">'+'Xác nhận gửi và tính phí'+'</button></form>'
  document.body.append(box)
  box.onclose=()=>{box.remove();resolve(box.returnValue==='send')}
  box.showModal()
 })
}
async function generate(kind,q=selected()){
 const group=kind==='text'?'text':kind==='imageAI'?'image':'video'
 const capability=group==='text'?'screenplay':group==='image'?'textToImage':kind==='poll'?'poll':'generate'
 const args={...req(),kind,shot:q?.id}
 const messages={
  text:'OpenAI đang viết kịch bản…',
  imageAI:'OpenAI đang tạo ảnh cho cảnh '+(index+1)+'…',
  kling:'Đang gửi cảnh '+(index+1)+' tới Kling…',
  poll:'Đang kiểm tra tác vụ Kling…'
 }
 const polling=kind==='poll'
 const preview=await withAIProgress(kind,polling?messages.poll:'Đang lập dự toán…',async()=>{
  if(!await allow(group,capability,'Tạo nội dung'))return null
  return polling?story('poll',args):story('quote',args)
 })
 if(!preview)return false
 // Never indicate that generation started while the user is still deciding.
 if(!polling&&!await confirmSend(preview))return false
 const r=await withAIProgress(kind,polling?'Đang cập nhật clip…':messages[kind],async()=>{
  const result=polling?preview:await story('submit',{...args,confirmation:preview.confirmation})
  await refresh()
  return result
 })
 if(kind==='text'){index=part=0;role=''}
 updateURL()
 render()
 report(r.message)
 return true
}
async function action(value){
 const [op,arg]=value.split(':'),i=Number(arg)
 await flush()
 // Reject approval before mutating the draft. An invalid approved draft cannot be saved or edited.
 if(op==='approve'||(op==='step'&&i>0&&d.step===1)){
  const empty=firstEmptyScene(d.scenes)
  if(empty>=0)return showEmptyScene(empty)
 }
 const s=current(),q=selected()
 const docs=()=>readings(d,role)
 if(op==='copy'){await navigator.clipboard.writeText(docs()['loi-doc.txt']);return report('Đã sao chép lời đọc.')}
 if(['read','guide','script'].includes(op)){
  const name={read:'loi-doc.txt',guide:'huong-dan-doc.txt',script:'kich-ban.txt'}[op]
  return download(name,docs()[name])
 }
 if(op==='srt')return download('phu-de.srt',captions(d).srt)
 if(['text','imageAI','kling','poll'].includes(op))return generate(op)
 if(op==='remaining'){
  const queue=shotsOf(d).filter(x=>!x.shot.video&&!p.pending.includes(x.shot.id))
  if(!queue.length)return report('Không còn clip thiếu cần gửi. Kiểm tra các tác vụ đang chờ nếu có.')
  for(const item of queue){
   index=item.i;part=item.j;render()
   if(!await generate('kling',item.shot))break
  }
  return
 }
 if(op==='wait')return report('Đã lưu. Bạn có thể đóng trang và tiếp tục sau.')
 if(op==='zip'||op==='single'){
  report('Đang kiểm tra và chuẩn bị tư liệu…')
  const r=await story('capcut',{...req(),shot:op==='single'?q.id:undefined})
  if(op==='single'){
   const a=document.createElement('a');a.href='./'+r.file;a.download=r.name;a.click()
  }else{pack=r;monitor()}
  return report('Đã chuẩn bị xong.')
 }
 if(op==='cancelRender'){
  const seen=p.result
  if(!seen||seen.file||seen.error)return
  if(!confirm('Hủy lần dựng này? Các clip đã duyệt vẫn được giữ.'))return
  try{
   const {result}=await story('cancelRender',{...req(),run:seen.id})
   p.result=result
   monitor()
   report('Đã hủy lần dựng này.')
  }catch(error){await refresh();throw error}
  return
 }
 if(op==='render'){
  if(p.result&&!p.result.file&&!p.result.error)throw Error('Đang dựng bản này. Chờ kết quả hiện tại.')
  if(shotsOf(d).some(x=>!ready(x.shot)))throw Error('Duyệt đủ clip trước khi dựng hoặc chọn tải phần có sẵn cho CapCut.')
  const gaps=shotsOf(d).map(x=>x.shot.frames/24-(source(x.shot.video)?.seconds||0))
  const hold=gaps.some(x=>x>.02)
  if(!d.silent&&duration()>lengthFrames(d)/24+.00001)throw Error('Lời đọc dài hơn hình. Chọn Khớp hình theo giọng hoặc chỉnh số giây từng clip.')
  if(hold&&!confirm('Giữ khung cuối ở clip ngắn, tối đa 2 giây mỗi clip?'))return
  report('Đang chuẩn bị bản dựng…')
  const r=await story('render',{...req(),hold})
  p.rev=r.rev;d.run=r.id;p.result={id:r.id,progress:0}
  report('Đã đưa vào hàng đợi.')
  return monitor()
 }
 if(op==='still'||op==='legacy'){
  const r=await story(op,{...req(),shot:q.id,index})
  p.sources=(await story('open',req())).sources
  q.video=r.id;q.approved=false
 }else if(op==='split'){
  if(!d.source.trim())throw Error('Nhập kịch bản hoặc mở TXT trước.')
  if(d.scenes.length&&!confirm('Chia lại thành cảnh mới? Bản cũ vẫn nằm trong lịch sử.'))return
  d.scenes=splitScript(d.source,d.duration);index=part=0;d.approved=false
 }else if(op==='step')setStep(i+1)
 else if(op==='select'){index=i;part=0;return render()}
 else if(op==='part'){part=i;return render()}
 else if(op==='output')d.output=i?'capcut':'auto'
 else if(op==='capcut'){d.output='capcut';setStep(4)}
 else if(op==='addShot')s.shots.push(shot(96))
 else if(op==='take'){q.video=q.takes[i];q.approved=false}
 else if(op==='removeShot'){s.shots.splice(part,1);part=0}
 else if(op==='accept'){
  if(!s.image)throw Error('Chọn hình hoặc chuyển sang nhập clip có sẵn.')
  s.accepted=true
  if(index+1<d.scenes.length)index++
  else {index=0;setStep(3)}
 }else if(op==='skip'){index=0;setStep(3)}
 else if(op==='approveClip'){
  q.approved=true
  const next=shotsOf(d).find(x=>!ready(x.shot))
  if(next){index=next.i;part=next.j}
  else setStep(4)
 }else if(op==='approve'){d.approved=true;index=0;setStep(2)}
 else if(op==='fit'||op==='fitVoice'){
  if(op==='fitVoice'&&!d.confirmed)throw Error('Xác nhận thứ tự các tệp trước.')
  if(op==='fitVoice')fitVoices(d,d.voices.map(source))
  else retime(d,Math.ceil(24*d.duration))
 }else if(op==='removeMusic')d.music=null
 else if(op.startsWith('voice')){
  if(op==='voiceRemove')d.voices.splice(i,1)
  else swap(d.voices,i,op==='voiceUp'?-1:1)
  d.confirmed=false
 }else{
  if(op==='up'||op==='down')swap(d.scenes,i,op==='up'?-1:1)
  if(op==='remove')d.scenes.splice(i,1)
  if(op==='add')d.scenes.push(scene())
  if(op==='line')d.scenes[i].lines.push(line())
  d.approved=false
  index=0
 }
 await saveView()
}
async function run(fn){
 if(busy)return
 busy=true
 page.inert=true
 try{await fn()}catch(e){if(!dirty)render();report(e.message,true)}
 finally{page.inert=false;busy=false}
}
export async function start(path){
 let id=project
 if(!id){
  if(params.get('run'))id=(await api('pipeline',{op:'get',run:params.get('run')})).run.project
  else id=(await api('create',{doc:{title:'Video mới',ratio:localStorage.getItem('kh-ratio')==='16:9'?'16:9':'9:16',count:3,secs:4,audio:false,shots:[]}})).id
 }
 p={id}
 await refresh()
 const stored=sessionStorage.getItem(draft())
 if(stored){
  const backup=JSON.parse(stored)
  if(backup.rev===p.rev){
   d=backup.story;p.title=backup.title
   // Older tabs may have persisted an unsuccessful approval in sessionStorage.
   if(d.approved&&(!d.scenes.length||firstEmptyScene(d.scenes)>=0)){d.approved=false;d.step=1}
   changed()
  }
  else report('Có bản nháp khác phiên bản. Đã giữ trong tab này.',true)
 }
 const step=mapped[path]||Number(params.get('step'))
 const remembered=shotsOf(d).find(x=>x.shot.id===sessionStorage.getItem('kh-shot-'+p.id))
 if(remembered){index=remembered.i;part=remembered.j}
 if(d.approved&&steps[step-1])d.step=step
 updateURL()
 render()
 window.addEventListener('resize',revealSelection)
 events=new EventSource('./production-events/'+p.id)
 events.addEventListener('update',()=>safe(status))
 page.addEventListener('click',e=>{
  const op=e.target.closest('[data-do]')?.dataset.do
  if(op)run(()=>action(op))
 })
 page.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.key
  if(!k)return
  const value=el.type==='checkbox'?el.checked:['range','number'].includes(el.type)?Number(el.value):el.value
  const s=current()
  const section=el.closest('[data-scene]'),l=el.closest('[data-line]')
  if(k==='title')p.title=value
  else if(section){
   const a=d.scenes[section.dataset.scene]
   if(l)a.lines[l.dataset.line][k]=value
   else a[k]=value
   if(section.classList.contains('empty-scene')&&firstEmptyScene([a])===-1){
    section.classList.remove('empty-scene')
    const input=section.querySelector('[data-key=text]')
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
   }
   d.approved=false
  }else if(k==='seconds')selected().frames=Math.max(1,Math.round(+value*24))
  else if(k==='video'){selected().video=value||null;selected().approved=false}
  else if(k==='image'){s.image=value||null;s.accepted=false;for(const q of s.shots)q.approved=false}
  else if(k==='visual'||k==='motion'){
   s[k]=value
   if(k==='visual')s.accepted=false
   for(const q of s.shots)q.approved=false
  }
  else if(k.startsWith('ref:')){
   const id=k.slice(4)
   if(value&&s.refs.length>=4){el.checked=false;return report('Chọn tối đa 4 ảnh tham chiếu.',true)}
   s.refs=value?[...s.refs,id]:s.refs.filter(x=>x!==id)
  }else{
   d[k]=value
   if(k==='ratio')localStorage.setItem('kh-ratio',value)
  }
  changed()
  if(['video','image','ratio'].includes(k))render()
 })
 page.onchange=e=>{
  if(e.target.id==='role')role=e.target.value
  const kind=e.target.dataset.file
  if(kind)run(()=>addFiles(kind,[...e.target.files]))
 }
 page.ondragover=e=>{if(e.target.closest('#drop'))e.preventDefault()}
 page.ondrop=e=>{if(e.target.closest('#drop')){e.preventDefault();run(()=>addFiles('voice',[...e.dataTransfer.files]))}}
 document.addEventListener('click',e=>{
  const a=e.target.closest('a')
  if(a&&dirty&&!a.hasAttribute('download')){e.preventDefault();safe(async()=>{await flush();location.assign(a.href)})}
 })
 window.addEventListener('pagehide',()=>{clearTimeout(poll);events.close()})
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return
  events=new EventSource('./production-events/'+p.id)
  events.addEventListener('update',()=>safe(status))
  safe(status)
 })
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
}
