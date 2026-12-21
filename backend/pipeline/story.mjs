import {check} from '../errors.mjs'
import {config,hasFF,hasProbe} from '../config.mjs'
import {all,one,run,tx} from '../database.mjs'
import {read,current,commit,list} from '../repository.mjs'
import {text,title} from '../validators.mjs'
import {audioSlot} from '../audio-media.mjs'
import {getSource,listSources} from '../timeline-media.mjs'
import {storeImport} from '../video-production.mjs'
import {copy} from '../storage.mjs'
import {fromProject,lengthFrames,shotsOf,firstEmptyScene,emptySceneMessage} from '../../shared/story.mjs'
import {getRun,stagesOf,digest,tokenFor} from './store.mjs'
import {isUuid} from './brief.mjs'
import {runAuthorizedTask} from './worker.mjs'
import {checkedMedia,assembleStory,capcut,still} from './story-media.mjs'

function field(value,n=2000){
 const valueText=text(value,n)
 check(!/(?:Bearer\s+\S+|-----BEGIN .*PRIVATE KEY|[?&](?:x-goog-signature|x-amz-signature|token|sig|key)=|[A-Z]:[\\/]|\/(?:home|Users|tmp|var)\/)/i.test(valueText),'Bỏ khóa, liên kết riêng hoặc đường dẫn cục bộ khỏi nội dung.')
 return valueText
}
function int(x,min,max){
 check(Number.isInteger(x)&&x>=min&&x<=max,'Giá trị ngoài giới hạn.')
 return x
}
const flag=x=>x===true
const items=(a,n)=>{check(Array.isArray(a)&&a.length<=n,'Vượt số mục cho phép.');return a}
function fingerprint(d){
 return digest([d.ratio,d.silent,d.silent?null:[d.voices,d.confirmed],d.music,d.music&&[d.gain,d.duck],
  d.keep,d.burn,d.subtitles,d.approved,d.scenes.map(s=>[s.id,s.lines.map(l=>l.text),s.shots.map(q=>[q.id,q.frames,q.video,q.approved])])])
}
const pendingShots=id=>all("SELECT shot,provider FROM ai_ledger WHERE project=? AND provider IN ('google','kling') AND task='video' AND state IN ('SUBMITTING','PENDING') AND shot IS NOT NULL",id)
// Keep immutable source IDs for this shot. A client cannot rewrite the take list.
function versions(previous,id){
 const list=previous||[]
 return id&&!list.includes(id)?[...list,id]:list
}
async function validateStory(p,d){
 check(d&&['9:16','16:9'].includes(d.ratio)&&Number.isFinite(d.duration)&&d.duration>=1&&d.duration<=7200,'Chọn tỷ lệ và thời lượng từ 1 đến 7.200 giây.')
 const ids=new Set(),media=new Map()
 const key=x=>{check(isUuid(x)&&!ids.has(x),'Mã cảnh, câu hoặc clip không hợp lệ.');ids.add(x);return x}
 const ref=(id,kind)=>{
  if(id==null)return null
  check(isUuid(id)&&(!media.has(id)||media.get(id)===kind))
  media.set(id,kind)
  return id
 }
 const voices=items(d.voices,100).map(id=>ref(id,'audio'))
 check(voices.every(Boolean)&&new Set(voices).size===voices.length,'Có giọng trùng hoặc chưa xác định.')
 const result={step:int(d.step,1,4),approved:flag(d.approved),source:field(d.source,100000),idea:field(d.idea,5000),
  style:field(d.style,500),ratio:d.ratio,duration:d.duration,voices,confirmed:flag(d.confirmed),music:ref(d.music,'audio'),
  gain:int(d.gain,-48,6),duck:flag(d.duck),keep:flag(d.keep),burn:flag(d.burn),subtitles:field(d.subtitles,400000),
  output:d.output==='capcut'?'capcut':'auto',silent:flag(d.silent),
  scenes:items(d.scenes,200).map(s=>{
   const prev=p.story?.scenes.find(x=>x.id===s.id)
   const image=ref(s.image,'image')
   const accepted=!!image&&flag(s.accepted)
   const value={id:key(s.id),visual:field(s.visual,4000),motion:field(s.motion,4000),image,accepted,
    pictures:versions(prev?.pictures,accepted?image:null),
    refs:items(s.refs,4).map(id=>ref(id,'image')),lines:items(s.lines,100).map(l=>({
     id:key(l.id),role:field(l.role,80),text:field(l.text,8000),note:field(l.note,1000)})),
    shots:items(s.shots,100).map(q=>{
     const old=prev?.shots.find(x=>x.id===q.id)
     return {id:key(q.id),frames:int(q.frames,1,172800),video:ref(q.video,'video'),approved:!!q.video&&flag(q.approved),
      takes:versions(versions(old?.takes,old?.video),q.video)}
    })}
   check(value.shots.length&&value.lines.length,'Mỗi cảnh cần ít nhất một ô lời và một clip.')
   if(prev&&(prev.image!==image||prev.motion!==value.motion||prev.visual!==value.visual||p.story.ratio!==d.ratio))
    for(const q of value.shots)if(prev.shots.some(x=>x.id===q.id&&x.video===q.video))q.approved=false
   return value
  })}
 check(shotsOf(result).length<=250&&lengthFrames(result)<=172800&&ids.size<=1200,'Tối đa 250 clip, 2 giờ và 1.200 mã nội dung.')
 if(config.features.portfolioGuest)check(result.duration<=60&&lengthFrames(result)<=1440&&shotsOf(result).length<=30&&voices.length<=12,
  'Phiên dùng thử hỗ trợ tối đa 60 giây, 30 clip và 12 tệp giọng đọc.')
 const shots=new Set(shotsOf(result).map(x=>x.shot.id))
 check((await pendingShots(p.id)).every(row=>shots.has(row.shot)),'Còn clip đang chờ. Kiểm tra tác vụ trước khi bỏ cảnh hoặc chia lại kịch bản.',409)
 if(result.approved){
  check(result.scenes.length,'Thêm ít nhất một cảnh trước khi duyệt.')
  const empty=firstEmptyScene(result.scenes)
  check(empty===-1,emptySceneMessage(empty))
 }
 for(const [id,kind] of media)await checkedMedia(p.id,id,kind,false)
 if(p.story?.run&&fingerprint(p.story)===fingerprint(result))result.run=p.story.run
 return result
}
async function resultOf(p){
 const id=p.story?.run
 if(!id)return null
 const r=await getRun(id)
 if(!r||r.project!==p.id)return null
 const stages=await stagesOf(id)
 const verified=stages.find(s=>s.stage==='FINAL_VERIFICATION'&&s.state==='COMPLETED')?.doc.output
 const error=stages.find(s=>['BLOCKED','FAILED','UNKNOWN','CANCELLED'].includes(s.state))
 const message=r.state==='CANCELLED'?'Đã hủy dựng phim. Các clip đã duyệt vẫn được giữ.':error?.doc.message||(!verified&&['BLOCKED','FAILED','UNKNOWN','CANCELLED','PAUSED'].includes(r.state)?'Bản dựng đã dừng. Kiểm tra tư liệu và mốc thời gian trước khi dựng lại.':null)
 return {id,state:r.state,progress:Math.round(stages.reduce((a,s)=>a+s.progress,0)*100/stages.length),file:verified?.file,error:message}
}
export async function storyAction(b,client,add,command){
 check(config.features.localWorkspace&&config.features.portfolioMode!=='demo','Không mở trong Demo.',403)
 if(config.features.portfolioGuest){
  const manual=['projects','open','status','save','still','capcut','render','cancelRender']
  const sponsored=config.features.portfolioMode==='official'&&['quote','submit'].includes(b.action)&&['text','imageAI'].includes(b.kind)
  check(manual.includes(b.action)||sponsored,
   'Thao tác chưa mở trên bản dùng thử.',403)
 }
 if(b.action==='projects'){
  return Promise.all((await list()).filter(x=>x.status!=='DELETED').reverse().map(async row=>{
   const p=await read(row.id),s=p.story?.scenes.find(x=>x.image)
   const image=s?await getSource(p.id,s.image):null
   const result=await resultOf(p)
   return {...row,step:p.story?.step||1,preview:image?.path,file:result?.file||(!p.story&&p.final)||null}
  }))
 }
 if(b.action==='open'){
  const id=config.features.portfolioMode==='official'?(await import('./portfolio-starters.mjs')).resolveStarter(b.id):b.id
  const p=await read(id)
  const pending=await pendingShots(p.id)
  return {id:p.id,title:p.title,rev:p.rev,mediaReady:hasFF&&hasProbe,story:fromProject(p),sources:await listSources(p.id),result:await resultOf(p),
   pending:pending.map(r=>r.shot),legacyPending:pending.filter(r=>r.provider==='google').map(r=>r.shot),legacy:p.shots.map(x=>x.file||null)}
 }
 if(b.action==='status')return {result:await resultOf(await read(b.id))}
 if(['quote','submit','poll'].includes(b.action)){
  const {storyAI}=await import('../ai/story-gateway.mjs')
  const execute=()=>storyAI(b,client,validateStory)
  if(b.action==='quote')return execute()
  check(isUuid(b.id)&&(b.kind==='text'||isUuid(b.shot)),'Cần mã dự án và clip.')
  return runAuthorizedTask(b.id,b.kind==='text'?'text':b.shot,execute)
 }
 if(b.action==='save')return tx(async()=>{
  const p=await current(b)
  p.title=title(field(b.title,160))
  p.story=await validateStory(p,b.story)
  const next=await commit(p.id,p)
  return {rev:next.rev,story:next.story}
 })
 const p=await current(b),d=p.story
 check(d?.approved,'Hãy duyệt kịch bản trước.')
 const item=shotsOf(d).find(x=>x.shot.id===b.shot)
 if(['still','render','capcut'].includes(b.action))check(hasFF&&hasProbe,'Cần FFmpeg và FFprobe trong tools/ hoặc PATH. Kiểm tra FFMPEG_PATH, FFPROBE_PATH rồi mở lại ứng dụng.',503)
 if(b.action==='still'&&item)return still(p,item.scene,item.shot)
 if(b.action==='legacy'&&item){
  const file=p.shots[int(b.index,0,p.shots.length-1)]?.file
  const legacy=typeof file==='string'&&/^output\/[a-f0-9-]{36}\.mp4$/.test(file)&&!config.features.portfolioGuest&&
   await one('SELECT id FROM assets WHERE project=? AND path=?',p.id,file)
  check(file&&(file.startsWith('storage/'+p.id+'/')||legacy),'Hãy nhập lại clip từ nguồn cũ.')
  return storeImport(p.id,'Clip đã lưu.mp4','mp4',dest=>copy(file,dest))
 }
 if(b.action==='capcut')return audioSlot(()=>capcut(p,b.shot))
 if(b.action==='cancelRender'){
  check(d.run&&d.run===b.run,'Bản dựng đã thay đổi. Kiểm tra lại dự án.',409)
  const r=await getRun(d.run)
  check(r?.project===p.id&&r.doc.storyExport&&r.state==='RUNNING','Bản dựng đã dừng hoặc đã hoàn tất.',409)
  await command({op:'cancel',run:r.id,revision:r.revision})
  return {result:await resultOf(p)}
 }
 if(b.action==='render'){
  const currentRender=await resultOf(p)
  check(!currentRender||currentRender.file||currentRender.error,'Bản dựng đang được xử lý.',409)
  const token=tokenFor('story',p.id,p.rev,fingerprint(d))
  const prior=await one('SELECT id FROM pipeline_runs WHERE token=?',token)
  let id=prior?.id
  if(!id){
   const input=await audioSlot(()=>assembleStory(p,b.hold===true))
   const brief={general:{title:p.title,duration:Math.max(1,lengthFrames(d)/24)},output:{ratio:d.ratio,fps:24,burnSubtitles:d.burn},
    audio:{requireAudio:!d.silent,voiceMode:'none'},limits:{allowDraft:true}}
   ;({id}=await add({id:p.id,token,input,brief,provider:'local',mode:'FULL_AUTO',startAt:'FINAL_RENDER'},client))
  }
  const rev=await tx(async()=>{
   const latest=await current(b),r=await getRun(id)
   check(r.project===p.id&&r.state==='CREATED','Lần xuất đang được xử lý.',409)
   await run('UPDATE pipeline_runs SET doc=? WHERE id=?',JSON.stringify({...r.doc,storyExport:true}),id)
   latest.story.run=id
   return (await commit(p.id,latest)).rev
  })
  await command({op:'start',run:id,revision:1})
  return {rev,id}
 }
 check(false,'Lệnh sản xuất không hợp lệ.')
}
