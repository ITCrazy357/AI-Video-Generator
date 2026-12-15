import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'
import {api,home,stop,url} from './harness.mjs'
import {affectedStages,stageKeys} from '../shared/pipeline.mjs'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'

const stats=values=>{
 const sorted=[...values].sort((a,b)=>a-b)
 const at=q=>+sorted[Math.ceil(sorted.length*q)-1].toFixed(2)
 return {median:at(.5),p95:at(.95)}
}
const post=(op,options)=>api('pipeline',{op,...options})
const db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
const timed=async (samples,fn)=>{
 const t=performance.now();const result=await fn();samples.push(performance.now()-t);return result
}
try{
 for(const size of [10,50,100,500]){
  const blank=await api('create',{doc:{title:'Benchmark '+size,ratio:'16:9',count:3,secs:4,audio:false,shots:[]}})
  const timings={initialization:[],dependency:[],query:[],dashboard:[],schedule:[],sse:[]}
  const graph=Object.fromEntries(Array.from({length:size},(_,i)=>['shot'+i,i%5?['shot'+(i-1)]:[]]))
  for(let i=0;i<7;i++){
   const record=await timed(timings.initialization,()=>post('create',{id:blank.id,token:crypto.randomUUID(),mode:'MANUAL',provider:'mock',
    brief:{general:{title:'Lượt '+i,topic:'Dữ liệu benchmark',duration:size*3},content:{shotSeconds:3}}}))
   await timed(timings.dependency,()=>affectedStages(['shot0'],graph))
   await timed(timings.query,()=>db.prepare('SELECT stage,state FROM pipeline_stages WHERE run_id=? ORDER BY position').all(record.id))
   await timed(timings.dashboard,()=>post('get',{run:record.id}))
   const stream=await fetch(url+'/production-events/'+blank.id)
   const reader=stream.body.getReader()
   await reader.read()
   try{
    const t=performance.now()
    await post('run-stage',{run:record.id,stage:stageKeys[0],revision:1})
    await reader.read()
    timings.sse.push(performance.now()-t)
    for(let n=0;n<100;n++){
     const state=await post('get',{run:record.id})
     if(state.run.state==='PAUSED'||state.run.state==='BLOCKED'){
      timings.schedule.push(performance.now()-t);break
     }
     await delay(15)
    }
   }finally{await reader.cancel()}
  }
  console.log(JSON.stringify({kind:'metadata',shots:size,runs:7,units:'ms',clientRss:process.memoryUsage().rss,
   clientCpu:process.cpuUsage(),sqliteBytes:fs.statSync(home+'/data/khung.sqlite').size,
   timings:Object.fromEntries(Object.entries(timings).map(([name,values])=>[name,stats(values)]))}))
 }
}finally{db.close();await stop()}
