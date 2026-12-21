import {workspaceProfile} from '../../common/ai-ui.js'
export const $=(q,parent=document)=>parent.querySelector(q)
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const page=$('#page')
export const params=new URLSearchParams(location.search)
export const project=params.get('id')
export const report=(s,bad=false)=>{const m=$('#message');m.textContent=s;m.className=bad?'error':''}
// The editor is inert during an action. Keep its live status outside that subtree.
export async function withAIProgress(op,message,task){
 const status=$('#aiProgress')
 const trigger=page.querySelector('button[data-do="'+op+'"]')
 const original=trigger?.textContent
 page.setAttribute('aria-busy','true')
 status.textContent=message
 if(trigger){
  trigger.classList.add('ai-wait')
  trigger.textContent=message
 }
 try{return await task()}
 finally{
  status.textContent=''
  page.removeAttribute('aria-busy')
  if(trigger?.isConnected){
   trigger.classList.remove('ai-wait')
   trigger.textContent=original
  }
 }
}
export const api=async(route,data,key)=>{
 const r=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:JSON.stringify(data)})
 const value=await r.json()
 if(!r.ok)throw Object.assign(Error(value.error||'Không thực hiện được thao tác.'),{status:r.status})
 return value
}
export const story=(action,body={})=>api('pipeline',{op:'story',action,...body})
export function download(name,text){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export const go=(path,id=project)=>'./'+path+(id?'?id='+encodeURIComponent(id):'')
export const button=(name,action,primary=false)=>'<button data-do="'+esc(action)+'" class="'+(primary?'main':'')+'">'+esc(name)+'</button>'
export const link=(name,file,save='')=>'<a class="btn" href="./'+esc(file)+'" download="'+esc(save)+'">'+esc(name)+'</a>'
export const check=(label,key,v)=>'<label class="check"><input data-key="'+key+'" type="checkbox" '+(v?'checked':'')+'>'+label+'</label>'
export const field=(label,key,value,type='text',attrs='')=>'<label>'+label+(type==='area'?'<textarea rows="3" data-key="'+key+'" '+attrs+'>'+esc(value)+'</textarea>':'<input type="'+type+'" data-key="'+key+'" value="'+esc(value)+'" '+attrs+'>')+'</label>'
export const upload=(name,kind,accept,many=false)=>'<label class="btn upload">'+name+'<input aria-label="'+name+'" type="file" data-file="'+kind+'" accept="'+accept+'" '+(many?'multiple':'')+'></label>'
export async function safe(fn){
 try{await fn()}catch(e){report(e.message||'Không thể lưu. Kiểm tra máy chủ và thử lại.',true)}
}
const path=location.pathname.split('/').pop()
const groups=['Dự án','Tạo video','Cài đặt']
const index=path==='api-settings.html'||path==='studio.html'&&location.hash==='#settings'?2:!path||path==='index.html'?0:1
const routes=['./',go('pipeline.html'),go('api-settings.html')]
const nav=groups.map((name,i)=>'<a '+(index===i?'aria-current="page"':'')+' href="'+routes[i]+'">'+name+'</a>').join('')
$('nav').innerHTML=nav
$('#palette .stack').innerHTML=nav
$('#search').onclick=()=>$('#palette').showModal()
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').click()}
})
document.title=groups[index]+' · Khung Hình'
export let portfolio=false
export let newVisitor=false
async function openSession(){
 const response=await fetch('./portfolio/session',{method:'POST',headers:{Accept:'application/json'},redirect:'error'})
 if(!response.ok){
  page.innerHTML='<section class="empty"><h2>Các phiên chỉnh sửa đang bận</h2><p>Hãy thử lại sau hoặc xem bản Demo trong lúc chờ.</p><div class="row"><button class="main" id="retry">Thử lại</button><a class="btn" href="/showcase">Mở bản Demo</a></div></section>'
  $('#retry').onclick=()=>location.reload()
  return false
 }
 return true
}
export async function ensureSession(){
 if(!newVisitor)return true
 // Two tabs opened together should reuse the same HttpOnly cookie.
 const started=navigator.locks?await navigator.locks.request('kh-portfolio-session',openSession):await openSession()
 if(started)newVisitor=false
 return started
}
safe(async()=>{
 const profile=await workspaceProfile()
 portfolio=profile.portfolioMode==='official'
 newVisitor=portfolio&&profile.needsSession===true
 if(portfolio){
  $('#palette .stack').insertAdjacentHTML('beforeend','<a href="/showcase">Giới thiệu và Demo</a>')
  if(index!==0&&!await ensureSession())return
 }
 const module=await [()=>import('./projects.js'),()=>import('./story.js'),()=>import('./connections.js')][index]()
 await module.start(path)
})
