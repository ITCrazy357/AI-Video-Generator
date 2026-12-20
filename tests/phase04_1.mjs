import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {groups} from '../shared/ai-contract.mjs'
const exact='Đã hết Token API, vui lòng nạp thêm hoặc đổi API khác để tiếp tục sử dụng'
const secret='sk-or-fake-'+crypto.randomUUID(),model='openai/gpt-4.1-mini'
const home=fs.mkdtempSync(path.join(os.tmpdir(),'kh-access-'))
const folder='examples/phase041'
fs.mkdirSync(folder,{recursive:true})
fs.cpSync('demo',home+'/demo',{recursive:true})
let calls=0,posts=0,mode='',n=0,logs=''
const pass=x=>console.log(++n,'PASS',x)
const mock=createServer((req,res)=>{
 calls++
 const send=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 if(req.url==='/models'&&!req.headers.authorization)return send({models:[{group:'text',id:'available-local'}]})
 if(req.method==='POST'){posts++;return send({error:{code:'insufficient_quota'}},429)}
 if(mode==='network')return req.socket.destroy()
 if(mode==='timeout')return
 if(mode==='slow')return setTimeout(()=>send({},401),200)
 if(mode==='quota')return send({error:{code:'insufficient_quota',message:secret}},429)
 if(mode==='rate')return send({error:{code:'rate_limit_exceeded',message:secret}},429)
 if(mode==='bad'||req.headers.authorization!=='Bearer '+secret)return send({error:{message:secret}},401)
 if(req.url.endsWith('/key'))return send({data:{limit_remaining:mode==='limit'?0:3}})
 if(req.url.endsWith('/models/user'))return send({data:[{id:model,supported_parameters:['structured_outputs','response_format'],
  pricing:{prompt:'0.0000004',completion:'0.0000016'}}]})
 if(req.url.endsWith('/credits'))return send({data:{total_credits:5,total_usage:mode==='zero'?5:1}})
 send({},404)
})
const listen=async s=>{s.listen(0,'127.0.0.1');await once(s,'listening');return s.address().port}
const fixture='http://127.0.0.1:'+await listen(mock),probe=createServer(),port=await listen(probe)
probe.close()
const url='http://127.0.0.1:'+port
const child=spawn(process.execPath,['tests/loopback-only.mjs',fixture],{env:{KH_LOCAL_CATALOG_PORT:new URL(fixture).port,KH_HOME:home,KH_PORT:String(port),KHUNG_HINH_NO_BROWSER:'1',SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},windowsHide:true})
child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d)
await once(child.stdout,'data')
const browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
const ctx=await browser.newContext({viewport:{width:1366,height:900}})
ctx.setDefaultTimeout(6000)
await ctx.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort())
const errors=[]
ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
const page=await ctx.newPage()
async function post(data,key,route='access',expected=200){
 const r=await ctx.request.post(url+'/'+route,{timeout:16000,headers:{Origin:url,'Content-Type':'application/json',...(key?{'X-Key':key}:{})},data}).catch(()=>{throw Error('Request failed at '+route)})
 const j=await r.json()
 assert(!JSON.stringify(j).includes(secret))
 assert.equal(r.status(),expected,route+' '+data.op+' '+JSON.stringify(j).slice(0,180))
 return j
}
const cfg={op:'test',mode:'cloud',group:'text',provider:'openrouter',model}
const check=(group='text',capability=groups[group][2][0])=>post({op:'check',group,capability})
const call=(route,data,status)=>post(data,null,route,status)
try{
 await page.goto(url+'/api-settings.html#text')
 await page.waitForSelector('#secret')
 assert.equal((await call('list',{})).length,0)
 for(const group of Object.keys(groups)){
  const a=await check(group);assert.equal(a.state,'NOT_CONFIGURED');assert.equal(a.message,exact)
 }
 await post(cfg,'')
 assert.equal((await check()).state,'MISSING_API_KEY')
 assert.equal((await check()).message,exact)
 assert.equal(calls,0)
 pass('No project, seven groups, missing and empty keys, exact message, zero calls')
 const {id}=await call('sample',{index:0}),doc=await call('get',{id})
 const generation={op:'generate',id,rev:doc.rev,step:'ideas',count:3,token:crypto.randomUUID(),operation:crypto.randomUUID(),confirm:true,expectedProvider:'openrouter',expectedModel:model}
 for(const [route,b] of [['start',{id}],['ideas',{}],['write',{}],['studio',generation]]){
  assert.equal((await call(route,b,403)).error,exact)
 }
 assert.deepEqual(await call('get',{id}),doc)
 assert.equal(calls,0)
 pass('Backend enforces before writing jobs, revisions or content')
 await page.goto(url+'/studio.html?id='+id)
 await page.locator('[data-field=idea]').fill('Bản nháp không được mất')
 await page.locator('[data-field=idea]').blur()
 await page.waitForFunction(()=>document.querySelector('#state').textContent==='Đã lưu')
 await page.getByRole('button',{name:'Lập dàn ý',exact:true}).click()
 await page.waitForSelector('#aiNotice[open]')
 assert.equal(await page.textContent('#aiMessage'),exact)
 await page.evaluate(()=>{for(let i=0;i<6;i++)document.querySelector('#steps button').click()})
 assert.equal(await page.locator('dialog[open]').count(),1)
 await page.waitForTimeout(230);await page.screenshot({path:folder+'/modal.png'})
 await page.keyboard.press('Escape')
 await page.waitForSelector('#aiNotice',{state:'hidden'})
 await page.getByRole('button',{name:'Lập dàn ý',exact:true}).click()
 const popup=page.waitForEvent('popup')
 await page.locator('#aiNotice .aiPrimary').click()
 const center=await popup;await center.waitForSelector('#secret')
 assert(center.url().endsWith('#text'));assert(await center.locator('#secret').evaluate(e=>e===document.activeElement))
 assert.equal(await center.getAttribute('#secret','type'),'password')
 await center.screenshot({path:folder+'/text.png'})
 await center.fill('#secret',secret);await center.click('#show');assert.equal(await center.getAttribute('#secret','type'),'text')
 await center.click('#show');await center.check('#shared');await center.click('#test')
 await center.waitForFunction(()=>document.querySelector('#state').textContent==='READY')
 assert.equal(await center.inputValue('#secret'),'');assert.equal(posts,0)
 const closed=center.waitForEvent('close')
 await center.getByText('Quay lại và tiếp tục').click().catch(error=>{if(!center.isClosed())throw error})
 await closed
 assert.equal(await page.inputValue('[data-field=idea]'),'Bản nháp không được mất')
 assert(page.url().includes(id));assert.equal(posts,0)
 pass('One modal, ESC, smart redirect, focus, password toggle, return to draft, no automatic generation')
 const before=calls
 await post({...cfg,group:'image',model:'other',shared:true})
 assert.equal((await check('image')).state,'PROVIDER_NOT_IMPLEMENTED')
 await post({...cfg,group:'video',provider:'openai',model:'other',shared:true})
 assert.equal((await check('video')).state,'MISSING_API_KEY')
 await post({...cfg,group:'image',shared:false},'own-private-key')
 assert.equal((await check()).state,'READY')
 assert.equal(calls,before)
 assert.equal((await check('text','speech')).state,'MODEL_UNAVAILABLE')
 pass('Unsupported provider, shared scope, private override and capability boundary')
 const beforeLive=(await call('get',{id})).rev
 await call('studio',{id,rev:beforeLive,op:'activate',model,provider:'openrouter',confirm:true})
 await call('ai-settings',{op:'save-budget',project:id,scope:'PROJECT',usd:'0.10',revision:0})
 const approved={...generation,rev:(await call('get',{id})).rev}
 const quote=await call('studio',{...approved,op:'preview'})
 await call('studio',{...approved,confirmation:quote.nonce},422).then(r=>assert.equal(r.access.message,exact))
 assert.equal(posts,1);assert.equal((await check()).state,'QUOTA_EXCEEDED')
 await call('studio',generation,403);assert.equal(posts,1)
 pass('Quota on generation blocks next request, no retry')
 for(const [fault,expected,token] of [['bad','INVALID_API_KEY'],['zero','INSUFFICIENT_CREDITS',true],['limit','QUOTA_EXCEEDED',true],['quota','QUOTA_EXCEEDED',true],['rate','RATE_LIMITED'],['network','CONNECTION_ERROR'],['timeout','CONNECTION_ERROR']]){
  mode=fault
  await post(cfg,secret)
  const result=await check()
  assert.equal(result.state,expected);assert.equal(result.message===exact,!!token)
  pass(fault+' → '+expected)
 }
 mode='slow'
 const prior=calls
 const running=post(cfg,secret)
 while(calls===prior)await new Promise(r=>setTimeout(r,10))
 await post(cfg,secret,'access',409);await running;assert.equal(calls,prior+1)
 pass('Concurrent connection checks deduplicated')
 mode=''
 await post({...cfg,mode:'local',provider:'local',model:'local-demo'})
 assert.equal((await check()).state,'MODEL_UNAVAILABLE');assert.notEqual((await check()).message,exact)
 await post({...cfg,mode:'local',provider:'local',model:'available-local'})
 assert.equal((await check()).state,'PROVIDER_NOT_IMPLEMENTED')
 assert.equal((await check()).allowed,false)
 pass('Local HTTP catalog receives no credential, listed model without adapter never marked ready')
 await post({...cfg,mode:'mock',provider:'mock',op:'save'})
 assert.equal((await check()).state,'MOCK')
 await post({op:'disconnect',group:'text'})
 assert.equal((await check()).state,'NOT_CONFIGURED')
 pass('Local unavailable does not demand Cloud key, explicit Mock and disconnect')
 await page.setViewportSize({width:390,height:844})
 await page.goto(url+'/library.html?id='+id+'#prompts')
 await page.locator('main textarea').fill('Giữ prompt chưa lưu')
 await post({op:'disconnect',group:'image'})
 await page.getByText('Tạo hình ảnh',{exact:true}).click()
 await page.waitForSelector('#aiNotice[open]');await page.waitForTimeout(220)
 await page.screenshot({path:folder+'/modal-mobile.png'})
 const next=page.waitForEvent('popup')
 await page.locator('#aiNotice .aiPrimary').click()
 const image=await next;await image.setViewportSize({width:390,height:844})
 await image.waitForSelector('#secret')
 assert(image.url().endsWith('#image'))
 assert(await image.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await image.screenshot({path:folder+'/image-mobile.png',fullPage:true})
 await image.close()
 assert.equal(await page.locator('main textarea').inputValue(),'Giữ prompt chưa lưu')
 assert.equal(await page.locator('main canvas').count(),0)
 pass('Mobile image tab, prompt preserved and no placeholder fallback')
 await page.goto(url)
 await page.click('#manual')
 await page.waitForSelector('#cards .scene')
 await page.locator('.scene button').first().click()
 await page.waitForSelector('#aiNotice[open]')
 assert.equal(await page.textContent('#aiMessage'),exact)
 await page.getByRole('button',{name:'Đóng',exact:true}).click()
 await page.click('#suggest');await page.waitForSelector('#aiNotice[open]')
 assert.equal(await page.textContent('#aiMessage'),exact)
 await page.keyboard.press('Escape')
 page.once('dialog',d=>d.accept('QA • Không AI'))
 await page.click('#create');await page.getByText('QA • Không AI',{exact:true}).last().waitFor();await page.click('#manual');await page.waitForSelector('#cards .scene')
 pass('Home text and video guard, manual project and scene creation')
 await call('database-backup',{})
 assert(!JSON.stringify(await page.evaluate(()=>[localStorage,sessionStorage,document.body.innerText])).includes(secret))
 for(const f of fs.readdirSync(home,{recursive:true})){
  const file=path.join(home,f)
  if(fs.statSync(file).isFile())assert(!fs.readFileSync(file).includes(secret))
 }
 assert(!logs.includes(secret));assert.deepEqual(errors,[])
 pass('No key in returned data, browser storage, files, backups or logs')
}finally{await browser.close();child.kill();mock.closeAllConnections();mock.close()}
