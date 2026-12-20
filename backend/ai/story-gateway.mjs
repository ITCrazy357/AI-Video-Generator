import {resolveCredential} from './windows-vault.mjs'
import fs from 'node:fs'
import {Readable} from 'node:stream'
import {createHash,randomUUID as uid} from 'node:crypto'
import {check,PublicError} from '../errors.mjs'
import {current,commit,read} from '../repository.mjs'
import {one,tx} from '../database.mjs'
import {local} from '../storage.mjs'
import {guard,liveSession} from '../access.mjs'
import {receiveTimeline} from '../timeline-media.mjs'
import {storeImport} from '../video-production.mjs'
import {inspectVideo} from '../video-media.mjs'
import {checkedMedia} from '../pipeline/story-media.mjs'
import {tokenFor,digest} from '../pipeline/store.mjs'
import {shotsOf} from '../../shared/story.mjs'
import {resolveModel} from './routing.mjs'
import {moneyText,quote} from './pricing.mjs'
import {budgets,settle,markContent,usageEntry} from './ledger.mjs'
import {executeMetered} from './gateway.mjs'
import {scriptPrompt,writeStory,openAIImage} from './story-openai.mjs'
import {createVeo,fetchVeo,prepareVeo,veoConfirmed} from './veo.mjs'

const offers=new WeakMap()
const kinds={text:['text','screenplay','script'],imageAI:['image','textToImage','storyboardImage'],veo:['video','generate','video']}
const find=(d,id)=>shotsOf(d).find(x=>x.shot.id===id)
const pictureHash=(s,q,d)=>digest([s.id,s.image,s.accepted,s.motion,q.id,q.video,q.frames,d.ratio])
async function imageFile(project,id){
 const m=await checkedMedia(project,id,'image')
 check(['image/png','image/jpeg'].includes(m.type),'Chọn PNG hoặc JPEG làm tham chiếu.')
 const bytes=await fs.promises.readFile(local(m.path))
 check(bytes.length<=8388608&&createHash('sha256').update(bytes).digest('hex')===m.sha,'Ảnh vượt 8 MiB hoặc đã thay đổi.')
 return {id,sha:m.sha,bytes,type:m.type}
}
async function publish(p,story,validate,token){
 return tx(async()=>{
  await current(p)
  p.story=await validate(p,story)
  await commit(p.id,p)
  await markContent(token,'COMMITTED')
 })
}

