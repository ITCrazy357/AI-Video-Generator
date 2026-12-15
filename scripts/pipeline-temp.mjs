import fs from 'node:fs/promises'
import path from 'node:path'

const pattern=/\.[a-f0-9-]{36}\.part\.[a-z0-9]{2,5}$/i
const dayMs=24*60*60*1000
const [workspace,option]=process.argv.slice(2)
if(!workspace||option&&option!=='--quarantine')
 throw Error('node scripts/pipeline-temp.mjs KH_HOME [--quarantine]')
const root=await fs.realpath(workspace)
const source=path.join(root,'storage')
const storage=await fs.realpath(source)
if(path.relative(source,storage)!=='')throw Error('Kho media là liên kết ngoài hoặc junction.')
const destinations=[]
const folders=[storage]
while(folders.length){
 const dir=await fs.opendir(folders.pop())
 for await(const entry of dir){
  const file=path.join(entry.parentPath,entry.name)
  if(entry.isDirectory()){folders.push(file);continue}
  if(!entry.isFile()||!pattern.test(entry.name))continue
  const stat=await fs.lstat(file)
  if(stat.isFile()&&Date.now()-stat.mtimeMs>dayMs)destinations.push({file,bytes:stat.size,mtime:stat.mtimeMs})
 }
}
let target=null
if(option&&destinations.length){
 target=path.join(root,'pipeline-recovered-'+crypto.randomUUID())
 await fs.mkdir(target)
 for(const entry of destinations){
  const from=await fs.realpath(entry.file),relative=path.relative(storage,from)
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||!pattern.test(path.basename(from)))
   throw Error('Đường dẫn tạm nằm ngoài kho.')
  const state=await fs.lstat(from)
  if(!state.isFile()||state.mtimeMs!==entry.mtime||state.size!==entry.bytes)continue
  const output=path.join(target,relative)
  await fs.mkdir(path.dirname(output),{recursive:true})
  await fs.rename(from,output)
  entry.quarantined=true
 }
}
console.log(JSON.stringify({mode:option?'quarantine':'dry-run',target,files:destinations.map(x=>({...x,file:path.relative(storage,x.file)}))},null,2))
