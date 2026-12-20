import {check} from '../errors.mjs'
import {request,TextError} from './adapters.mjs'
import {openRouterChat} from '../openrouter.mjs'
import {models} from './config.mjs'
import {modelFor} from '../ai/registry.mjs'

const base=openRouterChat.replace('/chat/completions','')
const sessions=new Map(),running=new Map()
const money=x=>x!=null&&x!==''&&Number.isFinite(+x)?+x:null
const profile=(id,client)=>id+'|'+client
export const sessionFor=(id,client)=>sessions.get(profile(id,client))
export function status(id,client,cfg){
 const s=sessionFor(id,client)
 if(!s)return {active:false,ready:false,provider:cfg.provider==='mock'?'openrouter':cfg.provider,model:cfg.provider==='mock'?models.openrouter:cfg.model}
 return {...s.info,active:Boolean(s.active&&cfg.provider===s.provider&&cfg.model===s.model)}
}
export function drop(id,client){
 const k=profile(id,client)
 const s=sessions.get(k)
 if(s){s.key='';s.controller.abort();sessions.delete(k)}
 running.get(k)?.controller.abort()
}
export function startRequest(id,client,token,timeout){
 const controller=new AbortController(),k=profile(id,client)
 running.set(k,{controller,token})
 return {signal:AbortSignal.any([controller.signal,AbortSignal.timeout(timeout*1000)]),close:()=>running.delete(k)}
}
export function cancel(id,client,token){
 const job=running.get(profile(id,client))
 check(job&&job.token===token,'Yêu cầu đã kết thúc hoặc thuộc phiên khác.')
 job.controller.abort()
 return {cancelled:true}
}
export async function testConnection(p,b,client,key){
 check(client&&typeof key==='string'&&/^[!-~]{8,512}$/.test(key),'Nhập khóa API hợp lệ trong ô mật khẩu.')
 const {provider,model}=b
 check(provider!=='openai'||!key.startsWith('sk-or-'),'Khóa OpenRouter không dùng cho OpenAI trực tiếp.')
 check(provider!=='openrouter'||!key.startsWith('sk-')||key.startsWith('sk-or-'),'Vui lòng dùng đúng khóa OpenRouter.')
 check(['openrouter','openai'].includes(provider)&&typeof model==='string'&&/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)?$/.test(model)&&!model.includes('sk-')&&!model.includes(key),'Tên model không hợp lệ.')
 check(provider!=='openrouter'||model.includes('/')&&!model.startsWith('openrouter/auto'),'Cần mã model cụ thể, ví dụ openai/gpt-4.1-mini.')
 drop(p.id,client)
 const start=Date.now(),controller=new AbortController()
 const info={provider,model,ready:false,authenticated:false,available:null,credits:null,limit:null,price:null,structured:null,error:null}
 const session={provider,model,key,controller,info}
 sessions.set(profile(p.id,client),session)
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout((p.studio?.config.timeout||60)*1000)])
 const get=path=>request(base+path,key,signal)
 try{
  if(provider==='openrouter'){
   const auth=await get('/key')
   if(!auth.data||typeof auth.data!=='object'||Array.isArray(auth.data))throw new TextError('Không xác nhận được khóa.')
   info.authenticated=true
   info.limit=money(auth.data.limit_remaining)
   const allowed=await get('/models/user')
   const m=allowed.data?.find(item=>item.id===model)
   info.available=Boolean(m)
   if(!m){
    const catalog=await get('/models')
    throw new TextError(catalog.data?.some(item=>item.id===model)?'Không có quyền truy cập model.':'Model không tồn tại.')
   }
   session.params=Array.isArray(m.supported_parameters)?m.supported_parameters:[]
   info.structured=['response_format','structured_outputs'].every(x=>session.params.includes(x))
   if(!info.structured)throw new TextError('Model chưa xác nhận hỗ trợ JSON Schema và response_format.')
   const input=money(m.pricing?.prompt),output=money(m.pricing?.completion)
   if(input!==null&&input>=0&&output!==null&&output>=0)info.price={input,output}
   try{
    const {data}=await get('/credits')
    const total=money(data?.total_credits),used=money(data?.total_usage)
    if(total!==null&&used!==null)info.credits=total-used
   }catch(e){if(signal.aborted)throw e} // Credits may require additional permissions.
   if(info.limit!==null&&info.limit<=0||info.credits!==null&&info.credits<=0)throw new TextError('Không đủ số dư hoặc hạn mức.')
  }else{
   const entry=modelFor('openai:'+model)
   check(entry?.structured,'OpenAI trực tiếp chỉ hỗ trợ model đã xác minh.')
   const data=await request('https://api.openai.com/v1/models/'+encodeURIComponent(model),key,signal)
   info.authenticated=info.available=data.id===model
   if(!info.available)throw new TextError('Không tìm thấy model.')
   info.structured=true
  }
  info.ready=true
 }catch(e){
  session.key=''
  info.state=e.state||(info.limit!==null&&info.limit<=0?'QUOTA_EXCEEDED':info.credits!==null&&info.credits<=0?'INSUFFICIENT_CREDITS':info.available===false||info.structured===false?'MODEL_UNAVAILABLE':'CONNECTION_ERROR')
  info.maintenance=e.maintenance===true
  info.error=e instanceof TextError?e.message:'Không xác minh được kết nối hoặc model.'
 }
 info.elapsed=Date.now()-start
 return info
}
