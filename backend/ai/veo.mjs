import {execFile} from 'node:child_process'
import {check,PublicError} from '../errors.mjs'
import {classify,reasons} from '../../shared/ai-contract.mjs'

const region='us-central1'
const model='veo-3.1-generate-001'
const path=project=>'projects/'+project+'/locations/'+region+'/publishers/google/models/'+model
const endpoint=project=>'https://'+region+'-aiplatform.googleapis.com/v1/'+path(project)
function accessToken(){
 return new Promise((resolve,reject)=>{
  const args=['auth','application-default','print-access-token','--quiet']
  const windows=process.platform==='win32'
  execFile(windows?'cmd.exe':'gcloud',windows?['/d','/c','gcloud.cmd',...args]:args,
   {timeout:15000,maxBuffer:16384,windowsHide:true},(error,out)=>{
    if(error||!out.trim()||/\s/.test(out.trim()))return reject(new PublicError('Chưa xác thực Google Cloud bằng gcloud ADC trên máy.',403))
    resolve(out.trim())
   })
 })
}
export async function responseJSON(r){
 if(!r.ok){
  const code=(await r.json().catch(()=>null))?.error?.code
  const state=classify(r.status,code)
  throw Object.assign(new PublicError(reasons[state],r.status),{state,notAccepted:[400,401,402,403,404,413,422,429].includes(r.status)})
 }
 return r.json()
}
async function google(project,url,body,signal,key){
 return responseJSON(await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+key,'X-Goog-User-Project':project,'Content-Type':'application/json'},
  redirect:'error',signal,body:JSON.stringify(body)}))
}
export async function checkGoogle(){
 const project=process.env.KH_GOOGLE_PROJECT
 check(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project??''),'Đặt KH_GOOGLE_PROJECT trên máy chủ trước khi kiểm tra.')
 const permissions=['aiplatform.endpoints.predict','serviceusage.services.use']
 const result=await google(project,'https://cloudresourcemanager.googleapis.com/v1/projects/'+project+':testIamPermissions',
  {permissions},AbortSignal.timeout(15000),await accessToken())
 check(permissions.every(p=>result.permissions?.includes(p)),'Thiếu quyền dự đoán hoặc sử dụng dịch vụ Google Cloud.',403)
 return project
}
export const veoConfirmed=project=>!!project&&project===process.env.KH_GOOGLE_PROJECT&&process.env.KH_VEO_CONFIRMED_PROJECT===project&&process.env.KH_VEO_USD_PER_SECOND==='0.20'
export async function prepareVeo(project){
 check(veoConfirmed(project),
  'Cần xác minh quyền Veo 3.1, hạn ngạch và đơn giá video không tiếng theo giây cho đúng dự án Google Cloud.',403)
 return accessToken()
}
export async function createVeo({project,prompt,seconds,ratio,first,key,signal}){
 const instance={prompt,image:{mimeType:first.type,bytesBase64Encoded:first.bytes.toString('base64')}}
 const result=await google(project,endpoint(project)+':predictLongRunning',{instances:[instance],parameters:{
  aspectRatio:ratio,durationSeconds:seconds,sampleCount:1,resolution:'720p',generateAudio:false,
  negativePrompt:'text, captions, subtitles, logos, dialogue, speech'
 }},signal,key)
 const prefix=path(project)+'/operations/'
 check(result.name?.startsWith(prefix)&&/^[a-z0-9-]{1,64}$/i.test(result.name.slice(prefix.length)),'Không xác định được mã Veo.')
 return result.name
}
export async function fetchVeo(project,name){
 check(project===process.env.KH_GOOGLE_PROJECT&&name?.startsWith(path(project)+'/operations/'),'Mã Veo thuộc dự án Cloud khác.',409)
 return google(project,endpoint(project)+':fetchPredictOperation',{operationName:name},AbortSignal.timeout(90000),await accessToken())
}
