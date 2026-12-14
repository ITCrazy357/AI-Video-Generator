const types=['video','audio','subtitle']
const ids=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
export const isId=value=>typeof value==='string'&&ids.test(value)
export const uid=()=>globalThis.crypto.randomUUID()
export const fpsValues=[24,25,30,50,60]
export function assert(ok,message='Dữ liệu Timeline không hợp lệ.'){if(!ok)throw Error(message)}
const int=(value,min,max)=>Number.isInteger(value)&&min<=value&&value<=max
const num=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max
const text=(value,limit)=>typeof value==='string'&&value.length<=limit
export const end=clip=>clip.start+clip.length
export const ordered=track=>[...track.clips].sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id))
export const lengthOf=doc=>Math.max(0,...doc.tracks.flatMap(t=>t.clips.map(end)))
export const locate=(doc,id)=>{
 for(const track of doc.tracks){
  const index=track.clips.findIndex(c=>c.id===id)
  if(index>=0)return {track,index,clip:track.clips[index]}
 }
 return null
}
export function track(kind,label){
 assert(types.includes(kind))
 return {id:uid(),kind,label,muted:false,hidden:false,locked:false,clips:[]}
}
export function clip(kind,start,length,fields={}){
 return {id:uid(),kind,start,length,trim:0,label:'',source:null,shot:null,text:'',fit:'pad',volume:1,muted:false,opacity:1,
  fadeIn:0,fadeOut:0,transition:0,...fields}
}
export function defaults(title='Bản dựng',fps=24,width=640,height=360){
 return {schemaVersion:'1.0',title,fps,width,height,tracks:[track('video','Video chính'),track('audio','Âm thanh'),track('subtitle','Phụ đề')],markers:[]}
}
function checkClip(c,t,bound,seen){
 assert(c&&isId(c.id)&&!seen.has(c.id),'ID clip bị trùng hoặc sai.')
 seen.add(c.id)
 assert((t.kind==='video'&&['video','image','placeholder'].includes(c.kind)||t.kind===c.kind),'Clip không phù hợp loại track.')
 assert(int(c.start,0,bound)&&int(c.length,1,bound)&&int(c.trim,0,bound)&&end(c)<=bound,'Mốc frame vượt giới hạn hai giờ.')
 assert(text(c.label,160)&&text(c.text,1200)&&['pad','crop'].includes(c.fit),'Nhãn hoặc chế độ căn khung không hợp lệ.')
 assert(c.shot===null||text(c.shot,100))
 assert(c.source===null?['placeholder','subtitle'].includes(c.kind):isId(c.source)&&!['placeholder','subtitle'].includes(c.kind),'Thiếu hoặc sai định danh media.')
 assert(num(c.volume,0,2)&&num(c.opacity,0,1)&&typeof c.muted==='boolean')
 assert(int(c.fadeIn,0,c.length-1)&&int(c.fadeOut,0,c.length-1)&&c.fadeIn+c.fadeOut<c.length,'Fade dài hơn clip.')
 assert(int(c.transition,0,Math.min(c.length-1,120))&&(c.transition===0||c.kind==='video'||c.kind==='image'),'Chuyển cảnh không hợp lệ.')
 if(c.kind==='subtitle')assert(c.text.trim(),'Phụ đề đang trống.')
}
export function validate(doc){
 assert(doc&&doc.schemaVersion==='1.0'&&text(doc.title,160)&&doc.title.trim(),'Tên hoặc schema Timeline không hợp lệ.')
 assert(int(doc.fps,1,120)&&int(doc.width,144,1920)&&int(doc.height,144,1920)&&doc.width%2===0&&doc.height%2===0&&doc.width*doc.height<=2073600,'FPS hoặc khung hình không hỗ trợ.')
 assert(Array.isArray(doc.tracks)&&doc.tracks.length>=1&&doc.tracks.length<=16&&Array.isArray(doc.markers)&&doc.markers.length<=500,'Tối đa 16 track và 500 marker.')
 const seen=new Set(),bound=7200*doc.fps
 let size=0
 for(const t of doc.tracks){
  assert(isId(t.id)&&!seen.has(t.id)&&types.includes(t.kind)&&text(t.label,80)&&t.label.trim(),'Track không hợp lệ.')
  seen.add(t.id)
  assert(['muted','hidden','locked'].every(k=>typeof t[k]==='boolean')&&Array.isArray(t.clips))
  size+=t.clips.length;assert(size<=500,'Tối đa 500 clip.')
  for(const c of t.clips)checkClip(c,t,bound,seen)
  const sorted=ordered(t),visual=t.kind==='video'
  for(let i=0;i<sorted.length;i++){
   const c=sorted[i],previous=sorted[i-1],overlap=previous?Math.max(0,end(previous)-c.start):0
   if(visual){
    assert(overlap===c.transition,'Hai clip trên cùng track chỉ chồng theo đúng số frame hòa tan.')
    assert(!overlap||end(c)>end(previous)&&overlap<previous.length&&!(i>=2&&end(sorted[i-2])>c.start),'Chuyển cảnh chồng quá nhiều clip.')
   }else assert(c.transition===0)
  }
 }
 for(const m of doc.markers){
  assert(isId(m.id)&&!seen.has(m.id)&&int(m.frame,0,bound)&&text(m.label,100),'Marker không hợp lệ.');seen.add(m.id)
 }
 return doc
}
function editable(t){assert(t&&!t.locked,'Track đang khóa.')}
export function snap(frame,targets,tolerance){
 let best=frame,distance=tolerance+1
 for(const p of targets){const d=Math.abs(p-frame);if(d<distance){best=p;distance=d}}
 return best
}
export function move(doc,id,to,frame){
 const a=locate(doc,id),target=doc.tracks.find(t=>t.id===to)
 editable(a?.track);editable(target)
 a.track.clips.splice(a.index,1);a.clip.start=frame;target.clips.push(a.clip)
 return a.clip
}
export function split(doc,id,frame){
 const a=locate(doc,id);editable(a?.track)
 const before=a.clip,length=frame-before.start
 assert(length>before.transition&&length<before.length,'Playhead phải ở trong clip, ngoài phần chuyển cảnh.')
 const after={...before,id:uid(),start:frame,trim:before.trim+(before.kind==='subtitle'||before.kind==='placeholder'||before.kind==='image'?0:length),
  length:before.length-length,transition:0,fadeIn:0,fadeOut:Math.min(before.fadeOut,before.length-length-1)}
 before.length=length;before.fadeIn=Math.min(before.fadeIn,length-1);before.fadeOut=0
 a.track.clips.splice(a.index+1,0,after)
 return after
}
export function remove(doc,id,ripple=false){
 const a=locate(doc,id);editable(a?.track)
 const c=a.clip,previous=ordered(a.track),i=previous.findIndex(x=>x.id===id),next=previous[i+1]
 a.track.clips.splice(a.index,1)
 if(next?.transition)next.transition=0
 if(ripple){
  const span=next?Math.max(0,next.start-c.start):c.length
  for(const other of a.track.clips)if(previous.indexOf(other)>i)other.start-=span
 }
}
export function trim(doc,id,side,frame){
 const a=locate(doc,id);editable(a?.track)
 const c=a.clip
 if(side==='start'){
  const shift=frame-c.start
  c.length-=shift;c.start=frame
  if(c.kind==='audio'||c.kind==='video')c.trim+=shift
 }else c.length=frame-c.start
 c.fadeIn=Math.min(c.fadeIn,Math.max(0,c.length-1))
 c.fadeOut=Math.min(c.fadeOut,Math.max(0,c.length-c.fadeIn-1))
}
export function dissolve(doc,id,frames){
 const a=locate(doc,id);editable(a?.track)
 assert(a.track.kind==='video'&&['video','image'].includes(a.clip.kind),'Chọn video hoặc ảnh trên track hình.')
 const list=ordered(a.track),i=list.findIndex(x=>x.id===id),prev=list[i-1]
 assert(prev&&int(frames,0,Math.min(a.clip.length-1,prev.length-1,120)),'Cần clip trước và số frame chuyển phù hợp.')
 const nextStart=end(prev)-frames,delta=nextStart-a.clip.start
 for(const item of list.slice(i))item.start+=delta
 a.clip.transition=frames
}
export function timestamp(frame,fps){
 frame=Math.max(0,Math.floor(frame))
 return [Math.floor(frame/(3600*fps)),Math.floor(frame/(60*fps))%60,Math.floor(frame/fps)%60,frame%fps].map(n=>String(n).padStart(2,'0')).join(':')
}
function subtitleTime(token){
 const m=/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})$/.exec(token.trim())
 assert(m&&+m[2]<60&&+m[3]<60,'Mốc phụ đề không hợp lệ.')
 return (+m[1]*3600+ +m[2]*60+ +m[3])*1000+ +m[4]
}
export function parseSRT(input,fps){
 assert(text(input,480000),'Tệp SRT vượt giới hạn.')
 const cues=[]
 for(const lines of input.replace(/^\ufeff/,'').replace(/\r/g,'').trim().split(/\n\s*\n/).filter(Boolean).map(x=>x.split('\n'))){
  const index=lines[0].includes('-->')?0:1
  assert(lines[index]?.includes('-->'),'Sai định dạng SRT.')
  const [from,to]=lines[index].split('-->')
  const start=Math.round(subtitleTime(from)*fps/1000),end=Math.round(subtitleTime(to)*fps/1000)
  const body=lines.slice(index+1).join('\n').trim()
  assert(end>start&&text(body,1200)&&body,'Phụ đề trống hoặc thời lượng quá ngắn.')
  cues.push(clip('subtitle',start,end-start,{label:body.slice(0,100),text:body}))
 }
 assert(cues.length<=500,'Tối đa 500 mục phụ đề.')
 return cues
}
const srtTime=(f,fps)=>{
 const ms=Math.round(f*1000/fps),seconds=Math.floor(ms/1000)
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0')
}
export function exportSRT(doc){
 return doc.tracks.filter(t=>t.kind==='subtitle'&&!t.hidden).flatMap(t=>t.clips).sort((a,b)=>a.start-b.start).map((c,i)=>
  [i+1,srtTime(c.start,doc.fps)+' --> '+srtTime(end(c),doc.fps),c.text].join('\n')).join('\n\n')+'\n'
}
