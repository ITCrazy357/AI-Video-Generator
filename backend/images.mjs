import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {randomUUID as uid} from 'node:crypto'
import {ff} from './config.mjs'
import {hash,local,digest,copy} from './storage.mjs'
import {one,all,run} from './database.mjs'
import {asset} from './repository.mjs'
import {check} from './errors.mjs'

const query='SELECT r.image,r.seq,r.mime,r.width,r.height,r.bytes,r.sha,a.path FROM reference_images r JOIN assets a ON a.id=r.asset WHERE r.project=?'
const safe=/^storage\/[a-f0-9-]{36}\/references\/[a-f0-9-]{36}\.(png|jpeg|webp)$/
export function validImage(row){
 try{return safe.test(row.path)&&fs.statSync(local(row.path)).size===row.bytes&&digest(row.path)===row.sha}catch{return false}
}
export async function images(id,seq=Number.MAX_SAFE_INTEGER){
 return await all(query+' AND r.seq<=?',id,seq)
}
export async function serveImage(path,res){
 const [,id,image,...extra]=path.split('/')
 const row=id&&image&&!extra.length&&await one(query+' AND r.image=?',id,image)
 if(!row||!validImage(row)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':row.mime,'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'})
 fs.createReadStream(local(row.path)).on('error',()=>res.destroy()).pipe(res)
}
export function decode({name,data}){
 check(typeof data==='string'&&data.length<=11184812&&typeof name==='string','Ảnh tối đa 8 MiB.')
 const buf=Buffer.from(data,'base64')
 check(buf.length<=8388608&&buf.length>16,'Kích thước ảnh không hợp lệ.')
 const ext=buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':
 buf.readUInt16BE()===65496?'jpeg':buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'?'webp':null
 check(ext&&name.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')===ext,'Tên tệp và nội dung phải cùng định dạng PNG, JPEG hoặc WEBP.')
 // Force a single raster decoder and pipe input. No paths or external protocols.
 const out=spawnSync(ff,['-hide_banner','-nostdin','-xerror','-err_detect','explode','-f','image2pipe','-c:v',ext==='jpeg'?'mjpeg':ext,'-max_pixels','16777216','-noautorotate','-i','pipe:0','-vf','showinfo','-frames:v','1','-f','null','-'],{input:buf,windowsHide:true,timeout:8000})
 const m=/showinfo[^\n]* s:(\d+)x(\d+)/.exec(String(out.stderr))
 check(out.status===0&&m&&+m[1]<=8192&&+m[2]<=8192,'Ảnh lỗi hoặc vượt 8192 px mỗi cạnh, 16 MP. Cần FFmpeg.')
 return {image:uid(),mime:'image/'+ext,width:+m[1],height:+m[2],bytes:buf.length,sha:hash(buf),buf}
}
export async function writeImage(id,row,source){
 const path='storage/'+id+'/references/'+uid()+'.'+row.mime.split('/')[1]
 check(safe.test(path))
 if(source)copy(source,path)
 else fs.writeFileSync(local(path),row.buf,{flag:'wx'})
 check(validImage({...row,path}),'Ảnh sao chép không khớp.')
 await run('INSERT INTO reference_images VALUES(?,?,?,?,?,?,?,?,?)',id,row.image,await asset(id,path),row.seq,row.mime,row.width,row.height,row.bytes,row.sha)
}
export async function bundle(id,seq=Number.MAX_SAFE_INTEGER,dir){
 const versions=await all('SELECT seq,created,changed,doc FROM library_versions WHERE project=? AND seq<=? ORDER BY seq',id,seq)
 const files=await images(id,seq)
 if(dir)files.forEach((f,i)=>{
  check(validImage(f),'Ảnh tham chiếu thiếu hoặc hỏng.')
  copy(f.path,dir+'/ref-'+i)
  check(digest(dir+'/ref-'+i)===f.sha)
 })
 return {versions,files}
}
export async function restoreLibrary(data,id,dir){
 if(!data)return
 if(id)for(const r of data.versions)await run('INSERT INTO library_versions VALUES(?,?,?,?,?)',id,r.seq,r.created,r.changed,r.doc)
 for(const [i,r] of data.files.entries()){
  const source=dir?dir+'/ref-'+i:r.path
  check(safe.test(r.path)&&fs.existsSync(local(source))&&digest(source)===r.sha,'Ảnh tham chiếu thiếu hoặc sai SHA-256.')
  if(id)await writeImage(id,r,source)
 }
}
