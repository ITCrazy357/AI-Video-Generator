import {allow,notify} from '../../common/ai-ui.js'
import {groups,kinds,find,MockImageProvider} from '../../../shared/creative.mjs'
import {defaults,states,approved,uid,limits,edit,touch,editable,key,pin,inherit,fieldsOf,timing,timeline,duration,breakdown,shot,plan,summary,estimate,assert} from '../../../shared/planning.mjs'
import {audit,differences,types,prompt,savePrompt,manifest,input,signature,frameSignature} from '../../../shared/production.mjs'
import {cameras,sketch} from '../../../shared/camera.mjs'
import {download,tc,surface,paint,thumbnail,resetThumbs,png,csv,sheets,movie} from '../../common/board-media.js'
const $=s=>document.querySelector(s),modal=$('#popup'),mobile=matchMedia('(max-width:780px)'),params=new URLSearchParams(location.search)
const clone=structuredClone,json=JSON.stringify
let id=params.get('id'),data,d,selected,rows=[],issues=[],undo=[],redo=[],timer,pending,dirty=false,counter=0,view='grid',offset=0,q='',filter='',zoom=32,head=0,playing=false,loop=false,overlay=true,speed=1,clock,token=0,exporting=false
const marked=new Set(),collapsed=new Set(),opened=new Set(['Nội dung','Thời lượng'])
const curr=()=>find(d.shots,selected)
const src=()=>data.scripts.find(x=>x.rev===d.script).script
const scene=s=>src().scenes.find(x=>x.sceneId===s.scene)
const byScene=x=>d.shots.filter(s=>s.scene===x.sceneId)
const index=()=>d.shots.indexOf(curr())
const pad=n=>String(n).padStart(3,'0')
const seconds=n=>Number((n/d.options.fps).toFixed(3))
const total=()=>rows.at(-1)?.end||0
function el(name,cls,...items){
 const x=document.createElement(name);x.className=cls;x.append(...items.filter(y=>y!=null));return x
}
const div=(c,...a)=>el('div',c,...a),row=(...a)=>div('row',...a),space=(...a)=>div('space',...a)
const title=t=>el('h2','',t),p=t=>el('p','',t),small=t=>el('small','',t),tag=t=>el('span','tag',t),label=(name,x)=>el('label','',name,x)
const fold=(name,...kids)=>el('details','',el('summary','',name),...kids)
function msg(t){
 const box=$('#toast');box.textContent=t;box.hidden=false;clearTimeout(box.timer)
 box.timer=setTimeout(()=>box.hidden=true,5200)
 if(modal.open&&$('#err'))$('#err').textContent=t
}
function fail(e){msg(e.message||e);if(dirty)$('#sync').replaceChildren('Chưa lưu • '+(e.message||e),btn('Tải nháp JSON',()=>download('Draft.json',json({project:id,...d}))),btn('Tải lại',()=>{if(confirm('Bỏ bản nháp chưa lưu và tải phiên bản trên máy chủ?')){dirty=false;location.reload()}}))}
const act=fn=>async e=>{try{await fn(e)}catch(err){fail(err)}}
function btn(name,fn,cls=''){const x=el('button',cls,name);x.onclick=act(fn);return x}
function field(value,fn,kind='text'){
 const x=el(kind==='area'?'textarea':'input','')
 if(kind!=='area')x.type=kind
 if(kind==='number')x.step='any'
 x.value=value??'';x.onchange=act(()=>fn(kind==='number'?+x.value:x.value))
 return x
}
function select(items,val,fn){
 const x=el('select','')
 for(const y of items){const [v,t]=Array.isArray(y)?y:[y,y];x.add(new Option(t,v))}
 x.value=val??'';x.onchange=act(()=>fn(x.value));return x
}
function show(t,...children){
 modal.replaceChildren(space(title(t),btn('Đóng',()=>modal.close())),div('err'),...children)
 modal.children[1].id='err'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.onclose=()=>{pause();$('#toast').hidden=true}
async function api(b,route='board'){
 const res=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:json({id,...b})})
 const j=await res.json()
 if(!res.ok){if(j.access)notify(j.access,'Storyboard');throw Error(j.error)}
 return j
}
async function ai(capability,value){
 const group=capability==='inspect'?'vision':capability==='textToImage'?'image':'text'
 if(!await allow(group,capability,{director:'AI Director',enhance:'Tối ưu prompt',inspect:'Phân tích ảnh',textToImage:'Tạo ảnh storyboard'}[capability]))return
 return api({op:'ai',capability,value})
}
function recalc(from=0){
 rows=timeline(d,rows,from);issues=audit(d,data,src(),data.latest,rows)
 head=Math.min(head,total())
}
function stage(){
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 dirty=true;counter++;$('#sync').textContent='Đang chờ lưu…'
 clearTimeout(timer);timer=setTimeout(act(flush),550)
}
async function flush(){
 clearTimeout(timer)
 if(pending)await pending
 if(!dirty||!d)return
 const n=counter,doc=d
 $('#sync').textContent='Đang lưu…'
 pending=api({op:'save',rev:data.rev,seq:data.seq,doc}).then(r=>{
  d.version=r.version;data.boards=r.boards
  if(counter===n){dirty=false;$('#sync').textContent='✓ Đã lưu v'+r.version}
  boardSelect()
 }).finally(()=>pending=null)
 await pending
 if(dirty)await flush()
}
window.onbeforeunload=e=>{if(dirty||pending){e.preventDefault();e.returnValue=true}}
function mutation(fn,{from=0,keep=false,refresh=true}={}){
 assert(!exporting,'Đang xuất, chờ hoàn tất.')
 const old=json(d)
 try{
  fn()
  if(!keep&&approved(d))d.status='REVISION_REQUESTED'
  recalc(from)
 }catch(e){d=JSON.parse(old);render();throw e}
 undo.push(old);if(undo.length>25)undo.shift();redo=[];stage()
 if(refresh)render()
}
function update(fn,s=curr(),refresh=true){
 editable(s)
 mutation(()=>{touch(s);fn(s)},{from:Math.max(0,d.shots.indexOf(s)),refresh})
}
async function travel(from,to){
 if(!from.length)return
 await flush()
 const prior=d;to.push(json(d));d=JSON.parse(from.pop());d.version=prior.version
 try{recalc();stage();await flush()}catch(e){from.push(json(d));to.pop();d=prior;dirty=false;recalc();throw e}finally{render()}
}
function boardSelect(){
 $('#productionLink').href='/video-production.html?id='+encodeURIComponent(id||'')+(d?'&board='+d.id+'&version='+d.version:'')
 const select=$('#boards');select.replaceChildren(new Option('Chọn storyboard',''))
 const seen=new Set()
 for(const r of data.boards)if(!seen.has(r.board)){
  seen.add(r.board);select.add(new Option(r.title+' · v'+r.version+(r.status==='ARCHIVED'?' • Lưu trữ':''),r.board))
 }
 select.value=d?.id||''
}
async function openBoard(board,version){
 await flush();pause()
 d=await api({op:'get',board,version})
 const newest=data.boards.find(x=>x.board===board).version
 if(version&&version!==newest){
  d.version=0;d.id=uid();d.title+=' • Từ v'+version;d.status='DRAFT';stage()
 }else $('#sync').textContent='✓ Đã tải v'+d.version
 initBoard()
}
function initBoard(){
 for(const k of ['preview','approve','export'])$('#'+k).disabled=false
 offset=0;q=filter='';marked.clear();undo=[];redo=[];head=0;selected=d.shots[0]?.id
 recalc();render()
}
async function createBoard(){
 await flush()
 data=await api({op:'list'})
 if(!data.scripts.length){show('Tạo storyboard',p('Cần bản kịch bản đã duyệt. Duyệt trong Xưởng hoặc tạo một dự án mẫu từ Thư viện tài sản.'),btn('Mở Xưởng',()=>location.assign($('#writer').href)));return}
 const opts={...defaults},form=div('pairs')
 const pick=select(data.scripts.map(x=>[x.rev,'#'+x.rev+' · '+x.script.title]),data.scripts.find(x=>x.rev===+params.get('rev'))?.rev||data.scripts[0].rev,()=>{})
 const mode=select([['local','Tự động cục bộ'],['manual','Thủ công'],['director','AI Director']],'local',()=>{})
 const name=field('',()=>{});name.placeholder='Theo tên kịch bản'
 for(const [k,t] of Object.entries({fps:'FPS',target:'Mục tiêu (giây, 0 theo kịch bản)',min:'Tối thiểu (s)',max:'Tối đa (s)',preferred:'Ưu tiên (s)',clips:'Clip hỗ trợ (s, để trống nếu linh hoạt)',pacing:'Nhịp',ratio:'Tỷ lệ, ví dụ 16:9'})){
  const fn=v=>opts[k]=v
  form.append(label(t,k==='pacing'?select(['Slow','Normal','Fast','Dynamic','Custom'],opts[k],fn):field(opts[k],fn,typeof opts[k]==='number'?'number':'text')))
 }
 const start=btn('Lập storyboard',async()=>{
  start.disabled=true
  try{
   if(mode.value==='director'){
    const mock=await ai('director')
    if(!mock)return
    opts.pacing=mock.pacing
   }
   const next=plan(data,data.scripts.find(x=>x.rev===+pick.value),opts,mode.value)
   if(name.value.trim())next.title=name.value.trim()
   d=next;initBoard();stage();await flush();modal.close()
  }finally{start.disabled=false}
 },'gold')
 show('Tạo storyboard',label('Kịch bản đã duyệt',pick),div('pairs',label('Tên bảng',name),label('Chế độ',mode)),form,p('Phân chia theo frame. Không thay đổi kịch bản. AI Director chỉ có đề xuất MOCK khi bạn bật kiểm thử.'),start)
}
function selectShot(s){
 if(!s)return
 selected=s.id;head=rows[index()]?.start||0
 if(mobile.matches)$('#side').hidden=true
 render()
}
function operation(op,i=index(),v){
 mutation(()=>{
  const result=edit(d,op,i,v);selected=result?.id
  if(result)offset=Math.floor(d.shots.indexOf(result)/12)*12
 },{from:Math.max(0,op==='move'?Math.min(i,v):op==='restore'?0:i)})
}
function add(c,i){
 const used=byScene(c).reduce((n,s)=>n+s.frames,0)
 const f=Math.max(1,Math.min(limits(d.options).hi,duration(c,d.options)-used>0?duration(c,d.options)-used:Math.round(d.options.preferred*d.options.fps)))
 const s=shot(d,c,f,data,byScene(c).length);s.status='DRAFT'
 operation('add',i??d.shots.findIndex(s=>scene(s).sceneNumber>c.sceneNumber),s)
}
function addAtEnd(c){
 const i=d.shots.findIndex(s=>scene(s).sceneNumber>c.sceneNumber)
 add(c,i<0?d.shots.length:i)
}
function side(){
 const box=$('#side'),top=box.scrollTop
 const search=field(q,()=>{});search.placeholder='Tìm shot…'
 search.oninput=()=>{q=search.value;offset=0;cards();tree()}
 const treeBox=div('')
 function tree(){
  treeBox.replaceChildren()
  for(const c of src().scenes){
   const group=byScene(c).filter(match)
   if(!group.length&&(q||filter))continue
   const det=fold('C'+c.sceneNumber+' · '+c.title+' ('+group.length+')')
   det.open=!collapsed.has(c.sceneId)
   det.ontoggle=()=>det.open?collapsed.delete(c.sceneId):collapsed.add(c.sceneId)
   for(const s of group){
    const i=d.shots.indexOf(s)
    const b=btn(pad(i+1)+'  '+s.title+(s.locked?' • Khóa':''),()=>{offset=Math.floor(d.shots.filter(match).indexOf(s)/12)*12;selectShot(s)},s===curr()?'active':'')
    draggable(b,s);det.append(b)
   }
   det.append(btn('＋ Thêm shot',()=>addAtEnd(c)));treeBox.append(det)
  }
 }
 box.replaceChildren(space(title('Phân cảnh'),btn('×',()=>box.hidden=true)),search,select([['','Mọi trạng thái'],...states],filter,v=>{filter=v;offset=0;tree();cards()}),treeBox)
 tree();box.scrollTop=top
}
function draggable(b,s){
 b.draggable=!s.locked
 b.ondragstart=e=>e.dataTransfer.setData('text/plain',s.id)
 b.ondragover=e=>e.preventDefault()
 b.ondrop=act(e=>{
  e.preventDefault();const a=find(d.shots,e.dataTransfer.getData('text/plain'))
  assert(a&&a.scene===s.scene,'Chọn Đổi cảnh để chuyển sang cảnh khác.')
  operation('move',d.shots.indexOf(a),d.shots.indexOf(s))
 })
}
function statusOf(s){return issues.some(w=>w.id===s.id&&w.msg.includes('OUTDATED'))?'OUTDATED':s.status}
const match=s=>(!filter||filter===statusOf(s))&&(s.title+' '+s.action+' '+s.scene).toLowerCase().includes(q.toLowerCase())
function cards(){
 resetThumbs()
 const area=$('#content'),items=d.shots.filter(match),grid=div(view)
 offset=Math.max(0,Math.min(offset,Math.floor((items.length-1)/12)*12))
 area.replaceChildren(grid)
 if(!items.length)area.append(div('panel',p('Chưa có shot phù hợp. Thêm thủ công từ danh sách cảnh.'),...src().scenes.slice(0,8).map(c=>btn('＋ Cảnh '+c.sceneNumber,()=>addAtEnd(c)))))
 const slice=view==='focus'?[curr()].filter(Boolean):items.slice(offset,offset+12)
 for(const s of slice){
  const i=d.shots.indexOf(s),check=el('input','');check.type='checkbox';check.checked=marked.has(s.id);check.setAttribute('aria-label','Chọn shot '+(i+1))
  check.onclick=e=>{e.stopPropagation();check.checked?marked.add(s.id):marked.delete(s.id);views()}
  const warns=issues.filter(x=>x.id===s.id)
  const box=div('card'+(s===curr()?' chosen':''),thumbnail(d,id,s),div('',space(row(check,tag('SHOT '+pad(i+1))),small(seconds(s.frames)+' s • '+tc(rows[i].start,d.options.fps))),
   el('h3','',s.title),p(s.action),small(s.camera.size+' / '+s.camera.angle),space(tag(statusOf(s)),small((s.locked?'Khóa · ':'')+(warns.length?'⚠ '+warns.length:'✓')))))
  box.tabIndex=0;box.onclick=()=>{selectShot(s);if(mobile.matches)$('#inspector').hidden=false};box.onkeydown=e=>{if(e.key==='Enter')box.click()}
  draggable(box,s);grid.append(box)
 }
 if(items.length>12&&view!=='focus')area.append(row(btn('‹ Trang trước',()=>{offset-=12;cards()}),small((offset+1)+'–'+(offset+slice.length)+' / '+items.length),btn('Trang sau ›',()=>{offset+=12;cards()})))
}
function views(){
 const toggle=k=>{const x=$(k);if(mobile.matches)$(k==='#side'?'#inspector':'#side').hidden=true;x.hidden=!x.hidden}
 $('#views').replaceChildren(space(el('h1','',d.title),tag(d.status+(d.mode==='director'?' • MOCK':''))),
 row(btn('☰ Cảnh',()=>toggle('#side')),...[['grid','Lưới'],['list','Danh sách'],['focus','Tập trung']].map(([k,t])=>btn(t,()=>{view=k;views();cards()},view===k?'active':'')),
 btn('Thuộc tính',()=>toggle('#inspector')),btn('＋ Shot',()=>addAtEnd(curr()?scene(curr()):src().scenes[0])),btn('Hàng loạt ('+marked.size+')',bulk),btn('Dự toán',costs),btn('Lịch sử',historyPanel)))
 const fatal=issues.filter(x=>['ERROR','BLOCKING'].includes(x.level)).length
 $('#issues').replaceChildren(btn('Kiểm tra liên tục · '+fatal+' lỗi / '+issues.length+' mục',report),btn('So sánh kịch bản',diffPanel))
}
function render(){
 if(!d)return
 if(!curr())selected=d.shots[0]?.id
 boardSelect();$('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 $('#stats').textContent='KB #'+d.script+'  ·  '+src().scenes.length+' cảnh  ·  '+d.shots.length+' shot  ·  '+seconds(total())+' s'
 views();side();cards();inspect();timelineUI()
}
function inspect(){
 const s=curr(),box=$('#inspector'),top=box.scrollTop
 box.replaceChildren(space(title('Thuộc tính'),btn('×',()=>box.hidden=true)))
 if(!s)return
 const t=rows[index()],c=scene(s)
 const group=(name,...kids)=>{
  const det=fold(name,...kids);det.open=opened.has(name);det.ontoggle=()=>det.open?opened.add(name):opened.delete(name);box.append(det)
 }
 function value(k,name,multi=false,object=s){
  const x=field(object[k],v=>update(()=>object[k]=v,s,false),multi?'area':'text')
  x.dataset.key=k;x.disabled=s.locked
  x.oninput=act(()=>{update(()=>object[k]=x.value,s,false);cards();views()})
  x.onchange=()=>{}
  return label(name,x)
 }
 const modify=(k,v)=>update(x=>x[k]=Math.round(v))
 box.append(space(tag('SHOT '+pad(index()+1)+' / r'+s.revision),btn(s.locked?'Mở khóa':'Khóa shot',async()=>{await flush();mutation(()=>s.locked=!s.locked);await flush()})),
 row(btn('Bố cục',designer,'gold'),btn('Prompt',()=>promptPanel()),btn('Khung ảnh',framesPanel),btn('Tài sản',assetPanel)),
 row(btn('Duyệt shot',()=>update(x=>x.status='APPROVED')),btn('Từ chối',()=>update(x=>x.status='REVISION_REQUESTED'))))
 group('Nội dung',value('title','Tên'),value('action','Hành động',true),value('purpose','Mục đích'),value('description','Mô tả hình ảnh',true),value('emotion','Cảm xúc'),value('expression','Biểu cảm'),value('pose','Tư thế'))
 group('Thời lượng',small('Cảnh '+c.duration+' s • '+d.options.fps+' FPS • '+tc(t.start,d.options.fps)+' → '+tc(t.end,d.options.fps)),
 div('pairs',label('Dùng (frame)',field(s.frames,v=>modify('frames',Math.max(1,v)),'number')),label('Dùng (giây)',field(seconds(s.frames),v=>modify('frames',Math.max(1,v*d.options.fps)),'number'))),
 label('Tạo (frame, 0 tự chọn)',field(s.generation,v=>modify('generation',Math.max(0,v)),'number')),label('Cắt đầu (frame)',field(s.trimIn,v=>modify('trimIn',Math.max(0,v)),'number')),
 small('Tạo '+seconds(t.generation)+' s • Cắt cuối '+t.trimOut+' frame'))
 const cam=div('')
 for(const [k,name] of Object.entries({size:'Cỡ cảnh',angle:'Góc máy',movement:'Chuyển động',lens:'Ống kính / tiêu cự',composition:'Bố cục'})){
  const x=s.camera[k],known=Object.hasOwn(cameras[k],x)
  const sel=select(Object.keys(cameras[k]),known?x:'Custom',v=>update(a=>a.camera[k]=v))
  sel.disabled=s.locked
  cam.append(label(name,sel),sketch(k,x),p(cameras[k][x]||x))
  if(!known||x==='Custom')cam.append(value(k,'Chỉ dẫn riêng',false,s.camera))
 }
 for(const [k,t] of Object.entries({depth:'Độ sâu trường ảnh',position:'Vị trí máy',subject:'Vị trí chủ thể',focus:'Điểm nét',axis:'Phía trục (−1 hoặc 1)',direction:'Hướng màn hình',eyeline:'Hướng nhìn',suggestion:'Gợi ý kịch bản'}))cam.append(value(k,t,false,s.camera))
 group('Máy quay và bố cục',cam)
 group('Môi trường và ánh sáng',...Object.entries({time:'Thời điểm',weather:'Thời tiết',lighting:'Ánh sáng',colors:'Bảng màu',atmosphere:'Không khí',style:'Phong cách'}).map(([k,t])=>value(k,t)))
 group('Âm thanh và liên tục',value('dialogue','Lời thoại',true),value('narration','Lời dẫn',true),value('sound','Âm thanh'),value('music','Nhạc'),value('continuity','Liên tục',true))
 group('Yêu cầu tạo clip',value('requirements','Khả năng bắt buộc',true,s.settings),value('seed','Seed nếu hỗ trợ',false,s.settings),value('notes','Ghi chú',true,s.settings),btn('Negative prompt • '+(s.settings.negative?'Bật':'Tắt'),()=>update(x=>x.settings.negative=!x.settings.negative)))
 const pick=select(src().scenes.map(y=>[y.sceneId,y.title]),s.scene,v=>{
  mutation(()=>{
   const x=curr();editable(x);touch(x);x.scene=v;x.assets=inherit(d,x,data)
   d.shots.sort((a,b)=>scene(a).sceneNumber-scene(b).sceneNumber)
  })
 })
 group('Thao tác shot',row(btn('Chèn trước',()=>add(c,index())),btn('Chèn sau',()=>add(c,index()+1)),btn('Nhân bản',()=>operation('duplicate')),btn('Tách',()=>operation('split')),btn('Gộp sau',()=>operation('merge')),
 ...[-1,1].map(n=>btn(n===1?'↓':'↑',()=>{assert(d.shots[index()+n]?.scene===s.scene,'Đã tới ranh giới cảnh.');operation('move',index(),index()+n)})),
 btn('Xóa shot',()=>operation('delete'))),label('Đổi cảnh và kế thừa lại tài sản',pick),btn('Lịch sử phiên bản',historyPanel))
 group('Tài sản và hình ảnh',...s.assets.map(a=>p(kinds[a.type]+' · '+a.name+' v'+a.version)),btn('Sửa liên kết',assetPanel),btn('Khung đầu / cuối',framesPanel))
 box.scrollTop=top
}
function mapAsset(s,a,enabled){
 if(enabled){
  const ref=pin(a,d,s,data)
  s.assets=s.assets.filter(x=>x.id!==a.id);s.assets.push(ref)
  const costume=find(data.items,ref.fields['Trang phục'])
  if(costume&&!find(s.assets,costume.id))s.assets.push(pin(costume,d,s,data))
 }else s.assets=s.assets.filter(x=>x.id!==a.id)
}
function assetPanel(){
 const s=curr(),body=div('')
 for(const a of data.items){
  const ref=find(s.assets,a.id),card=div('panel',space(title(a.name),tag(kinds[a.type]+' • v'+a.version+(a.archived?' • Lưu trữ':''))))
  const apply=fn=>{update(fn);assetPanel()}
  card.append(btn(ref?'Bỏ liên kết':'Thêm vào shot',()=>apply(x=>mapAsset(x,a,!ref))))
  if(ref){
   card.append(label('Phiên bản',select(data.history[a.id].map(v=>[v.version,'v'+v.version]),ref.version,n=>apply(x=>x.assets[x.assets.indexOf(ref)]=pin(a,d,s,data,+n)))),
    btn('Đồng bộ bản mới',()=>apply(x=>mapAsset(x,a,true))))
   const fields=fold('Ghi đè riêng shot')
   for(const k of new Set([...Object.keys(ref.fields),...Object.keys(ref.over),...({character:['Trang phục','Biểu cảm','Tư thế','Vị trí','Hướng nhìn','Kiểu tóc'],prop:['Trạng thái'],environment:['Thời tiết','Ánh sáng']}[ref.type]||[])])){
    const locked=a.locks.includes(k)||ref.locks.includes(k)
    const change=v=>update(x=>{
     if(v)ref.over[k]=v;else delete ref.over[k]
     if(k==='Trang phục'&&v&&!find(x.assets,v))mapAsset(x,find(data.items,v),true)
    })
    const ctrl=k==='Trang phục'?select([['','Kế thừa'],...data.items.filter(y=>y.type==='costume'&&!y.archived&&(!y.fields['Chủ nhân']||y.fields['Chủ nhân']===a.id)).map(y=>[y.id,y.name])],ref.over[k],change):field(ref.over[k],change)
    ctrl.disabled=locked||s.locked
    fields.append(label(k+' • '+(find(data.items,ref.fields[k])?.name||ref.fields[k]||'—')+(locked?' • Khóa':''),ctrl))
   }
   card.append(fields)
  }
  body.append(card)
 }
 show('Tài sản shot',p('Dữ liệu nguồn được ghim. Để trống để kế thừa. Đồng bộ thay các ghi đè của tài sản đã chọn.'),body.children.length?body:p('Chưa có hồ sơ. Mở Thư viện tài sản để tạo.'))
}
function choices(){
 const opts=[['','Không chọn'],['layout','Bố cục hiện tại']]
 for(const r of data.images){
  const owner=data.items.find(a=>find(a.refs,r.id))
  opts.push([r.id,(owner?owner.name+' / '+find(owner.refs,r.id).name:'Ảnh')+' · '+r.id.slice(0,7)+(r.ok?'':' • Thiếu')])
 }
 return opts
}
function framesPanel(){
 const s=curr(),grid=div('wide'),prev=d.shots[index()-1]
 for(const k of ['first','last']){
  const lock=s.frameLocks.includes(k),name=k==='first'?'Khung đầu':'Khung cuối',c=surface(d,640)
  const change=v=>{assert(!lock,'Khung đã khóa.');update(x=>{x[k]=v;if(k==='first')x.depends=null});framesPanel()}
  const sel=select(choices(),s[k],change);sel.disabled=lock||s.locked
  const box=div('panel',title(name),sel,btn(lock?'Mở khóa':'Khóa khung',async()=>{await flush();update(()=>s.frameLocks=lock?s.frameLocks.filter(x=>x!==k):[...s.frameLocks,k]);await flush();framesPanel()}))
  if(s[k]){box.append(c);paint(c,id,s,{frame:k})}else box.append(p('Chưa chọn khung.'))
  if(k==='first'&&prev?.last)box.append(btn('Nối khung cuối trước',()=>{
   assert(!lock,'Khung đã khóa.')
   if(prev.last==='layout')assert(!s.frameLocks.some(k=>s[k]==='layout')&&!s.layout.layers.some(l=>l.locked),'Bố cục đích có khóa.')
   update(x=>{x.first=prev.last;x.depends={id:prev.id,hash:frameSignature(prev,'last')};if(prev.last==='layout')x.layout=clone(prev.layout)})
   framesPanel()
  }))
  grid.append(box)
 }
 const file=el('input','');file.type='file';file.accept='image/png,image/jpeg,image/webp'
 file.onchange=act(async()=>{
  editable(s);const f=file.files[0];if(!f)return
  assert(f.size<=8388608,'Ảnh tối đa 8 MiB.')
  await flush()
  const content=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(f)})
  const r=await api({op:'upload',rev:data.rev,seq:data.seq,file:{name:f.name,data:content}})
  Object.assign(data,r.data)
  update(x=>{if(!x.refs.includes(r.image))x.refs.push(r.image)})
  framesPanel()
 })
 const list=row(...s.refs.map(r=>btn(r.slice(0,7)+' ×',()=>{update(()=>s.refs=s.refs.filter(i=>i!==r));framesPanel()})))
 const add=select(choices().filter(x=>x[0]!=='layout'),'',v=>{if(v&&!s.refs.includes(v)){update(()=>s.refs.push(v));framesPanel()}})
 const mock=div('')
 show('Khung và tham chiếu',grid,label('Tải ảnh vào danh sách tham chiếu',file),label('Thêm ảnh thư viện',add),list,
 row(btn('Lịch sử ảnh',historyPanel),btn('Tạo ảnh AI',async()=>{
  if(await ai('textToImage'))mock.replaceChildren(await new MockImageProvider().generate(prompt(d,s,scene(s),'image')))
 }),btn('Phân tích ảnh AI',()=>ai('inspect'))),mock)
}
function designer(){
 const s=curr(),work=clone(s),l=work.layout,c=surface(d),box=div(''),tools=div(''),options=clone(d.options)
 c.id='designer'
 let chosen=l.layers.at(-1),drag=false
 const draw=()=>paint(c,id,work,{design:true,selected:chosen?.id})
 function controls(){
  tools.replaceChildren()
  const selectLayer=select(l.layers.map(x=>[x.id,x.name]),chosen?.id,v=>{chosen=find(l.layers,v);controls()})
  if(chosen){
   const z=chosen
   tools.append(row(selectLayer,btn(z.locked?'Mở khóa':'Khóa lớp',()=>{z.locked=!z.locked;controls()})))
   if(!z.locked){
    const settings=div('pairs')
    for(const [k,t] of Object.entries({scale:'Cỡ (0.05–3)',angle:'Xoay °',look:'Hướng nhìn °',move:'Di chuyển °'})){
     const f=field(z[k],v=>{z[k]=k==='scale'?Math.max(.05,Math.min(3,+v)):(v===''?'':+v);draw()},'number')
     if(k==='look'||k==='move')f.onchange=()=>{z[k]=f.value===''?'':+f.value;draw()}
     settings.append(label(t,f))
    }
    tools.append(settings,row(...[-1,1].map(n=>btn(n<0?'Lùi lớp':'Tiến lớp',()=>{
     const i=l.layers.indexOf(z);l.layers.splice(i,1);l.layers.splice(Math.max(0,i+n),0,z);draw()
    })),btn('Bỏ lớp',()=>{l.layers=l.layers.filter(x=>x!==z);chosen=l.layers.at(-1);controls()})))
   }
  }
  draw()
 }
 const candidates=data.items.filter(a=>['character','prop'].includes(a.type)&&!a.archived)
 const pick=select([['','Chọn chủ thể'],...candidates.map(a=>[a.id,a.name])],'',()=>{})
 const custom=field(options.ratio,v=>{options.ratio=v;limits(options);const size=surface({options});c.width=size.width;c.height=size.height;draw()})
 const aspects=select(['16:9','9:16','1:1','4:5','21:9','Custom'],options.ratio,v=>{if(v!=='Custom'){custom.value=v;custom.onchange()}else custom.focus()})
 box.append(row(aspects,custom,btn('Lưới',()=>{l.grid=!l.grid;draw()}),btn('Vùng phụ đề',()=>{l.safe=!l.safe;draw()})),c)
 const pos=e=>{const r=c.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]}
 c.onpointerdown=e=>{
  const [x,y]=pos(e)
  const target=[...l.layers].reverse().find(a=>Math.hypot((a.x-x)*c.width,(a.y-y)*c.height)<a.scale*Math.min(c.width,c.height)*.56)
  if(target){chosen=target;drag=!chosen.locked;c.setPointerCapture(e.pointerId);controls()}
 }
 c.onpointermove=e=>{if(drag){[chosen.x,chosen.y]=pos(e);draw()}}
 c.onpointerup=c.onpointercancel=()=>drag=false
 show('Phác thảo bố cục',div('wide',box,div('',label('Nền',select(choices().filter(x=>x[0]!=='layout'),l.background,v=>{l.background=v;draw()})),row(pick,btn('Thêm lớp',()=>{
  const a=find(candidates,pick.value);assert(a,'Chọn chủ thể.')
  chosen={asset:a.id,id:uid(),name:a.name,x:.5,y:.5,angle:0,scale:.5,locked:false,look:'',move:'',image:a.refs[0]?.id||''}
  l.layers.push(chosen);controls()
 })),tools,p('Kéo để đặt vị trí. Vàng chỉ hướng nhìn, xanh chỉ di chuyển. Tỷ lệ dùng chung khi xuất bảng.'))),
 row(btn('Xuất phác thảo PNG',async()=>{await draw();download('Layout.png',await png(c))}),btn('Lưu bố cục',()=>{
  limits(options)
  assert(!s.frameLocks.some(k=>s[k]==='layout'),'Khung dùng bố cục đã khóa.')
  assert(options.ratio===d.options.ratio||!d.shots.some(x=>x.locked),'Không đổi tỷ lệ khi bảng có shot khóa.')
  update(x=>{x.layout=l;d.options=options;for(const a of l.layers)if(!find(x.assets,a.asset))mapAsset(x,find(data.items,a.asset),true)})
  modal.close()
 },'gold')))
 controls()
}
function promptPanel(type='combined'){
 const s=curr(),source=scene(s),fresh=prompt(d,s,source,type),old=s.prompts[type],v=old||fresh
 const choice=select(Object.entries(types),type,k=>promptPanel(k))
 const kind=select([['neutral','Trung lập'],['custom','Tự viết'],['en','Bản tiếng Anh tự cung cấp'],['adapter','Theo model • tự nhập'],['mock','AI • MOCK']],v.kind,()=>{})
 const text=field(v.text,()=>{},'area');text.rows=10;text.disabled=!!v.locked||s.locked
 const length=small(v.text.length+' ký tự')
 text.oninput=()=>{length.textContent=text.value.length+' ký tự';if(kind.value==='neutral')kind.value='custom'}
 const hist=fold('Lịch sử prompt',...(v.history||[]).map(h=>fold('v'+h.version+' · '+h.kind,el('pre','',h.text))))
 const save=(custom,k)=>{update(()=>savePrompt(d,s,source,type,custom,k));promptPanel(type)}
 show('Prompt sản xuất',row(choice,kind,tag('v'+(v.version||0)),length),
 old&&old.source!==fresh.source?div('warn','Metadata đã thay đổi. Kiểm tra trước khi tạo lại.'):null,
 ...issues.filter(w=>w.id===s.id&&w.level!=='INFO').map(w=>small(w.msg+' · ')),text,
 row(btn('Lưu phiên bản',()=>save(text.value,kind.value),'gold'),btn('Tạo lại',()=>{assert(!v.locked,'Prompt đã khóa.');text.value=fresh.text;kind.value='neutral';length.textContent=text.value.length+' ký tự'}),
 btn(v.locked?'Mở khóa':'Khóa prompt',async()=>{
  await flush();update(()=>{if(!old||(!v.locked&&(text.value!==old.text||kind.value!==old.kind)))savePrompt(d,s,source,type,text.value,kind.value);s.prompts[type].locked=!v.locked});await flush();promptPanel(type)
 }),btn('Sao chép',()=>navigator.clipboard.writeText(text.value)),btn('Xuất TXT',()=>download(type+'.txt',text.value)),
 btn('Tối ưu bằng AI',async()=>{assert(!v.locked&&!s.locked,'Prompt đã khóa.');const r=await ai('enhance',text.value);if(r){text.value=r.text;kind.value='mock';length.textContent=text.value.length+' ký tự'}})),
 hist,fold('Nguồn dữ liệu hiện tại',el('pre','',JSON.stringify(input(d,s,source),null,2))))
}
function bulk(){
 const chosen=d.shots.filter(x=>marked.has(x.id)&&!x.locked)
 const choice=select([['size','Cỡ cảnh'],['movement','Chuyển động'],['lighting','Ánh sáng'],['style','Phong cách'],['frames','Thời lượng (frame)'],['asset','Thêm tài sản'],['notes','Ghi chú prompt'],['status','Trạng thái']], 'size',setup)
 let ctrl
 const area=div('')
 function setup(){
  const k=choice.value
  const list=cameras[k]?Object.keys(cameras[k]):k==='asset'?data.items.filter(x=>!x.archived).map(x=>[x.id,x.name]):k==='status'?['DRAFT','IN_REVIEW','APPROVED','REVISION_REQUESTED']:null
  ctrl=list?select(list,Array.isArray(list[0])?list[0][0]:list[0],()=>{}):field('',()=>{},k==='frames'?'number':'text')
  area.replaceChildren(label('Giá trị',ctrl))
 }
 setup()
 show('Chỉnh sửa hàng loạt',p(chosen.length+' shot có thể sửa. Tự bỏ qua shot đã khóa.'),row(btn('Chọn tất cả theo bộ lọc',()=>{d.shots.filter(match).forEach(x=>marked.add(x.id));render();bulk()}),btn('Bỏ chọn',()=>{marked.clear();render();bulk()})),choice,area,btn('Áp dụng',()=>{
  assert(chosen.length,'Chọn ít nhất một shot chưa khóa.')
  mutation(()=>{for(const s of chosen){
   const k=choice.value,v=ctrl.value;touch(s)
   if(k==='asset')mapAsset(s,find(data.items,v),true)
   else if(k==='notes')s.settings.notes=v
   else if(k==='frames'){assert(+v>0&&Number.isInteger(+v));s.frames=+v}
   else if(cameras[k])s.camera[k]=v
   else s[k]=v
  }});modal.close()
 },'gold'))
}
function report(){
 const box=div('')
 for(const w of issues){
  const s=find(d.shots,w.id)
  box.append(div('panel',row(tag(w.level),s?btn('Shot '+pad(d.shots.indexOf(s)+1),()=>{selectShot(s);modal.close()}):null,w.msg),p(w.detail),
  w.intent?btn('Xác nhận có chủ đích',()=>{update(()=>s.intent.push(w.code));report()}):null))
 }
 show('Liên tục • metadata',p('Chỉ kiểm tra dữ liệu và liên kết. Không đánh giá độ giống hình ảnh.'),box.children.length?box:p('Không có cảnh báo.'))
}
function diffPanel(){
 const latest=data.latest,changed=differences(src(),latest),next=data.scripts[0]
 const list=changed.map(x=>fold('Cảnh '+x.id,div('wide',el('pre','',JSON.stringify(x.before||'Mới',null,2)),el('pre','',JSON.stringify(x.after||'Đã bỏ',null,2)))))
 show('So sánh kịch bản',p('Bản nguồn #'+d.script+' • '+changed.length+' cảnh thay đổi. Cập nhật tạo bảng mới, giữ bảng cũ.'),...list,
 btn('Đọc lại dữ liệu dự án',async()=>{await flush();data=await api({op:'list'});recalc();render();diffPanel()}),
 btn('Lập lại các cảnh thay đổi từ bản duyệt #'+next.rev,async()=>{
  await flush()
  assert(next.rev!==d.script&&json(next.script)===json(latest),'Cần duyệt bản thay đổi trước.')
  const copy=clone(d)
  copy.id=uid();copy.version=0;copy.script=next.rev;copy.status='DRAFT';copy.title+=' • #'+next.rev
  assert(!d.shots.some(s=>s.locked&&changed.some(x=>x.id===s.scene)),'Cảnh thay đổi có shot khóa. Hãy xử lý trước.')
  copy.shots=next.script.scenes.flatMap(c=>changed.some(x=>x.id===c.sceneId)?breakdown(copy,c,data):copy.shots.filter(s=>s.scene===c.sceneId))
  d=copy;initBoard();stage();await flush();modal.close()
 }))
}
function approval(){
 const approve=async scope=>{
  await flush()
  data=await api({op:'list'})
  recalc();views();cards()
  const selectedShots=scope==='scene'?byScene(scene(curr())):d.shots
  assert(selectedShots.length&&!selectedShots.some(x=>x.locked&&!approved(x)),'Chưa có shot hoặc có shot khóa chưa duyệt.')
  if(scope!=='scene')assert(!issues.some(x=>['ERROR','BLOCKING'].includes(x.level)||x.msg.startsWith('Prompt cũ')),'Xử lý lỗi và prompt cũ trước khi duyệt.')
  mutation(()=>{
   for(const x of selectedShots)if(!x.locked){touch(x);x.status='APPROVED'}
   d.status=scope==='scene'?'IN_REVIEW':scope
  },{keep:true})
  await flush();modal.close()
 }
 show('Duyệt nội dung',p('Duyệt nội dung không cấp quyền gọi provider. Cần xử lý lỗi và xem cảnh báo.'),row(btn('Kiểm tra',report),btn('Duyệt cảnh hiện tại',()=>approve('scene')),btn('Duyệt toàn bảng',()=>approve('APPROVED'),'gold'),btn('Sẵn sàng sản xuất',()=>approve('READY_FOR_GENERATION'))),
 row(...['DRAFT','IN_REVIEW','REVISION_REQUESTED','ARCHIVED'].map(k=>btn(k,()=>{mutation(()=>d.status=k,{keep:true});modal.close()}))))
}
async function historyPanel(){
 await flush()
 const list=div('')
 for(const r of data.boards.filter(x=>x.board===d.id)){
  list.append(div('panel',space(title('v'+r.version+' · '+r.status),small(new Date(r.created).toLocaleString('vi'))),
  row(btn('Xem shot và ảnh',async e=>{
   const doc=await api({op:'get',board:r.board,version:r.version})
   const x=find(doc.shots,selected)
   const box=div('grid')
   if(x)for(const k of ['first','last'])box.append(await paint(surface(doc,420),id,x,{frame:k,label:k+' · '+(x[k]||'chưa gán')}))
   e.target.parentNode.after(box,fold('Dữ liệu shot',el('pre','',JSON.stringify(x||'Chưa có',null,2))))
  }),btn('Mở bản này',async()=>{await openBoard(r.board,r.version);modal.close()}))))
 }
 show('Lịch sử và phục hồi',p('Mở phiên bản cũ tạo nhánh mới. Các mốc trước luôn được giữ.'),label('Tên storyboard',field(d.title,v=>{assert(v.trim(),'Cần tên.');mutation(()=>d.title=v)})),
 fold('Shot đã xóa · '+d.trash.length,...d.trash.map((x,i)=>btn('Phục hồi '+x.title,()=>{operation('restore',i);modal.close()}))),list)
}
function costs(){
 const a=summary(d,rows),c={unit:'second',video:'',image:'',tokens:'',name:'Phương án '+(d.prices.length+1)}
 const money=x=>x===null?'Chưa xác định':x.toFixed(5)+' USD'
 const line=x=>{const z=estimate(a,x);return div('panel',title(x.name+' • '+x.unit),p('Ảnh '+money(z.image)+' • Video '+money(z.video)),tag('Tổng '+money(z.total)))}
 const preview=div(''),refresh=()=>preview.replaceChildren(line(c))
 refresh()
 show('Dự toán cục bộ',p(src().scenes.length+' cảnh · '+a.shots+' shot · '+a.refs+' ảnh tham chiếu · '+a.first+' khung đầu và '+a.last+' khung cuối còn thiếu · '+a.requests+' yêu cầu dự kiến'),
 p('Dùng '+a.seconds.toFixed(3)+' s · Tạo '+a.generation.toFixed(3)+' s · Cắt '+a.trim.toFixed(3)+' s'),
 div('pairs',label('Tên cấu hình',field(c.name,v=>{c.name=v;refresh()})),label('Đơn vị video',select([['second','Giây'],['generation','Lượt tạo'],['token','Token'],['local','Xử lý cục bộ trọn gói']],c.unit,v=>{c.unit=v;refresh()})),
 ...[['video','USD / đơn vị video'],['image','USD / ảnh'],['tokens','Số token dự kiến']].map(([k,t])=>{const x=field('',()=>{},'number');x.oninput=()=>{c[k]=x.value;refresh()};return label(t,x)})),
 preview,btn('Lưu để so sánh',()=>{mutation(()=>d.prices.push(c),{keep:true});costs()}),...d.prices.map(line))
}
function exportPanel(){
 const info=div('')
 const run=fn=>async()=>{
  assert(!exporting&&d.shots.length,'Cần có shot và hoàn tất lần xuất trước.')
  await flush();exporting=true
  try{
   const copy=clone(d)
   data=await api({op:'list'})
   recalc();views();cards()
   await fn(copy,t=>info.replaceChildren(p(t)))
  }finally{exporting=false}
 }
 const buttons=row(btn('Storyboard JSON',run(x=>download('Storyboard.json',json({project:id,...x})))),btn('Production Manifest',run(x=>download('Production-Manifest.json',JSON.stringify(manifest(x,data,src(),data.latest),null,2))),'gold'),
 btn('Shot List CSV',run(x=>download('Shot-List.csv',csv(x)))),btn('Storyboard PDF',run((x,f)=>sheets(x,id,true,f))),btn('Storyboard PNG',run((x,f)=>sheets(x,id,false,f))),
 btn('Animatic MP4',run(async(x,f)=>{
  const r=await movie(x,id,api,f),link=el('a','','Tải Animatic MP4');link.href='/'+r.path;link.download='Animatic.mp4'
  info.replaceChildren(p('Đã kiểm tra '+r.width+' × '+r.height+' · '+r.fps+' FPS · '+r.frames+' frame · '+r.seconds+' s'),link)
 })))
 show('Xuất bản tiền kỳ',p('Tạo tệp cục bộ. PDF và PNG chia 6 shot mỗi trang. MP4 là bản phác thảo không âm thanh, có nhãn xem trước.'),buttons,info)
}
let rendered=''
function pause(){playing=false;cancelAnimationFrame(token);for(const x of document.querySelectorAll('.play'))x.textContent='▶'}
function seek(t,force=false){
 head=Math.max(0,Math.min(total(),Math.floor(t)))
 const i=rows.findIndex(x=>head<x.end),s=d.shots[i<0?d.shots.length-1:i]
 for(const x of document.querySelectorAll('.time'))x.textContent=tc(head,d.options.fps)+' / '+tc(total(),d.options.fps)
 for(const x of document.querySelectorAll('.seek'))x.value=head
 if(!s)return
 if(rendered!==s.id||force){
  rendered=s.id
  const screen=$('#screen')
  if(screen&&modal.open){
   const name=scene(s).title+'  /  '+s.title
   paint(screen,id,s,{label:overlay?'ANIMATIC • '+name:'ANIMATIC',subtitle:overlay?joinSpeech(s):''})
   $('#speech').textContent=overlay?name+' • '+joinSpeech(s):''
  }
  for(const b of document.querySelectorAll('.track button'))b.classList.toggle('active',b.dataset.id===s.id)
 }
}
const joinSpeech=s=>[s.dialogue,s.narration].filter(Boolean).join(' · ')
function play(){
 if(playing){pause();return}
 if(head>=total())head=0
 playing=true;clock=performance.now()-head*1000/d.options.fps/speed
 for(const x of document.querySelectorAll('.play'))x.textContent='Ⅱ'
 function tick(){
  if(!playing)return
  seek((performance.now()-clock)*speed*d.options.fps/1000)
  if(head>=total()){if(!loop)return pause();clock=performance.now()}
  token=requestAnimationFrame(tick)
 }
 tick()
}
function controls(){
 const range=el('input','seek');range.type='range';range.min=0;range.max=total();range.value=head;range.setAttribute('aria-label','Vị trí phát')
 range.oninput=()=>{pause();seek(+range.value)}
 const skip=n=>{pause();const i=rows.findIndex(x=>x.end>head)
  const j=Math.max(0,Math.min(rows.length-1,(i<0?rows.length:i)+n))
  if(!modal.open&&d.shots.length)selectShot(d.shots[j]);seek(rows[j]?.start||0)}
 return row(btn('‹',()=>skip(-1)),btn('▶',()=>modal.open?play():preview(),'play'),btn('■',()=>{pause();seek(0)}),btn('›',()=>skip(1)),el('small','time',tc(head,d.options.fps)+' / '+tc(total(),d.options.fps)),range)
}
function preview(){
 assert(d.shots.length,'Chưa có shot.')
 pause()
 const c=surface(d,1200);c.id='screen'
 const text=p('');text.id='speech'
 show('Animatic • Xem trước',c,text,controls(),row(select([.5,.75,1,1.5,2].map(x=>[x,x+'×']),speed,v=>{pause();speed=+v}),
 btn('Lặp',e=>{loop=!loop;e.target.classList.toggle('active',loop)},loop?'active':''),btn('Thông tin',()=>{overlay=!overlay;seek(head,true)}),btn('Toàn màn hình',()=>document.fullscreenElement?document.exitFullscreen():modal.requestFullscreen())))
 seek(head,true);play()
}
function timelineUI(){
 const track=div('track'),ctrl=controls()
 ctrl.append(btn('−',()=>{zoom=Math.max(3,zoom-5);timelineUI()}),btn('＋',()=>{zoom+=5;timelineUI()}))
 for(const [i,s] of d.shots.entries()){
  const b=btn(pad(i+1)+'  /  '+seconds(s.frames)+'s',()=>{pause();selectShot(s);seek(rows[i].start,true)})
  b.dataset.id=s.id;b.style.width=Math.max(34,s.frames*zoom/d.options.fps)+'px';track.append(b)
 }
 const x=$('.track')?.scrollLeft||0
 $('#timeline').replaceChildren(ctrl,track);track.scrollLeft=x;seek(head,true)
}
function drawers(){$('#side').hidden=$('#inspector').hidden=mobile.matches}
mobile.onchange=drawers;drawers()
async function boot(){
 const projects=(await api({},'list')).filter(p=>p.status==='ACTIVE')
 if(!projects.some(p=>p.id===id))id=projects[0]?.id
 for(const p of projects)$('#projects').add(new Option(p.title,p.id))
 $('#projects').value=id||'';$('#projects').onchange=act(async()=>{await flush();location.assign('/storyboard.html?id='+$('#projects').value)})
 $('#writer').href=id?'/studio.html?id='+id:'/'
 $('#productionLink').href='/video-production.html'+(id?'?id='+id:'')
 $('#library').href='/library.html'+(id?'?id='+id:'')
 $('#new').onclick=act(createBoard)
 $('#undo').onclick=act(()=>travel(undo,redo));$('#redo').onclick=act(()=>travel(redo,undo))
 $('#preview').onclick=act(preview);$('#approve').onclick=act(approval);$('#export').onclick=act(exportPanel)
 $('#boards').onchange=act(e=>e.target.value&&openBoard(e.target.value))
 if(id)data=await api({op:'list'})
 if(data?.boards.length){
  const match=data.boards.find(row=>row.board===params.get('board'))
  await openBoard(match?.board||data.boards[0].board)
  const focused=find(d.shots,params.get('shot'));if(focused)selectShot(focused)
  return
 }
 for(const k of ['preview','approve','export','undo','redo'])$('#'+k).disabled=true
 $('#new').disabled=!id;$('#sync').textContent='Chưa có storyboard'
 $('#content').append(div('panel',tag('01  /  TIỀN KỲ'),el('h1','','Từ kịch bản đến cú máy'),p('Bắt đầu với bản đã duyệt. Lập shot thủ công hoặc chia theo nhịp và thời lượng, không cần kết nối AI.'),
 row(id?btn('Tạo storyboard',createBoard,'gold'):null,btn('Dự án mẫu',()=>location.assign('/library.html#samples')))))
}
boot().catch(fail)
