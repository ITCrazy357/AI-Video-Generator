import {clip,defaults} from './timeline-model.mjs'
import {parseCues,exportSubtitles} from './subtitle-model.mjs'

const uid=()=>crypto.randomUUID()
export const shot=frames=>({id:uid(),frames,video:null,approved:false})
export const line=(text='',role='',note='')=>({id:uid(),text,role,note})
// Interpret only explicit transcript metadata. Parentheses in narration can carry spoken words.
const prefix=/^\s*(?:(?:\[(?:[^\]\n]+)\]|(?:Cảnh\s+\d+|[SC]\d{3,}(?:[_-]\d+)?)(?:[.:\-]|\s)|(?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?(?:\s*-->\s*(?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?)?)\s*(?:[–-]\s*)?)*/iu
const stripPrefix=text=>text.replace(prefix,'')
export function scene(text='',frames=96){
 const dialogue=/^([\p{L} .'-]{1,40}):\s+(.+)$/u.exec(stripPrefix(text))
 return {id:uid(),visual:'',motion:'',image:null,accepted:false,refs:[],
  lines:[dialogue?line(dialogue[2],dialogue[1]):line(text)],shots:[shot(frames)]}
}
export const firstEmptyScene=scenes=>scenes.findIndex(s=>!s.visual.trim()&&!s.lines.some(l=>l.text.trim()))
export const emptySceneMessage=i=>'Cảnh '+(i+1)+' đang trống. Nhập lời đọc, mô tả hình ảnh hoặc chọn “Bỏ cảnh”.'
export function splitScript(source,duration){
 const rows=source.split(/\r?\n/).filter(x=>x.trim())
 const frames=Math.round(duration*24)
 return rows.map((text,i)=>scene(text,Math.max(1,Math.round((i+1)*frames/rows.length)-Math.round(i*frames/rows.length))))
}
export function fromProject(p){
 if(p.story)return p.story
 const script=p.studio?.script?.scenes
 const scenes=script?.length?script.map(s=>{
  const d=scene('',Math.max(1,Math.round(24*(Number(s.durationSec||s.duration)||p.secs))))
  d.visual=[s.title,s.location,s.action,s.visualDescription,s.cameraSuggestion].filter(Boolean).join(' · ').slice(0,4000)
  d.lines=[...(s.narration?.text?[line(s.narration.text,'Lời dẫn',s.narration.emotion)]:[]),
   ...(s.dialogue||[]).map(x=>line(x.line,x.speaker,x.emotion))]
  if(!d.lines.length)d.lines.push(line())
  return d
 }):p.shots.map(s=>({...scene(s.line,p.secs*24),visual:s.beat,motion:s.prompt}))
 return {step:1,approved:false,source:'',idea:p.idea||'',style:p.style||'',ratio:p.ratio,
  duration:scenes.length?scenes.reduce((sum,s)=>sum+s.shots[0].frames/24,0):12,
  scenes,voices:[],confirmed:false,music:null,gain:-12,duck:true,keep:false,burn:false,subtitles:'',output:'auto',silent:false}
}
export const shotsOf=story=>story.scenes.flatMap((scene,i)=>scene.shots.map((shot,j)=>({scene,shot,i,j,stem:String(i+1).padStart(3,'0')+'_'+String(j+1).padStart(2,'0')})))
export const lengthFrames=story=>shotsOf(story).reduce((n,{shot})=>n+shot.frames,0)
export const ready=shot=>shot.video&&shot.approved
export const clean=t=>stripPrefix(t)
 .replace(/\s*\[[^\]]*\]/g,'')
 .replace(/\s*\((?:cười|khóc|thở dài|nghỉ|ngắt|dừng|im lặng|thì thầm|nhấn giọng|đọc chậm|hạ giọng|nói nhỏ|nhạc|sfx)(?:[ ,.:…][^()]*)?\)/giu,'')
 .trim()
export function readings(story,role=''){
 const lines=story.scenes.flatMap((s,i)=>s.lines.map(l=>({...l,scene:s.id,index:i+1}))).filter(l=>clean(l.text)&&(!role||l.role===role))
 return {
  'loi-doc.txt':lines.map(l=>clean(l.text)).join('\n'),
  'huong-dan-doc.txt':lines.map(l=>'Cảnh '+l.index+' · '+(l.role||'Lời dẫn')+' · '+(l.note||'Đọc tự nhiên, nghỉ cuối câu')+'\n'+clean(l.text)).join('\n\n'),
  'kich-ban.txt':story.scenes.map((s,i)=>['Cảnh '+(i+1),s.visual,s.motion,...s.lines.map(l=>[l.role,l.text,l.note].filter(Boolean).join(' · '))].filter(Boolean).join('\n')).join('\n\n')
 }
}
export function captions(story){
 const doc=defaults('Phụ đề',24)
 let frame=0
 const cues=story.subtitles?parseCues(story.subtitles,doc,/^\s*WEBVTT/.test(story.subtitles)?'vtt':'srt'):story.scenes.flatMap(s=>{
  const start=frame,n=s.shots.reduce((v,x)=>v+x.frames,0)
  frame+=n
  const text=s.lines.map(l=>clean(l.text)).filter(Boolean).join('\n')
  return text?[{start,length:n,text}]:[]
 })
 doc.tracks[2].clips=cues.map(c=>clip('subtitle',c.start,c.length,{text:c.text}))
 return {srt:exportSubtitles(doc),clips:doc.tracks[2].clips}
}
// Rounding each file independently accumulates up to a frame of drift per scene.
export function fitVoices(story,sources){
 const samples=sources.map(m=>m?.samples48??Math.round(m?.seconds*48000))
 if(!samples.length||!samples.every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Thiếu thời lượng giọng đọc.')
 const frames=Math.ceil(samples.reduce((n,x)=>n+x,0)/2000)
 if(frames>7200*24)throw Error('Tổng lời đọc vượt hai giờ.')
 if(samples.length!==story.scenes.length)return retime(story,frames)
 let cursor=0,last=0
 const lengths=samples.map((n,i)=>{
  cursor+=n
  const end=i===samples.length-1?frames:Math.round(cursor/2000)
  const length=end-last
  last=end
  if(length<story.scenes[i].shots.length)throw Error('Giọng của cảnh '+(i+1)+' quá ngắn cho số clip đã chia.')
  return length
 })
 story.scenes.forEach((s,i)=>retime({scenes:[s]},lengths[i]))
}
export function retime(story,frames){
 const list=shotsOf(story),total=lengthFrames(story)
 if(frames<list.length||frames>7200*24)throw Error('Không đủ frame hoặc vượt hai giờ.')
 let cursor=0,last=0
 for(const [i,{shot}] of list.entries()){
  cursor+=shot.frames
  const end=Math.min(frames-list.length+i+1,Math.max(last+1,Math.round(cursor*frames/total)))
  shot.frames=end-last
  last=end
 }
}
