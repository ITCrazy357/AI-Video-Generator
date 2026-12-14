import {randomUUID} from 'node:crypto'
import {criteria,factual} from './schema.mjs'
import {TextError} from './adapters.mjs'
// Deterministic fixtures only. No network, no video or image creation.
const forms=[
 [/quảng cáo|advert/i,['Nhu cầu','Trở ngại','Trình diễn','Lợi ích','Mời thử']],
 [/hài|comedy/i,['Thiết lập','Hiểu lầm','Đảo ngược','Cú chốt']],
 [/kinh dị|horror/i,['Bình lặng','Dấu hiệu lạ','Nghi vấn','Đối diện','Dư âm']],
 [/giáo dục|khoa học|educat|science/i,['Câu hỏi','Quan sát','Giải thích','Tự kiểm tra']],
 [/âm nhạc|music/i,['Dạo đầu','Nhịp chính','Điệp khúc','Chuyển nhịp','Kết']],
 [/tài liệu|lịch sử|history|documentary/i,['Bối cảnh','Tư liệu','Đối chiếu','Góc nhìn']]
]
const angles=['Một chi tiết bị bỏ quên','Nhìn từ phía bên kia','Trước và sau','Thử một giả thuyết','Chuyện kể ngược','Vật chứng','Ba lần thử','Không một lời','Một ngày thu nhỏ','Câu hỏi cuối']
function output(step,c){
 const {brief:b,selected,prior,task}=c
 const form=forms.find(([re])=>re.test(b.category+' '+b.genre))?.[1]||['Mở đầu','Khám phá','Bước ngoặt','Kết']
 const topic=(b.topic||b.idea||b.title).slice(0,100)
 const title=selected[0]?.title||b.title
 const concept=b.idea||selected[0]?.synopsis||topic
 const duration=b.duration||60
 const factChecks=factual(b)?['Cần kiểm chứng trước khi xuất bản • '+topic]:[]
 const direction=b.style||'Quan sát chi tiết trong ánh sáng tự nhiên'
 const lines=b.source.split(/\n+/).map(s=>s.trim()).filter(Boolean)
 const n=lines.length||Math.min(500,Math.max(Math.ceil(duration/15),Math.min(form.length,Math.ceil(duration/3))))
 const beats=Array.from({length:n},(_,i)=>lines[i]||form[Math.floor(i*form.length/n)]+' — '+topic)
 if(step==='ideas')return {ideas:Array.from({length:c.count},(_,i)=>{
  const j=prior.length+i,angle=angles[j%angles.length],subject=selected.length?selected.map(s=>s.title).join(' + '):topic
  return {id:randomUUID(),title:angle+' · '+subject+(j>=10?' #'+(j+1):''),logline:subject+' qua '+angle.toLowerCase()+' ('+(j+1)+')',synopsis:concept+' • '+angle,genre:b.genre||b.category||'Tự do',hook:angle+'?',audience:b.audience||'Đại chúng',impact:b.emotion||'Tò mò',usp:angle,visualStyle:direction,difficulty:['Thấp','Vừa','Cao'][i%3],duration,sceneCount:n}
 })}
 if(step==='direction')return {analysis:[topic,b.audience,b.platform,duration+' giây'].filter(Boolean).join(' • '),concept,direction}
 if(step==='outline')return {title,direction,beats,factChecks}
 if(step==='screenplay'){
  const characters=Array.from({length:b.characters<0?(b.dialogue==='yes'?2:0):b.characters},(_,i)=>'Vai '+(i+1))
  const plan=c.outline?.beats||beats
  const scenes=plan.map((action,i)=>{
   const startTime=duration*i/plan.length,endTime=duration*(i+1)/plan.length,d=endTime-startTime
   const dialogue=characters.length&&b.dialogue!=='no'&&d>=2?[{speaker:characters[i%characters.length],line:i?'Thấy rồi.':'Nhìn kìa!'}]:[]
   return {sceneId:randomUUID(),sceneNumber:i+1,title:form[Math.floor(i*form.length/plan.length)],narrativePurpose:action,startTime,endTime,duration:d,location:'Bối cảnh chính',timeOfDay:'Ban ngày',characters,action,emotion:b.emotion||'Tò mò',dialogue,narration:{text:b.narration==='yes'&&d>=1?action.split(/\s+/).slice(0,Math.max(1,Math.floor(d*3)-3)).join(' '):''},visualDescription:direction+' • '+action,cameraSuggestion:i?'Theo chuyển động':'Toàn cảnh',soundEffects:['Âm thanh hiện trường'],backgroundMusic:'Nhạc không lời nhẹ',transition:'Cắt thẳng',continuityNotes:'Giữ hướng sáng và vị trí đạo cụ.'}
  })
  return {title,logline:selected[0]?.logline||concept,synopsis:concept,creativeDirection:c.direction?.direction||direction,mainTheme:topic,characters,locations:['Bối cảnh chính'],storyStructure:form.join(' → '),openingHook:plan[0],mainContent:plan.join('\n'),conflict:'',climax:'',resolution:plan.at(-1),ending:b.ending||plan.at(-1),callToAction:form.includes('Mời thử')?'Tìm hiểu thêm':'',scenes,totalDuration:duration,factChecks}
 }
 const script=structuredClone(c.script)
 if(step==='dialogue'){
  for(const s of script.scenes)if(!c.locked.includes(s.sceneId)){
   if(s.dialogue.length)s.dialogue[0].line='Kìa!'
   else if(s.characters.length&&b.dialogue!=='no'&&s.duration>=3)s.dialogue.push({speaker:s.characters[0],line:'Kìa!'})
  }
  return script
 }
 if(step==='revision'){
  const s=script.scenes.find(x=>x.sceneId===task.sceneId)
  if(task.selected)s.action=s.action.slice(0,task.start)+task.instruction+s.action.slice(task.end)
  else for(const a of script.scenes)if((!s||s===a)&&!c.locked.includes(a.sceneId))a.action+=' • '+task.instruction
  return {reason:task.instruction,script}
 }
 const names=criteria.filter(k=>(step!=='continuity'||['coherence','characters','duration'].includes(k))&&(k!=='characters'||script.characters.length)&&(k!=='dialogue'||script.scenes.some(s=>s.dialogue.length)))
 const notes={
  hook:['Hình ảnh đầu tiên tạo câu hỏi','Mở đầu có thể chậm','Đưa chi tiết nổi bật lên đầu cảnh'],
  coherence:['Các hành động đi theo thứ tự','Động cơ chuyển cảnh chưa rõ','Nối hai phần bằng một hành động'],
  originality:['Có góc nhìn riêng','Một chi tiết còn quen thuộc','Đổi điểm nhìn của máy quay'],
  characters:['Vai đã được khai báo','Cần so lại đạo cụ','Giữ đạo cụ ở cùng một tay'],
  dialogue:['Đã có người nói','Lời dễ lặp ý hình ảnh','Thay lời giải thích bằng phản ứng'],
  emotion:['Đã xác định cảm xúc','Chưa có khoảng lặng','Giữ một nhịp im lặng'],
  pacing:['Các mốc thời gian liên tục','Nhịp chuyển có thể đơn điệu','Đưa chuyển động vào giữa cảnh'],
  visual:['Đã có mô tả hình','Chưa chỉ rõ tâm điểm','Đặt chủ thể ở vùng sáng'],
  audience:['Có chủ đề nhất quán','Người xem mới có thể thiếu ngữ cảnh','Thêm dấu hiệu nhận biết địa điểm'],
  feasibility:['Đã xác định bối cảnh','Có thể cần nhiều lần quay','Giảm chuyển động máy'],
  duration:['Tổng thời lượng đã khớp','Chưa đo nhịp diễn thực','Đọc thử theo đồng hồ']
 }
 return {score:80,criteria:names.map((name,i)=>{
  const scene=name==='dialogue'?script.scenes.find(s=>s.dialogue.length):script.scenes[i%script.scenes.length]
  const [reason,issue,fix]=notes[name]
  return {name,score:80,reason,issues:[issue],suggestions:[fix],sceneIds:[scene.sceneId]}
 })}
}
export class MockTextProvider{
 storyboard(op,value){
  return op==='director'?{pacing:'Dynamic',label:'MOCK • Đề xuất nhịp biến đổi'}:{text:'MOCK • Nhấn mạnh hành động chính, giữ hướng nhìn liên tục. '+value}
 }
 async generate({step,ctx,fault,prompt,config}){
  if(['timeout','rate','auth','credits','unavailable','duplicate'].includes(fault))throw new TextError('MOCK • '+fault,['timeout','duplicate'].includes(fault))
  const x=output(step,ctx)
  if(fault==='missing')delete x[Object.keys(x)[0]]
  if(fault==='duration')x.totalDuration=-1
  const content=fault==='invalid'?'{bad':fault==='partial'?'{"title":':JSON.stringify(x)
  const prompt_tokens=Math.ceil(JSON.stringify(prompt.messages).length/4),completion_tokens=Math.ceil(content.length/4)
  if(completion_tokens>config.maxTokens&&!fault)throw new TextError('Vượt giới hạn token mô phỏng.')
  return {content,usage:{prompt_tokens,completion_tokens,total_tokens:prompt_tokens+completion_tokens,...(fault==='unknownCost'?{}:{cost:0})}}
 }
}
