import {createRequire} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {stop,home,url} from './harness.mjs'
import {extended,makeBoard,args,create,production,when,complete} from './phase06-fixtures.mjs'

const browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
const db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
const summary=xs=>Object.fromEntries(Object.keys(xs[0]).map(k=>{
 const s=xs.map(x=>x[k]).sort((a,b)=>a-b)
 return [k,{min:s[0],median:s[1],max:s.at(-1)}]
}))
const measure=async fn=>{const t=performance.now(),value=await fn();return {value,ms:+(performance.now()-t).toFixed(2)}}
const results=[]
try{
 for(const shots of [10,50,100,500]){
  const b=await makeBoard(await extended([150,150]),{preferred:300/shots,min:.2,max:60,clips:'',fps:24},true)
  assert.equal(b.doc.shots.length,shots)
  const value=structuredClone((await production(b.id,'overview')).preferences)
  value.limits={...value.limits,local:1,mock:1,total:1}
  await production(b.id,'preferences',{value})
  const settings={mode:'MOCK_GENERATION',height:144,delay:1100}
  const measurements=[]
  for(let i=0;i<3;i++){
   const plan=await measure(()=>production(b.id,'plan',{...args(b),settings}))
   assert.equal(plan.value.errors.length,0);assert.equal(plan.value.order.length,shots)
   const created=await measure(()=>create(b,{settings,paused:true}))
   const batch=created.value.id
   const sql=await measure(()=>db.prepare('SELECT status,count(*) FROM generation_jobs WHERE batch=? GROUP BY status').all(batch))
   assert.equal(sql.value.reduce((n,row)=>n+row['count(*)'],0),shots)
   const init=await measure(async()=>{
    await production(b.id,'batch',{batch,action:'resume'})
    await when(b,batch,s=>s.jobs.some(j=>j.status==='RUNNING'),6000)
    await production(b.id,'batch',{batch,action:'pause'})
   })
   const page=await browser.newPage({viewport:{width:1440,height:900}})
   const chrome=await page.context().newCDPSession(page)
   const load=await measure(async()=>{
    await page.goto(url+'/video-production.html?id='+b.id+'&board='+b.board+'&version='+b.version)
    await page.waitForSelector('#shotList button')
   })
   await chrome.send('HeapProfiler.collectGarbage')
   const heap=(await chrome.send('Runtime.getHeapUsage')).usedSize/1048576
   await page.context().close()
   await production(b.id,'batch',{batch,action:'stop'})
   await when(b,batch,s=>s.jobs.every(j=>['COMPLETED','CANCELLED','FAILED'].includes(j.status)),20000)
   measurements.push({planDependencyMs:plan.ms,queueCreationMs:created.ms,sqliteReadMs:sql.ms,
    scheduleObservePauseMs:init.ms,uiLoadMs:load.ms,heapMiB:+heap.toFixed(2)})
  }
  const result={shots,measurements,summary:summary(measurements)}
  results.push(result)
  console.log(JSON.stringify({shots,summary:result.summary}))
 }
 fs.mkdirSync('examples/phase06',{recursive:true})
 fs.writeFileSync('examples/phase06/metadata-benchmark.json',JSON.stringify({node:process.version,browser:browser.version(),trials:3,results},null,2))
}finally{db.close();await browser.close();await stop()}
