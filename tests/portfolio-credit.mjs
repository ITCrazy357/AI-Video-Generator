import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {createServer} from 'node:net'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {mediaTools} from '../backend/media-tools.mjs'
import {trialLedger} from '../backend/ai/portfolio-ledger.mjs'

const db=process.env.KH_TEST_DATABASE_URL
assert.equal(process.env.NODE_ENV,'test')
assert.equal(process.env.KH_TEXT_LIVE,'0')
assert.match(db??'',/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/kh_trial_test$/)
const key='sk-'+'fixture'.repeat(4)
for(const [connection,secret,status] of [
 ['','','NOT_CONFIGURED'],[db,'','KEY_MISSING'],[db,'sk-or-'+'fixture'.repeat(4),'KEY_FORMAT'],
 ['',key,'LEDGER_MISSING'],['postgresql://',key,'LEDGER_FORMAT'],[db,'  "'+key+'"  ','CONFIGURED']
]){
 const ledger=trialLedger(connection,secret)
 assert.equal(ledger.status,status)
 assert.equal(ledger.enabled,status==='CONFIGURED')
}
console.log('PASS separate configuration states and whitespace, no credentials in diagnostics')
const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(resolve=>probe.close(resolve))
const url='http://127.0.0.1:'+port
execFileSync(mediaTools().ffmpeg,['-v','error','-n','-f','lavfi','-i','color=blue:s=720x1280','-frames:v','1',process.env.TEMP+'/trial-fixture.png'],{windowsHide:true})
const server=spawn(process.execPath,['--import','./tests/portfolio-fixture.mjs','app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit','ipc'],env:{
 ...process.env,APP_MODE:'portfolio',NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,
 KH_PORTFOLIO_OPENAI_KEY:'  "'+key+'"  ',KH_PORTFOLIO_DATABASE_URL:' '+db+' ',DATABASE_URL:'',DATABASE_DRIVER:'none',STORAGE_PROVIDER:'public',MEDIA_WORKERS_ENABLED:'0'
}})
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('startup')})])
 const open=await fetch(url+'/portfolio/session',{method:'POST',headers:{Origin:url},redirect:'manual'})
 assert.equal(open.status,303)
 const cookie=open.headers.get('set-cookie').split(';')[0]
 async function call(route,b,status=200){
  const r=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(b)})
  const raw=await r.text()
  assert(!raw.includes(key)&&!raw.includes(db))
  const value=JSON.parse(raw)
  assert.equal(r.status,status,route+' '+b.action+' '+(value.error||''))
  return value
 }
 const balance=()=>call('access',{op:'list'})
 const initial=await balance()
 assert.equal(initial.trial,2000000000)
 assert(!Object.hasOwn(initial,'session'))
 assert.equal(initial.enabled,true)
 assert.equal((await (await fetch(url+'/health')).json()).trialStatus,'CONFIGURED')
 if(process.env.PW){
  const browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome',args:['--disable-background-networking']})
  try{
   const ctx=await browser.newContext({viewport:{width:1366,height:768}})
   const [name,value]=cookie.split('=')
   await ctx.addCookies([{name,value,url,httpOnly:true,sameSite:'Strict'}])
   const page=await ctx.newPage()
   await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
   await page.goto(url+'/api-settings.html')
   await page.getByText('Chủ ứng dụng chi trả.',{exact:true}).waitFor({timeout:12000})
   assert.equal(await page.locator('input[type="password"]').count(),0)
   assert.equal(await page.getByText('Còn hạn mức',{exact:true}).count(),2)
   assert.match(await page.locator('#limits').innerText(),/Hạn mức chung còn/)
   assert.doesNotMatch(await page.locator('#limits').innerText(),/Phiên này còn|0,50 USD/)
   assert.match(await page.locator('#limits').innerText(),/2,00 USD.*2,00 USD/)
   for(const [width,height] of [[1366,768],[390,844]]){
    await page.setViewportSize({width,height})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({fullPage:true,path:process.env.KH_PHASE133_EVIDENCE+'/limits-'+width+'.png'})
   }
   console.log('PASS read-only sponsored balances on desktop and mobile')
  }finally{await browser.close()}
 }
 assert.deepEqual(initial.entries.filter(e=>e.allowed).map(e=>e.group).sort(),['image','text'])
 for(const op of ['save','activate','restore'])await call('access',{op,group:'text'},403)
 const {id}=await call('create',{doc:{title:'Trial',ratio:'9:16',count:3,secs:4,audio:false,shots:[]}})
 const story=(action,b={},status)=>call('pipeline',{op:'story',action,id,...b},status)
 const init=await story('open')
 init.story.idea='Biển'
 const saved=await story('save',{rev:init.rev,title:init.title,story:init.story})
 const args={rev:saved.rev,kind:'text'}
 const q=await story('quote',args)
 assert.equal(q.amount,100000000)
 assert.equal((await balance()).trial,2000000000)
 await story('submit',{...args,confirmation:randomUUID()},409)
 await story('submit',{...args,confirmation:q.confirmation})
 await story('submit',{...args,confirmation:q.confirmation},409)
 assert.equal((await balance()).trial,1900000000)
 const current=await story('open')
 current.story.approved=true
 const approved=await story('save',{rev:current.rev,title:current.title,story:current.story})
 const image={kind:'imageAI',rev:approved.rev,shot:current.story.scenes[0].shots[0].id}
 const iq=await story('quote',image)
 assert.equal(iq.amount,200000000)
 await story('submit',{...image,confirmation:iq.confirmation})
 assert((await story('open')).story.scenes[0].image)
 assert.equal((await balance()).trial,1700000000)
 for(const kind of ['veo','kling','video','poll'])for(const action of ['quote','submit','poll'])await story(action,{kind,rev:approved.rev},403)
 for(const kind of ['text','imageAI'])await story('poll',{kind},403)
 assert.equal((await (await fetch(url+'/health')).json()).trialConfigured,true)
 assert.equal((await (await fetch(url+'/demo-workspace/health')).json()).trialConfigured,false)
 const latest=await story('open')
 const second={...image,rev:latest.rev}
 const secondOffer=await story('quote',second)
 assert.equal(secondOffer.amount,200000000)
 await story('submit',{...second,confirmation:secondOffer.confirmation})
 assert.equal((await balance()).trial,1500000000)
 // A single project can use more than the old $0.50 allowance and five pending entries.
 for(let i=0;i<4;i++){
  const draft=await story('open')
  draft.story.idea='Chuyến đi số '+(i+1)
  const saved=await story('save',{rev:draft.rev,title:draft.title,story:draft.story})
  const next={kind:'text',rev:saved.rev}
  const quote=await story('quote',next)
  await story('submit',{...next,confirmation:quote.confirmation})
 }
 assert.equal((await balance()).trial,1100000000)
 console.log('PASS one project in one session uses $0.90 across seven confirmations')
 const advance=once(server,'message')
 server.send('expire')
 assert.equal((await advance)[0],'advanced')
 await story('open',{},401)
 const profile=await (await fetch(url+'/health',{headers:{Cookie:cookie}})).json()
 assert(profile.needsSession)
 console.log('PASS idle guest expires before next sweep, no guest video or demo sponsorship')
 console.log('PASS guest IPC, seven approved fixture calls, rejection of replay, no key in responses or child environment')
}finally{
 if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
}

