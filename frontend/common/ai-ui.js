import {groups,providers} from '../../shared/ai-contract.mjs'
let profile
export function workspaceProfile(){
 return profile??=fetch('./health').then(res=>res.json())
}
const style=document.createElement('link')
style.rel='stylesheet';style.href='./ai.css';document.head.append(style)
export async function access(body,key){
 const res=await fetch('./access',{method:'POST',headers:{'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:JSON.stringify(body)})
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
