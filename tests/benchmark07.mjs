import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {api,home,url,stop} from './harness.mjs'
import {sample,extended,makeBoard,args,upload} from './phase06-fixtures.mjs'
import {ff} from './quality-dataset.mjs'
import {setTimeout as delay} from 'node:timers/promises'
const qc=(id,op,b={})=>api('quality',{id,op,...b})
const time=async fn=>{const t=performance.now();const data=await fn();return {data,ms:+(performance.now()-t).toFixed(2)}}
const browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
const metadata=[],media=[]
async function wait(id,run){
 let state
 for(let i=0;i<1500;i++){
  state=await qc(id,'state',{run})
  if(state.done)return state.items[0]
  await delay(80)
 }
 throw Error('Analysis timed out '+JSON.stringify(state).slice(0,200))
}
try{
 for(const count of [10,50,100,500]){
  const b=await makeBoard(await extended([150,150]),{preferred:300/count,min:.2,max:60,clips:'',fps:24})
  assert.equal(b.doc.shots.length,count)
  const row=[]
  for(let i=0;i<3;i++){
   const queued=await time(()=>qc(b.id,'enqueue',{...args(b),scope:'storyboard',token:crypto.randomUUID(),paused:true}))
   const run=queued.data.id
   const state=await time(()=>qc(b.id,'state',{run}));assert.equal(state.data.items.length,count)
   const page=await browser.newPage({viewport:{width:1400,height:900}})
   const session=await page.context().newCDPSession(page)
   const ui=await time(async()=>{await page.goto(url+'/quality.html?id='+b.id+'&run='+run);await page.waitForSelector('#shots button')})
   await session.send('HeapProfiler.collectGarbage')
   const heap=(await session.send('Runtime.getHeapUsage')).usedSize/1048576
   await page.context().close()
   const exp=await time(()=>qc(b.id,'report',{run}))
   await qc(b.id,'queue',{run,action:'cancel'})
   row.push({queueMs:queued.ms,stateMs:state.ms,uiMs:ui.ms,heapMiB:+heap.toFixed(2),reportMs:exp.ms})
  }
  const summary=Object.fromEntries(Object.keys(row[0]).map(k=>{
   const a=row.map(x=>x[k]).sort((x,y)=>x-y);return [k,{min:a[0],median:a[1],max:a[2]}]
  }))
  metadata.push({shots:count,summary,trials:row});console.log(count,summary)
 }
 const base=await sample(0)
 const files=[['examples/phase06/Rough-Cut-12s.mp4','12s.mp4'],['examples/phase06/Rough-Cut-5m.mp4','300s.mp4']]
 for(const [name,width,height,duration] of [['30s',640,360,30],['60s',640,360,60],['720p',1280,720,6],['1080p',1920,1080,6]]){
  const f=home+'/'+name+'.mp4'
  ff(['-f','lavfi','-i','testsrc2=size='+width+'x'+height+':rate=24','-t',String(duration),'-threads','2','-c:v','libx264','-preset','ultrafast',f])
  files.push([f,name+'.mp4'])
 }
 for(const [file,name] of files){
  const s=await upload(base.id,file,name)
  for(const mode of ['Quick','Standard','Deep']){
   const input={scope:'import',importId:s.id,settings:{mode}}
   const t=await time(()=>qc(base.id,'enqueue',{...input,token:crypto.randomUUID()}))
   const started=t.data.id
   const item=await wait(base.id,started);assert.equal(item.state,'COMPLETED',item.error)
   const v=await qc(base.id,'detail',{item:item.id})
   const copy=await qc(base.id,'enqueue',{...input,token:crypto.randomUUID()})
   const cached=await wait(base.id,copy.id)
   const ev=await time(()=>qc(base.id,'evidence',{item:item.id,index:Math.floor(s.meta.frames/2)}))
   const exp=await time(()=>qc(base.id,'report',{run:started}))
   const values={name,mode,size:[s.meta.width,s.meta.height],seconds:s.meta.seconds,decodedFrames:s.meta.frames,
    sampled:v.report.metrics.sampled,inputBytes:s.meta.bytes,ffmpegScanMs:Math.round(v.report.sampleMs),framesPerSecond:+v.report.samplesPerSecond.toFixed(2),
    durationMs:item.duration_ms,queueMs:v.report.performance?.queueMs,nodePeakRssMiB:v.report.performance?.nodePeakRssKiB/1024,
    nodeCpuMs:v.report.performance?.nodeCpuMs,cacheHit:!!cached.cacheFrom,cacheReadMs:cached.duration_ms,evidenceMs:ev.ms,
    evidenceBytes:fs.statSync(home+'/'+ev.data.file).size,reportMs:exp.ms}
   media.push(values);console.log(name,mode,values.durationMs,values.sampled,values.cacheHit)
  }
 }
 fs.mkdirSync('examples/phase07',{recursive:true})
 fs.writeFileSync('examples/phase07/benchmark.json',JSON.stringify({node:process.version,chrome:browser.version(),metadata,media},null,2))
}finally{await browser.close();await stop()}
