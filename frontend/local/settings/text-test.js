import {contentFor,renderResults} from './text-results.js'
const element=name=>document.createElement(name)
function node(name,text){const el=element(name);el.textContent=text??'';return el}
const select=rows=>{const el=element('select');el.append(...rows.map(([value,label])=>new Option(label,value)));return el}
const label=(name,field)=>{const el=node('label',name);el.append(field);return el}
const usd=value=>value==null?'Chưa xác định':(value/1e9).toLocaleString('vi',{minimumFractionDigits:2,maximumFractionDigits:9})+' USD'
async function post(route,body){
 const response=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const value=await response.json()
 if(!response.ok)throw Object.assign(Error(value.error),{status:response.status})
 return value
}
export function confirmTextQuote(quote){
 const dialog=element('dialog');dialog.className='kh-dialog'
 const title=node('h2','Xác nhận gửi yêu cầu có phí');title.id='text-quote-title'
 dialog.setAttribute('aria-labelledby',title.id)
 const titles={idea:'Ý tưởng',script:'Kịch bản',analysis:'Phân tích',direction:'Định hướng',outline:'Dàn ý',dialogue:'Lời thoại',continuity:'Tính liên tục',rewrite:'Sửa cảnh',visualPrompt:'Mô tả hình ảnh',motionPrompt:'Chuyển động',characterText:'Nhân vật',environmentText:'Bối cảnh',shotText:'Chia shot',chapterText:'Viết chương'}
 const fields=node('p',quote.provider+' / '+quote.model+' · '+(titles[quote.task]||quote.task)+' × '+(quote.count??1))
 const balance=node('p','Dự án còn '+usd(quote.projectRemaining)+' · Đang giữ '+usd(quote.held)+' (trong đó chưa đối soát '+usd(quote.unresolved)+') · Đã xác nhận '+usd(quote.spent))
 const account=node('p','Số dư nhà cung cấp · '+(quote.credits==null?'Không xác định':quote.credits+' USD'))
 const quantities=node('p','Ước tính '+quote.estimatedInput+' token vào · Tối đa '+quote.maxOutput+' token ra')
 const cost=node('p','Dự kiến '+usd(quote.estimate)+' · Dự trù tối đa '+usd(quote.maximum)+' · Có thể dùng '+usd(quote.remaining))
 const hint=node('p','Dự trù nội bộ theo bảng giá đã ghim. Hóa đơn thực có thể khác khi đầu vào hoặc giá thay đổi.')
 const payload=element('details')
 payload.append(node('summary','Nội dung và schema gửi cho nhà cung cấp'),node('pre',JSON.stringify({messages:quote.messages,schema:quote.outputSchema},null,2)))
 const actions=element('form');actions.method='dialog';actions.className='lineup'
 const close=node('button','Hủy');close.value='cancel';close.autofocus=true
 const send=node('button','Xác nhận gửi một yêu cầu');send.value='submit';send.className='aiPrimary'
 actions.append(close,send);dialog.append(title,fields,cost,balance,account,hint,quantities,payload,actions)
 if(quote.warning)cost.append(node('strong',' · Sắp chạm hạn mức'))
 document.body.append(dialog);dialog.showModal()
 return new Promise(resolve=>dialog.addEventListener('close',()=>{resolve(dialog.returnValue==='submit');dialog.remove()},{once:true}))
}

