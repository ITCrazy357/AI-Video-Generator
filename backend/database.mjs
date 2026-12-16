import {AsyncLocalStorage} from 'node:async_hooks'
import {config} from './config.mjs'
import {check} from './errors.mjs'
import {performance} from 'node:perf_hooks'

export const schemaVersion=10
export const databaseDriver=config.dbDriver
const adapter=databaseDriver==='postgres'
 ?await (await import('./db/postgres.mjs')).postgresStore(config)
 :await (await import('./db/sqlite.mjs')).sqliteStore(schemaVersion)
const transaction=new AsyncLocalStorage()
const counters={transactions:0,transactionMs:0,slowTransactions:0,peakTransactionMs:0,rolledBack:0}
export const databaseStats=()=>({driver:databaseDriver,...counters,...adapter.stats?.()})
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
export const databaseContention=error=>['SQLITE_BUSY','SQLITE_LOCKED','40001','40P01','55P03'].includes(error?.code)||
 error?.code==='ERR_SQLITE_ERROR'&&[5,6].includes(error.errcode&255)
export const outsideTransaction=fn=>transaction.exit(fn)
export async function tx(fn){
 if(active())return fn()
 let state
 const begin=performance.now()
 try{
  const result=await adapter.transaction(async connection=>{
   state={connection,open:true,notifications:new Map()}
   try{return await transaction.run(state,fn)}
   finally{state.open=false}
  })
  for(const notify of state.notifications.values())notify()
  return result
 }catch(error){counters.rolledBack++;throw error}
 finally{
  const elapsed=performance.now()-begin
  counters.transactions++;counters.transactionMs+=elapsed
  counters.peakTransactionMs=Math.max(counters.peakTransactionMs,elapsed)
  if(elapsed>=100)counters.slowTransactions++
 }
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
