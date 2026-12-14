import fs from 'node:fs'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {local} from './storage.mjs'
import {check} from './errors.mjs'
const base='https://openrouter.ai/api/v1'
const clean=(v,limit=4000)=>String(v||'').trim().slice(0,limit)
export async function remote(route,b,key){
 const {secs,ratio,count,audio}=b
 function spec(){check([4,6,8].includes(secs)&&['9:16','16:9'].includes(ratio)&&Number.isInteger(count)&&count>=1&&count<=30,'Kiểm tra lại định dạng.')}
 async function api(path,payload,raw=false){
  check(key?.startsWith('sk-or-'),'Nhập khóa OpenRouter ở đầu trang.')
  const r=await fetch(base+path,{method:payload?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(180000)})
  if(!r.ok){let msg=({401:'Khóa chưa hợp lệ.',402:'Kiểm tra số dư và hạn mức.',429:'Đang bị giới hạn. Chờ rồi kiểm tra lại.'})[r.status]||'Kiểm tra model, yêu cầu và Activity trên OpenRouter.';throw Error('OpenRouter HTTP '+r.status+'. '+msg)}
  return raw?r:r.json()
 }
 if(route==='ideas'||route==='write'){
  spec()
  const ask=route==='ideas'?'Return JSON {"ideas":["...","...","..."]}. Provide exactly three sharply different, original one-sentence video ideas in Vietnamese with a visible payoff. If blank, choose your own subjects.':
   'Return a JSON object {"title":"short Vietnamese title","guide":"reusable, precise visual continuity rules in English","shots":[{"beat":"Vietnamese shot description","line":"short Vietnamese voiceover or dialogue for postproduction, or empty","prompt":"English video prompt"}]}. Write exactly '+count+' shots, each '+secs+' seconds. Respect the supplied script, pacing and style. Each shot is a single continuous take with one visible action, camera, lighting, opening and closing frame. Repeat defining visual details in each prompt. End with a payoff. No captions. Avoid invented claims about real people or products.'
  const data=await api('/chat/completions',{model:'openai/gpt-4o-mini',response_format:{type:'json_object'},messages:[{role:'system',content:ask},{role:'user',content:JSON.stringify({brief:clean(b.idea,10000),style:clean(b.style,600),ratio,seconds:secs*count,audio:audio?'ambient only':'silent'})}]})
  let j
  try{j=JSON.parse(data.choices[0].message.content)}catch{throw Error('Phản hồi chưa đúng JSON. Bản hiện tại được giữ lại.')}
  if(route==='ideas'){check(Array.isArray(j.ideas)&&j.ideas.length,'Chưa có ý tưởng.');return {ideas:j.ideas.map(x=>clean(x,800)).slice(0,3)}}
  check(j.shots?.length===count&&j.shots.every(s=>clean(s.prompt)),'AI trả sai số cảnh. Giữ nguyên bản cũ. Thử chia thành tập ngắn hơn.')
  return {title:clean(j.title,100),guide:clean(j.guide),shots:j.shots.map(s=>({beat:clean(s.beat),line:clean(s.line),prompt:clean(s.prompt)}))}
 }
 if(route==='start'){
  spec();check(clean(b.prompt),'Thiếu mô tả cảnh.')
  const j=await api('/videos',{model:'google/veo-3.1-lite',duration:secs,aspect_ratio:ratio,resolution:'720p',generate_audio:!!audio,prompt:[clean(b.guide,1500),clean(b.prompt,3500),audio?'Ambient sound, no speech.':'Silent.','No captions, no overlays.'].join('\n')})
  check(j.id,'Thiếu mã tác vụ. Kiểm tra Activity trước khi gửi lại.')
  return {job:j.id}
 }
 if(route==='poll'){
  check(typeof b.job==='string'&&/^[a-zA-Z0-9_.:-]{1,250}$/.test(b.job),'Mã tác vụ không hợp lệ.')
  const path='/videos/'+encodeURIComponent(b.job)
  const j=await api(path)
  if(['failed','cancelled','canceled','expired'].includes(j.status))return {failed:true}
  if(j.status!=='completed')return {waiting:true}
  const res=await api(path+'/content',null,true)
  const file=local(b.dest)
  await pipeline(Readable.fromWeb(res.body),fs.createWriteStream(file+'.part'))
  const fd=fs.openSync(file+'.part','r'),header=Buffer.alloc(24)
  fs.readSync(fd,header);fs.closeSync(fd)
  check(header.includes('ftyp'),'Tệp tải về không đúng định dạng MP4. Hãy kiểm tra lại tác vụ.')
  fs.renameSync(file+'.part',file)
  return {file:b.dest,cost:j.usage?.cost}
 }
 throw Error('Unsupported action')
}

export const openRouterChat=base+'/chat/completions'
