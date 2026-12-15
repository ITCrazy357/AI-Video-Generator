import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

const origin=new URL(process.env.KH_DOCKER_SMOKE_URL??'http://127.0.0.1:4330')
assert.equal(origin.hostname,'127.0.0.1')
const host=origin.origin,base='/demo-workspace'
const read=(path,cookie)=>fetch(host+path,{headers:cookie?{Cookie:cookie}:{}})
for(let i=0;i<80;i++){
 if((await read('/ready').catch(()=>null))?.ok)break
 await delay(400)
}
assert((await(await read('/ready')).json()).ok)
assert.equal((await(await read('/health')).json()).liveText,'disabled')
async function session(path){
 const r=await fetch(host+path,{method:'POST',headers:{Origin:host},redirect:'manual'})
 assert.equal(r.status,303)
 return r.headers.get('set-cookie').split(';')[0]
}
const official=process.argv.includes('--single')?null:await session('/portfolio/session')
const demo=await session(base+'/session')
if(official)assert.notEqual(official,demo)
assert.equal((await read('/preview')).status,200)
const range=await fetch(host+'/portfolio-media/train.r1.mp4',{headers:{Range:'bytes=120-247'}})
assert.equal(range.status,206)
assert.equal((await range.arrayBuffer()).byteLength,128)
async function post(body,code=200,cookie=demo,root=base){
 const r=await fetch(host+root+'/pipeline',{method:'POST',headers:{Cookie:cookie,Origin:host,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const value=await r.json()
 assert.equal(r.status,code,JSON.stringify(value))
 return value
}
if(official)await post({op:'list'},404,official,'')
await post({op:'resources'},403)
const brief={general:{title:'Docker Phase 11.11',topic:'Trời xanh',duration:12},limits:{allowDraft:true,timeoutSeconds:900},output:{height:144}}
await post({op:'create',provider:'mock',token:crypto.randomUUID(),brief:{...brief,general:{...brief.general,duration:31}}},403)
const began=Date.now()
const record=await post({op:'create',token:crypto.randomUUID(),provider:'mock',mode:'FULL_AUTO',brief})
if(official)await post({op:'get',run:record.id},401,official)
const stream=await read(base+'/production-events/'+record.project,demo)
assert.equal(stream.status,200)
const reader=stream.body.getReader()
assert.match(Buffer.from((await reader.read()).value).toString(),/update/)
try{
 await post({op:'start',run:record.id,revision:1})
 let finished
 for(let i=0;i<240;i++){
  const value=await post({op:'get',run:record.id})
  if(value.run.state==='COMPLETED'){finished=value;break}
  assert.equal(value.run.state,'RUNNING',JSON.stringify(value.stages.filter(s=>s.doc.message).map(s=>[s.stage,s.state,s.doc.message])))
  await delay(900)
 }
 assert(finished,'Docker pipeline timeout')
 const result=finished.stages.find(s=>s.stage==='FINAL_VERIFICATION').doc.output
 assert.equal(result.frames,288)
 console.log(JSON.stringify({frames:result.frames,seconds:result.seconds,elapsedMs:Date.now()-began,ready:true,range:true,sse:true,
  isolation:official?true:null,mode:official?'official-and-demo':'demo-only'}))
}finally{await reader.cancel()}
