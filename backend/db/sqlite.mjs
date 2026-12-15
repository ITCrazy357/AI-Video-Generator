import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {local,mkdir} from '../storage.mjs'

import {backupSqlite} from './sqlite-file.mjs'

export async function sqliteStore(version){
 mkdir('data')
 const db=new DatabaseSync(local('data/khung.sqlite'))
 try{
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL')
  const initial=db.prepare('PRAGMA user_version').get().user_version
  if(initial>version)throw new Error('Cần ứng dụng mới hơn để đọc database.')
  if(initial>0&&initial<version){
   mkdir('data/backups')
   const dest=local('data/backups/pre-v'+initial+'-'+randomUUID()+'.sqlite')
   await backupSqlite(db,dest)
   fs.writeFileSync(dest+'.sha256',createHash('sha256').update(fs.readFileSync(dest)).digest('hex'),{flag:'wx'})
  }
  db.exec('BEGIN IMMEDIATE')
  try{
   const from=db.prepare('PRAGMA user_version').get().user_version
   if(from>version)throw new Error('Cần ứng dụng mới hơn để đọc database.')
   for(let i=from+1;i<=version;i++){
    const name=String(i).padStart(3,'0')+'.sql'
    db.exec(fs.readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'))
    db.exec('PRAGMA user_version='+i)
   }
   db.exec('COMMIT')
  }catch(error){db.exec('ROLLBACK');throw error}
  // Keep contention from monopolizing the JS thread. Only BEGIN is retried,
  // before callbacks can modify media or other state outside SQLite.
  db.exec('PRAGMA busy_timeout=500')
  const busy=error=>error.code==='ERR_SQLITE_ERROR'&&[5,6].includes(error.errcode&255)
  async function begin(){
   const until=Date.now()+5000
   for(;;){
    try{db.exec('BEGIN IMMEDIATE');return}
    catch(error){
     if(!busy(error)||Date.now()>=until)throw error
     await delay(60)
    }
   }
  }
  const statements=new Map()
  function statement(sql){
   let stmt=statements.get(sql)
   if(stmt){statements.delete(sql);statements.set(sql,stmt);return stmt}
   stmt=db.prepare(sql)
   if(statements.size>=128)statements.delete(statements.keys().next().value)
   statements.set(sql,stmt)
   return stmt
  }
  const connection={
   one:(sql,args)=>statement(sql).get(...args),
   all:(sql,args)=>statement(sql).all(...args),
   run:(sql,args)=>statement(sql).run(...args)
  }
  // SQLite uses one connection. Queue outsiders while an asynchronous transaction holds it.
  let tail=Promise.resolve(),queued=0
  function exclusive(fn){
   queued++
   const task=tail.then(fn).finally(()=>queued--)
   tail=task.catch(()=>{})
   return task
  }
  return {
   stats:()=>({connections:1,queued,prepared:statements.size}),
   execute:(kind,sql,args)=>exclusive(()=>connection[kind](sql,args)),
   transaction:fn=>exclusive(async()=>{
    await begin()
    try{const result=await fn(connection);db.exec('COMMIT');return result}
    catch(error){db.exec('ROLLBACK');throw error}
   }),
   backup:destination=>exclusive(()=>backupSqlite(db,destination)),
   close:()=>exclusive(()=>{statements.clear();db.close()})
  }
 }catch(error){db.close();throw error}
}
