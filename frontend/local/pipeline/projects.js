import {page,esc,story,api,go,report,safe,button,link,newVisitor,ensureSession} from './workspace.js'
const steps=['Kịch bản','Hình ảnh','Clip','Lồng tiếng và xuất']
let visible
const trashView=()=>location.hash==='#trash'
window.addEventListener('hashchange',()=>safe(start))
window.addEventListener('pagehide',()=>visible?.disconnect())
window.addEventListener('pageshow',e=>{
 if(e.persisted)for(const v of page.querySelectorAll('video[data-preview]'))visible?.observe(v)
})
export async function start(){
 const trash=trashView()
 const examples=newVisitor&&!trash
 const projects=trash?(newVisitor?[]:(await api('list',{})).filter(p=>p.status==='DELETED').sort((a,b)=>b.updated.localeCompare(a.updated))):
  examples?(await import('../../../shared/portfolio-starters.mjs')).starters:
  (await story('projects')).sort((a,b)=>b.updated.localeCompare(a.updated))
 const cards=projects.map(p=>{
  if(trash)return '<article class="pad stack" data-id="'+p.id+'"><small>Đã xóa · '+esc(new Date(p.updated).toLocaleString('vi'))+'</small><h3>'+esc(p.title)+'</h3>'+button('Khôi phục','restore')+'</article>'
  const archived=p.status==='ARCHIVED'
  return '<article data-id="'+p.id+'"><a href="'+go('pipeline.html',p.id)+'" class="cover">'+
   (p.preview?'<img loading="lazy" decoding="async" src="./'+esc(p.preview)+'" alt="">':p.file?'<video preload="none" data-preview="./'+esc(p.file)+'#t=0.1" muted></video>':'<span>▷</span>')+'</a>'+
   '<div class="pad"><div class="row between"><small>'+(archived?'Đã lưu trữ':p.file?'Đã xuất':steps[p.step-1])+'</small><details class="menu"><summary aria-label="Quản lý dự án">•••</summary><div class="stack">'+
   (archived?button('Mở lại','restore'):button('Đổi tên','rename')+button('Nhân bản','duplicate')+button('Sao lưu','backup')+button('Lưu trữ','archive'))+
   button('Phục hồi bản sao','recover')+(examples?button('Xóa dự án','delete'):'')+'</div></details></div><h3>'+esc(p.title)+'</h3><div class="row">'+(archived?'':'<a class="btn" href="'+go('pipeline.html',p.id)+'">Tiếp tục</a>')+
   (p.file?link('Tải kết quả',p.file):'')+(examples?'':button('Xóa','delete'))+'</div></div></article>'
 })
 visible?.disconnect()
 for(const video of page.querySelectorAll('video[src]')){video.removeAttribute('src');video.load()}
 const grid='<section class="grid">'+cards.join('')+'</section>'
 page.innerHTML=trash?'<div class="row between title"><h1>Thùng rác</h1><a class="btn" href="#">Về dự án</a></div>'+
  (cards.length?grid:'<section class="empty"><h2>Thùng rác trống</h2></section>'):
  '<div class="row between title"><h1>Dự án gần đây</h1><div class="row">'+(examples?'':'<a class="btn" href="#trash">Thùng rác</a>')+'<a class="btn main" href="./pipeline.html">＋ Tạo video</a></div></div>'+
 (cards.length?grid:'<section class="empty"><div class="film">▷</div><h2>Kể câu chuyện đầu tiên</h2><p>Nhập ý tưởng hoặc dán kịch bản của bạn. Có thể dùng hoàn toàn tư liệu có sẵn.</p><a class="btn main" href="./pipeline.html">Tạo video</a></section>')
 const previews=page.querySelectorAll('video[data-preview]')
 if(previews.length){
  visible=new IntersectionObserver(entries=>{
   for(const {target:v,isIntersecting} of entries){
    if(!v.isConnected)continue
    if(isIntersecting&&!v.hasAttribute('src')){v.preload='metadata';v.src=v.dataset.preview}
    if(!isIntersecting&&v.hasAttribute('src')){v.removeAttribute('src');v.load()}
   }
  })
  for(const v of previews)visible.observe(v)
 }
 page.onclick=e=>safe(async()=>{
  const op=e.target.dataset.do
  if(!op||page.inert)return
  const id=e.target.closest('article').dataset.id
  const selected=projects.find(x=>x.id===id)
  if(!selected)return
  if(op==='delete'&&!confirm('Chuyển “'+selected.title+'” vào thùng rác? Bạn có thể khôi phục trong mục Thùng rác.'))return
  page.inert=true
  try{
   if(!await ensureSession())return
   const p=examples?await story('open',{id}):selected
   const b={id:p.id,rev:p.rev}
   if(op==='rename'&&!(b.title=prompt('Tên mới',p.title)?.trim()))return
   if(op==='recover'){
    const snapshots=await api('snapshots',b)
    if(!snapshots.length)throw Error('Chưa có bản sao.')
    const n=prompt('Chọn số bản sao để phục hồi thành dự án mới\n'+snapshots.map((s,i)=>(i+1)+' · '+new Date(s.created).toLocaleString('vi')).join('\n'),'1')
    if(!n)return
    b.snapshot=snapshots[Number(n)-1]?.id
   }
   await api(op,b)
   await start()
   report(op==='delete'?'Đã chuyển vào thùng rác.':op==='restore'?'Đã khôi phục dự án.':op==='backup'?'Đã sao lưu cả tư liệu.':'Đã cập nhật dự án.')
  }finally{page.inert=false}
 })
}
