import fs from 'node:fs'
import {DatabaseSync,backup} from 'node:sqlite'

export function inspectSqlite(db){
 const version=db.prepare('PRAGMA user_version').get().user_version
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get()){
  throw new Error('SQLite không vượt qua kiểm tra toàn vẹn.')
 }
 return version
}
export async function backupSqlite(db,destination){
 try{fs.closeSync(fs.openSync(destination,'wx',0o600))}catch(error){
  if(error.code==='EEXIST')throw new Error('Tệp sao lưu đã tồn tại.')
  throw error
 }
 await backup(db,destination)
 const snapshot=new DatabaseSync(destination,{readOnly:true})
 try{return inspectSqlite(snapshot)}finally{snapshot.close()}
}
