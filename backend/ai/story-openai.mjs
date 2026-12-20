import {submitTextAdapter} from './gateway.mjs'
import {classify,reasons} from '../../shared/ai-contract.mjs'
import {check,PublicError} from '../errors.mjs'
import {scene,line,retime} from '../../shared/story.mjs'
const object=properties=>({type:'object',additionalProperties:false,properties,required:Object.keys(properties)})
const string={type:'string'}
const array=items=>({type:'array',items})
const schema=object({scenes:array(object({visual:string,motion:string,lines:array(object({text:string,role:string,note:string}))}))})
export function scriptPrompt(d){
 check(d.idea.trim(),'Nhập ý tưởng để tạo kịch bản.')
 return {output:'story',schema,messages:[
  {role:'system',content:'Viết kịch bản tiếng Việt, chia cảnh đủ thời lượng, lời dẫn hoặc hội thoại sạch trong text, vai ở role, cảm xúc, nhấn và khoảng nghỉ ở note. Mỗi cảnh 4–8 giây. Mô tả nhất quán nhân vật, trang phục, bối cảnh, hành động và góc máy trong visual bằng tiếng Việt. Viết motion là prompt chuyển động tiếng Anh cho Kling AI từ ảnh đầu, tối đa 2500 ký tự, không chữ và thoại.'},
  {role:'user',content:JSON.stringify({idea:d.idea,style:d.style,seconds:d.duration,ratio:d.ratio})}]}
}
export async function writeStory(access,session,prompt,signal,d){
 const raw=await submitTextAdapter(access,{
  config:{provider:'openai',model:session.model,maxTokens:12000,temperature:-1},prompt,session,signal})
 const {scenes}=JSON.parse(raw.content)
 check(Array.isArray(scenes)&&scenes.length>0&&scenes.length<=200)
 d.scenes=scenes.map(s=>{
  check(Array.isArray(s.lines)&&s.lines.length&&s.lines.every(l=>[l.role,l.text,l.note].every(x=>typeof x==='string'))&&
   [s.visual,s.motion].every(x=>typeof x==='string'&&x.trim()))
  return {...scene(),visual:s.visual,motion:s.motion,lines:s.lines.map(l=>line(l.text,l.role,l.note))}
 })
 retime(d,Math.ceil(d.duration*24))
 d.approved=false
 d.step=1
 return {requestId:raw.requestId,usage:raw.usage}
}
export async function openAIImage({session,prompt,images,ratio,signal}){
 const params={model:session.model,prompt,size:ratio==='9:16'?'720x1280':'1280x720',quality:'medium',complexity:'low',output_format:'png',n:1}
 const headers={Authorization:'Bearer '+session.key}
 let body
 if(images.length){
  body=new FormData()
  for(const [k,v] of Object.entries(params))body.append(k,String(v))
  for(const [i,image] of images.entries())body.append('image[]',new Blob([image.bytes],{type:image.type}),'reference-'+i+(image.type==='image/png'?'.png':'.jpg'))
 }else{
  body=JSON.stringify(params)
  headers['Content-Type']='application/json'
 }
 const r=await fetch('https://api.openai.com/v1/images/'+(images.length?'edits':'generations'),{method:'POST',headers,body,signal,redirect:'error'})
 if(!r.ok){
  const code=(await r.json().catch(()=>null))?.error?.code
  const state=classify(r.status,code)
  throw Object.assign(new PublicError(reasons[state],r.status),{state,notAccepted:[400,401,402,403,404,413,422,429].includes(r.status)})
 }
 const data=await r.json()
 const value=data?.data?.[0]?.b64_json
 check(typeof value==='string'&&value.length<12*1024*1024,'Ảnh trả về không hợp lệ.')
 const bytes=Buffer.from(value,'base64')
 check(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Ảnh trả về không phải PNG.')
 return {bytes,requestId:r.headers.get('x-request-id'),usage:data.usage}
}
