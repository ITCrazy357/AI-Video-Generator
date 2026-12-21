import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fork} from 'node:child_process'
import {randomBytes,randomUUID} from 'node:crypto'
import {request} from 'node:http'
import {config,root} from '../config.mjs'
import {check,PublicError} from '../errors.mjs'
import {handleError,sendJSON} from './request.mjs'
import {handleRequest as preview,isPreviewAsset} from './demo-router.mjs'
import {workspaceVersion} from '../local-launch.mjs'

import {trialLedger} from '../ai/portfolio-ledger.mjs'

const trial=trialLedger(process.env.KH_PORTFOLIO_DATABASE_URL,process.env.KH_PORTFOLIO_OPENAI_KEY)
const commit=/^[0-9a-f]{40}$/.test(process.env.RENDER_GIT_COMMIT)?process.env.RENDER_GIT_COMMIT:undefined
const guests=new Map()
const guestHome=fs.mkdtempSync(path.join(os.tmpdir(),'kh-portfolio-'))
const app=path.join(root,'app.mjs')
const pages=new Set(['','index.html','studio.html','library.html','api-settings.html','storyboard.html','video-production.html','quality.html','timeline.html','pipeline.html'])
const routes=new Set(['list','get','create','save','rename','duplicate','archive','delete','restore','select','history','script',
 'timeline','audio','quality','production','board','sample','library','studio','join','start','poll','reconcile','ideas','write',
 'snapshots','snapshot','backup','recover','access','pipeline','ai-settings'])
const uploaded=/^(audio|timeline|production)-upload\/[a-f0-9-]{36}$/
const reads=/^(?:[a-z-]+\.(?:js|mjs|css)|(?:frontend|shared|demo|reference|storage|output)\/[a-zA-Z0-9_./-]+)$/
const navigation=new Set(['save','manual','approve','archive','lock','reconcile','decide','apply','discard','restore','get','generate','cancel'])
const readRoutes=new Set(['list','get','history','script','snapshots','access','poll'])
const readOps={
 studio:['get'],library:['get'],board:['get','list'],timeline:['get','list','renders'],
 production:['overview','state','log','plan','assembly','mapping'],quality:['overview','state','detail','manifest'],
 audio:['capabilities','inspect','manifest','verify-manifest','suggest'],pipeline:['list','get','templates','parse','estimate','impact','eta','preflight','rough-cuts'],
 'ai-settings':['catalog','routing','estimate']
}
const workspaces={
 official:{base:'/',session:'/portfolio/session',cookie:'khPortfolio',pattern:/(?:^|; *)khPortfolio=([a-f0-9]{64})(?:;|$)/},
 demo:{base:'/demo-workspace/',session:'/demo-workspace/session',cookie:'khPortfolioDemo',pattern:/(?:^|; *)khPortfolioDemo=([a-f0-9]{64})(?:;|$)/}
}
const entry=fs.readFileSync(path.join(root,'frontend/portfolio-entry.html'),'utf8')
const shell=fs.readFileSync(path.join(root,'frontend/local/pipeline/workspace.html'))
const busyMessage='Các phiên chỉnh sửa đang bận. Bạn vẫn có thể mở Demo.'
const minute=60000
const sessionTtl=15*minute
const maxBytes=96*1024*1024
const writeBodyLimit=2*1024*1024
const uploadLimit=12*1024*1024
let stopping=false
let uploading=false
function hasGuestCapacity(){
 if(stopping||guests.size>=config.maxGuests)return false
 if(process.platform!=='linux')return true
 try{
  const limit=Number(fs.readFileSync('/sys/fs/cgroup/memory.max','utf8').trim())
  const used=Number(fs.readFileSync('/sys/fs/cgroup/memory.current','utf8').trim())
  return !Number.isFinite(limit)||limit===0||used<limit*.84
 }catch{return true}
}

function discard(guest){
 guest.failed=true
 if(!guest.child)return
 if(process.platform==='win32')guest.child.kill()
 else {
  try{process.kill(-guest.child.pid,'SIGTERM')}catch{}
  const timeout=setTimeout(()=>{
   if(guests.get(guest.token)!==guest)return
   try{process.kill(-guest.child.pid,'SIGKILL')}catch{}
  },2000)
  timeout.unref()
 }
}
function expire(guest,now){
 if(guest&&!guest.failed&&now-guest.touched>sessionTtl)discard(guest)
}
function sweep(){
 const now=Date.now()
 for(const guest of guests.values())expire(guest,now)
}
const janitor=setInterval(sweep,minute)
janitor.unref()

