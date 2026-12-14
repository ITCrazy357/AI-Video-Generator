export const kinds={character:'Nhân vật',costume:'Trang phục',environment:'Bối cảnh',prop:'Đạo cụ',style:'Phong cách'}
export const views=['Chính diện','Nghiêng trái','Nghiêng phải','Phía sau','Ba phần tư','Toàn thân','Cận mặt','Biểu cảm','Trang phục','Tùy chỉnh']
export const presets=['Photorealistic','Cinematic','3D Animation','2D Animation','Stylized Cartoon','Anime','Low Poly','Pixel Art','Documentary','Product Commercial','Watercolor','Clay Animation','Custom']
export const groups={
 character:{
 'Danh tính':'Loại chủ thể|Bí danh|Vai trò|Tuổi|Giới tính|Loài|Nghề nghiệp|Tiểu sử|Tính cách|Quan hệ',
 'Ngoại hình':'Chiều cao|Vóc dáng|Tỷ lệ|Màu da|Khuôn mặt|Dáng mắt|Màu mắt|Lông mày|Kiểu tóc|Màu tóc|Mũi|Miệng|Dấu hiệu|Phụ kiện',
 'Hình ảnh':'Màu chính|Màu phụ|Chất liệu|Phong cách|Trang phục|Quy tắc',
 'Giọng nói':'Hồ sơ giọng|Ngôn ngữ|Vùng miền|Cao độ|Tốc độ|Cách nói|Cảm xúc'},
 costume:{'Thiết kế':'Chủ nhân|Áo|Quần hoặc váy|Giày|Phụ kiện|Bảng màu|Chất liệu'},
 environment:{'Không gian':'Bản gốc|Loại địa điểm|Trong hoặc ngoài|Kiến trúc|Bố cục|Hậu cảnh|Vị trí máy',
 'Điều kiện':'Thời điểm|Thời tiết|Ánh sáng|Không khí|Bảng màu|Chất liệu|Quy tắc'},
 prop:{'Đặc tính':'Phân loại|Hình dạng|Kích thước|Chất liệu|Màu sắc|Chủ nhân|Bối cảnh|Trạng thái|Tình trạng'},
 style:{'Chỉ đạo hình ảnh':'Preset|Bảng màu|Ánh sáng|Tương phản|Bão hòa|Thẩm mỹ máy quay|Ống kính|Kết cấu|Chất liệu|Tỷ lệ|Thẩm mỹ bối cảnh|Hạn chế'}
}
export function blank(type,name='',source=null){
 return {id:crypto.randomUUID(),type,name,source,fields:{},locks:[],refs:[],links:[],prompts:[],archived:false}
}
export const norm=x=>x.trim().normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g,' ')
export const same=(a,b)=>a.rev===b.rev&&a.scene===b.scene
export const linkFor=(a,key)=>a.links.find(x=>same(x,key))
export const related={'Bản gốc':'environment','Trang phục':'costume','Chủ nhân':'character','Bối cảnh':'environment'}
export const find=(list,id)=>list.find(a=>a.id===id)
export const context=(rev,s)=>({rev,scene:s.sceneId,over:{}})
export class MockAnalysisProvider{
 infer(scene){
  const body=[scene.action,scene.visualDescription,scene.continuityNotes].join(' ')
  return {weather:body.match(/mưa|nắng|sương mù|tuyết|rain|sunny/i)?.[0]||'',
   light:body.match(/ánh sáng [^,.;]{1,30}|ngược sáng|đèn [^,.;]{1,20}/i)?.[0]||'',
   props:[...body.matchAll(/(?:đạo cụ[: ]+|cầm |nâng |đặt )([^,.;\n]{1,32})/giu)].map(m=>m[1]),
   outfits:[...body.matchAll(/(?:mặc |trang phục[: ]+)([^,.;\n]{1,32})/giu)].map(m=>m[1])}
 }
}
export function analyze({rev,script},provider=new MockAnalysisProvider()){
 const items=[]
 function get(type,name,scene){
  if(!name?.trim())return
  let a=items.find(x=>x.type===type&&norm(x.name)===norm(name))
  if(!a){a=blank(type,name.trim(),rev);items.push(a)}
  if(scene&&!linkFor(a,context(rev,scene)))a.links.push(context(rev,scene))
  return a
 }
 script.characters.forEach(n=>get('character',n))
 script.locations.forEach(n=>get('environment',n))
 for(const s of script.scenes){
  const info=provider?.infer(s)||{props:[],outfits:[]}
  for(const n of s.characters){
   const a=get('character',n,s)
   const others=s.characters.filter(x=>x!==n)
   if(provider&&others.length)a.fields['Quan hệ']='MOCK • Cùng xuất hiện với '+others.join(', ')
  }
  const e=get('environment',s.location,s)
  if(e){
   const o=linkFor(e,context(rev,s)).over
   for(const [k,v] of Object.entries({'Thời điểm':s.timeOfDay,'Thời tiết':info.weather,'Ánh sáng':info.light,'Yêu cầu hình ảnh':s.visualDescription,'Vị trí máy':s.cameraSuggestion}))
    if(v)o[k]=['Thời tiết','Ánh sáng'].includes(k)?'MOCK • '+v:v
  }
  for(const [type,names] of [['prop',info.props],['costume',info.outfits]])
   for(const n of names){const a=get(type,n,s);if(a)a.fields['Mô tả']='MOCK • Gợi ý từ hành động, cần duyệt'}
 }
 return items
}
export function effective(a,key,data){
 const l=linkFor(a,key)
 const pinned=data.history[a.id]?.find(x=>x.version===l?.version)
 const f={...(pinned||a).fields,...l?.over}
 for(const k of a.locks)f[k]=a.fields[k]||''
 const base=find(data.items,f['Bản gốc'])
 if(base&&!f['Bố cục'])f['Bố cục']=base.fields['Bố cục']||''
 return f
}
export function audit(data,version){
 const warnings=[]
 const add=(s,msg)=>warnings.push((s?'Cảnh '+s.sceneNumber+' · ':'')+msg)
 for(const a of data.items){
  if(!a.archived&&!a.refs.length)add(null,a.name+' chưa có ảnh tham chiếu')
  for(const r of a.refs)if(!find(data.images,r.id)?.ok)add(null,a.name+' thiếu hoặc hỏng ảnh '+r.name)
  if(a.source&&!data.scripts.some(x=>x.rev===a.source))add(null,a.name+' không còn bản nguồn')
  if(a.archived)continue
  for(const k of Object.keys(related))if(a.fields[k]&&find(data.items,a.fields[k])?.archived)add(null,a.name+' dùng '+k+' đã lưu trữ')
 }
 const prev=new Map()
 for(const s of version?.script.scenes||[]){
  const key=context(version.rev,s),items=data.items.filter(a=>linkFor(a,key))
  for(const n of s.characters)if(!items.some(a=>a.type==='character'&&[a.name,...(a.fields['Bí danh']||'').split(',')].some(v=>norm(v)===norm(n))))add(s,'Thiếu nhân vật '+n)
  if(s.location&&!items.some(a=>a.type==='environment'))add(s,'Thiếu bối cảnh '+s.location)
  for(const a of items){
   const l=linkFor(a,key),f=effective(a,key,data)
   if(a.archived)add(s,a.name+' đã lưu trữ')
   if(l.version&&l.version!==a.version)add(s,a.name+' ghim bản cũ v'+l.version)
   if(l.image&&!a.refs.some(r=>r.id===l.image))add(s,a.name+' cần chọn lại ảnh')
   if(a.locks.some(k=>Object.hasOwn(l.over,k)))add(s,a.name+' xung đột khóa')
   if(a.type==='character'&&f['Trang phục']){
    const c=find(data.items,f['Trang phục'])
    if(!c||c.archived||c.fields['Chủ nhân']&&c.fields['Chủ nhân']!==a.id)add(s,a.name+' cần kiểm tra trang phục')
   }
   if(a.type==='prop'){
    const state=f['Trạng thái'],last=prev.get(a.id)
    if(state&&last&&state!==last&&l.intent!==JSON.stringify([last,state]))add(s,a.name+' đổi từ '+last+' sang '+state+' • cần xác nhận')
    if(state)prev.set(a.id,state)
   }
  }
 }
 return warnings
}
export const purposes=['Chân dung','Toàn thân','Xoay nhiều góc','Biểu cảm','Trang phục','Bối cảnh','Đạo cụ','Ảnh phong cách']
export function buildPrompt(data,subject,key,purpose,camera,lighting){
 const included=new Set([subject,...data.items.filter(x=>!x.archived&&(x.primary||linkFor(x,key)))])
 const lines=[purpose,'Máy quay • '+camera,'Ánh sáng • '+lighting],sources=[]
 for(const a of included){
  const fields=effective(a,key,data),l=linkFor(a,key)
  for(const k of Object.keys(related)){const other=find(data.items,fields[k]);if(other&&!other.archived)included.add(other)}
  const parts=Object.entries(fields).filter(([,v])=>v).map(([k,v])=>k+' = '+(find(data.items,v)?.name||v)+(a.locks.includes(k)?' [KHÓA]':''))
  lines.push(kinds[a.type]+' • '+a.name+' — '+parts.join(', '))
  for(const r of a.refs)if(!l?.image||r.id===l.image)lines.push('Tham chiếu '+r.view+' • '+r.name)
  sources.push({id:a.id,name:a.name,version:l?.version||a.version,scene:key.scene,rev:key.rev,fields,locks:a.locks})
 }
 return {text:lines.join('\n'),sources}
}
export class ImageProvider{
 constructor(capabilities={}){this.capabilities=Object.freeze({textToImage:false,imageToImage:false,multipleReferences:false,characterReference:false,styleReference:false,editing:false,inpainting:false,seed:false,aspectRatio:false,resolution:false,batch:false,...capabilities})}
 adapt(prompt){return prompt}
 async generate(){throw Error('Chưa có bộ tạo ảnh.')}
}
export class MockImageProvider extends ImageProvider{
 constructor(){super({aspectRatio:true,resolution:true});this.mock=true}
 async generate(prompt,{width=800,height=500}={}){
  if(![width,height].every(v=>Number.isInteger(v)&&v>=128&&v<=4096))throw Error('Kích thước MOCK không hợp lệ.')
  const c=document.createElement('canvas');c.width=width;c.height=height
  const g=c.getContext('2d');g.scale(width/800,height/500);g.fillStyle='#243b46';g.fillRect(0,0,800,500)
  g.fillStyle='#7ee2bf';g.font='bold 50px Arial';g.fillText('MOCK',40,90)
  g.font='25px Arial';g.fillStyle='white'
  prompt.text.split('\n').slice(0,7).forEach((x,i)=>g.fillText(x.slice(0,49),40,160+i*44))
  return c
 }
}
