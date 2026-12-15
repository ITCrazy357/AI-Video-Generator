import fs from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {Transform} from 'node:stream'
import {spawn} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {config,ff,home,hasFF} from './config.mjs'
import {check} from './errors.mjs'
import {local,mkdir} from './storage.mjs'
import {supervise} from './media-processes.mjs'

export const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)
export const directory=id=>'storage/'+id+'/production'
export const inputPath=(id,input,ext)=>directory(id)+'/imports/'+input+'.'+ext
export const takeDir=(p,j)=>directory(p)+'/takes/'+j
export const productionFile=/^storage\/[a-f0-9-]{36}\/production\/(?:(?:takes\/[a-f0-9-]{36}\/(?:original\.mp4|trimmed\.mp4|proxy\.mp4|first\.jpg|last\.jpg|thumb\.jpg))|(?:imports\/[a-f0-9-]{36}\.(?:mp4|mov|webm|mkv|avi))|(?:exports\/[a-f0-9-]{36}\.(?:mp4|zip)))$/
export const fileOK=p=>productionFile.test(p||'')&&fs.statSync(local(p),{throwIfNoEntry:false})?.size>0
export async function sha256(file){
 const hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(local(file)))hash.update(chunk)
 return hash.digest('hex')
}
export async function atomic(file,fn,{publish}={}){
 const ext=file.slice(file.lastIndexOf('.')),tmp=file.slice(0,-ext.length)+'.'+randomUUID()+'.part'+ext
 mkdir(file.slice(0,file.lastIndexOf('/')))
 try{
  const result=await fn(tmp)
  const install=()=>fs.renameSync(local(tmp),local(file))
  if(publish)await publish(install)
  else install()
  return result
 }finally{fs.rmSync(local(tmp),{force:true})}
}
export async function upload(req,file,max){
 let bytes=0
 await atomic(file,tmp=>pipeline(req,new Transform({
  transform(data,_enc,done){
   bytes+=data.length
   if(bytes>max){done(Error('Tệp vượt giới hạn.'));return}
   done(null,data)
  }
 }),fs.createWriteStream(local(tmp),{flags:'wx'})))
 check(bytes>0,'Tệp trống.')
}
export function ffmpeg(args,{signal,onFrame,timeout=600000}={}){
 check(hasFF,'Cần FFmpeg.')
 return new Promise((resolve,reject)=>{
  const limits=config.features.portfolioGuest?['-max_alloc','67108864']:[]
  const proc=spawn(ff,['-hide_banner','-nostdin','-nostats','-y',...limits,'-filter_threads','1','-filter_complex_threads','1','-progress','pipe:1',...args],{cwd:home,windowsHide:true,stdio:['ignore','pipe','pipe']})
  let log='',frames=0,position=-1,tail='',exitReason
  const monitor=supervise(proc,(reason)=>{exitReason??=reason;monitor.end()})
  function abort(){exitReason??='Đã hủy xử lý.';monitor.end()}
  const timer=setTimeout(()=>{exitReason??='FFmpeg quá thời gian.';monitor.end()},config.features.portfolioGuest?Math.min(timeout,90000):timeout)
  if(signal?.aborted)abort()
  signal?.addEventListener('abort',abort,{once:true})
  proc.stdout.on('data',data=>{
   const lines=(tail+data.toString()).split('\n');tail=lines.pop()
   for(const line of lines){
    const m=/^frame=(\d+)/.exec(line)
    const time=/^out_time_us=(\d+)/.exec(line)
    if(m&&+m[1]>frames){frames=+m[1];monitor.touch();onFrame?.(frames)}
    if(time&&+time[1]>position){position=+time[1];monitor.touch()}
   }
  })
  proc.stderr.on('data',chunk=>{if(log.length<196608)log+=chunk.toString()})
  proc.once('error',reject)
  proc.once('close',code=>{
   clearTimeout(timer);signal?.removeEventListener('abort',abort)
   if(code!==0||exitReason){
    if(config.videoDebug)console.error(log.slice(-3000))
    reject(Error(exitReason||'FFmpeg không giải mã hoặc xử lý được tệp.'))
   }
   else resolve({log,frames})
  })
 })
}
const demux=['-protocol_whitelist','file','-format_whitelist','mov,matroska,webm,avi','-max_pixels',
 config.features.portfolioGuest?'2073600':'16777216','-threads','2']
