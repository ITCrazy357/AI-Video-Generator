import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import {createRequire} from 'node:module'
import {resolveModel} from '../backend/ai/routing.mjs'
import {api,boot,stop,home,url,assertIntegrity} from './harness.mjs'

const pg=process.env.KH_TEST_DATABASE_URL
Object.assign(process.env,{KH_HOME:home,KH_TEXT_LIVE:'0',APP_MODE:'local',NODE_ENV:'test',
 HOST:'127.0.0.1',PORT:new URL(url).port,PUBLIC_ORIGIN:url,STORAGE_PROVIDER:'local',
 DATABASE_DRIVER:pg?'postgres':'sqlite',DATABASE_URL:pg||'',DATABASE_AUTO_MIGRATE:'1'})
const {run,one,closeDatabase}=await import('../backend/database.mjs')
const {usageEntry,budgets,expireSubmissions,reserve,beginSubmit,settle}=await import('../backend/ai/ledger.mjs')
const {executeMetered}=await import('../backend/ai/gateway.mjs')
const selection=resolveModel({task:'script',mode:'CLOUD',taskModel:'openrouter:openai/gpt-4.1-mini'})
const request=project=>({project,token:randomUUID(),operation:randomUUID(),selection,task:'script',
 inputHash:'a'.repeat(64),quantities:{inputToken:1000,outputToken:0,cachedToken:0}})
