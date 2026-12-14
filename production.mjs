import {timeline,limits,summary,fieldsOf,references,approved,duration,assert} from './planning.mjs'
import {find} from './creative.mjs'
import {cameraText} from './camera.mjs'
export const types={image:'Hình ảnh',first:'Khung đầu',last:'Khung cuối',video:'Video',motion:'Chuyển động',camera:'Máy quay',negative:'Loại trừ',continuity:'Liên tục',combined:'Tổng hợp'}
export const join=(...values)=>values.filter(Boolean).join(' · ')
export function signature(obj){
 let h=2166136261
 const t=JSON.stringify(obj)
 for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619)
 return (h>>>0).toString(36)
}
export const frameSignature=(s,k)=>signature([s[k],s[k]==='layout'?s.layout:null])
export function input(d,s,scene){
 const {prompts,status,locked,revision,created,updated,intent,parent,...content}=s
 return {script:d.script,scene,options:d.options,content}
}
export function prompt(d,s,scene,type){
 const camera=cameraText(s.camera)
 const motion=join(s.action,s.camera.movement,s.pose,s.expression,s.emotion,s.camera.direction)
 const cast=s.assets.map(a=>a.name+' • '+Object.entries(fieldsOf(a)).filter(([,v])=>v).map(([k,v])=>k+'='+v+(a.locks.includes(k)?' [KHÓA]':'')).join(', ')).join('\n')
 const image=join(scene?.location,s.description,cast,s.lighting,s.time,s.weather,s.atmosphere,s.colors,s.style,d.options.ratio,camera)
 const continuity=join(s.continuity,s.camera.eyeline,s.depends&&'Nối từ '+s.depends.id)
 const negative=join(...s.assets.map(a=>fieldsOf(a)['Hạn chế']),'Tránh thay đổi thuộc tính khóa')
 const frame=k=>join(k==='first'?'Mở cảnh':'Kết cảnh',s[k],s[k]==='layout'?JSON.stringify(s.layout):'',image)
 const video=join(image,motion,s.frames+'/'+d.options.fps+' s',s.dialogue,s.narration,s.settings.notes)
 const values={camera,motion,continuity,negative,image,first:frame('first'),last:frame('last'),video,combined:[video,continuity,'Khung đầu • '+(s.first||'chưa có'),'Khung cuối • '+(s.last||'chưa có'),s.settings.negative?negative:''].filter(Boolean).join('\n')}
 return {text:values[type]||'',source:signature(input(d,s,scene)),kind:'neutral'}
}
export function savePrompt(d,s,scene,type,custom,kind){
 const old=s.prompts[type]
 assert(!s.locked&&!old?.locked,'Prompt hoặc shot đã khóa.')
 const p=prompt(d,s,scene,type)
 s.prompts[type]={...p,version:(old?.version||0)+1,text:custom??p.text,kind:kind||p.kind,locked:false,history:old?[...old.history,{...old,history:undefined}]:[]}
}
export function differences(script,latest){
 if(!latest)return []
 const ids=new Set([...script.scenes,...latest.scenes].map(s=>s.sceneId))
 const result=[]
 for(const id of ids){
  const before=script.scenes.find(x=>x.sceneId===id),after=latest.scenes.find(x=>x.sceneId===id)
  if(JSON.stringify(before)!==JSON.stringify(after))result.push({id,before,after})
 }
 return result
}
export function audit(d,data,script,latest,rows=timeline(d)){
 const result=[],changes=differences(script,latest)
 const {lo,hi,list}=limits(d.options),totals=new Map()
 const add=(level,msg,s,detail='',intent=false)=>{
  const code=msg+'|'+detail
  if(!intent||!s?.intent.includes(code))result.push({level,msg,detail,id:s?.id,code,intent})
 }
 const map=new Map(script.scenes.map((x,i)=>[x.sceneId,i]))
 const media=new Map(data.images.map(i=>[i.image,i.ok]))
 for(const [i,s] of d.shots.entries()){
  const t=rows[i],p=d.shots[i-1],scene=script.scenes[map.get(s.scene)]
  totals.set(s.scene,(totals.get(s.scene)||0)+s.frames)
  if(!scene||p&&map.get(s.scene)<map.get(p.scene))add('BLOCKING','Sai thứ tự cảnh',s)
  if(t.start!==(rows[i-1]?.end||0)||t.end!==t.start+s.frames||t.frames!==s.frames)add('BLOCKING','Timeline hở hoặc chồng lấn',s)
  if(s.frames<lo||s.frames>hi||t.trimOut<0||list.length&&!list.includes(t.generation))add('ERROR','Thời lượng ngoài giới hạn',s)
  if(changes.some(c=>c.id===s.scene))add('BLOCKING','OUTDATED • Cảnh đã thay đổi',s)
  if(!s.action.trim())add('WARNING','Chưa có hành động',s)
  if(join(s.dialogue,s.narration).split(/\s+/).length>3*s.frames/d.options.fps&&join(s.dialogue,s.narration))add('WARNING','Lời có thể vượt thời lượng',s)
  if(!s.first&&!s.layout.layers.length&&!references(s).length)add('INFO','Chưa có ảnh hoặc bố cục',s)
  for(const id of references(s))if(!media.get(id))add('ERROR','Thiếu tệp tham chiếu',s,id)
  if(s.depends&&(!p||p.id!==s.depends.id||frameSignature(p,'last')!==s.depends.hash))add('ERROR','Khung cuối nguồn đã đổi • cần liên kết lại',s)
  const actors=s.assets.filter(x=>x.type==='character')
  for(const name of scene?.characters||[])if(!actors.some(x=>x.name===name||(x.fields['Bí danh']||'').split(',').map(z=>z.trim()).includes(name)))add('WARNING','Thiếu nhân vật',s,name,true)
  if(scene?.location&&!s.assets.some(a=>a.type==='environment'&&[a.name,find(data.items,a.fields['Bản gốc'])?.name].includes(scene.location)))add('WARNING','Kiểm tra bối cảnh',s,scene.location,true)
  const compare=(label,left,right)=>{
   if(left!==right&&(left||right))add('WARNING',label,s,(left||'—')+' → '+(right||'—'),true)
  }
  for(const a of s.assets){
   const current=find(data.items,a.id)
   if(!current||current.archived)add('ERROR','Tài sản mất hoặc lưu trữ',s,a.name)
   else{
    if(current.version!==a.observed)add('WARNING','Phiên bản tài sản đã đổi',s,a.name+' v'+current.version,true)
    for(const k of current.locks)if(fieldsOf(a)[k]!==current.fields[k])add('BLOCKING','Xung đột khóa '+k,s,a.name)
   }
   if(!a.image)add('INFO','Thiếu ảnh tham chiếu',s,a.name)
   const prev=p&&find(p.assets,a.id)
   if(prev)for(const k of ['Trang phục','Kiểu tóc','Trạng thái','Thời tiết','Thời điểm','Ánh sáng','Phong cách','Vị trí','Hướng nhìn'])compare(a.name+' • '+k,fieldsOf(prev)[k],fieldsOf(a)[k])
   if(a.type==='character'&&fieldsOf(a)['Trang phục']&&!find(s.assets,fieldsOf(a)['Trang phục']))add('ERROR','Thiếu hồ sơ trang phục',s,a.name)
  }
  if(p){
   for(const type of ['character','environment','style','costume'])compare('Đổi '+({character:'nhân vật',environment:'bối cảnh',style:'phong cách',costume:'trang phục'})[type],...[p,s].map(z=>z.assets.filter(a=>a.type===type).map(a=>a.name+' v'+a.version).sort().join(', ')))
   for(const [k,label] of Object.entries({time:'Thời điểm',weather:'Thời tiết',lighting:'Ánh sáng',style:'Phong cách'}))compare(label,p[k],s[k])
   for(const [k,label] of Object.entries({direction:'Hướng màn hình',eyeline:'Hướng nhìn',subject:'Vị trí chủ thể'}))compare(label,p.camera[k],s.camera[k])
   if(p.camera.axis&&s.camera.axis&&p.layout.layers.length&&s.layout.layers.length&&Math.sign(+p.camera.axis)*Math.sign(+s.camera.axis)<0)compare('Có thể vượt trục 180°',p.camera.axis,s.camera.axis)
   if(p.last&&s.first)compare('Khung nối',frameSignature(p,'last'),frameSignature(s,'first'))
   for(const l of s.layout.layers){
    const old=p.layout.layers.find(o=>o.asset===l.asset)
    if(old){if(Math.abs(old.x-l.x)>.25)compare('Vị trí trong khung',old.x,l.x);compare('Hướng nhìn trong khung',old.look,l.look);compare('Hướng di chuyển',old.move,l.move)}
   }
  }
  if(Object.values(s.prompts).some(x=>x.source!==signature(input(d,s,scene))))add('WARNING','Prompt cũ • cần xem lại',s)
 }
 for(const scene of script.scenes)if(totals.get(scene.sceneId)!==duration(scene,d.options))add('ERROR','Tổng frame chưa khớp cảnh '+scene.sceneNumber,null,(totals.get(scene.sceneId)||0)+' / '+duration(scene,d.options))
 if(d.options.target&&Math.round(d.options.target*d.options.fps)!==(rows.at(-1)?.end||0))add('WARNING','Chưa khớp thời lượng mục tiêu')
 if(changes.length)add('BLOCKING','Kịch bản mới có khác biệt',null,changes.map(c=>c.id).join(', '))
 return result
}
export function manifest(d,data,script,latest){
 const rows=timeline(d),warnings=audit(d,data,script,latest,rows)
 const shots=d.shots.map((s,i)=>{
  const scene=script.scenes.find(x=>x.sceneId===s.scene)
  const prompts=Object.fromEntries(Object.keys(types).map(k=>[k,s.prompts[k]||{...prompt(d,s,scene,k),version:0}]))
  return {...s,prompts,number:i+1,timing:rows[i],warnings:warnings.filter(w=>w.id===s.id)}
 })
 const used=new Set(d.shots.flatMap(references))
 const images=data.images.filter(r=>used.has(r.image)).map(({image,sha,mime,width,height})=>({image,sha,mime,width,height}))
 const ready=approved(d)&&shots.length>0&&shots.every(approved)&&!warnings.some(w=>['BLOCKING','ERROR'].includes(w.level)||w.msg.startsWith('Prompt cũ'))
 const result={schemaVersion:'1.0',projectId:data.id,scriptVersion:d.script,storyboardId:d.id,storyboardVersion:d.version,output:d.options,scenes:script.scenes,shots,images,approval:d.status,providerReady:null,contentReady:ready,summary:summary(d,rows),validation:warnings}
 validateManifest(result)
 return result
}
export function validateManifest(m){
 assert(m.schemaVersion==='1.0'&&m.projectId&&m.storyboardId&&m.scriptVersion&&Number.isInteger(m.storyboardVersion)&&Array.isArray(m.shots)&&m.output.fps>0,'Manifest thiếu nguồn.')
 let t=0
 const ids=new Set()
 for(const s of m.shots){
  assert(Number.isSafeInteger(s.frames)&&s.frames>0&&[s.timing.generation,s.timing.trimIn,s.timing.trimOut].every(x=>Number.isSafeInteger(x)&&x>=0)&&s.timing.frames===s.frames&&s.timing.usable===s.frames&&s.id&&!ids.has(s.id)&&m.scenes.some(c=>c.sceneId===s.scene)&&s.timing.start===t&&s.timing.end===t+s.frames&&s.timing.generation-s.timing.trimIn-s.timing.trimOut===s.frames&&s.timing.trimOut>=0&&s.prompts.image&&s.prompts.video&&s.prompts.motion,'Manifest có shot hoặc mốc thời gian sai.')
  ids.add(s.id);t+=s.frames
 }
 assert(t===m.summary.frames&&m.summary.shots===ids.size&&m.summary.seconds===t/m.output.fps&&!/"(apiKey|credentials|authorization|password|secret)"\s*:|sk-[\w-]{6,}|[A-Za-z]:\\\\/i.test(JSON.stringify(m)),'Manifest có dữ liệu nhạy cảm hoặc thời lượng sai.')
}