export async function inspectVideo(file,{signal,quality=false}={}){
 const stat=fs.statSync(local(file),{throwIfNoEntry:false})
 check(stat?.size>0,'Tệp video thiếu hoặc rỗng.')
 const {log,frames}=await ffmpeg(['-v','info','-xerror',...demux,'-i',file,'-map','0:v:0','-map','0:a:0?',
  ...(quality?['-vf','blackdetect=d=0.5:pix_th=0.10,freezedetect=n=-60dB:d=1']:[]),'-fps_mode','passthrough','-f','null','-'],{signal})
 const input=log.split('Stream mapping:')[0]
 const video=input.match(/Video: ([\w-]+)[^\r\n]*?, (\w+)(?:\([^)]*\))?, (\d{2,5})x(\d{2,5})[^\r\n]*? ([\d.]+) fps/)
 const duration=input.match(/Duration: (\d+):(\d+):([\d.]+)/)
 const audio=input.match(/Audio: ([^\r\n]+)/)?.[1]||null
 check(video&&frames>0&&duration,'Tệp không có luồng video hoặc thời lượng hợp lệ.')
 const seconds=3600*+duration[1]+60*+duration[2]+ +duration[3]
 if(config.features.portfolioGuest)check(seconds<=60&&frames<=3600,'Portfolio nhận clip tối đa 60 giây.')
 const timestamps=video&&input.match(/([\d.]+) tbr/)?.[1]
 return {bytes:stat.size,sha:await sha256(file),frames,seconds,width:+video[3],height:+video[4],fps:+video[5],codec:video[1],pixel:video[2],audio,
  timingUncertain:Math.abs(seconds*+video[5]-frames)>2||!!timestamps&&Math.abs(+timestamps-+video[5])>.05,
  black:[...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].slice(0,30).map(m=>[+m[1],+m[2]]),
  freeze:[...log.matchAll(/freeze_start: ([\d.]+)/g)].slice(0,30).map(m=>+m[1])}
}
const encoder=['-threads','2','-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast','-crf','20','-video_track_timescale','120000','-movflags','+faststart']
const audioOut=['-c:a','aac','-ac','2','-ar','48000','-b:a','96k']
const scale=(w,h,fit)=>fit==='crop'?
 'scale='+w+':'+h+':force_original_aspect_ratio=increase,crop='+w+':'+h:
 'scale='+w+':'+h+':force_original_aspect_ratio=decrease,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2'
