import {page,$,api,story,project,esc,button,report,safe,go} from './workspace.js'
import {access} from '../../common/ai-ui.js'

const targets={text:['Kịch bản','openai','gpt-6.1-terra'],image:['Hình ảnh','openai','gpt-image-2.6-flare'],video:['Google Veo','google','veo-3.1-generate-001']}
const money=n=>n==null?'chưa đối soát':(n/1e9).toLocaleString('vi',{minimumFractionDigits:2,maximumFractionDigits:9})+' USD'
const states={PENDING:'Đang xử lý',RESERVED:'Đã giữ ngân sách',SUBMITTING:'Đang gửi',UNKNOWN:'Cần đối soát',SETTLED:'Đã đối soát',RELEASED:'Đã giải tỏa'}
let info,selected,policy,history=[]
const settings=(op,body={})=>api('ai-settings',{op,project:selected,...body})
function status(group){
 const entry=info.entries.find(e=>e.group===group)
 const state=entry.generated?'Đã tạo thành công':entry.active?'Đã kiểm tra · Live đang bật':entry.state==='READY'?'Đã kiểm tra · Live tắt':entry.checkedAt?entry.reason:'Chưa kiểm tra'
 const note=group==='video'&&entry.checkedAt&&!entry.priceConfirmed?' · Đã kiểm tra IAM. Chưa xác minh giá hoặc hạn ngạch, chỉ có thể tra cứu tác vụ.':''
 return '<div class="stack"><div><b>'+targets[group][0]+'</b><small>'+esc(state+note)+'</small></div><div class="row">'+
 button('Kiểm tra '+targets[group][0].toLowerCase(),'test:'+group)+button('Bật Live','activate:'+group)+'</div></div>'
}
async function load(){
 let canReview=true
 info=await access({op:'list'})
 const projects=(await story('projects')).filter(p=>p.status==='ACTIVE')
 selected=selected||project||projects[0]?.id
 if(selected){
  policy=(await settings('budgets')).find(x=>x.scope==='PROJECT')
  history=await settings('history')
  if(policy?.unresolved||history.some(r=>r.state==='UNKNOWN')){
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
 const saved=info.entries.find(x=>x.group==='text').hasKey
 const disk=info.vault.saved.includes('openai')
 page.innerHTML='<div class="title row between"><h1>Cài đặt</h1>'+button(info.enabled?'Tắt Cloud và Live':'Cho phép kiểm tra Cloud','cloud:text',!info.enabled)+'</div>'+
 '<div class="writing"><article class="panel stack"><h2>OpenAI</h2><p>'+(saved?'Đã lưu khóa · phiên này':'Chưa lưu khóa trong phiên')+(disk?' · Có bản ghi nhớ Windows':'')+'</p>'+
 '<label>Khóa OpenAI<input id="key" type="password" autocomplete="off" placeholder="'+(saved?'Để trống nếu giữ nguyên':'Nhập khóa trên máy này')+'"></label>'+
 '<label class="check"><input id="share" type="checkbox" '+(info.shared.includes('openai')?'checked':'')+'>Cho phép dùng cùng khóa để tạo ảnh</label>'+
 (info.vault.supported?'<label class="check"><input id="remember" type="checkbox">Ghi nhớ bằng Windows DPAPI</label>':'')+
 '<div class="row">'+button('Lưu khóa','save:text')+(disk?button('Mở khóa đã ghi nhớ','restore:text')+button('Quên trên máy','forget:text'):'')+
 (saved?button('Bỏ khỏi phiên','disconnect:text'):'')+'</div><small>Kiểm tra từng model. Nếu thiếu quyền, kiểm tra quyền API và xác minh tổ chức OpenAI.</small>'+
 status('text')+status('image')+'</article><div class="stack"><article class="panel stack">'+status('video')+
 '<p>Google Cloud · us-central1 · 720p</p><small>Trên máy chủ, đặt KH_GOOGLE_PROJECT và đăng nhập gcloud auth application-default login. Cần quyền dự đoán và hạn ngạch Veo 3.1. Không dán tệp tài khoản dịch vụ.</small>'+
 '<small>Kiểm tra IAM riêng. Chỉ tạo sau khi xác minh hạn ngạch và đơn giá cho dự án Cloud.</small></article>'+
 '<article class="panel stack"><h2>Giới hạn chi phí</h2>'+(selected?'<label>Dự án<select id="project">'+projects.map(p=>'<option value="'+p.id+'" '+(p.id===selected?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></label>'+
 '<label>Trần dự án (USD)<input id="budget" inputmode="decimal" value="'+(policy?policy.cap/1e9:'')+'"></label>'+
 '<label>Số yêu cầu tối đa đang chờ kết quả hoặc đối soát<input id="parallel" type="number" min="1" max="32" value="'+(policy?.parallel||8)+'"></label>'+
 '<small>Đang giữ '+money(policy?.held||0)+' · còn '+money(policy?.remaining||0)+'. Đây là trần nội bộ.</small>'+button('Lưu giới hạn','budget')+
 '<details><summary>Lịch sử phí và đối soát</summary>'+(canReview?'':'<p>Máy chủ hiện tại chỉ hỗ trợ xem lịch sử. Cần cập nhật để đối soát.</p>')+history.map((r,i)=>'<div class="panel"><b>'+esc(r.provider)+' · '+esc(r.task)+'</b><p>'+esc(states[r.state]||r.state)+(r.actual!=null?' · '+money(r.actual):'')+'</p><small>'+new Date(r.created).toLocaleString('vi')+' · dự toán '+money(r.reserved)+'</small>'+
 (r.provider_job?'<small>Mã nhà cung cấp · '+esc(r.provider_job)+'</small>':'')+
 (canReview&&r.state==='UNKNOWN'?button('Đối soát bằng chứng từ','review:'+i):'')+'</div>').join('')+'</details>':'<p>Giới hạn được đặt riêng cho từng dự án. Mở dự án để đặt trần.</p>')+'</article></div></div>'+
 (project?'<p><a class="btn" href="'+go('pipeline.html')+'">Quay lại dự án</a></p>':'')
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
  const shared=$('#share').checked
  const args={op,group,provider,model,mode:'cloud',shared,challenge:info.challenge,confirmed:true}
  if(op==='cloud')args.enabled=!info.enabled
  if(op==='forget')args.onDisk=true
  if(op==='disconnect')args.revoke=true
  if(op==='save'){
   if(!$('#key').value)throw Error('Nhập khóa OpenAI vào ô mật khẩu.')
   args.remember=!!$('#remember')?.checked
  }
  if((args.remember||['forget','restore','activate','cloud'].includes(op))&&!confirm('Xác nhận '+({forget:'quên khóa đã ghi nhớ trên Windows',restore:'mở khóa vào RAM',activate:'bật Live cho '+targets[group][0],cloud:args.enabled?'cho phép kiểm tra Cloud':'tắt Cloud',save:'ghi nhớ khóa trên Windows'}[op])+'?'))return
  if(group==='image'&&!info.shared.includes('openai'))throw Error('Cần lưu khóa với quyền dùng cho ảnh.')
  if(op==='test'&&!info.enabled)throw Error('Cho phép kiểm tra Cloud trước.')
  if(op==='test'&&group==='text'&&!info.entries.find(e=>e.group==='text').hasKey)throw Error('Lưu khóa trước khi kiểm tra.')
  const result=await access(args,op==='save'?$('#key').value:undefined)
  $('#key').value=''
  if(result.notice)report(result.notice,true)
 }
 await load()
}
export async function start(){
 await load()
 page.onchange=e=>{if(e.target.id==='project'){selected=e.target.value;safe(load)}}
 page.onclick=e=>{
  if(!e.target.dataset.do)return
  const op=e.target.dataset.do
  page.inert=true
  report('')
  safe(async()=>{try{await handle(op)}catch(e){await load();throw e}finally{page.inert=false}})
 }
}