export async function storyAI(b,client,validate){
 const polling=b.action==='poll'
 check(Object.hasOwn(kinds,b.kind)||polling,'Tác vụ không hỗ trợ.')
 const [group,capability,task]=polling?['video','poll','video']:kinds[b.kind]
 const session=liveSession(client,group,capability)
 const p=await current(b),d=structuredClone(p.story)
 check(d&&(polling||group==='text'||d.approved),'Lưu và duyệt nội dung trước.')
 const id=p.id,item=find(d,b.shot),s=item?.scene,q=item?.shot
 check(group==='text'||item,'Không tìm thấy clip.')
 if(polling)return finishVeo(p,q,session,validate)
 const selection=resolveModel({task,mode:'CLOUD',taskModel:session.provider+':'+session.model})
 const images=[]
 let prompt,seconds,quantities,unit
 if(group==='text'){
  prompt=scriptPrompt(d)
  quantities={inputToken:Buffer.byteLength(JSON.stringify(prompt))+256,outputToken:12000,cachedToken:0}
  unit='Một kịch bản · tối đa 12.000 token đầu ra'
 }else if(group==='image'){
  check(s.visual.trim(),'Mô tả nhân vật, bối cảnh hoặc khung hình cần tạo.')
  for(const key of s.refs){
   check(d.scenes.some(a=>a.image===key&&a.accepted||a.pictures?.includes(key)),'Ảnh tham chiếu chưa được duyệt hoặc đã thay đổi.')
   images.push(await imageFile(id,key))
  }
  prompt=[d.style,s.visual,'Preserve identity across references. No lettering, subtitles or watermarks.'].join('\n')
  quantities={inputToken:Buffer.byteLength(prompt)+256,imageInputToken:images.length*4096,outputToken:4096}
  unit='1 ảnh PNG · '+d.ratio+' · dự phòng 4.096 token mỗi ảnh đầu vào và đầu ra'
 }else{
  check(s.accepted&&s.image&&s.motion.trim(),'Chọn ảnh đã duyệt và nhập chuyển động bằng tiếng Anh.')
  seconds=[4,6,8].find(n=>n*24>=q.frames)
  check(seconds,'Mỗi clip Veo dài tối đa 8 giây. Hãy chia nhỏ clip.')
  check(veoConfirmed(session.project),
   'Chưa xác minh hạn ngạch và đơn giá Veo theo giây cho dự án này.',403)
  images.push(await imageFile(id,s.image))
  prompt=s.motion
  quantities={videoMs:seconds*1000}
  unit='1 clip '+seconds+' giây · 720p · '+d.ratio+' · không tiếng · dùng '+(q.frames/24).toFixed(2)+' giây'
 }
 const shown=group==='text'?prompt.messages.map(x=>x.content).join('\n'):prompt
 const credential=group==='video'?null:await resolveCredential(session.key)
 check(!credential||!shown.includes(credential),'Nội dung chứa khóa.')
 const source=images.map(m=>[m.id,m.sha])
 const inputHash=digest([selection,session.project,task,group==='text'?null:q.id,prompt,source,d.ratio,seconds,quantities])
 const operation=tokenFor(id,task,inputHash,group==='text'?d.scenes.map(s=>s.id):group==='image'?s.image:q.video)
 const amount=quote(selection.pricing,quantities)
 check(amount.state==='ESTIMATED'&&amount.amount>0,'Chưa có đơn giá.',403)
 const policies=(await budgets(id)).filter(x=>x.scope==='PROJECT'||x.scope==='PROVIDER'&&x.target===selection.provider||x.scope==='SHOT'&&group!=='text'&&x.target===q?.id)
 const policy=policies.find(x=>x.scope==='PROJECT')
 check(policy&&policies.every(x=>x.remaining>=amount.amount),'Thiếu ngân sách. Kiểm tra giới hạn chi phí và các khoản đang giữ.',409)
 check(policies.every(x=>x.pending<x.parallel),'Đã đạt giới hạn yêu cầu đang chờ. Kiểm tra tác vụ và đối soát trong Cài đặt.',409)
 const binding=digest([id,p.rev,inputHash,operation,amount,policies.map(x=>[x.scope,x.revision,x.remaining])])
 const active=await one("SELECT id FROM ai_ledger WHERE project=? AND operation=? AND state<>'RELEASED'",id,operation)
 check(!active,'Đã gửi yêu cầu này. Kiểm tra trạng thái và lịch sử, không gửi lại.',409)
 if(b.action==='quote'){
  const confirmation=uid()
  offers.set(session,{confirmation,binding,until:Date.now()+300000})
  return {confirmation,images:images.map(m=>m.id),amount:amount.amount,summary:[selection.model,unit,'Dự toán giữ '+moneyText(amount.amount)+' USD · đang giữ '+moneyText(policy.held)+' USD · còn '+moneyText(policy.remaining)+' USD',
   'Đây là ngân sách nội bộ. Phí thực cần đối soát.',...images.map(x=>'Gửi ảnh '+x.id),shown].join('\n\n')}
 }
 const offer=offers.get(session)
 check(b.action==='submit'&&offer&&offer.confirmation===b.confirmation&&offer.binding===binding&&offer.until>Date.now(),'Xác nhận đã dùng, hết hạn hoặc dữ liệu thay đổi.',409)
 offers.delete(session)
 const key=group==='video'?await prepareVeo(session.project):null
 const token=uid()
 const result=await executeMetered({token,project:id,task,shot:group==='text'?null:q.id,selection,operation,inputHash,quantities,
  story:{revision:p.rev,ratio:d.ratio,seconds,source:group==='video'?pictureHash(s,q,d):null}},{
  authorize:async()=>{await current(p);check(session===liveSession(client,group,capability),'Phiên đã đổi.',403)},
  submit:async()=>{
   const signal=AbortSignal.timeout(180000)
   if(group==='video'){
    const job=await createVeo({project:session.project,first:images[0],seconds,ratio:d.ratio,key,prompt,signal})
    return {pending:true,job,receipt:{contentStatus:'PENDING'}}
   }
   let response
   if(group==='text'){
    response=await writeStory(guard(client,group,capability),{...session,key:credential},prompt,signal,d)
   }else{
    response=await openAIImage({session:{...session,key:credential},prompt,images,ratio:d.ratio,signal})
    const {bytes}=response
    const req=Readable.from([bytes])
    req.headers={'x-file-name':'OpenAI-'+uid()+'.png','content-length':String(bytes.length)}
    const m=await receiveTimeline(id,req)
    check(m.width=== (d.ratio==='9:16'?720:1280)&&m.height=== (d.ratio==='9:16'?1280:720),'Sai kích thước ảnh.')
    s.image=m.id;s.accepted=false
    for(const shot of s.shots)shot.approved=false
   }
   const {requestId,usage}=response
   const job=typeof requestId==='string'&&/^[a-z0-9._-]{1,150}$/i.test(requestId)&&!/^sk-/i.test(requestId)&&
    credential&&!requestId.includes(credential)?requestId:null
   const tokens=n=>Number.isSafeInteger(n)&&n>=0?n:null
   return {actual:null,job,receipt:{contentStatus:'VALIDATED',providerRequest:job,
    input:tokens(usage?.prompt_tokens??usage?.input_tokens),output:tokens(usage?.completion_tokens??usage?.output_tokens)}}
  }
 })
 if(result.repeated)throw new PublicError('Yêu cầu đã gửi.',409)
 if(group==='video')return {message:'Veo đang xử lý. Chọn Kiểm tra tác vụ Veo để lấy kết quả.'}
 try{await publish(p,d,validate,token)}
 catch(error){
  await markContent(token,'FAILED')
  throw new PublicError(error.status===409?'Dự án đã thay đổi. Kết quả chưa gắn vào cảnh. Kiểm tra tư liệu và phí trước khi tiếp tục.':'Nội dung chưa lưu được. Kiểm tra lịch sử phí trước khi tiếp tục.',409)
 }
 session.generated=true
 return {message:'Đã lưu kết quả mới. Chưa đối soát phí.'}
}

