import fs from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {all,one,run,now} from './database.mjs'
import {check,conflict} from './errors.mjs'
import {local,dirs,exists,copy,target} from './storage.mjs'
import {spec,validate} from './validators.mjs'
export const active="batch IS NULL AND status IN ('PENDING','SUBMITTING','RUNNING','UNKNOWN')"
export const pending=async id=>await all('SELECT * FROM generation_jobs WHERE project=? AND '+active,id)
export async function list(q=''){
 return (await all('SELECT * FROM projects ORDER BY rowid')).filter(p=>p.title.toLowerCase().includes(q.toLowerCase()))
}
export async function read(id,rev){
 const row=await one('SELECT * FROM projects WHERE id=?',id)
 check(row,'Không tìm thấy dự án.',404)
 const script=await one('SELECT doc FROM scripts WHERE project=? AND rev=?',id,rev??row.rev)
 check(script,'Không tìm thấy phiên bản.',404)
 return {...row,...JSON.parse(script.doc),rev:rev??row.rev}
}
export async function current(b,editable=true){
 const p=await read(b.id)
 check(p.rev===b.rev,conflict,409)
 check(!editable||p.status==='ACTIVE','Cần phục hồi dự án trước.')
 return p
}
export async function detail(id){
 const p=await read(id)
 p.jobs=await all('SELECT id,scene,status,provider,external,error,updated,model,cost,retries FROM generation_jobs WHERE project=? AND batch IS NULL ORDER BY rowid DESC',id)
 for(const j of await pending(id)){
  const s=p.shots.find(s=>s.id===j.scene)
  if(s)s.job=j.id
 }
 p.missing=(await all('SELECT path FROM assets WHERE project=?',id)).map(a=>a.path).filter(f=>f.includes('/references/')?!fs.existsSync(local(f)):!exists(f))
 return p
}
export async function asset(id,file){
 if(!file)return null
 await run('INSERT OR IGNORE INTO assets VALUES(?,?,?)',uid(),id,file)
 return (await one('SELECT id FROM assets WHERE project=? AND path=?',id,file)).id
}
export async function init(name,status='ACTIVE'){
 const id=uid(),time=now()
 dirs(id)
 await run('INSERT INTO projects(id,title,status,created,updated) VALUES(?,?,?,?,?)',id,name,status,time,time)
 return id
}
// Caller owns the transaction. Scripts select immutable scene versions by ID.
export async function commit(id,input,{status,time=now(),force=-1}={}){
 const row=await one('SELECT * FROM projects WHERE id=?',id)
 const doc=validate(input)
 if(input.studio)doc.studio=input.studio
 if(input.story)doc.story=input.story
 for(const [i,s] of doc.shots.entries()){
  delete s.job
  const raw=input.shots[i]
  await run('INSERT OR IGNORE INTO scenes VALUES(?,?,?)',uid(),id,i)
  s.id=(await one('SELECT id FROM scenes WHERE project=? AND position=?',id,i)).id
  if(raw.generation)s.generation=raw.generation
  const data=JSON.stringify(s)
  const match=raw.version&&await one('SELECT id FROM scene_versions WHERE scene=? AND id=? AND doc=?',s.id,raw.version,data)
  if(match&&i!==force)s.version=match.id
  else{
   s.version=uid()
   await run('INSERT INTO scene_versions VALUES(?,?,?,?,?,?)',s.version,id,s.id,data,time,await asset(id,s.file))
  }
 }
 await asset(id,doc.final)
 const rev=row.rev+1
 await run('INSERT INTO scripts VALUES(?,?,?,?)',id,rev,JSON.stringify(doc),time)
 await run('UPDATE projects SET title=?,rev=?,updated=?,status=? WHERE id=?',doc.title,rev,now(),status??row.status,id)
 return await read(id)
}
export async function create(input,{legacy=false,retainJobs=false,trusted=false}={}){
 const doc=validate(input),id=await init(doc.title)
 if(input.studio&&trusted)doc.studio=input.studio
 const mapped=new Map()
 function adopt(f){
  if(!f||f.startsWith('demo/')||legacy&&f.startsWith('output/'))return f
  if(!mapped.has(f)){
   const dst=target(id,f===doc.final?'exports':'videos')
   if(exists(f))copy(f,dst)
   else return f
   mapped.set(f,dst)
  }
  return mapped.get(f)
 }
 doc.final=adopt(doc.final)
 for(const s of doc.shots)s.file=adopt(s.file)
 const p=await commit(id,doc)
 // Preserve the original provider label for imported Phase 01 jobs. No submission here.
 if(retainJobs)for(const [i,s] of doc.shots.entries()){
  if(!s.job)continue
  const shot=p.shots[i]
  await run(`INSERT INTO generation_jobs(id,project,scene,version,provider,model,external,request,status,created,updated)
   VALUES(?,?,?,?,'openrouter','google/veo-3.1-lite',?,?,'RUNNING',?,?)`,
   uid(),id,shot.id,shot.version,s.job,JSON.stringify({...spec(doc),prompt:s.prompt,guide:doc.guide}),now(),now())
 }
 return p
}
export async function edit(b){
 const p=await current(b),d=validate(b.doc)
 check(!p.shots.length||p.shots.length===d.shots.length&&JSON.stringify(spec(p))===JSON.stringify(spec(d)),'Hãy tạo bản mới khi đổi cấu hình.')
 for(const j of await pending(p.id)){
  const i=p.shots.findIndex(s=>s.id===j.scene)
  check(['beat','line','prompt'].every(k=>p.shots[i][k]===d.shots[i][k]),'Cảnh đang có tác vụ. Hãy kiểm tra trước khi sửa.')
 }
 d.studio=p.studio
 d.story=p.story
 d.final=p.final;d.sample=p.sample
 d.shots=d.shots.map((s,i)=>({...p.shots[i],beat:s.beat,line:s.line,prompt:s.prompt}))
 return await commit(p.id,d)
}
export async function history(id){
 return {scripts:await all('SELECT rev,created FROM scripts WHERE project=? ORDER BY rev DESC',id),
  versions:(await all('SELECT id,scene,created,doc FROM scene_versions WHERE project=? ORDER BY rowid DESC',id)).map(v=>({...v,doc:JSON.parse(v.doc)}))}
}
export async function selectVersion(b){
 const p=await current(b)
 check(!(await pending(p.id)).length,'Còn tác vụ cần đối soát.')
 if(b.version){
  const row=await one('SELECT * FROM scene_versions WHERE project=? AND id=?',p.id,b.version)
  check(row,'Không có phiên bản cảnh.')
  const i=p.shots.findIndex(s=>s.id===row.scene)
  check(i>=0)
  p.shots[i]={...JSON.parse(row.doc),version:row.id}
  delete p.final
  return await commit(p.id,p)
 }
 check(Number.isInteger(b.script))
 return await commit(p.id,await read(p.id,b.script))
}


