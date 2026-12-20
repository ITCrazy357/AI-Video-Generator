import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {createServer} from 'node:net'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mediaTools} from '../backend/media-tools.mjs'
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
execFileSync(mediaTools().ffmpeg,['-v','error','-n','-f','lavfi','-i','color=blue:s=720x1280','-frames:v','1',process.env.TEMP+'/trial-fixture.png'],{windowsHide:true})
const server=spawn(process.execPath,['--import','./tests/portfolio-fixture.mjs','app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],env:{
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
 assert.equal((await balance()).trial,2000000000)
 for(const op of ['save','activate','restore'])await call('access',{op,group:'text'},403)
 const {id}=await call('create',{doc:{title:'Trial',ratio:'9:16',count:3,secs:4,audio:false,shots:[]}})
 const story=(action,b={},status)=>call('pipeline',{op:'story',action,id,...b},status)
 const init=await story('open')
 init.story.idea='Biển'
 const saved=await story('save',{rev:init.rev,title:init.title,story:init.story})
 const args={rev:saved.rev,kind:'text'}
 const q=await story('quote',args)
 assert.equal(q.amount,100000000)
 assert.equal((await balance()).session,500000000)
 await story('submit',{...args,confirmation:randomUUID()},409)
 await story('submit',{...args,confirmation:q.confirmation})
 await story('submit',{...args,confirmation:q.confirmation},409)
 assert.equal((await balance()).session,400000000)
 const current=await story('open')
 current.story.approved=true
 const approved=await story('save',{rev:current.rev,title:current.title,story:current.story})
 const image={kind:'imageAI',rev:approved.rev,shot:current.story.scenes[0].shots[0].id}
 const iq=await story('quote',image)
 assert.equal(iq.amount,200000000)
 await story('submit',{...image,confirmation:iq.confirmation})
 assert((await story('open')).story.scenes[0].image)
 assert.equal((await balance()).session,200000000)
 assert.equal((await balance()).trial,1700000000)
 await story('quote',{kind:'kling'},403)
 console.log('PASS guest IPC, two approved fixture calls, rejection of replay, no key in responses or child environment')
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
 assert.equal((await race(10,id)).filter(r=>r.ok).length,4)
 assert.equal((await two.request(id)).session,0)
 assert.equal((await race(26)).filter(r=>r.ok).length,12)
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
