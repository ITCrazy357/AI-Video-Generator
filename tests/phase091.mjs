import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createPool,migratePostgres} from '../backend/db/postgres.mjs'
import {createMigrationBackup,dryRunSqlite,transferSqlite} from '../backend/db/sqlite-transfer.mjs'
import {clip} from '../shared/timeline-model.mjs'

const root=fs.mkdtempSync(path.join(os.tmpdir(),'kh-091-integration-'))
const children=new Set()
const output=process.env.KH_PHASE091_REPORT
const checks=[]
const pass=(name,evidence)=>{checks.push({name,evidence});console.log('PASS',name)}
const secretUrl=process.env.KH_PHASE091_PG_URL
const pgUrl=secretUrl&&new URL(secretUrl)
if(pgUrl){
 assert(['127.0.0.1','localhost','[::1]'].includes(pgUrl.hostname))
 assert.match(pgUrl.pathname,/^\/[a-z0-9_]+_test(?:_[a-z0-9_]+)?$/)
}
async function open(home,driver,port){
 if(!port){
  const probe=createServer().listen(0,'127.0.0.1')
  await once(probe,'listening');port=probe.address().port
  await new Promise(ok=>probe.close(ok))
 }
 const url='http://127.0.0.1:'+port
 const child=spawn(process.execPath,['app.mjs'],{windowsHide:true,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PUBLIC_ORIGIN:url,
  APP_MODE:'local',NODE_ENV:'test',DATABASE_DRIVER:driver,DATABASE_URL:driver==='postgres'?secretUrl:'',DATABASE_AUTO_MIGRATE:'1',
  KH_HOME:home,KH_AI_MODE:'mock',KH_TEXT_LIVE:'0',KHUNG_HINH_NO_BROWSER:'1',STORAGE_PROVIDER:'local',
  MEDIA_WORKERS_ENABLED:'1'},stdio:['ignore','pipe','pipe']})
 children.add(child)
 let stderr=''
 child.stderr.on('data',x=>stderr+=x)
 for(let i=0;i<70&&child.exitCode===null;i++){
  const r=await fetch(url+'/ready').catch(()=>null)
  if(r?.ok)break
  await delay(120)
 }
 assert.equal(child.exitCode,null,stderr)
 assert.equal((await (await fetch(url+'/ready')).json()).database,driver)
 async function post(route,data,status=200){
  const r=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const value=await r.json()
  if(status!=null)assert.equal(r.status,status,route+' '+JSON.stringify(value))
  return status===null?{status:r.status,value}:value
 }
 return {child,url,port,post}
}
async function stop(server){
 const c=server.child
 if(c.exitCode===null&&c.signalCode===null){const done=once(c,'exit');c.kill();await done}
 children.delete(c)
}
function revisionRace(app,id,rev,titles){
 return Promise.all(titles.map(title=>app.post('rename',{id,rev,title},null)))
}
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
let pool
try{
 const sqliteHome=path.join(root,'sqlite'),pgHome=path.join(root,'postgres')
 fs.mkdirSync(sqliteHome);fs.cpSync('demo',path.join(sqliteHome,'demo'),{recursive:true})
 const sqlite=await open(sqliteHome,'sqlite')
 const {id}=await sqlite.post('sample',{index:0})
 const row=await sqlite.post('get',{id})
 const pair=await revisionRace(sqlite,id,row.rev,['Bản tabs A','Bản tabs B'])
 assert.deepEqual(pair.map(x=>x.status).sort(),[200,409])
 const board=await sqlite.post('board',{op:'list',id})
 const seq=await sqlite.post('timeline',{op:'create',id,title:'Kiểm thử migration'})
 seq.doc.tracks[0].clips.push(clip('placeholder',0,7200))
 const saved=await sqlite.post('timeline',{op:'save',id,sequence:seq.id,revision:1,doc:seq.doc})
 const pipelineBrief={general:{title:'SQLite sang PostgreSQL',topic:'Nguồn kiểm tra'}}
 const pipelineRun=await sqlite.post('pipeline',{op:'create',id,token:crypto.randomUUID(),mode:'MANUAL',provider:'mock',brief:pipelineBrief})
 await sqlite.post('pipeline',{op:'save-template',name:'Mẫu kiểm thử migration',brief:pipelineBrief})
 const backup=await sqlite.post('backup',{id,rev:board.rev})
 const restored=await sqlite.post('recover',{id,snapshot:backup.id})
 assert.notEqual(restored.id,id)
 const fastBackup=await sqlite.post('database-backup',{})
 assert.equal(hash(path.join(sqliteHome,fastBackup.file)),fastBackup.sha)
 const source=path.join(sqliteHome,'data','khung.sqlite'),snapshot=path.join(root,'import.sqlite')
 const expected=await createMigrationBackup(source,snapshot)
 const checked=dryRunSqlite(source)
 assert.equal(checked.digest,expected.digest)
 assert.equal(checked.tables.length,29)
 await stop(sqlite)
 const sourceBefore=hash(source)
 pass('SQLite: xung đột revision, backup nhất quán, phục hồi và dry run',expected.tables.reduce((n,x)=>n+x.rows,0))
 if(pgUrl){
  pool=createPool(secretUrl,4)
  await migratePostgres(pool)
  await migratePostgres(pool)
  const count=async table=>(await pool.query('SELECT count(*)::int n FROM '+table)).rows[0].n
  assert.equal(await count('projects'),0,'Cần PostgreSQL test trống.')
  let rollback=false
  try{
   await pool.query('ALTER TABLE scripts ADD CONSTRAINT kh_test_force_rollback CHECK (rev < 0)')
   await assert.rejects(transferSqlite(snapshot,pool,expected.digest),{code:'23514'})
   assert.equal(await count('projects'),0)
   assert.equal(await count('kh_sqlite_imports'),0)
   rollback=true
  }finally{await pool.query('ALTER TABLE scripts DROP CONSTRAINT IF EXISTS kh_test_force_rollback')}
  assert(rollback)
  const migrated=await transferSqlite(snapshot,pool,expected.digest)
  assert.equal(migrated.mode,'applied')
  assert.equal(migrated.digest,expected.digest)
  assert.equal((await transferSqlite(snapshot,pool,expected.digest)).mode,'verified-existing')
  assert.equal(hash(source),sourceBefore)
  assert.equal(await count('app_users'),0)
  assert.equal((await pool.query('SELECT count(*)::int count FROM projects WHERE owner_user_id IS NOT NULL')).rows[0].count,0)
  assert.equal(await count('pipeline_runs'),1)
  assert.equal(await count('pipeline_stages'),22)
  assert.equal(await count('pipeline_events'),1)
  assert.equal(await count('pipeline_templates'),1)
  assert.equal((await pool.query('SELECT id FROM pipeline_runs')).rows[0].id,pipelineRun.id)
  pass('PostgreSQL: rollback giữa lô, 29 bảng khớp nội dung, chạy lại không trùng và chủ sở hữu rỗng',migrated.tables)
  fs.mkdirSync(pgHome)
  fs.cpSync(path.join(sqliteHome,'demo'),path.join(pgHome,'demo'),{recursive:true})
  fs.cpSync(path.join(sqliteHome,'storage'),path.join(pgHome,'storage'),{recursive:true})
  let pg=await open(pgHome,'postgres')
  const current=await pg.post('get',{id})
  const conflicts=await revisionRace(pg,id,current.rev,['PG tab A','PG tab B'])
  assert.deepEqual(conflicts.map(x=>x.status).sort(),[200,409])
  await pg.post('studio',{id,op:'get'})
  await pg.post('library',{id,op:'get'})
  await pg.post('quality',{id,op:'overview'})
  await pg.post('board',{id,op:'list'})
  const clone=await pg.post('recover',{id,snapshot:backup.id})
  assert.notEqual(clone.id,id)
  assert.equal((await pg.post('timeline',{id,sequence:seq.id,op:'get'})).revision,saved.revision)
  const timeline=(op,b={})=>pg.post('timeline',{id,op,sequence:seq.id,...b})
  const data={revision:saved.revision,token:crypto.randomUUID(),audio:true,stems:true}
  const {id:job}=await timeline('render',data)
  assert.equal((await timeline('render',data)).id,job)
  async function wait(state,jobId=job){
   for(let i=0;i<500;i++){
    const stateRow=(await timeline('renders')).renders.find(x=>x.id===jobId)
    if(stateRow?.state===state)return stateRow
    assert.notEqual(stateRow?.state,'FAILED',stateRow?.error)
    if(state==='RUNNING')assert.notEqual(stateRow?.state,'COMPLETED')
    await delay(100)
   }
   throw Error('Quá thời gian chờ '+state)
  }
  await wait('RUNNING')
  const port=pg.port
  await stop(pg);pg=await open(pgHome,'postgres',port)
  const rendered=await wait('COMPLETED')
  assert.equal(rendered.attempts,2);assert.equal(rendered.result.samples,14400000)
  assert.equal(Object.keys(rendered.result.files).length,8)
  const afterJob=await pg.post('get',{id})
  const afterBackup=await pg.post('backup',{id,rev:afterJob.rev})
  const copied=await pg.post('recover',{id,snapshot:afterBackup.id})
  const copies=await pg.post('timeline',{op:'list',id:copied.id})
  const copyTimeline=await pg.post('timeline',{op:'get',id:copied.id,sequence:copies.timelines[0].id})
  assert(copyTimeline.renders.some(x=>x.result?.samples===14400000))
  await stop(pg)
  pass('PostgreSQL live cục bộ: hai tab, phục hồi media, worker lease qua restart, WAV 5 phút và sao lưu đầu ra',rendered.result.samples)
 }
}finally{
 for(const child of children){if(child.exitCode===null&&child.signalCode===null)child.kill()}
 if(pool)await pool.end()
 if(output)fs.writeFileSync(output,JSON.stringify(checks,null,2))
}
