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
  const goto=async p=>{await p.goto(url+'/api-settings.html#overview');await p.waitForSelector('#key')}
  const click=selector=>page.click(selector)
  const action=name=>page.getByRole('button',{name,exact:true}).click()
  const idle=()=>page.waitForFunction(()=>!document.querySelector('#page').inert)
  const marked=async()=>{await idle();await page.getByText('Đã lưu khóa',{exact:false}).waitFor()}
  const ready=()=>page.getByText('Đã kiểm tra · Live tắt',{exact:true}).waitFor()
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
  if(initial.vault.supported)assert(!await page.isChecked('#remember'))
  await page.fill('#key',directKey)
  if(initial.vault.supported)await page.check('#remember')
  await action('Lưu khóa');await marked()
  assert.equal(await page.inputValue('#key'),'')
  await page.reload();await marked()
  const vault=path.join(tmpdir(),'KhungHinh','Accounts',createHash('sha256').update(home.toLowerCase()).digest('hex'),'openai.dpapi')
  if(initial.vault.supported){
   assert(existsSync(vault));assert(!readFileSync(vault).includes(directKey))
  }
  await action('Cho phép kiểm tra Cloud');await idle()
  await page.locator('[data-do="test:text"]').focus()
  await page.keyboard.press('Enter');await ready()
  assert.equal(calls().posts,0)
  await capture('connection')
  const peer=await context.newPage();await goto(peer)
  await peer.getByText('Đã kiểm tra · Live tắt',{exact:true}).waitFor()
  await action('Tắt Cloud và Live');await idle()
  await peer.reload();await peer.waitForSelector('#key')
  assert.equal(await peer.getByText('Đã kiểm tra · Live tắt',{exact:true}).count(),0)
  await action('Bỏ khỏi phiên');await idle()
  const before=calls().all
  if(initial.vault.supported){
   await action('Mở khóa đã ghi nhớ');await marked()
   assert.equal(calls().all,before)
   await action('Quên trên máy');await idle()
   assert(!existsSync(vault))
  }
  assert.equal(await page.getByText('Kiểm thử AI văn bản').count(),0)
  const storage=JSON.stringify(await context.storageState())+await page.evaluate(()=>JSON.stringify(sessionStorage))
  assert(!storage.includes(key)&&!storage.includes(directKey))
  assert.deepEqual(errors,[])
  assert.equal(calls().posts,0)
  console.log('PASS DPAPI, masked input, explicit grant, two tabs, disabled Live and no automatic POST')
  await stop();await start(true)
  await goto(page)
  const offline=await list()
  assert(!offline.vault.supported)
  const memory=await api('access',{...base,op:'save',remember:true,confirmed:true,challenge:offline.challenge},200,{credential:directKey})
  assert(memory.notice&&memory.entries.find(x=>x.group==='text').hasKey)
  assert.equal(calls().posts,0)
  console.log('PASS unavailable Windows vault warns and falls back to RAM')
 }finally{await browser.close()}
}
