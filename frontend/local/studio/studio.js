import {allow,notify,settings as apiSettings,access} from '../../common/ai-ui.js'
import {confirmTextQuote} from '../settings/text-test.js'
const $=id=>document.getElementById(id)
const locationParams=new URL(location.href)
let id=locationParams.searchParams.get('id')
const uid=()=>crypto.randomUUID()
const node=(tag,txt='',cls='')=>{const e=document.createElement(tag);e.textContent=txt;e.className=cls;return e}
const div=(cls,...items)=>{const e=node('div','',cls);e.append(...items);return e}
const row=(...a)=>div('row',...a)
const msg=x=>$('notice').textContent=x
const stage={ideas:'Ý tưởng',direction:'Định hướng',outline:'Dàn ý',screenplay:'Kịch bản',dialogue:'Lời thoại',continuity:'Tính liên tục',review:'Đánh giá',revision:'Chỉnh sửa',
 characters:'Hồ sơ nhân vật',environments:'Hồ sơ bối cảnh',shots:'Đề xuất shot',enhance:'Visual prompt',motion:'Motion prompt',chapter:'Viết chương'}
const tabs={brief:'Yêu cầu',ideas:'Ý tưởng',outline:'Dàn ý',script:'Kịch bản',intelligence:'Phân tích sản xuất',review:'Đánh giá',versions:'Phiên bản',settings:'Cấu hình'}
const status={DRAFT:'Bản nháp',GENERATING:'Đang viết',IN_REVIEW:'Đang duyệt',APPROVED:'Đã duyệt',ARCHIVED:'Lưu trữ',REVISION_REQUESTED:'Chờ xem sửa đổi'}
let v,s,page=Object.hasOwn(tabs,location.hash.slice(1))?location.hash.slice(1):'brief',timer,inflight,dirty={},busy=false,blocked=false
const content=$('content')
function button(label,fn,cls=''){
 const e=node('button',label,cls);e.onclick=()=>act(fn);return e
}
function panel(title,desc=''){
 const e=node('article');e.append(node('h2',title))
 if(desc)e.append(node('p',desc))
 content.append(e);return e
}
function details(title,...items){const d=node('details');d.append(node('summary',title),...items);return d}
function select(pairs,value){
 const e=node('select')
 for(const [k,name] of pairs)e.add(new Option(name,k,false,k===value))
 return e
}
function field(label,val,cb,kind='text',key=''){
 const e=node('label',label)
 const t=Array.isArray(kind)?select(kind,val):node(kind==='area'?'textarea':'input')
 if(!Array.isArray(kind)){
  if(kind==='number'){t.type='number';t.step='any'}
  t.value=val??''
 }
 t.dataset.field=key
 t.oninput=()=>cb(kind==='number'?Number(t.value):t.value)
 e.append(t);return e
}
const edit=(obj,k,label,change,kind='text')=>field(label,obj[k],x=>{obj[k]=x;change()},kind,k)
const listField=(obj,k,label,change)=>field(label,obj[k].join(', '),x=>{obj[k]=x.split(',').map(y=>y.trim()).filter(Boolean);change()},'text',k)
function saveFile(data){
 const link=node('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));link.download='kich-ban-'+id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
async function post(data,path='studio'){
 const res=await fetch('./'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,rev:v?.rev,...data})})
 const result=await res.json()
 if(!res.ok){
  if(result.access)notify(result.access,stage[data.step]||'Biên kịch')
  throw Error(result.error)
 }
 return result
}
function mark(k){
 if(k==='script'||k==='brief'||k==='outline'){
  if(s.status==='APPROVED')msg('Thay đổi sẽ được lưu thành nháp mới. Bản duyệt vẫn nằm trong lịch sử.')
 }
 dirty[k]=s[k];clearTimeout(timer)
 $('state').textContent='Có thay đổi chưa lưu'
 timer=setTimeout(()=>flush().catch(fail),450)
}
function fail(e){
 msg(e.message)
 if(Object.keys(dirty).length){$('state').textContent='Lưu thất bại';$('draft').hidden=false}
}
function accept(data){v=data;s=v.studio}
async function flush(){
 clearTimeout(timer)
 if(inflight)return inflight
 inflight=(async()=>{
  while(Object.keys(dirty).length){
   const updates=dirty;dirty={};$('state').textContent='Đang lưu…'
   try{
    v=await post({op:'save',...updates})
    // Keep editor bindings alive across a response, including edits typed during the save.
    for(const k of ['status','stages','meta','review','direction','continuity','proposal','decisions'])s[k]=v.studio[k]
    if(!dirty.outline&&!v.studio.outline)delete s.outline
    $('draft').hidden=true;$('state').textContent='Đã lưu';side()
   }catch(e){dirty={...updates,...dirty};throw e}
  }
 })().finally(()=>inflight=null)
 return inflight
}
window.onbeforeunload=e=>{if(Object.keys(dirty).length||inflight){e.preventDefault();e.returnValue=true}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush().catch(fail)})
async function act(fn){
 if(busy)return
 busy=true;msg('');content.inert=true
 try{
  await flush();accept(v);await fn()
 }catch(e){fail(e)}
 finally{busy=false;content.inert=false;if(v&&!Object.keys(dirty).length)render()}
}
async function command(op,data={}){accept(await post({op,...data}))}
async function save(data){await command('save',data)}
function plan(){
 const parts={QUICK:['screenplay'],STANDARD:['direction','outline','screenplay','review'],PROFESSIONAL:['direction','outline','screenplay','dialogue','continuity','review']}
 return parts[s.mode].filter(x=>x!=='dialogue'||s.brief.dialogue!=='no'||s.brief.narration==='yes')
}
let pendingToken
$('cancelText').onclick=async()=>{
 if(!pendingToken)return
 try{await post({op:'cancel',token:pendingToken});msg('Đã yêu cầu dừng. Đối soát chi phí tại nhà cung cấp.')}
 catch(e){msg(e.message)}
}
async function generate(step,data={},operation=uid()){
 const permission=await allow('text',{motion:'motionText',enhance:'visualText'}[step]??step,stage[step])
 if(!permission)throw Error('Đã dừng trước khi tạo nội dung.')
 const live=permission.state==='READY'
 const args={step,operation,token:uid(),expectedModel:permission.model,expectedProvider:permission.provider,...data}
 if(live){
  const quote=await post({op:'preview',...args})
  if(!await confirmTextQuote(quote))return
  args.confirmation=quote.nonce
 }
 pendingToken=args.token;$('cancelText').hidden=!live
 msg('Đang thực hiện • '+stage[step]);$('state').textContent='Đang viết…'
 try{
  await command('generate',args)
  page=s.proposal?'review':({ideas:'ideas',direction:'outline',outline:'outline',screenplay:'script',dialogue:'script',continuity:'review',review:'review',revision:'review'})[step]??'intelligence'
  msg('')
 }catch(e){
  const latest=await post({op:'get'})
  if(latest.rev===v.rev)accept(latest)
  throw e
 }finally{pendingToken=null;$('cancelText').hidden=true}
}
async function flow(){
 const operation=uid()
 let count=0
 for(const step of plan()){
  if(['DONE','SKIPPED'].includes(s.stages[step]))continue
  if(count++>=s.config.requests){msg('Đã đạt giới hạn lượt. Tiếp tục khi sẵn sàng.');return}
  await generate(step,{},operation)
  if(s.proposal||v.access.state!=='MOCK')return
 }
 if(!count)page=s.review?'review':'script'
}
function side(){
 $('project').textContent=v.title
 $('headline').textContent=tabs[page]
 const live=Boolean(v.connection?.active)
 $('badge').textContent=live?'LIVE MODE • CÓ PHÍ':v.access.state==='READY'?'TEXT AI · CHỜ BẬT LIVE':v.access.mode.toUpperCase()+' MODE'
 $('badge').classList.toggle('live',live)
 $('activeModel').textContent=[v.access.provider,v.access.model].filter(Boolean).join(' / ')||'Chưa cấu hình'
 $('mode').value=s.mode
 $('steps').replaceChildren(...plan().map((k,i)=>button((s.stages[k]==='DONE'?'✓  ':s.stages[k]==='SKIPPED'?'–  ':String(i+1).padStart(2,'0')+'   ')+stage[k],()=>generate(k),'step '+(s.stages[k]==='DONE'?'done':''))))
 $('stats').textContent=status[v.state]+' • #'+v.rev+(s.script?' • '+s.script.scenes.length+' cảnh • '+Number(s.script.totalDuration.toFixed(2))+'s':'')
 $('budget').textContent=v.usage.length+' lượt • '+v.accounting.total+' token (gồm mock)\nĐã tính / giữ chỗ '+dollars(v.spent)+' / '+dollars(s.config.budget)+(v.warning?' • Gần hạn mức':'')
 $('export').hidden=!s.script
 $('flow').textContent=plan().every(k=>['DONE','SKIPPED'].includes(s.stages[k]))?'Xem kết quả →':live?'Chạy một bước →':'Tiếp tục viết →'
}
$('mode').onchange=()=>act(()=>save({mode:$('mode').value}))
$('flow').onclick=()=>act(flow)
$('storyboard').onclick=()=>act(()=>location.assign('./storyboard.html?id='+id+'&rev='+v.rev))
$('library').onclick=()=>act(()=>location.assign('./library.html?id='+id+'&rev='+v.rev))
$('openSettings').onclick=()=>act(()=>page='settings')
$('export').onclick=()=>act(()=>saveFile({project:v.title,version:v.rev,status:s.status,origin:s.meta,origins:s.origins,brief:s.brief,outline:s.outline,script:s.script,review:s.review}))
$('draft').onclick=()=>saveFile(s)
$('back').onclick=e=>{e.preventDefault();act(()=>location.assign('./'))}
const categories=['Phim ngắn','Hài','Kinh dị','Chính kịch','Lãng mạn','Khoa học viễn tưởng','Kỳ ảo','Hoạt hình','Phim tài liệu','Giáo dục','Lịch sử','Quảng cáo sản phẩm','Du lịch','Kể chuyện','Truyền cảm hứng','Video âm nhạc','Nội dung mạng xã hội']
function brief(){
 const b=s.brief,on=()=>mark('brief')
 const e=panel('Định hướng sáng tạo','Để trống cho AI tự quyết định hoặc nhập giá trị tùy chỉnh. Mock dùng mẫu tiếng Việt. Live gửi dữ liệu đến nhà cung cấp đã chọn.')
 const g=div('grid')
 const story=div('grid full');story.dataset.demoFocus='topic';g.append(story)
 const labels={title:'Tiêu đề dự án',topic:'Chủ đề',category:'Loại video',genre:'Thể loại',idea:'Ý tưởng',source:'Kịch bản có sẵn • dán văn bản, mỗi đoạn một dòng',platform:'Nền tảng',audience:'Khán giả',duration:'Thời lượng mục tiêu (giây, 0 = tự chọn)',aspect:'Tỷ lệ hình',style:'Phong cách hình ảnh',storytelling:'Cách kể chuyện',language:'Ngôn ngữ',tone:'Giọng điệu',emotion:'Cảm xúc',creativity:'Sáng tạo (0–100)',dialogue:'Lời thoại',narration:'Lời dẫn',characters:'Số nhân vật (−1 = tự chọn)',ending:'Kiểu kết thúc',required:'Yếu tố bắt buộc',avoid:'Điều cần tránh',extra:'Yêu cầu khác'}
 const choices=node('datalist');choices.id='categories'
 for(const name of categories)choices.append(new Option(name,name))
 for(const [k,name] of Object.entries(labels)){
  const area=['idea','source','extra'].includes(k)
  const f=edit(b,k,name,on,area?'area':['dialogue','narration'].includes(k)?[['auto','Để AI tự quyết định'],['yes','Có'],['no','Không']]:typeof b[k]==='number'?'number':'text')
  if(area)f.className='full'
  if(['category','genre'].includes(k))f.lastChild.setAttribute('list','categories')
  ;(['title','topic','category','genre'].includes(k)?story:g).append(f)
 }
 e.append(choices,g,row(button('Tìm ý tưởng',()=>page='ideas'),button('Lập dàn ý',()=>generate('outline'),'accent')))
}
function ideas(){
 const e=panel('Kho ý tưởng','Chọn một ý tưởng để viết tiếp hoặc chọn nhiều ý tưởng để kết hợp.')
 const n=select(['3','5','10'].map(x=>[x,x+' ý tưởng']),'3')
 const controls=row(n,button('Tạo ý tưởng',()=>generate('ideas',{count:+n.value}),'accent'),button('Biến thể',()=>generate('ideas',{count:+n.value,instruction:'variation'})),button('Kết hợp',()=>generate('ideas',{count:1,instruction:'combine'})),button('Phát triển',flow))
 controls.dataset.demoFocus='ideas';e.append(controls)
 for(const i of [...s.ideas].reverse()){
  const a=panel(i.title,i.logline)
  if(s.selected.includes(i.id))a.className='chosen'
  const toggle=k=>save({[k]:s[k].includes(i.id)?s[k].filter(x=>x!==i.id):[...s[k],i.id]})
  a.append(row(button(s.selected.includes(i.id)?'✓ Đã chọn':'Chọn',()=>toggle('selected')),button(s.favorites.includes(i.id)?'★ Yêu thích':'☆ Lưu',()=>toggle('favorites'))))
  const g=div('grid')
  for(const [k,name] of Object.entries({title:'Tên',genre:'Thể loại',logline:'Tóm tắt',synopsis:'Nội dung',hook:'Mở đầu',audience:'Khán giả',impact:'Tác động cảm xúc',usp:'Điểm riêng',duration:'Giây',visualStyle:'Hình ảnh',difficulty:'Độ khó',sceneCount:'Số cảnh'}))g.append(edit(i,k,name,()=>mark('ideas'),typeof i[k]==='number'?'number':'area'))
  a.append(details('Chi tiết & chỉnh sửa',g))
 }
}
function outline(){
 const e=panel('Mạch nội dung',s.direction?.analysis||s.brief.topic)
 e.append(row(button('Phân tích yêu cầu',()=>generate('direction')),button('Tạo dàn ý',()=>generate('outline')),button('Viết kịch bản',()=>generate('screenplay'),'accent')))
 if(s.direction)e.append(node('pre',s.direction.concept+'\n'+s.direction.direction))
 const d=s.outline
 if(d){
  e.append(edit(d,'title','Tiêu đề',()=>mark('outline')),edit(d,'direction','Định hướng',()=>mark('outline'),'area'))
  const f=field('Các phần • mỗi dòng một phần',d.beats.join('\n'),v=>{d.beats=v.split('\n');mark('outline')},'area','beats')
  f.lastChild.rows=8;e.append(f,listField(d,'factChecks','Cần kiểm chứng',()=>mark('outline')))
 }
}
function recalc(script){
 let t=0
 script.scenes.forEach((a,i)=>{a.sceneNumber=i+1;a.startTime=t;t+=a.duration;a.endTime=t})
 script.totalDuration=t
}
function stamp(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(1).padStart(4,'0')}
function time(a){return 'CẢNH '+a.sceneNumber+'   /   '+stamp(a.startTime)+' – '+stamp(a.endTime)}
async function transform(i,op){
 const script=structuredClone(s.script),xs=script.scenes,a=xs[i],b=xs[i+1]
 const clone={...structuredClone(a),sceneId:uid()}
 if(op==='add')xs.splice(i+1,0,{...clone,title:'Cảnh mới',action:'',narrativePurpose:'',dialogue:[],narration:{text:''},soundEffects:[],visualDescription:'',duration:5})
 if(op==='delete')xs.splice(i,1)
 if(op==='duplicate')xs.splice(i+1,0,clone)
 if(op==='up'&&i>0)[xs[i-1],xs[i]]=[a,xs[i-1]]
 if(op==='down'&&b)[xs[i],xs[i+1]]=[b,a]
 if(op==='split'){
  const halves=t=>{const list=t.split(/\s+/);return [list.splice(0,Math.ceil(list.length/2)).join(' '),list.join(' ')]}
  ;[a.action,clone.action]=halves(a.action)
  ;[a.narration.text,clone.narration.text]=halves(a.narration.text)
  clone.dialogue=a.dialogue.splice(Math.ceil(a.dialogue.length/2))
  clone.duration=a.duration/=2
  xs.splice(i+1,0,clone)
 }
 if(op==='merge'&&b){
  a.duration+=b.duration
  for(const k of ['title','action','narrativePurpose','visualDescription','soundEffects','continuityNotes','cameraSuggestion','location','emotion','timeOfDay','backgroundMusic']){
   if(k==='soundEffects')a[k].push(...b[k]);else if(a[k]!==b[k])a[k]+=' · '+b[k]
  }
  a.transition=b.transition;a.characters=[...new Set([...a.characters,...b.characters])]
  a.dialogue.push(...b.dialogue);a.narration.text+=' '+b.narration.text
  xs.splice(i+1,1)
 }
 recalc(script);await save({script})
}
async function revision(sceneId='',extra={}){
 if(!await allow('text','revision','Chỉnh sửa kịch bản'))return
 const instruction=prompt('Yêu cầu sửa (mock sẽ chèn nội dung này)')
 if(instruction)return generate('revision',{instruction,sceneId,...extra})
}
function script(){
 const d=s.script,e=panel(d?.title||'Chưa có kịch bản',d?.logline||'')
 const on=()=>mark('script')
 e.append(row(button('Viết kịch bản',()=>generate('screenplay'),'accent')))
 e.lastChild.dataset.demoFocus='script'
 if(!d){e.lastChild.append(button('Tự soạn kịch bản',()=>command('manual')));return}
 const total=node('small',d.totalDuration+' giây • '+d.scenes.length+' cảnh','sceneTag')
 e.lastChild.append(button('Viết thoại',()=>generate('dialogue')),button('Sửa toàn bài',()=>revision()),button('Đánh giá',()=>generate('review')),button('Duyệt bản này',()=>command('approve'),'accent'),total)
 const g=div('grid')
 for(const [k,label] of Object.entries({title:'Tên kịch bản',logline:'Một câu tóm tắt',synopsis:'Tóm lược',creativeDirection:'Định hướng',mainTheme:'Chủ đề chính',storyStructure:'Cấu trúc',openingHook:'Mở đầu',mainContent:'Nội dung chính',conflict:'Xung đột',climax:'Cao trào',resolution:'Giải quyết',ending:'Kết',callToAction:'Kêu gọi hành động'}))g.append(edit(d,k,label,on,'area'))
 g.append(listField(d,'characters','Nhân vật cách nhau bằng dấu phẩy',on),listField(d,'locations','Bối cảnh',on))
 e.append(details('Tổng quan & danh sách nhân vật',g),listField(d,'factChecks','Dữ kiện cần kiểm chứng',on))
 for(const [i,a] of d.scenes.entries()){
  const locked=s.locked.includes(a.sceneId),tag=node('span',time(a),'sceneTag')
  tag.dataset.time=i
  const card=node('article','',locked?'locked':'')
  card.tabIndex=-1
  const outline=node('li','')
  outline.append(button(String(i+1).padStart(2,'0')+' · '+a.title,()=>{
   card.scrollIntoView({block:'start'})
   card.focus({preventScroll:true})
  }))
  $('scriptScenes').append(outline)
  content.append(card)
  card.append(div('row space',tag,button(locked?'Mở khóa':'Khóa cảnh',()=>command('lock',{sceneId:a.sceneId}))))
  if(s.status==='APPROVED')card.append(button('Tài sản cảnh',()=>location.assign('./library.html?id='+id+'&rev='+v.rev+'&scene='+encodeURIComponent(a.sceneId)+'#mapping')))
  const area=edit(a,'action','Hành động',on,'area')
  const duration=field('Giây',a.duration,x=>{
   a.duration=x;recalc(d)
   total.textContent=Number(d.totalDuration.toFixed(2))+' giây • '+d.scenes.length+' cảnh'
   d.scenes.forEach((z,j)=>document.querySelector('[data-time="'+j+'"]').textContent=time(z))
   on()
  },'number','duration')
  const part=div('sceneFields',div('grid',edit(a,'title','Tên cảnh',on),duration),area)
  const dialogue=field('Lời thoại • mỗi dòng theo mẫu Tên | Lời nói',a.dialogue.map(l=>l.speaker+' | '+l.line).join('\n'),x=>{
   a.dialogue=x.split('\n').filter(l=>l.trim()).map(l=>{const [speaker,...line]=l.split('|');return {speaker:speaker.trim(),line:line.join('|').trim()}});on()
  },'area','dialogue')
  part.append(div('grid',dialogue,edit(a.narration,'text','Lời dẫn',on,'area')))
  const more=div('grid',listField(a,'characters','Nhân vật trong cảnh',on),listField(a,'soundEffects','Hiệu ứng âm thanh',on))
  for(const [k,name] of Object.entries({narrativePurpose:'Mục đích',location:'Địa điểm',timeOfDay:'Thời điểm',emotion:'Cảm xúc',visualDescription:'Hình ảnh',cameraSuggestion:'Góc máy',backgroundMusic:'Nhạc nền',transition:'Chuyển cảnh',continuityNotes:'Tính liên tục'}))more.append(edit(a,k,name,on,'area'))
  part.append(details('Bối cảnh, hình ảnh, nhân vật & âm thanh',more))
  card.append(part)
  if(locked){part.querySelectorAll('input,textarea').forEach(t=>t.disabled=true);continue}
  const bar=row()
  for(const [op,name] of Object.entries({up:'↑',down:'↓',add:'+ Cảnh',duplicate:'Nhân bản',split:'Chia',merge:'Gộp sau',delete:'Xóa'})){
   if((!i&&op==='up')||(!d.scenes[i+1]&&['merge','down'].includes(op))||(d.scenes.length===1&&op==='delete'))continue
   bar.append(button(name,()=>transform(i,op)))
  }
  bar.append(button('Viết lại cảnh',()=>revision(a.sceneId)),button('Sửa đoạn chọn',()=>{
   const t=area.lastChild,start=t.selectionStart,end=t.selectionEnd
   if(start===end)throw Error('Bôi chọn đoạn trong ô Hành động trước.')
   return revision(a.sceneId,{selected:t.value.slice(start,end),start,end})
  }))
  card.append(bar)
 }
}
const criterion={hook:'Mở đầu',coherence:'Mạch truyện',originality:'Tính mới',characters:'Nhân vật',dialogue:'Lời thoại',emotion:'Cảm xúc',pacing:'Nhịp kể',visual:'Kể bằng hình ảnh',audience:'Khán giả',feasibility:'Khả năng sản xuất',duration:'Thời lượng'}
function compare(a,b){
 const box=div('pair')
 for(const [label,x] of [['Bản A',a],['Bản B',b]])box.append(div('',node('b',label),node('pre',JSON.stringify(x,null,2))))
 return box
}
function review(){
 const e=panel('Đánh giá kịch bản','Điểm chủ quan của AI. Trong MOCK MODE, điểm và nhận xét đều là dữ liệu minh họa, không đo chất lượng thực tế.')
 e.append(row(button('Kiểm tra liên tục',()=>generate('continuity')),button('Đánh giá',()=>generate('review')),button('Duyệt kịch bản',()=>command('approve'),'accent')))
 if(s.proposal){
  const a=panel('Xem trước bản sửa',s.proposal.reason)
  a.append(compare(s.script,s.proposal.script),row(button('Áp dụng',()=>command('apply'),'accent'),button('Bỏ đề xuất',()=>command('discard'))))
 }
 for(const [label,r] of [['Đánh giá chung',s.review],['Tính liên tục',s.continuity]]){
  if(!r)continue
  const a=panel(label);a.append(node('b',r.score+' / 100','score'))
  for(const c of r.criteria){
   const card=panel(criterion[c.name]+' • '+c.score+'/100',c.reason)
   card.append(node('p',c.issues.join(' · ')),node('small','Cảnh '+c.sceneIds.map(id=>s.script.scenes.find(z=>z.sceneId===id)?.sceneNumber).join(', ')))
   c.suggestions.forEach((instruction,index)=>{
    const bar=row(node('span',instruction)),choice=s.decisions[c.name+'-'+index]
    if(r===s.review)for(const [key,name] of [['accepted','Chấp nhận'],['rejected','Từ chối']])bar.append(button(name,()=>command('decide',{name:c.name,index,choice:key}),choice===key?'on':''))
    bar.append(button('Yêu cầu sửa',()=>generate('revision',{instruction,sceneId:c.sceneIds[0]||''})))
    card.append(bar)
   })
  }
 }
}
function versions(){
 const e=panel('Lịch sử kịch bản','So sánh nội dung hai phiên bản hoặc phục hồi bản B thành một nháp mới.')
 const entries=v.versions.map(x=>[String(x.rev),'#'+x.rev+' · '+status[x.status]+' · '+new Date(x.created).toLocaleString('vi-VN')])
 if(!entries.length)return
 const a=select(entries,entries[0][0]),b=select(entries,(entries[1]||entries[0])[0])
 const chosen=document.createElement('div')
 const show=async()=>{
  const docs=await Promise.all([a,b].map(el=>post({rev:+el.value},'script').then(r=>r.studio)))
  chosen.replaceChildren(compare(...docs.map(d=>({script:d.script,brief:d.brief,meta:d.meta}))))
 }
 a.onchange=b.onchange=()=>show().catch(fail)
 e.append(div('pair',a,b),row(button('Phục hồi bản B',()=>command('restore',{version:+b.value})),button('Lưu trữ kịch bản',()=>command('archive'))),chosen)
 show().catch(fail)
}
const dollars=n=>n==null?'Chưa xác định':'$'+Number(n.toFixed(7)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:7})
function settings(){
 const c=s.config
 const e=panel(v.offline?'Biên kịch ngoại tuyến':'Kết nối AI văn bản',v.access.reason)
 e.append(button('Cấu hình API',()=>apiSettings('text')))
 const testLink=node('a','Kiểm thử, ngân sách Cloud và đối soát')
 testLink.href='./api-settings.html#text-testing?project='+encodeURIComponent(id)
 e.append(testLink)
 const summary=panel('Lịch sử chi phí văn bản','Ngân sách Cloud nằm trong Quản lý API. Giới hạn bên dưới dùng cho các lượt cũ và Mock.')
 const a=v.accounting,metrics=div('metrics')
 for(const [label,value] of [['Lượt gọi',a.requests],['Token vào',a.input],['Token ra',a.output],['Tổng token',a.total],['Dự phòng còn giữ',dollars(a.reserved)],['Ước tính theo giá',a.unpriced===a.requests?'—':dollars(a.estimated)],['Thực tế đã biết',a.unknown===a.requests?'—':dollars(a.actual)],['Ngân sách còn',dollars(a.remaining)]]){
  metrics.append(div('metric',node('small',label),node('b',String(value))))
 }
 summary.append(metrics,node('p',a.elapsed+' ms xử lý • '+a.unknown+' lượt chưa có chi phí • '+a.unpriced+' lượt thiếu giá. Token mock chỉ mô phỏng.'))
 const meter=node('progress');meter.max=Math.max(c.budget,0.000001);meter.value=v.spent
 summary.append(meter,node('p','Đã tính và giữ chỗ '+dollars(v.spent)+' / '+dollars(c.budget)+(v.warning?' • Đã chạm ngưỡng cảnh báo':'')))
 const single=panel('Thử riêng từng bước','Mỗi nút chỉ chạy một bước. Kiểm tra kết quả trước khi tiếp tục.')
 const actions=row()
 for(const [step,label] of Object.entries({ideas:'Tạo 3 ý tưởng',outline:'Tạo dàn ý',screenplay:'Viết kịch bản',dialogue:'Cải thiện lời thoại',review:'Đánh giá kịch bản',continuity:'Kiểm tra liên tục'})){
  const b=button(label,()=>generate(step,step==='ideas'?{count:3}:{}))
  b.disabled=(!s.script&&['dialogue','review','continuity'].includes(step))
  actions.append(b)
 }
 single.append(actions)
 if(s.script){
  const options=s.script.scenes.filter(z=>!s.locked.includes(z.sceneId)).map(z=>[z.sceneId,z.sceneNumber+'. '+z.title])
  if(options.length){
   const target=select(options,options[0][0])
   target.setAttribute('aria-label','Cảnh cần viết lại')
   single.append(row(target,button('Viết lại riêng cảnh',()=>revision(target.value))))
  }
 }
 const box=panel('Giới hạn & tham số','Live không tự gửi lại. Giá ước tính dựa trên giá model khi kiểm tra, số ký tự đầu vào và trần token đầu ra.')
 const g=div('grid'),on=()=>mark('config')
 for(const [k,name] of Object.entries({budget:'Ngân sách dự án (USD)',threshold:'Ngưỡng cảnh báo (%)',reserve:'Dự phòng tối thiểu / lượt (USD)',requests:'Số lượt tối đa / thao tác',temperature:'Nhiệt độ (−1 = bỏ qua)',timeout:'Timeout (giây)',maxTokens:'Token đầu ra tối đa',retries:'Thử lại lỗi an toàn (chỉ mock)',revisions:'Lượt sửa tối đa / dự án'})){
  const field=edit(c,k,name,on,'number')
  if(c.provider!=='mock'&&['retries','requests'].includes(k))field.lastChild.disabled=true
  g.append(field)
 }
 box.append(g,button('Áp dụng mức thử 0,50 USD',()=>save({config:{...c,budget:0.5,threshold:80,retries:0,requests:1}})))
 const log=panel('Nhật ký sử dụng','Mỗi hàng là một yêu cầu. Lượt chưa rõ kết quả cần được đối soát trước khi gửi lại.')
 for(const r of v.usage){
  const meta=JSON.parse(r.meta||'{}')
  log.append(node('pre',[stage[r.step]+' • '+r.status+' • #'+r.rev,r.provider+' / '+r.model+' • '+r.created,'Token vào '+(r.input_tokens??'?')+' · ra '+(r.output_tokens??'?')+' · tổng '+(r.total_tokens??'?')+' • '+(r.elapsed_ms??'?')+' ms','Dự phòng '+dollars(meta.hold??r.estimate)+' • Ước tính '+dollars(meta.hold==null?null:r.estimate)+' • Thực tế '+dollars(r.cost)].join('\n')))
  if(r.status==='UNKNOWN'&&!meta.metered)log.append(button('Đối soát lượt cũ',()=>{if(confirm('Đã xác nhận yêu cầu thất bại với nhà cung cấp?'))return command('reconcile',{request:r.id,confirmed:true})}))
 }
}
function intelligence(){
 const e=panel('Phân tích sản xuất','Các đề xuất lưu theo revision. Kiểm tra nội dung trước khi dùng trong thư viện hoặc storyboard.')
 const lab=node('a','Mở Kiểm thử AI văn bản')
 lab.href='./api-settings.html#text-testing?project='+encodeURIComponent(id)
 if(!v.access.portfolio)e.append(lab)
 if(s.script){
  const chosen=select([['','Chọn cảnh'],...s.script.scenes.map(scene=>[scene.sceneId,scene.sceneNumber+' · '+scene.title])],'')
  const selection=node('label','Cảnh áp dụng');selection.append(chosen);e.append(selection)
  e.append(row(...['characters','environments'].map(step=>button(stage[step],()=>generate(step))),
   ...['shots','enhance','motion'].map(step=>button(stage[step],()=>generate(step,{sceneId:chosen.value})))))
  const overlong=v.duration?.filter(item=>item.overrun)??[]
  if(overlong.length)e.append(node('p',overlong.length+' cảnh có lời đọc hoặc hành động vượt thời lượng ước tính. Rút gọn lời hoặc chia shot.'))
 }
 if(s.outline&&s.brief.duration>0&&s.brief.duration<=1800){
  const sections=Math.ceil(s.brief.duration/90)
  const completed=s.intelligence?.chapters?.items??{}
  const section=Array.from({length:sections},(_,i)=>i).find(i=>!completed[i])
  e.append(node('p',Object.keys(completed).length+' / '+sections+' chương đã lưu'))
  if(section!=null)e.append(button('Viết chương '+(section+1),()=>generate('chapter',{chapter:section,fps:24})))
  else e.append(button('Ghép chương',()=>command('assemble-chapters')))
  if(Object.keys(completed).length)e.append(button('Bắt đầu lại kế hoạch chương',()=>{
   if(confirm('Lưu revision mới và tạo lại kế hoạch chương? Các chương cũ vẫn có trong lịch sử.'))return command('reset-chapter-plan')
  }))
 }
 for(const [key,proposal] of Object.entries(s.intelligence?.proposals??{})){
  const [step,sceneId]=key.split(':')
  const box=details((stage[step]??step)+' · '+proposal.mode+' · #'+proposal.revision,node('pre',JSON.stringify(proposal.data,null,2)))
  if(['enhance','motion'].includes(step)){
   const field=node('textarea');field.value=proposal.data.prompt;field.disabled=Boolean(proposal.locked)
   field.setAttribute('aria-label','Nội dung prompt')
   box.append(field,button(proposal.locked?'Mở khóa prompt':'Lưu và khóa prompt',()=>command('save-text-prompt',
    {kind:step,sceneId,request:proposal.request,locked:!proposal.locked,...(!proposal.locked?{prompt:field.value}:{})})))
  }
  if(['characters','environments'].includes(step))for(const item of proposal.data[step]){
   box.append(button('Thêm '+item.name+' vào thư viện',()=>command('publish-profile',{type:step,name:item.name,request:proposal.request})))
  }
  e.append(box)
 }
}
function render(){
 location.hash=page
 $('state').textContent='Đã lưu'
 $('nav').replaceChildren(...Object.entries(tabs).map(([key,name])=>button(name,()=>page=key,key===page?'on':'')))
 content.replaceChildren();side()
 $('scriptScenes').replaceChildren()
 $('scriptOutline').hidden=page!=='script'||!s.script?.scenes.length
 const source=s.origins?.[page==='script'?'screenplay':page]
 if(['ideas','script','outline','review'].includes(page)&&(source||v.usage.length))content.append(node('p',source?'Nguồn lượt '+stage[page==='script'?'screenplay':page]+' gần nhất • '+source.provider+' / '+source.model:'Nội dung có thể gồm dữ liệu mô phỏng hoặc biên tập tay. Xem lịch sử trước khi dùng.','source'))
 ;({brief,ideas,outline,script,intelligence,review,versions,settings})[page]()
}
$('scriptFocus').onclick=()=>{
 const active=document.body.toggleAttribute('data-script-focus')
 $('scriptFocus').setAttribute('aria-pressed',active)
 $('scriptFocus').textContent=active?'Thoát chế độ tập trung':'Chế độ tập trung'
}
window.addEventListener('message',async e=>{
 if(e.origin===location.origin&&e.data==='kh-access-refresh'&&v){
  if(!Object.keys(dirty).length&&!inflight)accept(await post({op:'get'}))
  else v.access=await access({op:'check',group:'text',capability:'ideas'})
  side()
 }
})
async function boot(){
 if(!id){
  const projects=await post({},'list')
  const first=projects.find(project=>project.status==='ACTIVE')
  if(!first){
   $('flow').disabled=$('export').disabled=true
   $('state').textContent='Chưa có dự án'
   const home=node('a','Mở Dashboard','kh-btn')
   home.href='./'
   panel('Chưa có dự án đang làm','Tạo hoặc mở dự án để bắt đầu viết kịch bản.').append(home)
   return
  }
  id=first.id
  locationParams.searchParams.set('id',id)
  history.replaceState(history.state,'',locationParams)
 }
 accept(await post({op:'get'}))
 render()
}
boot().catch(fail)


