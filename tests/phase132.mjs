import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,readdirSync,readFileSync,statSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {allocateFrames,chapters,durationReport} from '../backend/text/intelligence.mjs'

const home=mkdtempSync(path.join(tmpdir(),'kh-132-'))
const evidence=process.env.KH_PHASE132_EVIDENCE??home
mkdirSync(evidence,{recursive:true})
const key=(process.argv.includes('--connections')?'sk-or-fixture-':'sk-test-')+randomUUID(),directKey='sk-fixture-'+randomUUID()
const router='gpt-6.1-terra',direct='gpt-6.1-terra'
let fault='',count=0,lastId,wire,server,output='',browser
function pass(message){console.log('PASS '+message)}
const render=shape=>{
 if(shape.type==='object')return Object.fromEntries(Object.entries(shape.properties).map(([k,v])=>[k,render(v)]))
 if(shape.type==='array')return []
 if(shape.type==='number'||shape.type==='integer')return 1
 return ''
}
const materials=req=>{
 const shape=req.response_format.json_schema.schema
 const form=render(shape)
 const data=JSON.parse(req.messages.at(-1).content)
 const type=req.response_format.json_schema.name
 if(type==='Ideas')form.ideas=Array.from({length:data.count??3},(_,i)=>({...render(shape.properties.ideas.items),id:'candidate-'+i,
  title:'Một ngày '+count+' cảnh '+i,logline:'Chuyến đi '+count+' của bạn số '+i,sceneCount:3,duration:30}))
 if(type==='Screenplay'){
  const duration=data.brief?.duration??30
  Object.assign(form,{title:data.brief?.title||'Kịch bản kiểm thử',characters:['Mai','Lan'],locations:['Bờ sông'],
   factChecks:['Đối chiếu kiến thức'],totalDuration:duration,scenes:[{...render(shape.properties.scenes.items),
    sceneId:'draft-'+count,sceneNumber:1,title:'Bờ sông',location:'Bờ sông',characters:['Mai','Lan'],action:'Mai và Lan quan sát mặt nước.',
    startTime:0,endTime:duration,duration}]})
  if(connectionsOnly){
   form.synopsis='Hai người bạn khám phá dòng sông.'
   form.scenes[0].dialogue=[{speaker:'Mai',line:'Cậu nhìn dòng nước kìa.'}]
   form.scenes[0].narration.text='Buổi sáng bên sông.'
  }
 }
 return form
}
const connectionsOnly=process.argv.includes('--connections')
let allRequests=0
const fixture=createServer(async(req,res)=>{
 allRequests++
 const json=(value,status=200)=>res.writeHead(status,{'Content-Type':'application/json','Retry-After':'12','X-Request-Id':'req-fixture-'+count}).end(JSON.stringify(value))
 const url=new URL(req.url,'http://127.0.0.1')
 if(![key,directKey].some(x=>req.headers.authorization==='Bearer '+x)||fault==='auth')return json({error:{code:'invalid_api_key',message:key}},401)
 if(url.pathname.endsWith('/key'))return json({data:{limit_remaining:1}})
 if(url.pathname.endsWith('/models/user'))return json({data:[{id:router,supported_parameters:['response_format','structured_outputs','max_completion_tokens'],
  pricing:{prompt:'0.0000004',completion:'0.0000016'}}]})
 if(url.pathname.endsWith('/credits'))return json({data:{total_credits:1,total_usage:0}})
 if(connectionsOnly&&url.pathname.endsWith('/models/gpt-image-2.6-flare'))return json({id:'gpt-image-2.6-flare'})
 if(connectionsOnly&&url.pathname.endsWith('/models/'+direct)){
  if(fault==='rate')return json({error:{code:'rate_limit_exceeded'}},429)
  if(fault==='quota')return json({error:{code:'insufficient_quota'}},429)
  await delay(180)
 }
 if(url.pathname.endsWith('/models/'+direct))return json({id:direct})
 if(url.pathname.endsWith('/generation'))return json({data:{id:url.searchParams.get('id'),total_cost:0.002}})
 if(req.method!=='POST'||!url.pathname.endsWith('/chat/completions'))return json({},404)
 const items=[];for await(const part of req)items.push(part)
 wire=JSON.parse(Buffer.concat(items));lastId='gen-'+randomUUID();count++
 if(fault==='timeout')return
 if(fault==='disconnect')return req.socket.destroy()
 if(fault==='rate'||fault==='credits')return json({error:{code:fault==='credits'?'insufficient_credits':'rate_limit_exceeded'}},fault==='credits'?402:429)
 const usage={prompt_tokens:120,completion_tokens:40,total_tokens:160,prompt_tokens_details:{cached_tokens:0}}
 if(fault!=='missing-cost'&&wire.model===router)usage.cost=0.002
 const output=materials(wire)
 const content=fault==='invalid'?'!':fault==='schema'?'{}':fault==='empty'?'':JSON.stringify(output)
 json({id:lastId,model:wire.model,usage,choices:[{finish_reason:fault==='cut'?'length':'stop',
  message:{content,refusal:fault==='refusal'?'Synthetic refusal':null}}]})
})
const listen=async s=>{s.listen(0,'127.0.0.1');await once(s,'listening');return s.address().port}
const fake='http://127.0.0.1:'+await listen(fixture)
const probe=createServer(),port=await listen(probe)
await new Promise(resolve=>probe.close(resolve))
const url='http://127.0.0.1:'+port
const databaseUrl=process.env.KH_PHASE132_PG_URL
if(databaseUrl)assert.equal(new URL(databaseUrl).hostname,'127.0.0.1')
async function start(noVault=false){
 server=spawn(process.execPath,['tests/loopback-only.mjs',fake,...(connectionsOnly?['--local-launcher']:[])],{windowsHide:true,env:{...process.env,...(noVault?{TEMP:''}:{}),KH_HOME:home,APP_MODE:'local',NODE_ENV:'test',
  HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,MAX_MEDIA_WORKERS:'1',KH_AI_MODE:'cloud',KHUNG_HINH_NO_BROWSER:'1',
  DATABASE_DRIVER:databaseUrl?'postgres':'sqlite',DATABASE_URL:databaseUrl??'',DATABASE_AUTO_MIGRATE:'1',STORAGE_PROVIDER:'local'},stdio:['ignore','pipe','pipe']})
 server.stdout.on('data',x=>output+=x);server.stderr.on('data',x=>output+=x)
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Fixture startup failed')})])
 for(let i=0;i<50;i++){
  if((await fetch(url+'/ready').catch(()=>null))?.ok)return
  await delay(100)
 }
 throw Error('Readiness timeout')
}
async function stop(){
 if(server?.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
}
const sessions=async()=>{
 const r=await fetch(url+'/api-settings.html')
 return r.headers.get('set-cookie').split(';')[0]
}
let cookie,other,id,rev
async function api(route,data,status=200,{credential,session=cookie}={}){
 const r=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json',Cookie:session,
  ...(credential?{'X-Key':credential}:{})},body:JSON.stringify(data)})
 const result=await r.json()
 assert(!JSON.stringify(result).includes(key)&&!JSON.stringify(result).includes(directKey))
 assert.equal(r.status,status,route+' '+data.op+' '+JSON.stringify(result).slice(0,180))
 return result
}
const studio=(op,data={},status=200,opts)=>api('studio',{id,rev,op,...data},status,opts)
const draft=async()=>{const v=await studio('get');rev=v.rev;return v}
const args=(step='ideas',extra={})=>({step,count:3,token:randomUUID(),operation:randomUUID(),expectedProvider:'openai',expectedModel:router,outputLimit:1000,...extra})
const history=()=>api('ai-settings',{op:'history',project:id})
const activate=async(provider='openai',model=router)=>{
 const v=await studio('activate',{provider,model,confirm:true})
 rev=v.rev
}

