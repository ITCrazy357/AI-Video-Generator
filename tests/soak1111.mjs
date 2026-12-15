import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'
import {api,boot,home,stop,url} from './harness.mjs'

const minutes=Number(process.env.KH_SOAK_MINUTES??30)
assert(Number.isFinite(minutes)&&minutes>0&&minutes<=120)
const width=Number(process.env.KH_SOAK_WIDTH??1)
assert(Number.isInteger(width)&&width>=1&&width<=3)
const restart=width===1&&process.env.KH_SOAK_RESTART!=='0'
const end=performance.now()+minutes*60000
const began=performance.now(),interval=15000
const post=(op,args={})=>api('pipeline',{op,...args})
const get=id=>post('get',{run:id})
const command=(op,r,args={},status=200)=>api('pipeline',{op,run:r.run.id,revision:r.run.revision,...args},status)
const metric=[]
const results={completed:0,failed:0,controls:0,restarts:0,streams:0}
const shots=(sequence)=>[10,50,100,500][sequence%4]
function write(data){console.log(JSON.stringify(data))}
async function record(){
 const state=await post('resources')
 const entry={seconds:Math.round((performance.now()-began)/1000),...state}
 metric.push(entry)
 write({kind:'sample',...entry})
}
async function until(id,predicate){
 for(let i=0;i<280;i++){
  const value=await get(id)
  if(predicate(value))return value
  if(['FAILED','BLOCKED','UNKNOWN','CANCELLED','WAITING_APPROVAL'].includes(value.run.state))
   throw Error(JSON.stringify(value.stages.filter(s=>s.doc.message).map(s=>[s.stage,s.state,s.doc.message])))
  await delay(300)
 }
 throw Error('Soak run timeout')
}
async function cycle(i){
 const begin=performance.now(),duration=2,settings={
  token:crypto.randomUUID(),mode:'FULL_AUTO',provider:'mock',brief:{
   general:{title:'Soak Phase 11.11 '+i,topic:'Chuyển động trong mưa',duration},
   content:{shotSeconds:2},audio:{subtitles:false},output:{height:144},limits:{allowDraft:true}
  }}
 const id=await post('create',settings)
 assert.equal((await post('create',settings)).id,id.id)
 const streams=await Promise.all(Array.from({length:3},()=>fetch(url+'/production-events/'+id.project)))
 const readers=streams.map(s=>s.body.getReader())
 for(const reader of readers)assert.match(Buffer.from((await reader.read()).value).toString(),/update/)
 results.streams+=streams.length
 try{
  const blank=await get(id.id)
  await command('start',blank)
  if(i%4===0){
   await command('pause',await get(id.id))
   await command('resume',await get(id.id))
   results.controls+=2
  }
  if(i%5===1){
   const child=await until(id.id,s=>s.stages.some(x=>x.stage==='VIDEO_GENERATION'&&x.doc.checkpoint?.job))
   await command('cancel',child)
   await command('retry',await get(id.id))
   results.controls+=2
  }
  if(restart&&i%9===3){
   await until(id.id,s=>s.stages.some(x=>x.stage==='VIDEO_GENERATION'&&x.doc.checkpoint?.job))
   await Promise.all(readers.map(r=>r.cancel()))
   await stop();await boot();results.restarts++
  }
  const result=await until(id.id,s=>s.run.state==='COMPLETED')
  assert.equal(result.stages.find(s=>s.stage==='FINAL_VERIFICATION').doc.output.frames,48)
  results.completed++
  write({kind:'run',index:i,elapsedMs:Math.round(performance.now()-begin),firstStageMs:Date.parse(result.stages[0].started)-Date.parse(result.run.created)})
 }catch(error){results.failed++;write({kind:'failure',index:i,message:error.message})}
 finally{await Promise.allSettled(readers.map(r=>r.cancel()))}
}
try{
 await record()
 let next=performance.now()+interval
 for(let i=0;performance.now()<end;i+=width){
  await Promise.all(Array.from({length:width},async(_,j)=>{
   const index=i+j,size=shots(index)
   const meta=await post('estimate',{brief:{general:{duration:size*3},content:{shotSeconds:3}}})
   assert.equal(meta.shots,size)
   await cycle(index)
  }))
  if(performance.now()>=next){await record();next=performance.now()+interval}
 }
 await record()
 write({kind:'summary',home,width,elapsedSeconds:Math.round((performance.now()-began)/1000),...results,samples:metric.length,
  rssStart:metric[0]?.process.rssBytes,rssEnd:metric.at(-1)?.process.rssBytes,rssMax:Math.max(...metric.map(m=>m.process.rssBytes)),
  activeFfmpegAtEnd:metric.at(-1)?.ffmpeg.active,streamsAtEnd:metric.at(-1)?.sseConnections})
 assert.equal(results.failed,0)
 assert.equal(metric.at(-1).ffmpeg.active,0)
}finally{await stop()}
