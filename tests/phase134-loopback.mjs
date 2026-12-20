import {syncBuiltinESMExports} from 'node:module'
import cp from 'node:child_process'
import assert from 'node:assert/strict'
const base=process.env.KH_FIXTURE_134
assert.equal(process.env.NODE_ENV,'test')
process.argv.push('--local-launcher')
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const transport=globalThis.fetch
globalThis.fetch=(url,opts)=>{
 const u=new URL(url)
 assert(['api.openai.com','cloudresourcemanager.googleapis.com','us-central1-aiplatform.googleapis.com'].includes(u.hostname))
 return transport(base+u.pathname,opts)
}
const original=cp.execFile
cp.execFile=function(file,args,opts,cb){
 if(args.includes('print-access-token')){cb(null,'fake-access-test');return}
 return original.apply(this,arguments)
}
syncBuiltinESMExports()
