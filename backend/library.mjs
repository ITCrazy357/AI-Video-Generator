import {all,run,now,tx} from './database.mjs'
import {read,current} from './repository.mjs'
import {images,decode,validImage,writeImage} from './images.mjs'
import {check,conflict} from './errors.mjs'
import {text} from './validators.mjs'
import {blank,kinds,views,related,find,same} from '../shared/creative.mjs'

const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
export async function load(id){
 const p=await read(id)
 const rows=await all('SELECT seq,doc,created,changed FROM library_versions WHERE project=? ORDER BY seq',id)
 const scripts=(await all("SELECT rev,json_extract(doc,'$.studio.script') body FROM scripts WHERE project=? AND json_extract(doc,'$.studio.status')='APPROVED' ORDER BY rev DESC",id))
 .filter(r=>r.body).map(r=>({rev:r.rev,script:JSON.parse(r.body)}))
 const history={}
 let items=[]
 for(const row of rows){
  const a=JSON.parse(row.doc)
  if(a.type==='frame')continue
  ;(history[a.id]??=[]).push({...a,created:row.created})
  const i=items.findIndex(x=>x.id===a.id)
  if(i<0)items.push(a);else items[i]=a
 }
 return {id,title:p.title,rev:p.rev,seq:rows.at(-1)?.seq||0,scripts,items,history,
  images:(await images(id)).map(r=>({...r,id:r.image,ok:validImage(r)}))}
}
function fields(obj,data,a){
 check(obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length<=150)
 for(const [k,v] of Object.entries(obj)){
  check(text(k,100).trim()&&!(k in Object.prototype)&&typeof v==='string')
  text(v,12000)
  if(v&&Object.hasOwn(related,k)){
   const target=find(data.items,v)
   check(target&&target.id!==a.id&&target.type===related[k],'Liên kết không hợp lệ • '+k)
   if(k==='Bản gốc')check(!target.fields[k]&&!data.items.some(x=>x.fields[k]===a.id),'Biến thể chỉ kế thừa một cấp.')
   if(k==='Trang phục')check(!target.fields['Chủ nhân']||target.fields['Chủ nhân']===a.id,'Trang phục thuộc nhân vật khác.')
  }
 }
}
function validate(a,old,data){
 check(a&&uuid(a.id)&&typeof a.type==='string'&&Object.hasOwn(kinds,a.type)&&text(a.name,500).trim(),'Hãy đặt tên hồ sơ.')
 check(!old||old.type===a.type&&old.source===a.source,'Không thể đổi loại hoặc nguồn.')
 check(a.source===null||data.scripts.some(x=>x.rev===a.source),'Cần bản kịch bản đã duyệt.')
 check(typeof a.archived==='boolean'&&(!a.primary||a.type==='style'&&!a.archived))
 check([a.locks,a.links,a.refs,a.prompts].every(Array.isArray))
 check(JSON.stringify(a).length<2000000,'Hồ sơ quá lớn.')
 fields(a.fields,data,a)
 for(const k of old?.locks||[])check(a.fields[k]===old.fields[k],'Mở khóa và lưu trước khi sửa '+k)
 for(const k of a.locks)check(typeof k==='string'&&Object.hasOwn(a.fields,k),'Khóa không hợp lệ.')
 for(const r of a.refs)check(find(data.images,r.id)&&views.includes(r.view)&&text(r.name,500).trim(),'Ảnh không thuộc dự án.')
 check(new Set(a.refs.map(x=>x.id)).size===a.refs.length)
 for(const [i,l] of a.links.entries()){
  check(data.scripts.find(x=>x.rev===l.rev)?.script.scenes.some(s=>s.sceneId===l.scene),'Không có cảnh trong bản duyệt.')
  check(!a.links.slice(0,i).some(x=>same(x,l)),'Trùng liên kết.')
  fields(l.over,data,a)
  check(!a.locks.some(k=>Object.hasOwn(l.over,k)),'Xung đột khóa. Bỏ ghi đè ở cảnh trước.')
  check(!l.version||data.history[a.id]?.some(v=>v.version===l.version),'Phiên bản không tồn tại.')
  check(!l.image||a.refs.some(r=>r.id===l.image),'Cần chọn lại ảnh cảnh.')
 }
 for(const p of a.prompts)check(text(p.text).trim()&&Array.isArray(p.sources))
}
export async function library(b){
 if(b.op==='get')return await load(b.id)
 const photo=b.op==='upload'?decode(b.file):null
 return await tx(async ()=>{
  await current(b)
  const data=await load(b.id)
  check(b.seq===data.seq,conflict,409)
  if(b.op==='reuse'){
   check(uuid(b.from)&&b.from!==b.id&&uuid(b.profile))
   const other=await load(b.from),src=find(other.items,b.profile)
   check(src&&!src.archived&&src.version===b.version,'Hồ sơ nguồn đã thay đổi.',409)
   const a=blank(src.type,src.name)
   a.fields=Object.fromEntries(Object.entries(src.fields).filter(([k])=>!Object.hasOwn(related,k)))
   a.locks=src.locks.filter(k=>Object.hasOwn(a.fields,k))
   a.version=1
   const copies=src.refs.map(r=>{
    const img=find(other.images,r.id)
    check(img?.ok,'Thiếu ảnh nguồn.')
    const image=crypto.randomUUID()
    a.refs.push({...r,id:image})
    return {...img,image,seq:data.seq+1}
   })
   await run('INSERT INTO library_versions VALUES(?,?,?,?,?)',b.id,data.seq+1,now(),a.id,JSON.stringify(a))
   for(const img of copies)await writeImage(b.id,img,img.path)
   return await load(b.id)
  }
  check(['save','upload'].includes(b.op))
  const a=b.item,old=find(data.items,a?.id)
  check(a&&(!old?!a.version:a.version===old.version),conflict,409)
  if(photo){
   check(old,'Lưu hồ sơ trước khi thêm ảnh.')
   const ref={id:photo.image,name:text(b.file.name,500),view:b.view||'Tùy chỉnh'}
   if(b.replace){
    const i=a.refs.findIndex(r=>r.id===b.replace)
    check(i>=0)
    ref.view=a.refs[i].view;a.refs[i]=ref
    for(const l of a.links)if(l.image===b.replace)l.image=ref.id
   }else a.refs.push(ref)
   data.images.push({id:ref.id})
  }
  validate(a,old,data)
  const record=async x=>{
   x.version=(x.version||0)+1
   await run('INSERT INTO library_versions VALUES(?,?,?,?,?)',b.id,++data.seq,now(),x.id,JSON.stringify(x))
  }
  if(a.primary)for(const x of data.items)if(x.primary&&x.id!==a.id){x.primary=false;await record(x)}
  await record(a)
  if(photo)await writeImage(b.id,{...photo,seq:data.seq})
  return await load(b.id)
 })
}
