import http from 'node:http'
import {execFile} from 'node:child_process'
import {port,origin} from './backend/config.mjs'
import {handleRequest} from './backend/http/router.mjs'
import {recover} from './backend/jobs.mjs'
import {startScheduler} from './backend/video-queue.mjs'
import {startTimeline} from './backend/timeline-queue.mjs'
import {startQuality} from './backend/quality-queue.mjs'

export const server=http.createServer(handleRequest)
server.on('error',()=>console.error('Không mở được cổng '+port+'. Kiểm tra tiến trình đang sử dụng.'))
server.listen(port,'127.0.0.1',()=>{
 recover()
 const stopVideo=startScheduler(),stopQuality=startQuality(),stopTimeline=startTimeline()
 server.once('close',()=>{stopVideo();stopQuality();stopTimeline()})
 console.log('Khung Hinh  |  '+origin+'  |  Ctrl+C de dung')
 if(process.platform==='win32'&&process.env.KHUNG_HINH_NO_BROWSER!=='1')execFile('explorer.exe',[origin],()=>{})
})




