// Installed only by the offline portfolio test, never copied to the Docker image.
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import {syncBuiltinESMExports} from 'node:module'
import fs from 'node:fs'
assert.equal(process.env.NODE_ENV,'test')
assert.equal(process.env.HOST,'127.0.0.1')
if(process.env.APP_MODE==='portfolio'){
 // Advance only the test parent's clock. Do not change the computer or guest clocks.
 process.once('message',msg=>{
  assert.equal(msg,'expire')
  const now=Date.now
  Date.now=()=>now()+15*60_000+1
  process.send('advanced')
 })
 const fork=childProcess.fork
 childProcess.fork=(file,args,options)=>fork(file,args,{...options,execArgv:[...options.execArgv,'--import',import.meta.url]})
 syncBuiltinESMExports()
}else{
 assert.equal(process.env.KH_PORTFOLIO_GUEST,'1')
 assert(!process.env.KH_PORTFOLIO_OPENAI_KEY&&!process.env.KH_PORTFOLIO_DATABASE_URL)
 globalThis.fetch=async(url,options)=>{
  assert.equal(process.env.KH_PORTFOLIO_MODE,'official')
  assert.equal(options.redirect,'error')
  assert.equal(options.headers.Authorization,'Bearer sk-'+'fixture'.repeat(4))
  const body=JSON.parse(options.body)
  if(url==='https://api.openai.com/v1/chat/completions'){
   assert.equal(body.max_completion_tokens,12000)
   assert.equal(body.model,'gpt-6.1-terra')
   assert.equal(body.store,false)
   const content=JSON.stringify({scenes:[{visual:'Hình',motion:'Slow pan',lines:[{text:'Câu đầu',role:'Lan',note:'Nhẹ'}]}]})
   return Response.json({choices:[{finish_reason:'stop',message:{content}}]})
  }
  assert.equal(url,'https://api.openai.com/v1/images/generations')
  assert.equal(body.model,'gpt-image-2.6-flare')
  assert.equal(body.size,'720x1280')
  assert.equal(body.n,1)
  return Response.json({data:[{b64_json:fs.readFileSync(process.env.TEMP+'/trial-fixture.png','base64')}]})
 }
}