export async function normalize(source,dest,s,meta,options={}){
 const {width:w,height:h,fps,frames,trimIn,speed,hold,fit}=s
 const seconds=frames/fps,start=trimIn/fps
 const filters=['setpts=(PTS-STARTPTS)/'+speed,'fps='+fps,scale(w,h,fit),'setsar=1']
 if(s.brightness!==undefined||s.contrast!==undefined||s.saturation!==undefined){
  filters.push('eq=brightness='+(s.brightness??0)+':contrast='+(s.contrast??1)+':saturation='+(s.saturation??1))
 }
 if(hold)filters.push('tpad=stop_mode=clone:stop_duration='+seconds)
 filters.push('trim=start_frame='+trimIn+':end_frame='+(trimIn+frames),'setpts=PTS-STARTPTS')
 const audio=meta.audio?['-map','0:a:0','-af','atempo='+speed+',atrim=start='+start+',asetpts=PTS-STARTPTS,apad']:['-map','1:a:0']
 return atomic(dest,async tmp=>{
  const r=await ffmpeg(['-v','error','-xerror',...demux,'-i',source,...(meta.audio?[]:['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']),
   '-map','0:v:0',...audio,'-vf',filters.join(','),'-r',String(fps),'-fps_mode','cfr','-t',String(seconds),...encoder,...audioOut,tmp],options)
  check(r.frames===frames,'Nguồn không đủ frame. Chọn nguồn dài hơn, giảm tốc hoặc bật giữ khung cuối.')
  const result=await inspectVideo(tmp,{signal:options.signal})
  check(result.frames===frames&&result.width===w&&result.height===h&&Math.abs(result.fps-fps)<.01&&Math.abs(result.seconds-seconds)<=1/fps+.012,'Video chuẩn hóa sai cấu hình.')
  return result
 },options)
}
export async function renderImages(dest,s,images,labels,options={}){
 const {width:w,height:h,fps,generation:n,effect,fit,transition,fade}=s
 const fallback=images.length===0
 const count=Math.min(images.length||1,n,8),overlap=transition==='crossfade'&&count>1?Math.max(0,Math.min(Math.round(.3*fps),Math.floor(n/count)-1)):0
 const frames=Array.from({length:count},(_,i)=>Math.floor(n/count)+(i<n%count?1:0))
 const inputs=fallback?['-f','lavfi','-i','color=c=0x222834:s='+w+'x'+h+':r='+fps]:images.slice(0,count).flatMap(file=>['-protocol_whitelist','file','-max_pixels','16777216','-threads','1','-i',file])
 const f=[]
 for(let i=0;i<count;i++){
  const duration=frames[i]+(i<count-1?overlap:0)
  let motion=''
  if(!fallback&&effect!=='static'){
   const zoom=effect==='pan'?'1.12':'1+0.18*on/'+Math.max(1,duration-1)
   const x=effect==='pan'?'(iw-iw/zoom)*on/'+Math.max(1,duration-1):'iw/2-iw/zoom/2'
   motion=',zoompan=z='+zoom+':x='+x+':y=ih/2-ih/zoom/2:d='+duration+':s='+w+'x'+h+':fps='+fps
  }else if(!fallback){
   motion=',loop=loop='+duration+':size=1:start=0,setpts=N/('+fps+'*TB)'
  }
  f.push('['+i+':v]'+scale(w,h,fit)+',setsar=1,format=yuv420p'+motion+',trim=end_frame='+duration+',settb=1/'+fps+',setpts=N,fps='+fps+'[v'+i+']')
 }
 let prev='v0',offset=0
 for(let i=1;i<count;i++){
  offset+=frames[i-1]
  const out='mix'+i
  f.push('['+prev+'][v'+i+']'+(overlap?'xfade=transition=fade:duration='+overlap/fps+':offset='+offset/fps:'concat=n=2:v=1:a=0')+',fps='+fps+',settb=1/'+fps+'['+out+']')
  prev=out
 }
 const effects=['fps='+fps,'format=yuv420p']
 if(overlap)effects.push('tpad=stop_mode=clone:stop=2')
 if(fade){
  const len=Math.min(12,Math.floor(n/4))
  if(len)effects.push('fade=in:s=0:n='+len,'fade=out:s='+(n-len)+':n='+len)
 }
 if(labels){
  const fontSize=Math.max(12,Math.round(h/14))
  const label=(labels.name||(labels.local?'LOCAL PLACEHOLDER':'MOCK'))+'  |  Scene '+labels.scene+'  Shot '+labels.shot+'  |  '+(n/fps).toFixed(2)+'s  |  '+w+'x'+h
  effects.push('drawtext=text='+label+':fontsize='+fontSize+':fontcolor=white:x=10:y=12:box=1:boxcolor=black@0.7')
  effects.push("drawtext=timecode='00\\:00\\:00\\:00':r="+fps+':fontsize='+fontSize+':fontcolor=white:x=10:y=h-th-12:box=1:boxcolor=black@0.7')
 }
 f.push('['+prev+']'+effects.join(',')+'[out]')
 await atomic(dest,async tmp=>{
  const r=await ffmpeg(['-v','error',...inputs,'-filter_complex',f.join(';'),'-map','[out]','-frames:v',String(n),'-r',String(fps),'-fps_mode','cfr','-an',...encoder,tmp],options)
  check(r.frames===n,'Render ảnh sai số frame ('+r.frames+'/'+n+').')
 },options)
}
export async function derivatives(dir,clip,s,options){
 for(const [name,index] of [['first',0],['last',s.frames-1],['thumb',Math.floor(s.frames/2)]]){
  await atomic(dir+'/'+name+'.jpg',tmp=>ffmpeg(['-v','error',...demux,'-i',clip,'-vf',"select=eq(n\\,"+index+')'+(name==='thumb'?',scale=320:-2':''),'-frames:v','1','-q:v','3','-update','1',tmp],options),options)
 }
}
export async function proxyVideo(source,file,options){
 return atomic(file,tmp=>ffmpeg(['-v','error',...demux,'-i',source,'-vf','scale=w=min(iw\\,480):h=-2','-an',...encoder,tmp],options))
}
export async function concatVideo(project,clips,expected,{signal,outputId,publish}={}){
 check(!outputId||uuid(outputId),'Mã rough cut không hợp lệ.')
 const file=directory(project)+'/exports/'+(outputId??randomUUID())+'.mp4'
 const list=directory(project)+'/exports/'+randomUUID()+'.txt'
 mkdir(directory(project)+'/exports')
 // Paths in the list are filesystem-generated and stay inside the project.
 fs.writeFileSync(local(list),clips.map(x=>"file '../"+x.file.slice(directory(project).length+1)+"'\nduration "+x.frames/expected.fps).join('\n')+'\n',{flag:'wx'})
 try{
  const result=await atomic(file,async tmp=>{
   const seconds=String(expected.frames/expected.fps)
   await ffmpeg(['-v','error','-copyts','-protocol_whitelist','file','-f','concat','-safe','0','-i',list,
    '-map','0:v:0','-map','0:a:0','-c:v','copy','-af','apad,atrim=duration='+seconds+',asetpts=PTS-STARTPTS','-t',seconds,...audioOut,'-movflags','+faststart',tmp],{signal})
   const meta=await inspectVideo(tmp,{signal})
   check(meta.frames===expected.frames&&meta.width===expected.width&&meta.height===expected.height&&Math.abs(meta.fps-expected.fps)<.01&&Math.abs(meta.seconds-expected.frames/expected.fps)<.022,'Rough Cut không khớp frame, kích thước hoặc thời lượng.')
   return meta
  },{publish})
  return {file,meta:result}
 }finally{fs.rmSync(local(list),{force:true})}
}
