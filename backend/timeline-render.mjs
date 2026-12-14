import fs from 'node:fs'
import {local,mkdir} from './storage.mjs'
import {check} from './errors.mjs'
import {ffmpeg,atomic,inspectVideo,sha256} from './video-media.mjs'
import {mediaDemux,timelineDir,available} from './timeline-media.mjs'
import {ordered,lengthOf,end} from '../timeline-model.mjs'

const fixed=n=>n.toFixed(8).replace(/0+$/,'').replace(/\.$/,'')
const assTime=(frames,fps)=>{
 const cs=Math.floor(frames*100/fps+1e-6), sec=Math.floor(cs/100)
 return Math.floor(sec/3600)+':'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
const assText=value=>value.replaceAll('\\','＼').replaceAll('{','｛').replaceAll('}','｝').replace(/\r?\n/g,'\\N')
function subtitleFile(path,doc,width,height){
 const all=[]
 for(const t of doc.tracks)if(t.kind==='subtitle'&&!t.hidden)for(const c of ordered(t)){
  all.push('Dialogue: 0,'+assTime(c.start,doc.fps)+','+assTime(end(c),doc.fps)+',Basic,,0,0,0,,'+assText(c.text))
 }
 if(!all.length)return null
 const size=Math.max(14,Math.round(height*.055))
 const data=['[Script Info]','ScriptType: v4.00+','PlayResX: '+width,'PlayResY: '+height,'WrapStyle: 0','',
  '[V4+ Styles]','Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
  'Style: Basic,Arial,'+size+',&H00FFFFFF,&H00FFFFFF,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,2,1,2,20,20,18,1',
  '','[Events]','Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',...all].join('\n')
 fs.writeFileSync(local(path),data,{flag:'wx'})
 return path
}
function fit(w,h,kind){
 const mode=kind==='crop'?'increase':'decrease'
 const size=w+':'+h
 return 'scale='+size+':force_original_aspect_ratio='+mode+':force_divisible_by=2,'+
  (kind==='crop'?'crop='+size:'pad='+size+':(ow-iw)/2:(oh-ih)/2')+',setsar=1'
}
export async function renderTimeline(project,job,doc,assets,request,{signal,onFrame}){
 const {fps}=doc,frames=lengthOf(doc),duration=frames/fps
 check(frames>0,'Timeline chưa có clip.')
 const height=request.preview?Math.min(360,doc.height):doc.height
 const width=Math.max(2,Math.round((doc.width/doc.height)*height/2)*2)
 const sampleRate=48000
 const dir=timelineDir(project),prefix=dir+'/work/'+job
 mkdir(dir+'/work')
 const filter=prefix+'.txt',sub=prefix+'.ass',file=dir+'/exports/'+job+'.mp4'
 for(const a of assets.values()){
  signal.throwIfAborted()
  check(available(a)&&a.sha&&await sha256(a.path)===a.sha,'Media thiếu hoặc đã đổi: '+a.label)
 }
 const sources=[...assets.values()]
 check(sources.length<=120,'Mỗi lượt render hỗ trợ tối đa 120 tệp nguồn khác nhau.')
 const inputs=['-f','lavfi','-i','color=black:s='+width+'x'+height+':r='+fps,
  '-f','lavfi','-i','anullsrc=r='+sampleRate+':cl=stereo']
 const sourceMap=new Map()
 for(const [i,a] of sources.entries()){
  const demux=mediaDemux(a)
  inputs.push('-protocol_whitelist','file','-format_whitelist',demux,...(a.kind==='image'?['-f',demux]:[]),'-max_pixels','16777216','-threads','2','-i',a.path)
  sourceMap.set(a.id,{...a,index:i+2})
 }
 const f=['[0:v]format=yuv420p,settb=1/'+fps+'[base]','[1:a]atrim=duration='+fixed(duration)+',asetpts=PTS-STARTPTS[silence]']
 let last='base',num=0
 const audio=['[silence]']
 for(const track of doc.tracks){
  if(track.hidden)continue
  const clips=ordered(track)
  for(const [i,c] of clips.entries()){
   const asset=sourceMap.get(c.source),number=num++
   if(track.kind==='video'){
    const chain=asset?['['+asset.index+':v]'+fit(width,height,c.fit)]:['color=0x252830:s='+width+'x'+height+':r='+fps];
    if(asset?.kind==='image')chain.push('loop=loop='+c.length+':size=1:start=0','setpts=N/('+fps+'*TB)')
    chain.push('fps='+fps,'trim=start_frame='+c.trim+':end_frame='+(c.trim+c.length),'settb=1/'+fps,'setpts=PTS-STARTPTS','format=yuva420p')
    if(!asset)chain.push("drawtext=text=MISSING SHOT:fontcolor=white:fontsize="+Math.max(12,Math.round(height*.06))+":x=(w-tw)/2:y=(h-th)/2")
    if(c.opacity!==1)chain.push('colorchannelmixer=aa='+c.opacity)
    const fadeIn=Math.max(c.fadeIn,c.transition)
    if(fadeIn)chain.push('fade=in:s=0:n='+fadeIn+':alpha=1')
    if(c.fadeOut)chain.push('fade=out:s='+(c.length-c.fadeOut)+':n='+c.fadeOut+':alpha=1')
    chain.push('setpts=PTS+'+c.start)
    const v='video'+number,out='out'+number
    f.push(chain.join(',')+'['+v+']')
    f.push('['+last+']['+v+']overlay=eof_action=pass:repeatlast=0:shortest=0:enable=gte(n\\,'+c.start+')*lt(n\\,'+end(c)+')['+out+']')
    last=out
   }
   if(asset?.audio&&!c.muted&&!track.muted&&(track.kind==='audio'||track.kind==='video')){
    const delay=Math.round(c.start/fps*sampleRate)
    const af=['['+asset.index+':a:0]aresample='+sampleRate,'aformat=sample_rates='+sampleRate+':channel_layouts=stereo',
     'atrim=start_sample='+Math.round(c.trim/fps*sampleRate)+':end_sample='+Math.round((c.trim+c.length)/fps*sampleRate),
     'asetpts=PTS-STARTPTS','volume='+c.volume]
    const aIn=Math.max(c.fadeIn,c.transition),aOut=Math.max(c.fadeOut,clips[i+1]?.transition||0)
    if(aIn)af.push('afade=t=in:st=0:d='+fixed(aIn/fps))
    if(aOut)af.push('afade=t=out:st='+fixed((c.length-aOut)/fps)+':d='+fixed(aOut/fps))
    af.push('adelay='+delay+'S:all=1')
    const key='a'+number
    f.push(af.join(',')+'['+key+']');audio.push('['+key+']')
   }
  }
 }
 try{
  // Claim owner is unique; leftover private work files from an interrupted attempt are replaceable.
  for(const path of [filter,sub])fs.rmSync(local(path),{force:true})
  const subtitles=request.burnSubtitles&&subtitleFile(sub,doc,width,height)
  f.push('['+last+']'+(subtitles?'ass=filename='+subtitles+',':'')+'trim=end_frame='+frames+',format=yuv420p[vfinal]')
  f.push(audio.join('')+'amix=inputs='+audio.length+':duration=first:normalize=0,alimiter=limit=0.97:level=0:latency=1,atrim=duration='+fixed(duration)+'[afinal]')
  fs.writeFileSync(local(filter),f.join(';\n'),{flag:'wx'})
  return await atomic(file,async tmp=>{
   const result=await ffmpeg(['-v','error','-xerror',...inputs,'-filter_complex_script',filter,'-map','[vfinal]','-map','[afinal]',
    '-r',String(fps),'-fps_mode','cfr','-t',fixed(duration),'-pix_fmt','yuv420p','-threads','2','-c:v','libx264','-preset',
    request.preview?'ultrafast':'veryfast','-crf',request.preview?'25':'19','-video_track_timescale','120000','-c:a','aac','-b:a','128k',
    '-movflags','+faststart',tmp],{signal,onFrame})
   check(result.frames===frames,'FFmpeg xuất sai số frame.')
   const meta=await inspectVideo(tmp,{signal})
   check(meta.frames===frames&&Math.abs(meta.seconds-duration)<=1/fps+.011&&meta.width===width&&meta.height===height&&Math.abs(meta.fps-fps)<.02,
    'Bản render không khớp thời lượng, kích thước hoặc FPS.')
   return {file,meta,frames,fps,width,height,seconds:duration,burnSubtitles:!!subtitles}
  })
 }finally{for(const path of [filter,sub])fs.rmSync(local(path),{force:true})}
}
