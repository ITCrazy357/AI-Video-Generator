import http from 'node:http'
import {execFile} from 'node:child_process'

async function start(){
 const {config}=await import('./backend/config.mjs')
 const publicMode=config.features.demoWorkspace||config.features.portfolioWorkspace
 const {handleRequest,closeGuests}=config.features.portfolioWorkspace
  ?await import('./backend/http/portfolio-router.mjs')
  :config.features.demoWorkspace?await import('./backend/http/demo-router.mjs'):await import('./backend/http/router.mjs')
 const closeDatabase=publicMode?(closeGuests??(()=>{})):(await import('./backend/database.mjs')).closeDatabase
 const closeStreams=publicMode?null:(await import('./backend/project-events.mjs')).closeProjectEvents
 const stops=[]
 if(!publicMode&&config.live){
  const {expireSubmissions}=await import('./backend/ai/ledger.mjs')
  const expire=()=>expireSubmissions(new Date(Date.now()-330000).toISOString())
  await expire()
  const timer=setInterval(()=>expire().catch(()=>console.error('Không thể cập nhật yêu cầu văn bản quá hạn.')),60000)
  timer.unref()
  stops.push(()=>clearInterval(timer))
 }
 if(!publicMode&&config.workers){
  const {stopMediaProcesses}=await import('./backend/media-processes.mjs')
  const {recover}=await import('./backend/jobs.mjs')
  const {startScheduler}=await import('./backend/video-queue.mjs')
  const {startQuality}=await import('./backend/quality-queue.mjs')
  const {startTimeline}=await import('./backend/timeline-queue.mjs')
  const {startPipeline}=await import('./backend/pipeline/worker.mjs')
  await recover()
  stops.push(startScheduler(),startQuality(),startTimeline(),stopMediaProcesses)
  if(config.features.portfolioMode!=='official')stops.push(startPipeline())
 }
 const server=http.createServer({requestTimeout:publicMode?15000:120000,headersTimeout:10000,maxHeaderSize:16384},(req,res)=>{
  if(config.features.portfolioGuest&&req.headers['x-kh-guest-gateway']!==process.env.KH_GUEST_GATEWAY){
   res.writeHead(404);res.end();return
  }
  return handleRequest(req,res)
 })
 try{
  await new Promise((resolve,reject)=>{
   server.once('error',reject)
   server.listen(config.port,config.host,resolve)
  })
 }catch(error){
  await Promise.allSettled(stops.map(stop=>stop()))
  await closeDatabase()
  throw error
 }
 let stopping=false
 function shutdown(){
  if(stopping)return
  stopping=true
  closeStreams?.()
  const closing=Promise.allSettled([...stops.map(stop=>stop()),closeGuests?.()])
  const deadline=setTimeout(()=>server.closeAllConnections(),5000)
  deadline.unref()
  server.close(async()=>{
   try{await closing;if(!closeGuests)await closeDatabase()}catch{process.exitCode=1}
   finally{clearTimeout(deadline)}
  })
 }
 process.once('SIGINT',shutdown)
 process.once('SIGTERM',shutdown)
 if(config.features.portfolioGuest){
  process.once('disconnect',shutdown)
  process.send?.({port:server.address().port})
 }
 console.log('Khung Hinh  |  '+config.appMode+'  |  '+config.origin+'  |  Ctrl+C de dung')
 if(process.platform==='win32'&&config.autoBrowser)execFile('explorer.exe',[config.origin],()=>{})
 return server
}
export const server=await start().catch(error=>{
 const safe=String(error.message).startsWith('Cấu hình không hợp lệ: ')?
  error.message:'Không thể khởi động. Kiểm tra cấu hình, cổng và trạng thái migration.'
 console.error(safe)
 process.exitCode=1
 return null
})
