import {linkFor,effective,find,related} from './creative.mjs'
export const defaults={fps:24,min:1,max:8,preferred:6,target:0,clips:'4,6,8',pacing:'Normal',ratio:'16:9'}
export const states=['DRAFT','PLANNED','IN_REVIEW','REVISION_REQUESTED','APPROVED','READY_FOR_GENERATION','OUTDATED','ARCHIVED']
export const approved=x=>['APPROVED','READY_FOR_GENERATION'].includes(x.status)
export function assert(ok,msg='Dữ liệu shot không hợp lệ.'){if(!ok)throw Error(msg)}
export const uid=()=>crypto.randomUUID()
const clone=structuredClone
export const key=(d,s)=>({rev:d.script,scene:s.scene})
export const ratio=r=>{const [w,h]=r.split(':').map(Number);return w/h}
export function limits(o){
 const {fps,min,max,preferred,clips,target,pacing}=o
 assert(Number.isInteger(fps)&&fps>=1&&fps<=120&&Number.isFinite(target)&&target>=0&&target<=7200&&min>0&&max>=min&&max<=7200&&preferred>0&&Number.isFinite(preferred),'Kiểm tra FPS và thời lượng.')
 assert(['Slow','Normal','Fast','Dynamic','Custom'].includes(pacing)&&/^\d+(\.\d+)?:\d+(\.\d+)?$/.test(o.ratio)&&ratio(o.ratio)>=0.2&&ratio(o.ratio)<=5,'Nhịp hoặc tỷ lệ không hợp lệ.')
 const list=clips.trim()?clips.split(',').map(x=>Math.round(+x*fps)).sort((a,b)=>a-b):[]
 assert(list.length<=64&&list.every(x=>Number.isInteger(x)&&x>0&&x<=7200*fps),'Danh sách thời lượng clip không hợp lệ.')
 const lo=Math.max(1,Math.ceil(min*fps)),hi=Math.min(Math.floor(max*fps),list.at(-1)??Infinity)
 assert(lo<=hi,'Không có clip nào đủ dài cho thời lượng tối thiểu.')
 return {lo,hi,list}
}
export function splitFrames(total,o,index=0){
 const {lo,hi,list}=limits(o)
 const preferred=Math.max(lo,Math.min(hi,o.preferred*o.fps*({Slow:1.5,Fast:0.6,Dynamic:index%2?0.72:1.15}[o.pacing]||1)))
 const least=Math.ceil(total/hi),most=Math.floor(total/lo)
 assert(least<=most&&total>0,'Thời lượng cảnh không thể chia trong các giới hạn đã chọn.')
 const ideal=Math.min(most,Math.max(least,Math.round(total/preferred)))
 assert(ideal<=2000,'Quá nhiều shot. Hãy tăng thời lượng ưu tiên.')
 let best
 const gen=x=>list.find(t=>t>=x)??x
 for(const n of new Set([ideal,ideal-1,ideal+1,least])){
  if(n<least||n>most||n>2000)continue
  const parts=Array.from({length:n},(_,i)=>Math.floor(total/n)+(i<total%n?1:0))
  // Move overflow to unused capacity of adjacent clips, preserving frame sum.
  if(list.length)for(let i=parts.length-1;i>0;i--){
   const down=list.filter(x=>x<parts[i]&&x>=lo).at(-1)
   const excess=parts[i]-down
   if(down&&parts[i-1]+excess<=Math.min(hi,gen(parts[i-1]))){
    parts[i]=down;parts[i-1]+=excess
   }
  }
  const billed=parts.reduce((v,x)=>v+gen(x),0)
  const score=billed-total+Math.abs(n-ideal)*preferred*.85+n*.01
  if(!best||score<best.score)best={parts,score}
 }
 return best.parts
}
export function timing(s,o,start=0){
 const {list}=limits(o),frames=s.frames
 const generated=s.generation||list.find(t=>t>=frames+s.trimIn)||frames+s.trimIn
 return {start,end:start+frames,frames,generation:generated,trimIn:s.trimIn,trimOut:generated-frames-s.trimIn,usable:frames}
}
export function timeline(d,previous=[],from=0){
 const rows=previous.slice(0,from)
 let t=rows.at(-1)?.end||0
 for(const s of d.shots.slice(from)){
  const r={id:s.id,...timing(s,d.options,t)};rows.push(r);t=r.end
 }
 return rows
}
export function pin(a,d,s,data,version){
 const l=linkFor(a,key(d,s))
 const source=data.history[a.id]?.find(v=>v.version===(version||l?.version))||a
 const fields=effective(a,key(d,s),data)
 if(version){
  for(const k of Object.keys(fields))delete fields[k]
  Object.assign(fields,source.fields,l?.over)
  for(const k of a.locks)fields[k]=a.fields[k]
 }
 return {id:a.id,name:a.name,type:a.type,version:version||l?.version||a.version,observed:a.version,fields,locks:[...a.locks],over:{},refs:source.refs.map(r=>r.id),image:l?.image||source.refs[0]?.id||''}
}
export function inherit(d,s,data){
 const chosen=new Set(data.items.filter(a=>a.primary||linkFor(a,key(d,s))))
 const result=[]
 for(const a of chosen){
  const ref=pin(a,d,s,data);result.push(ref)
  for(const k of Object.keys(related)){const obj=find(data.items,ref.fields[k]);if(obj)chosen.add(obj)}
 }
 return result
}
export function shot(d,scene,frames,data,i=0){
 const time=new Date().toISOString()
 const s={id:uid(),scene:scene.sceneId,title:scene.title+' · '+(i+1),description:scene.visualDescription,purpose:scene.narrativePurpose,frames,generation:0,trimIn:0,
 camera:{size:i?'Medium Shot':'Establishing Shot',angle:'Eye Level',movement:'Static',lens:'35mm',composition:'Rule of Thirds',depth:'',position:'',subject:'',focus:'',axis:'',direction:'',eyeline:'',suggestion:scene.cameraSuggestion},
 action:scene.action,emotion:scene.emotion,expression:'',pose:'',dialogue:scene.dialogue.map(x=>x.speaker+' • '+x.line).join('\n'),narration:scene.narration.text,sound:scene.soundEffects.join(', '),music:scene.backgroundMusic,continuity:scene.continuityNotes,time:scene.timeOfDay,weather:'',lighting:'',colors:'',style:'',atmosphere:'',
 layout:{layers:[],background:'',grid:true,safe:true},first:'',last:'',refs:[],depends:null,frameLocks:[],prompts:{},settings:{requirements:'',seed:'',negative:false,notes:''},status:'PLANNED',locked:false,revision:1,parent:0,created:time,updated:time,intent:[]}
 s.assets=inherit(d,s,data)
 return s
}
export const duration=(scene,o)=>Math.round(scene.endTime*o.fps)-Math.round(scene.startTime*o.fps)
export function breakdown(d,scene,data){
 const parts=splitFrames(duration(scene,d.options),d.options,scene.sceneNumber)
 const actions=scene.action.split(/(?<=[.!?])\s+/).filter(Boolean)
 return parts.map((f,i)=>{
  const x=shot(d,scene,f,data,i)
  const chunk=a=>a.slice(Math.ceil(i*a.length/parts.length),Math.ceil((i+1)*a.length/parts.length))
  x.dialogue=chunk(x.dialogue.split('\n')).join('\n')
  x.narration=chunk(x.narration.split(/(?<=[.!?])\s+/)).join(' ')
  x.action=chunk(actions).join(' ')||actions.at(-1)||''
  return x
 })
}
export function plan(data,version,options={},mode='local'){
 const d={id:uid(),title:version.script.title,version:0,script:version.rev,options:{...defaults,...options},status:mode==='manual'?'DRAFT':'PLANNED',mode,shots:[],trash:[],prices:[]}
 limits(d.options)
 if(mode!=='manual')for(const scene of version.script.scenes){
  d.shots.push(...breakdown(d,scene,data))
  assert(d.shots.length<=2000,'Giới hạn 2.000 shot mỗi bảng.')
 }
 return d
}
export function touch(s){
 s.parent=s.revision;s.revision++;s.updated=new Date().toISOString()
 if(approved(s))s.status='REVISION_REQUESTED'
}
export function editable(s){assert(s&&!s.locked,'Mở khóa shot trước khi sửa.')}
export function edit(d,op,index,value){
 const xs=d.shots,a=xs[index],b=xs[index+1]
 if(op==='add'){xs.splice(index,0,value);return value}
 if(op==='restore'){const [s]=d.trash.splice(index,1);xs.splice(s.removedAt??xs.length,0,s);delete s.removedAt;return s}
 editable(a)
 if(op==='move'){assert(value>=0&&value<xs.length);xs.splice(index,1);xs.splice(value,0,a);return a}
 if(op==='delete'){a.removedAt=index;d.trash.push(...xs.splice(index,1));return xs[index]||xs.at(-1)}
 if(op==='split'||op==='duplicate'){
  const copy=clone(a);copy.id=uid();copy.title+=' • 2';copy.status='DRAFT';copy.created=new Date().toISOString();copy.revision=1;copy.parent=0
  if(op==='split'){
   assert(a.frames>=2&&!a.frameLocks.length&&!Object.values(a.prompts).some(x=>x.locked),'Cần ít nhất 2 frame và mở khóa khung, prompt.')
   copy.frames=Math.floor(a.frames/2);a.frames-=copy.frames
   a.generation=copy.generation=copy.trimIn=a.trimIn=0
   copy.dialogue=copy.narration='';copy.first=a.last='';copy.depends=null;touch(a)
  }
  xs.splice(index+1,0,copy);return copy
 }
 if(op==='merge'){
  editable(b);assert(a.scene===b.scene&&!a.frameLocks.includes('last')&&!b.frameLocks.length&&!Object.values(b.prompts).some(x=>x.locked),'Chỉ gộp cùng cảnh và không có khóa xung đột.')
  a.frames+=b.frames;a.last=b.last;a.generation=a.trimIn=0
  for(const k of ['action','dialogue','narration','sound'])a[k]=[a[k],b[k]].filter(Boolean).join('\n')
  a.assets.push(...b.assets.filter(r=>!find(a.assets,r.id)))
  b.removedAt=index+1;d.trash.push(...xs.splice(index+1,1));touch(a);return a
 }
 throw Error('Thao tác không hợp lệ.')
}
export const fieldsOf=a=>({...a.fields,...a.over})
export const references=s=>[s.first,s.last,...s.refs,s.layout.background,...s.layout.layers.map(x=>x.image),...s.assets.map(a=>a.image)].filter(x=>x&&x!=='layout')
export function summary(d,rows=timeline(d)){
 const first=d.shots.filter(s=>!s.first).length,last=d.shots.filter(s=>!s.last).length
 const frames=rows.at(-1)?.end||0,billed=rows.reduce((n,t)=>n+t.generation,0)
 return {shots:rows.length,refs:new Set(d.shots.flatMap(references)).size,first,last,images:first+last,requests:rows.length+first+last,frames,seconds:frames/d.options.fps,generation:billed/d.options.fps,trim:(billed-frames)/d.options.fps}
}
export function estimate(total,p){
 const cost=(rate,units)=>rate===''||rate==null||!Number.isFinite(+rate)||+rate<0||units==null?null:+rate*units
 const video=cost(p.video,{second:total.generation,generation:total.shots,token:p.tokens===''?null:p.tokens,local:1}[p.unit])
 const image=cost(p.image,total.images)
 return {image,video,total:video==null||image==null?null:image+video}
}
