import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import {url,api,home,boot,stop} from './harness.mjs'

await stop()
process.env.KH_TEST_AI_MODE='cloud'
await boot()
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.setDefaultTimeout(8000)
const out=process.env.KH_PHASE133_EVIDENCE||home
mkdirSync(out,{recursive:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
let hold,requests=0,fail=false,pending=false
const defer=action=>{hold={action,...Promise.withResolvers()}}
const idle=()=>page.waitForFunction(()=>!document.querySelector('#page').inert&&!document.querySelector('[aria-busy=true]')&&!document.querySelector('#aiProgress').textContent)
const btn=op=>page.locator('[data-do="'+op+'"]')
const progress=page.locator('#aiProgress')
const capture=async name=>{
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.screenshot({path:out+'/'+name+'.png'})
}
await page.route('**/*',async route=>{
 const r=route.request(),u=new URL(r.url())
 if(u.origin!==url)return route.abort()
 if(r.method()!=='POST')return route.continue()
 const body=r.postDataJSON()
 if(u.pathname==='/access'&&body.op==='check')return route.fulfill({json:{allowed:true}})
 if(u.pathname!=='/pipeline')return route.continue()
 if(hold?.action===body.action)await hold.promise
 if(body.action==='quote')return route.fulfill({json:{summary:'Dự toán thử',images:[],confirmation:'fixture'}})
 if(['submit','poll'].includes(body.action)){
  requests++
  if(fail)return route.fulfill({status:503,json:{error:'Lỗi thử nghiệm'}})
  if(body.kind==='kling')pending=true
  if(body.kind==='poll')pending=false
  return route.fulfill({json:{message:'Hoàn tất thử nghiệm'}})
 }
 if(pending&&body.action==='open'){
  const response=await route.fetch()
  const doc=await response.json()
  doc.pending=[doc.story.scenes[0].shots[0].id]
  return route.fulfill({json:doc})
 }
 return route.continue()
})
try{
 await page.goto(url+'/pipeline.html')
 await page.locator('[data-key=idea]').fill('Một chuyến tàu')
 const id=new URL(page.url()).searchParams.get('id')
 const checkBusy=async(op,pattern)=>{
  await progress.filter({hasText:pattern}).waitFor()
  assert.equal(await page.locator('#page').getAttribute('aria-busy'),'true')
  assert(await btn(op).evaluate(b=>b.classList.contains('ai-wait')&&b.closest('[inert]')!==null))
 }
 defer('quote')
 await btn('text').click()
 await checkBusy('text',/lập dự toán/)
 await capture('quote')
 hold.resolve()
 await page.locator('#consent').waitFor()
 assert(!await progress.isVisible())
 await page.keyboard.press('Escape')
 await idle()
 assert.equal(requests,0)
 assert.equal(await btn('text').innerText(),'Xem dự toán kịch bản')
 const send=async(op,pattern)=>{
  defer('submit')
  await btn(op).click()
  await page.locator('#consent button[value=send]').click()
  await checkBusy(op,pattern)
  await capture(op)
  hold.resolve()
  await idle()
 }
 await send('text',/viết kịch bản/)
 assert.equal(requests,1)
 await page.locator('[data-key=source]').fill('Cảnh đầu\nCảnh tiếp theo')
 await btn('split').click()
 await btn('add').click()
 await btn('approve').click()
 await page.locator('[data-scene="2"] [aria-invalid=true]').waitFor()
 await idle()
 assert.match(await page.locator('#message').innerText(),/Cảnh 3 đang trống/)
 await capture('empty-scene')
 const entry=await api('pipeline',{op:'story',action:'open',id})
 assert.equal(entry.story.approved,false)
 assert.equal(entry.story.step,1)
 const invalid={...entry.story,step:2,approved:true}
 const rejection=await api('pipeline',{op:'story',action:'save',id,rev:entry.rev,title:entry.title,story:invalid},400)
 assert.match(rejection.error,/Cảnh 3/)
 await btn('remove:2').click()
 await page.locator('[data-scene="2"]').waitFor({state:'detached'})
 await idle()
 assert.equal(await page.locator('[data-scene]').count(),2)
 // Reopen a draft persisted by the old UI after the failed approval.
 const current=await api('pipeline',{op:'story',action:'open',id})
 await page.evaluate(({id,draft})=>sessionStorage.setItem('kh-story-'+id,JSON.stringify(draft)),{id,draft:{rev:current.rev,title:entry.title,story:invalid}})
 await page.reload()
 await btn('step:1').click()
 await page.locator('[data-scene="2"] [aria-invalid=true]').waitFor()
 await page.locator('[data-scene="2"] [data-key=visual]').fill('Mặt trời mọc')
 await btn('approve').click()
 await btn('imageAI').waitFor()
 assert.equal(await page.locator('aside button').count(),3)
 await page.setViewportSize({width:390,height:844})
 await page.emulateMedia({reducedMotion:'reduce'})
 fail=true
 await send('imageAI',/tạo ảnh cho cảnh 1/)
 assert.match(await page.locator('#message').innerText(),/Lỗi thử nghiệm/)
 assert(!await progress.isVisible())
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.setViewportSize({width:1366,height:768})
 fail=false
 await btn('skip').click()
 await send('kling',/tới Kling/)
 await page.locator('span.ai-wait').waitFor()
 defer('poll')
 await btn('poll').click()
 await checkBusy('poll',/kiểm tra tác vụ Kling/)
 await capture('poll')
 hold.resolve()
 await idle()
 assert.equal(requests,4)
 assert.equal(await page.locator('.ai-wait').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS delayed quote, cancel, text, mobile image failure, Kling and poll, empty scene removal, restored invalid draft and approval')
}finally{
 hold?.resolve()
 await browser.close()
 await stop()
}
