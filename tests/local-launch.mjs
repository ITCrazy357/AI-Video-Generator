import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,existsSync,mkdirSync,rmSync} from 'node:fs'
import http from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {setTimeout as delay} from 'node:timers/promises'

const root=mkdtempSync(join(tmpdir(),'kh-launch-'))
const host='127.0.0.1'
const busy=http.createServer((req,res)=>{res.writeHead(302,{location:'/elsewhere'});res.end()})
busy.listen(0,host)
await once(busy,'listening')
const port=busy.address().port
const origin='http://'+host+':'+port
const children=[]
function launch(name,live){
 const home=join(root,name)
 const child=spawn(process.execPath,['app.mjs','--local-launcher'],{env:{
  ...process.env,HOST:host,PORT:String(port),PUBLIC_ORIGIN:origin,APP_MODE:'local',NODE_ENV:'test',
  KH_HOME:home,KH_TEXT_LIVE:live?'1':'0',KHUNG_HINH_NO_BROWSER:'1',DATABASE_DRIVER:'sqlite',
  DATABASE_URL:'',STORAGE_PROVIDER:'local',MEDIA_WORKERS_ENABLED:'1',KH_AI_MODE:'cloud'
 },stdio:['ignore','pipe','pipe']})
 const info={child,home,log:'',exit:once(child,'close')}
 for(const stream of [child.stdout,child.stderr]){
  stream.setEncoding('utf8')
  stream.on('data',chunk=>info.log+=chunk)
 }
 children.push(info)
 return info
}
async function wait(info,pattern){
 for(let i=0;i<200;i++){
  if(pattern.test(info.log))return
  if(info.child.exitCode!==null)break
  await delay(50)
 }
 assert.fail('Missing '+pattern+' in '+info.log)
}
async function exited(info,code){
 await wait(info,/./)
 for(let i=0;i<100&&info.child.exitCode===null;i++)await delay(50)
 assert.equal(info.child.exitCode,code,info.log)
 await info.exit
}
const health=async()=>await (await fetch(origin+'/health',{headers:{connection:'close'}})).json()
try{
 const foreign=launch('foreign',true)
 await exited(foreign,1)
 assert.match(foreign.log,/Cổng .*đang bận/)
 assert(!existsSync(foreign.home))
 await new Promise(resolve=>busy.close(resolve))
 const first=launch('real',false)
 await wait(first,/Ctrl\+C de dung/)
 assert.equal((await health()).liveText,'disabled')
 const second=launch('skipped',false)
 await exited(second,0)
 assert.match(second.log,/đã chạy đúng chế độ/)
 assert(!existsSync(second.home))
 const change=launch('real',true)
 await wait(change,/cửa sổ Khung Hình CŨ/)
 assert.equal((await health()).liveText,'disabled')
 first.child.kill('SIGINT')
 await first.exit
 await wait(change,/Ctrl\+C de dung/)
 assert.equal((await health()).liveText,'manual')
 const reuse=launch('skipped',true)
 await exited(reuse,0)
 assert(!existsSync(reuse.home))
 change.child.kill('SIGINT')
 await change.exit
 const data=join(root,'future','data')
 mkdirSync(data,{recursive:true})
 const db=new DatabaseSync(join(data,'khung.sqlite'))
 db.exec('PRAGMA user_version=9999')
 db.close()
 const future=launch('future',false)
 await exited(future,1)
 assert.match(future.log,/Cần ứng dụng mới hơn/)
 console.log('PASS Foreign service, offline reuse, wait for mode switch, manual reuse and incompatible SQLite')
}finally{
 if(busy.listening)busy.close()
 for(const info of children){
  if(info.child.exitCode===null&&!info.child.signalCode)info.child.kill()
  await info.exit
 }
 rmSync(root,{recursive:true,force:true})
}
