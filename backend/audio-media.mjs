import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {supervise} from './media-processes.mjs'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {ff,home} from './config.mjs'
import {all,one,run,now} from './database.mjs'
import {read} from './repository.mjs'
import {check,PublicError} from './errors.mjs'
import {local,mkdir} from './storage.mjs'
import {atomic,ffmpeg,upload,sha256} from './video-media.mjs'
import {available,getSource,mediaDemux,timelineDir} from './timeline-media.mjs'
import {audioCapabilities,measureAudio,sourceSamples,wavInfo} from './audio-engine.mjs'
import {timelineBusy,workersBusy,MAX_MEDIA_WORKERS} from './worker-runtime.mjs'
import {rate} from '../shared/audio-model.mjs'
import {signalProject} from './project-events.mjs'

const validExt=/^(wav|mp3|m4a|aac|flac|ogg|webm|mp4|mov|mkv|avi)$/
const whitelist='wav,mp3,mov,aac,flac,ogg,matroska,webm,avi'
const hot=new Map(),inspectCache=new Map()
let active=0
export async function audioSlot(fn){
 const used=await workersBusy('video')+await workersBusy('quality')+await timelineBusy()
 check(active<2&&used+active<MAX_MEDIA_WORKERS,'Đang xử lý âm thanh. Thử lại sau.',429)
 active++
 try{return await fn()}finally{active--}
}
export const audioTasks=()=>active
export async function registerAudio(id,label,output,provenance,mediaId=randomUUID()){
 const info=wavInfo(output),doc={sha:await sha256(output),bytes:fs.statSync(local(output)).size,type:'audio/wav',audio:true,
  seconds:info.seconds,samples48:Math.round(info.seconds*rate),channels:info.channels,rate:info.rate,bitDepth:info.bitDepth,...provenance}
 check(info.samples>0,'Bản âm thanh trống.')
 check((await read(id)).status==='ACTIVE','Dự án chưa hoạt động.')
 await run('INSERT INTO timeline_media VALUES(?,?,?,?,?,?,?)',mediaId,id,'audio',label,output,JSON.stringify(doc),now())
 signalProject(id)
 return {id:mediaId,kind:'audio',label,path:output,...doc}
}
const audioLines=log=>[...log.split('Stream mapping:')[0].matchAll(/Stream #0:(\d+)[^\r\n]*?Audio: ([^\r\n]+)/g)].map(m=>({index:+m[1],info:m[2].trim()}))
export async function receiveAudio(project,req){
 check((await read(project)).status==='ACTIVE','Dự án chưa hoạt động.')
 let label
 try{label=decodeURIComponent(req.headers['x-file-name']||'')}catch{throw new PublicError('Tên tệp không hợp lệ.')}
 check(label&&label.length<=250&&!/[\\/\x00-\x1f]/.test(label),'Tên tệp không hợp lệ.')
 const ext=label.split('.').at(-1).toLowerCase()
 check(validExt.test(ext),'Chọn WAV, MP3, AAC/M4A, video hoặc WebM/OGG thu âm.')
 const stream=Number(req.headers['x-audio-stream']||0)
 check(Number.isInteger(stream)&&stream>=0&&stream<=15,'Luồng âm thanh không hợp lệ.')
 const limit=512*1024*1024
 check(!req.headers['content-length']||+req.headers['content-length']<=limit,'Tệp vượt 512 MiB.',413)
 return audioSlot(async()=>{
  const key=randomUUID(),dir=timelineDir(project),original=dir+'/sources/'+key+'.'+ext,work=dir+'/media/'+key+'.wav'
  try{
   await upload(req,original,limit)
   const hash=await sha256(original)
   const result=await atomic(work,tmp=>ffmpeg(['-v','info','-xerror','-protocol_whitelist','file','-format_whitelist',whitelist,'-threads','2',
    '-i',original,'-map','0:a:'+stream,'-vn','-sn','-dn','-af','asetpts=PTS-STARTPTS,aresample=48000:async=0:first_pts=0','-ac','2','-ar','48000',
    '-t','7200','-c:a','pcm_s16le','-f','wav',tmp],{timeout:240000}))
   const originalDuration=/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(result.log)
   if(originalDuration)check(+originalDuration[1]*3600+ +originalDuration[2]*60+ +originalDuration[3]<=7200,'Tệp dài hơn hai giờ.')
   const tracks=audioLines(result.log)
   check(tracks.length>stream,'Không tìm thấy luồng audio.')
   const recorded=req.headers['x-voice-recorded']==='1'
   return await registerAudio(project,label,work,{original,originalSha:hash,originalStream:stream,streams:tracks,
    origin:recorded?'recorded':'imported'},key)
  }catch(error){
   fs.rmSync(local(original),{force:true});fs.rmSync(local(work),{force:true})
   throw new PublicError('Không nhập được audio: '+error.message)
  }
 })
}
export async function extractAudio(b){
 const source=await getSource(b.id,b.source)
 check(source?.kind==='video'&&source.audio&&available(source),'Video không có luồng âm thanh khả dụng.')
 const index=Number(b.stream||0)
 check(Number.isInteger(index)&&index>=0&&index<=15,'Luồng âm thanh không hợp lệ.')
 return audioSlot(async()=>{
  check(await sha256(source.path)===source.sha,'Tệp video đã thay đổi.')
  const key=randomUUID(),work=timelineDir(b.id)+'/media/'+key+'.wav'
  try{
   const r=await atomic(work,tmp=>ffmpeg(['-v','info','-xerror','-protocol_whitelist','file','-format_whitelist',mediaDemux(source),'-i',source.path,
    '-map','0:a:'+index,'-vn','-af','asetpts=PTS-STARTPTS,aresample=48000:async=0:first_pts=0','-ac','2','-ar','48000','-c:a','pcm_s16le','-f','wav',tmp]))
   return await registerAudio(b.id,'Âm tách • '+source.label,work,{originalSource:source.id,originalSha:source.sha,origin:'extracted',
    originalStream:index,streams:audioLines(r.log)},key)
  }catch(error){fs.rmSync(local(work),{force:true});throw new PublicError(error.message)}
 })
}
async function peaks(source,start,duration,buckets){
 const pcmRate=8000
 const max=Math.ceil(duration*pcmRate)+8
 const args=['-nostdin','-v','error','-xerror','-ss',String(start),'-protocol_whitelist','file','-format_whitelist',mediaDemux(source),
  '-i',source.path,'-map','0:a:0','-t',String(duration),'-vn','-ac','1','-ar',String(pcmRate),'-f','s16le','pipe:1']
 const child=spawn(ff,args,{cwd:home,windowsHide:true,stdio:['ignore','pipe','ignore']})
 const monitor=supervise(child,()=>monitor.end())
 const done=once(child,'close')
 const timeout=setTimeout(()=>monitor.end(),60000)
 const values=Array(buckets).fill(0)
 let i=0,trail=null
 function sample(value){
  const p=Math.min(buckets-1,Math.floor(i++*buckets/(duration*pcmRate)))
  values[p]=Math.max(values[p],Math.abs(value))
 }
 try{
  for await(const chunk of child.stdout){
   monitor.touch()
   let c=0
   if(trail!==null&&chunk.length){sample(((chunk[0]<<24)|(trail<<16))>>16);c=1;trail=null}
   for(;c+1<chunk.length;c+=2)sample(chunk.readInt16LE(c))
   if(c<chunk.length)trail=chunk[c]
   if(i>max){monitor.end();throw new PublicError('Waveform vượt vùng yêu cầu.')}
  }
  check((await done)[0]===0,'Không giải mã được waveform.')
  return values.map(v=>Math.min(1,Math.round(v*1000/32768)/1000))
 }finally{clearTimeout(timeout)}
}
function cache(map,key,fn,limit){
 const existing=map.get(key)
 if(existing)return existing.then(result=>({...result,cached:true}))
 const promise=fn().catch(err=>{map.delete(key);throw err})
 map.set(key,promise)
 if(map.size>limit)map.delete(map.keys().next().value)
 return promise
}
export async function waveform(b){
 const a=await getSource(b.id,b.source)
 check(a?.audio&&available(a),'Nguồn âm thanh không khả dụng.',404)
 const file=fs.statSync(local(a.path)),length=sourceSamples(a)/rate
 const start=Number(b.start??0),duration=Number(b.duration??Math.min(length,300)),bins=Number(b.bins??160)
 check(Number.isFinite(start)&&start>=0&&start<length&&duration>0&&duration<=300&&Number.isInteger(bins)&&bins>=32&&bins<=512,'Vùng waveform không hợp lệ.')
 const window=Math.max(.001,Math.min(duration,length-start)),key=[b.id,a.id,a.sha,file.mtimeMs,file.size,start,window,bins].join(':')
 return cache(hot,key,()=>audioSlot(async()=>({id:a.id,sha:a.sha,start,duration:window,values:await peaks(a,start,window,bins),sampleRate:8000})),192)
}
export async function inspectAudio(b){
 const a=await getSource(b.id,b.source)
 check(a?.audio&&available(a),'Nguồn âm thanh không khả dụng.',404)
 const file=fs.statSync(local(a.path)),key=[b.id,a.id,a.sha,file.mtimeMs,file.size].join(':')
 return cache(inspectCache,key,()=>audioSlot(async()=>{
  check(await sha256(a.path)===a.sha,'Hash audio đã thay đổi.')
  return {id:a.id,seconds:a.seconds,sha:a.sha,samples48:sourceSamples(a),loudness:await measureAudio(a.path),
   filters:await audioCapabilities(),streams:a.streams??null,origin:a.origin}
 }),96)
}
