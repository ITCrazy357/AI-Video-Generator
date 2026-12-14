import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {api,stop,boot} from './harness.mjs'
import {sample,upload} from './phase06-fixtures.mjs'

const {id}=await sample(1)
const qc=(op,x={},status=200)=>api('quality',{id,op,...x},status)
const started=async (source,extra)=>qc('enqueue',{scope:'import',importId:source.id,token:crypto.randomUUID(),...extra})
async function until(run,expected,timeout=27000){
 const t=Date.now()+timeout
 while(Date.now()<t){
  const item=(await qc('state',{run})).items[0]
  if(item.state===expected)return item
  if(['FAILED','CANCELLED','COMPLETED'].includes(item.state))throw Error(JSON.stringify([expected,item.state,item.error]))
  await delay(35)
 }
 throw Error('Timeout '+expected)
}

try{
 const source=await upload(id,'examples/phase06/Rough-Cut-5m.mp4','Phase07-recovery-5m.mp4')
 await qc('preset',{name:'Giám sát ngoại tuyến',value:{mode:'Deep',maxConcurrent:1,weights:{technical:5,visual:0,temporal:1}}})
 assert.equal((await qc('overview')).preset.name,'Giám sát ngoại tuyến')
 const token=crypto.randomUUID(),input={scope:'import',importId:source.id,token,paused:true}
 const low=await qc('enqueue',input)
 assert.equal((await qc('enqueue',input)).id,low.id)
 await qc('enqueue',{...input,priority:2},409)
 await qc('queue',{run:low.id,action:'cancel'})
 await until(low.id,'CANCELLED')
 const job=await started(source,{force:true})
 const before=await until(job.id,'RUNNING')
 await stop();await boot()
 const after=await until(job.id,'COMPLETED')
 assert.equal(after.id,before.id);assert.equal(after.attempts,2)
 assert.equal((await qc('overview')).preset.settings.maxConcurrent,1)
 console.log('PASS Restart during real 5-minute decode, same item, persisted preset and idempotent enqueue')
 const blocker=await started(source,{force:true})
 await until(blocker.id,'RUNNING')
 const low2=await started(source,{force:true,priority:0})
 const high=await started(source,{force:true,priority:2})
 await qc('queue',{run:blocker.id,action:'cancel'})
 await until(blocker.id,'CANCELLED')
 await until(high.id,'RUNNING')
 await until(low2.id,'PENDING')
 await qc('queue',{run:low2.id,action:'pause'})
 await qc('queue',{run:high.id,action:'cancel'})
 await until(high.id,'CANCELLED')
 await until(low2.id,'PENDING')
 await qc('queue',{run:low2.id,action:'resume'})
 await until(low2.id,'RUNNING')
 await qc('queue',{run:low2.id,action:'cancel'})
 await until(low2.id,'CANCELLED')
 console.log('PASS Shared quality limit, High before Low, pause, resume and FFmpeg cancellation')
}finally{await stop()}
