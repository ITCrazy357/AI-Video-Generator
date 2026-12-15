import {spawn,execFile} from 'node:child_process'
import {supervise} from './media-processes.mjs'
import {promisify} from 'node:util'
import {ff,config,home} from './config.mjs'
import {local} from './storage.mjs'
import {inspectVideo,ffmpeg,atomic,sha256} from './video-media.mjs'
import {check} from './errors.mjs'

export const detectorVersion='local-rgb-1.0'
const w=96,h=54,pixels=w*h,bytes=pixels*3
const safeInput=['-protocol_whitelist','file','-format_whitelist','mov,matroska,webm,avi','-max_pixels','16777216','-threads','2']
const probe=config.ffprobe
const rational=v=>{
 const [x,y]=String(v||'').split('/').map(Number)
 return Number.isFinite(x/y)&&y?x/y:null
}
const n=v=>v!=null&&v!==''&&Number.isFinite(+v)?+v:null
export async function inspectMedia(file,signal){
 const measured=await inspectVideo(file,{signal})
 let format,video,audio,method='ffmpeg'
 try{
  const r=await promisify(execFile)(probe,['-v','error',...safeInput.slice(0,4),'-show_streams','-show_format','-of','json',local(file)],
   {windowsHide:true,timeout:10000,maxBuffer:1048576,signal})
  const data=JSON.parse(r.stdout)
  format=data.format;video=data.streams.find(s=>s.codec_type==='video');audio=data.streams.find(s=>s.codec_type==='audio')
  if(video)method='ffprobe+ffmpeg'
 }catch(error){signal?.throwIfAborted();if(error.code!=='ENOENT'&&config.qcDebug)console.error('Probe unavailable:',error.code)}
 if(!video){
  const {log}=await ffmpeg(['-v','info',...safeInput,'-i',file,'-map','0:v:0','-frames:v','1','-f','null','-'],{signal})
  const info=log.split('Stream mapping:')[0]
  const v=info.match(/Video: [^\r\n]+/)?.[0]||''
  const a=info.match(/Audio: ([\w-]+).*?, (\d+) Hz, ([^,\r\n]+)/)
  format={format_name:info.match(/Input #0, (.+?), from/)?.[1],bit_rate:(n(info.match(/bitrate: (\d+) kb\/s/)?.[1])??0)*1000||null}
  video={sample_aspect_ratio:v.match(/SAR (\d+:\d+)/)?.[1],display_aspect_ratio:v.match(/DAR (\d+:\d+)/)?.[1],
   color_space:v.match(/\b(bt709|bt470bg|smpte170m|bt2020nc)\b/)?.[1],
   side_data_list:(info.match(/rotation of (-?[\d.]+) degrees/)||[]).slice(1).map(rotation=>({rotation:+rotation}))}
  if(a)audio={codec_name:a[1],sample_rate:+a[2],channels:{mono:1,stereo:2,'5.1':6,'7.1':8}[a[3]]}
 }
 const displayRotation=n(video.side_data_list?.find(x=>x.rotation!=null)?.rotation??video.tags?.rotate)
 return {...measured,method,container:format?.format_name??null,sar:video.sample_aspect_ratio??null,dar:video.display_aspect_ratio??null,
  averageFPS:rational(video.avg_frame_rate),declaredFPS:rational(video.r_frame_rate),duration:n(video.duration)??measured.seconds,
  bitrate:n(format?.bit_rate),rotation:displayRotation,colorSpace:video.color_space??null,audioCodec:audio?.codec_name??null,
  channels:n(audio?.channels),sampleRate:n(audio?.sample_rate),audioDuration:n(audio?.duration),
  sources:{frames:'decoded',sha:'file',fps:method==='ffmpeg'?'stream estimate':'stream',seconds:method==='ffmpeg'?'container rounded':'container',audioDuration:audio?.duration?'stream':null}}
}
export function frameFeatures(buffer){
 let sum=0,squared=0,black=0,white=0,sat=0,sharp=0
 const values=new Uint8Array(pixels),hist=new Array(16).fill(0)
 const rgb=Array.from({length:3},()=>new Array(8).fill(0)),palette=new Map()
 for(let i=0;i<pixels;i++){
  const r=buffer[i*3],g=buffer[i*3+1],b=buffer[i*3+2]
  const y=(54*r+183*g+19*b)>>8
  values[i]=y;sum+=y;squared+=y*y
  if(y<=20)black++
  if(y>=235)white++
  sat+=Math.max(r,g,b)-Math.min(r,g,b)
  hist[y>>4]++
  rgb[0][r>>5]++;rgb[1][g>>5]++;rgb[2][b>>5]++
  const color=(r>>5)*64+(g>>5)*8+(b>>5)
  palette.set(color,(palette.get(color)||0)+1)
 }
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,v=4*values[i]-values[i-1]-values[i+1]-values[i-w]-values[i+w]
  sharp+=v*v
 }
 const mean=sum/pixels
 const colors=[...palette].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([c,count])=>({
  hex:'#'+[c>>6,(c>>3)&7,c&7].map(x=>(x*32+16).toString(16).padStart(2,'0')).join(''),share:count/pixels
 }))
 const tiny=[]
 for(let y=0;y<6;y++)for(let x=0;x<8;x++){
  let s=0
  for(let by=0;by<9;by++)for(let bx=0;bx<12;bx++)s+=values[(y*9+by)*w+x*12+bx]
  tiny.push(Math.round(s/108))
 }
 return {mean,contrast:Math.sqrt(squared/pixels-mean*mean),saturation:sat/pixels,black:black/pixels,white:white/pixels,
  sharpness:sharp/((w-2)*(h-2)),hist:hist.map(x=>x/pixels),rgb:rgb.map(channel=>channel.map(x=>x/pixels)),colors,tiny,values}
}
export const colorDistance=(a,b)=>a.rgb.reduce((n,c,i)=>n+c.reduce((s,v,j)=>s+Math.abs(v-b.rgb[i][j]),0),0)/6
const delta=(a,b)=>a.reduce((n,x,i)=>n+Math.abs(x-b[i]),0)/a.length
const plain=({values,...f})=>f
const round=x=>Math.round(x*1000)/1000
export const visualIssue=(type,actual,expected,from,to,action,severity='WARNING',method='RGB 96×54')=>({
 type,category:'VISUAL',severity,source:'LOCAL',method,actual,expected,from:{index:from.index,time:round(from.time)},to:{index:to.index,time:round(to.time)},
 duration:Math.max(0,round(to.time-from.time)),action
})
function detector(preset,meta,stride){
 const issues=[],spans={},frames=[],fingerprints=new Map(),nearMotion=[]
 let prev,last,first,before,lastJump,firstSharp=0,maxSharp=0,minSharp=Infinity,totalSharp=0,totalLight=0,seen=0,flash=0,flashStart=null,maxMotion=0,hardCuts=0,duplicateFrames=0
 const duration=Math.max(meta.seconds,meta.frames/meta.fps)
 const add=issue=>{if(issues.filter(x=>x.type===issue.type).length<12)issues.push(issue)}
 const span=(type,match,frame,minimum,metric,recommend)=>{
  let s=spans[type]
  if(match){
   if(!s)s=spans[type]={from:frame,to:frame,metric,length:0}
   s.to=frame;s.length++;return
  }
  if(!s)return
  delete spans[type]
  const seconds=s.to.time-s.from.time+stride/meta.fps
  if(seconds+1e-4<minimum)return
  const terminal=s.from.index<=stride||s.to.index>=meta.frames-stride*2
  const fadeCandidate=terminal&&(before?.mean??0)>25&&(type==='BLACK'||type==='UNDEREXPOSURE')&&s.length<=Math.ceil(meta.fps*.7/stride)
  if(fadeCandidate)add(visualIssue('FADE_CANDIDATE',round(seconds),'Xem chuyển sáng ở biên',s.from,s.to,'Xác nhận chuyển cảnh nếu có chủ đích.','INFO'))
  else add(visualIssue(type,s.metric,minimum+' s',s.from,s.to,recommend))
 }
 return {
  read(frame,index,time){
   const f={...frameFeatures(frame),index,time}
   if(!first)first=plain(f)
   last=plain(f)
   const key=Math.min(11,Math.floor(12*time/Math.max(duration,.01)))
   if(!fingerprints.has(key))fingerprints.set(key,f.tiny)
   if(seen%Math.max(1,Math.floor(meta.frames/stride/12))===0&&frames.length<36)frames.push(plain(f))
   if(f.sharpness>maxSharp)maxSharp=f.sharpness
   minSharp=Math.min(minSharp,f.sharpness)
   if(seen===0)firstSharp=f.sharpness
   totalSharp+=f.sharpness;totalLight+=f.mean;seen++
   span('BLACK',f.black>=preset.flatRatio,f,.3,round(f.black),'Xem cảnh tối, fade hoặc lỗi nguồn.')
   span('WHITE',f.white>=preset.flatRatio,f,.3,round(f.white),'Kiểm tra màn trắng hoặc chuyển cảnh.')
   span('UNDEREXPOSURE',f.mean<preset.dark&&f.black<preset.flatRatio,f,.45,round(f.mean),'Xem chủ đích ánh sáng cảnh.')
   span('OVEREXPOSURE',f.mean>preset.light&&f.white<preset.flatRatio,f,.45,round(f.mean),'Xem highlight và ánh sáng cảnh.')
   span('BLUR',f.sharpness<preset.blur&&f.contrast>8,f,.55,round(f.sharpness),'So sánh khung gần đó và kiểm tra độ nét chủ thể.')
   if(prev){
    const diff=delta(f.values,prev.values),light=f.mean-prev.mean
    maxMotion=Math.max(maxMotion,diff)
    if(diff<.15)duplicateFrames++
    span('FREEZE',diff<preset.freezeDelta,f,preset.freeze,round(diff),'Xem đứng hình có chủ đích hay lỗi phát.')
    const sudden=Math.abs(light)>=preset.brightnessJump
    if(sudden)add(visualIssue('BRIGHTNESS_JUMP',round(light),preset.brightnessJump,prev,f,'Xác nhận cut hoặc điều chỉnh ánh sáng.'))
    if(diff>=preset.cut){hardCuts++;add(visualIssue('SCENE_CUT',round(diff),preset.cut,prev,f,'Đối chiếu điểm cắt với storyboard.'))}
    else if(diff>=preset.cut*.63)add(visualIssue('MOTION_JUMP',round(diff),preset.cut*.63,prev,f,'Rà soát giật hoặc thay đổi chuyển động.','INFO'))
    if(sudden){
     const alternating=lastJump&&Math.sign(light)!==Math.sign(lastJump.amount)&&f.time-lastJump.time<=.65
     if(alternating){
      if(!flashStart)flashStart=lastJump.frame
      flash++
      if(flash===3)add(visualIssue('FLICKER',flash,'3 lần đảo chiều độ sáng',flashStart,f,'Xem nhấp nháy trong đoạn.'))
     }else{flash=0;flashStart=null}
     lastJump={amount:light,time:f.time,frame:plain(prev)}
    }
    if(nearMotion.length<64)nearMotion.push(round(diff))
   }
   before=prev;prev=f
  },
  finish(){
   for(const type of Object.keys(spans))span(type,false,last,({BLACK:.3,WHITE:.3,UNDEREXPOSURE:.45,OVEREXPOSURE:.45,BLUR:.55,FREEZE:preset.freeze})[type],null,'Mở frame bằng chứng và xem chủ đích.')
   if(last&&!frames.some(f=>f.index===last.index))frames.push(last)
   if(first&&last){
    const drift=colorDistance(first,last)
    if(drift>=preset.color)add(visualIssue('COLOR_SHIFT',round(drift),preset.color,first,last,'So sánh đầu và cuối, kiểm tra đổi màu có chủ đích.','INFO'))
   }
   return {issues,frames,first,last,fingerprint:[...fingerprints.values()],metrics:{sampled:seen,meanLuminance:round(totalLight/seen),
    meanSharpness:round(totalSharp/seen),minSharpness:round(minSharp),maxSharpness:round(maxSharp),firstSharpness:round(firstSharp),
    maxMotion:round(maxMotion),duplicateSamples:duplicateFrames,hardCuts,sampleStride:stride,frameSize:[w,h]}}
  }
 }
}
export function visualScan(file,meta,preset,signal,onProgress){
 const stride=preset.mode==='Deep'?1:Math.max(1,Math.round(meta.fps/(preset.mode==='Quick'?2:preset.sampling)))
 const start=performance.now(),reader=detector(preset,meta,stride)
 const filter="select=not(mod(n\\,"+stride+"))+eq(n\\,"+(meta.frames-1)+"),showinfo,scale=96:54:flags=area,format=rgb24"
 return new Promise((resolve,reject)=>{
  const proc=spawn(ff,['-hide_banner','-nostdin','-nostats','-v','info','-xerror','-filter_threads','1',...safeInput,
   '-i',file,'-map','0:v:0','-vf',filter,'-fps_mode','passthrough','-an','-f','rawvideo','pipe:1'],
   {cwd:home,windowsHide:true,stdio:['ignore','pipe','pipe']})
  const monitor=supervise(proc,()=>monitor.end())
  const abort=()=>monitor.end()
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort()
  const timer=setTimeout(abort,600000)
  let samples=0,filled=0,tail='',fail
  const frame=Buffer.allocUnsafe(bytes),times=[]
  const ready=[]
  function consume(){
   while(ready.length&&times.length){
    const r=ready.shift(),time=times.shift()
    const index=Math.min(samples*stride,meta.frames-1)
    reader.read(r,index,time)
    samples++
    if(samples%12===0)onProgress?.(Math.min(.98,index/meta.frames))
   }
  }
  proc.stderr.on('data',chunk=>{
   const lines=(tail+chunk).split('\n');tail=lines.pop()
   for(const line of lines){
    const m=/showinfo.*\bn:\s*\d+\s+pts:\s*-?\d+\s+pts_time:([\d.e+-]+)/.exec(line)
    if(m)times.push(+m[1])
    if(times.length>1024){fail=Error('Bộ đệm timestamp vượt giới hạn.');abort();return}
   }
   try{consume()}catch(e){fail=e;abort()}
  })
  proc.stdout.on('data',chunk=>{
   for(let i=0;i<chunk.length;){
    const n=Math.min(bytes-filled,chunk.length-i)
    chunk.copy(frame,filled,i,i+n);filled+=n;i+=n
    if(filled===bytes){ready.push(Buffer.from(frame));filled=0;monitor.touch()}
    if(ready.length>256){fail=Error('Bộ đệm khung hình vượt giới hạn.');abort();return}
   }
   try{consume()}catch(e){fail=e;abort()}
  })
  proc.once('error',error=>{fail=error})
  proc.once('close',code=>{
   clearTimeout(timer);signal?.removeEventListener('abort',abort)
   if(code!==0||fail||samples===0||ready.length||filled||signal?.aborted){reject(fail||Error('Không đọc được frame hoặc timestamp.'));return}
   const visual=reader.finish()
   const intervals=visual.frames.slice(1).map((f,i)=>(f.time-visual.frames[i].time)/Math.max(1,f.index-visual.frames[i].index))
   visual.metrics.vfrIndicator=intervals.some(t=>Math.abs(t-1/meta.fps)>.008)
   visual.metrics.nonMonotonic=intervals.some(t=>t<=0)
   const elapsedMs=performance.now()-start
   resolve({...visual,elapsedMs,samplesPerSecond:samples/Math.max(.001,elapsedMs/1000)})
  })
 })
}
export async function referenceFeatures(file,signal){
 return new Promise((resolve,reject)=>{
  const proc=spawn(ff,['-hide_banner','-nostdin','-v','error','-protocol_whitelist','file','-max_pixels','16777216','-threads','1',
   '-i',file,'-frames:v','1','-vf','scale=96:54:flags=area,format=rgb24','-f','rawvideo','pipe:1'],
   {cwd:home,windowsHide:true,stdio:['ignore','pipe','ignore']})
  const monitor=supervise(proc,()=>monitor.end())
  const chunks=[],stop=()=>monitor.end(),timer=setTimeout(stop,10000)
  let failed=false,length=0
  signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop()
  proc.stdout.on('data',buf=>{monitor.touch();length+=buf.length;if(length>bytes){failed=true;stop()}else chunks.push(buf)})
  proc.on('error',()=>{failed=true})
  proc.on('close',code=>{
   clearTimeout(timer);signal?.removeEventListener('abort',stop)
   if(code||failed||signal?.aborted||length!==bytes)reject(Error('Ảnh tham chiếu không giải mã được.'))
   else resolve(plain(frameFeatures(Buffer.concat(chunks))))
  })
 })
}
export function multiFrameDistance(a,b){
 if(!a||!b||a.length<3||b.length<3)return null
 const n=Math.min(a.length,b.length)
 return Array.from({length:n},(_,i)=>delta(a[Math.round(i*(a.length-1)/(n-1))],b[Math.round(i*(b.length-1)/(n-1))])).reduce((s,v)=>s+v,0)/n
}
export async function evidenceFrame(file,destination,index){
 check(Number.isInteger(index)&&index>=0&&index<=216000,'Frame nằm ngoài giới hạn.')
 await atomic(destination,tmp=>ffmpeg(['-v','error','-xerror',...safeInput,'-i',file,'-map','0:v:0',
  '-vf','select=eq(n\\,'+index+'),scale=min(iw\\,640):-2','-frames:v','1','-q:v','3','-update','1',tmp]))
 return {file:destination,sha:await sha256(destination),method:'decode-select',maxWidth:640}
}
