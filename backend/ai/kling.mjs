import {check,PublicError} from '../errors.mjs'
import {classify,reasons} from '../../shared/ai-contract.mjs'
import {upload} from '../video-media.mjs'

const origin='https://api-singapore.klingai.com'
const validJob=id=>typeof id==='string'&&/^[a-z0-9_-]{1,128}$/i.test(id)&&!/^sk-/i.test(id)
const states={1100:'MODEL_UNAVAILABLE',1101:'INSUFFICIENT_CREDITS',1102:'QUOTA_EXCEEDED',1103:'MODEL_UNAVAILABLE'}

async function kling(path,key,signal,body){
 const response=await fetch(origin+path,{
  method:body?'POST':'GET',signal,redirect:'error',
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined
 })
 const result=await response.json().catch(()=>null)
 if(response.ok&&result?.code===0)return result.data
 const code=result?.code
 const state=Number.isInteger(code)&&Object.hasOwn(states,code)?states[code]:classify(response.status,code)
 const badInput=response.status===400
 const error=badInput?'Kling từ chối dữ liệu. Kiểm tra ảnh và mô tả chuyển động.':reasons[state]
 // Never infer a refund from a transport failure, a malformed reply or an issued job.
 const notAccepted=[400,401,403,429].includes(response.status)&&Number.isInteger(code)&&code>=1000&&code<2000&&!result?.data?.id
 throw Object.assign(new PublicError(error,notAccepted?response.status:502),{state,notAccepted})
}

export async function checkKling(key,signal){
 const end=Date.now()
 const data=await kling('/account/costs?start_time='+(end-86400000)+'&end_time='+end,key,signal)
 check(data?.code===0&&Array.isArray(data.resource_pack_subscribe_infos),'Không xác minh được tài khoản Kling AI.',502)
}

export async function createKling({key,prompt,first,seconds,token,signal}){
 const data=await kling('/image-to-video/kling-3.0',key,signal,{
  contents:[{type:'prompt',text:prompt},{type:'first_frame',url:first.bytes.toString('base64')}],
  settings:{resolution:'720p',duration:seconds,audio:'off',multi_shot:false},
  options:{external_task_id:token}
 })
 check(validJob(data?.id)&&!data.id.includes(key)&&(!data.external_id||data.external_id===token),'Không xác định được mã tác vụ Kling.')
 return data.id
}

export async function fetchKling(key,job,token){
 check(validJob(job),'Mã tác vụ Kling không hợp lệ.',409)
 const tasks=await kling('/tasks?task_ids='+job,key,AbortSignal.timeout(30000))
 const data=Array.isArray(tasks)&&tasks.find(t=>t?.id===job)
 check(data&&(!data.external_id||data.external_id===token)&&['submitted','processing','succeeded','failed'].includes(data.status),
  'Chưa xác minh được tác vụ Kling. Kiểm tra đúng tài khoản và thử tra cứu lại.',409)
 if(data.status!=='succeeded')return {status:data.status}
 const url=Array.isArray(data.outputs)&&data.outputs.find(x=>x?.type==='video')?.url
 const link=typeof url==='string'&&url.length<=8192&&!url.includes(key)&&URL.parse(url)
 check(link&&link.protocol==='https:'&&!link.port&&!link.username&&!link.password&&
  /^[a-z0-9-]*kling[a-z0-9-]*\.klingai\.com$/.test(link.hostname),
  'Chưa có liên kết MP4 từ máy chủ Kling được phép. Hãy tra cứu lại bằng mã đã lưu.',409)
 return {status:data.status,link}
}

export async function downloadKling(link,dest){
 // CDN links may be signed. Never forward the API credential, follow redirects or expose URLs.
 try{
  const file=await fetch(link,{redirect:'error',signal:AbortSignal.timeout(90000)})
  const max=128*1024*1024
  if(file.status!==200||!file.body||Number(file.headers.get('content-length'))>max||
    !['video/mp4','application/octet-stream'].includes(file.headers.get('content-type')?.split(';')[0])){
   await file.body?.cancel()
   throw Error()
  }
  await upload(file.body,dest,max)
 }catch{
  throw new PublicError('Chưa tải được MP4 từ Kling. Hãy kiểm tra lại tác vụ đã lưu.')
 }
}
