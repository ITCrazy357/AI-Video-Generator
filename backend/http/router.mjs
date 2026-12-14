import {randomUUID} from 'node:crypto'
import {inspect} from '../access.mjs'
import {serveImage} from '../images.mjs'
import {address,origin,hasFF} from '../config.mjs'
import {schemaVersion} from '../database.mjs'
import {check} from '../errors.mjs'
import {dispatch} from '../controllers.mjs'
import {provider} from '../providers.mjs'
import {isVideoUpload,receiveTimeline} from '../timeline-media.mjs'
import {receiveAudio} from '../audio-media.mjs'
import {receiveVideo} from '../video-production.mjs'
import {uuid} from '../video-media.mjs'
import {stream} from '../project-events.mjs'
import {pages,serveAsset} from './assets.mjs'
import {handleError,readJSON,sendJSON,session} from './request.mjs'

function health(client){
 return {hasFF,provider,schema:schemaVersion,videoMode:inspect(client,'video').mode,textProvider:inspect(client,'text').mode,
  liveText:process.env.KH_TEXT_LIVE==='1'?'manual':'disabled',imageEnabled:false,videoAIEnabled:false}
}
export async function handleRequest(req,res){
 const send=(value,status)=>sendJSON(res,value,status)
 try{
  check(req.headers.host===address,'Sai địa chỉ.')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  const [path]=req.url.slice(1).split('?'),client=session(req)
  if(req.method==='GET'||req.method==='HEAD'){
   if(req.method==='GET'){
    if(path==='health')return send(health(client))
    if(path.startsWith('production-events/')){
     const id=path.slice('production-events/'.length)
     check(uuid(id)&&(!req.headers.origin||req.headers.origin===origin))
     return stream(id,res)
    }
    if(path.startsWith('reference/'))return serveImage(path,res)
   }
   const name=path||'index.html'
   if(pages.has(name)&&!client)res.setHeader('Set-Cookie','kh31='+randomUUID()+'; Path=/; HttpOnly; SameSite=Strict')
   return serveAsset(req,res,name,send)
  }
  check(req.method==='POST'&&req.headers.origin===origin,'Chỉ cho phép giao diện cục bộ.')
  if(path.startsWith('audio-upload/')){
   const id=path.slice('audio-upload/'.length)
   check(uuid(id)&&req.headers['content-type']==='application/octet-stream','Chỉ cho phép tải tệp cục bộ.')
   return send(await receiveAudio(id,req))
  }
  if(path.startsWith('timeline-upload/')){
   const id=path.slice('timeline-upload/'.length)
   check(uuid(id)&&req.headers['content-type']==='application/octet-stream','Chỉ cho phép tải tệp cục bộ.')
   return send(await (isVideoUpload(req)?receiveVideo(id,req):receiveTimeline(id,req)))
  }
  if(path.startsWith('production-upload/')){
   const id=path.slice('production-upload/'.length)
   check(uuid(id)&&req.headers['content-type']==='application/octet-stream','Chỉ cho phép tải tệp cục bộ.')
   return send(await receiveVideo(id,req))
  }
  check(req.headers['content-type']==='application/json','Chỉ cho phép giao diện cục bộ.')
  const body=await readJSON(req)
  return send(await dispatch(path,body,req.headers['x-key'],client))
 }catch(e){return handleError(res,e)}
}
