import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {schemas} from '../backend/text/schema.mjs'
const home=fs.mkdtempSync(path.join(os.tmpdir(),'kh-031-'))
const secret='sk-or-test-'+uuid(),model='openai/gpt-4.1-mini'
let n=0,mode='',calls=[],child,logs='',sent,version,project
function pass(label){console.log(++n,'PASS',label)}
const params=['structured_outputs','response_format','temperature','max_completion_tokens']
const item={id:model,supported_parameters:params,pricing:{prompt:'0.0000004',completion:'0.0000016'}}
const mock=createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Retry-After':'17'});res.end(JSON.stringify(data))}
 const route=req.url.split('/v1/')[1]
 calls.push(route)
 if(req.headers.authorization!=='Bearer '+(route==='models/gpt-4.1-mini'?secret.replace('sk-or-','sk-'):secret)||mode==='auth')return send({error:{message:secret}},401)
 if(route==='key')return send({data:{limit_remaining:mode==='zero'?0:0.42,label:secret}})
 if(route==='credits')return mode==='private'?send({error:{message:secret}},403):send({data:{total_credits:10,total_usage:4}})
 if(route==='models/user')return send({data:mode==='denied'||mode==='missing'?[]:[mode==='params'?{...item,supported_parameters:['response_format']}:item]})
 if(route==='models')return send({data:mode==='missing'?[]:[item]})
 if(route==='models/gpt-4.1-mini')return send({id:'gpt-4.1-mini'})
 if(route!=='chat/completions')return send({},404)
 let body='';for await(const chunk of req)body+=chunk
 sent=JSON.parse(body)
 if(mode==='network')return req.socket.destroy()
 if(mode==='wait')return
 if(['401','402','403','404','429','503'].includes(mode))return send({error:{message:secret}},+mode)
 const usage={prompt_tokens:120,completion_tokens:40,total_tokens:160,cost:0.003}
 if(mode==='noCost')delete usage.cost
 const x={ideas:Array.from({length:3},(_,i)=>({id:uuid(),title:'Tên '+i+uuid(),logline:'Câu '+uuid(),synopsis:'Mẫu',genre:'Hài',hook:'Mở',audience:'Trẻ',impact:'Vui',usp:'Riêng',visualStyle:'Màu',difficulty:'Vừa',duration:30,sceneCount:3}))}
 if(mode==='extra')x.ideas[0].rogue=true
 if(mode==='missingField')delete x.ideas[0].genre
 const content=mode==='invalid'?'{':mode==='empty'?'':mode==='echo'?secret:JSON.stringify(x)
 send({id:'gen-'+uuid(),model,choices:[{message:{role:'assistant',content,refusal:mode==='refusal'?secret:null},finish_reason:mode==='cut'?'length':'stop'}],usage})
})
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port}
const fixture='http://127.0.0.1:'+await listen(mock)
const probe=createServer(),port=await listen(probe),url='http://127.0.0.1:'+port
probe.close()
async function start(){
 child=spawn(process.execPath,['tests/loopback-only.mjs',fixture],{env:{KH_HOME:home,KH_PORT:String(port),KHUNG_HINH_NO_BROWSER:'1',SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},windowsHide:true,stdio:['ignore','pipe','pipe']})
 child.stdout.on('data',d=>logs+=d)
 child.stderr.on('data',d=>logs+=d)
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('startup failed')})])
}
async function stop(){if(child?.exitCode===null){const done=once(child,'exit');child.kill();await done;child=null}}
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:960}})
page.setDefaultTimeout(7000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>logs+=m.text())
await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
const headers={Origin:url,'Content-Type':'application/json'}
async function post(data,code=200,route='studio',key=false){
 const r=await page.request.post(url+'/'+route,{headers:{...headers,...(key?{'X-Key':data.provider==='openai'?secret.replace('sk-or-','sk-'):secret}:{})},data:{id:project,rev:version,...data}})
 const response=await r.text()
 assert(!response.includes(secret))
 const j=JSON.parse(response)
 assert.equal(r.status(),code,route+' '+data.op+' '+j.error)
 if(j.rev)version=j.rev
 return j
}
const get=()=>post({op:'get'})
const connect=(provider='openrouter',m=model)=>post({op:'connect',provider,model:m},200,'studio',true)
const activate=()=>post({op:'activate',model,provider:'openrouter',confirm:true})
const request=()=>({op:'generate',step:'ideas',count:3,expectedModel:model,expectedProvider:'openrouter',confirm:true,token:uuid(),operation:uuid()})
const count=()=>calls.filter(x=>x==='chat/completions').length
async function paid(args,code=200){
 const quote=await post({...args,op:'preview'})
 return post({...args,confirmation:quote.nonce},code)
}
try{
 await start()
 project=(await post({doc:{title:'Kiểm thử',secs:4,ratio:'16:9',audio:false,shots:[],count:3}},200,'create')).id
 await page.goto(url+'/api-settings.html#text')
 await page.waitForSelector('#secret')
 assert.equal(await page.getAttribute('#secret','type'),'password')
 assert.equal((await get()).access.state,'NOT_CONFIGURED')
 assert.equal(calls.length,0)
 await post(request(),403)
 assert.equal(count(),0)
 pass('Cloud default, masked input, no implicit connection')
 for(const [fault,match] of [['auth','Khóa API'],['zero','số dư'],['missing','không tồn tại'],['denied','quyền'],['params','JSON Schema']]){
  mode=fault
  const v=await connect()
  assert(v.connection.error.includes(match))
  assert(!v.connection.ready)
  await post({op:'activate',provider:'openrouter',model,confirm:true},400)
 }
 mode='private'
 assert.equal((await connect()).connection.credits,null)
 mode=''
 assert((await connect('openai','gpt-4.1-mini')).connection.ready)
 pass('Auth, zero credits, missing and forbidden model, missing parameters, optional credits and provider switch')
 await page.selectOption('#provider','openrouter')
 await page.fill('#model',model)
 await page.fill('#secret',secret)
 await page.click('#test')
 await page.waitForFunction(()=>document.querySelector('#state')?.textContent==='READY')
 assert.equal(await page.inputValue('#secret'),'')
 const checked=await get()
 assert.equal(checked.connection.credits,6)
 assert.equal(checked.connection.limit,0.42)
 assert(!checked.connection.active)
 assert.equal(count(),0)
 page.on('dialog',d=>d.accept())
 await activate()
 await page.goto(url+'/studio.html?id='+project+'#settings')
 await page.waitForFunction(()=>document.querySelector('#badge').textContent.includes('LIVE MODE'))
 await page.reload()
 await page.waitForSelector('#badge.live')
 const live=await get()
 await post({op:'save-budget',project,scope:'PROJECT',usd:'0.10',revision:0},200,'ai-settings')
 assert.equal(live.studio.config.requests,1)
 assert.equal(live.studio.config.retries,0)
 assert.equal(live.studio.config.budget,0.5)
 assert.equal(count(),0)
 pass('Browser test GET only, deliberate activation in isolated simulator, reload')
 const first=request(),v=await paid(first)
 assert.equal(sent.model,model);assert(!sent.models)
 assert.equal(sent.provider.require_parameters,true)
 assert.deepEqual(sent.response_format.json_schema.schema,schemas.Ideas)
 assert.equal(sent.response_format.json_schema.strict,true)
 assert.equal(sent.max_completion_tokens,12000)
 assert.equal(v.usage[0].cost,0.003)
 assert(v.usage[0].estimate>0&&v.usage[0].estimate!==0.1)
 assert.equal(v.accounting.total,160);assert.equal(v.accounting.input,120)
 assert.equal(v.accounting.remaining,0.497)
 await post(first,409)
 await post({...request(),operation:first.operation},400)
 const cfg=v.studio.config
 await post({op:'save-budget',project,scope:'PROJECT',usd:'0.01',revision:1},200,'ai-settings')
 await post({...request(),op:'preview'},409);assert.equal(count(),1)
 await post({op:'save-budget',project,scope:'PROJECT',usd:'1.00',parallel:8,revision:2},200,'ai-settings')
 await post({op:'save',config:{...cfg,timeout:1,reserve:0.001,budget:10}})
 pass('Payload, schema, token accounting, actual vs estimate vs hold, duplicates and budget')
 for(const [fault,hint] of Object.entries({invalid:'JSON',refusal:'từ chối',cut:'bị cắt',empty:'trống',missingField:'thiếu',extra:'Trường lạ',echo:'nhạy cảm',402:'số dư',403:'quyền',404:'model',429:'17',503:'tạm ngừng',network:'mạng',wait:'thời gian'})){
  if(!(await get()).connection.ready){mode='';await connect();await activate()}
  mode=fault
  const before=count(),rev=version
  const failure=await paid(request(),['missingField','extra'].includes(fault)?400:['503','network','wait'].includes(fault)?409:422)
  assert(failure.error.includes(hint),fault+' '+failure.error)
  assert.equal(count(),before+1)
  const latest=await get()
  assert.equal(latest.rev,rev)
  assert.deepEqual(latest.studio.ideas,v.studio.ideas)
 }
 pass('HTTP failures, rate limit, timeout, network, invalid/partial/refused output, no retry or overwrite')
 mode='noCost'
 const unknown=await paid(request())
 assert.equal(unknown.usage[0].cost,null)
 assert(unknown.accounting.reserved>0)
 mode='wait'
 await page.reload()
 await page.locator('#nav').getByText('Ý tưởng',{exact:true}).click()
 const prev=count()
 await page.getByText('Tạo ý tưởng',{exact:true}).click()
 await page.getByRole('button',{name:'Xác nhận gửi một yêu cầu'}).click()
 for(let i=0;i<50&&count()===prev;i++)await page.waitForTimeout(10)
 await page.click('#cancelText')
 await page.waitForFunction(()=>document.querySelector('#cancelText').hidden)
 assert.equal((await get()).usage[0].status,'UNKNOWN')
 const last=(await get()).usage[0]
 await post({op:'reconcile',request:last.id,confirmed:true},409)
 assert.equal(count(),prev+1)
 pass('Unknown costs, cancellation and reconciliation guard')
 mode=''
 const backup=await post({},200,'backup')
 await post({},200,'database-backup')
 assert(!JSON.stringify(await page.evaluate(()=>[localStorage,sessionStorage,document.body.innerText])).includes(secret))
 assert(!JSON.stringify(await post({},200,'get')).includes(secret))
 assert(!JSON.stringify(await post({},200,'script')).includes(secret))
 assert(backup.checksum)
 await stop();await start()
 assert(!(await get()).connection.active)
 await post(request(),403)
 await connect();await activate()
 await post({op:'disconnect'})
 await post(request(),403)
 assert.equal((await get()).studio.config.provider,'openrouter')
 assert.equal((await post({op:'mock'})).studio.config.provider,'mock')
 assert.equal(count(),prev+1)
 pass('Restart, disconnect, no silent mock fallback')
 await stop()
 for(const f of fs.readdirSync(home,{recursive:true})){
  const file=path.join(home,f)
  if(fs.statSync(file).isFile())assert(!fs.readFileSync(file).includes(secret),'secret found')
 }
 assert(!logs.includes(secret));assert.deepEqual(errors,[])
 pass('No test key in SQLite, logs, browser storage, backups or project JSON')
}finally{await browser.close();await stop();mock.closeAllConnections();mock.close()}


