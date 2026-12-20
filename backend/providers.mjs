import {randomUUID} from 'node:crypto'
import {copy} from './storage.mjs'
import {check} from './errors.mjs'
export const provider='mock'
export const model='demo-4s'
export function authorize(name,key){
 check(name===provider,'Tác vụ thuộc nhà cung cấp khác. Không gửi lại.')
}
export async function invoke(op,request,key){
 authorize(provider,key)
 if(op==='start')return {job:'mock-'+randomUUID()}
 if(op==='poll'){
  if(!request.polls)return {waiting:true}
  copy('demo/'+(request.position%3+1)+'.mp4',request.dest)
  return {file:request.dest,cost:0}
 }
 check(false,'Chế độ mô phỏng chỉ hỗ trợ dựng thử bằng clip mẫu. Hãy chọn Tự soạn từng cảnh.')
}

import {MockTextProvider} from './text/mock.mjs'
import {OpenAITextProvider} from './text/adapters.mjs'
export const textProviders={mock:new MockTextProvider(),openai:new OpenAITextProvider()}

