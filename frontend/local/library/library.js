import {allow,access,workspaceProfile} from '../../common/ai-ui.js'
import {kinds,groups,presets,views,related,blank,norm,find,context,linkFor,effective,analyze,audit,purposes,buildPrompt,MockImageProvider} from '../../../shared/creative.mjs'
const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog'),params=new URLSearchParams(location.search)
let id=params.get('id'),data,version,scene,page='home',q='',filter='active',list=false,draft,timer,dirty=false,pending,results=[],generation=0
const modules={home:'Tổng quan',...kinds,images:'Ảnh tham chiếu',mapping:'Liên kết phân cảnh',audit:'Tính nhất quán',prompts:'Prompt hình ảnh',samples:'Dự án mẫu'}
let portfolioMode
const paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-3q8-9 16 0v3','M8 3l-6 4 3 5 2-1v10h10V11l2 1 3-5-6-4q-4 6-8 0z','M2 20l7-15 5 10 3-6 5 11z','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10','M12 2a10 10 0 1 0 0 20q4 0 2-4t4-4Q27 7 12 2zM7 10h1m3-4h1m4 3h1','M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h2','M3 4h18v16H3zM3 9h18M9 9v11','M4 12l6 6L21 5','M3 21l4-1L21 6l-3-3L4 17zM15 6l3 3','M3 5h8l2 3h8v12H3z']
function el(tag,cls,...children){const x=document.createElement(tag);x.className=cls;x.append(...children.filter(v=>v!=null));return x}
const div=(cls,...kids)=>el('div',cls,...kids),row=(...x)=>div('row',...x),panel=(...x)=>div('panel',...x)
const heading=t=>el('h2','',t),note=t=>el('p','',t),tag=t=>el('span','tag',t),label=(t,x)=>el('label','',t,x)
function error(e){
 const box=$('[role=alert]');(modal.open?modal:document.body).append(box);box.hidden=false;box.textContent=e.message||e
 box.onclick=()=>box.hidden=true;$('#status').textContent='Chưa lưu • kiểm tra lỗi'
}
function act(fn){return async e=>{try{await fn(e)}catch(err){error(err)}}}
function btn(t,fn,cls=''){const b=el('button',cls,t);b.onclick=act(fn);return b}
function input(value,fn,multi=false){
 const x=el(multi?'textarea':'input','');x.value=value||'';x.oninput=()=>fn(x.value);return x
}
function select(pairs,value,fn){
 const x=el('select','')
 for(const v of pairs){const [k,t]=Array.isArray(v)?v:[v,v];x.add(new Option(t,k))}
 x.value=value??'';x.onchange=act(()=>fn(x.value));return x
}
function fold(t,...kids){return el('details','',el('summary','',t),...kids)}
function saveFile(name,data){
 const a=el('a','');a.download=name;a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function show(title,...kids){
 document.body.append($('[role=alert]'));$('[role=alert]').hidden=true
 modal.replaceChildren(div('bar',heading(title),Object.assign(el('small',''),{id:'sync'}),btn('Đóng',close)),...kids)
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
async function close(){await flush();modal.close();draft=null;render()}
modal.oncancel=e=>{e.preventDefault();act(close)()}
async function api(route,b){
 const r=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
 const j=await r.json();if(!r.ok)throw Error(j.error);return j
}
const status=t=>{$('#status').textContent=t;if($('#sync'))$('#sync').textContent=t}
async function write(item,extra={}){
 status('Đang lưu…')
 const d=await api('library',{id,rev:data.rev,seq:data.seq,item,op:'save',...extra})
 data=d;status('✓ Đã lưu · '+d.seq)
 return find(d.items,item.id)
}
function changed(){
 dirty=true;generation++;status('Đang chỉnh sửa…');clearTimeout(timer)
 timer=setTimeout(act(flush),650)
}
async function flush(){
 clearTimeout(timer)
 if(pending)await pending
 if(!dirty||!draft)return
 const n=generation,a=draft
 pending=write(a).then(saved=>{
  a.version=saved.version
  if(n===generation)dirty=false
 }).finally(()=>pending=null)
 await pending
 if(dirty)await flush()
}
window.onbeforeunload=e=>{if(dirty||pending){e.preventDefault();e.returnValue=''}}
function go(p){page=p;filter='active';q='';location.hash=p;render();window.scrollTo(0,0)}
function chooseVersion(v){
 version=data.scripts.find(x=>x.rev===+v)||data.scripts[0];scene=version?.script.scenes[0];results=[]
}
const key=()=>scene?context(version.rev,scene):{}
const versionPicker=()=>select(data.scripts.map(x=>[x.rev,'Bản duyệt #'+x.rev+' · '+x.script.title]),version?.rev,v=>{chooseVersion(v);render()})
const scenePicker=()=>select((version?.script.scenes||[]).map(s=>[s.sceneId,'Cảnh '+s.sceneNumber+' · '+s.title]),scene?.sceneId,v=>{scene=version.script.scenes.find(s=>s.sceneId===v);render()})
const options=(type,exclude)=>data.items.filter(a=>a.type===type&&!a.archived&&a.id!==exclude).map(a=>[a.id,a.name+' · '+a.id.slice(0,5)])
const url=r=>'./reference/'+id+'/'+r.id
function thumb(a,r=a.refs[0]){
 if(!r)return div('thumb empty',a.name.slice(0,2).toUpperCase(),el('small','','Chưa có ảnh'))
 if(!find(data.images,r.id)?.ok)return div('thumb warn','Ảnh thiếu hoặc hỏng')
 const img=el('img','');img.src=url(r);img.alt=r.name;img.loading='lazy'
 const box=el('button','thumb',img);box.type='button';box.setAttribute('aria-label','Xem ảnh '+r.name);box.onclick=()=>{
  const preview=el('dialog',''),large=el('img','');large.src=img.src;large.alt=r.name
  preview.setAttribute('aria-label','Ảnh tham chiếu '+r.name)
  preview.append(row(btn('Đóng',()=>preview.close()),r.name),large);document.body.append(preview);preview.onclose=()=>preview.remove();preview.showModal()
 };return box
}
function card(a){
 return div('card',thumb(a),tag(kinds[a.type]+' · v'+a.version),el('h3','',a.name),note(a.links.length+' cảnh · '+a.refs.length+' ảnh'+(a.archived?' · Lưu trữ':'')),row(btn('Mở hồ sơ',()=>inspect(a)),btn('Prompt',()=>prompts(a))))
}
function render(){
 main.replaceChildren();$('#assetNav').replaceChildren()
 Object.entries(modules).forEach(([k,t],i)=>{
  const b=btn(t,()=>go(k),page===k?'on':'')
  b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>')
  $('#assetNav').append(b)
 })
 const active=$('#assetNav .on');if(active)$('#assetNav').scrollLeft=Math.max(0,active.offsetLeft-22)
 main.append(div('bar',el('h1','',modules[page])))
 if(kinds[page])gallery()
 else ({home,images:references,mapping,audit:checks,prompts:()=>prompts(),samples})[page]()
}
function home(){
 main.append(div('hero',heading(data.title),note('Hồ sơ sản xuất · '+data.items.filter(a=>!a.archived).length+' tài sản · '+data.images.length+' tệp ảnh'),
 row(btn('Xem liên kết cảnh',()=>go('mapping'),'action'),portfolioMode==='official'?null:btn('Mở dự án mẫu',()=>go('samples')))))
 const grid=div('grid')
 for(const [k,t] of Object.entries(kinds)){
  const count=data.items.filter(x=>!x.archived&&x.type===k).length
  grid.append(div('card',div('count',count),btn(t+' →',()=>go(k))))
 }
 const timeline=el('a','kh-btn','Video và âm thanh trong Timeline');timeline.href='./timeline.html?id='+id
 main.append(grid,row(timeline))
 const section=panel(heading('Phân tích kịch bản'),note('Trích xuất nhân vật và địa điểm từ dữ liệu của bản duyệt.'))
 const textCapability={op:'check',group:'text',capability:'direction'}
 const extract=mock=>{results=analyze(version,mock?undefined:null);render()}
 if(version)section.append(row(versionPicker(),portfolioMode?btn('Trích xuất từ kịch bản',()=>extract(false),'action'):
  btn('Phân tích',async()=>extract((await access(textCapability)).state==='MOCK'),'action'),
  portfolioMode?btn('Gợi ý tài sản bằng AI',async()=>{if((await allow('text','direction','Gợi ý tài sản'))?.state==='MOCK')extract(true)}):null))
 else section.append(note('Chưa có bản duyệt. Bạn vẫn có thể tự tạo tài sản.'),btn('Mở xưởng biên kịch',()=>location.assign('./studio.html?id='+id)))
 section.lastElementChild.dataset.demoFocus='assets'
 for(const a of results){
  const matches=data.items.filter(x=>x.type===a.type),dup=matches.find(x=>norm(x.name)===norm(a.name))
  const target=select(options(a.type),dup?.id||matches[0]?.id,()=>{})
  const remove=()=>{results=results.filter(x=>x!==a);render()}
  const item=panel(tag(kinds[a.type]),heading(a.name),note(a.links.length+' cảnh'),fold('Thuộc tính và cảnh',el('pre','',JSON.stringify({fields:a.fields,links:a.links},null,2))))
  if(dup)item.append(div('warn','Trùng tên với '+dup.id.slice(0,8)))
  item.append(row(btn('Chấp nhận',async()=>{await write(a);remove()},'action'),btn('Sửa đề xuất',()=>inspect(a,true)),btn('Từ chối',remove),
   btn('Tách',()=>{const other=structuredClone(a);other.id=crypto.randomUUID();other.name+=' • 2';other.links=a.links.splice(Math.ceil(a.links.length/2));results.push(other);render()})))
  if(matches.length)item.append(row(target,btn('Gộp cảnh vào hồ sơ',async()=>{
   const old=structuredClone(find(data.items,target.value));if(!old)throw Error('Chọn hồ sơ đang hoạt động.')
   old.links.push(...a.links.filter(l=>!linkFor(old,l)))
   if(old.type==='character'&&old.name!==a.name&&!old.locks.includes('Bí danh'))old.fields['Bí danh']=[old.fields['Bí danh'],a.name].filter(Boolean).join(', ')
   await write(old);remove()
  })))
  section.append(item)
 }
 main.append(section)
 if(data.items.length)main.append(heading('Hồ sơ gần đây'),div('grid',...data.items.slice(-4).reverse().map(card)))
}
async function reuse(){
 const choices=[...$('#projects').options].filter(x=>x.value!==id).map(x=>[x.value,x.text])
 const body=div('')
 async function populate(from){
  const source=await api('library',{id:from,op:'get'})
  const profiles=source.items.filter(a=>a.type===page&&!a.archived)
  body.replaceChildren(...profiles.map(a=>row(a.name,tag(a.refs.length+' ảnh'),btn('Sao chép',async()=>{
   data=await api('library',{id,rev:data.rev,seq:data.seq,op:'reuse',from,profile:a.id,version:a.version})
   status('✓ Đã sao chép');await close()
  }))))
  if(!profiles.length)body.append(note('Chưa có hồ sơ loại này.'))
 }
 show('Dùng lại từ dự án khác',note('Sao chép thuộc tính, khóa và tệp ảnh. Các liên kết nội bộ được bỏ để gán lại.'),
 choices.length?select(choices,choices[0][0],populate):note('Chưa có dự án khác.'),body)
 if(choices.length)await populate(choices[0][0])
}
function gallery(){
 const area=div('grid')
 function refresh(){
  const items=data.items.filter(a=>a.type===page&&(filter==='all'||a.archived===(filter==='archive'))&&norm(a.name+' '+Object.values(a.fields).join(' ')).includes(norm(q)))
  area.className=list?'list':'grid'
  area.replaceChildren(...items.map(card));if(!items.length)area.append(panel('Chưa có hồ sơ phù hợp.'))
 }
 const search=input(q,v=>{q=v;refresh()});search.placeholder='Tìm theo tên, thuộc tính…'
 const file=el('input','');file.type='file';file.accept='.json';file.hidden=true
 file.onchange=act(async()=>{
  const raw=JSON.parse(await file.files[0].text());if(raw.type!==page||!raw.fields)throw Error('Sai loại hồ sơ.')
  const a=blank(page,raw.name)
  a.fields=Object.fromEntries(Object.entries(raw.fields).filter(([k])=>!Object.hasOwn(related,k)))
  a.locks=(raw.locks||[]).filter(k=>Object.hasOwn(a.fields,k));await write(a);render()
 })
 main.append(row(search,select([['active','Đang dùng'],['archive','Lưu trữ'],['all','Tất cả']],filter,v=>{filter=v;refresh()}),
 btn(list?'Lưới':'Danh sách',()=>{list=!list;render()}),file,btn('Dùng lại',reuse),btn('Nhập JSON',()=>file.click()),btn('＋ Tạo hồ sơ',()=>inspect(blank(page,'',version?.rev||null)),'action')),area)
 refresh()
}
function control(a,k,value,fn){
 let opts
 if(Object.hasOwn(related,k))opts=options(related[k],a.id)
 if(k==='Preset')opts=presets
 if(k==='Trong hoặc ngoài')opts=['Trong nhà','Ngoài trời','Kết hợp']
 if(opts)return select([['','—'],...opts],value,fn)
 return input(value,fn,['Mô tả','Tiểu sử','Quy tắc','Yêu cầu hình ảnh'].includes(k))
}
function inspect(item,proposal=false){
 const a=structuredClone(item),isNew=!a.version
 draft=isNew?null:a;dirty=false
 const touch=()=>{if(!isNew)changed()}
 const name=input(a.name,v=>{a.name=v;touch()})
 const body=div('',note(a.id+' · '+(a.source?'Nguồn #'+a.source:'Tạo thủ công')),label('Tên hồ sơ',name))
 const known=new Set(['Mô tả'])
 const renderField=k=>{
  const box=div(''),locked=a.locks.includes(k)
  const c=control(a,k,a.fields[k],v=>{a.fields[k]=v;touch()});c.disabled=locked
  if(k==='Loại chủ thể'){
   c.setAttribute('list','subjects')
   box.append(Object.assign(el('datalist','',...['Người','Động vật','Robot','Sinh vật giả tưởng','Sản phẩm','Đồ vật','Phong cảnh','Khác'].map(t=>new Option(t,t))),{id:'subjects'}))
   c.placeholder='Chọn hoặc tự nhập'
  }
  const lock=btn(locked?'Đã khóa':'Khóa',async()=>{
   if(!locked&&a.links.some(l=>Object.hasOwn(l.over,k)))throw Error('Gỡ ghi đè '+k+' trong cảnh trước khi khóa.')
   if(locked)a.locks=a.locks.filter(x=>x!==k)
   else{a.fields[k]??='';a.locks.push(k)}
   touch();await flush();box.replaceWith(renderField(k))
  })
  box.append(label(k,c),lock);return box
 }
 body.append(renderField('Mô tả'))
 for(const [title,s] of Object.entries(groups[a.type])){
  const keys=s.split('|');keys.forEach(k=>known.add(k))
  const box=fold(title,div('form',...keys.map(renderField)))
  if(title===Object.keys(groups[a.type])[0])box.open=true
  body.append(box)
 }
 const extra=div('form',...Object.keys(a.fields).filter(k=>!known.has(k)).map(renderField))
 const prop=input('',()=>{});prop.placeholder='Tên thuộc tính'
 body.append(fold('Thuộc tính tùy chỉnh',extra,row(prop,btn('Thêm',()=>{
  const k=prop.value.trim();if(!k||known.has(k)||k in a.fields||Object.hasOwn(related,k))throw Error('Chọn tên thuộc tính khác.')
  a.fields[k]='';extra.append(renderField(k));prop.value='';touch()
 }))))
 if(a.type==='style'){
  const primary=el('input','');primary.type='checkbox';primary.checked=!!a.primary;primary.onchange=()=>{a.primary=primary.checked;touch()}
  body.append(row(primary,'Phong cách chính của dự án'))
 }
 const appearance=fold('Xuất hiện trong '+a.links.length+' cảnh')
 for(const l of [...a.links])appearance.append(row('#'+l.rev+' / '+l.scene,btn('Gỡ liên kết',async e=>{
  a.links=a.links.filter(x=>x!==l);touch();e.target.parentNode.remove()
 })))
 body.append(appearance)
 if(isNew){
  body.append(row(btn(proposal?'Ghi đề xuất':'Tạo hồ sơ',async()=>{
   if(proposal)Object.assign(item,a)
   else await write(a)
   await close()
  },'action')))
 }else{
  const again=async()=>{await flush();inspect(find(data.items,a.id))}
  const actions=row(btn('Lưu',close,'action'),btn('Nhân bản',async()=>{
   await flush()
   const copy=structuredClone(a);copy.id=crypto.randomUUID();delete copy.version;copy.primary=false;copy.archived=false;copy.name+=' • Bản sao';copy.links=[]
   if(copy.type==='character'){delete copy.fields['Trang phục'];copy.locks=copy.locks.filter(k=>k!=='Trang phục')}
   await write(copy);await close()
  }),btn(a.archived?'Phục hồi':'Lưu trữ',async()=>{
   a.archived=!a.archived;if(a.archived)a.primary=false;changed();await close()
  }),btn('Xuất JSON',()=>saveFile(a.name+'.json',JSON.stringify({name:a.name,type:a.type,fields:a.fields,locks:a.locks},null,2))))
  if(a.type==='character')actions.append(btn('Character Sheet',async()=>{await flush();await sheet(a)}))
  if(a.type==='environment'&&!a.fields['Bản gốc'])actions.append(btn('Tạo biến thể',async()=>{
   await flush();const v=blank('environment',a.name+' • Biến thể',a.source);v.fields={...a.fields,'Bản gốc':a.id,'Bố cục':''};v.refs=structuredClone(a.refs);inspect(v)
  }))
  body.prepend(actions)
  const hist=fold('Lịch sử phiên bản · v'+a.version)
  for(const v of [...data.history[a.id]].reverse())hist.append(fold('v'+v.version+' · '+new Date(v.created).toLocaleString('vi'),el('pre','',JSON.stringify(v.fields,null,2)),div('grid',...v.refs.map(r=>thumb(v,r))),btn('Khôi phục thành bản mới',async()=>{
   await flush();const restored=structuredClone(v);restored.version=a.version;delete restored.created
   await write(restored);inspect(find(data.items,a.id))
  })))
  body.append(hist,heading('Ảnh tham chiếu'),dropArea(a,again),div('grid',...a.refs.map((r,i)=>refCard(a,r,i,again))))
  body.append(btn('Bỏ bản nháp và tải lại',()=>{dirty=false;clearTimeout(timer);location.reload()}))
 }
 show(kinds[a.type]+(isNew?' mới':' · v'+a.version),body)
}
function uploader(a,again,replace,view){
 const f=el('input','');f.type='file';f.accept='image/png,image/jpeg,image/webp';f.multiple=!replace
 const upload=async files=>{
  await flush()
  for(const file of files){
   if(file.size>8388608)throw Error('Giới hạn 8 MiB mỗi ảnh.')
   const dataURL=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})
   Object.assign(a,await write(a,{op:'upload',file:{name:file.name,data:dataURL.split(',')[1]},replace,view:view?.value}))
  }
  await again()
 }
 f.onchange=act(()=>upload(f.files));return {f,upload}
}
function dropArea(a,again){
 const view=select(views,views[0],()=>{}),{f,upload}=uploader(a,again,null,view)
 const area=div('drop',note('Kéo thả ảnh hoặc chọn tệp · PNG, JPEG, WEBP · tối đa 8 MiB'),row(view,f))
 area.ondragover=e=>e.preventDefault();area.ondrop=act(e=>{e.preventDefault();return upload(e.dataTransfer.files)})
 return area
}
function refCard(a,r,i,again){
 const info=find(data.images,r.id)
 const move=j=>{a.refs.splice(i,1);a.refs.splice(j,0,r);changed();return again()}
 return div('card',thumb(a,r),tag(i?'Ảnh '+(i+1):'Đại diện'),note(info.width+' × '+info.height+' · '+info.mime),
 label('Mô tả / tên',input(r.name,v=>{r.name=v;changed()})),select(views,r.view,v=>{r.view=v;changed()}),
 row(i?btn('Đại diện',()=>move(0)):null,i?btn('↑',()=>move(i-1)):null,i<a.refs.length-1?btn('↓',()=>move(i+1)):null),
 label('Thay ảnh',uploader(a,again,r.id).f),fold('SHA-256',info.sha))
}
function references(){
 main.append(note('Chọn hồ sơ để tải ảnh lên hoặc thay đổi góc nhìn. Bấm ảnh để phóng to.'))
 const grid=div('grid')
 for(const a of data.items.filter(x=>!x.archived)){
  if(!a.refs.length)grid.append(card(a))
  for(const r of a.refs)grid.append(div('card',thumb(a,r),tag(r.view),heading(a.name),note(r.name),btn('Quản lý',()=>inspect(a))))
 }
 main.append(grid.children.length?grid:panel('Tạo hồ sơ trước khi tải ảnh.'))
}
async function sheet(a){
 const canvas=el('canvas','');canvas.width=1440;canvas.height=1620
 const g=canvas.getContext('2d');g.fillStyle='#f3f6f6';g.fillRect(0,0,1440,1620)
 function line(s,x,y,size,w=1320){g.font=size+'px Segoe UI';g.fillStyle='#173643';g.fillText(s,x,y,w)}
 line(a.name,48,80,46);line('HỒ SƠ NHÂN VẬT   /   v'+a.version,48,130,23)
 const costume=find(data.items,a.fields['Trang phục'])
 for(const [i,v] of views.entries()){
  const x=48+i%3*456,y=165+Math.floor(i/3)*300
  g.fillStyle='white';g.fillRect(x,y,430,280);line(v,x+16,y+35,22)
  const r=a.refs.find(x=>x.view===v)||(v==='Trang phục'&&costume?.refs[0])
  if(!r||!find(data.images,r.id)?.ok){line(r?'Tệp bị thiếu':'Chưa có ảnh',x+120,y+160,23);continue}
  const img=new Image();img.src=url(r);await img.decode()
  const scale=Math.min(406/img.width,219/img.height),w=img.width*scale,h=img.height*scale
  g.drawImage(img,x+(430-w)/2,y+48+(220-h)/2,w,h)
 }
 const f=a.fields,colors=[f['Màu chính'],f['Màu phụ']].filter(Boolean).join(', ')
 line('Màu • '+colors,48,1410,24,720)
 colors.match(/#[a-f\d]{6}\b/gi)?.slice(0,9).forEach((c,i)=>{g.fillStyle=c;g.fillRect(800+i*60,1375,52,48)})
 line('Nhận dạng • '+(f['Dấu hiệu']||f['Mô tả']||'—'),48,1470,24)
 line('Khóa • '+a.locks.map(k=>k+' = '+(find(data.items,f[k])?.name||f[k])).join(', '),48,1525,24)
 line('Trang phục • '+(costume?.name||'—'),48,1580,24)
 draft=null;show('Character Sheet',canvas,row(btn('Xuất PNG',()=>canvas.toBlob(blob=>saveFile(a.name+'.png',blob)),'action')))
}
function mapping(){
 if(!scene){main.append(panel('Cần một phiên bản đã duyệt trong Xưởng biên kịch.'));return}
 main.append(row(versionPicker(),scenePicker()),panel(heading(scene.title),note([scene.location,scene.timeOfDay,...scene.characters].filter(Boolean).join(' · ')),scene.action))
 const grid=div('grid')
 for(const item of [...data.items].sort((a,b)=>Number(!!linkFor(b,key()))-Number(!!linkFor(a,key())))){
  const a=structuredClone(item),l=linkFor(a,key())
  if(!l&&a.archived)continue
  const save=async()=>{await write(a);render()}
  const box=div('card',thumb(a,a.refs.find(r=>r.id===l?.image)),tag(kinds[a.type]+(l?' · Đã gán':'')),heading(a.name))
  if(l){
   const f=effective(a,key(),data)
   box.append(note(Object.entries(f).filter(([,v])=>v).map(([k,v])=>k+' • '+(find(data.items,v)?.name||v)).join(' / ')))
   box.append(btn('Thiết lập cảnh',()=>editLink(a,l)),btn('Gỡ',async()=>{a.links=a.links.filter(x=>x!==l);await save()}))
  }else box.append(btn('Gán vào cảnh',async()=>{a.links.push(key());await save()},'action'))
  grid.append(box)
 }
 main.append(grid.children.length?grid:panel('Chưa có tài sản. Phân tích bản duyệt ở Tổng quan.'))
}
function editLink(a,l){
 const form=div('form')
 const keys=new Set(['Mô tả',...Object.values(groups[a.type]).join('|').split('|'),...Object.keys(a.fields),...Object.keys(l.over)])
 for(const k of keys){
  const locked=a.locks.includes(k),inherited=effective(a,key(),data)[k]
  const c=control(a,k,l.over[k],v=>{if(v)l.over[k]=v;else delete l.over[k]})
  c.disabled=locked;c.title=locked?'Đã khóa trong hồ sơ':'Để trống để kế thừa'
  form.append(label(k+(locked?' • Đã khóa':'')+' / '+(find(data.items,inherited)?.name||inherited||'—'),c))
 }
 const actions=row(btn('Lưu liên kết',async()=>{await write(a);await close()},'action'))
 if(a.type==='prop')actions.append(btn('Xác nhận đổi trạng thái có chủ đích',async()=>{
  const prior=version.script.scenes.slice(0,scene.sceneNumber-1).map(s=>context(version.rev,s)).filter(k=>linkFor(a,k)).map(k=>effective(a,k,data)['Trạng thái']).filter(Boolean).at(-1)
  l.intent=JSON.stringify([prior,effective(a,key(),data)['Trạng thái']]);await write(a);await close()
 }))
 show(a.name+' · '+scene.title,note('Chỉ ghi đè trong cảnh này. Để trống để kế thừa.'),
 row(select([['','Luôn dùng bản mới'],...data.history[a.id].map(v=>[v.version,'Ghim thuộc tính v'+v.version])],l.version||'',v=>{l.version=+v;editLink(a,l)}),
 select([['','Ảnh đại diện'],...a.refs.map(r=>[r.id,r.name])],l.image,v=>l.image=v)),actions,form)
}
function checks(){
 const warnings=audit(data,version)
 main.append(version?versionPicker():note('Chưa có cảnh đã duyệt.'),panel(heading(warnings.length+' cảnh báo'),note('Kiểm tra metadata cục bộ. Chưa so sánh độ giống hình ảnh.'),
 ...warnings.map(w=>div('warn',w))),btn('Xem liên kết',()=>go('mapping')))
}
function prompts(subject){
 page='prompts';main.replaceChildren(el('h1','','Prompt hình ảnh'))
 if(subject){location.hash='prompts';$('#assetNav .on')?.classList.remove('on');$('#assetNav').children[9].classList.add('on')}
 const a=subject||data.items.find(x=>!x.archived)
 if(!a){main.append(panel('Tạo hoặc chọn hồ sơ để bắt đầu.'));return}
 const target=select(data.items.map(x=>[x.id,x.name]),a.id,v=>prompts(find(data.items,v)))
 const purpose=select(purposes,purposes[0],()=>{}),camera=input(scene?.cameraSuggestion||'Ngang tầm mắt',()=>{}),light=input('Theo bối cảnh',()=>{})
 const out=div('')
 function build(p=buildPrompt(data,a,key(),purpose.value,camera.value,light.value)){
  const draft=structuredClone(p),area=input(p.text,v=>draft.text=v,true);area.rows=9
  const mock=div('')
  out.replaceChildren(label('Nội dung có thể chỉnh sửa',area),row(btn('Sao chép',async()=>{await navigator.clipboard.writeText(area.value);status('Đã sao chép')}),
   btn('Lưu phiên bản',async()=>{
    const item=structuredClone(a);item.prompts.push(draft);prompts(await write(item))
   },'action'),btn('Xuất TXT',()=>saveFile(a.name+'.txt',area.value)),
   btn('Tạo hình ảnh',async()=>{
    const permit=await allow('image','textToImage','Tạo hình ảnh')
    if(permit?.state==='MOCK')mock.replaceChildren(await new MockImageProvider().generate(draft))
   })),
   fold('Nguồn thuộc tính',el('pre','',JSON.stringify(p.sources,null,2))),mock)
 }
 main.append(row(target,purpose),version?row(versionPicker(),scenePicker()):note('Chưa chọn cảnh'),div('form',label('Máy quay',camera),label('Ánh sáng',light)),row(btn('Dựng lại từ metadata',()=>build())),out,
 fold('Phiên bản prompt · '+a.prompts.length,...a.prompts.map((p,i)=>btn('v'+(i+1),()=>build(p)))))
 build()
}
function samples(){
 main.append(note('Tạo một dự án mới, độc lập. Kịch bản và tài sản mẫu do ứng dụng tạo cục bộ.'))
 for(const [i,title] of ['Phim ngắn · Chuyến tàu cuối','Quảng cáo · Bình giữ nhiệt','Hoạt hình · Đôi bạn rừng xanh','Du lịch · Theo dòng sông','Giáo dục · Vòng nước'].entries()){
  main.append(panel(tag('MẪU 0'+(i+1)),heading(title),btn('Tạo dự án mẫu',async()=>{
   const p=await api('sample',{index:i});location.assign('./library.html?id='+p.id)
  })))
 }
}
async function init(){
 portfolioMode=(await workspaceProfile()).portfolioMode
 if(portfolioMode==='official')delete modules.samples
 const projects=(await api('list',{})).filter(x=>x.status==='ACTIVE')
 if(!projects.some(x=>x.id===id))id=projects[0]?.id
 for(const p of projects)$('#projects').add(new Option(p.title,p.id))
 $('#projects').value=id||'';$('#projects').onchange=e=>location.assign('./library.html?id='+e.target.value)
 $('#reload').onclick=()=>location.reload()
 if(!id){if(portfolioMode==='official')main.append(note('Tạo dự án trong xưởng chỉnh sửa để thêm tài sản.'));else samples();status('Chưa có dự án');return}
 $('#storyboard').href='./storyboard.html?id='+id
 $('#studio').href='./studio.html?id='+id
 data=await api('library',{id,op:'get'})
 chooseVersion(params.get('rev'))
 scene=version?.script.scenes.find(s=>s.sceneId===params.get('scene'))||scene
 status('✓ Đã tải · '+data.seq)
 const hash=location.hash.slice(1);go(Object.hasOwn(modules,hash)?hash:'home')
}
init().catch(error)
