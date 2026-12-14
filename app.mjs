import {qualityFile} from './backend/quality.mjs'
import {startQuality} from './backend/quality-queue.mjs'
import {receiveVideo} from './backend/video-production.mjs'
import {productionFile,uuid} from './backend/video-media.mjs'
import {stream,startScheduler} from './backend/video-queue.mjs'
import {inspect} from './backend/access.mjs'
import {serveImage} from './backend/images.mjs'
import http from 'node:http'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {port,address,origin,root,hasFF} from './backend/config.mjs'
import {local,clip} from './backend/storage.mjs'
import {PublicError,check} from './backend/errors.mjs'
import {dispatch} from './backend/controllers.mjs'
import {recover} from './backend/jobs.mjs'
import {provider} from './backend/providers.mjs'
export const server=http.createServer(async(req,res)=>{
 const send=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(obj))}
 try{
  check(req.headers.host===address,'Sai địa chỉ.')
  res.setHeader('X-Frame-Options','DENY');res.setHeader('Cache-Control','no-store')
  const path=req.url.slice(1)
  const client=req.headers.cookie?.match(/(?:^|; *)kh31=([a-f0-9-]{36})(?:;|$)/)?.[1]
  if(req.method==='GET'){
   if(path==='health')return send({hasFF,provider,schema:6,videoMode:inspect(client,'video').mode,textProvider:inspect(client,'text').mode,liveText:process.env.KH_TEXT_LIVE==='1'?'manual':'disabled',imageEnabled:false,videoAIEnabled:false})
   if(path.startsWith('production-events/')){
    const id=path.slice('production-events/'.length)
    check(uuid(id)&&(!req.headers.origin||req.headers.origin===origin))
    return stream(id,res)
   }
   if(path.startsWith('reference/'))return serveImage(path,res)
   const name=path.split('?')[0]||'index.html'
   if(['index.html','studio.html','library.html','api-settings.html','storyboard.html','video-production.html','quality.html'].includes(name)&&!client)res.setHeader('Set-Cookie','kh31='+crypto.randomUUID()+'; Path=/; HttpOnly; SameSite=Strict')
   const isMedia=clip.test(name)||productionFile.test(name)||qualityFile.test(name)
   if(!['index.html','ui.js','studio.html','studio.js','studio.css','library.html','library.css','library.js','creative.mjs','ai-contract.mjs','ai-ui.js','ai.css','api-settings.html','api-settings.js','storyboard.html','storyboard.js','storyboard.css','planning.mjs','camera.mjs','production.mjs','board-media.js','board-pdf.js','video-production.html','video-production.js','video-production.css','quality.html','quality.js','quality.css','quality-compare.js'].includes(name)&&!isMedia)return send({},404)
   const file=isMedia?local(name):resolve(root,name)
   if(!fs.existsSync(file))return send({},404)
   const size=fs.statSync(file).size
   let start=0,end=size-1,status=200
   if(req.headers.range){
    const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
    if(!m||+m[1]>=size){res.writeHead(416);res.end();return}
    start=+m[1];if(m[2])end=Math.min(end,+m[2]);if(end<start)return send({},416)
    status=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
   }
   res.writeHead(status,{'Content-Type':name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css;charset=utf-8':/\.m?js$/.test(name)?'text/javascript;charset=utf-8':name.endsWith('.jpg')?'image/jpeg':name.endsWith('.zip')?'application/zip':name.endsWith('.webm')?'video/webm':name.endsWith('.mov')?'video/quicktime':name.endsWith('.mkv')?'video/x-matroska':name.endsWith('.avi')?'video/x-msvideo':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1})
   fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);return
  }
  if(req.method==='POST'&&path.startsWith('production-upload/')){
   const id=path.slice('production-upload/'.length)
   check(uuid(id)&&req.headers.origin===origin&&req.headers['content-type']==='application/octet-stream','Chỉ cho phép tải tệp cục bộ.')
   return send(await receiveVideo(id,req))
  }
  check(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json','Chỉ cho phép giao diện cục bộ.')
  let body='';req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;check(body.length<16000000,'Dữ liệu quá dài.')}
  send(await dispatch(path,JSON.parse(body),req.headers['x-key'],client))
 }catch(e){if(e instanceof PublicError)return send({error:e.message,access:e.access},e.status);if(e instanceof SyntaxError)return send({error:'JSON không hợp lệ.'},400);send({error:'Không thể xử lý. Kiểm tra dữ liệu, tệp và quyền ghi.'},500)}
}).on('error',()=>console.error('Khong mo duoc cong 4286. Kiem tra cua so dang chay.')).listen(port,'127.0.0.1',()=>{
 recover()
 startScheduler()
 startQuality()
 console.log('Khung Hinh  |  '+origin+'  |  Ctrl+C de dung')
 if(process.platform==='win32'&&process.env.KHUNG_HINH_NO_BROWSER!=='1')execFile('explorer.exe',[origin],()=>{})
})




