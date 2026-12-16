import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
export const home=fs.mkdtempSync(path.join(os.tmpdir(),'kh-test-'))
fs.cpSync('demo',path.join(home,'demo'),{recursive:true})
const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
probe.close()
export const url='http://127.0.0.1:'+port
let child
export async function boot(workspace=home,nodeOptions=[]){
 const databaseUrl=testDatabaseUrl()
 child=spawn(process.execPath,[...nodeOptions,'app.mjs'],{windowsHide:true,env:{...process.env,APP_MODE:'local',NODE_ENV:'test',HOST:'127.0.0.1',
  PORT:String(port),PUBLIC_ORIGIN:url,KH_HOME:workspace,DATABASE_DRIVER:databaseUrl?'postgres':'sqlite',DATABASE_URL:databaseUrl||'',
  DATABASE_AUTO_MIGRATE:'1',STORAGE_PROVIDER:'local',MEDIA_WORKERS_ENABLED:'1',
  KH_AI_MODE:process.env.KH_TEST_AI_MODE||'mock',KH_PROVIDER:'mock',KH_TEXT_LIVE:'0',KHUNG_HINH_NO_BROWSER:'1'},stdio:['ignore','pipe','inherit','ipc']})
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Startup failed')})])
}
function testDatabaseUrl(){
 const databaseUrl=process.env.KH_TEST_DATABASE_URL
 if(databaseUrl){
  const target=new URL(databaseUrl)
  if(!['127.0.0.1','localhost','[::1]'].includes(target.hostname)||!/^\/[a-z0-9_]*_test(?:_[a-z0-9_]+)?$/.test(target.pathname)){
   throw Error('Bộ thử PostgreSQL yêu cầu database thử trên loopback.')
  }
 }
 return databaseUrl
}
export async function fixtureWrite(sql,...args){
 const dsn=testDatabaseUrl()
 if(dsn){
  const {createPool,postgresSQL}=await import('../backend/db/postgres.mjs')
  const client=createPool(dsn,1)
  try{return await client.query(postgresSQL(sql).sql,args)}finally{await client.end()}
 }
 const db=new DatabaseSync(home+'/data/khung.sqlite')
 try{return db.prepare(sql).run(...args)}finally{db.close()}
}
export async function assertIntegrity(){
 const dsn=testDatabaseUrl()
 if(dsn){
  const {createPool}=await import('../backend/db/postgres.mjs')
  const client=createPool(dsn,1)
  try{
   const current=await client.query("SELECT count(*)::int n FROM kh_schema_migrations")
   assert.equal(current.rows[0].n,6)
   const constraints=await client.query("SELECT count(*)::int total,count(*) FILTER (WHERE NOT convalidated)::int invalid FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype IN ('f','c')")
   assert(constraints.rows[0].total>25)
   assert.equal(constraints.rows[0].invalid,0)
   return 'PostgreSQL'
  }finally{await client.end()}
 }
 const db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
 try{
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,10)
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  return 'SQLite'
 }finally{db.close()}
}
export async function stop({graceful=false}={}){
 if(child.exitCode!==null||child.signalCode!==null)return
 const done=once(child,'exit')
 if(graceful)child.send('shutdown')
 else child.kill()
 const limit=setTimeout(()=>child.kill(),8000)
 try{const [code]=await done;if(graceful)assert.equal(code,0,'Graceful shutdown failed')}
 finally{clearTimeout(limit)}
}
export async function api(route,b={},status=200){
 const res=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify(b)})
 const j=await res.json()
 if(res.status!==status)throw Error(route+' '+res.status+' '+JSON.stringify(j).slice(0,250))
 return j
}
process.on('exit',()=>child?.kill())
console.log('Test data',home)
await boot()

