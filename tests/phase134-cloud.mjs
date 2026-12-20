import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {randomUUID as uid} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {home,api,url,stop,boot} from './harness.mjs'

await stop()
const ff=mediaTools().ffmpeg
const make=args=>execFileSync(ff,['-v','error','-y','-f','lavfi','-i','color=red:r=24:s=720x1280:d=4',...args],{windowsHide:true})
make(['-frames:v','1',home+'/image.png'])
make(['-an','-c:v','libx264','-preset','ultrafast',home+'/source.mp4'])
const bytes=name=>fs.readFileSync(home+'/'+name).toString('base64')
let mode=0,posts=0,polls=0,edits=0
const fake='sk-test-'+uid()
const fixture=createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const chunks=[]
 for await(const block of req)chunks.push(block)
 const raw=Buffer.concat(chunks).toString()
 const route=req.url
 if(route.startsWith('/v1/images/')||route==='/v1/chat/completions')res.setHeader('x-request-id','fixture-'+uid())
 if(route.startsWith('/v1/models/'))return send({id:route.split('/').at(-1)})
 if(route.endsWith(':testIamPermissions'))return send(JSON.parse(raw))
 if(route.endsWith(':fetchPredictOperation')){
  assert.match(JSON.parse(raw).operationName,/\/operations\/test-/)
  polls++
  if(polls===1)return send({done:false})
  if(polls===2)return send({done:true,response:{videos:[]}})
  return send({done:true,response:{videos:[{mimeType:'video/mp4',bytesBase64Encoded:bytes('source.mp4')}]}})
 }
 posts++
 if(mode==='drop')return req.socket.destroy()
 if(mode)return send({error:{message:fake}},mode)
 if(route.endsWith(':predictLongRunning')){
  const {instances,parameters}=JSON.parse(raw)
  assert.equal(instances[0].image.mimeType,'image/png')
  assert.equal(parameters.generateAudio,false)
  assert.equal(parameters.durationSeconds,4)
  return send({name:route.slice(4).split(':')[0]+'/operations/test-'+uid()})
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
Object.assign(process.env,{TEMP:home,KH_FIXTURE_134:'http://127.0.0.1:'+fixture.address().port,KH_GOOGLE_PROJECT:'fixture-test',KH_VEO_CONFIRMED_PROJECT:'fixture-test',KH_VEO_USD_PER_SECOND:'0.20',KH_TEST_AI_MODE:'cloud'})
const start=()=>boot(home,['--import','./tests/phase134-loopback.mjs'])
let cookie,p
async function call(path,b,status=200,key){
 const r=await fetch(url+'/'+path,{method:'POST',headers:{Origin:url,Cookie:cookie,'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:JSON.stringify(b)})
 const value=await r.json()
 assert(!JSON.stringify(value).includes(fake))
 assert.equal(r.status,status,path+' '+b.op+' '+(b.action||'')+' '+(value.error||''))
 return value
}
const cfg=async(op,body={},status,key)=>call('access',{op,...body},status,key)
async function connect(){
 cookie=(await fetch(url+'/')).headers.get('set-cookie').split(';')[0]
 const initial=await cfg('list')
 assert(!initial.enabled)
 await cfg('save',{mode:'cloud',group:'text',provider:'openrouter',model:'openai/gpt-4.1-mini'},403,fake)
 await cfg('save',{mode:'cloud',group:'video',provider:'google',model:'gemini-omni-1.2-flash'},403)
 const persist=initial.vault.supported?{remember:true,challenge:(await cfg('list')).challenge,confirmed:true}:{}
 const init=await cfg('save',{...persist,mode:'cloud',group:'text',provider:'openai',model:'gpt-6.1-terra',shared:true},200,fake)
 assert.equal(init.entries.find(x=>x.group==='text').persisted,initial.vault.supported)
 assert.equal(init.enabled,false)
 await cfg('cloud',{group:'text',enabled:true,challenge:init.challenge,confirmed:true})
 for(const [group,model] of Object.entries({text:'gpt-6.1-terra',image:'gpt-image-2.6-flare',video:'veo-3.1-generate-001'})){
  const req={mode:'cloud',provider:group==='video'?'google':'openai',model,group,shared:true}
  const r=await cfg('test',req)
  assert(!r.entries.find(x=>x.group===group).active)
  await cfg('activate',{...req,challenge:r.challenge,confirmed:true})
 }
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
 const stale={kind:'veo',shot:p.story.scenes[0].shots[0].id}
 const prev=await task('quote',stale)
 assert.equal(prev.amount,800000000)
 const beforeChange=posts
 p.story.scenes[0].motion='Track slowly'
 await save()
 await task('submit',{...stale,confirmation:prev.confirmation},409)
 assert.equal(posts,beforeChange)
 await act('veo',0)
 assert.deepEqual(p.pending,[p.story.scenes[0].shots[0].id])
 await task('save',{title:p.title,story:{...p.story,scenes:p.story.scenes.slice(1)}},409)
 const poll=async(i,status)=>task('poll',{kind:'poll',shot:p.story.scenes[i].shots[0].id},status)
 const before=posts
 await poll(0)
 await stop();await start();await connect()
 await poll(0,409)
 await poll(0)
 assert.equal(posts,before)
 await open()
 for(const i of [1,2]){await act('veo',i);await poll(i);await open()}
 assert(p.story.scenes.every(s=>s.shots[0].video))
 assert(p.story.scenes.every(s=>s.shots[0].takes[0]===s.shots[0].video))
 assert.deepEqual(p.pending,[])
 for(const s of p.story.scenes)s.shots[0].approved=true
 await save()
 const first=p.story.scenes.map(s=>s.shots[0].video)
 await act('imageAI',2)
 assert.deepEqual(p.story.scenes.map(s=>s.shots[0].approved),[true,true,false])
 assert.deepEqual(p.story.scenes.map(s=>s.shots[0].video),first)
 console.log('PASS OpenAI images and edits, Veo start, restart, fetch recovery, only scene 3 changed')
 mode='drop'
 const count=posts
 await act('imageAI',2,409)
 await task('quote',{kind:'imageAI',shot:p.story.scenes[2].shots[0].id},409)
 assert.equal(posts,count+1)
 const entries=await call('ai-settings',{op:'history',project:p.id})
 assert(entries.some(x=>x.provider==='openai'&&x.provider_job?.startsWith('fixture-')&&x.receipt.contentStatus==='COMMITTED'))
 assert(entries.some(x=>x.state==='UNKNOWN'&&x.actual===null&&x.error_code==='SUBMIT_UNCERTAIN'))
 assert(!fs.readFileSync(home+'/data/khung.sqlite').includes(fake))
 console.log('PASS no resubmit after uncertain response, unpaid amounts not invented',posts,polls)
}finally{await stop();fixture.close()}