function startGuest(token,mode){
 sweep()
 check(hasGuestCapacity(),busyMessage,503)
 const dir=path.join(guestHome,token)
 fs.mkdirSync(dir)
 const guest={token,dir,mode,touched:Date.now(),window:Date.now(),requests:0,writes:0,streams:0,key:randomBytes(32).toString('hex'),client:randomUUID()}
 guests.set(token,guest)
 try{
  if(mode==='demo')fs.cpSync(path.join(root,'demo'),path.join(dir,'demo'),{recursive:true})
  const tools=Object.fromEntries(['PATH','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','FFMPEG_PATH','FFPROBE_PATH']
   .filter(name=>process.env[name]).map(name=>[name,process.env[name]]))
  const env={...tools,APP_MODE:'local',NODE_ENV:'test',HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:config.origin,
   KH_PORTFOLIO_GUEST:'1',KH_PORTFOLIO_MODE:mode,KH_GUEST_GATEWAY:guest.key,KH_HOME:dir,DATABASE_DRIVER:'sqlite',DATABASE_URL:'',STORAGE_PROVIDER:'local',
   KH_LOCAL_CATALOG_PORT:'0',KH_TEXT_LIVE:'0',KHUNG_HINH_NO_BROWSER:'1',MEDIA_WORKERS_ENABLED:'1',
   MAX_MEDIA_WORKERS:'1',MAX_JSON_BYTES:String(writeBodyLimit)}
  if(mode==='official'){
   env.KH_TRIAL_STATUS=trial.status
   if(trial.enabled)env.KH_TRIAL_CREDIT='1'
  }
  guest.child=fork(app,[],{env,serialization:'advanced',execArgv:['--max-old-space-size=64'],windowsHide:true,
   detached:process.platform!=='win32',stdio:['ignore','ignore','inherit','ipc']})
  guest.port=new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{
    discard(guest)
    reject(new PublicError('Phiên Portfolio khởi động quá lâu. Vui lòng thử lại.',503))
   },30000)
   guest.child.on('message',msg=>{
    if(msg?.type==='trial-credit'&&mode==='official'&&!guest.failed&&!stopping){
     expire(guest,Date.now())
     if(guest.failed)return
     trial.request(guest.client,msg).then(result=>{
      if(!guest.failed&&guest.child.connected)guest.child.send({type:msg.type,id:msg.id,...result},()=>{})
     }).catch(()=>{})
     return
    }
    if(!Number.isInteger(msg?.port))return
    clearTimeout(timeout);resolve(msg.port)
   })
   guest.child.once('error',error=>{clearTimeout(timeout);reject(error);if(!guest.child.pid)cleanup()})
   guest.child.once('exit',()=>{clearTimeout(timeout);reject(Error('Guest process closed'));cleanup()})
  })
 }catch(error){cleanup();throw error}
 return guest
 function cleanup(){
  guests.delete(token)
  try{fs.rmSync(dir,{recursive:true,force:true})}catch{}
  if(stopping&&!guests.size){try{fs.rmdirSync(guestHome)}catch{}}
 }
}

