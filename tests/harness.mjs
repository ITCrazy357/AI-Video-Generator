import {spawn} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createServer} from 'node:net'
import {once} from 'node:events'
export const home=fs.mkdtempSync(path.join(os.tmpdir(),'kh-test-'))
fs.cpSync('demo',path.join(home,'demo'),{recursive:true})
const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
probe.close()
export const url='http://127.0.0.1:'+port
let child
export async function boot(){
 child=spawn(process.execPath,['app.mjs'],{windowsHide:true,env:{...process.env,KH_HOME:home,KH_PORT:String(port),KH_AI_MODE:process.env.KH_TEST_AI_MODE||'mock',KH_PROVIDER:'mock',KH_TEXT_LIVE:'0',KHUNG_HINH_NO_BROWSER:'1'},stdio:['ignore','pipe','inherit']})
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Startup failed')})])
}
export async function stop(){if(child.exitCode===null){const done=once(child,'exit');child.kill();await done}}
export async function api(route,b={},status=200){
 const res=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify(b)})
 const j=await res.json()
 if(res.status!==status)throw Error(route+' '+res.status+' '+JSON.stringify(j).slice(0,250))
 return j
}
process.on('exit',()=>child?.kill())
console.log('Test data',home)
await boot()

