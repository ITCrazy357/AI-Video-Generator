import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'

// Invoked with cwd at the source tree being measured. The harness creates its own KH_HOME.
const {api,stop}=await import(pathToFileURL(join(process.cwd(),'tests','harness.mjs')))
const count=Number(process.env.KH_MEDIA_BENCH_RUNS??3)
assert(Number.isInteger(count)&&count>=1&&count<=10)
const measures=[]
try{
 for(let i=0;i<count;i++){
  const began=performance.now(),path='pipeline'
  const value=await api(path,{op:'create',mode:'FULL_AUTO',provider:'mock',token:crypto.randomUUID(),
   brief:{general:{title:'So sánh media '+i,topic:'Ngoài hiên',duration:12},audio:{subtitles:false},
    output:{height:144},limits:{allowDraft:true,concurrency:1}}})
  await api(path,{op:'start',run:value.id,revision:1})
  let completed
  for(let tick=0;tick<750;tick++){
   const state=await api(path,{op:'get',run:value.id})
   if(state.run.state==='COMPLETED'){completed=state;break}
   assert.equal(state.run.state,'RUNNING',JSON.stringify(state.events.slice(0,3)))
   await delay(120)
  }
  assert(completed)
  const final=completed.stages.find(x=>x.stage==='FINAL_VERIFICATION')
  const render=completed.stages.find(x=>x.stage==='FINAL_RENDER')
  assert.equal(final.doc.output.frames,288)
  const sample={wallMs:Math.round(performance.now()-began),renderMs:render.durationMs,verifyMs:final.durationMs,bytes:final.doc.output.bytes}
  measures.push(sample)
  console.log(JSON.stringify(sample))
 }
 console.log(JSON.stringify({runs:count,medianWallMs:measures.map(x=>x.wallMs).sort((a,b)=>a-b)[Math.floor(count/2)],
  p95WallMs:Math.max(...measures.map(x=>x.wallMs))}))
}finally{await stop()}
