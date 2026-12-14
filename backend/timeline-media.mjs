import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {all,one,run,now} from './database.mjs'
import {read} from './repository.mjs'
import {check,PublicError} from './errors.mjs'
import {local} from './storage.mjs'
import {upload,fileOK,sha256,ffmpeg,uuid} from './video-media.mjs'

export const timelineDir=id=>'storage/'+id+'/timeline'
export const timelineFile=/^storage\/[a-f0-9-]{36}\/timeline\/(?:(?:media\/[a-f0-9-]{36}\.(?:wav|mp3|m4a|aac|flac|ogg|png|jpg|jpeg|webp))|(?:sources\/[a-f0-9-]{36}\.(?:wav|mp3|m4a|aac|flac|ogg|webm|mp4|mov|mkv|avi))|(?:exports\/[a-f0-9-]{36}(?:-(?:original|dialogue|narration|dubbing|music|sfx|ambient))?\.(?:mp4|wav)))$/
export const timelineFileOK=file=>timelineFile.test(file||'')&&fs.statSync(local(file),{throwIfNoEntry:false})?.size>0
const videoExtensions=['mp4','webm','mov','mkv','avi']
const audioExtensions=['wav','mp3','m4a','aac','flac','ogg']
const imageExtensions=['png','jpg','jpeg','webp']
const audioFormats='wav,mp3,mov,aac,flac,ogg'
const imageDemux={jpg:'jpeg_pipe',jpeg:'jpeg_pipe',png:'png_pipe',webp:'webp_pipe'}
export function isVideoUpload(req){
 let name=''
 try{name=decodeURIComponent(req.headers['x-file-name']||'')}catch{}
 return videoExtensions.includes(name.split('.').at(-1).toLowerCase())
}
export const listSources=async (project,board,version)=>{
 const takes=await all(`SELECT id,board,version,shot,doc,selected FROM video_versions WHERE project=? AND archived=0
 ORDER BY selected DESC,created DESC LIMIT 1000`,project)
 const imports=await all('SELECT id,name,file,meta FROM video_imports WHERE project=? ORDER BY created DESC LIMIT 500',project)
 const media=await all('SELECT id,name,kind,file,doc FROM timeline_media WHERE project=? ORDER BY created DESC LIMIT 500',project)
 const takeCard=row=>{
  const t=JSON.parse(row.doc)
  return {id:row.id,origin:'take',kind:'video',board:row.board,version:row.version,shot:row.shot,selected:!!row.selected,
   label:'Take '+row.id.slice(0,8)+(row.selected?' · chính':''),path:t.trimmed,thumb:t.thumbnail,...t.processed}
 }
 return [...takes.filter(t=>!board||t.board===board&&t.version===version).map(takeCard),
  ...imports.map(r=>({id:r.id,kind:'video',origin:'import',label:r.name,path:r.file,...JSON.parse(r.meta)})),
  ...media.map(r=>({id:r.id,kind:r.kind,origin:'timeline',label:r.name,path:r.file,...JSON.parse(r.doc)}))]
}
export async function getSource(project,id){
 if(!uuid(id))return null
 const r=await one('SELECT * FROM video_versions WHERE project=? AND id=?',project,id)
 if(r){
  const d=JSON.parse(r.doc)
  return {id,origin:'take',kind:'video',shot:r.shot,board:r.board,version:r.version,selected:!!r.selected,archived:!!r.archived,
   label:'Take '+id.slice(0,8),path:d.trimmed,thumb:d.thumbnail,...d.processed}
 }
 const imported=await one('SELECT * FROM video_imports WHERE project=? AND id=?',project,id)
 if(imported)return {id,origin:'import',kind:'video',label:imported.name,path:imported.file,...JSON.parse(imported.meta)}
 const own=await one('SELECT * FROM timeline_media WHERE project=? AND id=?',project,id)
 if(own)return {id,kind:own.kind,origin:'timeline',label:own.name,path:own.file,...JSON.parse(own.doc)}
 return null
}
export const available=asset=>!!asset&&!asset.archived&&(timelineFileOK(asset.path)||fileOK(asset.path))
export const sourceFrames=(s,fps)=>{
 if(s.kind==='image')return Infinity
 if(s.frames&&s.fps)return Math.round(s.frames*fps/s.fps)
 return Math.round(s.seconds*fps)
}
export async function receiveTimeline(id,req){
 check((await read(id)).status==='ACTIVE','Dự án chưa hoạt động.')
 let name
 try{name=decodeURIComponent(req.headers['x-file-name']||'')}catch{throw new PublicError('Tên tệp không hợp lệ.')}
 check(name.length>0&&name.length<=250&&!/[\\/\x00-\x1f]/.test(name),'Tên tệp không hợp lệ.')
 const ext=name.split('.').at(-1).toLowerCase(),isImage=imageExtensions.includes(ext)
 check(isImage||audioExtensions.includes(ext),'Chọn WAV, MP3, M4A, AAC, FLAC, OGG, PNG, JPEG hoặc WebP.')
 const max=isImage?8388608:100*1024*1024
 check(!req.headers['content-length']||+req.headers['content-length']<=max,'Tệp vượt giới hạn.',413)
 const key=randomUUID(),file=timelineDir(id)+'/media/'+key+'.'+ext
 const browserType={m4a:'audio/mp4',wav:'audio/wav',mp3:'audio/mpeg',aac:'audio/aac',ogg:'audio/ogg',flac:'audio/flac',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}[ext]
 try{
  await upload(req,file,max)
  const {log}=await ffmpeg(['-v','info','-xerror','-protocol_whitelist','file','-format_whitelist',isImage?imageDemux[ext]:audioFormats,
   ...(isImage?['-f',imageDemux[ext]]:[]),'-max_pixels','16777216','-threads','2','-i',file,'-map',isImage?'0:v:0':'0:a:0',
   ...(isImage?['-frames:v','1']:[]),'-f','null','-'],{timeout:120000})
  const source=log.split('Stream mapping:')[0]
  const dimensions=/Video: [^\r\n]+?, (\d+)x(\d+)/.exec(source)
  const duration=/Duration: (\d+):(\d+):([\d.]+)/.exec(source)
  const seconds=duration?+duration[1]*3600+ +duration[2]*60+ +duration[3]:null
  check(isImage?dimensions:seconds>0,'Không đọc được hình hoặc âm thanh.')
  const meta={bytes:fs.statSync(local(file)).size,sha:await sha256(file),type:browserType,audio:!isImage,seconds:isImage?null:seconds,
   ...(dimensions?{width:+dimensions[1],height:+dimensions[2]}:{})}
  check((await read(id)).status==='ACTIVE','Dự án đã đổi.')
  await run('INSERT INTO timeline_media VALUES(?,?,?,?,?,?,?)',key,id,isImage?'image':'audio',name,file,JSON.stringify(meta),now())
  return {id:key,kind:isImage?'image':'audio',label:name,path:file,...meta}
 }catch(e){
  fs.rmSync(local(file),{force:true});throw new PublicError(e.message||'Tệp không giải mã được.')
 }
}
export function mediaDemux(asset){
 if(asset.kind==='image')return imageDemux[asset.path.split('.').at(-1)]
 if(asset.kind==='audio')return audioFormats
 return 'mov,matroska,webm,avi'
}