function showEntry(req,res,message='',status=200){
 const html=entry.replace('<!-- portfolio-status -->',message?'<p role="status">'+message+'</p>':'')
 res.writeHead(status,{'Content-Type':'text/html;charset=utf-8','Content-Length':Buffer.byteLength(html),'Referrer-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src 'self'; media-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"})
 res.end(req.method==='HEAD'?undefined:html)
}
async function openWorkspace(req,res,guest,mode){
 check(req.headers.origin===config.origin&&!req.headers['x-key']&&!req.headers.authorization,'Yêu cầu Portfolio không hợp lệ.',403)
 check(!req.headers['transfer-encoding']&&Number(req.headers['content-length']||0)===0,'Yêu cầu mở phiên không hợp lệ.')
 const {base,cookie}=workspaces[mode]
 if(!guest){
  let next
  try{
   next=startGuest(randomBytes(32).toString('hex'),mode)
   await next.port
  }catch{
   if(mode==='demo'){
    res.writeHead(303,{Location:'/preview'})
    return res.end()
   }
   return showEntry(req,res,busyMessage,503)
  }
  if(res.destroyed){discard(next);return}
  res.setHeader('Set-Cookie',cookie+'='+next.token+'; Path='+base+'; HttpOnly; SameSite=Strict'+(config.origin.startsWith('https:')?'; Secure':''))
 }
 if(mode==='official'&&req.headers.accept==='application/json')return sendJSON(res,{ok:true})
 res.writeHead(303,{Location:base})
 res.end()
}

function readWorkspaceSize(dir){
 let total=0
 for(const file of fs.readdirSync(dir,{recursive:true,withFileTypes:true})){
  if(!file.isFile())continue
  const stat=fs.lstatSync(path.join(file.parentPath,file.name),{throwIfNoEntry:false})
  if(stat?.isFile())total+=stat.size
  if(total>maxBytes)break
 }
 return total
}
function limited(guest){
 const now=Date.now()
 if(now-guest.window>=minute){guest.window=now;guest.requests=0}
 check(guest.requests++<360,'Bạn đang thao tác quá nhanh. Vui lòng thử lại sau.',429)
}
async function bodyFor(req,name,binary,mode){
 const limit=binary?uploadLimit:writeBodyLimit
 const length=req.headers['content-length']
 if(length!==undefined)check(/^\d+$/.test(length)&&Number(length)<=limit,'Tệp hoặc dữ liệu vượt giới hạn Portfolio.',413)
 if(binary){
  check(req.headers['content-type']==='application/octet-stream'&&Number(length)>0,'Chọn tệp có dung lượng hợp lệ để tải lên.',400)
  return null
 }
 check(req.headers['content-type']==='application/json','Yêu cầu JSON không hợp lệ.',415)
 const chunks=[]
 let size=0
 for await(const chunk of req){
  size+=chunk.length
  check(size<=limit,'Dữ liệu vượt giới hạn Portfolio.',413)
  chunks.push(chunk)
 }
 const buffer=Buffer.concat(chunks,size)
 const body=JSON.parse(buffer)
 check(body&&typeof body==='object'&&!Array.isArray(body),'Dữ liệu không hợp lệ.')
 if(name==='pipeline'&&mode==='official')check(body.op==='story','Không tìm thấy.',404)
 if(name==='access')check(['list','check'].includes(body.op),'Kết nối mô hình chưa được mở trên Portfolio.',403)
 if(name==='ai-settings')check(['catalog','routing','estimate','save-routing'].includes(body.op),'Thao tác AI không mở trên Portfolio.',403)
 if(name==='studio')check(navigation.has(body.op),'Portfolio không hỗ trợ kết nối mô hình.',403)
 return {buffer,op:body.op}
}
function proxy(req,res,guest,port,upstreamPath,body,binary){
 const headers={host:config.address,'x-kh-guest-gateway':guest.key,cookie:'kh31='+guest.client}
 for(const key of ['origin','content-type','x-file-name','range']){
  if(req.headers[key])headers[key]=req.headers[key]
 }
 if(body)headers['content-length']=body.length
 else if(binary)headers['content-length']=req.headers['content-length']
 return new Promise((resolve,reject)=>{
  const inner=request({host:'127.0.0.1',port,path:upstreamPath,method:req.method,headers},upstream=>{
   const out={...upstream.headers}
   if(out.location?.startsWith('/')&&guest.mode==='demo')out.location=workspaces.demo.base+out.location.slice(1)
   delete out['set-cookie'];delete out.connection;delete out['transfer-encoding'];delete out['keep-alive']
   res.writeHead(upstream.statusCode,out)
   upstream.on('error',()=>res.destroy())
   upstream.pipe(res)
  })
  inner.once('error',reject)
  res.once('close',()=>{inner.destroy();resolve()})
  req.once('aborted',()=>inner.destroy())
  if(binary)req.pipe(inner)
  else inner.end(body??undefined)
 })
}
export async function handleRequest(req,res){
 const send=(value,status)=>sendJSON(res,value,status)
 try{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  const pathname=req.url.split('?')[0]
  const read=req.method==='GET'||req.method==='HEAD'
  if(read&&pathname==='/ready')return send({ok:true,appMode:'portfolio'})
  check(req.headers.host===config.address,'Host không hợp lệ.',400)
  if(read&&['/portfolio','/portfolio/'].includes(pathname)){
   res.writeHead(302,{Location:'/'})
   return res.end()
  }
  if(read&&pathname==='/showcase'){
   sweep()
   return showEntry(req,res,hasGuestCapacity()?'':busyMessage)
  }
  if(isPreviewAsset(pathname))return await preview(req,res)
  if(read&&pathname==='/demo-workspace'){res.writeHead(308,{Location:workspaces.demo.base});return res.end()}
  const mode=pathname.startsWith(workspaces.demo.base)?'demo':'official'
  const workspace=workspaces[mode],token=req.headers.cookie?.match(workspace.pattern)?.[1]
  const candidate=guests.get(token)
  // Enforce inactivity at request time, even between scheduled sweeps.
  expire(candidate,Date.now())
  const guest=candidate?.mode===mode&&!candidate.failed?candidate:null
  if(req.method==='POST'&&pathname===workspace.session)return await openWorkspace(req,res,guest,mode)
  const name=pathname.slice(workspace.base.length)
  const upstreamPath='/'+req.url.slice(workspace.base.length)
  const binary=uploaded.test(name)
  if(read){
   if(name!=='health'&&!pages.has(name)&&!reads.test(name)&&!/^production-events\/[a-f0-9-]{36}$/.test(name))return send({error:'Không tìm thấy.'},404)
  }else{
   if(req.method!=='POST'||!binary&&!routes.has(name)||mode==='official'&&name==='sample')return send({error:'Không tìm thấy.'},404)
   check(req.headers.origin===config.origin&&!req.headers['x-key']&&!req.headers.authorization,'Yêu cầu Portfolio không hợp lệ.',403)
  }
  if(!guest){
   if(read&&name==='health')return send({ok:true,appMode:'portfolio',portfolioMode:mode,needsSession:true,workspaceVersion,commit,liveText:'disabled',trialConfigured:mode==='official'&&trial.enabled,
    trialStatus:mode==='official'?trial.status:undefined})
   // Opening the shared UI, including link previews, must not take a worker slot.
   if(read&&mode==='official'&&pages.has(name)){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Content-Length':shell.length})
    return res.end(req.method==='HEAD'?undefined:shell)
   }
   if(read&&pages.has(name)){
    sweep()
    return showEntry(req,res,hasGuestCapacity()?'':busyMessage)
   }
   return send({error:'Phiên Portfolio đã hết hạn. Mở lại trang Khung Hình để tiếp tục.'},401)
  }
  if(!read||pages.has(name))limited(guest)
  if(read&&pages.has(name))guest.touched=Date.now()
  const stream=name.startsWith('production-events/')
  if(stream)check(guest.streams<4,'Phiên này đã mở quá nhiều luồng theo dõi.',429)
  if(!read)check(guest.writes<3,'Phiên này đang xử lý các yêu cầu khác.',429)
  if(binary)check(!uploading,'Portfolio đang xử lý một tệp khác. Vui lòng thử lại sau.',429)
  if(stream)guest.streams++
  if(!read)guest.writes++
  if(binary)uploading=true
  try{
   const payload=read?null:await bodyFor(req,name,binary,mode)
   if(!read&&(binary||!readRoutes.has(name)&&!readOps[name]?.includes(payload?.op))){
    guest.touched=Date.now()
    const size=binary?Number(req.headers['content-length']):payload.buffer.length
    check(readWorkspaceSize(guest.dir)+size<=maxBytes,'Kho tệp tạm đã đầy. Hãy tải dữ liệu dự án trước khi đóng phiên.',413)
   }
   await proxy(req,res,guest,await guest.port,upstreamPath,payload?.buffer,binary)
  }finally{
   if(stream)guest.streams--
   if(!read)guest.writes--
   if(binary)uploading=false
  }
 }catch(error){return handleError(res,error)}
}
export async function closeGuests(){
 stopping=true
 clearInterval(janitor)
 const all=[...guests.values()]
 const done=all.map(guest=>new Promise(resolve=>guest.child?.pid&&guest.child.exitCode===null&&guest.child.signalCode===null?guest.child.once('exit',resolve):resolve()))
 for(const guest of all)if(!guest.failed)discard(guest)
 await Promise.all(done)
 await trial.close()
 try{fs.rmdirSync(guestHome)}catch{}
}
