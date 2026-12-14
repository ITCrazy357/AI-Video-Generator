import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {home,ff,hasFF} from './config.mjs'
import {check} from './errors.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
export const hash=x=>createHash('sha256').update(x).digest('hex')
export const clip=/^(demo\/[123]|output\/[a-f0-9-]{36}|storage\/[a-f0-9-]{36}\/(videos|exports)\/[a-f0-9-]{36})\.mp4$/
export function local(rel){
 let cur=home
 for(const part of rel.split('/')){
  check(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part)&&!part.endsWith('.'),'Đường dẫn không hợp lệ.')
  cur=path.join(cur,part)
  const stat=fs.lstatSync(cur,{throwIfNoEntry:false})
  check(!stat?.isSymbolicLink(),'Không hỗ trợ liên kết ngoài kho.')
 }
 return cur
}
export function mkdir(rel){fs.mkdirSync(local(rel),{recursive:true})}
export function dirs(id){
 for(const name of ['scripts','scenes','images','references','videos','audio','subtitles','exports','backups'])mkdir('storage/'+id+'/'+name)
}
export function exists(file){return !!file&&clip.test(file)&&fs.statSync(local(file),{throwIfNoEntry:false})?.size>0}
export function digest(file){
 const h=createHash('sha256'),fd=fs.openSync(local(file),'r'),buf=Buffer.alloc(1024*1024)
 try{let n;while((n=fs.readSync(fd,buf)))h.update(buf.subarray(0,n));return h.digest('hex')}
 finally{fs.closeSync(fd)}
}
export function target(id,kind='videos'){return 'storage/'+id+'/'+kind+'/'+randomUUID()+'.mp4'}
export function copy(from,to){fs.copyFileSync(local(from),local(to),fs.constants.COPYFILE_EXCL)}
export async function join(p){
 check(hasFF,'Chưa tìm thấy FFmpeg.')
 check(p.shots.length&&p.shots.every(s=>exists(s.file)),'Còn cảnh thiếu video.')
 const file=target(p.id,'exports'),list=randomUUID()+'.txt'
 fs.writeFileSync(local(list),p.shots.map(s=>"file '"+s.file+"'").join('\n')+'\n',{flag:'wx'})
 try{
  await promisify(execFile)(ff,['-v','error','-nostdin','-f','concat','-safe','1','-i',list,...(p.audio?[]:['-an']),'-c','copy','-movflags','+faststart',file],{cwd:home,windowsHide:true,timeout:120000})
  return file
 }catch{check(false,'FFmpeg ghép thất bại. Kiểm tra định dạng clip.')}
 finally{fs.unlinkSync(local(list))}
}
