import {check} from '../errors.mjs'
import {isDeepStrictEqual} from 'node:util'
const str={type:'string'},num={type:'number'},int={type:'integer'},bool={type:'boolean'}
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const arr=items=>({type:'array',items})
const fields=names=>Object.fromEntries(names.split(' ').map(k=>[k,str]))
const words=arr(str)
export const CreativeBrief=obj({...fields('title topic idea category genre platform audience aspect style storytelling language tone emotion dialogue narration ending required avoid extra source'),duration:num,creativity:num,characters:int})
export const GeneratedIdea=obj({...fields('id title logline synopsis genre hook audience impact usp visualStyle difficulty'),duration:num,sceneCount:int})
export const StoryOutline=obj({title:str,direction:str,beats:words,factChecks:words})
export const Dialogue=obj({speaker:str,line:str})
export const Narration=obj({text:str})
export const ScriptScene=obj({...fields('sceneId title narrativePurpose location timeOfDay action emotion visualDescription cameraSuggestion backgroundMusic transition continuityNotes'),sceneNumber:int,startTime:num,endTime:num,duration:num,characters:words,dialogue:arr(Dialogue),narration:Narration,soundEffects:words})
export const Screenplay=obj({...fields('title logline synopsis creativeDirection mainTheme storyStructure openingHook mainContent conflict climax resolution ending callToAction'),characters:words,locations:words,scenes:arr(ScriptScene),totalDuration:num,factChecks:words})
export const criteria=['hook','coherence','originality','characters','dialogue','emotion','pacing','visual','audience','feasibility','duration']
export const ScriptReview=obj({score:num,criteria:arr(obj({name:{...str,enum:criteria},score:num,reason:str,issues:words,suggestions:words,sceneIds:words}))})
export const ScriptRevision=obj({reason:str,script:Screenplay})
export const schemas={CreativeBrief,GeneratedIdea,StoryOutline,Dialogue,Narration,ScriptScene,Screenplay,ScriptReview,ScriptRevision,
 Ideas:obj({ideas:arr(GeneratedIdea)}),Direction:obj({analysis:str,direction:str,concept:str})}
// Validate the exact JSON Schema subset emitted above. Additional properties are never accepted.
export function schema(s,x,path='JSON'){
 const valid=s.type==='array'?Array.isArray(x):s.type==='integer'?Number.isInteger(x):s.type==='number'?Number.isFinite(x):s.type==='object'?x&&typeof x==='object'&&!Array.isArray(x):typeof x===s.type
 check(valid&&(!s.enum||s.enum.includes(x)),'Sai kiểu hoặc thiếu '+path)
 if(s.type==='object'){
  check(Object.keys(x).every(k=>Object.hasOwn(s.properties,k)),'Trường lạ trong '+path)
  for(const k of s.required)schema(s.properties[k],x[k],path+'.'+k)
 }
 if(s.type==='array')x.forEach((a,i)=>schema(s.items,a,path+'['+i+']'))
 if(s.type==='string')check(x.length<=100000&&!/sk-[a-zA-Z0-9_-]{6,}/.test(x),'Nội dung quá dài hoặc chứa khóa.')
 return x
}
export function brief(b){
 schema(CreativeBrief,b)
 check(b.title.trim()&&b.duration>=0&&b.duration<=7200&&b.characters>=-1&&b.characters<=100&&b.creativity>=0&&b.creativity<=100,'Kiểm tra brief.')
 for(const k of ['dialogue','narration'])check(['auto','yes','no'].includes(b[k]))
 return b
}
export const factual=b=>/khoa học(?! viễn tưởng)|giáo dục|lịch sử|tài liệu|education|histor|documentary|science(?! fiction)/i.test([b.category,b.genre,b.topic,b.idea].join(' '))
const unique=a=>new Set(a).size===a.length&&a.every(x=>x.trim())
const same=(x,y)=>Math.abs(x-y)<0.001
export function screenplay(x,b,strict=true){
 schema(Screenplay,x)
 check(x.title.trim()&&x.scenes.length>0&&x.scenes.length<=500&&unique(x.characters),'Thiếu tiêu đề, cảnh hoặc trùng nhân vật.')
 check(x.scenes.every(s=>s.sceneId===s.sceneId.trim()&&s.sceneId.length<=100)&&unique(x.scenes.map(s=>s.sceneId)),'Trùng ID cảnh.')
 let t=0
 for(const [i,s] of x.scenes.entries()){
  const tag='Cảnh '+(i+1)+' • '
  check(s.sceneNumber===i+1&&s.duration>0&&same(s.endTime-s.startTime,s.duration),tag+'Thời lượng sai.')
  check(same(s.startTime,t),tag+(s.startTime<t?'Chồng lấn thời gian.':'Khoảng trống thời gian.'))
  check(unique(s.characters)&&s.characters.every(c=>x.characters.includes(c))&&s.dialogue.every(d=>s.characters.includes(d.speaker)&&d.line.trim()),tag+'Nhân vật hoặc người nói không hợp lệ.')
  if(strict){
   check(s.action.trim(),tag+'Thiếu hành động.')
   check((b.dialogue!=='no'||!s.dialogue.length)&&(b.narration!=='no'||!s.narration.text.trim()),tag+'Vi phạm thiết lập lời.')
   const speech=[s.narration.text,...s.dialogue.map(d=>d.line)].join(' ').trim()
   check(!speech||speech.split(/\s+/).length<=s.duration*3,tag+'Lời đọc vượt 3 từ/giây.')
  }
  t=s.endTime
 }
 check(same(t,x.totalDuration),'Sai tổng thời lượng.')
 if(strict){
  check(!b.duration||same(t,b.duration),'Tổng thời lượng chưa khớp brief.')
  check(b.characters<0||x.characters.length===b.characters,'Số nhân vật chưa khớp.')
  check(!factual(b)||x.factChecks.some(v=>v.trim()),'Cần đánh dấu dữ kiện phải kiểm chứng.')
 }
 return x
}
export function locks(old,next,ids){
 for(const id of ids){
  const a=old.scenes.find(s=>s.sceneId===id),b=next.scenes.find(s=>s.sceneId===id)
  check(a&&b&&isDeepStrictEqual(a,b),'Cảnh đã khóa. Mở khóa trước khi thay đổi.')
 }
}
export function review(r,script){
 schema(ScriptReview,r)
 check(unique(r.criteria.map(c=>c.name))&&r.criteria.length&&[r,...r.criteria].every(c=>c.score>=0&&c.score<=100),'Điểm đánh giá sai.')
 check(r.criteria.every(c=>c.sceneIds.every(id=>script.scenes.some(s=>s.sceneId===id))),'Đánh giá tham chiếu cảnh lạ.')
 return r
}

