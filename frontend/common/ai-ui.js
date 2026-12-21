import {groups,providers} from '../../shared/ai-contract.mjs'
let profile
export function workspaceProfile(){
 return profile??=fetch('./health').then(res=>res.json())
}
const style=document.createElement('link')
style.rel='stylesheet';style.href='./ai.css';document.head.append(style)
export async function access(body,key){
 const res=await fetch('./access',{method:'POST',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:JSON.stringify(body)})
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error),{access:result.access})
 return result
}
export function settings(group='overview'){
 // Keep the original document, unsaved inputs, scene selection and scroll position alive.
 const id=document.querySelector('#palette')&&new URL(location.href).searchParams.get('id')
 const child=window.open('./api-settings.html'+(id?'?id='+encodeURIComponent(id):'')+'#'+group,'_blank')
 if(!child)throw Error('Cho phép mở thẻ Quản lý API để giữ nguyên bản nháp.')
}
const entry=document.querySelector('#apiCenter')
if(entry)entry.onclick=()=>settings()
let modal,checking=false
export function notify(info,action){
 if(modal?.open)return
 if(!modal){
  modal=document.createElement('dialog')
  modal.id='aiNotice';modal.setAttribute('aria-labelledby','aiTitle')
  modal.innerHTML='<div class="aiTop"><span aria-hidden="true">⚠</span><h2 id="aiTitle">Không thể sử dụng AI</h2></div><p id="aiMessage"></p><dl></dl><div class="aiButtons"><button>Đóng</button><button class="aiPrimary">Cấu hình API</button></div>'
  document.body.append(modal)
  modal.querySelector('button').onclick=()=>modal.close()
 }
 modal.querySelector('#aiMessage').textContent=info.message
 modal.querySelector('.aiPrimary').textContent=info.portfolio?'Xem Cài đặt':'Cấu hình API'
 const list=modal.querySelector('dl');list.replaceChildren()
 for(const [name,value] of [['Nhóm',groups[info.group][1]],['Thao tác',action],['Nhà cung cấp',providers[info.provider]||'Chưa chọn'],['Model',info.model],['Nguyên nhân',info.reason!==info.message?info.reason:null]]){
  if(!value)continue
  const dt=document.createElement('dt'),dd=document.createElement('dd')
  dt.textContent=name;dd.textContent=value;list.append(dt,dd)
 }
 modal.querySelector('.aiPrimary').onclick=()=>{settings(info.group);modal.close()}
 modal.showModal()
}
export async function allow(group,capability,action){
 if(checking||modal?.open)return null
 checking=true
 try{
  const info=await access({op:'check',group,capability})
  if(info.allowed)return info
  notify(info,action)
  return null
 }finally{checking=false}
}

const element=name=>document.createElement(name)
function node(name,text){const el=element(name);el.textContent=text??'';return el}
const usd=value=>value==null?'Chưa xác định':(value/1e9).toLocaleString('vi',{minimumFractionDigits:2,maximumFractionDigits:9})+' USD'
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
