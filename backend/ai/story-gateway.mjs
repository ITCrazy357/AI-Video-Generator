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
import {budgets,saveBudget,settle,markContent,usageEntry} from './ledger.mjs'
import {credit,allowance,trialQuantities,trialLimit} from './portfolio-credit.mjs'
import {executeMetered} from './gateway.mjs'
import {scriptPrompt,writeStory,openAIImage} from './story-openai.mjs'
import {createKling,fetchKling,downloadKling} from './kling.mjs'

const offers=new WeakMap()
const kinds={text:['text','screenplay','script'],imageAI:['image','textToImage','storyboardImage'],kling:['video','generate','video']}
const find=(d,id)=>shotsOf(d).find(x=>x.shot.id===id)
const pictureHash=(s,q,d)=>digest([s.id,s.image,s.accepted,s.motion,q.id,q.video,q.frames,d.ratio])
async function imageFile(project,id){
 const m=await checkedMedia(project,id,'image')
 check(['image/png','image/jpeg'].includes(m.type),'Chọn PNG hoặc JPEG làm tham chiếu.')
 const bytes=await fs.promises.readFile(local(m.path))
 check(bytes.length<=8388608&&createHash('sha256').update(bytes).digest('hex')===m.sha,'Ảnh vượt 8 MiB hoặc đã thay đổi.')
 return {id,sha:m.sha,bytes,type:m.type,width:m.width,height:m.height}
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
 check(polling?b.kind==='poll':Object.hasOwn(kinds,b.kind),'Tác vụ không hỗ trợ.')
 const [group,capability,task]=polling?['video','poll','video']:kinds[b.kind]
 const session=liveSession(client,group,capability)
 const p=await current(b),d=structuredClone(p.story)
 check(d&&(polling||group==='text'||d.approved),'Lưu và duyệt nội dung trước.')
 const id=p.id,item=find(d,b.shot),s=item?.scene,q=item?.shot
 check(group==='text'||item,'Không tìm thấy clip.')
 if(polling)return finishKling(p,q,session,validate)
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
  check(!await one("SELECT id FROM ai_ledger WHERE project=? AND shot=? AND task='video' AND state IN ('RESERVED','SUBMITTING','PENDING')",id,q.id),
   'Clip này đã có tác vụ. Kiểm tra kết quả hoặc lịch sử phí trước khi tạo tiếp.',409)
  seconds=Math.max(3,Math.ceil(q.frames/24))
  check(seconds<=15,'Mỗi clip Kling dài tối đa 15 giây. Hãy chia nhỏ clip.')
  check(s.motion.length<=3072,'Mô tả chuyển động cho Kling dài tối đa 3.072 ký tự.')
  const first=await imageFile(id,s.image)
  const aspect=d.ratio==='9:16'?9/16:16/9
  check(Math.min(first.width,first.height)>=300&&Math.abs(first.width/first.height/aspect-1)<0.02,
   'Kling lấy tỷ lệ theo ảnh đầu. Chọn ảnh '+d.ratio+' có mỗi chiều ít nhất 300 px.')
  images.push(first)
  prompt=s.motion
  selection.pricing=session.pricing
  quantities={videoMs:seconds*1000}
  unit='1 clip '+seconds+' giây × '+moneyText(session.pricing.rates[0].amount)+' USD/giây (giá bạn xác nhận) · 720p · '+d.ratio+' · không tiếng · dùng '+(q.frames/24).toFixed(2)+' giây'
 }
 const shown=group==='text'?prompt.messages.map(x=>x.content).join('\n'):prompt
 let credential=session.hosted?null:await resolveCredential(session.key)
 if(session.hosted){
  quantities=trialQuantities(group,quantities,images)
  if(group==='image')unit='1 ảnh PNG · '+d.ratio+' · '+images.length+' ảnh tham chiếu'
 }
 check(!credential||!shown.includes(credential),'Nội dung chứa khóa.')
 const source=images.map(m=>[m.id,m.sha])
 // A new rate must not make an uncertain or pending video eligible for resubmission.
 const identity=group==='video'?{model:selection.model,resolution:'720p',audio:'off'}:selection
 const inputHash=digest([identity,null,task,group==='text'?null:q.id,prompt,source,d.ratio,seconds,quantities])
 const operation=tokenFor(id,task,inputHash,group==='text'?d.scenes.map(s=>s.id):group==='image'?s.image:q.video)
 const amount=quote(selection.pricing,quantities)
 check(amount.state==='ESTIMATED'&&amount.amount>0,'Chưa có đơn giá.',403)
 let remaining
 if(session.hosted){
  check(amount.amount===allowance(group,images.length),'Giá đã đổi. Tạm dừng OpenAI.',403)
  const balance=await credit()
  remaining=balance.trial
  check(remaining>=amount.amount,'Hạn mức chung không đủ cho yêu cầu này. Bạn vẫn có thể làm thủ công.',409)
  if(!(await budgets(id)).some(x=>x.scope==='PROJECT'))
   // Each paid request can remain unsettled. Allow the full shared budget even in a single project.
   await saveBudget(id,{scope:'PROJECT',revision:0,usd:moneyText(trialLimit),parallel:Math.floor(trialLimit/allowance('text'))})
 }
 const policies=(await budgets(id)).filter(x=>x.scope==='PROJECT'||x.scope==='PROVIDER'&&x.target===selection.provider||x.scope==='SHOT'&&group!=='text'&&x.target===q?.id)
 const policy=policies.find(x=>x.scope==='PROJECT')
 check(policy&&policies.every(x=>x.remaining>=amount.amount),'Thiếu ngân sách. Kiểm tra giới hạn chi phí và các khoản đang giữ.',409)
 check(policies.every(x=>x.pending<x.parallel),'Đã đạt giới hạn yêu cầu đang chờ. Kiểm tra tác vụ và đối soát trong Cài đặt.',409)
 const binding=digest([id,p.rev,inputHash,operation,selection.pricing,amount,policies.map(x=>[x.scope,x.revision,x.remaining])])
 const active=await one("SELECT id FROM ai_ledger WHERE project=? AND operation=? AND state<>'RELEASED'",id,operation)
 check(!active,'Đã gửi yêu cầu này. Kiểm tra trạng thái và lịch sử, không gửi lại.',409)
 if(b.action==='quote'){
  const confirmation=uid()
  offers.set(session,{confirmation,binding,until:Date.now()+300000})
  if(session.hosted)return {confirmation,images:images.map(m=>m.id),amount:amount.amount,summary:[selection.model,unit,
   'Dùng '+moneyText(amount.amount)+' USD từ hạn mức chung · còn '+moneyText(remaining)+' USD trước khi gửi.',
   'Chủ ứng dụng chi trả. Nội dung dưới đây sẽ gửi tới OpenAI. Hạn mức đã giữ không hoàn lại kể cả khi yêu cầu lỗi.',...images.map(x=>'Gửi ảnh '+x.id),shown].join('\n\n')}
  return {confirmation,images:images.map(m=>m.id),amount:amount.amount,summary:[selection.model,unit,'Dự toán giữ '+moneyText(amount.amount)+' USD · đang giữ '+moneyText(policy.held)+' USD · còn '+moneyText(policy.remaining)+' USD',
   'Đây là ngân sách nội bộ. Phí thực cần đối soát.',...images.map(x=>'Gửi ảnh '+x.id),shown].join('\n\n')}
 }
 const offer=offers.get(session)
 check(b.action==='submit'&&offer&&offer.confirmation===b.confirmation&&offer.binding===binding&&offer.until>Date.now(),'Xác nhận đã dùng, hết hạn hoặc dữ liệu thay đổi.',409)
 offers.delete(session)
 const token=uid()
 const result=await executeMetered({token,project:id,task,shot:group==='text'?null:q.id,selection,operation,inputHash,quantities,
  story:{revision:p.rev,ratio:d.ratio,seconds,source:group==='video'?pictureHash(s,q,d):null}},{
  authorize:async()=>{await current(p);check(session===liveSession(client,group,capability),'Phiên đã đổi.',403)},
  submit:async()=>{
   if(session.hosted){
    try{
     const granted=await credit({token,group,refs:images.length,amount:amount.amount})
     check(granted.key&&!shown.includes(granted.key),'Không gửi được nội dung này.',403)
     credential=granted.key
    }catch(error){throw Object.assign(error,{notAccepted:true,state:'TRIAL_BLOCKED'})}
   }
   const signal=AbortSignal.timeout(180000)
   if(group==='video'){
    const job=await createKling({first:images[0],seconds,key:credential,prompt,signal,token})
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
 if(group==='video')return {message:'Kling đang xử lý. Chọn Kiểm tra tác vụ Kling để lấy kết quả.'}
 try{await publish(p,d,validate,token)}
 catch(error){
  await markContent(token,'FAILED')
  throw new PublicError(error.status===409?'Dự án đã thay đổi. Kết quả chưa gắn vào cảnh. Kiểm tra tư liệu và phí trước khi tiếp tục.':'Nội dung chưa lưu được. Kiểm tra lịch sử phí trước khi tiếp tục.',409)
 }
 session.generated=true
 return {message:'Đã lưu kết quả mới. Chưa đối soát phí.'}
}

async function finishKling(p,q,session,validate){
 const row=await one("SELECT id FROM ai_ledger WHERE project=? AND shot=? AND task='video' AND provider='kling' AND state='PENDING' ORDER BY created DESC LIMIT 1",p.id,q.id)
 check(row,'Không có tác vụ đang chờ. Nếu mất phản hồi, xem lịch sử phí trước khi làm tiếp.',409)
 const entry=await usageEntry(row.id)
 const {story:input}=JSON.parse(entry.snapshot)
 check(input&&entry.provider_job&&entry.model==='kling:'+session.model,'Thiếu mã tác vụ hoặc khác model. Không tự gửi lại.',409)
 const data=await fetchKling(await resolveCredential(session.key),entry.provider_job,row.id)
 if(data.status==='failed'){
  await settle(row.id,{state:'UNKNOWN',code:'KLING_FAILED',receipt:{contentStatus:'FAILED'}})
  throw new PublicError('Kling không tạo được clip. Cần đối soát phí.',409)
 }
 if(data.status!=='succeeded')return {message:'Kling đang xử lý. Đã giữ mã tác vụ.'}
 const result=await storeImport(p.id,'Kling '+q.id.slice(0,8)+'.mp4','mp4',async dest=>{
  await downloadKling(data.link,dest)
  const file=await fs.promises.open(local(dest),'r')
  const header=Buffer.alloc(12)
  try{await file.read(header)}finally{await file.close()}
  check(header.toString('ascii',4,8)==='ftyp','Kết quả Kling không phải MP4.')
  const meta=await inspectVideo(dest)
  const aspect=input.ratio==='9:16'?9/16:16/9
  check(!meta.timingUncertain&&meta.fps>=20&&meta.fps<=60&&Math.abs(meta.frames-input.seconds*meta.fps)<=1&&
   Math.abs(meta.seconds-input.seconds)<=1/meta.fps+.01&&Math.abs(meta.width/meta.height/aspect-1)<.02&&
   Math.abs(Math.min(meta.width,meta.height)-720)<=16,'Sai thời lượng, FPS hoặc kích thước clip Kling.')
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
 return {message:applied?'Đã kiểm tra và lưu clip Kling. Hãy xem rồi duyệt.':'Đầu vào đã đổi. Đã giữ clip trong tư liệu dự án.'}
}
