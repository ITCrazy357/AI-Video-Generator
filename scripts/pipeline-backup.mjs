import fs from 'node:fs'
import {createHash} from 'node:crypto'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {backup,DatabaseSync} from 'node:sqlite'

const paths=['data/khung.sqlite','storage','demo']
const manifestName='pipeline-backup.json'
const sha=async file=>{
 const hash=createHash('sha256')
 for await(const block of fs.createReadStream(file))hash.update(block)
 return hash.digest('hex')
}
function sibling(source,target){
 const root=fs.realpathSync(source)
 const destination=path.join(fs.realpathSync(path.dirname(path.resolve(target))),path.basename(target))
 const different=path.relative(root,destination)
 if(!different||!different.startsWith('..'+path.sep)&&!path.isAbsolute(different))throw Error('Chọn thư mục mới bên ngoài nguồn.')
 fs.mkdirSync(destination)
 return destination
}
function *walk(root,relative){
 const item=fs.lstatSync(path.join(root,relative),{throwIfNoEntry:false})
 if(!item)return
 if(item.isSymbolicLink())throw Error('Không sao lưu liên kết tệp.')
 if(item.isFile())yield relative
 else if(item.isDirectory())for(const name of fs.readdirSync(path.join(root,relative)).sort()){
  yield* walk(root,relative+'/'+name)
 }
}
function inspect(file){
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('SQLite không đạt kiểm tra toàn vẹn.')
  return db.prepare('SELECT id,state,revision,(SELECT count(*) FROM pipeline_stages WHERE run_id=pipeline_runs.id) AS stages FROM pipeline_runs ORDER BY id').all()
 }finally{db.close()}
}
export async function capture(home,target){
 const destination=sibling(home,target),files=[]
 const database=paths[0]
 fs.mkdirSync(path.join(destination,'data'))
 const source=new DatabaseSync(path.join(home,database),{readOnly:true})
 try{await backup(source,path.join(destination,database))}finally{source.close()}
 files.push({name:database,sha:await sha(path.join(destination,database))})
 for(const dir of paths.slice(1))for(const name of walk(home,dir)){
  const original=path.join(home,name),output=path.join(destination,name)
  const before=await sha(original)
  fs.mkdirSync(path.dirname(output),{recursive:true})
  fs.copyFileSync(original,output,fs.constants.COPYFILE_EXCL)
  if(await sha(output)!==before||await sha(original)!==before)throw Error('Media đã đổi khi sao lưu. Hãy dừng ứng dụng và thử với thư mục mới.')
  files.push({name,sha:before})
 }
 const runs=inspect(path.join(destination,database))
 fs.writeFileSync(path.join(destination,manifestName),JSON.stringify({version:1,files,runs},null,2),{flag:'wx'})
 return {files:files.length,runs}
}
export async function restoreBackup(source,target){
 const {version,files,runs}=JSON.parse(fs.readFileSync(path.join(source,manifestName),'utf8'))
 if(version!==1||!Array.isArray(files)||new Set(files.map(x=>x.name)).size!==files.length||
  !files.some(x=>x.name===paths[0]))throw Error('Manifest không hợp lệ.')
 for(const {name,sha:expected} of files){
  if(typeof name!=='string'||!/^[a-f0-9]{64}$/.test(expected)||name.includes('\\')||name.split('/').some(x=>!x||x==='.'||x==='..'||x.includes(':'))||
   !(name===paths[0]||/^(storage|demo)\//.test(name)))throw Error('Đường dẫn manifest không hợp lệ.')
  const file=path.join(source,name),relative=path.relative(fs.realpathSync(source),fs.realpathSync(file))
  if(relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||await sha(file)!==expected)throw Error('Checksum bản sao không khớp.')
 }
 const destination=sibling(source,target)
 for(const {name,sha:expected} of files){
  const output=path.join(destination,name)
  fs.mkdirSync(path.dirname(output),{recursive:true})
  fs.copyFileSync(path.join(source,name),output,fs.constants.COPYFILE_EXCL)
  if(await sha(output)!==expected)throw Error('Checksum bản phục hồi không khớp.')
 }
 const actual=inspect(path.join(destination,paths[0]))
 if(JSON.stringify(actual)!==JSON.stringify(runs))throw Error('Trạng thái lần chạy sau khôi phục không khớp.')
 return {files:files.length,runs:actual}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [op,source,target]=process.argv.slice(2)
 if(!source||!target||!['capture','restore'].includes(op))throw Error('node scripts/pipeline-backup.mjs capture|restore SOURCE DESTINATION')
 console.log(JSON.stringify(await (op==='capture'?capture:restoreBackup)(source,target),null,2))
}
