import {one,outsideTransaction,databaseContention} from './database.mjs'
import {config} from './config.mjs'
export const LEASE_MS=8000
export const HEARTBEAT_MS=1250
export const MAX_MEDIA_WORKERS=config.mediaWorkers
export const leaseExpiry=()=>new Date(Date.now()+LEASE_MS).toISOString()
export const renderRunning="'VALIDATING','RUNNING','DOWNLOADING','VERIFYING','PROCESSING','CANCEL_REQUESTED'"
export const qualityRunning="'RUNNING','CANCEL_REQUESTED'"
export async function timelineBusy(){return (await one("SELECT count(*) n FROM timeline_renders WHERE state IN ('RUNNING','CANCEL_REQUESTED')")).n}
export async function workersBusy(type){
 const sql=type==='quality'?
  'SELECT count(*) n FROM quality_items WHERE state IN ('+qualityRunning+')':
  'SELECT count(*) n FROM generation_jobs WHERE batch IS NOT NULL AND status IN ('+renderRunning+')'
 return (await one(sql)).n
}
const scheduled=new WeakMap()
export const drainWorker=fn=>scheduled.get(fn)
export function wakeWorker(fn,label){
 if(!config.workers||scheduled.has(fn))return
 const task=new Promise(resolve=>outsideTransaction(()=>queueMicrotask(()=>{
  Promise.resolve().then(fn).catch(()=>console.error(label+': lỗi hàng đợi.')).finally(()=>{
   scheduled.delete(fn);resolve()
  })
 })))
 scheduled.set(fn,task)
}
export function watchHeartbeat(fn,abort){
 let running=false
 const timer=setInterval(()=>{
  if(running)return
  running=true
  outsideTransaction(()=>Promise.resolve().then(fn).catch(error=>{if(!databaseContention(error))abort()}).finally(()=>{running=false}))
 },HEARTBEAT_MS)
 timer.unref()
 return timer
}
export function watchWorker(wake,interval){
 const timer=setInterval(wake,interval);timer.unref();wake()
 return ()=>clearInterval(timer)
}