const cases=[
 ['connection','01 · Kiểm tra kết nối',null,0,'API key hợp lệ, tài khoản thấy model và xác nhận hỗ trợ JSON Schema.'],
 ['ideas','02 · Ba ý tưởng theo dự án','ideas',1100,'Ba ý tưởng khác nhau, tiêu đề và logline tiếng Việt.'],
 ['script','03 · Kịch bản theo dự án','screenplay',2600,'Các cảnh liên tiếp, đúng thời lượng và nội dung đã chọn.'],
 ['characters','04 · Nhân vật','characters',1600,'Mỗi hồ sơ trỏ đúng tên đã xuất hiện trong kịch bản.'],
 ['environments','05 · Bối cảnh','environments',1600,'Địa điểm, thời gian và ánh sáng theo nguồn kịch bản.'],
 ['shots','06 · Chia cảnh thành shot','shots',1800,'Tổng frame của các shot bằng frame của cảnh.'],
 ['visual','07a · Visual prompt','enhance',1000,'Nhân vật, khung hình đầu/cuối, bố cục và ánh sáng.'],
 ['motion','07b · Motion prompt','motion',1000,'Chuyển động chủ thể, camera và trạng thái đầu/cuối.'],
 ['revision','08 · Sửa một cảnh','revision',1600,'So sánh thay đổi trước khi áp dụng, các cảnh khác giữ nguyên.'],
 ['locked','09 · Bảo vệ cảnh khóa','revision',1600,'Chọn cảnh đã khóa. Yêu cầu phải bị chặn trước khi gửi.'],
 ['continuity','10 · Kiểm tra liên tục','continuity',1800,'Cảnh được tham chiếu phải tồn tại trong bản đang xem.'],
 ['ad','11 · Quảng cáo sản phẩm','screenplay',2600,'Dùng brief quảng cáo 30 giây và CTA phù hợp.'],
 ['education','12 · Video giáo dục','screenplay',2600,'Có lời dẫn và ghi rõ dữ kiện cần kiểm chứng.'],
 ['outline','13 · Dàn ý video 5 phút','outline',1800,'Có cấu trúc cho nội dung 5 phút.'],
 ['chapter','Viết từng chương','chapter',3200,'Mỗi chương có checkpoint và khung thời gian xác định.']
]
const caseBrief={
 ideas:{topic:'Hai người hàng xóm gặp nhau ở tiệm bánh',genre:'Hài',category:'Phim ngắn',duration:30},
 script:{topic:'Chú sóc học cách chia sẻ hạt dẻ',genre:'Hoạt hình',category:'Hoạt hình',duration:30},
 ad:{topic:'Giới thiệu bình nước giữ nhiệt hư cấu',genre:'Quảng cáo',category:'Quảng cáo sản phẩm',duration:30},
 education:{topic:'Vì sao có ngày và đêm',genre:'Giáo dục',category:'Giáo dục',duration:60,narration:'yes'},
 outline:{topic:'Một ngày làm việc của nhóm cứu hộ động vật',genre:'Tài liệu',category:'Phim tài liệu',duration:300}
}
export async function renderTextTest(card,state){
 const casesField=select(cases.map(([id,name])=>[id,name])),project=select([['','Chọn dự án thử']])
 const scene=select([]),chapter=element('input'),criteria=node('p'),status=node('p');status.setAttribute('role','status')
 const invoice=element('input');invoice.inputMode='decimal';invoice.placeholder='0.00'
 const invoices=select([['','Chọn giao dịch cần đối soát']])
 let pendingRows=[]
 chapter.type='number';chapter.min='1';chapter.max='20';chapter.value='1'
 const sceneField=label('Cảnh áp dụng',scene),chapterField=label('Chương số',chapter)
 const results=node('div');results.className='results';results.setAttribute('aria-label','Nội dung dự án')
 const output=node('pre'),report=element('details');report.append(node('summary','Thông tin kỹ thuật và nhật ký'),output)
 const validation=node('p')
 casesField.value='ideas'
 let running,working=false,showSeq=0
 const action=(title,fn)=>{
  const button=node('button',title);button.type='button'
  button.onclick=async()=>{
   if(button.disabled||working&&button!==cancel)return
   if(button!==cancel){
    working=true
    for(const field of [project,casesField,scene,chapter])field.disabled=true
   }
   button.disabled=true;status.textContent=''
   try{await fn()}catch(error){status.textContent=error.message}
   finally{
    if(button!==cancel){
     working=false
     for(const field of [project,casesField,scene,chapter])field.disabled=false
    }
    button.disabled=false
   }
  }
  return button
 }
 const projectApi=(op,args={})=>post('studio',{id:project.value,op,...args})
 async function refresh(selected=project.value){
  const rows=await post('list',{})
  project.replaceChildren(new Option('Chọn dự án thử',''),...rows.filter(p=>p.status==='ACTIVE').map(p=>new Option(p.title,p.id)))
  project.value=selected
  resetReview()
  output.textContent='';report.open=false
  await show()
 }
 function current(){return cases.find(([id])=>id===casesField.value)}
 function display(v,step,data){
  renderResults(results,v,step,data,{action,save:async patch=>{
   if(v.id!==project.value)throw Error('Dự án đã thay đổi.')
   const saved=await projectApi('save',{...patch,rev:v.rev})
   display(saved,step,contentFor(saved.studio,step))
   status.textContent='Đã lưu bản nháp · Bản '+saved.rev
  },prepare:async next=>{
   output.textContent='';report.open=false
   if(next)casesField.value=next
   await show()
   status.textContent='Kiểm tra nội dung và dự toán trước khi gửi phiên bản mới.'
   const target=preview.hidden?casesField:preview
   target.focus()
  }})
 }
 async function show(){
  const seq=++showSeq
  results.replaceChildren()
  criteria.textContent=current()[4]
  sceneField.hidden=!['shots','enhance','motion','revision'].includes(current()[2])
  chapterField.hidden=current()[2]!=='chapter'
  const selected=scene.value
  sampleButton.hidden=!caseBrief[casesField.value]
  assemble.hidden=chapterField.hidden
  const id=project.value
  sampleButton.disabled=assemble.disabled=historyButton.disabled=!id
  editor.hidden=!id
  const linkOnly=!current()[2]
  link.hidden=!linkOnly&&connected
  activate.hidden=preview.hidden=true
  guidance.textContent=linkOnly?'Kiểm tra khóa và model trong mục Kết nối.':
   !connected?'Kết nối AI văn bản để chạy bài thử.':!id?'Chọn dự án ở bước 1.':''
  const v=id?await projectApi('get'):null
  if(id!==project.value||seq!==showSeq)return
  if(connected&&v&&!linkOnly){
   activate.hidden=!!v.connection.active
   preview.hidden=!activate.hidden
   guidance.textContent=activate.hidden?'Xem dự toán và xác nhận trước khi gửi.':'Bật Live cho phiên này để xem dự toán.'
  }
  scene.replaceChildren(new Option('Chọn cảnh',''),...(v?.studio?.script?.scenes??[]).map(s=>new Option(s.sceneNumber+' · '+s.title,s.sceneId)))
  if([...scene.options].some(o=>o.value===selected))scene.value=selected
  if(v&&current()[2])display(v,current()[2],contentFor(v.studio,current()[2],scene.value,Number(chapter.value)-1))
  validation.textContent=v?.duration?.some(row=>row.overrun)?'Có cảnh vượt thời lượng đọc ước tính. Xem dữ liệu thời lượng ở phần kết quả.':''
 }
 function connectLink(){const el=node('a','Mở kết nối AI văn bản');el.href='#text';return el}
 const connected=state.enabled&&state.entries.some(x=>x.group==='text'&&x.state==='READY')
 const audit=element('details')
 const decision=select([['','Chọn kết quả đối chiếu'],['BILLED','Có dòng hóa đơn tính phí'],['NOT_BILLED','Nhà cung cấp xác nhận không tính phí']])
 const documentId=element('input')
 documentId.autocomplete='off';documentId.maxLength=96
 const proof=element('div'),amount=label('Số tiền thực tế (USD)',invoice),summary=node('p')
 proof.append(node('p','Thiếu mã phản hồi. Giữ ngân sách cho đến khi đối chiếu đúng lượt với hóa đơn hoặc hỗ trợ của nhà cung cấp. Chỉ nhập mã chứng từ riêng cho lượt này. Không nhập khóa hay nội dung hóa đơn.'),
  label('Bằng chứng',decision),label('Mã dòng hóa đơn hoặc phiếu hỗ trợ',documentId))
 audit.append(node('summary','Đối soát theo chứng từ'),label('Yêu cầu',invoices),summary,proof,amount)
 project.onchange=()=>{
  resetReview()
  output.textContent='';report.open=false
  show().catch(error=>{status.textContent=error.message})
 }
 casesField.onchange=scene.onchange=chapter.onchange=()=>{
  output.textContent='';report.open=false;status.textContent=''
  show().catch(error=>{status.textContent=error.message})
 }
 const create=action('Tạo dự án thử và đặt trần 0,10 USD',async()=>{
  const withTime=new Date().toLocaleTimeString('vi')
  const created=await post('create',{doc:{title:'Kiểm thử Text AI · '+withTime,ratio:'16:9',secs:4,count:3,shots:[],audio:false}})
  await post('ai-settings',{op:'save-budget',project:created.id,scope:'PROJECT',usd:'0.10',warn:80,parallel:1,retries:0,regenerations:0,revision:0})
  await refresh(created.id)
  status.textContent='Đã tạo dự án thử độc lập và đặt ngân sách.'
 })
 const sampleButton=action('Dùng nội dung mẫu',async()=>{
  const sample=caseBrief[casesField.value]
  if(!project.value||!sample)throw Error('Chọn dự án và bài thử có brief mẫu.')
  const v=await projectApi('get')
  if(v.studio.status==='APPROVED'||v.studio.locked.length||v.studio.proposal)throw Error('Bản đã bảo vệ. Tạo dự án thử riêng để dùng mẫu.')
  if(v.studio.brief.topic&&!confirm('Thay nội dung hiện tại của dự án bằng mẫu đã chọn?'))return
  await projectApi('save',{rev:v.rev,brief:{...v.studio.brief,...sample,language:'Tiếng Việt'}})
  await show()
  status.textContent='Đã lưu nội dung mẫu.'
 })
 const activate=action('Bật Live cho phiên này',async()=>{
  if(!project.value)throw Error('Chọn dự án thử.')
  const v=await projectApi('get')
  if(!v.connection.ready)throw Error('Hãy nhập khóa trong cấu hình Text AI và kiểm tra kết nối.')
  if(!confirm('Bật Live cho phiên này? Mỗi lần gửi vẫn cần xem dự toán và xác nhận.'))return
  await projectApi('activate',{rev:v.rev,provider:v.access.provider,model:v.access.model,confirm:true})
  await show()
  status.textContent='LIVE TEXT AI · Sẽ yêu cầu xác nhận từng lần gửi.'
 })
 const preview=action('Xem trước và chạy bài thử',async()=>{
  if(!project.value)throw Error('Chọn dự án thử.')
  const [id,name,step,outputLimit]=current()
  if(!step){location.hash='text';return}
  const v=await projectApi('get'),args={rev:v.rev,step,outputLimit,modelId:v.access.provider+':'+v.access.model,
   expectedProvider:v.access.provider,expectedModel:v.access.model,token:crypto.randomUUID(),operation:crypto.randomUUID(),
   sceneId:sceneField.hidden?'':scene.value,...(step==='ideas'?{count:3,instruction:'Đề xuất ba ý tưởng khác nhau theo mô tả của dự án'}:{}),
   ...(step==='revision'?{instruction:'Rút gọn hành động và giữ nguyên các chi tiết cần tính liên tục.'}:{}),
   ...(step==='chapter'?{chapter:Number(chapter.value)-1,fps:24}:{})}
  if(id==='locked'&&!v.studio.locked.includes(scene.value))throw Error('Chọn cảnh đã khóa để thử.')
  if(step==='screenplay'&&v.studio.script&&!confirm('Tạo phiên bản kịch bản mới? Bản cũ nằm trong lịch sử. Bản đã duyệt cần xem xét đề xuất riêng.'))return
  const quote=await projectApi('preview',args)
  if(!await confirmTextQuote(quote))return
  status.textContent='Đang chờ phản hồi của '+quote.provider
  cancel.hidden=false
  running={id:project.value,token:args.token}
  const start=performance.now()
  try{
   const result=await projectApi('generate',{...args,confirmation:quote.nonce})
   const data=contentFor(result.studio,step,args.sceneId,args.chapter)
   display(result,step,data)
   const ledger=await post('ai-settings',{op:'history',project:running.id}).catch(()=>[])
   const row=ledger.find(item=>item.id===args.token)
   output.textContent=JSON.stringify({test:name,elapsedMs:Math.round(performance.now()-start),
    project:result.id,revision:result.rev,scene:args.sceneId,request:args.token,provider:quote.provider,model:quote.model,
    estimate:usd(quote.estimate),confirmed:usd(row?.actual),state:row?.state,ledger:row,content:data},null,2)
   report.open=false;status.textContent='Đã nhận kết quả. Đối chiếu tiêu chí trước khi duyệt.'
  }finally{running=null;cancel.hidden=true}
 })
 const cancel=action('Hủy yêu cầu đang chạy',async()=>{
  if(running)await post('studio',{op:'cancel',...running})
 })
 const assemble=action('Ghép các chương đã hoàn thành',async()=>{
  const v=await projectApi('get')
  await projectApi('assemble-chapters',{rev:v.rev})
  status.textContent='Mở Xưởng biên kịch để kiểm tra bản ghép.'
 })
 const reference=row=>row.provider_job||row.receipt?.providerRequest||row.receipt?.generationId
 const selectedReview=()=>pendingRows.find(row=>row.id===invoices.value&&row.project===project.value)
 function selectReview(){
  const row=selectedReview()
  decision.value=documentId.value=invoice.value=''
  summary.textContent=row?[row.model,row.task,new Date(row.created).toLocaleString('vi'),usd(row.reserved),row.id].join(' · '):''
  proof.hidden=!row||!!reference(row)
  amount.hidden=!row||!reference(row)
  lookup.hidden=!row?.provider_job||row.provider!=='openrouter'
  saveInvoice.hidden=!row
 }
 function resetReview(rows=[]){
  pendingRows=rows
  invoices.replaceChildren(new Option('Chọn giao dịch cần đối soát',''),...rows.map(row=>
   new Option(row.provider+' · '+(reference(row)||'Thiếu mã · '+row.id),row.id)))
  audit.hidden=!rows.length
  audit.open=!!rows.length
  selectReview()
 }
 async function loadHistory(){
  const id=project.value
  if(!id)throw Error('Chọn dự án thử.')
  const history=await post('ai-settings',{op:'history',project:id})
  // An older running server may already be serving the new static files.
  let unresolved
  try{unresolved=await post('ai-settings',{op:'unresolved',project:id})}
  catch(error){if(error.status!==404)throw error}
  if(project.value!==id)return
  output.textContent=JSON.stringify(history,null,2);report.open=false
  if(!unresolved){
   resetReview(history.filter(row=>row.state==='UNKNOWN'&&reference(row)))
   status.textContent='Máy chủ hiện tại chỉ hỗ trợ đối soát khi đã có mã giao dịch.'
   return
  }
  resetReview(unresolved)
  if(!unresolved.length)status.textContent='Không có giao dịch chờ đối soát.'
 }
 const historyButton=action('Xem lịch sử và đối soát',loadHistory)
 const lookup=action('Tra cứu phí OpenRouter',async()=>{
  const row=selectedReview()
  if(!row||!confirm('Tra cứu phí của yêu cầu OpenRouter '+row.id+'?'))return
  await projectApi('reconcile-live',{request:row.id})
  if(row.project===project.value)await loadHistory()
 })
 const saveInvoice=action('Xác nhận đối soát',async()=>{
  const row=selectedReview()
  if(!row)return
  const ref=reference(row),free=!ref&&decision.value==='NOT_BILLED'
  if(!ref&&(!decision.value||!documentId.value.trim()))throw Error('Chọn kết quả và nhập mã chứng từ.')
  const dollars=invoice.value.trim()
  if(!free&&!dollars)throw Error('Nhập số tiền trên hóa đơn.')
  const result=free?'giải phóng khoản giữ do nhà cung cấp xác nhận không tính phí':'ghi nhận '+dollars+' USD'
  if(!confirm('Đã đối chiếu đúng giao dịch '+row.id+' với chứng từ và xác nhận '+result+'?'))return
  if(ref)await projectApi('invoice-live',{request:row.id,reference:ref,usd:dollars})
  else await post('ai-settings',{op:'review-missing',project:row.project,request:row.id,provider:row.provider,model:row.model,
   updated:row.updated,documentId:documentId.value.trim(),decision:decision.value,confirmed:true,...(free?{}:{usd:dollars})})
  if(row.project!==project.value)return
  await loadHistory()
  status.textContent='Đã đối soát theo chứng từ. Không gửi lại yêu cầu tạo nội dung.'
 })
 invoices.onchange=selectReview
 decision.onchange=()=>{
  amount.hidden=decision.value!=='BILLED'
  invoice.value=''
 }
 audit.append(lookup,saveInvoice)
 resetReview()
 const editor=node('a','Mở Xưởng biên kịch của dự án');editor.href='./studio.html'
 editor.onclick=event=>{event.preventDefault();if(project.value)location.assign('./studio.html?id='+encodeURIComponent(project.value))}
 card.classList.add('test-setup')
 function step(title,...children){
  const group=node('div')
  group.className='api-step'
  group.append(node('h3',title),...children)
  return group
 }
 const link=connectLink(),guidance=node('p')
 const controls=node('div');controls.className='lineup'
 cancel.hidden=true
 activate.className=preview.className='aiPrimary'
 controls.append(link,activate,preview,cancel)
 const tools=element('details')
 tools.append(node('summary','Lịch sử và đối soát chi phí'),historyButton,audit)
 card.append(node('p',state.enabled?'Thử từng tác vụ trước khi dùng trong dự án chính.':'Live đang tắt. Bạn có thể chuẩn bị dự án và xem tiêu chí mà không gửi yêu cầu.'),
  step('Chọn dự án thử',label('Dự án',project),create),
  step('Chọn bài thử',label('Bài thử',casesField),criteria,sceneField,chapterField,validation,sampleButton,assemble),
  step('Kiểm tra và xác nhận',guidance,controls,status),
  results,report,tools,editor)
 await refresh(new URLSearchParams(location.hash.split('?')[1]).get('project')??'')
}
