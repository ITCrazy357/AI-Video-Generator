// Installed only by the offline portfolio test, never copied to the Docker image.
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import {syncBuiltinESMExports} from 'node:module'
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
 globalThis.fetch=async()=>assert.fail('A guest must never contact an AI service')
}
