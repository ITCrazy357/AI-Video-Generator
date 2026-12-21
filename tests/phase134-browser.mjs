import {mediaTools} from '../backend/media-tools.mjs'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {url,api,home,boot,stop} from './harness.mjs'

await stop()
process.env.KH_TEST_AI_MODE='cloud'
await boot()
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
const page=await browser.newPage({viewport:{width:1366,height:768}})
await page.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort())
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
page.setDefaultTimeout(9000)
const out=process.env.KH_PHASE133_EVIDENCE||'output/phase134'
fs.mkdirSync(out,{recursive:true})
const capture=async name=>{
 const media=page.locator('.screen video,#result video')
 if(await media.count()){
  await media.evaluate(async video=>{video.muted=true;await video.play()})
  await page.waitForFunction(()=>document.querySelector('.screen video,#result video')?.currentTime>.35)
  await media.evaluate(video=>video.pause())
 }
 for(const [width,height] of [[1366,768],[1920,1080],[390,844]]){
  await page.setViewportSize({width,height})
  if(await page.locator('.screen video,#result video').count())
   await page.waitForFunction(()=>document.querySelector('.screen video,#result video')?.readyState>=2)
  await page.waitForTimeout(300)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' '+width)
  await page.screenshot({path:out+'/'+name+'-'+width+'.png'})
 }
 await page.setViewportSize({width:1366,height:768})
}
const click=async name=>page.getByRole('button',{name,exact:true}).first().click()
const loaded=()=>page.waitForFunction(()=>document.querySelector('#page')?.innerText.length>20&&!document.querySelector('#page').inert)
const file=async(kind,name)=>{await page.locator('[data-file="'+kind+'"]').first().setInputFiles(home+'/'+name);await loaded()}
try{
 const old=await api('create',{doc:{title:'Kịch bản trước đây',count:1,secs:4,ratio:'16:9',audio:true,shots:[{beat:'Ngoài phố',line:'Câu chuyện ngày xưa',prompt:'Mưa'}]}})
 await page.goto(url+'/studio.html?id='+old.id+'&v=3#scene')
 await loaded()
 assert.equal(await page.locator('[data-key=text]').inputValue(),'Câu chuyện ngày xưa')
 assert(page.url().includes('v=3')&&page.url().endsWith('#scene'))
 await page.goto(url)
 await loaded()
 assert.equal(await page.locator('nav a').count(),3)
 await page.getByRole('link',{name:/Tạo video/}).last().click()
 await page.waitForSelector('[data-key=source]')
 const id=new URL(page.url()).searchParams.get('id')
 assert(id&&id!==old.id)
 await page.locator('[data-key=title]').fill('Một lá thư')
 await page.locator('[data-key=source]').fill('Lan: Mình đã nhận lá thư.')
 await click('Dùng nguyên văn')
 await click('Duyệt nội dung và chọn hình')
 await page.waitForSelector('[data-key=image]')
 const ff=mediaTools().ffmpeg
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=c=0x487e91:s=360x640','-frames:v','1',home+'/cover.png'],{windowsHide:true})
 await file('image','cover.png')
 await capture('image')
 const [early]=await Promise.all([page.waitForEvent('download'),click('Tải lời đọc')])
 assert.equal(fs.readFileSync(await early.path(),'utf8'),'Mình đã nhận lá thư.')
 await click('Dùng ảnh này')
 await page.waitForSelector('[data-key=seconds]')
 await page.locator('[data-key=seconds]').fill('4')
 await click('Dựng ảnh tĩnh bằng FFmpeg')
 await page.waitForSelector('video')
 await capture('clip')
 await click('Duyệt clip')
 await page.waitForSelector('#drop')
 await click('Chờ tôi nhập giọng')
 await page.getByText(/Bạn có thể đóng trang/).waitFor()
 await click('Sao chép lời đọc')
 const [reading]=await Promise.all([page.waitForEvent('download'),click('Tải lời đọc')])
 assert.equal(fs.readFileSync(await reading.path(),'utf8'),'Mình đã nhận lá thư.')
 await page.reload()
 await page.waitForSelector('#drop')
 assert.equal(new URL(page.url()).searchParams.get('id'),id)
 await click('Tải tư liệu cho CapCut')
 await click('Tải bộ tư liệu')
 await page.waitForSelector('#downloads a')
 await click('Dựng tự động bằng FFmpeg')
 await page.locator('[data-key=silent]').check()
 await click('Dựng và xem MP4')
 await page.locator('[data-do=cancelRender]').waitFor()
 page.once('dialog',dialog=>dialog.accept())
 await page.locator('[data-do=cancelRender]').press('Enter')
 await page.locator('#result').getByText(/Đã hủy dựng phim/).waitFor()
 assert.equal(await page.locator('#result video').count(),0)
 assert.match(await page.locator('#message').innerText(),/Đã hủy/)
 await capture('cancelled')
 let outstanding=0,peak=0
 await page.route(url+'/pipeline',async route=>{
  if(route.request().postDataJSON().action!=='status')return route.fallback()
  peak=Math.max(peak,++outstanding)
  try{
   const response=await route.fetch()
   await new Promise(resolve=>setTimeout(resolve,500))
   await route.fulfill({response})
  }finally{outstanding--}
 })
 await click('Dựng và xem MP4')
 await page.waitForSelector('#result video',{timeout:60000})
 assert.equal(peak,1,'Only one progress read may be pending on a slow connection')
 await page.unroute(url+'/pipeline')
 await capture('render')
 execFileSync(ff,['-v','error','-f','lavfi','-i','sine=f=550:d=4','-ar','48000',home+'/voice.mp3'],{windowsHide:true})
 await file('voice','voice.mp3')
 await page.locator('[data-key=confirmed]').check()
 await click('Dựng và xem MP4')
 await page.waitForSelector('#result video',{timeout:60000})
 await capture('voice')
 await page.keyboard.press('Control+k')
 await page.locator('#palette a').last().click()
 await page.waitForSelector('#key')
 await capture('settings')
 await page.getByRole('link',{name:'Quay lại dự án'}).click()
 await page.waitForSelector('#result video')
 await page.locator('nav a').first().click()
 await loaded()
 await capture('projects')
 await page.locator('article').first().getByText('Tiếp tục').click()
 await page.waitForSelector('#result video')
 assert.equal(new URL(page.url()).searchParams.get('id'),id)
 // A long list is vertical on laptops and horizontal on narrow screens.
 const long=await api('create',{doc:{title:'Chọn cảnh',count:3,secs:4,ratio:'9:16',audio:false,shots:[]}})
 const {splitScript}=await import('../shared/story.mjs')
 const entry=await api('pipeline',{op:'story',action:'open',id:long.id})
 Object.assign(entry.story,{duration:120,approved:true,step:2,scenes:splitScript(Array.from({length:30},(_,i)=>'Mốc '+(i+1)).join('\n'),120)})
 await api('pipeline',{op:'story',action:'save',id:long.id,rev:entry.rev,title:long.title,story:entry.story})
 await page.goto(url+'/pipeline.html?id='+long.id)
 await page.locator('[data-do="select:29"]').click()
 const inView=()=>page.waitForFunction(()=>{
  const b=document.querySelector('aside .selected')
  if(b?.dataset.do!=='select:29')return false
  const outer=b.parentElement.getBoundingClientRect(),inner=b.getBoundingClientRect()
  return inner.left>=outer.left&&inner.top>=outer.top&&inner.bottom<=outer.bottom&&inner.right<=outer.right
 })
 await inView()
 await page.setViewportSize({width:390,height:844})
 await inView()
 await page.reload()
 await inView()
 assert.deepEqual(errors,[])
 console.log('PASS legacy, create, autosave, image, FFmpeg still, reading, MP3, CapCut, MP4, Ctrl K, resume, 1366/1920/390')
}catch(e){
 console.error(await page.locator('#message').innerText(),(await page.locator('body').innerText()).slice(0,500),errors)
 throw e
}finally{await browser.close();await stop()}
