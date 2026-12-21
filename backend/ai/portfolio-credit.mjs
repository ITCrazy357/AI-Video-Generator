import {randomUUID} from 'node:crypto'
import {check,PublicError} from '../errors.mjs'

// Integer billionths of a dollar. Published limits apply across all projects.
export const sessionLimit=500_000_000,trialLimit=2_000_000_000
export const hostedModels={text:'gpt-6.1-terra',image:'gpt-image-2.6-flare'}

export function allowance(group,refs=0){
 check(Number.isInteger(refs)&&refs>=0&&refs<=4&&
  (group==='text'&&refs===0||group==='image'),'Yêu cầu ngoài hạn mức dùng thử.',403)
 return group==='text'?100_000_000:200_000_000+refs*50_000_000
}
export function trialQuantities(group,input,images){
 if(group==='text'){
  check(input.inputToken<=32000,'Rút gọn ý tưởng trước khi gửi.')
  return {...input,inputToken:32000}
 }
 check(input.inputToken<=10000,'Rút gọn mô tả ảnh trước khi gửi.')
 check(images.every(m=>m.width*m.height<=2073600),'Mỗi ảnh tham chiếu tối đa 2.073.600 điểm ảnh.')
 return {inputToken:10000,outputToken:5000,imageInputToken:images.length*6250}
}

const reasons={
 NOT_CONFIGURED:'Máy chủ chưa nhận khóa OpenAI và cấu hình sổ hạn mức.',
 KEY_MISSING:'Máy chủ chưa nhận khóa OpenAI của chủ ứng dụng.',
 KEY_FORMAT:'Khóa OpenAI trên máy chủ chưa đúng định dạng.',
 LEDGER_MISSING:'Máy chủ chưa có địa chỉ sổ hạn mức.',
 LEDGER_FORMAT:'Địa chỉ sổ hạn mức trên máy chủ chưa đúng định dạng.',
 LEDGER_UNAVAILABLE:'Chưa đọc được sổ hạn mức. Hãy thử lại sau.'
}
export function trialNotice(status){
 return Object.hasOwn(reasons,status)?reasons[status]:reasons.NOT_CONFIGURED
}

const pending=new Map()
function receive(reply){
 if(reply?.type==='trial-credit')pending.get(reply.id)?.(reply)
}
// Only the server child can reach this channel. No credentials in a guest environment.
export function credit(request={}){
 if(!process.connected||!process.send)throw new PublicError('Không đọc được hạn mức dùng thử.',503)
 if(!pending.size)process.on('message',receive)
 const id=randomUUID()
 return new Promise((resolve,reject)=>{
  const done=reply=>{
   if(!pending.delete(id))return
   clearTimeout(timeout)
   if(!pending.size)process.off('message',receive)
   if(reply?.ok)return resolve(reply)
   reject(new PublicError(reply?.denied?'Hạn mức OpenAI không đủ. Bạn vẫn có thể làm thủ công.':trialNotice('LEDGER_UNAVAILABLE'),reply?.denied?409:503))
  }
  const timeout=setTimeout(done,12000)
  pending.set(id,done)
  try{process.send({...request,id,type:'trial-credit'},error=>{if(error)done()})}catch{done()}
 })
}
