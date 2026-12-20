import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {execFile as callbackExec} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import path from 'node:path'
import {api,assertIntegrity,home,stop,url} from './harness.mjs'
import {catalog,modelFor} from '../backend/ai/registry.mjs'
import {estimator,klingPricing,quote,usd} from '../backend/ai/pricing.mjs'
import {resolveModel,validateCapability} from '../backend/ai/routing.mjs'

const execFile=promisify(callbackExec)
const env={...process.env,NODE_ENV:'test',APP_MODE:'local',HOST:'127.0.0.1',PORT:'4921',
 PUBLIC_ORIGIN:'http://127.0.0.1:4921',KH_HOME:home,DATABASE_DRIVER:process.env.KH_TEST_DATABASE_URL?'postgres':'sqlite',
 DATABASE_URL:process.env.KH_TEST_DATABASE_URL??'',DATABASE_AUTO_MIGRATE:'1',STORAGE_PROVIDER:'local',KH_TEXT_LIVE:'0'}
Object.assign(process.env,env)
const {closeDatabase,tx}=await import('../backend/database.mjs')
const {budgets,saveBudget,reserve,beginSubmit,settle,expireSubmissions,recentUsage}=await import('../backend/ai/ledger.mjs')
const {executeMetered}=await import('../backend/ai/gateway.mjs')
const {routeTask}=await import('../backend/ai/settings.mjs')
const sample={title:'Phase 13.1 · Mẫu kiểm thử',ratio:'16:9',count:3,secs:4,audio:false,shots:[]}
const pass=message=>console.log('PASS',message)
const settings=(op,args={},status=200)=>api('ai-settings',{op,...args},status)
const pipeline=(op,args={},status=200)=>api('pipeline',{op,...args},status)
const evidence=process.env.KH_PHASE131_EVIDENCE??home
mkdirSync(evidence,{recursive:true})
let browser

