import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {randomUUID as uid} from 'node:crypto'
import {config,home} from '../config.mjs'
import {check,PublicError} from '../errors.mjs'
import {local,mkdir,copy} from '../storage.mjs'
import {getSource,available,sourceFrames,mediaDemux,timelineDir} from '../timeline-media.mjs'
import {ffmpeg,atomic,directory,sha256,inspectVideo} from '../video-media.mjs'
import {storeImport} from '../video-production.mjs'
import {audioSlot,registerAudio} from '../audio-media.mjs'
import {zip} from '../video-package.mjs'
import {timeline} from '../timeline.mjs'
import {clip,defaults,track} from '../../shared/timeline-model.mjs'
import {baseMix} from '../../shared/audio-model.mjs'
import {shotsOf,readings,ready,captions,lengthFrames} from '../../shared/story.mjs'

const execute=promisify(execFile)
export async function checkedMedia(project,id,kind,verify=true){
 const m=await getSource(project,id)
 check(available(m)&&m.kind===kind&&m.path.startsWith('storage/'+project+'/'),'Tệp thiếu, sai loại hoặc khác dự án.')
 if(verify)check(await sha256(m.path)===m.sha,'Tệp đã thay đổi sau khi nhập. Hãy nhập lại.')
 return m
}
export async function probeSeconds(file){
 try{
  const {stdout}=await execute(config.ffprobe,['-v','error','-protocol_whitelist','file','-select_streams','a:0',
   '-show_entries','stream=duration','-of','default=nw=1:nk=1',file],{cwd:home,timeout:30000,windowsHide:true})
  if(+stdout>0)return +stdout
 }catch{}
 throw new PublicError('Không đo được tiếng. Kiểm tra tệp và FFprobe.')
}
const size=story=>story.ratio==='9:16'?[720,1280]:[1280,720]
const input=m=>['-protocol_whitelist','file','-format_whitelist',mediaDemux(m),'-threads','2','-i',m.path]
const encoder=['-threads','2','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart']
export async function still(p,s,q){
 const m=await checkedMedia(p.id,s.image,'image')
 check(s.accepted,'Duyệt ảnh trước khi dựng.')
 const [w,h]=size(p.story)
 return audioSlot(()=>storeImport(p.id,'FFmpeg từ ảnh '+s.id.slice(0,8)+'.mp4','mp4',file=>
  ffmpeg(['-v','error','-xerror',...input(m),'-vf',
   'loop=loop='+q.frames+':size=1:start=0,setpts=N/(24*TB),fps=24,scale='+w+':'+h+':force_original_aspect_ratio=decrease,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2,setsar=1',
   '-frames:v',String(q.frames),'-an',...encoder,file])))
}
async function cleanClip(id,m,keep){
 const file=directory(id)+'/exports/'+uid()+'.mp4'
 await atomic(file,async tmp=>{
  await ffmpeg(['-v','error','-xerror',...input(m),'-map','0:v:0',...(keep?['-map','0:a:0?','-c:a','aac']:['-an']),
   '-map_metadata','-1','-sn','-dn',...(m.codec==='h264'?['-c:v','copy']:encoder),tmp])
  const info=await inspectVideo(tmp)
  check(info.frames===m.frames&&!!info.audio===!!(keep&&m.audio),'Clip giao không khớp nguồn.')
 })
 return file
}
export function partition(entries,limit=240*1024*1024){
 const parts=[[]]
 let used=22
 for(const e of entries){
  const bytes=(e.file?fs.statSync(local(e.file)).size:Buffer.byteLength(e.text))+76+2*Buffer.byteLength(e.name)
  if(bytes+22>limit)return null
  if(used+bytes>limit){parts.push([]);used=22}
  parts.at(-1).push(e)
  used+=bytes
 }
 return parts
}
export async function capcut(p,only){
 const {id,story:d}=p,entries=[],missing=[],csv=['order,scene,shot,file,in_s,out_s,used_s']
 // Scope reuse to this export. Each occurrence keeps its own name and CSV position.
 const cleaned=new Map()
 const text=(name,text)=>entries.push({name,text})
 const media=async (base,key,kind)=>{
  const m=await checkedMedia(id,key,kind)
  entries.push({name:base+'.'+m.path.split('.').at(-1),file:m.path})
 }
 let at=0
 for(const [n,{scene:s,shot:q,i,j,stem}] of shotsOf(d).entries()){
  if(only&&q.id!==only)continue
  const file='01-clips/'+stem+'.mp4'
  if(ready(q)){
   let result=cleaned.get(q.video)
   if(!result){
    const m=await checkedMedia(id,q.video,'video')
    result=await cleanClip(id,m,d.keep)
    cleaned.set(q.video,result)
   }
   if(only)return {file:result,name:stem+'.mp4'}
   entries.push({name:file,file:result})
  }else missing.push(stem)
  csv.push([n+1,s.id,q.id,ready(q)?file:'',(at/24).toFixed(4),((at+q.frames)/24).toFixed(4),(q.frames/24).toFixed(4)].join(','))
  at+=q.frames
  if(!j&&s.accepted)await media('02-hinh-anh/'+String(i+1).padStart(3,'0'),s.image,'image')
 }
 check(!only,'Hãy duyệt clip trước khi tải.')
 for(const [i,key] of d.voices.entries())await media('03-am-thanh/giong-'+String(i+1).padStart(3,'0'),key,'audio')
 if(d.music)await media('03-am-thanh/nhac',d.music,'audio')
 let srt
 try{srt=captions(d).srt}catch(e){throw new PublicError(e.message)}
 if(srt)text('04-phu-de/phu-de.srt',srt)
 for(const [name,value] of Object.entries(readings(d)))text('05-noi-dung/'+name,value)
 text('05-noi-dung/thu-tu-canh.csv','\ufeff'+csv.join('\r\n'))
 text('HUONG-DAN.txt',['Giải nén tất cả các phần vào cùng thư mục. Nhập clip vào CapCut theo tên, cắt theo CSV rồi thêm tiếng và SRT.',
  d.subtitles?'Mốc phụ đề do người dùng nhập.':'Mốc phụ đề ước lượng theo cảnh.',
  missing.length?'Chưa đủ cảnh · thiếu '+missing.join(', '):'Đủ clip đã duyệt.',
  'Danh sách toàn bộ tư liệu',...entries.map(e=>e.name)].join('\r\n'))
 const parts=partition(entries,config.features.portfolioGuest?24*1024*1024:undefined)
 if(config.features.portfolioGuest)check(parts?.length===1,'Gói vượt 24 MiB. Hãy tải riêng từng clip.',413)
 const base='storage/'+id+'/pipeline/'+uid()
 if(!parts){
  // A single media file cannot fit a ZIP. Use only generated relative names.
  for(const e of entries){
   const path=base+'/'+e.name
   mkdir(path.slice(0,path.lastIndexOf('/')))
   if(e.file)copy(e.file,path)
   else fs.writeFileSync(local(path),e.text,{flag:'wx'})
   if(e.file)check(await sha256(path)===await sha256(e.file),'Lỗi sao chép tư liệu.')
  }
  return {folder:base,missing}
 }
 const files=[]
 for(const part of parts){
  const file=base+'/'+uid()+'.zip'
  await zip(file,part)
  files.push(file)
 }
 return {files,missing}
}

