import {classify} from '../../shared/ai-contract.mjs'
import {openRouterChat} from '../openrouter.mjs'
import {models} from './config.mjs'
import {TextError} from './errors.mjs'
export {TextError} from './errors.mjs'
const messages={
 400:'Yêu cầu hoặc tham số không hợp lệ',401:'Khóa API không hợp lệ',402:'Không đủ số dư hoặc hạn mức',
 403:'Không có quyền truy cập model hoặc tài nguyên',404:'Không tìm thấy model hoặc endpoint',
 408:'Hết thời gian chờ',413:'Yêu cầu quá dài',422:'Sai cấu trúc yêu cầu',429:'Đã chạm giới hạn tần suất',
 502:'Nhà cung cấp không khả dụng',503:'Dịch vụ tạm ngừng',504:'Nhà cung cấp hết thời gian chờ'
}
function failure(code,wait,paid,usage,kind){
 const seconds=wait&&(/^\d+$/.test(wait)?Number(wait):Math.ceil((Date.parse(wait)-Date.now())/1000))
 const hint=seconds>0&&Number.isFinite(seconds)?' • thử lại sau '+seconds+' giây':''
 const error=new TextError((messages[code]||'Nhà cung cấp không khả dụng')+hint,paid&&(code>=500||code===408||!code),usage)
 error.state=classify(code,kind)
 error.maintenance=code===503&&kind==='maintenance'
 error.notAccepted=paid&&[400,401,402,403,404,413,422,429].includes(code)
 return error
}
export async function request(url,key,signal,body,details=false){
 const paid=Boolean(body)
 try{
  const r=await fetch(url,{method:paid?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:paid?JSON.stringify(body):undefined,signal})
  if(!r.ok){
   const body=await r.json().catch(()=>null)
   throw failure(r.status,r.headers.get('retry-after'),paid,undefined,body?.error?.code||body?.error?.type)
  }
  const data=await r.json()
  if(data?.error)throw failure(Number(data.error.code),null,paid,data.usage,data.error.type||data.error.code)
  if(!data||typeof data!=='object')throw new TextError('Phản hồi trống.',paid)
  return details?{data,requestId:r.headers.get('x-request-id')}:data
 }catch(e){
  if(e instanceof TextError)throw e
  if(signal.aborted)throw new TextError(signal.reason?.name==='TimeoutError'?'Hết thời gian chờ.':'Đã hủy yêu cầu.',paid)
  if(e instanceof SyntaxError)throw new TextError('JSON phản hồi không hợp lệ.',paid)
  throw new TextError('Lỗi mạng khi kết nối nhà cung cấp.',paid)
 }
}
export function payload(config,prompt,params){
 const body={model:config.model,messages:prompt.messages,response_format:{type:'json_schema',json_schema:{strict:true,name:prompt.output,schema:prompt.schema}}}
 body[config.provider==='openai'||params?.includes('max_completion_tokens')?'max_completion_tokens':'max_tokens']=config.maxTokens
 if((params?params.includes('temperature'):config.model===models[config.provider])&&config.temperature>=0)body.temperature=config.temperature
 if(config.provider==='openrouter')body.provider={require_parameters:true}
 if(config.provider==='openai')body.store=false
 if(config.provider==='openrouter'&&config.priceLimit)Object.assign(body.provider,{allow_fallbacks:false,max_price:config.priceLimit})
 return body
}
class Chat {
 async generate({config,prompt,session,signal}){
  if(!session?.key||session.provider!==config.provider||session.model!==config.model)throw new TextError('Chưa kết nối model đã chọn.')
  const {data,requestId}=await request(this.url,session.key,signal,payload(config,prompt,session.params),true)
  const usage=data.usage||{},choice=data.choices?.[0],content=choice?.message?.content
  const receipt={usage,requestId,generationId:data.id,providerModel:data.model}
  if(choice?.error){
   const error=failure(Number(choice.error.code),null,true,usage)
   throw Object.assign(error,{receipt,notAccepted:false})
  }
  const reject=reason=>{throw Object.assign(new TextError(reason,false,usage),{receipt})}
  if(choice?.message?.refusal||choice?.finish_reason==='content_filter')reject('Model từ chối yêu cầu.')
  if(choice?.finish_reason==='length')reject('Đầu ra bị cắt do giới hạn token.')
  if(typeof content!=='string'||!content.trim())reject('Phản hồi trống.')
  if(choice.finish_reason!=='stop')reject('Phản hồi chưa hoàn chỉnh.')
  if(content.includes(session.key))reject('Phản hồi chứa dữ liệu nhạy cảm.')
  return {content,...receipt}
 }
}
export class OpenAITextProvider extends Chat{url='https://api.openai.com/v1/chat/completions'}
export class OpenRouterTextProvider extends Chat{url=openRouterChat}