async function project(){
 const {id}=await api('create',{doc:{title:'Kiểm tra gián đoạn',ratio:'16:9',count:3,secs:4,audio:false,shots:[]}})
 await api('ai-settings',{op:'save-budget',scope:'PROJECT',project:id,usd:'0.10',revision:0,parallel:1})
 return id
}
async function log(job){
 await run(`INSERT INTO usage_logs(id,project,operation,step,provider,model,status,created,meta)
  VALUES(?,?,?,'screenplay',?,?,'GENERATING',?,?)`,job.token,job.project,job.operation,
  selection.provider,selection.providerModel,new Date().toISOString(),JSON.stringify({metered:true}))
}
// Exit the fixture process at the exact write boundary. No transport is installed.
async function interrupt(job,point){
 const program=`
  import {tx} from './backend/database.mjs'
  import {reserve,beginSubmit} from './backend/ai/ledger.mjs'
  import {executeMetered} from './backend/ai/gateway.mjs'
  const job=JSON.parse(process.argv[1]),point=process.argv[2]
  if(point==='atomic')await tx(async()=>{await reserve(job);process.exit(0)})
  if(point==='legacy'){await reserve(job);process.exit(0)}
  if(point==='claimed'){await reserve(job);await beginSubmit(job.token);process.exit(0)}
  if(point==='adapter')await executeMetered(job,{authorize:()=>{},submit:async()=>({actual:100}),validate:()=>process.exit(0)})
  throw Error('Unexpected fixture state')`
 await promisify(execFile)(process.execPath,['--input-type=module','-e',program,JSON.stringify(job),point],{windowsHide:true})
}
let browser
try{
 const catalog=await api('ai-settings',{op:'catalog'})
 const imageVideo=catalog.models.filter(m=>m.mode==='CLOUD'&&m.category!=='text')
 assert(imageVideo.length&&imageVideo.every(m=>!m.implemented&&m.accountAccess!=='READY'))
 assert(catalog.providers.every(p=>p.verifiedModels===0))
 assert(catalog.providers.some(p=>p.documentedModels>0))
 const legacy=request(await project()),claimed=request(await project()),adapter=request(await project())
 const partial=request(await project()),fresh=request(await project()),contradiction=request(await project())
 const pending=request(await project()),recorded=request(await project())
 const legacyStamp='2020-01-01T00:00:00.000Z'
 await stop()
 await interrupt(partial,'atomic')
 assert(!await usageEntry(partial.token))
 for(const [job,point] of [[legacy,'legacy'],[claimed,'claimed'],[adapter,'adapter']]){
  await log(job)
  await interrupt(job,point)
  const row=await usageEntry(job.token)
  assert.equal(row.state,point==='legacy'?'RESERVED':'SUBMITTING')
  await run('UPDATE ai_ledger SET created=?,updated=? WHERE id=?',legacyStamp,legacyStamp,job.token)
 }
 await reserve(fresh)
 await reserve(contradiction)
 await run("UPDATE ai_ledger SET created=?,updated=?,provider_job='existing' WHERE id=?",legacyStamp,legacyStamp,contradiction.token)
 await reserve(recorded)
 const saved=JSON.parse((await usageEntry(recorded.token)).snapshot)
 await run("UPDATE ai_ledger SET created=?,updated=?,snapshot=? WHERE id=?",legacyStamp,legacyStamp,
  JSON.stringify({...saved,receipt:{providerRequest:'existing-request'}}),recorded.token)
 await reserve(pending)
 await beginSubmit(pending.token)
 await settle(pending.token,{state:'PENDING',providerJob:'pending-job'})
 await run("UPDATE ai_ledger SET updated=? WHERE id=?",legacyStamp,pending.token)
 await boot()
 const recovered=await usageEntry(legacy.token)
 assert.equal(recovered.state,'RELEASED')
 assert.equal(recovered.evidence_code,'NEVER_CLAIMED')
 assert.equal((await one('SELECT status FROM usage_logs WHERE id=?',legacy.token)).status,'FAILED')
 assert.equal((await budgets(legacy.project))[0].held,0)
 assert.equal(await beginSubmit(legacy.token),false)
 for(const job of [fresh,contradiction,recorded])assert.equal((await usageEntry(job.token)).state,'RESERVED')
 assert.equal((await usageEntry(pending.token)).state,'PENDING')
 for(const job of [claimed,adapter]){
  assert.equal((await usageEntry(job.token)).state,'UNKNOWN')
  assert.equal((await budgets(job.project))[0].held,400000)
  await assert.rejects(reserve(request(job.project)),{code:'BUDGET_EXCEEDED'})
 }
 assert.equal((await expireSubmissions(legacyStamp)).changes,0)
 const afterRestart=new Date(Date.now()+331000).toISOString()
 const swept=await expireSubmissions(afterRestart)
 assert.equal(swept.released,1)
 assert.equal((await usageEntry(fresh.token)).state,'RELEASED')
 assert.equal((await usageEntry(claimed.token)).state,'UNKNOWN')
 assert.equal((await usageEntry(pending.token)).state,'PENDING')
 console.log('PASS Recovery before claim, atomic rollback, expired claims, contradictory evidence and repeat recovery')

 let calls=0
 const fake={authorize:()=>{},submit:async()=>{calls++;return {actual:100}}}
 for(const job of [legacy,claimed,adapter,recorded,pending])assert((await executeMetered(job,fake)).repeated)
 assert.equal(calls,0)
 const accepted=request(legacy.project)
 const results=await Promise.all([executeMetered(accepted,fake),executeMetered(accepted,fake)])
 assert.equal(results.filter(x=>x.repeated).length,1)
 assert.equal(calls,1)
 assert.equal((await budgets(legacy.project))[0].spent,100)
 assert.equal((await budgets(legacy.project))[0].pending,0)
 await assert.rejects(executeMetered({...accepted,token:randomUUID()},fake),{code:'DUPLICATE_OPERATION'})
 await assert.rejects(executeMetered({...claimed,token:randomUUID()},fake),{code:'UNKNOWN_EXECUTION'})
 assert.equal(calls,1)
 console.log('PASS Replayed tokens never submit again, concurrent callers submit once')

 if(process.env.PW&&!process.argv.includes('--ledger-only')){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:390,height:880}})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
  await page.goto(url+'/api-settings.html#text-testing?project='+adapter.project)
  await page.getByText('Lịch sử và đối soát chi phí',{exact:true}).click()
  await page.route('**/ai-settings',route=>route.request().postDataJSON().op==='unresolved'?
   route.fulfill({status:404,json:{error:'Legacy'}}):route.fallback())
  await page.getByRole('button',{name:'Xem lịch sử và đối soát'}).click()
  await page.getByText('Máy chủ hiện tại chỉ hỗ trợ đối soát',{exact:false}).waitFor()
  assert.equal(await page.getByRole('button',{name:'Xác nhận đối soát'}).count(),0)
  await page.unroute('**/ai-settings')
  await page.getByRole('button',{name:'Xem lịch sử và đối soát'}).click()
  await page.getByRole('combobox',{name:'Yêu cầu'}).selectOption(adapter.token)
  await page.getByRole('combobox',{name:'Bằng chứng'}).selectOption('NOT_BILLED')
  await page.getByLabel('Mã dòng hóa đơn hoặc phiếu hỗ trợ').fill('fixture-case-0123')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const submit=page.getByRole('button',{name:'Xác nhận đối soát'})
  page.once('dialog',d=>d.dismiss())
  await submit.click()
  assert.equal((await usageEntry(adapter.token)).state,'UNKNOWN')
  page.once('dialog',d=>d.accept())
  await submit.click()
  await page.getByText('Đã đối soát theo chứng từ.',{exact:false}).waitFor()
  assert.equal((await usageEntry(adapter.token)).state,'RELEASED')
  assert.equal((await budgets(adapter.project))[0].pending,0)
  assert.equal((await usageEntry(claimed.token)).state,'UNKNOWN')
  assert.deepEqual(errors,[])
  console.log('PASS Mobile review while Live is off, cancellation and explicit unbilled confirmation')
 }
 console.log('PASS phase1321',await assertIntegrity())
}finally{
 await browser?.close()
 await stop()
 await closeDatabase()
}