try{
 const registry=catalog(),direct=modelFor('openai:gpt-4.1-mini'),router=modelFor('openai:gpt-6.1-terra')
 assert.deepEqual(registry.providers.filter(p=>p.mode==='CLOUD').map(p=>p.id),['openai','kling'])
 assert.equal(new Set(registry.models.map(model=>model.id)).size,registry.models.length)
 assert.equal(direct,undefined)
 assert.equal(router.accountAccess,'NOT_CONFIGURED')
 assert.equal(catalog(true).models.every(m=>m.mode==='MOCK'),true)
 assert.throws(()=>validateCapability(router,'video'),{code:'UNSUPPORTED_CAPABILITY'})
 assert.equal(modelFor('google:veo-3.1-generate-001'),undefined)
 const kling=modelFor('kling:kling-3.0')
 for(const seconds of [3,5,15])validateCapability(kling,'video',{seconds,referenceImages:1})
 for(const seconds of [2,16])assert.throws(()=>validateCapability(kling,'video',{seconds}),{code:'UNSUPPORTED_CAPABILITY'})
 assert.throws(()=>validateCapability(kling,'video',{aspect:'47:1'}),{code:'UNSUPPORTED_CAPABILITY'})
 assert.throws(()=>validateCapability(router,'script',{referenceImages:1}),{code:'UNSUPPORTED_CAPABILITY'})
 assert.throws(()=>resolveModel({task:'script',mode:'MOCK',taskModel:router.id}),{code:'PROVIDER_UNAVAILABLE'})
 const first=resolveModel({task:'script',mode:'MOCK',taskModel:'mock:fixture-v1',shot:'no',project:'no',group:'no',app:'no'})
 assert.equal(first.source,'TASK')
 for(const [field,source] of [['shot','SHOT'],['project','PROJECT'],['group','GROUP'],['app','APP']])
  assert.equal(resolveModel({task:'script',mode:'MOCK',[field]:'mock:fixture-v1'}).source,source)
 assert.equal(routeTask([{scope:'GROUP',target:'text',task:'text',model:'mock:fixture-v1'}],'script','MOCK').source,'GROUP')
 pass('A–E, M: provider/model identity, capability, scope order and no fallback across modes')

 const estimates=[]
 for(const seconds of [12,30,60,180,300,600,1800]){
  const shots=Math.ceil(seconds/4),aiShots=Math.floor(shots/2)
  const input={seconds,shots,aiShots,regenerations:2,images:3,inputTokens:1001,outputTokens:201,reservePercent:15,simulate:true}
  const answer=await settings('estimate',{input})
  const generation=4*(aiShots+2)
  const subtotal=BigInt(generation)*50_000_000n+3n*20_000_000n+1001n*120n+201n*450n
  const total=subtotal+(subtotal*15n+99n)/100n
  assert.equal(answer.total,Number(total))
  assert.equal(answer.generationSeconds,generation)
  assert.equal(answer.basis,'MOCK_FIXTURE')
  estimates.push({seconds,shots,generation,amount:answer.total})
 }
 assert.equal(estimator({aiShots:3}).total,null)
 const sampleVideo={seconds:300,shots:50,aiShots:10,providerSeconds:6,regenerations:2,models:{video:kling.id},attributes:{resolution:'720p'}}
 assert.equal(estimator(sampleVideo).total,null)
 for(const value of ['0','-1','NaN','0.0000000001',12])assert.throws(()=>klingPricing(value))
 const partial=estimator(sampleVideo,klingPricing('0.123'))
 assert.equal(partial.total,8_856_000_000)
 assert.equal(partial.subtotal,8_856_000_000)
 const rate=quote(router.price,{inputToken:12000,outputToken:4000,cachedToken:0})
 assert.equal(rate.amount,usd('0.035'))
 assert.equal(estimator({simulate:true,budget:'0.01'}).overBudget,true)
 writeFileSync(path.join(evidence,'estimates.json'),JSON.stringify(estimates,null,2))
 pass('F: independent integer calculation, 12s through 30m, partial published price and unknown')

 const project=(await api('create',{doc:sample})).id
 const mock='mock:fixture-v1'
 await settings('save-routing',{scope:'APP',task:'script',model:mock,revision:0})
 await settings('save-routing',{scope:'GROUP',task:'script',model:mock,revision:0})
 await settings('save-routing',{scope:'PROJECT',project,task:'script',model:mock,revision:0})
 const shot=randomUUID()
 await settings('save-routing',{scope:'SHOT',project,shot,task:'script',model:mock,revision:0})
 assert.equal(routeTask(await settings('routing',{project}),'script','MOCK',{shot}).source,'SHOT')
 await settings('save-routing',{scope:'PROJECT',project,task:'script',model:mock,revision:0},409)
 const privateResponse=await fetch(url+'/ai-settings',{method:'POST',headers:{Origin:url,'Content-Type':'application/json','X-Key':'fixture-header-value'},body:'{"op":"catalog"}'})
 assert.equal(privateResponse.status,403)
 assert(!JSON.stringify(await privateResponse.json()).includes('fixture-header-value'))
 await assert.rejects(tx(async()=>{
  await saveBudget(project,{scope:'PROJECT',usd:'0.10',revision:0})
  throw Error('test rollback')
 }),/test rollback/)
 assert.deepEqual(await budgets(project),[])
 await settings('save-budget',{project,scope:'PROJECT',usd:'0.10',parallel:2,revision:0})
 await settings('save-budget',{project,scope:'PROVIDER',target:'openai',usd:'0.08',parallel:2,revision:0})
 const cloud=resolveModel({task:'script',mode:'CLOUD',taskModel:router.id})
 const request=()=>({token:randomUUID(),operation:randomUUID(),project,task:'script',selection:cloud,
  inputHash:'a'.repeat(64),quantities:{inputToken:48000,outputToken:0,cachedToken:0}})
 const pair=[request(),request()]
 const program="import {reserve} from './backend/ai/ledger.mjs'; import {closeDatabase} from './backend/database.mjs'; try{const result=await reserve(JSON.parse(process.argv[1])); console.log(JSON.stringify({state:result.entry.state}));}catch(e){console.log(JSON.stringify({code:e.code}));}finally{await closeDatabase()}"
 const processReserve=entry=>execFile(process.execPath,['--input-type=module','-e',program,JSON.stringify(entry)],{env,windowsHide:true})
 const race=(await Promise.all(pair.map(processReserve))).map(result=>JSON.parse(result.stdout.trim()))
 assert.equal(race.filter(x=>x.state==='RESERVED').length,1)
 assert.equal(race.filter(x=>x.code==='BUDGET_EXCEEDED').length,1)
 const accepted=pair[race.findIndex(x=>x.state==='RESERVED')]
 const previous=await reserve({...accepted,selection:{...cloud,pricing:null}})
 assert(previous.repeated)
 assert.equal(previous.entry.reserved,usd('0.06'))
 await assert.rejects(reserve({...accepted,inputHash:'e'.repeat(64)}),{status:409})
 assert(await beginSubmit(accepted.token))
 assert.equal(await beginSubmit(accepted.token),false)
 await delay(5)
 await expireSubmissions(new Date().toISOString())
 assert.equal((await recentUsage(project,true))[0].state,'UNKNOWN')
 assert.equal((await budgets(project)).find(x=>x.scope==='PROJECT').held,usd('0.06'))
 await assert.rejects(settle(accepted.token,{state:'RELEASED'}),{status:409})
 await settle(accepted.token,{state:'SETTLED',actual:usd('0.02'),providerJob:'fixture-job-1',confirmed:true})
 await settle(accepted.token,{state:'SETTLED',actual:usd('0.02'),refunded:usd('0.01'),confirmed:true})
 assert.equal((await budgets(project)).find(x=>x.scope==='PROJECT').spent,usd('0.01'))
 pass('G–K, O: simultaneous workers, rollback, idempotency, crash, UNKNOWN hold and refund')

 let submits=0
 const fake=createServer((req,res)=>{
  submits++
  assert.match(req.headers['idempotency-key'],/^[\da-f-]{36}$/)
  res.writeHead(200,{'Content-Type':'application/json'}).end('{"result":"fixture"}')
 }).listen(0,'127.0.0.1')
 await once(fake,'listening')
 try{
  const fixture={...request(),quantities:{inputToken:1000,outputToken:0,cachedToken:0}}
  const adapter={authorize:async selection=>assert.equal(selection.provider,'openai'),submit:async({idempotencyKey})=>{
   const r=await fetch('http://127.0.0.1:'+fake.address().port,{method:'POST',headers:{'Idempotency-Key':idempotencyKey}})
   return {output:await r.json(),actual:400000,job:'fixture-job-2'}
  },validate:({output})=>assert.equal(output.result,'fixture')}
  const result=await executeMetered(fixture,adapter)
  assert.equal(result.entry.state,'SETTLED')
  assert((await executeMetered(fixture,adapter)).repeated)
  assert.equal(submits,1)
  const broken={...request(),quantities:{inputToken:10,outputToken:0,cachedToken:0}}
  await assert.rejects(executeMetered(broken,{...adapter,submit:async()=>{throw Error('loopback disconnect')}}),{code:'UNKNOWN_EXECUTION'})
  assert.equal((await recentUsage(project,true)).find(x=>x.id===broken.token).state,'UNKNOWN')
  const malformed={...broken,token:randomUUID(),operation:randomUUID()}
  await assert.rejects(executeMetered(malformed,{...adapter,validate:undefined,submit:async()=>({actual:-1})}),{code:'UNKNOWN_EXECUTION'})
  assert.equal((await recentUsage(project,true)).find(x=>x.id===malformed.token).state,'UNKNOWN')
  await settle(malformed.token,{state:'RELEASED',confirmed:true})
  const delayed={...broken,token:randomUUID(),operation:randomUUID()}
  const pending=await executeMetered(delayed,{...adapter,validate:undefined,submit:async()=>({pending:true,job:'fixture-pending'})})
  assert.equal(pending.entry.state,'PENDING')
  await settle(delayed.token,{state:'SETTLED',providerJob:'fixture-pending',actual:0})
  const cancelled={...broken,token:randomUUID(),operation:randomUUID()}
  const abort=new AbortController();abort.abort()
  await assert.rejects(executeMetered(cancelled,{...adapter,signal:abort.signal}),{name:'AbortError'})
  assert(!(await recentUsage(project)).some(x=>x.id===cancelled.token))
 }finally{await new Promise(resolve=>fake.close(resolve))}
 pass('Loopback adapter settles once and holds cost after disconnect')

 if(!process.argv.includes('--ledger-only')){
  const brief={general:{title:sample.title,topic:'Một buổi sáng ở bờ sông',duration:12},limits:{allowDraft:true},output:{height:144}}
  const created=await pipeline('create',{provider:'mock',mode:'FULL_AUTO',token:randomUUID(),brief,ai:{profile:'ECONOMY',models:{script:mock}}})
  await pipeline('start',{run:created.id,revision:1})
  const deadline=Date.now()+150000
  let value
  do{
   await delay(250);value=await pipeline('get',{run:created.id})
   assert(!['FAILED','BLOCKED','UNKNOWN','WAITING_APPROVAL'].includes(value.run.state),JSON.stringify(value.stages.filter(s=>s.doc.message).map(s=>s.doc.message)))
  }while(value.run.state!=='COMPLETED'&&Date.now()<deadline)
  assert.equal(value.run.state,'COMPLETED')
  assert.equal(Object.keys(value.run.doc.ai.stages).length,22)
  const find=stage=>value.stages.find(s=>s.stage===stage).doc
  assert.equal(find('SCRIPT_GENERATION').ai.selection.source,'TASK')
  assert.equal(find('VIDEO_GENERATION').ai.actualCost,0)
  const final=find('FINAL_VERIFICATION').output
  assert.equal(final.frames,288)
  assert.equal(final.seconds,12)
  const media=readFileSync(path.join(home,final.file))
  const output=path.join(evidence,'phase131-pipeline.mp4');writeFileSync(output,media)
  const {stdout}=await execFile(mediaTools().ffmpeg,
   ['-v','error','-i',output,'-map','0:v:0','-f','framemd5','-'])
  assert.equal(stdout.split(/\r?\n/).filter(line=>/^0,/.test(line)).length,288)
  const mocked=await recentUsage(created.project)
  assert(mocked.length>=2&&mocked.every(entry=>entry.mode==='MOCK'&&entry.actual===0))
  const impact=await pipeline('impact',{run:created.id,stage:'AUDIO_MIXING'})
  assert(!impact.stages.includes('VIDEO_GENERATION'))
  const exportImpact=await pipeline('impact',{run:created.id,stage:'FINAL_RENDER'})
  assert(!exportImpact.stages.includes('SCRIPT_GENERATION')&&!exportImpact.stages.includes('VIDEO_GENERATION'))
  const originalScript=find('SCRIPT_GENERATION').output.rev
  await settings('save-routing',{scope:'APP',task:'script',model:null,revision:1})
  assert.equal((await pipeline('get',{run:created.id})).stages.find(x=>x.stage==='SCRIPT_GENERATION').doc.output.rev,originalScript)
  writeFileSync(path.join(evidence,'handoff.json'),JSON.stringify({home,project:created.project,run:created.id,frames:288,apiCost:0,
   sha256:createHash('sha256').update(media).digest('hex')},null,2))
  pass('L, Q: model snapshot retained, scoped regeneration plan and zero API cost for 288 decoded frames')
 }
 if(process.env.PW&&!process.argv.includes('--ledger-only')){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  for(const width of [1536,390]){
   const page=await browser.newPage({viewport:{width,height:900}})
   const errors=[]
   page.on('pageerror',error=>errors.push(error.message))
   await page.goto(url+'/api-settings.html#registry')
   await page.getByRole('heading',{name:'Danh sách model',exact:true}).waitFor()
   await page.getByLabel('Tìm model').fill('Kling 3.0')
   await page.getByRole('button',{name:'Chi tiết',exact:true}).click()
   await page.getByRole('dialog',{name:'Chi tiết model'}).waitFor()
   await page.keyboard.press('Escape')
   await page.getByLabel('Tìm model').clear()
   assert(await page.evaluate(()=>document.querySelector('.aiResponsiveModels').scrollWidth===document.querySelector('.aiResponsiveModels').clientWidth))
   await page.evaluate(()=>window.scrollTo(0,0))
   await page.screenshot({path:path.join(evidence,'model-registry-'+width+'.png')})
   await page.getByRole('link',{name:'Dự toán chi phí',exact:true}).click()
   await page.getByLabel('Dùng bảng giá fixture Mock').check()
   await page.getByRole('button',{name:'Tính dự toán',exact:true}).click()
   await page.getByText('Dự toán mô phỏng',{exact:true}).waitFor()
   await page.screenshot({path:path.join(evidence,'cost-estimator-'+width+'.png'),fullPage:true})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   await page.close()
  }
  pass('P: Chrome desktop and mobile, model list, detail, estimator and no horizontal overflow')
 }
 console.log('PASS phase131',await assertIntegrity())
}finally{
 await browser?.close()
 await closeDatabase()
 await stop()
}
