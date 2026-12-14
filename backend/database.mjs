import {DatabaseSync,backup} from 'node:sqlite'
import fs from 'node:fs'
import {local,mkdir} from './storage.mjs'
mkdir('data')
export const db=new DatabaseSync(local('data/khung.sqlite'))
export const one=(sql,...args)=>db.prepare(sql).get(...args)
export const all=(sql,...args)=>db.prepare(sql).all(...args)
export const run=(sql,...args)=>db.prepare(sql).run(...args)
export const now=()=>new Date().toISOString()
export function tx(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL')
const migrations=['001.sql','002.sql','003.sql','004.sql','005.sql','006.sql','007.sql']
export const schemaVersion=migrations.length
const initial=one('PRAGMA user_version').user_version
if(initial>0&&initial<migrations.length){
 mkdir('data/backups')
 const dest=local('data/backups/pre-v'+initial+'-'+crypto.randomUUID()+'.sqlite')
 await backup(db,dest)
 const copy=new DatabaseSync(dest,{readOnly:true})
 try{
  if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||copy.prepare('PRAGMA foreign_key_check').get())throw Error('Sao lưu không hợp lệ.')
 }finally{copy.close()}
 fs.writeFileSync(dest+'.sha256',createHash('sha256').update(fs.readFileSync(dest)).digest('hex'))
}
import {createHash} from 'node:crypto'
tx(()=>{
 const {user_version:v}=one('PRAGMA user_version')
 if(v>migrations.length)throw Error('Cần ứng dụng mới hơn để đọc database.')
 for(let i=v;i<migrations.length;i++){
  db.exec(fs.readFileSync(new URL('./migrations/'+migrations[i],import.meta.url),'utf8'))
  db.exec('PRAGMA user_version='+(i+1))
 }
})

