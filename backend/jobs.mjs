import {one,run,tx,now} from './database.mjs'
import {current,commit,detail,read,pending,asset} from './repository.mjs'
import {spec,text} from './validators.mjs'
import {target} from './storage.mjs'
import {check} from './errors.mjs'
import {invoke,provider,model,authorize} from './providers.mjs'
const polling=new Set()
const get=async (id,project)=>await one('SELECT * FROM generation_jobs WHERE id=? AND project=? AND batch IS NULL',id,project)
export async function recover(){
 await run("UPDATE usage_logs SET status='UNKNOWN' WHERE status='GENERATING'")
 await tx(async ()=>{
  await run("UPDATE generation_jobs SET status='UNKNOWN',updated=?,error='Gián đoạn khi gửi. Cần đối soát.' WHERE status='SUBMITTING' AND batch IS NULL",now())
  await run("UPDATE generation_attempts SET result='INTERRUPTED' WHERE result='STARTED' AND job IN (SELECT id FROM generation_jobs WHERE batch IS NULL)")
 })
}
async function attempt(id,kind){
 return (await run("INSERT INTO generation_attempts(job,kind,created,result) VALUES(?,?,?,'STARTED')",id,kind,now())).lastInsertRowid
}
async function finish(n,result){await run('UPDATE generation_attempts SET result=? WHERE id=?',result,n)}
export async function start(b,key){
 check(typeof b.token==='string'&&/^[a-f0-9-]{36}$/.test(b.token))
 const prior=await get(b.token,b.id)
 if(prior){check(prior.scene===b.scene);return await detail(b.id)}
 authorize(provider,key)
 const reservation=await tx(async ()=>{
  const existing=await get(b.token,b.id)
  if(existing){check(existing.scene===b.scene);return null}
  const p=await current(b),i=p.shots.findIndex(s=>s.id===b.scene)
  check(i>=0&&p.shots[i].prompt.trim(),'Thiếu prompt.')
  check(!(await pending(b.id)).some(j=>j.scene===b.scene),'Cảnh đã có tác vụ.',409)
  const request={...spec(p),prompt:p.shots[i].prompt,guide:p.guide,resolution:'720p'}
  const version=(await commit(b.id,p,{force:i})).shots[i].version
  await run(`INSERT INTO generation_jobs(id,project,scene,version,provider,model,request,status,created,updated)
    VALUES(?,?,?,?,?,?,?,'SUBMITTING',?,?)`,b.token,b.id,b.scene,version,provider,model,JSON.stringify(request),now(),now())
  return {request,n:await attempt(b.token,'SUBMIT')}
 })
 if(!reservation)return detail(b.id)
 const {request,n}=reservation
 try{
  const {job}=await invoke('start',request,key)
  check(/^[a-zA-Z0-9_.:-]{1,250}$/.test(text(job)))
  await tx(async ()=>{
   await run("UPDATE generation_jobs SET status='RUNNING',external=?,updated=? WHERE id=? AND status='SUBMITTING'",job,now(),b.token)
   await finish(n,'ACCEPTED')
  })
 }catch{
  await tx(async ()=>{
   await run("UPDATE generation_jobs SET status='UNKNOWN',error='Chưa xác định đã nhận. Cần đối soát.',updated=? WHERE id=?",now(),b.token)
   await finish(n,'UNKNOWN')
  })
 }
 return await detail(b.id)
}
export async function reconcile(b){
 return await tx(async ()=>{
  await current(b)
  const j=await get(b.job,b.id)
  check(j?.status==='UNKNOWN'&&b.confirmed===true,'Cần đối soát tác vụ trước.')
  const ext=text(b.external,250)
  check(!ext||/^[a-zA-Z0-9_.:-]+$/.test(ext))
  await run('UPDATE generation_jobs SET status=?,external=?,error=NULL,updated=? WHERE id=?',ext?'RUNNING':'CANCELLED',ext||null,now(),j.id)
  await commit(b.id,await read(b.id))
  return await detail(b.id)
 })
}
export async function poll(b,key){
 const j=await get(b.job,b.id)
 check(j,'Không tìm thấy tác vụ.',404)
 if(j.status==='COMPLETED')return await detail(b.id)
 check(j.status==='RUNNING'&&j.external,'Cần đối soát tác vụ, không gửi lại.')
 authorize(j.provider,key)
 check(!polling.has(j.id),'Đang kiểm tra.',409)
 const position=(await one('SELECT position FROM scenes WHERE id=?',j.scene)).position
 const polls=(await one("SELECT count(*) n FROM generation_attempts WHERE job=? AND kind='POLL'",j.id)).n
 const n=await tx(async ()=>{
  await run('UPDATE generation_jobs SET retries=?,updated=? WHERE id=?',polls,now(),j.id)
  return await attempt(j.id,'POLL')
 })
 polling.add(j.id)
 try{
  const r=await invoke('poll',{job:j.external,position,polls,dest:target(j.project)},key)
  await tx(async ()=>{
   const status=r.waiting?'RUNNING':r.failed?'FAILED':'COMPLETED'
   const cost=Number.isFinite(r.cost)&&r.cost>=0?r.cost:null
   if(r.file){
    const p=await read(j.project),s=p.shots[position]
    const original=JSON.parse((await one('SELECT doc FROM scene_versions WHERE id=?',j.version)).doc)
    check(s.version===j.version,'Phiên bản đang dựng đã đổi.')
    p.shots[position]={...original,file:r.file,generation:{provider:j.provider,model:j.model,request:JSON.parse(j.request),cost,created:now()}}
    delete p.final;p.sample=false
    const v=(await commit(j.project,p)).shots[position].version
    await run('UPDATE generation_jobs SET version=?,output=?,cost=? WHERE id=?',v,await asset(j.project,r.file),cost,j.id)
    await run("INSERT INTO usage_logs(id,job,project,operation,step,provider,model,status,cost,created) VALUES(?,?,?,?,'video',?,?,'DONE',?,?)",j.id,j.id,j.project,j.id,j.provider,j.model,cost,now())
   }
   await run('UPDATE generation_jobs SET status=?,error=?,updated=? WHERE id=?',status,r.failed?'Dựng thất bại':null,now(),j.id)
   await finish(n,status)
  })
 }catch{
  await tx(async ()=>{
   await finish(n,'ERROR')
   await run("UPDATE generation_jobs SET error='Lỗi kiểm tra. Chỉ thử lại polling.',updated=? WHERE id=?",now(),j.id)
  })
  check(false,'Lỗi kiểm tra. Hãy tiếp tục kiểm tra tác vụ cũ, không gửi lại.')
 }finally{polling.delete(j.id)}
 return await detail(b.id)
}

