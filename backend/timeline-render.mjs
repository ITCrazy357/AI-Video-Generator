import fs from 'node:fs'
import {local,mkdir} from './storage.mjs'
import {check} from './errors.mjs'
import {ffmpeg,atomic,inspectVideo,sha256} from './video-media.mjs'
import {timelineDir,available} from './timeline-media.mjs'
import {ordered,lengthOf,end} from '../shared/timeline-model.mjs'
import {fpsLabel,ratioOf,rate,secondsAt,unitsAt} from '../shared/audio-model.mjs'
import {subtitleTracks} from '../shared/subtitle-model.mjs'
import {ffInput,mixGraph,measurePlan,measureAudio} from './audio-engine.mjs'
import {outputPlan} from '../shared/export-profile.mjs'
import {chooseEncoder} from './export-encoder.mjs'

const fixed=n=>String(+n.toFixed(8))
const assTime=(doc,frames)=>{
 const cs=Math.floor(secondsAt(doc,frames)*100+1e-6),sec=Math.floor(cs/100)
 return Math.floor(sec/3600)+':'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
const assText=value=>value.replaceAll('\\','＼').replaceAll('{','｛').replaceAll('}','｝').replace(/\r?\n/g,'\\N').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
function subtitleFile(path,doc,width,height,language){
 const events=[]
 for(const t of subtitleTracks(doc,language))for(const c of ordered(t)){
  events.push('Dialogue: 0,'+assTime(doc,c.start)+','+assTime(doc,end(c))+',Basic,,0,0,0,,'+assText(c.text))
 }
 if(!events.length)return null
 const style=doc.subtitle||{size:'normal',position:'bottom',safe:5}
 const size=Math.max(14,Math.round(height*({small:.044,normal:.055,large:.069}[style.size])))
 const margin=Math.round(height*style.safe/100)
 const data=['[Script Info]','ScriptType: v4.00+','PlayResX: '+width,'PlayResY: '+height,'WrapStyle: 0','',
  '[V4+ Styles]','Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
  'Style: Basic,Arial,'+size+',&H00FFFFFF,&H00FFFFFF,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,2,1,'+(style.position==='top'?8:2)+',20,20,'+margin+',1',
  '','[Events]','Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',...events].join('\n')
 fs.writeFileSync(local(path),data,{flag:'wx'})
 return path
}
function fit(w,h,kind){
 const mode=kind==='crop'?'increase':'decrease',size=w+':'+h
 return 'scale='+size+':force_original_aspect_ratio='+mode+':force_divisible_by=2,'+
  (kind==='crop'?'crop='+size:'pad='+size+':(ow-iw)/2:(oh-ih)/2')+',setsar=1'
}
function pictureLines(doc,sources,w,h){
 const frames=lengthOf(doc),fps=fpsLabel(doc),[num,den]=ratioOf(doc),timeBase=den+'/'+num
 const tracks=doc.tracks.filter(t=>t.kind==='video'&&!t.hidden&&t.clips.length)
 const base='[0:v]format=yuv420p,settb='+timeBase+'[base]'
 const build=(c) =>{
  const a=sources.get(c.source)
  const input=a?'['+a.index+':v]':'color=0x252830:s='+w+'x'+h+':r='+fps+','
  const chain=[]
  if(a?.kind==='image')chain.push('loop=loop='+c.length+':size=1:start=0','setpts=N*'+den+'/('+num+'*TB)')
  chain.push('fps='+fps,'trim=start_frame='+c.trim+':end_frame='+(c.trim+c.length),'settb='+timeBase,'setpts=PTS-STARTPTS')
  chain[0]=input+chain[0]
  if(a)chain.push(fit(w,h,c.fit))
  if(!a)chain.push("drawtext=text=MISSING SHOT:fontcolor=white:fontsize="+Math.max(12,Math.round(h*.06))+":x=(w-tw)/2:y=(h-th)/2")
  return chain
 }
 if(!tracks.length)return {lines:[base],last:'base'}
 const solo=tracks.length===1?ordered(tracks[0]):null
 const simple=solo?.every(c=>!c.transition&&!c.fadeIn&&!c.fadeOut&&c.opacity===1)
 if(simple){
  const segments=[]
  let position=0
  for(const c of solo){
   if(c.start>position)segments.push({gap:c.start-position})
   const previous=segments.at(-1)
   if(c.kind==='video'&&previous?.source===c.source&&previous.fit===c.fit&&previous.start+previous.length===c.start&&previous.trim+previous.length===c.trim){
    previous.length+=c.length
   }else segments.push({...c})
   position=end(c)
  }
  if(position<frames)segments.push({gap:frames-position})
  const lines=segments.map((c,i)=>(c.gap?'color=black:s='+w+'x'+h+':r='+fps+',trim=end_frame='+c.gap:build(c).join(','))+
   ',format=yuv420p,settb='+timeBase+',setpts=PTS-STARTPTS[piece'+i+']')
  const tags=segments.map((_,i)=>'[piece'+i+']').join('')
  lines.push(tags+(segments.length===1?'null':'concat=n='+segments.length+':v=1:a=0')+'[picture]')
  return {lines,last:'picture'}
 }
 const lines=[base];let last='base',i=0
 for(const t of tracks)for(const c of ordered(t)){
  const stack=build(c);stack.push('format=yuva420p')
  if(c.opacity!==1)stack.push('colorchannelmixer=aa='+c.opacity)
  const fadeIn=Math.max(c.fadeIn,c.transition)
  if(fadeIn)stack.push('fade=in:s=0:n='+fadeIn+':alpha=1')
  if(c.fadeOut)stack.push('fade=out:s='+(c.length-c.fadeOut)+':n='+c.fadeOut+':alpha=1')
  stack.push('setpts=PTS+'+c.start)
  const v='pic'+i,out='out'+i++
  lines.push(stack.join(',')+'['+v+']',
   '['+last+']['+v+']overlay=eof_action=pass:repeatlast=0:shortest=0:enable=gte(n\\,'+c.start+')*lt(n\\,'+end(c)+')['+out+']')
  last=out
 }
 return {lines,last}
}
export async function renderTimeline(project,job,doc,assets,request,{signal,onFrame,attempt,publish}){
 const frames=lengthOf(doc),duration=secondsAt(doc,frames),fps=fpsLabel(doc)
 check(frames>0,'Timeline chưa có clip.')
 const profile=request.output
 const plan=profile?outputPlan(doc,frames,profile):null
 const same=plan&&plan.width*doc.height===plan.height*doc.width
 const height=same?plan.height:request.preview?Math.min(360,doc.height):doc.height,width=Math.max(2,Math.round((doc.width/doc.height)*height/2)*2)
 const out=plan||{width,height,frames,fps:doc.fps,fpsRatio:ratioOf(doc),seconds:duration}
 const dir=timelineDir(project),prefix=dir+'/work/'+(attempt??job)
 mkdir(dir+'/work')
 const filter=prefix+'.txt',sub=prefix+'.ass',analysis=prefix+'-measure.txt',file=dir+'/exports/'+job+'.mp4'
 for(const a of assets.values()){
  signal.throwIfAborted()
  check(available(a)&&a.sha&&await sha256(a.path)===a.sha,'Media thiếu hoặc đã đổi: '+a.label)
 }
 const sources=[...assets.values()]
 check(sources.length<=120,'Mỗi lượt render hỗ trợ tối đa 120 tệp nguồn khác nhau.')
 const tail=['-f','lavfi','-i','anullsrc=r='+rate+':cl=stereo',...sources.flatMap(ffInput)]
 const inputs=['-f','lavfi','-i','color=black:s='+width+'x'+height+':r='+fps,...tail]
 const sourceMap=new Map(sources.map((a,i)=>[a.id,{...a,index:i+2}]))
 const soundSources=new Map(sources.map((a,i)=>[a.id,{...a,index:i+1}]))
 try{
  for(const p of [filter,sub,analysis])fs.rmSync(local(p),{force:true})
  const measured=await measurePlan(doc,soundSources,tail,analysis,{signal})
  const subtitles=request.burnSubtitles&&subtitleFile(sub,doc,out.width,out.height,request.language||doc.subtitle?.language)
  const picture=pictureLines(doc,sourceMap,width,height)
  const sound=mixGraph(doc,sourceMap,{silence:1,measured})
  const pipeline=['settb='+ratioOf(doc)[1]+'/'+ratioOf(doc)[0],'setpts=N','trim=end_frame='+frames]
  if(plan&&!same)pipeline.push(fit(out.width,out.height,profile.fit))
  const cadence=out.fpsRatio.join('/')
  if(plan&&cadence!==fps){
   // Bound both sides of the rate conversion. Audio stays on the original 48 kHz clock.
   pipeline.push('tpad=stop_mode=clone:stop_duration=1','fps=fps='+cadence+':round=near',
    'tpad=stop_mode=clone:stop_duration=1','trim=end_frame='+out.frames)
  }
  if(subtitles)pipeline.push('ass=filename='+subtitles)
  const f=[...picture.lines,'['+picture.last+']'+pipeline.join(',')+',format=yuv420p[vfinal]',...sound.lines]
  fs.writeFileSync(local(filter),f.join(';\n'),{flag:'wx'})
  const encoder=plan?await chooseEncoder(profile,out,signal):{
   args:['-c:v','libx264','-preset',request.preview?'ultrafast':'veryfast','-crf',request.preview?'25':'19']}
  return await atomic(file,async tmp=>{
   const result=await ffmpeg(['-v','error','-xerror',...inputs,'-filter_complex_script',filter,'-map','[vfinal]','-map','[afinal]',
   ...(plan&&cadence!==fps?['-fps_mode:v','passthrough','-enc_time_base:v',out.fpsRatio[1]+':'+out.fpsRatio[0]]:['-r',cadence,'-fps_mode:v','cfr']),
   ...(plan?[]:['-t',fixed(duration)]),
   '-pix_fmt','yuv420p','-threads','2',...encoder.args,
    '-video_track_timescale','120000','-c:a','aac','-b:a',plan?'192k':'128k','-movflags','+faststart',tmp],
    {signal,onFrame:n=>onFrame?.(n*frames/out.frames),timeout:plan?7200000:600000})
   check(result.frames===out.frames,'FFmpeg xuất sai số frame ('+result.frames+'/'+out.frames+').')
   const meta=await inspectVideo(tmp,{signal})
   check(meta.frames===out.frames&&Math.abs(meta.seconds-duration)<=1/out.fps+.011&&
    meta.width===out.width&&meta.height===out.height&&Math.abs(meta.fps-out.fps)<.02,
    'Bản render không khớp. Nhận '+meta.width+'×'+meta.height+', '+meta.fps+' fps, '+meta.frames+' frame, '+meta.seconds+
    ' giây. Yêu cầu '+out.width+'×'+out.height+', '+cadence+' fps, '+out.frames+' frame.')
   if(plan)check(meta.codec===profile.codec&&meta.audio?.startsWith('aac')&&meta.audio.includes('48000 Hz'),
    'Codec hình hoặc âm thanh không khớp cấu hình xuất.')
   return {file,meta,...out,audioSamples:unitsAt(doc,frames),burnSubtitles:!!subtitles,
    ...(plan?{encoder:encoder.name,fallback:encoder.fallback,sourceFrames:frames,sourceSeconds:duration,
     draft:!!(request.qcWarnings||request.missing),qcWarnings:request.qcWarnings}:{}),
    ...(doc.master?{before:measured,loudness:await measureAudio(tmp,{signal})}:{})}
  },{publish})
 }finally{for(const p of [filter,sub,analysis])fs.rmSync(local(p),{force:true})}
}
