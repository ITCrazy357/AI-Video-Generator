import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port,url='http://127.0.0.1:'+port
await new Promise(r=>probe.close(r))
const forbiddenHome=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'kh-demo-092-')),'personal')
const out=process.env.KH_PHASE092_OUTPUT
if(out)fs.mkdirSync(out,{recursive:true})
let server,browser
function env(values={}){
 return {...process.env,APP_MODE:'demo',NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,
  DATABASE_URL:'',DATABASE_DRIVER:'none',STORAGE_PROVIDER:'public',FFMPEG_PATH:'missing-ffmpeg',
  KH_HOME:forbiddenHome,KH_TEXT_LIVE:'0',MEDIA_WORKERS_ENABLED:'0',PORTFOLIO_REPOSITORY_URL:'https://github.com/ITCrazy357/AI-Video-Generator',...values}
}
async function start(){
 server=spawn(process.execPath,['app.mjs'],{env:env(),windowsHide:true,stdio:['ignore','pipe','inherit']})
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Demo startup failed')})])
}
async function stop(){
 if(server?.exitCode===null&&server?.signalCode===null){const done=once(server,'exit');server.kill();await done}
}
const post=(route,b={},headers={})=>fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:url,...headers},body:JSON.stringify(b)})
const api=async body=>{const r=await post('/demo/mock',body);const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j}
const brief={step:'ideas',title:'Demo thử',idea:'Một chiếc bình và một chuyến đi.',genre:'Quảng cáo'}
const noKey=/sk-(?:or-v1-|proj-)[A-Za-z0-9_-]{12,}|github_pat_[A-Za-z0-9_]{16,}/
try{
 await start()
 assert.equal((await (await fetch(url+'/health')).json()).appMode,'demo')
 assert(!fs.existsSync(forbiddenHome))
 const renderOrigin='https://portfolio-check.onrender.com'
 const checkRender=spawn(process.execPath,['--input-type=module','-e',`
  import assert from 'node:assert/strict'
  import {config,configuration} from './backend/config.mjs'
  assert.equal(config.origin,process.env.RENDER_EXTERNAL_URL)
  assert.equal(config.port,10123)
  assert.equal(configuration({...process.env,PUBLIC_ORIGIN:'https://demo.example.com'}).address,'demo.example.com')
  assert.throws(()=>configuration({...process.env,RENDER_EXTERNAL_URL:'http://portfolio-check.onrender.com'}),/PUBLIC_ORIGIN HTTPS/)
  assert.throws(()=>configuration({...process.env,RENDER:'false'}),/PUBLIC_ORIGIN/)
 `],{env:env({NODE_ENV:'production',RENDER:'true',RENDER_EXTERNAL_URL:renderOrigin,PUBLIC_ORIGIN:'',PORT:'10123'}),windowsHide:true,stdio:'inherit'})
 const [renderCode]=await once(checkRender,'exit')
 assert.equal(renderCode,0)
 const pageResponse=await fetch(url)
 const home=await pageResponse.text()
 assert(home.includes('DEMO MODE'))
 assert(home.includes('/frontend/demo/portfolio.js'))
 const legacy=await fetch(url+'/portfolio.js',{redirect:'manual'})
 assert.equal(legacy.status,307)
 assert.equal(legacy.headers.get('location'),'/frontend/demo/portfolio.js')
 assert.match((await fetch(url+'/timeline-model.mjs')).headers.get('content-type'),/^text\/javascript/)
 assert(!pageResponse.headers.has('set-cookie'))
 assert.match(pageResponse.headers.get('content-security-policy'),/frame-ancestors 'none'/)
 assert(!noKey.test(home))
 const poster=await fetch(url+'/portfolio-media/train.r1.jpg')
 assert.equal(poster.headers.get('content-type'),'image/jpeg')
 assert.ok((await poster.arrayBuffer()).byteLength>0)
 for(const target of ['/list','/access','/api-settings.html','/studio','/backup','/database-backup','/recover','/audio-upload/aaa',
  '/timeline','/timeline.html','/production','/quality','/production-events/aaaa','/storage/111/videos/sample.mp4',
  '/backend/config.mjs','/data/khung.sqlite','/.env','/docs/PROGRESS.md','/frontend/local/timeline/timeline.js',
  '/frontend/common/ai-ui.js','/shared/ai-contract.mjs','/frontend/demo/media/train.r1.mp4','/portfolio-media/%2e%2e%2fbackend%2fconfig.mjs']){
  const get=await fetch(url+target)
  assert.equal(get.status,404,target)
  const reply=await post(target,{appMode:'local'})
  assert.equal(reply.status,404,target)
 }
 assert.equal((await fetch(url+'/?appMode=local')).status,200)
 assert.equal((await fetch(url+'/ready?APP_MODE=local').then(r=>r.json())).appMode,'demo')
 assert.equal((await post('/demo/mock',brief,{Origin:'https://foreign.invalid'})).status,403)
 assert.equal((await post('/demo/mock',brief,{'X-Key':'synthetic'})).status,403)
 assert.equal((await post('/demo/mock',{...brief,appMode:'local'})).status,400)
 assert.equal((await post('/demo/mock',{...brief,idea:'x'.repeat(6000)})).status,413)
 assert.equal((await api(brief)).result.ideas.length,3)
 const draft=await api({...brief,step:'screenplay'})
 assert.equal(draft.cost,0)
 assert.equal(draft.result.totalDuration,12)
 const samples=await fetch(url+'/portfolio-media/samples.r1.json')
 const snapshot=await samples.text(),tag=samples.headers.get('etag')
 assert.equal(JSON.parse(snapshot).length,3)
 assert.equal((await fetch(url+'/portfolio-media/samples.r1.json',{headers:{'If-None-Match':tag}})).status,304)
 const media=url+'/portfolio-media/train.r1.mp4'
 const r=await fetch(media,{headers:{Range:'bytes=0-31'}})
 assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,32)
 assert.equal((await fetch(media,{headers:{Range:'bytes=-16'}})).headers.get('content-length'),'16')
 assert.equal((await fetch(media,{headers:{Range:'bytes=900000000-'}})).status,416)
 assert.equal((await fetch(media,{method:'HEAD'})).status,200)
 console.log('PASS mode isolation, allowlist, CORS, body limit, cache, Range, actual Mock')
 if(process.env.PW){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  const first=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:960}})
  const second=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const page=await first.newPage(),other=await second.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url);await other.goto(url)
  await page.getByRole('heading',{name:'Dự án mẫu',exact:true}).waitFor()
  await page.locator('#samplesList article').nth(0).getByRole('button',{name:'Mở bản mẫu'}).click()
  await page.getByRole('heading',{name:'Chuyến tàu cuối',exact:true,level:2}).waitFor()
  await page.getByLabel('Tên cảnh').first().fill('Cảnh A riêng')
  await page.getByRole('button',{name:'Lưu cảnh'}).first().click()
  await page.getByRole('button',{name:'Nhân vật & bối cảnh',exact:true}).click()
  await page.getByLabel('Tên',{exact:true}).first().fill('Lam trong bản sao')
  await page.getByRole('button',{name:'Lưu hồ sơ'}).first().click()
  await page.getByRole('button',{name:'Storyboard',exact:true}).click()
  await page.getByLabel('Prompt',{exact:true}).first().fill('Prompt thử độc lập')
  await page.getByRole('button',{name:'Lưu shot'}).first().click()
  await page.getByRole('button',{name:'Đến hàng đợi'}).click()
  await page.getByRole('button',{name:'Đưa vào hàng đợi · MOCK'}).click()
  await page.getByText('Hoàn tất · video mẫu',{exact:true}).nth(2).waitFor()
  await page.getByRole('button',{name:'Xem clip mẫu',exact:true}).first().click()
  await page.waitForFunction(()=>document.querySelector('#shotDialog video')?.readyState>=2)
  await page.locator('#shotDialog').getByRole('button',{name:'Đóng'}).click()
  await page.getByRole('button',{name:'Kiểm tra chất lượng',exact:true}).click()
  await page.getByRole('button',{name:'Kiểm tra dữ liệu bản dựng'}).click()
  await page.getByText('Đã kiểm tra 3 shot.').waitFor()
  await page.getByRole('button',{name:'Timeline & phụ đề',exact:true}).click()
  await page.getByRole('button',{name:/Minh, vé của cậu đây/}).click()
  await page.getByLabel('Nội dung phụ đề').fill('Phụ đề đã sửa.')
  await page.getByRole('button',{name:'Lưu clip'}).click()
  await page.getByText('Phụ đề đã sửa. · 0.00 giây').waitFor()
  await page.locator('#monitor video.layer').first().waitFor()
  await page.waitForFunction(()=>document.querySelector('[data-seek-ready-ms]')!==null)
  await page.getByRole('button',{name:'Phát',exact:true}).click()
  await page.waitForFunction(()=>[...document.querySelectorAll('#layers video')].some(v=>!v.paused&&v.currentTime>4.1))
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click()
  const [sub]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Tải SRT'}).click()])
  assert.match(fs.readFileSync(await sub.path(),'utf8'),/Phụ đề đã sửa/)
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Tải JSON'}).click()])
  assert.equal(JSON.parse(fs.readFileSync(await json.path(),'utf8')).project.board.shots[0].prompt,'Prompt thử độc lập')
  if(out)await page.screenshot({path:path.join(out,'demo-timeline.png'),fullPage:true})
  for(let i=0;i<3;i++){
   await other.locator('#samplesList article').nth(i).getByRole('button',{name:'Mở bản mẫu'}).click()
   assert.equal(await other.getByLabel('Tên cảnh').first().inputValue(),['Tấm vé','Chất liệu','Bay hơi'][i])
  }
  await other.locator('#newProject input[name=title]').fill('Dự án tự tạo')
  await other.getByRole('button',{name:'Tạo dự án tạm',exact:true}).click()
  await other.getByLabel('Ý tưởng video').fill('Video thử về bình giữ nhiệt.')
  await other.getByRole('button',{name:'Đề xuất ý tưởng · MOCK'}).click()
  await other.getByRole('button',{name:'Dùng ý tưởng này'}).first().waitFor()
  await other.getByRole('button',{name:'Tạo kịch bản · MOCK'}).click()
  await other.getByLabel('Hành động').first().waitFor()
  await other.getByRole('button',{name:'Lập storyboard từ kịch bản'}).click()
  await other.locator('textarea[aria-label=Prompt]').first().waitFor()
  assert(await other.evaluate(()=>{
   const nav=document.querySelector('#stageNav')
   const selected=nav.querySelector('[aria-pressed="true"]')
   const rect=selected.getBoundingClientRect()
   const editorTop=document.querySelector('#editor').getBoundingClientRect().top
   return selected.textContent==='Storyboard'&&rect.left>=0&&rect.right<=innerWidth+1&&
    rect.top>=0&&editorTop>0&&editorTop<innerHeight/2&&document.documentElement.scrollWidth<=innerWidth+1
  }),'Bước Storyboard và phần chỉnh sửa phải hiện ngay sau khi lập storyboard trên mobile')
  assert.equal(await other.getByText('hết Token API',{exact:false}).count(),0)
  if(out)await other.screenshot({path:path.join(out,'demo-mobile.png'),fullPage:true})
  await stop();await start()
  await page.reload()
  await page.getByRole('button',{name:'Timeline & phụ đề',exact:true}).click()
  await page.getByText('Phụ đề đã sửa. · 0.00 giây').waitFor()
  assert.equal(await (await fetch(url+'/portfolio-media/samples.r1.json')).text(),snapshot)
  await page.getByRole('button',{name:'Khôi phục Demo',exact:true}).click()
  await page.locator('#resetDialog').getByRole('button',{name:'Khôi phục',exact:true}).click()
  await page.locator('#workspace').waitFor({state:'hidden'})
  assert.equal(await other.getByRole('heading',{name:'Dự án tự tạo',exact:true}).count(),1)
  const denied=await browser.newContext()
  await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Denied')}}))
  const p=await denied.newPage()
  await p.goto(url)
  await p.getByText('Trình duyệt đang chặn lưu trữ.',{exact:false}).waitFor()
  await p.locator('#samplesList article').first().getByRole('button',{name:'Mở bản mẫu'}).click()
  await p.getByRole('heading',{name:'Chuyến tàu cuối',exact:true,level:2}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS Chrome desktop/mobile, three samples, temporary project, scripts, assets, storyboard, mock queue, playback, QC, Timeline, exports, reset, storage denied and restart')
 }
 let limited=false
 for(let i=0;i<35;i++){
  const q=await post('/demo/mock',brief)
  if(q.status===429){assert.equal(q.headers.get('retry-after'),'60');limited=true;break}
 }
 assert(limited)
 console.log('PASS bounded mock requests')
 for(const values of [{APP_MODE:'bad'},{KH_TEXT_LIVE:'1'},{MEDIA_WORKERS_ENABLED:'1'},{DATABASE_URL:'postgresql://test@127.0.0.1/forbidden'}]){
  const child=spawn(process.execPath,['app.mjs'],{env:env(values),windowsHide:true,stdio:'ignore'})
  const [code]=await once(child,'exit');assert.equal(code,1)
 }
 assert(!fs.existsSync(forbiddenHome))
 console.log('PASS unsafe config refused and local database untouched')
}finally{await browser?.close();await stop()}
