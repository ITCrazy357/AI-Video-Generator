import {resolveCredential} from '../ai/windows-vault.mjs'
import {check} from '../errors.mjs'
import {request,TextError} from './adapters.mjs'
import {models} from './config.mjs'
import {modelFor} from '../ai/registry.mjs'
import {checkKling} from '../ai/kling.mjs'

const sessions=new Map(),running=new Map()
const profile=(id,client)=>id+'|'+client
export const sessionFor=(id,client)=>sessions.get(profile(id,client))
export function status(id,client,cfg){
 const s=sessionFor(id,client)
 if(!s)return {active:false,ready:false,provider:cfg.provider==='mock'?'openai':cfg.provider,model:cfg.provider==='mock'?models.openai:cfg.model}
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
export async function testConnection(p,b,client,credential){
 const key=await resolveCredential(credential)
 check(client&&typeof key==='string'&&/^[!-~]{8,512}$/.test(key),'Nhập khóa API hợp lệ trong ô mật khẩu.')
 const {provider,model}=b
 const video=p.id==='video'
 check(video?provider==='kling'&&model==='kling-3.0':
  provider==='openai'&&!key.startsWith('sk-or-')&&modelFor('openai:'+model)?.category===(p.id==='image'?'image':'text'),'Dịch vụ hoặc model không được hỗ trợ.')
 drop(p.id,client)
 const start=Date.now(),controller=new AbortController()
 const info={provider,model,ready:false,authenticated:false,available:null,credits:null,limit:null,price:null,structured:null,error:null}
 const session={provider,model,key:credential,controller,info}
 sessions.set(profile(p.id,client),session)
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout((p.studio?.config.timeout||60)*1000)])
 try{
  if(video){
   await checkKling(key,signal)
   info.authenticated=true
  }else{
   const entry=modelFor('openai:'+model)
   check(p.id==='image'||entry?.structured,'OpenAI trực tiếp chỉ hỗ trợ model đã xác minh.')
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
  info.error=video?undefined:e instanceof TextError?e.message:'Không xác minh được kết nối hoặc model.'
 }
 info.elapsed=Date.now()-start
 return info
}
