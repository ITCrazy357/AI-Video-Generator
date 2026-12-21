import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {trialLedger} from '../backend/ai/portfolio-ledger.mjs'

const db=process.env.KH_TEST_DATABASE_URL
assert.equal(process.env.NODE_ENV,'test')
assert.equal(process.env.KH_TEXT_LIVE,'0')
assert.match(db??'',/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/kh_trial_test$/)
const key='sk-'+'fixture'.repeat(4)
const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(resolve=>probe.close(resolve))
const url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['--import','./tests/portfolio-fixture.mjs','app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit','ipc'],env:{
 ...process.env,APP_MODE:'portfolio',NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,
 KH_PORTFOLIO_OPENAI_KEY:key,KH_PORTFOLIO_DATABASE_URL:db,DATABASE_URL:'',DATABASE_DRIVER:'none',STORAGE_PROVIDER:'public',MEDIA_WORKERS_ENABLED:'0'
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
 assert.equal((await balance()).enabled,false)
 assert.equal((await (await fetch(url+'/health')).json()).trialConfigured,false)
 for(const op of ['save','activate','restore'])await call('access',{op,group:'text'},403)
 const {id}=await call('create',{doc:{title:'Trial',ratio:'9:16',count:3,secs:4,audio:false,shots:[]}})
 const story=(action,b={},status)=>call('pipeline',{op:'story',action,id,...b},status)
 const init=await story('open')
 init.story.idea='Biển'
 const saved=await story('save',{rev:init.rev,title:init.title,story:init.story})
 for(const kind of ['text','imageAI','veo','kling']){
  for(const action of ['quote','submit','poll'])await story(action,{kind,rev:saved.rev},403)
 }
 const advance=once(server,'message')
 server.send('expire')
 assert.equal((await advance)[0],'advanced')
 await story('open',{},401)
 const profile=await (await fetch(url+'/health',{headers:{Cookie:cookie}})).json()
 assert(profile.needsSession)
 console.log('PASS idle guest expires before next sweep, obsolete trial variables grant no AI access')
}finally{
 if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
}

const one=trialLedger(db,key),two=trialLedger(db,key)
// Preserve the historic ledger checks without enabling the web gateway.
const id=randomUUID(),claim=()=>({token:randomUUID(),group:'text',refs:0,amount:100000000})
try{
 assert(!(await one.request(id,{...claim(),amount:1})).ok)
 assert(!(await one.request(id,{...claim(),group:'video'})).ok)
 const same=claim()
 assert((await one.request(id,same)).ok)
 assert(!(await two.request(id,same)).ok)
 const race=(n,visitor)=>Promise.all(Array.from({length:n},(_,i)=>(i%2?one:two).request(visitor||randomUUID(),claim())))
 assert.equal((await race(10,id)).filter(r=>r.ok).length,4)
 assert.equal((await two.request(id)).session,0)
 assert.equal((await race(26)).filter(r=>r.ok).length,15)
}finally{await one.close();await two.close()}
const after=trialLedger(db,key)
try{
 assert.equal((await after.request(randomUUID())).trial,0)
 assert((await after.request(randomUUID(),claim())).denied)
 assert(!(await trialLedger('',key).request(id,claim())).ok)
 const offline=trialLedger('postgresql://127.0.0.1:1/kh_trial_test',key)
 try{assert(!(await offline.request(id,claim())).ok)}finally{await offline.close()}
 console.log('PASS PostgreSQL 17 parallel guests and pools, duplicate claim, session cap, total cap across restart, outage')
}finally{await after.close()}
