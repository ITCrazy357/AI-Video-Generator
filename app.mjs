import http from 'node:http'
import {execFile} from 'node:child_process'

async function start(){
 const {config}=await import('./backend/config.mjs')
 const {handleRequest}=config.features.demoWorkspace
  ?await import('./backend/http/demo-router.mjs')
  :await import('./backend/http/router.mjs')
 const closeDatabase=config.features.demoWorkspace?()=>{}:(await import('./backend/database.mjs')).closeDatabase
 const stops=[]
 if(!config.features.demoWorkspace&&config.workers){
  const {recover}=await import('./backend/jobs.mjs')
  const {startScheduler}=await import('./backend/video-queue.mjs')
  const {startQuality}=await import('./backend/quality-queue.mjs')
  const {startTimeline}=await import('./backend/timeline-queue.mjs')
  await recover()
  stops.push(startScheduler(),startQuality(),startTimeline())
 }
 const server=http.createServer({requestTimeout:config.features.demoWorkspace?10000:120000,headersTimeout:10000,maxHeaderSize:16384},handleRequest)
 try{
  await new Promise((resolve,reject)=>{
   server.once('error',reject)
   server.listen(config.port,config.host,resolve)
  })
 }catch(error){
  for(const stop of stops)stop()
  await closeDatabase()
  throw error
 }
 let stopping=false
 function shutdown(){
  if(stopping)return
  stopping=true
  for(const stop of stops)stop()
  const deadline=setTimeout(()=>server.closeAllConnections(),5000)
  deadline.unref()
  server.close(async()=>{
   try{await closeDatabase()}catch{process.exitCode=1}
   finally{clearTimeout(deadline)}
  })
 }
 process.once('SIGINT',shutdown)
 process.once('SIGTERM',shutdown)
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