const one=trialLedger(db,key),two=trialLedger(db,key)
const id=randomUUID(),claim=()=>({token:randomUUID(),group:'text',refs:0,amount:100000000})
try{
 assert(!(await one.request(id,{...claim(),amount:1})).ok)
 assert(!(await one.request(id,{...claim(),group:'video'})).ok)
 const same=claim()
 assert((await one.request(id,same)).ok)
 assert(!(await two.request(id,same)).ok)
 const race=(n,visitor)=>Promise.all(Array.from({length:n},(_,i)=>(i%2?one:two).request(visitor||randomUUID(),claim())))
 assert.equal((await race(6,id)).filter(r=>r.ok).length,6)
 assert.equal((await two.request(id)).trial,400000000)
 assert.equal((await race(26)).filter(r=>r.ok).length,4)
}finally{await one.close();await two.close()}
const after=trialLedger(db,key)
try{
 assert.equal((await after.request(randomUUID())).trial,0)
 assert((await after.request(randomUUID(),claim())).denied)
 assert(!(await trialLedger('',key).request(id,claim())).ok)
 const offline=trialLedger('postgresql://127.0.0.1:1/kh_trial_test',key)
 try{assert(!(await offline.request(id,claim())).ok)}finally{await offline.close()}
 console.log('PASS PostgreSQL 17 parallel guests and pools, duplicate claim, shared cap across sessions and restart, outage')
}finally{await after.close()}
