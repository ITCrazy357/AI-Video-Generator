import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const {chromium}=createRequire(import.meta.url)(process.env.PW || 'playwright-core')
const browser=await chromium.launch({channel:'chrome'})
import {url,home,stop} from './harness.mjs'
try {
 const page=await browser.newPage({viewport:{width:1366,height:850}})
 page.setDefaultTimeout(6000)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const r=route.request()
  const pathname=new URL(r.url()).pathname
  const statusRead=pathname==='/pipeline'&&r.method()==='POST'&&r.postDataJSON()?.op==='list'
  if(new URL(r.url()).origin!==url || (r.method()!=='GET'&&!statusRead&&!['/create','/list','/get','/save','/join'].includes(pathname))){
   requests.push(r.url());return route.abort()
  }
  return route.continue()
 })
 await page.goto(url)
 await page.waitForSelector('#cards video')
 assert(await page.isHidden('#stop'))
 for(const clip of await page.locator('#cards video').all()){
  await clip.scrollIntoViewIfNeeded()
  await clip.evaluate(v=>v.readyState>0?null:new Promise((resolve,reject)=>{
   v.addEventListener('loadedmetadata',resolve,{once:true})
   v.addEventListener('error',reject,{once:true})
  }))
  assert.equal(await clip.evaluate(v=>v.duration),4)
 }
 const out=home+'/phase01'
 fs.mkdirSync(out,{recursive:true})
 const download=async id=>{
  const [d]=await Promise.all([page.waitForEvent('download'),page.click(id)])
  const path=out+'/'+d.suggestedFilename()
  await d.saveAs(path)
  return fs.readFileSync(path,'utf8')
 }
 const demo=JSON.parse(await download('#backup'))
 assert.deepEqual(demo.shots.map(s=>s.file),['demo/1.mp4','demo/2.mp4','demo/3.mp4'])
 const srt=await download('#srt')
 assert.equal(srt.trim(),demo.shots.map((s,i)=>[i+1,['00:00:00,000 --> 00:00:04,000','00:00:04,000 --> 00:00:08,000','00:00:08,000 --> 00:00:12,000'][i],s.line].join('\n')).join('\n\n'))
 await page.evaluate(()=>scrollTo(0,0))
 await page.waitForTimeout(700)
 await page.screenshot({path:out+'/desktop.png',fullPage:true})
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.screenshot({path:out+'/mobile.png',fullPage:true})
 await page.setViewportSize({width:1366,height:850})
 await page.click('#join')
 await page.waitForSelector('#player video')
 await page.waitForFunction(()=>document.querySelector('#player video').duration===12)
 const file=(await page.getAttribute('#player video','src')).slice(1)
 console.log(file)
 const frames=path=>execFileSync(mediaTools().ffmpeg,['-v','error','-i',home+'/'+path,'-an','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(l=>/^0,/.test(l)).map(l=>l.split(',').pop())
 const actual=frames(file)
 assert.equal(actual.length,288)
 assert.deepEqual(actual,demo.shots.flatMap(s=>frames(s.file)))
 console.log('MP4, JSON, SRT OK')
 page.once('dialog',d=>d.accept('Kiểm thử 01'))
 await page.click('#create')
 await page.fill('#idea','Mưa đầu mùa')
 await page.click('#manual')
 await page.locator('.scene textarea').first().fill('Giọt nước')
 await page.waitForFunction(()=>document.querySelector('#saveState').textContent==='Đã lưu')
 await page.reload()
 await page.waitForSelector('.scene')
 assert.equal(await page.inputValue('#idea'),'Mưa đầu mùa')
 assert.equal(await page.locator('.scene textarea').first().inputValue(),'Giọt nước')
 page.once('dialog',d=>d.accept())
 await page.selectOption('#secs','6')
 await page.waitForFunction(()=>document.querySelector('#projects').length===3)
 assert.equal(await page.locator('#projects option').count(),3)
 await page.selectOption('#projects','1')
 await page.waitForFunction(()=>document.querySelector('#secs').value==='4')
 assert.equal(await page.inputValue('#secs'),'4')
 await page.setInputFiles('#import',out+'/kich-ban.json')
 await page.waitForFunction(()=>document.querySelector('#projects').value==='3')
 assert.equal(await page.textContent('#title'),demo.title)
 await page.setInputFiles('#import',{name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...demo,shots:demo.shots.map(s=>({...s,line:123}))}))})
 await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Chọn JSON'))
 await page.click('#srt')
 assert.deepEqual(errors,[])
 assert.equal(await page.locator('#projects option').count(),4)
 assert.deepEqual(requests,[])
 console.log('Projects, persistence, import and offline checks OK')
}finally{await browser.close();await stop()}

