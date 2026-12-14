import {randomUUID} from 'node:crypto'
import {real} from './config.mjs'
import {remote} from './openrouter.mjs'
import {copy} from './storage.mjs'
import {check} from './errors.mjs'
export const provider=real?'openrouter':'mock'
export const model=real?'google/veo-3.1-lite':'demo-4s'
export function authorize(name,key){
 check(name===provider,'Tác vụ thuộc nhà cung cấp khác. Không gửi lại.')
 if(real)check(key?.startsWith('sk-or-'),'Thiếu khóa trong phiên.')
}
export async function invoke(op,request,key){
 authorize(provider,key)
 if(real)return remote(op,request,key)
 if(op==='start')return {job:'mock-'+randomUUID()}
 if(op==='poll'){
  if(!request.polls)return {waiting:true}
  copy('demo/'+(request.position%3+1)+'.mp4',request.dest)
  return {file:request.dest,cost:0}
 }
 check(false,'Chế độ mô phỏng chỉ hỗ trợ dựng thử bằng clip mẫu. Hãy chọn Tự soạn từng cảnh.')
}

import {MockTextProvider} from './text/mock.mjs'
import {OpenAITextProvider,OpenRouterTextProvider} from './text/adapters.mjs'
export const textProviders={mock:new MockTextProvider(),openrouter:new OpenRouterTextProvider(),openai:new OpenAITextProvider()}

