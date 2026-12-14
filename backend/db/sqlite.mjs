import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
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
  const connection={
   one:(sql,args)=>db.prepare(sql).get(...args),
   all:(sql,args)=>db.prepare(sql).all(...args),
   run:(sql,args)=>db.prepare(sql).run(...args)
  }
  // SQLite uses one connection. Queue outsiders while an asynchronous transaction holds it.
  let tail=Promise.resolve()
  function exclusive(fn){
   const task=tail.then(fn)
   tail=task.catch(()=>{})
   return task
  }
  return {
   execute:(kind,sql,args)=>exclusive(()=>connection[kind](sql,args)),
   transaction:fn=>exclusive(async()=>{
    db.exec('BEGIN IMMEDIATE')
    try{const result=await fn(connection);db.exec('COMMIT');return result}
    catch(error){db.exec('ROLLBACK');throw error}
   }),
   backup:destination=>exclusive(()=>backupSqlite(db,destination)),
   close:()=>exclusive(()=>db.close())
  }
 }catch(error){db.close();throw error}
}
