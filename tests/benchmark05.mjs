import {api,stop,url,home} from './harness.mjs'
import {longScript} from './long05.mjs'
import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {plan} from '../shared/planning.mjs'
import {validateManifest} from '../shared/production.mjs'
const browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
const results=[]
try{
 for(const shots of [10,50,100,500]){
  const data=await longScript(),{id,rev,seq}=data
  const doc=plan(data,data.scripts[0],{min:.2,max:60,preferred:300/shots,clips:'',fps:30})
  assert.equal(doc.shots.length,shots)
  await api('board',{op:'save',id,rev,seq,doc})
  const page=await browser.newPage({viewport:{width:1580,height:960}})
  const client=await page.context().newCDPSession(page)
  let t=performance.now()
  await page.goto(url+'/storyboard.html?id='+id)
  await page.waitForSelector('.card')
  const loadMs=Math.round(performance.now()-t)
  t=performance.now()
  await page.locator('[data-key=title]').fill('Biên tập thử')
  await page.waitForFunction(()=>document.querySelector('#sync').textContent.includes('Đã lưu'))
  const editSaveMs=Math.round(performance.now()-t)
  await client.send('HeapProfiler.collectGarbage')
  const heapMiB=+((await client.send('Runtime.getHeapUsage')).usedSize/1048576).toFixed(2)
  await page.click('#export')
  t=performance.now()
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('Production Manifest',{exact:true}).click()])
  const path=home+'/manifest.json'
  await download.saveAs(path)
  const exportMs=Math.round(performance.now()-t)
  validateManifest(JSON.parse(fs.readFileSync(path)))
  const result={shots,loadMs,editSaveMs,heapMiB,exportMs,bytes:fs.statSync(path).size}
  results.push(result);console.log(result)
  await page.context().close()
 }
 fs.mkdirSync('examples/phase05',{recursive:true})
 fs.writeFileSync('examples/phase05/benchmark.json',JSON.stringify({chrome:browser.version(),node:process.version,platform:process.platform,results},null,2))
}finally{await browser.close();await stop()}
