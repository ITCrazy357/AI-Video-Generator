import fs from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {all,one,run} from './database.mjs'
import {local,mkdir,copy,digest} from './storage.mjs'
import {check} from './errors.mjs'
import {directory,productionFile,fileOK} from './video-media.mjs'
import {pack,unpack} from './video-queue.mjs'

export async function packProduction(project,folder){
 const batches=(await all('SELECT * FROM generation_batches WHERE project=?',project)).map(b=>({...b,snapshot:Buffer.from(b.snapshot).toString('base64')}))
 const jobs=await all('SELECT * FROM generation_jobs WHERE project=? AND batch IS NOT NULL',project)
 const attempts=await all('SELECT a.* FROM generation_attempts a JOIN generation_jobs j ON a.job=j.id WHERE j.project=? AND j.batch IS NOT NULL',project)
 const takes=await all('SELECT * FROM video_versions WHERE project=?',project)
 const imports=await all('SELECT * FROM video_imports WHERE project=?',project)
 const prefs=(await one('SELECT doc FROM production_preferences WHERE project=?',project))?.doc
 const usage=await all('SELECT u.* FROM usage_logs u JOIN generation_jobs j ON j.id=u.job WHERE j.project=? AND j.batch IS NOT NULL',project)
 const paths=new Set(imports.map(x=>x.file))
 for(const t of takes){
  const d=JSON.parse(t.doc)
  for(const name of ['original','trimmed','first','last','thumbnail'])paths.add(d[name])
  const proxy=d.trimmed.replace(/trimmed\.mp4$/,'proxy.mp4')
  if(fileOK(proxy))paths.add(proxy)
 }
 const exports=directory(project)+'/exports'
 if(fs.existsSync(local(exports))){
  for(const entry of fs.readdirSync(local(exports)))if(productionFile.test(exports+'/'+entry))paths.add(exports+'/'+entry)
 }
 const files=[...paths].map((file,i)=>{
  check(productionFile.test(file||'')&&file.startsWith(directory(project)+'/')&&fileOK(file),'Thiếu tệp sản xuất.')
  const sha=digest(file),name='production-'+i+'.bin'
  if(folder){copy(file,folder+'/'+name);check(digest(folder+'/'+name)===sha,'Bản sao video không khớp.')}
  return {file,name,sha}
 })
 return {project,batches,jobs,attempts,takes,imports,prefs,usage,files}
}
export function verifyProduction(bundle,folder,project){
 if(!bundle)return 0
 check(bundle.project===project,'Bản sao sản xuất không thuộc dự án.')
 for(const [i,f] of bundle.files.entries()){
  check(f.name==='production-'+i+'.bin'&&productionFile.test(f.file)&&f.file.startsWith(directory(project)+'/')&&/^[a-f0-9]{64}$/.test(f.sha),'Đường dẫn sản xuất không hợp lệ.')
  check(digest(folder?folder+'/'+f.name:f.file)===f.sha,'Video sao lưu bị hỏng.')
 }
 const paths=new Set(bundle.files.map(f=>f.file))
 for(const input of bundle.imports)check(paths.has(input.file),'Bản sao thiếu video nhập.')
 for(const take of bundle.takes){
  const d=JSON.parse(take.doc)
  check(['original','trimmed','first','last','thumbnail'].every(k=>paths.has(d[k])),'Bản sao thiếu tệp take.')
 }
 return bundle.files.length
}
export async function restoreProduction(bundle,id,folder){
 if(!bundle)return
 const ids=new Map(),paths=new Map()
 const newId=(old)=>{
  if(!old)return null
  if(!ids.has(old))ids.set(old,uid())
  return ids.get(old)
 }
 for(const f of bundle.files){
  const file=directory(id)+f.file.slice(directory(bundle.project).length)
  mkdir(file.slice(0,file.lastIndexOf('/')));copy(folder?folder+'/'+f.name:f.file,file)
  check(digest(file)===f.sha,'Sao chép video lỗi.')
  paths.set(f.file,file)
 }
 const settings=value=>{
  const next={...value}
  delete next.expires
  if(next.importId)next.importId=newId(next.importId)
  if(next.pinnedParent)next.pinnedParent=newId(next.pinnedParent)
  return next
 }
 for(const imp of bundle.imports)await run('INSERT INTO video_imports VALUES(?,?,?,?,?,?)',newId(imp.id),id,imp.created,imp.name,paths.get(imp.file),imp.meta)
 if(bundle.prefs){
  const prefs=JSON.parse(bundle.prefs)
  prefs.project=settings(prefs.project)
  for(const k of ['scenes','shots'])for(const [key,v] of Object.entries(prefs[k]))prefs[k][key]=settings(v)
  await run('INSERT INTO production_preferences VALUES(?,?)',id,JSON.stringify(prefs))
 }
 for(const batch of bundle.batches){
  const data=unpack(Buffer.from(batch.snapshot,'base64'))
  data.manifest.projectId=id
  for(const item of data.items)item.setting=settings(item.setting)
  await run('INSERT INTO generation_batches VALUES(?,?,?,?,?,?,?,?,?)',newId(batch.id),id,batch.board,batch.version,batch.created,'ARCHIVED',uid(),batch.fingerprint,pack(data))
 }
 for(const j of bundle.jobs){
  const status=['COMPLETED','FAILED','CANCELLED','UNKNOWN'].includes(j.status)?j.status:'CANCELLED'
  await run(`INSERT INTO generation_jobs(id,project,batch,shot,provider,model,request,status,retries,priority,fingerprint,created,updated,error,stage,dependency_take,cost)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,newId(j.id),id,newId(j.batch),j.shot,j.provider,j.model,JSON.stringify(settings(JSON.parse(j.request))),
    status,j.retries,j.priority,j.fingerprint,j.created,j.updated,j.error,j.stage,newId(j.dependency_take),j.cost)
 }
 for(const a of bundle.attempts)await run('INSERT INTO generation_attempts(job,kind,created,result) VALUES(?,?,?,?)',newId(a.job),a.kind,a.created,a.result==='STARTED'?'INTERRUPTED':a.result)
 for(const t of bundle.takes){
  const doc=JSON.parse(t.doc)
  for(const key of ['original','trimmed','first','last','thumbnail'])doc[key]=paths.get(doc[key])
  doc.parentTake=newId(doc.parentTake);doc.settings=settings(doc.settings)
  if(doc.reusedFrom)doc.reusedFrom=newId(doc.reusedFrom)
  await run(`INSERT INTO video_versions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,newId(t.id),id,newId(t.batch),t.board,t.version,t.shot,newId(t.job),t.fingerprint,t.created,t.selected,t.approved,t.favorite,t.archived,t.notes,JSON.stringify(doc))
 }
 for(const u of bundle.usage)await run(`INSERT INTO usage_logs(id,job,project,rev,operation,step,provider,model,status,cost,estimate,created,meta)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,uid(),newId(u.job),id,u.rev,newId(u.operation),u.step,u.provider,u.model,u.status,u.cost,u.estimate,u.created,JSON.stringify({...JSON.parse(u.meta||'{}'),copiedFrom:u.id}))
 return {ids,paths}
}
