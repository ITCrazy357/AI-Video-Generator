import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const child=spawnSync(process.execPath,['tests/phase132.mjs','--connections'],{stdio:'inherit',windowsHide:true})
 process.exitCode=child.status??1
}

// Reuse the local HTTP fixtures and teardown in phase132.mjs --connections.
export async function connections({api,url,home,start,stop,key,directKey,router,direct,calls,other}){
 const evidence=process.env.KH_PHASE133_EVIDENCE||home
 mkdirSync(evidence,{recursive:true})
 const list=()=>api('access',{op:'list'})
 const base={group:'text',mode:'cloud',provider:'openai',model:direct}
 const initial=await list()
 assert(initial.localControl&&!initial.enabled)
 const grant={...base,op:'cloud',enabled:true,challenge:initial.challenge,confirmed:true}
 await api('access',{...grant,confirmed:false},403)
 await api('access',grant,403,{session:other})
 await api('access',grant)
 await api('access',grant,403)
 await api('access',{...base,op:'save'},400,{credential:key})
 await api('access',{...base,op:'save'},200,{credential:directKey})
 await api('access',{...base,op:'save',remember:true,confirmed:true,challenge:(await list()).challenge},400)
 assert(!(await list()).vault.saved.length)
 assert.equal(calls().all,0)
 console.log('PASS session challenge, cross-provider refusal and no implicit persistence')
 assert(process.env.PW,'Chrome and PW required')
 const browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
 try{
  const context=await browser.newContext({viewport:{width:1366,height:768}})
  const errors=[]
  await context.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
  context.on('page',p=>{
   p.on('pageerror',error=>errors.push(error.name))
   p.on('dialog',d=>d.accept())
   p.setDefaultTimeout(8500)
  })
  const page=await context.newPage()
  const goto=async p=>{await p.goto(url+'/api-settings.html#overview');await p.waitForSelector('#secret')}
  const click=selector=>page.click(selector)
  const action=name=>page.getByRole('button',{name,exact:true}).click()
  const marked=()=>page.waitForSelector('#secret[readonly]')
  const ready=()=>page.waitForSelector('#state[data-ready=true]')
  const stable=async()=>{
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow')
   assert(await page.evaluate(()=>[...document.querySelectorAll('main button,main input,main select,main a')].every(el=>{
    if(!el.getClientRects().length)return true
    const r=el.getBoundingClientRect()
    return r.left>=-1&&r.right<=innerWidth+1&&r.height>0
   })),'offscreen control')
   assert.deepEqual(errors,[])
  }
  const sizes=[[1920,1080],[1536,864],[1366,768],[1024,768],[768,1024],[390,844],[360,800]]
  const capture=async group=>{
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>document.fonts.ready)
    await stable()
    if([1366,390].includes(width)){
     await page.evaluate(()=>window.scrollTo(0,0))
     await page.screenshot({path:path.join(evidence,group+'-'+width+'.png'),fullPage:true})
    }
   }
   console.log('PASS '+group+' Chrome 7 viewports')
  }
  await goto(page)
  assert(!await page.isChecked('#remember'))
  await page.fill('#secret','fixture-before-replacement')
  await click('#save')
  await marked()
  assert.equal(await page.inputValue('#secret'),'')
  assert.equal(await page.getAttribute('#secret','placeholder'),'••••••••••••')
  assert.match(await page.innerText('#keyState'),/Đã lưu khóa/)
  assert(!await page.isVisible('#test'))
  await page.reload();await marked()
  await click('#replace')
  await page.fill('#secret',directKey)
  if(initial.vault.supported)await page.check('#remember')
  await click('#save')
  await marked()
  const vault=path.join(tmpdir(),'KhungHinh','Accounts',createHash('sha256').update(home.toLowerCase()).digest('hex'),'openai.dpapi')
  if(initial.vault.supported){
   assert(existsSync(vault),'expected encrypted fixture')
   assert(!readFileSync(vault).includes(directKey))
  }
  await click('#cloud')
  await page.waitForSelector('#test')
  await click('#test');await ready()
  assert.equal(calls().posts,0)
  await capture('connection')
  const peer=await context.newPage();await goto(peer)
  await peer.waitForSelector('#state[data-ready=true]')
  await click('#cloud');await page.waitForSelector('#test',{state:'hidden'})
  await peer.reload();await peer.waitForSelector('#secret')
  assert(!await peer.isVisible('#test'))
  await peer.close()
  const before=calls().all
  await stop();await start()
  await page.reload();await page.waitForSelector('#secret')
  assert(!await page.isVisible('#test'))
  assert(!await page.isVisible('#replace'))
  if(initial.vault.supported){
   await click('#restore');await marked()
   assert.equal(calls().all,before)
   await click('#forget')
   await page.waitForSelector('#secret:not([readonly])')
   assert(!existsSync(vault))
  }
  console.log('PASS restart, reload, two tabs, revoke, no automatic request, DPAPI='+initial.vault.supported)
  await page.selectOption('#mode','mock')
  await click('#save')
  await page.getByText('Đã lưu cấu hình trong phiên.').waitFor()
  await page.selectOption('#mode','cloud')
  await page.selectOption('#provider','openrouter')
  await page.fill('#secret',key)
  await page.fill('#model',router)
  await click('#cloud');await page.waitForSelector('#test')
  assert.equal(await page.inputValue('#provider'),'openrouter')
  await click('#save');await marked()
  await page.focus('#test');await page.keyboard.press('Enter');await ready()
  await click('#continueTest')
  await action('Tạo dự án thử và đặt trần 0,10 USD')
  await page.getByText('Đã tạo dự án thử độc lập và đặt ngân sách.').waitFor()
  await action('Dùng nội dung mẫu')
  await page.getByText('Đã lưu nội dung mẫu.').waitFor()
  await action('Bật Live cho phiên này')
  const preview=()=>action('Xem trước và chạy bài thử')
  await preview()
  await page.waitForSelector('dialog[open]')
  assert.match(await page.innerText('dialog[open]'),/Ý tưởng × 3/)
  await page.keyboard.press('Escape')
  assert.equal(calls().posts,0)
  const run=async()=>{
   await preview()
   await action('Xác nhận gửi một yêu cầu')
   await page.getByText('Đã nhận kết quả.',{exact:false}).waitFor()
  }
  await run()
  assert.equal(await page.locator('.result-card.idea').count(),3)
  assert(!await page.locator('.test-setup > details').first().evaluate(el=>el.open))
  await capture('ideas')
  await page.locator('.idea').first().getByText('Chỉnh sửa').click()
  await page.getByLabel('Tiêu đề ý tưởng').fill('Sông và gió')
  await action('Lưu bản nháp')
  await page.getByText('Sông và gió',{exact:true}).waitFor()
  await page.locator('.idea').first().getByText('Phát triển thành kịch bản').click()
  await page.waitForFunction(()=>document.querySelector('.test-setup select:nth-of-type(1)')&&[...document.querySelectorAll('.test-setup select')].some(x=>x.value==='script'))
  assert.equal(calls().posts,1)
  await run()
  assert.equal(calls().posts,2)
  assert(JSON.stringify(calls().wire.messages).includes('Sông và gió'))
  await page.locator('.result-card h4').first().waitFor()
  const script=await page.locator('.result-card').innerText()
  assert(script.includes('Cậu nhìn dòng nước kìa.')&&script.includes('Buổi sáng bên sông.'))
  await capture('script')
  const id=await page.locator('.test-setup select').first().inputValue()
  for(const link of await page.locator('.results a').all())assert.equal(new URL(await link.evaluate(el=>el.href)).searchParams.get('id'),id)
  await page.goto(url+'/api-settings.html#text-testing?project='+id)
  await page.getByText('Sông và gió',{exact:true}).waitFor()
  await page.getByLabel('Bài thử').selectOption('script')
  await page.locator('.result-card h4').first().waitFor()
  await action('Hướng dẫn 9 bước')
  await page.getByRole('dialog',{name:'Hướng dẫn sản xuất'}).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.results a[href*="library"]').click()
  await page.waitForURL('**/library.html?id='+id)
  const storage=JSON.stringify(await context.storageState())+await page.evaluate(()=>JSON.stringify(sessionStorage))
  assert(!storage.includes(key)&&!storage.includes(directKey))
  assert.deepEqual(errors,[])
  assert.equal(calls().posts,2)
  console.log('PASS keyboard, cancel preview, 3 cards, edit and save, selected idea in screenplay request, reopen, module handoff and storage')
  await stop();await start(true)
  await goto(page)
  assert.match(await page.innerText('#keyState'),/chỉ lưu trong phiên/)
  const offline=await list()
  assert(!offline.vault.supported)
  const memory=await api('access',{...base,op:'save',remember:true,confirmed:true,challenge:offline.challenge},200,{credential:directKey})
  assert(memory.notice&&memory.entries.find(x=>x.group==='text').hasKey)
  assert.equal(calls().posts,2)
  console.log('PASS unavailable Windows vault warns and falls back to RAM')
 }finally{await browser.close()}
}
