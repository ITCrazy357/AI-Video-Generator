import http from 'node:http'
import {execFile} from 'node:child_process'

let launcher=false,port
async function start(){
 const {config}=await import('./backend/config.mjs')
 launcher=config.features.localWorkspace&&process.argv.includes('--local-launcher')
 port=config.port
 if(launcher){
  // Do not run migrations, recovery or workers while a previous instance is still active.
  const {prepareLauncher}=await import('./backend/local-launch.mjs')
  const action=await prepareLauncher(config)
  if(action==='blocked'){process.exitCode=1;return null}
  if(action==='reuse'){
   if(process.platform==='win32'&&config.autoBrowser)execFile('explorer.exe',[config.origin],()=>{})
   return null
  }
 }
 const publicMode=config.features.demoWorkspace||config.features.portfolioWorkspace
 const {handleRequest,closeGuests}=config.features.portfolioWorkspace
  ?await import('./backend/http/portfolio-router.mjs')
  :config.features.demoWorkspace?await import('./backend/http/demo-router.mjs'):await import('./backend/http/router.mjs')
 const closeDatabase=publicMode?(closeGuests??(()=>{})):(await import('./backend/database.mjs')).closeDatabase
 const closeStreams=publicMode?null:(await import('./backend/project-events.mjs')).closeProjectEvents
 const stops=[]
 if(config.features.portfolioMode==='official'){
  const {prepareStarters}=await import('./backend/pipeline/portfolio-starters.mjs')
  await prepareStarters()
 }
 if(!publicMode&&!config.features.portfolioGuest&&(config.live||config.localControl||config.workers)){
  const {expireSubmissions}=await import('./backend/ai/ledger.mjs')
  const expire=()=>expireSubmissions(new Date(Date.now()-330000).toISOString())
  await expire()
  // An offline restart can happen before a previous request reaches the cutoff.
  const sweep=()=>expire().catch(()=>console.error('Không thể cập nhật yêu cầu văn bản quá hạn.'))
  const timer=config.live||config.localControl?setInterval(sweep,60000):setTimeout(sweep,331000)
  timer.unref()
  stops.push(()=>clearTimeout(timer))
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
  stops.push(startPipeline())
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
 if(launcher){
  const reason={
   EADDRINUSE:'Cổng '+port+' vừa được sử dụng. Kiểm tra cửa sổ Khung Hình đang chạy.',
   EACCES:'Không có quyền mở cổng hoặc truy cập thư mục dự án.',
   EPERM:'Windows từ chối truy cập. Kiểm tra quyền ghi thư mục dự án.',
   ENOSPC:'Ổ đĩa không đủ chỗ trống.',
   ENOENT:'Thiếu tệp cần thiết. Kiểm tra các tệp dự án và thư mục dữ liệu.',
   ERR_MODULE_NOT_FOUND:'Thiếu mô-đun. Kiểm tra mã nguồn và thư viện Node.js.',
   ERR_SQLITE_ERROR:({5:'SQLite đang bận.',6:'SQLite đang bị khóa.',8:'Cơ sở dữ liệu chỉ cho phép đọc.',
    13:'Ổ đĩa chứa SQLite đã đầy.',14:'Không mở được tệp SQLite.'})[error.errcode&255]??'Lỗi SQLite. Giữ nguyên dữ liệu để kiểm tra.'
  }
  const code=String(error.code??'')
  const detail=error.message==='Cần ứng dụng mới hơn để đọc database.'?error.message:
   Object.hasOwn(reason,code)?reason[code]:safe
  console.error(detail+(/^[A-Z0-9_]{2,40}$/.test(code)?' ['+code+']':''))
 }else console.error(safe)
 process.exitCode=1
 return null
})
