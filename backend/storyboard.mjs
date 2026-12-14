import {isDeepStrictEqual as equal} from 'node:util'
import {all,run,tx,now} from './database.mjs'
import {current,read} from './repository.mjs'
import {check,PublicError,conflict} from './errors.mjs'
import {load} from './library.mjs'
import {decode,writeImage} from './images.mjs'
import {listBoards,getBoard,putBoard} from './board-store.mjs'
import {guard} from './access.mjs'
import {textProviders} from './providers.mjs'
import {find} from '../shared/creative.mjs'
import {states,approved,limits,pin,references} from '../shared/planning.mjs'
import {audit} from '../shared/production.mjs'
import {animatic} from './animatic.mjs'
const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
async function source(id){
 const data=await load(id)
 data.latest=(await read(id)).studio?.script||data.scripts[0]?.script
 data.boards=await listBoards(id)
 return data
}
function locks(before,after){
 if(!before)return
 if(before.locked){
  check(after&&equal({...before,locked:false},{...after,locked:false}),'Shot đã khóa. Mở khóa trước khi sửa.')
 }
 if(!after)return
 for(const k of before.frameLocks){
  check(before[k]===after[k]&&(before[k]!=='layout'||equal(before.layout,after.layout)),'Khung đã khóa.')
 }
 for(const [k,p] of Object.entries(before.prompts))if(p.locked)check(equal({...p,locked:false},{...after.prompts[k],locked:false}),'Prompt đã khóa.')
 for(const layer of before.layout.layers)if(layer.locked)check(equal({...layer,locked:false},{...find(after.layout.layers,layer.id),locked:false}),'Đối tượng đã khóa.')
}
function validate(d,data,old){
 check(uuid(d.id)&&states.includes(d.status)&&typeof d.title==='string'&&d.title.trim()&&d.title.length<=500)
 check(Array.isArray(d.shots)&&d.shots.length<=2000&&Array.isArray(d.trash)&&Array.isArray(d.prices))
 const script=data.scripts.find(x=>x.rev===d.script)?.script
 check(script,'Chỉ sử dụng kịch bản đã duyệt.')
 check(!/sk-[\w-]{6,}|"(authorization|apiKey|credentials|password|__proto__)"\s*:/i.test(JSON.stringify(d)),'Dữ liệu không được chứa khóa.')
 limits(d.options)
 const ids=new Set(),images=new Set(data.images.map(x=>x.id))
 for(const x of old?.shots||[]){
  const active=find(d.shots,x.id)
  check(active||!x.locked,'Shot đã khóa.')
  locks(x,active||find(d.trash,x.id))
 }
 for(const x of old?.trash||[])locks(x,find(d.shots,x.id)||find(d.trash,x.id))
 for(const x of [...d.shots,...d.trash]){
  check(uuid(x.id)&&!ids.has(x.id)&&states.includes(x.status))
  ids.add(x.id)
  check([x.frames,x.generation,x.trimIn].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=864000)&&x.frames>0)
  check(typeof x.action==='string'&&typeof x.title==='string'&&x.camera&&x.layout&&Array.isArray(x.layout.layers)&&Array.isArray(x.assets)&&Array.isArray(x.refs)&&Array.isArray(x.frameLocks)&&x.prompts&&Array.isArray(x.intent))
  if(!d.trash.includes(x))check(script.scenes.some(c=>c.sceneId===x.scene),'Shot không thuộc cảnh của bản duyệt.')
  check(references(x).every(id=>images.has(id)),'Ảnh không thuộc dự án.')
  for(const l of x.layout.layers)check(uuid(l.id)&&[l.x,l.y].every(v=>v>=0&&v<=1)&&Number.isFinite(l.angle)&&l.scale>0&&l.scale<=3&&find(data.items,l.asset),'Bố cục không hợp lệ.')
  const prev=old?.shots.find(s=>s.id===x.id)
  for(const ref of x.assets){
   const a=find(data.items,ref.id)
   check(a&&data.history[a.id].some(v=>v.version===ref.version)&&ref.refs.every(r=>images.has(r)),'Sai phiên bản tài sản.')
   const prior=prev&&find(prev.assets,a.id)
   if(prior&&equal(prior,ref))continue
   const base=pin(a,d,x,data,ref.version)
   const auto=pin(a,d,x,data)
   check(equal(ref.fields,base.fields)||equal(ref.fields,auto.fields)&&auto.version===ref.version,'Thuộc tính nguồn không khớp.')
   check(ref.type===a.type&&ref.name===a.name&&equal(ref.locks,a.locks)&&!a.locks.some(k=>Object.hasOwn(ref.over,k)||ref.fields[k]!==a.fields[k]),'Không thể ghi đè thuộc tính khóa.')
   for(const [k,v] of Object.entries(ref.over)){
    check(typeof v==='string')
    if(k==='Trang phục'&&v)check(find(data.items,v)?.type==='costume','Sai trang phục.')
   }
  }
 }
 if(approved(d)){
  check(d.shots.length&&d.shots.every(approved),'Cần duyệt tất cả shot.')
  const issues=audit(d,data,script,data.latest)
  check(!issues.some(w=>['BLOCKING','ERROR'].includes(w.level)||w.msg.startsWith('Prompt cũ')),'Xử lý lỗi, cảnh cũ và prompt cũ trước khi duyệt.')
 }
}
export async function board(b,client){
 if(b.op==='list')return await source(b.id)
 if(b.op==='get'){
  const doc=await getBoard(b.id,b.board,b.version)
  check(doc,'Không tìm thấy storyboard.',404)
  return doc
 }
 if(b.op==='ai'){
  const group={director:'text',enhance:'text',textToImage:'image',inspect:'vision'}[b.capability]
  check(group)
  const a=guard(client,group,b.capability)
  check(a.state==='MOCK','Chưa hỗ trợ kết nối.')
  return group==='text'?textProviders.mock.storyboard(b.capability,b.value):{mock:true}
 }
 if(b.op==='animatic')return animatic(b)
 if(b.op==='upload'){
  const img=decode(b.file)
  return await tx(async ()=>{
   await current(b)
   const data=await load(b.id)
   check(b.seq===data.seq,conflict,409)
   const existing=data.images.find(x=>x.ok&&x.sha===img.sha)
   if(existing)return {image:existing.id,data}
   const seq=data.seq+1
   await run('INSERT INTO library_versions VALUES(?,?,?,?,?)',b.id,seq,now(),img.image,JSON.stringify({id:img.image,type:'frame',name:String(b.file.name).slice(0,256)}))
   await writeImage(b.id,{...img,seq})
   return {image:img.image,data:await load(b.id)}
  })
 }
 check(b.op==='save'&&b.doc)
 return await tx(async ()=>{
  await current(b)
  const data=await source(b.id),d=b.doc
  check(data.seq===b.seq,conflict,409)
  const old=await getBoard(b.id,d.id)
  check((old?.version||0)===d.version,conflict,409)
  try{validate(d,data,old)}catch(e){if(e instanceof PublicError)throw e;check(false,e instanceof TypeError?'Cấu trúc shot không hợp lệ.':e.message)}
  d.version++
  await putBoard(b.id,d)
  return {version:d.version,boards:await listBoards(b.id)}
 })
}
