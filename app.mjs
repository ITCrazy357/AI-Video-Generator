import http from 'node:http'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {execFile,spawnSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {promisify} from 'node:util'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
fs.mkdirSync('output',{recursive:true})
const address='127.0.0.1:4286', origin='http://'+address, base='https://openrouter.ai/api/v1'
const ff=fs.existsSync('ffmpeg.exe')?fileURLToPath(new URL('ffmpeg.exe',import.meta.url)):'ffmpeg'
const hasFF=spawnSync(ff,['-version'],{windowsHide:true}).status===0
const clip=/^(demo\/[123]|output\/[a-f0-9-]{36})\.mp4$/
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const clean=(v,limit=4000)=>String(v||'').trim().slice(0,limit)
async function action(route,b,key){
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
  const file='output/'+randomUUID()+'.mp4'
  await pipeline(Readable.fromWeb(res.body),fs.createWriteStream(file+'.part'))
  const fd=fs.openSync(file+'.part','r'),header=Buffer.alloc(24)
  fs.readSync(fd,header);fs.closeSync(fd)
  check(header.includes('ftyp'),'Tệp tải về không đúng định dạng MP4. Hãy kiểm tra lại tác vụ.')
  fs.renameSync(file+'.part',file)
  return {file,cost:j.usage?.cost}
 }
 if(route==='join'){
  check(hasFF,'Chưa tìm thấy FFmpeg. Xem hướng dẫn cài và khởi động lại ứng dụng.')
  check(Array.isArray(b.files)&&b.files.length&&b.files.length<=30&&b.files.every(f=>typeof f==='string'&&clip.test(f)&&fs.existsSync(f)),'Còn cảnh chưa có video.')
  const tag=randomUUID(),list=tag+'.txt',file='output/'+tag+'.mp4'
  fs.writeFileSync(list,b.files.map(f=>"file '"+f+"'").join('\n')+'\n')
  try{await promisify(execFile)(ff,['-v','error','-f','concat','-safe','1','-i',list,...(audio?[]:['-an']),'-c','copy','-movflags','+faststart',file],{windowsHide:true,timeout:120000})}
  catch{throw Error('FFmpeg ghép thất bại. Kiểm tra định dạng các clip và quyền ghi thư mục output.')}
  finally{fs.unlinkSync(list)}
  return {file}
 }
 throw Error('Yêu cầu không hợp lệ.')
}
http.createServer(async(req,res)=>{
 const send=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(obj))}
 try{
  check(req.headers.host===address,'Sai địa chỉ.')
  res.setHeader('X-Frame-Options','DENY');res.setHeader('Cache-Control','no-store')
  const path=req.url.slice(1)
  if(req.method==='GET'){
   if(path==='health')return send({hasFF})
   const file=path||'index.html'
   if(!['index.html','ui.js'].includes(file)&&!clip.test(file))return send({},404)
   if(!fs.existsSync(file))return send({},404)
   const size=fs.statSync(file).size
   let start=0,end=size-1,status=200
   if(req.headers.range){
    const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
    if(!m||+m[1]>=size){res.writeHead(416);res.end();return}
    start=+m[1];if(m[2])end=Math.min(end,+m[2]);if(end<start)return send({},416)
    status=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
   }
   res.writeHead(status,{'Content-Type':file==='index.html'?'text/html;charset=utf-8':file==='ui.js'?'text/javascript;charset=utf-8':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1})
   fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);return
  }
  check(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json','Chỉ cho phép giao diện cục bộ.')
  let body='';req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;check(body.length<120000,'Dữ liệu quá dài.')}
  send(await action(path,JSON.parse(body),req.headers['x-key']))
 }catch(e){send({error:e.message},400)}
}).on('error',()=>console.error('Khong mo duoc cong 4286. Kiem tra cua so dang chay.')).listen(4286,'127.0.0.1',()=>{
 console.log('Khung Hinh  |  '+origin+'  |  Ctrl+C de dung')
 if(process.platform==='win32'&&process.env.KHUNG_HINH_NO_BROWSER!=='1')execFile('explorer.exe',[origin],()=>{})
})
