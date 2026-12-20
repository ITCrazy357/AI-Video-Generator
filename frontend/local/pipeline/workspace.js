import {workspaceProfile} from '../../common/ai-ui.js'
export const $=(q,parent=document)=>parent.querySelector(q)
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const page=$('#page')
export const params=new URLSearchParams(location.search)
export const project=params.get('id')
export const report=(s,bad=false)=>{const m=$('#message');m.textContent=s;m.className=bad?'error':''}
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
const usd=n=>(n/1e9).toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD'
async function trialSettings(){
 const balance=await api('access',{op:'list'})
 const available=balance.enabled&&Math.min(balance.session,balance.trial)>=100000000
 page.innerHTML='<div class="row between title"><h1>Cài đặt</h1><a class="btn" href="/portfolio">Về trang giới thiệu</a></div>'+
  '<section class="panel stack"><h2>OpenAI · '+(available?'Dùng thử':balance.enabled?'Đã hết hạn mức':'Tạm ngưng')+'</h2>'+
  '<p>Chủ ứng dụng chi trả cho kịch bản và ảnh. Mỗi lần gửi đều có bản xem trước để bạn xác nhận. Vui lòng tránh gửi thông tin riêng tư.</p>'+
  (balance.enabled?'<div class="row"><b>Phiên này còn '+usd(balance.session)+' / 0,50 USD</b><span>Hạn mức chung còn '+usd(balance.trial)+' / 2,00 USD</span></div>'+
  '<p>Mỗi kịch bản giữ 0,10 USD. Mỗi ảnh giữ 0,20 USD cộng 0,05 USD cho mỗi ảnh tham chiếu. Khoản đã giữ không tự hoàn lại.</p>':'')+
  '<p>Bạn luôn có thể tự viết kịch bản, nhập clip hoặc dựng từ ảnh tĩnh bằng FFmpeg.</p></section>'+
  '<section class="panel stack"><h2>Dữ liệu phiên</h2><p>Tối đa 60 giây, 30 clip và 4 lần dựng. Mỗi tệp tải lên tối đa 12 MiB, kho tạm 96 MiB. Tải kết quả trước khi rời xưởng. Phiên có thể mất khi máy chủ khởi động lại hoặc sau 15 phút không hoạt động.</p></section>'
}
safe(async()=>{
 portfolio=(await workspaceProfile()).portfolioMode==='official'
 if(portfolio&&index===2)return trialSettings()
 const module=await [()=>import('./projects.js'),()=>import('./story.js'),()=>import('./connections.js')][index]()
 await module.start(path)
})