try{
 await start();cookie=await sessions();other=await sessions()
 if(connectionsOnly){
  const {connections}=await import('./phase133.mjs')
  await connections({api,url,home,start,stop,key,directKey,router,direct,other,setFault:value=>{fault=value},calls:()=>({all:allRequests,posts:count,wire})})
 }else{
 const created=await api('create',{doc:{title:'Phase 13.2 · Mẫu độc lập',ratio:'16:9',secs:4,count:3,audio:false,shots:[]}})
 id=created.id;await draft()
 await studio('preview',args(),403)
 const connect={op:'test',group:'text',mode:'cloud',provider:'openai',model:router}
 fault='auth'
 const denied=await api('access',connect,200,{credential:key})
 assert.equal(denied.entries.find(x=>x.group==='text').state,'INVALID_API_KEY')
 fault=''
 await api('access',connect,200,{credential:key})
 await studio('preview',args(),403)
 await activate()
 const catalog=async()=>api('ai-settings',{op:'catalog'})
 const connectedModel=async()=>(await catalog()).models.find(m=>m.providerId==='openai'&&m.providerModelId===router)
 assert.equal((await connectedModel()).accountAccess,'READY')
 assert.equal((await connectedModel()).generatedInSession,false)
 assert.equal((await catalog()).models.filter(m=>m.accountAccess==='READY').length,1)
 await studio('preview',args(),409)
 await api('ai-settings',{op:'save-budget',project:id,scope:'PROJECT',usd:'1.00',parallel:20,revision:0})
 const first=args(),quote=await studio('preview',first)
 assert.equal(count,0)
 await studio('generate',first,409)
 await studio('generate',{...first,confirmation:quote.nonce},403,{session:other})
 const v=await studio('generate',{...first,confirmation:quote.nonce})
 rev=v.rev
 assert.equal(count,1)
 assert.equal(v.studio.ideas.length,3)
 assert.equal(wire.response_format.type,'json_schema')
 assert.equal(wire.store,false)
 assert.equal(wire.provider,undefined)
 assert.equal((await history())[0].receipt.contentStatus,'COMMITTED')
 assert.equal((await connectedModel()).generatedInSession,true)
 await studio('generate',{...first,confirmation:quote.nonce},409)
 pass('Model discovery, session activation, price and nonce gate, exact structured contract and no double submit')
 for(const kind of ['invalid','schema','cut','empty','refusal','rate','credits','missing-cost','disconnect']){
  fault=kind
  const initial=rev,job=args()
  const offer=await studio('preview',job)
  const response=await studio('generate',{...job,confirmation:offer.nonce},
   ({schema:400,'missing-cost':200,disconnect:409})[kind]??422)
  if(kind==='missing-cost')rev=response.rev
  else assert.equal((await draft()).rev,initial)
  const charge=(await history()).find(row=>row.id===job.token)
  if(['rate','credits'].includes(kind))assert.equal(charge.state,'RELEASED')
  else if(['missing-cost','disconnect'].includes(kind)){
   assert.equal(charge.state,'UNKNOWN')
   if(kind==='missing-cost'){
    const done=await studio('invoice-live',{request:job.token,reference:charge.provider_job,usd:'0.002'})
    assert.equal(done.actual,2000000)
   }else{
    const calls=count
    const pending=await api('ai-settings',{op:'unresolved',project:id})
    assert(pending.some(x=>x.id===job.token))
    assert.equal(pending.find(x=>x.id===job.token).provider_job,null)
    const review={op:'review-missing',project:id,request:job.token,provider:charge.provider,model:charge.model,
     updated:charge.updated,confirmed:true,decision:'NOT_BILLED',documentId:'support-fixture-01'}
    await api('ai-settings',{...review,confirmed:false},400)
    await api('ai-settings',{...review,documentId:''},400)
    assert.equal((await api('ai-settings',review)).state,'RELEASED')
    await api('ai-settings',review,409)
    assert.equal(count,calls)
   }
  }else{
   assert.equal(charge.state,'UNKNOWN')
   assert.equal(charge.actual,null)
   assert.equal(charge.receipt.contentStatus,'FAILED')
  }
  if(kind==='credits'){fault='';await api('access',connect,200,{credential:key});await activate()}
 }
 fault=''
 pass('Malformed, refused and truncated content retains the hold, rejected requests release, unknown stays held until evidence')
 const nextProject=await api('create',{doc:{title:'Phase 13.2 · Đồng thời và Direct',ratio:'16:9',secs:4,count:3,audio:false,shots:[]}})
 id=nextProject.id;await draft()
 await api('ai-settings',{op:'save-budget',project:id,scope:'PROJECT',usd:'0.10',parallel:1,revision:0})
 const before=await draft()
 await studio('save',{config:{...before.studio.config,timeout:1}});await draft()
 fault='timeout'
 const race=[args(),args()]
 const offers=await Promise.all(race.map(job=>studio('preview',job)))
 const attempts=await Promise.allSettled(race.map((job,i)=>studio('generate',{...job,confirmation:offers[i].nonce},409)))
 assert(attempts.every(x=>x.status==='fulfilled'))
 assert.equal((await history()).filter(row=>race.some(x=>x.token===row.id)).length,1)
 await stop();await start()
 assert.equal((await connectedModel()).accountAccess,'NOT_CONFIGURED')
 assert.equal((await connectedModel()).generatedInSession,false)
 await studio('preview',args(),403)
 const [orphan]=await api('ai-settings',{op:'unresolved',project:id})
 const proof={op:'review-missing',project:id,request:orphan.id,provider:orphan.provider,model:orphan.model,
  updated:orphan.updated,decision:'BILLED',documentId:'invoice-fixture-02',usd:'0.003',confirmed:true}
 await api('ai-settings',{...proof,documentId:'SUPPORT-fixture-01'},409)
 await api('ai-settings',{...proof,provider:'openrouter'},409)
 await api('ai-settings',{...proof,updated:'stale'},409)
 await api('ai-settings',{...proof,project:created.id},409)
 await api('ai-settings',{...proof,usd:'0'},400)
 const reviewed=await api('ai-settings',proof)
 assert.equal(reviewed.state,'SETTLED')
 assert.equal(reviewed.actual,3000000)
 assert.equal((await api('ai-settings',{op:'unresolved',project:id})).length,0)
 const audited=(await history()).find(row=>row.id===orphan.id)
 assert.equal(audited.receipt.review.originalError,'SUBMIT_UNCERTAIN')
 assert.equal(audited.receipt.contentStatus,'FAILED')
 assert(!JSON.stringify(audited).includes(proof.documentId))
 pass('Offline review requires explicit evidence, binds the row, prevents reuse and never resubmits')
 fault=''
 const directProject=await api('create',{doc:{title:'Phase 13.2 · Kiểm thử OpenAI Direct',ratio:'16:9',secs:4,count:3,audio:false,shots:[]}})
 id=directProject.id;await draft()
 await api('ai-settings',{op:'save-budget',project:id,scope:'PROJECT',usd:'0.10',parallel:1,revision:0})
 await api('access',{...connect,provider:'openai',model:direct},200,{credential:directKey})
 await activate('openai',direct)
 const directJob=args('ideas',{expectedProvider:'openai',expectedModel:direct})
 const directOffer=await studio('preview',directJob)
 await studio('generate',{...directJob,confirmation:directOffer.nonce});await draft()
 assert.equal(wire.store,false)
 assert.equal(wire.max_completion_tokens,1000)
 assert(!wire.provider)
 const directRow=(await history()).find(row=>row.id===directJob.token)
 assert.equal(directRow.state,'UNKNOWN')
 await api('ai-settings',{...proof,request:directRow.id,project:id,provider:directRow.provider,model:directRow.model,updated:directRow.updated},409)
 await studio('invoice-live',{request:directJob.token,reference:directRow.provider_job,usd:'0.002'})
 pass('Concurrent tabs, timeout, memory-only connection after restart and Direct contract with invoice evidence')

 await api('access',connect,200,{credential:key});await activate()
 const pipeline=(op,data={},status=200)=>api('pipeline',{op,...data},status)
 const run=await pipeline('create',{token:randomUUID(),provider:'mock',mode:'FULL_AUTO',ai:{textMode:'CLOUD'},
  brief:{general:{title:'Kiểm thử kết hợp',idea:'Hai người nghe tiếng nước',duration:12},output:{height:144},limits:{allowDraft:true}}})
 await api('ai-settings',{op:'save-budget',project:run.project,scope:'PROJECT',usd:'0.10',revision:0})
 await pipeline('start',{run:run.id,revision:1})
 async function until(state){
  for(let i=0;i<160;i++){
   const value=await pipeline('get',{run:run.id})
   if(value.run.state===state)return value
   assert(!['FAILED','UNKNOWN'].includes(value.run.state),JSON.stringify(value.stages.filter(s=>s.doc.message).map(s=>s.doc.message)))
   await delay(150)
  }
  throw Error('Pipeline không đạt '+state)
 }
 const waiting=await until('BLOCKED')
 assert.equal(waiting.run.doc.ai.stages.VIDEO_GENERATION.mode,'MOCK')
 assert.equal(waiting.run.doc.ai.stages.SCRIPT_GENERATION.mode,'CLOUD')
 const pipeArgs={run:run.id,revision:waiting.run.revision,stage:'SCRIPT_GENERATION',token:randomUUID()}
 const previousCalls=count
 await pipeline('text-submit',pipeArgs,409)
 const pipeQuote=await pipeline('text-preview',pipeArgs)
 assert.equal(pipeQuote.version,waiting.run.doc.ai.stages.SCRIPT_GENERATION.promptVersion)
 assert.equal(count,previousCalls)
 await pipeline('text-submit',{...pipeArgs,confirmation:pipeQuote.nonce})
 assert.equal(count,previousCalls+1)
 await pipeline('resume',{run:run.id,revision:waiting.run.revision})
 const inReview=await until('WAITING_APPROVAL')
 assert.equal(inReview.stages.find(s=>s.stage==='SCRIPT_GENERATION').doc.ai.actualCost,null)
 assert.equal(inReview.stages.find(s=>s.stage==='SCRIPT_REVIEW').state,'WAITING_APPROVAL')
 pass('Mixed Pipeline requests one confirmed Text AI call and preserves the script approval gate')

 await api('access',{...connect,op:'save',mode:'mock',provider:'mock'})
 id=run.project
 const rendered=await draft(),sceneId=rendered.studio.script.scenes[0].sceneId
 for(const step of ['characters','environments','shots','enhance','motion']){
  const scope=['characters','environments'].includes(step)?{}:{sceneId}
  await studio('generate',args(step,{...scope,expectedProvider:'mock',expectedModel:'fixture-v1'}));await draft()
 }
 const proposed=(await draft()).studio.intelligence.proposals
 await studio('publish-profile',{type:'characters',name:'Mai',request:proposed['characters:project'].request})
 assert((await api('library',{op:'get',id})).items.some(item=>item.type==='character'&&item.name==='Mai'))
 const visual=proposed['enhance:'+sceneId]
 await studio('save-text-prompt',{kind:'enhance',request:visual.request,sceneId,locked:true,prompt:'Khung rộng bên bờ sông.'});await draft()
 await studio('generate',args('enhance',{sceneId,expectedProvider:'mock',expectedModel:'fixture-v1'}),409)
 assert.equal(proposed['shots:'+sceneId].data.shots.reduce((sum,shot)=>sum+shot.frames,0),12*24)
 pass('Versioned asset proposals, frame-based shots and locked visual prompt')

 const long=await api('create',{doc:{title:'Phase 13.2 · Kiểm thử kịch bản dài',ratio:'16:9',secs:4,count:3,audio:false,shots:[]}})
 id=long.id;await draft()
 const input=(await draft()).studio.brief
 const content=['Phim hoạt hình','Video hài','Video giáo dục','Quảng cáo sản phẩm','Không lời thoại','Nhiều nhân vật']
 for(const genre of content){
  await studio('save',{brief:{...input,genre,topic:'Dự án thử '+genre,duration:300,dialogue:genre==='Không lời thoại'?'no':'auto'}});await draft()
 }
 await studio('generate',args('outline',{expectedProvider:'mock',expectedModel:'fixture-v1'}));await draft()
 for(const [index,part] of chapters(300).entries()){
  assert.equal(index,part.index)
  await studio('generate',args('chapter',{chapter:index,expectedProvider:'mock',expectedModel:'fixture-v1'}));await draft()
 }
 await studio('assemble-chapters');const script=(await draft()).studio.script
 assert.equal(script.totalDuration,300)
 assert.equal(script.scenes.reduce((sum,scene)=>sum+durationReport(scene).frames,0),7200)
 assert.deepEqual(allocateFrames([1,3,2],24),[5,11,8])
 for(const seconds of [15,30,60,180,300,600,900,1800])assert.equal(chapters(seconds).reduce((sum,c)=>sum+c.frames,0),seconds*24)
 await studio('lock',{sceneId:script.scenes[0].sceneId});await draft()
 await studio('generate',args('revision',{sceneId:script.scenes[0].sceneId,instruction:'Thay hành động',expectedProvider:'mock',expectedModel:'fixture-v1'}),400)
 pass('Saved chapter checkpoints, exact five-minute frames and locked-scene preflight')

 if(process.env.PW&&!process.argv.includes('--ledger-only')){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  for(const width of [1536,390]){
   const page=await browser.newPage({viewport:{width,height:900}})
   await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
   await page.goto(url+'/api-settings.html#text')
   await page.getByLabel('Khóa OpenAI',{exact:true}).waitFor()
   assert.equal(await page.getByLabel('Khóa OpenAI',{exact:true}).getAttribute('type'),'password')
   await page.screenshot({path:path.join(evidence,'config-'+width+'.png')})
   assert.equal(await page.getByText('Kiểm thử AI văn bản',{exact:true}).count(),0)
   await page.getByText('Giới hạn chi phí',{exact:true}).waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await page.screenshot({path:path.join(evidence,'text-tests-'+width+'.png'),fullPage:true})
   await page.close()
  }
  pass('Text configuration and test UI in Chrome desktop and mobile')
 }
 }
}finally{
 await browser?.close();await stop()
 fixture.closeAllConnections();fixture.close()
 assert(!output.includes(key)&&!output.includes(directKey))
 if(connectionsOnly&&databaseUrl){
  const target=new URL(databaseUrl)
  assert(/^\/[a-z0-9_]*_test_[a-z0-9_]+$/.test(target.pathname))
  const {createPool}=await import('../backend/db/postgres.mjs')
  const pool=createPool(databaseUrl,1)
  try{
   const {rows}=await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")
   for(const {tablename} of rows){
    assert(/^[a-z0-9_]+$/.test(tablename))
    const data=await pool.query('SELECT row_to_json(r) FROM "'+tablename+'" r')
    const text=JSON.stringify(data.rows)
    assert(!text.includes(key)&&!text.includes(directKey)&&!text.includes('fixture-before-replacement'))
   }
   console.log('PASS PostgreSQL fixture credential scan across '+rows.length+' tables')
  }finally{await pool.end()}
 }
 for(const f of readdirSync(home,{recursive:true})){
  const file=path.join(home,f)
  if(statSync(file).isFile())assert(!readFileSync(file).includes(key)&&!readFileSync(file).includes(directKey))
 }
}
