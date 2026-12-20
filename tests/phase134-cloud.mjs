import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {randomUUID as uid} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {home,api,url,stop,boot,fixtureWrite,assertIntegrity} from './harness.mjs'

await stop()
const ff=mediaTools().ffmpeg
const make=args=>execFileSync(ff,['-v','error','-y','-f','lavfi','-i','color=red:r=24:s=720x1280:d=4',...args],{windowsHide:true})
make(['-frames:v','1',home+'/image.png'])
make(['-an','-c:v','libx264','-preset','ultrafast',home+'/source.mp4'])
const bytes=name=>fs.readFileSync(home+'/'+name).toString('base64')
let mode=0,posts=0,polls=0,edits=0
const fake='sk-test-'+uid(),klingKey='kling-test-'+uid()
const video={mode:'cloud',provider:'kling',model:'kling-3.0',group:'video',shared:false}
const jobs=new Map()
let downloads=0,accountError=0
const fixture=createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const chunks=[]
 for await(const block of req)chunks.push(block)
 const raw=Buffer.concat(chunks).toString()
 const route=req.url
 if(route.startsWith('/v1/images/')||route==='/v1/chat/completions')res.setHeader('x-request-id','fixture-'+uid())
 if(route.startsWith('/v1/models/'))return send({id:route.split('/').at(-1)})
 if(route.startsWith('/clip.mp4?')){
  assert.equal(req.headers.authorization,undefined)
  downloads++
  if(downloads===1){res.writeHead(302,{Location:'http://127.0.0.1/blocked'});return res.end()}
  if(downloads===2){res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':150*1024*1024});return res.end('short')}
  res.writeHead(200,{'Content-Type':'video/mp4'})
  return res.end(fs.readFileSync(home+'/source.mp4'))
 }
 if(!route.startsWith('/v1/'))assert(req.headers.authorization==='Bearer '+klingKey)
 if(route.startsWith('/account/costs?')){
  assert.equal(req.method,'GET')
  assert.match(route,/start_time=\d+&end_time=\d+$/)
  if(accountError)return send({code:accountError,message:klingKey},429)
  return send({code:0,data:{code:0,resource_pack_subscribe_infos:[]}})
 }
 if(route.startsWith('/tasks?task_ids=')){
  assert.equal(req.method,'GET')
  const id=route.split('=')[1]
  assert(jobs.has(id))
  polls++
  const status=mode==='failed'?'failed':polls===1?'processing':'succeeded'
  const url=polls===3?'http://127.0.0.1/file':polls===4?'https://p2-kling.klingai.com.evil.example/file':
   'https://p2-kling.klingai.com/clip.mp4?sig=fixture-only'
  return send({code:0,data:[{id:polls===5?'wrong-job':id,external_id:jobs.get(id),status,outputs:polls===2?[]:[{type:'video',url}]}]})
 }
 posts++
 if(mode==='drop')return req.socket.destroy()
 if(mode)return send({error:{message:fake}},mode)
 if(route==='/image-to-video/kling-3.0'){
  assert.equal(req.method,'POST')
  const {contents,settings,options}=JSON.parse(raw)
  assert.equal(contents[0].type,'prompt')
  assert.equal(contents[1].type,'first_frame')
  assert(contents[1].url===bytes('image.png'))
  assert.deepEqual(settings,{resolution:'720p',audio:'off',duration:4,multi_shot:false})
  assert.match(options.external_task_id,/^[0-9a-f-]{36}$/)
  const id=uid()
  jobs.set(id,options.external_task_id)
  return send({code:0,data:{id,status:'submitted',external_id:options.external_task_id}})
 }
 assert.equal(req.headers.authorization,'Bearer '+fake)
 if(route==='/v1/chat/completions'){
  const data=JSON.parse(raw)
  assert.equal(data.store,false)
  assert.equal(data.response_format.json_schema.strict,true)
  const content=JSON.stringify({scenes:[1,2,3].map(n=>({visual:'Hình '+n,motion:'Pan slowly',lines:[{text:'Câu '+n,role:'Lan',note:'Nhẹ'}]}))})
  return send({choices:[{message:{content},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:100}})
 }
 if(route==='/v1/images/edits'){edits++;assert(raw.includes('image[]'))}
 else{assert.equal(route,'/v1/images/generations');assert.equal(JSON.parse(raw).size,'720x1280')}
 send({data:[{b64_json:bytes('image.png')}]})
})
fixture.listen(0,'127.0.0.1')
await once(fixture,'listening')
Object.assign(process.env,{TEMP:home,KH_FIXTURE_134:'http://127.0.0.1:'+fixture.address().port,KH_TEST_AI_MODE:'cloud'})
const start=()=>boot(home,['--import','./tests/phase134-loopback.mjs'])
let cookie,p
async function call(path,b,status=200,key){
 const r=await fetch(url+'/'+path,{method:'POST',headers:{Origin:url,Cookie:cookie,'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:JSON.stringify(b)})
 const value=await r.json()
 for(const secret of [fake,klingKey,'sig=fixture-only'])assert(!JSON.stringify(value).includes(secret))
 assert.equal(r.status,status,path+' '+b.op+' '+(b.action||'')+' '+(value.error||''))
 return value
}
const cfg=async(op,body={},status,key)=>call('access',{op,...body},status,key)
async function connect(reopen=false){
 cookie=(await fetch(url+'/')).headers.get('set-cookie').split(';')[0]
 const initial=await cfg('list')
 assert(!initial.enabled)
 await cfg('save',{mode:'cloud',group:'text',provider:'openrouter',model:'openai/gpt-4.1-mini'},403,fake)
 await cfg('save',{mode:'cloud',group:'video',provider:'google',model:'veo-3.1-generate-001'},403)
 await cfg('save',{...video,shared:true},403,klingKey)
 const persist=initial.vault.supported?{remember:true,challenge:(await cfg('list')).challenge,confirmed:true}:{}
 const init=await cfg('save',{...persist,mode:'cloud',group:'text',provider:'openai',model:'gpt-6.1-terra',shared:true},200,fake)
 assert.equal(init.entries.find(x=>x.group==='text').persisted,initial.vault.supported)
 assert.equal(init.enabled,false)
 await cfg('cloud',{group:'text',enabled:true,challenge:init.challenge,confirmed:true})
 for(const [group,model] of Object.entries({text:'gpt-6.1-terra',image:'gpt-image-2.6-flare'})){
  const req={mode:'cloud',provider:'openai',model,group,shared:true}
  const r=await cfg('test',req)
  assert(!r.entries.find(x=>x.group===group).active)
  await cfg('activate',{...req,challenge:r.challenge,confirmed:true})
 }
 const opt={...video,challenge:(await cfg('list')).challenge,confirmed:true}
 if(initial.vault.supported&&reopen){
  assert(!initial.entries.find(e=>e.group==='video').hasKey)
  await cfg('restore',opt)
 }else await cfg('save',{...opt,remember:initial.vault.supported},200,klingKey)
 const status=r=>r.entries.find(e=>e.group==='video')
 if(!reopen){
  for(const [code,state] of [[1102,'QUOTA_EXCEEDED'],[1302,'RATE_LIMITED']]){
   accountError=code
   assert.equal(status(await cfg('test',video)).state,state)
  }
  accountError=0
 }
 const r=await cfg('test',video)
 assert.equal(status(r).state,'READY')
 assert.equal(status(r).modelAccess,null)
 assert(!status(r).active)
 const live=await cfg('activate',{...video,confirmed:true,challenge:r.challenge,usdPerSecond:reopen?'':'0.123'})
 assert(status(live).active)
 assert.equal(status(live).priceConfirmed,!reopen)
 assert(live.entries.find(e=>e.group==='text').active)
}
const task=(action,data={},status)=>call('pipeline',{op:'story',id:p.id,rev:p.rev,action,...data},status)
const open=async()=>p=await task('open')
const save=async()=>Object.assign(p,await task('save',{title:p.title,story:p.story}))
const act=async(kind,i,status=200)=>{
 const request={kind,shot:p.story.scenes[i]?.shots[0].id}
 const {confirmation}=await task('quote',request)
 const args={...request,confirmation}
 await task('submit',args,status)
 await task('submit',args,409)
 await open()
}
const budget=(usd,revision)=>call('ai-settings',{op:'save-budget',project:p.id,scope:'PROJECT',revision,usd,parallel:20})
try{
 await start()
 await connect()
 p=await api('create',{doc:{title:'Fixture',ratio:'9:16',audio:true,secs:4,count:3,shots:[]}})
 await open()
 p.story.idea='Câu chuyện'
 await save()
 await budget('0.001',0)
 await task('quote',{kind:'text'},409)
 assert.equal(posts,0)
 await budget('20',1)
 if(process.env.PW){
  const browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome',args:['--disable-background-networking']})
  try{
   const page=await browser.newPage({viewport:{width:390,height:844}})
   await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
   const [name,value]=cookie.split('=')
   await page.context().addCookies([{name,value,url,httpOnly:true}])
   await page.goto(url+'/pipeline.html?id='+p.id)
   await page.locator('[data-do=text]').click()
   await page.waitForSelector('#consent[open]',{timeout:6000})
   assert.match(await page.locator('#consent').innerText(),/Câu chuyện/)
   assert(await page.locator('#consent').evaluate(box=>box.scrollWidth<=box.clientWidth))
   await page.locator('#consent button[value=cancel]').click()
   await page.waitForSelector('#consent',{state:'detached'})
   assert.equal(posts,0)
   console.log('PASS mobile quote shows real payload and cancellation makes zero generation requests')
   page.on('dialog',d=>d.accept())
   await page.goto(url+'/api-settings.html?id='+p.id+'#video')
   const action=async op=>{
    await page.locator('[data-do="'+op+':video"]').click()
    await page.waitForFunction(()=>!document.querySelector('#page').inert)
   }
   await page.waitForSelector('#kling-key')
   assert(await page.locator('[data-do="save:video"]').isDisabled())
   await page.fill('#kling-key',klingKey)
   await action('save')
   assert.equal(await page.inputValue('#kling-key'),'')
   await action('test')
   await page.fill('#kling-price','0,123')
   await action('activate')
   assert.match(await page.innerText('#connection-video'),/Live đang bật/)
   assert.match(await page.innerText('#connection-text'),/Live đang bật/)
   assert.equal(await page.inputValue('#kling-price'),'0.123')
   assert(await page.locator('#kling-price').isDisabled())
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.body.innerText]))
   assert(!stored.includes(fake)&&!stored.includes(klingKey))
   if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/kling-mobile.png',fullPage:true})
   assert.equal(posts,0)
   console.log('PASS isolated Kling key, decimal comma, separate Live control, no browser storage')
  }finally{await browser.close()}
 }
 for(mode of [401,403,429])await act('text',0,422) // TextError translates provider rejections into a public 422.
 mode=0
 await act('text',0)
 assert.equal(p.story.scenes.length,3)
 p.story.approved=true
 await save()
 console.log('PASS removed providers, live opt-in, budget, 401/403/429 and structured text')
 for(let i=0;i<3;i++){
  if(i){p.story.scenes[i].refs=[p.story.scenes[0].image];await save()}
  await act('imageAI',i)
  p.story.scenes[i].accepted=true
  await save()
 }
 assert.equal(edits,2)
 const stale={kind:'kling',shot:p.story.scenes[0].shots[0].id}
 await task('quote',{...stale,kind:'veo'},400)
 const shot=p.story.scenes[0].shots[0]
 shot.frames=361
 await save()
 await task('quote',stale,400)
 for(const [frames,seconds] of [[24,3],[97,5],[360,15]]){
  p.story.scenes[0].shots[0].frames=frames
  await save()
  assert.equal((await task('quote',stale)).amount,seconds*123000000)
 }
 p.story.scenes[0].shots[0].frames=96
 await save()
 const prev=await task('quote',stale)
 assert.equal(prev.amount,492000000)
 assert.match(prev.summary,/kling-3.0.*\n\n.*0.123 USD/)
 const beforeChange=posts
 p.story.scenes[0].motion='Track slowly'
 await save()
 await task('submit',{...stale,confirmation:prev.confirmation},409)
 assert.equal(posts,beforeChange)
 await act('kling',0)
 assert.deepEqual(p.pending,[p.story.scenes[0].shots[0].id])
 await task('save',{title:p.title,story:{...p.story,scenes:p.story.scenes.slice(1)}},409)
 const poll=async(i,status)=>task('poll',{kind:'poll',shot:p.story.scenes[i].shots[0].id},status)
 const before=posts
 await poll(0)
 await stop();await start();await connect(true)
 await task('quote',stale,403)
 for(let i=0;i<4;i++)await poll(0,409)
 assert.equal(downloads,0)
 await poll(0,400)
 await poll(0,400)
 await poll(0)
 assert.equal(posts,before)
 await open()
 const checked=await cfg('test',video)
 await cfg('activate',{...video,confirmed:true,challenge:checked.challenge,usdPerSecond:'0.123'})
 for(const i of [1,2]){await act('kling',i);await poll(i);await open()}
 assert(p.story.scenes.every(s=>s.shots[0].video))
 assert(p.story.scenes.every(s=>s.shots[0].takes[0]===s.shots[0].video))
 assert.deepEqual(p.pending,[])
 for(const s of p.story.scenes)s.shots[0].approved=true
 await save()
 const first=p.story.scenes.map(s=>s.shots[0].video)
 await act('imageAI',2)
 assert.deepEqual(p.story.scenes.map(s=>s.shots[0].approved),[true,true,false])
 assert.deepEqual(p.story.scenes.map(s=>s.shots[0].video),first)
 console.log('PASS OpenAI images and edits, Kling start, restart, safe download recovery, only scene 3 changed')
 await act('kling',0)
 mode='failed'
 await poll(0,409)
 mode='drop'
 const count=posts
 await act('kling',1,409)
 const retest=await cfg('test',video)
 await cfg('activate',{...video,confirmed:true,challenge:retest.challenge,usdPerSecond:'0.125'})
 await task('quote',{kind:'kling',shot:p.story.scenes[1].shots[0].id},409)
 await act('imageAI',2,409)
 await task('quote',{kind:'imageAI',shot:p.story.scenes[2].shots[0].id},409)
 assert.equal(posts,count+2)
 const entries=await call('ai-settings',{op:'history',project:p.id})
 assert(entries.some(x=>x.provider==='openai'&&x.provider_job?.startsWith('fixture-')&&x.receipt.contentStatus==='COMMITTED'))
 assert(entries.some(x=>x.state==='UNKNOWN'&&x.actual===null&&x.error_code==='SUBMIT_UNCERTAIN'))
 assert.equal(entries.filter(x=>x.provider==='kling'&&x.receipt?.contentStatus==='COMMITTED'&&x.state==='UNKNOWN'&&x.reserved===492000000).length,3)
 assert(entries.some(x=>x.provider==='kling'&&x.state==='UNKNOWN'&&x.error_code==='KLING_FAILED'))
 if(!process.env.KH_TEST_DATABASE_URL){
  for(const file of fs.readdirSync(home+'/data').filter(name=>name.startsWith('khung.sqlite'))){
   const contents=fs.readFileSync(home+'/data/'+file)
   for(const secret of [fake,klingKey,'sig=fixture-only'])assert(!contents.includes(secret))
  }
 }
 const legacy=entries.find(x=>x.provider==='kling'&&x.error_code==='KLING_FAILED')
 await fixtureWrite("UPDATE ai_ledger SET provider='google',model='google:veo-3.1-generate-001',state='PENDING' WHERE id=?",legacy.id)
 await open()
 assert.deepEqual(p.legacyPending,[stale.shot])
 const oldPolls=polls
 await poll(0,409)
 assert.equal(polls,oldPolls)
 const review={op:'review-missing',project:p.id,request:legacy.id,provider:'google',model:'google:veo-3.1-generate-001',
  updated:legacy.updated,documentId:'test-kling-legacy',decision:'BILLED',usd:'0.7',confirmed:true}
 await call('ai-settings',review,409)
 await call('ai-settings',{...review,providerReference:legacy.provider_job})
 await open()
 assert.deepEqual(p.pending,[])
 console.log('PASS preserved legacy review, no Google calls',await assertIntegrity())
 console.log('PASS no resubmit after uncertain response, unpaid amounts not invented',posts,polls)
}finally{await stop();fixture.close()}
