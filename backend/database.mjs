import {AsyncLocalStorage} from 'node:async_hooks'
import {config} from './config.mjs'
import {check} from './errors.mjs'

export const schemaVersion=8
export const databaseDriver=config.dbDriver
const adapter=databaseDriver==='postgres'
 ?await (await import('./db/postgres.mjs')).postgresStore(config)
 :await (await import('./db/sqlite.mjs')).sqliteStore(schemaVersion)
const transaction=new AsyncLocalStorage()
const active=()=>{
 const state=transaction.getStore()
 return state?.open?state:null
}
const query=(kind,sql,args)=>{
 const state=active()
 if(state)return state.connection[kind](sql,args)
 if(kind==='run'&&databaseDriver==='postgres')return tx(()=>query(kind,sql,args))
 return adapter.execute(kind,sql,args)
}
export const one=(sql,...args)=>query('one',sql,args)
export const all=(sql,...args)=>query('all',sql,args)
export const run=(sql,...args)=>query('run',sql,args)
export const now=()=>new Date().toISOString()
export const outsideTransaction=fn=>transaction.exit(fn)
export async function tx(fn){
 if(active())return fn()
 let state
 const result=await adapter.transaction(async connection=>{
  state={connection,open:true,notifications:new Map()}
  try{return await transaction.run(state,fn)}
  finally{state.open=false}
 })
 for(const notify of state.notifications.values())notify()
 return result
}
export function afterCommit(key,fn){
 const state=active()
 if(state)state.notifications.set(key,fn)
 else fn()
}
export function sqliteBackup(destination){
 check(adapter.backup,'Sao lưu PostgreSQL dùng pg_dump theo hướng dẫn vận hành.',409)
 return adapter.backup(destination)
}
export const closeDatabase=()=>adapter.close()
