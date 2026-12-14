import fs from 'node:fs'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {createRequire} from 'node:module'

const base=process.env.KH_PHASE092_BENCH_URL
assert(base&&process.env.PW)
const reportFile=process.env.KH_PHASE092_REPORT||'output/phase092/browser-bench.json'
const browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const groups=[]
function stats(values){
 const ordered=[...values].sort((a,b)=>a-b),at=p=>+ordered[Math.ceil(p*ordered.length)-1].toFixed(1)
 return {count:values.length,p50Ms:at(.50),p95Ms:at(.95),maxMs:at(1)}
}
try{
 for(const count of [1,3,5,10]){
  const clients=await Promise.all(Array.from({length:count},async()=>({ctx:await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'reduce'})})))
  try{
   const pages=await Promise.all(clients.map(client=>client.ctx.newPage()))
   const trials=await Promise.all(pages.map(async(page,index)=>{
    const metrics={}
    async function measure(name,fn){
     const time=performance.now();await fn();metrics[name]=performance.now()-time
    }
    async function playback(name,selector,play){
     try{
      await measure(name,async()=>{
       await play()
       await page.waitForFunction(s=>[...document.querySelectorAll(s)].some(v=>!v.paused&&v.currentTime>=.1),
        selector,{polling:50,timeout:15000})
      })
     }catch(error){
      if(error.name!=='TimeoutError')throw error
      metrics[name]=null
      console.warn(JSON.stringify({sessions:count,client:index+1,metric:name,timeoutMs:15000,
       media:await page.locator(selector).evaluateAll(videos=>videos.map(v=>({time:v.currentTime,readyState:v.readyState,paused:v.paused,error:v.error?.code})))}))
     }
    }
    await measure('dashboard',async()=>{
     await page.goto(base,{waitUntil:'domcontentloaded'})
     await page.locator('#samplesList article').last().waitFor()
    })
    await playback('samplePlayback','#featuredVideo',()=>page.locator('#samplesList article').nth(index%3)
     .getByRole('button',{name:'Xem video mẫu'}).click())
    await page.locator('#featuredVideo').evaluate(v=>v.pause())
    await measure('sample',async()=>{
     await page.locator('#samplesList article').nth(index%3).getByRole('button',{name:'Mở bản mẫu'}).click()
     await page.locator('#workspace').waitFor()
    })
    await measure('storyboard',async()=>{
     await page.getByRole('button',{name:'Storyboard',exact:true}).click()
     await page.locator('textarea[aria-label=Prompt]').first().waitFor()
    })
    await measure('timeline',async()=>{
     await page.getByRole('button',{name:'Timeline & phụ đề',exact:true}).click()
     await page.locator('#monitor video').first().waitFor()
     await page.waitForFunction(()=>document.querySelector('[data-seek-ready-ms]')!==null)
    })
    await playback('timelinePlayback','#layers video',async()=>{
     await page.locator('#monitor').scrollIntoViewIfNeeded()
     await page.locator('#editor').getByRole('button',{name:'Phát',exact:true}).click()
    })
    await measure('readApi',async()=>{assert.equal((await (await fetch(base+'/demo/config')).json()).mode,'demo')})
    await measure('rangeMedia',async()=>{
     const r=await fetch(base+'/portfolio-media/train.r1.mp4',{headers:{Range:'bytes=0-8191'}})
     assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,8192)
    })
    await measure('mockApi',async()=>{
     const r=await fetch(base+'/demo/mock',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},
      body:JSON.stringify({step:'ideas',title:'Benchmark',idea:'Một cảnh kiểm thử',genre:'Tự do'})})
     assert(r.ok);assert.equal((await r.json()).mode,'mock')
    })
    return metrics
   }))
   const metrics=Object.fromEntries(Object.keys(trials[0]).map(name=>{
    const values=trials.map(m=>m[name]).filter(value=>value!==null)
    return [name,{...(values.length?stats(values):{count:0,p50Ms:null,p95Ms:null,maxMs:null}),timeouts:trials.length-values.length}]
   }))
   groups.push({sessions:count,metrics})
   fs.writeFileSync(reportFile,JSON.stringify({mode:'demo',groups},null,2))
  }finally{await Promise.all(clients.map(client=>client.ctx.close()))}
 }
}finally{await browser.close()}
console.log(JSON.stringify(groups))