// Assemble whole WAV sources in order. Only the last fraction of a frame is padded.
async function voiceTrack(id,voices){
 const files=[]
 let samples=0
 for(const key of voices){
  const m=await checkedMedia(id,key,'audio')
  check(m.samples48&&Math.abs(await probeSeconds(m.path)-m.samples48/48000)<.001,'Giọng cần được nhập qua mục Lồng tiếng.')
  samples+=m.samples48
  files.push(m)
 }
 const frames=Math.ceil(samples/2000)
 check(frames<=7200*24,'Tổng lời đọc vượt hai giờ.')
 if(files.length===1&&frames*2000===samples)return {id:files[0].id,frames}
 const output=timelineDir(id)+'/media/'+uid()+'.wav'
 const graph=files.map((_,i)=>'['+i+':a:0]').join('')+'concat=n='+files.length+':v=0:a=1,apad=whole_len='+frames*2000+'[voice]'
 await atomic(output,tmp=>ffmpeg(['-v','error','-xerror',...files.flatMap(input),'-filter_complex',graph,
  '-map','[voice]','-ar','48000','-ac','2','-c:a','pcm_s16le',tmp]))
 const saved=await registerAudio(id,'Lời đọc đã ghép',output,{origin:'imported'})
 check(saved.samples48===frames*2000,'Độ dài bản ghép không khớp.')
 return {id:saved.id,frames}
}
export async function assembleStory(p,hold){
 const {id,story:d}=p
 check(shotsOf(d).every(x=>ready(x.shot)),'Còn clip cần duyệt.')
 const doc=defaults(p.title.slice(0,160),24,...size(d))
 doc.master={...baseMix,duck:d.duck}
 const [video,voice,capture]=doc.tracks
 let cursor=0
 for(const {shot:q,stem} of shotsOf(d)){
  let m=await checkedMedia(id,q.video,'video')
  const gap=q.frames-sourceFrames(m,24)
  if(gap>0){
   check(hold&&gap<=48,'Clip '+stem+' ngắn hơn mốc dựng. Có thể giữ khung cuối tối đa 2 giây mỗi clip.')
   const result=await storeImport(id,'Giữ khung '+stem+'.mp4','mp4',file=>ffmpeg(['-v','error',...input(m),
    '-vf','fps=24,tpad=stop_mode=clone:stop_duration=2.1','-t',String(q.frames/24),...encoder,file]))
   m=await checkedMedia(id,result.id,'video')
  }
  video.clips.push(clip('video',cursor,q.frames,{label:stem,shot:q.id,source:m.id,muted:!d.keep}))
  cursor+=q.frames
 }
 if(!d.silent){
  check(d.voices.length&&d.confirmed,'Nhập và xác nhận thứ tự giọng hoặc chọn xuất không lời.')
  const joined=await voiceTrack(id,d.voices)
  check(joined.frames<=cursor,'Giọng dài hơn hình. Hãy khớp lại thời lượng trước khi xuất.')
  voice.mixer={role:'narration',gainDb:0,pan:0,solo:false}
  voice.clips.push(clip('audio',0,joined.frames,{source:joined.id,label:'Lời đọc'}))
 }
 if(d.music){
  const music=await checkedMedia(id,d.music,'audio')
  const bed=track('audio','Nhạc nền')
  bed.mixer={role:'music',gainDb:d.gain,pan:0,solo:false}
  const loop=music.seconds<cursor/24&&music.seconds<=60
  bed.clips.push(clip('audio',0,loop?cursor:Math.min(cursor,Math.floor(music.seconds*24)),{source:d.music,mix:{loop}}))
  doc.tracks.push(bed)
 }
 try{capture.clips=captions(d).clips}catch(e){throw new PublicError(e.message)}
 check(capture.clips.every(c=>c.start+c.length<=cursor),'Phụ đề vượt phần hình. Sửa mốc trước khi dựng.')
 check(cursor===lengthFrames(d),'Thời lượng không khớp.')
 const seq=await timeline({op:'create',id,title:doc.title})
 const saved=await timeline({op:'save',id,sequence:seq.id,revision:seq.revision,doc})
 return {sequence:seq.id,sequenceRevision:saved.revision}
}