async function finishVeo(p,q,session,validate){
 const row=await one("SELECT id FROM ai_ledger WHERE project=? AND shot=? AND task='video' AND provider='google' AND state='PENDING' ORDER BY created DESC LIMIT 1",p.id,q.id)
 check(row,'Không có tác vụ đang chờ. Nếu mất phản hồi, xem lịch sử phí trước khi làm tiếp.',409)
 const entry=await usageEntry(row.id)
 const {story:input}=JSON.parse(entry.snapshot)
 check(input&&entry.provider_job,'Thiếu mã tác vụ. Không tự gửi lại.',409)
 const data=await fetchVeo(session.project,entry.provider_job)
 if(!data.done)return {message:'Veo đang xử lý. Đã giữ mã tác vụ.'}
 if(data.error||data.response?.raiMediaFilteredCount){
  await settle(row.id,{state:'UNKNOWN',code:'VEO_FAILED'})
  throw new PublicError('Veo không trả clip. Cần đối soát phí.',409)
 }
 const file=data.response?.videos?.[0]
 check(file?.mimeType==='video/mp4'&&typeof file.bytesBase64Encoded==='string'&&file.bytesBase64Encoded.length<180*1024*1024,
  'Veo đã xong nhưng chưa tải được MP4. Kiểm tra lại bằng mã đã lưu.',409)
 const result=await storeImport(p.id,'Veo '+q.id.slice(0,8)+'.mp4','mp4',async dest=>{
  await fs.promises.mkdir(local(dest.slice(0,dest.lastIndexOf('/'))),{recursive:true})
  await fs.promises.writeFile(local(dest),Buffer.from(file.bytesBase64Encoded,'base64'),{flag:'wx'})
  const meta=await inspectVideo(dest)
  const vertical=(input.ratio||p.story.ratio)==='9:16'
  check(meta.frames===input.seconds*24&&meta.fps===24&&meta.width===(vertical?720:1280)&&meta.height===(vertical?1280:720),'Sai số frame, FPS hoặc kích thước clip Veo.')
 })
 const applied=await tx(async()=>{
  const now=await read(p.id),d=structuredClone(now.story),item=find(d,q.id)
  check((await usageEntry(row.id)).state==='PENDING','Đã tiếp nhận kết quả.',409)
  const same=now.status==='ACTIVE'&&d.approved&&item&&pictureHash(item.scene,item.shot,d)===input.source
  if(same){
   item.shot.video=result.id
   item.shot.approved=false
   now.story=await validate(now,d)
   await commit(now.id,now)
  }
  await settle(row.id,{state:'UNKNOWN',code:'BILLING_UNCERTAIN',receipt:{contentStatus:same?'COMMITTED':'SAVED',media:result.id}})
  return same
 })
 session.generated=true
 return {message:applied?'Đã kiểm tra và lưu clip Veo. Hãy xem rồi duyệt.':'Đầu vào đã đổi. Đã giữ clip trong tư liệu dự án.'}
}
