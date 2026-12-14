import {openRouterChat} from '../openrouter.mjs'
import {models} from './config.mjs'
import {PublicError} from '../errors.mjs'
export class TextError extends PublicError{
 constructor(code,unknown=false,usage={}){
  super(code,422);this.unknown=unknown;this.usage=usage
 }
}
export function payload(config,prompt){
 const body={model:config.model,messages:prompt.messages,response_format:{type:'json_schema',json_schema:{strict:true,name:prompt.output,schema:prompt.schema}}}
 body[config.provider==='openai'?'max_completion_tokens':'max_tokens']=config.maxTokens
 if(config.model===models[config.provider]&&config.temperature>=0)body.temperature=config.temperature
 if(config.provider==='openrouter')body.provider={require_parameters:true}
 return body
}
class Chat {
 async generate({config,prompt}){
  const key=process.env[this.variable]
  if(process.env.KH_TEXT_LIVE!=='1'||!key)throw new TextError('Tích hợp thật chưa bật.')
  let r
  try{
   r=await fetch(this.url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload(config,prompt)),signal:AbortSignal.timeout(config.timeout*1000)})
  }catch{throw new TextError('TIMEOUT / lỗi mạng. Đối soát trước khi gửi lại.',true)}
  if(!r.ok)throw new TextError('HTTP '+r.status,r.status>=500||r.status===408)
  const data=await r.json(),choice=data.choices?.[0]
  if(choice?.finish_reason!=='stop'||typeof choice.message?.content!=='string')throw new TextError('Phản hồi không đầy đủ.',false,data.usage)
  return {content:choice.message.content,usage:data.usage||{}}
 }
}
export class OpenAITextProvider extends Chat{
 url='https://api.openai.com/v1/chat/completions'
 variable='OPENAI_API_KEY'
}
export class OpenRouterTextProvider extends Chat{
 url=openRouterChat
 variable='OPENROUTER_API_KEY'
}
