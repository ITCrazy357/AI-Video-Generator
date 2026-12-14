import {one} from './database.mjs'
export const LEASE_MS=8000
export const HEARTBEAT_MS=1250
export const MAX_MEDIA_WORKERS=6
export const leaseExpiry=()=>new Date(Date.now()+LEASE_MS).toISOString()
export const renderRunning="'VALIDATING','RUNNING','DOWNLOADING','VERIFYING','PROCESSING','CANCEL_REQUESTED'"
export const qualityRunning="'RUNNING','CANCEL_REQUESTED'"
export function timelineBusy(){return one("SELECT count(*) n FROM timeline_renders WHERE state IN ('RUNNING','CANCEL_REQUESTED')").n}
export function workersBusy(type){
 const sql=type==='quality'?
  'SELECT count(*) n FROM quality_items WHERE state IN ('+qualityRunning+')':
  'SELECT count(*) n FROM generation_jobs WHERE batch IS NOT NULL AND status IN ('+renderRunning+')'
 return one(sql).n
}
export function wakeWorker(fn,label){
 queueMicrotask(()=>{
  try{fn()}catch(error){console.error(label+':',error.message)}
 })
}
export function watchWorker(wake,interval){
 const timer=setInterval(wake,interval);timer.unref();wake()
 return ()=>clearInterval(timer)
}
