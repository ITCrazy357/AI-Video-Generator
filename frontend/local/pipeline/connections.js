import {page,$,api,story,project,esc,button,report,safe,go,portfolio} from './workspace.js'
import {access} from '../../common/ai-ui.js'

const targets={text:['Kịch bản','openai','gpt-6.1-terra'],image:['Hình ảnh','openai','gpt-image-2.6-flare'],video:['Video','kling','kling-3.0']}
const money=n=>n==null?'chưa đối soát':(n/1e9).toLocaleString('vi',{minimumFractionDigits:2,maximumFractionDigits:9})+' USD'
const states={PENDING:'Đang xử lý',RESERVED:'Đã giữ ngân sách',SUBMITTING:'Đang gửi',UNKNOWN:'Cần đối soát',SETTLED:'Đã đối soát',RELEASED:'Đã giải tỏa'}
let info,selected,policy,history=[]
const settings=(op,body={})=>api('ai-settings',{op,project:selected,...body})
const entry=group=>info.entries.find(x=>x.group===group)
const isShared=()=>info.shared.includes('openai')
const keyGroup=group=>group==='video'?'video':'text'
const keyField=group=>$(group==='video'?'#kling-key':'#key')
const canSave=group=>info.vault.sessionOnly||info.vault.supported&&typeof entry(keyGroup(group)).persisted==='boolean'
const onDisk=group=>info.vault.saved.includes(targets[keyGroup(group)][1])
function connection(group,state,tone,note,controls='',time=''){
 return '<section id="connection-'+group+'" class="connection stack"><div class="row between"><b>'+targets[group][0]+'</b>'+
  '<span class="'+tone+'">'+esc(state)+'</span></div>'+
  '<small>'+esc(targets[group][2]+time)+'</small>'+(note?'<small>'+esc(note)+'</small>':'')+controls+'</section>'
}
function status(group){
 if(portfolio){
  if(group==='video')return connection(group,'Chưa tích hợp','','Nhập clip hoặc dựng ảnh tĩnh bằng FFmpeg.')
  const text=group==='text'
  const available=info.enabled&&Math.min(info.session,info.trial)>=(text?100000000:200000000)
  return connection(group,available?'Còn hạn mức':info.enabled?'Không đủ hạn mức':'Tạm ngưng',available?'ok':'',
   text?'Giữ 0,10 USD mỗi kịch bản.':'Giữ 0,20 USD mỗi ảnh và 0,05 USD cho mỗi ảnh tham chiếu.')
 }
 const e=entry(group)
 const ready=e.state==='READY'
 const state=ready?(e.active?'Đã kiểm tra · Live đang bật':'Đã kiểm tra · Live tắt'):e.checkedAt?e.reason:'Chưa kiểm tra'
 const note=!info.enabled?'Cho phép kiểm tra Cloud trước.':
  group==='image'&&!isShared()?'Cần cho phép dùng cùng khóa để tạo ảnh.':
  !entry(keyGroup(group)).hasKey?(onDisk(group)?'Mở khóa đã ghi nhớ để kiểm tra.':'Lưu khóa để kiểm tra.'):
  !ready?'Kiểm tra thành công trước khi bật Live.':
  group==='video'&&e.active&&!e.priceConfirmed?'Chỉ tra cứu. Kiểm tra lại để nhập đơn giá và bật Live cho tạo clip.':
  e.generated?'Đã tạo thành công trong phiên này.':''
 const time=e.checkedAt?' · '+new Date(e.checkedAt).toLocaleTimeString('vi'):''
 return connection(group,state,ready?'ok':e.checkedAt?'failed':'',note,
  '<div class="row">'+button('Kiểm tra '+targets[group][0].toLowerCase(),'test:'+group)+
  button(e.active&&ready?'Live đang bật':'Bật Live','activate:'+group,ready&&!e.active)+'</div>',time)
}
function syncControls(){
 const typed=!!$('#key').value.trim()
 const changed=$('#share').checked!==isShared()
 const saved=entry('text').hasKey
 const save=$('[data-do="save:text"]')
 save.textContent=!typed&&saved&&changed?'Lưu quyền dùng ảnh':'Lưu khóa'
 save.disabled=typed?!canSave():!(saved&&changed)
 const videoTyped=!!keyField('video').value.trim()
 $('[data-do="save:video"]').disabled=!videoTyped||!canSave('video')
 for(const group of Object.keys(targets)){
  const e=entry(group)
  const pending=group==='video'?videoTyped:typed||changed
  const live=$('[data-do="activate:'+group+'"]')
  live.disabled=pending||!info.enabled||e.state!=='READY'||e.active
 }
}
function keyPanel(group){
 const video=group==='video',name=video?'Kling AI':'OpenAI'
 if(portfolio)return '<h2>'+name+'</h2>'+(video?'<p>Chưa mở trên bản dùng thử.</p>'+status('video'):
  '<p id="key-state">'+(info.enabled?'Chủ ứng dụng chi trả.':'OpenAI đang tạm ngưng.')+'</p>'+
  (info.enabled?'<small>Chỉ gửi nội dung khi bạn xác nhận dự toán. Tránh gửi dữ liệu riêng tư.</small>':
   '<small>'+esc(info.notice)+' Bạn có thể dán kịch bản và tải ảnh lên.</small>')+status('text')+status('image'))
 const current=entry(group),disk=onDisk(group)
 const state=current.persisted?'Đã lưu khóa trên Windows · Đang dùng trong phiên':
  current.hasKey?'Đã lưu khóa trong phiên'+(disk?' · Có bản lưu trên Windows':''):
  disk?'Đã lưu khóa trên Windows · Chưa mở trong phiên':'Chưa lưu khóa'
 const hint=info.vault.supported&&!canSave(group)?'Máy chủ đang dùng bản cũ. Sau khi lưu công việc, khởi động lại Khung Hình để lưu khóa an toàn.':info.vault.supported?'Khóa được mã hóa cho tài khoản Windows này. Mở lại khóa khi bắt đầu phiên mới.':
  info.vault.sessionOnly?'Phiên thử nghiệm chỉ dùng khóa tạm.':'Kho mã hóa Windows không khả dụng. Không thể lưu khóa.'
 const suffix=video?' Kling':''
 return '<h2>'+name+'</h2><p id="'+(video?'kling-':'')+'key-state">'+state+'</p>'+
  '<label>Khóa '+name+'<input id="'+(video?'kling-key':'key')+'" type="password" autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true" placeholder="'+
  (current.hasKey||disk?'Để trống nếu giữ nguyên':'Nhập khóa trên máy này')+'"></label><small>'+hint+'</small>'+
  (video?'':'<label class="check"><input id="share" type="checkbox" '+(isShared()?'checked':'')+'>Cho phép dùng cùng khóa để tạo ảnh</label>')+
  '<div class="row">'+button('Lưu khóa'+suffix,'save:'+group,true)+
  (disk&&!current.persisted?button(video?'Mở khóa Kling đã ghi nhớ':'Mở khóa đã ghi nhớ','restore:'+group):'')+
  (current.hasKey?button(video?'Bỏ khóa Kling khỏi phiên':'Bỏ khỏi phiên','disconnect:'+group):'')+(disk?button(video?'Quên khóa Kling trên máy':'Quên trên máy','forget:'+group):'')+'</div>'+
  (video?'<small>Kiểm tra chỉ xác minh khóa API. Hãy kiểm tra quyền tạo video và hạn ngạch trong tài khoản Kling.</small>'+
   '<label>Đơn giá Kling 3.0 (USD/giây)<input id="kling-price" inputmode="decimal" placeholder="Để trống nếu chỉ tra cứu" value="'+esc(current.usdPerSecond||'')+'" '+(current.active?'disabled':'')+'></label>'+
   '<small>Ảnh thành clip 720p, không tiếng. Nhập giá quy đổi theo gói API của bạn. Kiểm tra lại kết nối để đổi giá.</small>'+status('video'):
   '<small>Kiểm tra chỉ xác minh quyền truy cập model. Mỗi nhóm cần bật Live riêng.</small>'+status('text')+status('image'))
}
let projects,canReview
function trialLimits(){
 return (info.enabled?'<div class="row between"><span>Phiên này còn</span><b>'+money(info.session)+' / 0,50 USD</b></div>'+
  '<div class="row between"><span>Toàn đợt còn</span><b>'+money(info.trial)+' / 2,00 USD</b></div>':
  '<p>Chưa đọc được số dư. Giới hạn tối đa là 0,50 USD mỗi phiên và 2,00 USD cho toàn đợt.</p>')+
  '<small>Một kịch bản và hai ảnh không dùng ảnh tham chiếu vừa đủ 0,50 USD. Khoản đã giữ không tự hoàn lại.</small>'+
  '<details><summary>Giới hạn phiên dùng thử</summary><p>Video tối đa 60 giây, 30 clip và 4 lần dựng. Mỗi tệp tối đa 12 MiB, kho tạm 96 MiB. Tải kết quả trước khi rời xưởng. Dữ liệu tạm có thể mất khi máy chủ khởi động lại hoặc sau 15 phút không hoạt động.</p></details>'
}
async function load(){
 canReview=true
 info=await access({op:'list'})
 if(portfolio)return render()
 projects=(await story('projects')).filter(p=>p.status==='ACTIVE')
 selected=selected||project||projects[0]?.id
 if(selected){
  policy=(await settings('budgets')).find(x=>x.scope==='PROJECT')
  history=await settings('history')
  if(policy?.pending||history.some(r=>r.state==='UNKNOWN')){
   try{
    // Include unresolved charges that predate the latest 100 transactions.
    const pending=await settings('unresolved')
    const ids=new Set(pending.map(r=>r.id))
    history=[...pending,...history.filter(r=>!ids.has(r.id))]
   }catch(error){
    if(error.status!==404)throw error
    canReview=false
   }
  }
 }
 render(false,true)
}
function render(keepBudget,keepShare=false){
 const field=$('#key'),videoField=$('#kling-key'),price=$('#kling-price'),share=$('#share'),budget=$('#limits')
 const action=portfolio?button('Cập nhật hạn mức','refresh',true):button(info.enabled?'Tắt Cloud và Live':'Cho phép kiểm tra Cloud','cloud:text',!info.enabled)
 page.innerHTML='<div class="title row between"><h1>Cài đặt</h1>'+action+'</div>'+
 '<div class="writing"><article class="panel stack">'+keyPanel('text')+'</article><div class="stack"><article class="panel stack">'+keyPanel('video')+'</article>'+
 '<article id="limits" class="panel stack"><h2>Giới hạn chi phí</h2>'+(portfolio?trialLimits():selected?'<label>Dự án<select id="project">'+projects.map(p=>'<option value="'+p.id+'" '+(p.id===selected?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></label>'+
 '<label>Trần dự án (USD)<input id="budget" inputmode="decimal" value="'+(policy?policy.cap/1e9:'')+'"></label>'+
 '<label>Số yêu cầu tối đa đang chờ kết quả hoặc đối soát<input id="parallel" type="number" min="1" max="32" value="'+(policy?.parallel||8)+'"></label>'+
 '<small>Đang giữ '+money(policy?.held||0)+' · còn '+money(policy?.remaining||0)+'. Đây là trần nội bộ.</small>'+button('Lưu giới hạn','budget')+
 '<details><summary>Lịch sử phí và đối soát</summary>'+(canReview?'':'<p>Máy chủ hiện tại chỉ hỗ trợ xem lịch sử. Cần cập nhật để đối soát.</p>')+history.map((r,i)=>'<div class="panel"><b>'+esc(r.provider)+' · '+esc(r.task)+'</b><p>'+esc(states[r.state]||r.state)+(r.actual!=null?' · '+money(r.actual):'')+'</p><small>'+new Date(r.created).toLocaleString('vi')+' · dự toán '+money(r.reserved)+'</small>'+
 (r.provider_job?'<small>Mã nhà cung cấp · '+esc(r.provider_job)+'</small>':'')+
 (canReview&&(r.state==='UNKNOWN'||r.state==='PENDING'&&r.provider==='google'&&r.task==='video'&&r.provider_job)?button('Đối soát bằng chứng từ','review:'+i):'')+'</div>').join('')+'</details>':'<p>Giới hạn được đặt riêng cho từng dự án. Mở dự án để đặt trần.</p>')+'</article></div></div>'+
 (project?'<p><a class="btn" href="'+go('pipeline.html')+'">Quay lại dự án</a></p>':'')
 if(portfolio)return
 if(field?.value)$('#key').replaceWith(field)
 if(videoField?.value)$('#kling-key').replaceWith(videoField)
 if(price&&!entry('video').active&&!price.disabled)$('#kling-price').value=price.value
 if(share&&keepShare)$('#share').checked=share.checked
 if(keepBudget&&budget)$('#limits').replaceWith(budget)
 syncControls()
}
async function handle(value){
 const [op,group]=value.split(':')
 if(op==='budget'){
  await settings('save-budget',{scope:'PROJECT',usd:$('#budget').value.trim(),revision:policy?.revision||0,parallel:Number($('#parallel').value),
   warn:policy?.warn,retries:policy?.retries,regenerations:policy?.regenerations})
 }else if(op==='review'){
  const row=history[Number(group)]
  const documentId=prompt('Mã dòng chứng từ riêng cho giao dịch, ít nhất 6 ký tự')
  if(!documentId)return
  const usd=prompt('Phí thực bằng USD. Nhập 0 nếu chứng từ xác nhận không thu phí.')
  if(!usd||!confirm('Đã kiểm tra đúng chứng từ và khoản phí '+usd+' USD?'))return
  const ref=row.provider_job||row.receipt?.providerRequest||row.receipt?.generationId
  await settings('review-missing',{request:row.id,updated:row.updated,documentId,provider:row.provider,model:row.model,
   providerReference:ref?prompt('Nhập mã yêu cầu trên chứng từ để đối chiếu'):null,confirmed:true,
   decision:usd==='0'?'NOT_BILLED':'BILLED',usd:usd==='0'?undefined:usd})
  report('Đã đối soát theo chứng từ.')
 }else{
  const [,provider,model]=targets[group]
  const video=group==='video',field=keyField(group)
  const shared=!video&&$('#share').checked
  const args={op,group,provider,model,mode:'cloud',shared,challenge:info.challenge,confirmed:true}
  const typed=!!field.value.trim()
  if(op==='cloud')args.enabled=!info.enabled
  if(op==='forget')args.onDisk=true
  if(op==='disconnect')args.revoke=true
  if(op==='save'&&typed){
   if(!canSave(group))throw Error('Không thể lưu an toàn trên Windows.')
   args.remember=info.vault.supported
   if(onDisk(group)&&!confirm('Thay khóa '+(video?'Kling AI':'OpenAI')+' đã lưu trên Windows bằng khóa vừa nhập?'))return
  }
  if(['activate','test'].includes(op)){
   if(typed)throw Error('Lưu khóa vừa nhập hoặc xóa nội dung ô khóa để dùng khóa hiện tại.')
   if(!entry(keyGroup(group)).hasKey)throw Error(onDisk(group)?'Mở khóa đã ghi nhớ trước khi kiểm tra.':'Lưu khóa trước khi kiểm tra.')
   if(!video&&shared!==isShared())throw Error('Bấm Lưu quyền dùng ảnh trước khi kiểm tra.')
   if(group==='image'&&!shared)throw Error('Cho phép dùng cùng khóa để tạo ảnh và lưu quyền trước.')
  }
  if(op==='test'&&!info.enabled)throw Error('Bấm Cho phép kiểm tra Cloud trước.')
  if(op==='test'&&entry(group).active&&!confirm('Kiểm tra lại sẽ tắt Live cho '+targets[group][0]+'. Tiếp tục?'))return
  let activate='bật Live cho '+targets[group][0]
  if(video&&op==='activate'){
   args.usdPerSecond=$('#kling-price').value.trim().replace(',','.')
   activate=args.usdPerSecond?'đã kiểm tra hạn ngạch và đơn giá '+args.usdPerSecond+' USD/giây cho Kling 3.0, 720p không tiếng. Bật Live':'bật Live chỉ để tra cứu tác vụ Kling'
  }
  const service=video?'Kling':'OpenAI'
  const confirmation={forget:'quên khóa '+service+' đã lưu trên Windows',restore:'dùng khóa '+service+' đã lưu trên Windows trong phiên này',activate,cloud:args.enabled?'cho phép kiểm tra Cloud':'tắt Cloud và Live'}[op]
  if(confirmation&&!confirm('Xác nhận '+confirmation+'?'))return
  const label=targets[group][0]
  if(op==='test'){
   const message='Đang kiểm tra '+label+'…'
   report(message)
   $('#connection-'+group+' span').textContent=message
   $('[data-do="'+value+'"]').textContent='Đang kiểm tra…'
  }else if(op==='save'&&typed)report('Đang lưu khóa…')
  try{
   info=await access(args,op==='save'&&typed?field.value.trim():undefined)
  }catch(error){
   // A rejected request may have consumed the one-use confirmation.
   try{info=await access({op:'list'})}catch{}
   render(true,op==='save')
   throw error
  }
  if(op==='save'||op==='restore'||op==='forget'||op==='disconnect'){
   field.value=''
   if(video&&op!=='save')$('#kling-price').value=''
  }
  render(true,op==='cloud'||group==='video')
  const e=entry(group)
  if(info.notice)return report(info.notice,true)
  if(op==='test'){
   if(e.state!=='READY')return report(label+' · '+e.reason,true)
   return report('Kiểm tra '+label+' thành công. '+(e.active?'Live đang bật.':'Bạn có thể bật Live cho '+label+'.'))
  }
  const saved=typed?(args.remember?'Đã mã hóa và lưu khóa trên Windows.':'Đã nhận khóa trong phiên.'):'Đã cập nhật quyền dùng ảnh.'
  report({save:saved,activate:'Đã bật Live cho '+label+'.',restore:'Đã mở khóa. Kiểm tra từng model trước khi bật Live.',
   disconnect:'Đã bỏ khóa khỏi phiên.',forget:'Đã quên khóa trên máy.',cloud:args.enabled?'Đã cho phép kiểm tra Cloud.':'Đã tắt Cloud và Live.'}[op])
  return
 }
 await load()
}
export async function start(){
 await load()
 if(portfolio){
  if(location.hash==='#video')$('#connection-video').scrollIntoView({block:'center'})
  page.onclick=e=>{
   if(e.target.dataset.do!=='refresh'||page.inert)return
   page.inert=true
   safe(async()=>{try{await load();report(info.enabled?'Đã cập nhật hạn mức.':info.notice,!info.enabled)}finally{page.inert=false}})
  }
  return
 }
 if(location.hash==='#video')$('#kling-key').scrollIntoView({block:'center'})
 page.oninput=syncControls
 page.onchange=e=>{if(e.target.id==='project'){selected=e.target.value;safe(load)}}
 page.onclick=e=>{
  const op=e.target.dataset.do
  if(!op||page.inert)return
  page.inert=true
  report('')
  safe(async()=>{try{await handle(op)}finally{page.inert=false}})
 }
}
