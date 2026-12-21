import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {cpSync,existsSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {basename,join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {mediaTools} from '../backend/media-tools.mjs'

async function checkLauncher(){
 // The preloaded module runs before app.mjs. Wait for the server to own SIGINT.
 for(let n=0;n<120&&!process.listenerCount('SIGINT');n++)await delay(100)
 assert(process.listenerCount('SIGINT'))
 const get=path=>fetch(process.env.PUBLIC_ORIGIN+path,{headers:{connection:'close'},signal:AbortSignal.timeout(5000)})
 try{
  const health=await (await get('/health')).json()
  assert.equal(health.appMode,'local')
  assert.equal(health.schema,10)
  assert.equal(health.workspaceVersion,'14.0.0-local')
  assert.equal(health.localControl,true)
  assert.equal(health.liveText,'disabled')
  assert(health.hasFF&&!health.imageEnabled&&!health.videoAIEnabled)
  assert((await get('/ready')).ok)
  for(const page of ['/','/api-settings.html','/studio.html']){
   assert.match(await (await get(page)).text(),/pipeline\/workspace\.js/)
  }
  for(const file of ['/tools/ffmpeg.exe','/frontend/local/settings/text-test.js','/frontend/local/settings/text-results.js']){
   assert(!(await get(file)).ok)
  }
  console.log('PASS Windows CMD loopback, ready, workspace, Live disabled')
 }finally{process.emit('SIGINT')}
}
async function smoke(dir){
 const names={ffmpeg:'ffmpeg',ffprobe:'ffprobe'}
 assert.deepEqual(mediaTools({},dir,'win32'),names)
 const fake=join(dir,'test tools')
 mkdirSync(fake)
 for(const name of Object.keys(names))writeFileSync(join(fake,name+'.exe'),'')
 assert.deepEqual(mediaTools({},fake,'win32'),{ffmpeg:join(fake,'ffmpeg.exe'),ffprobe:join(fake,'ffprobe.exe')})
 for(const name of Object.keys(names))writeFileSync(join(dir,name+'.exe'),'')
 assert.deepEqual(mediaTools({},fake,'win32'),{ffmpeg:join(fake,'ffmpeg.exe'),ffprobe:join(fake,'ffprobe.exe')})
 assert.deepEqual(mediaTools({},join(dir,'absent'),'win32'),{ffmpeg:join(dir,'ffmpeg.exe'),ffprobe:join(dir,'ffprobe.exe')})
 assert.deepEqual(mediaTools({},fake,'linux'),names)
 assert.deepEqual(mediaTools({FFMPEG_PATH:'A',FFPROBE_PATH:'B',KH_FFPROBE:'C'},fake,'win32'),{ffmpeg:'A',ffprobe:'B'})
 assert.equal(mediaTools({KH_FFPROBE:'legacy'},fake,'win32').ffprobe,'legacy')
 for(const [name,exe] of Object.entries(mediaTools())){
  const version=execFileSync(exe,['-version'],{encoding:'utf8',windowsHide:true})
  assert(version.startsWith(name+' version'))
  console.log(version.split('\n')[0])
 }
 if(process.platform!=='win32')return
 // The launcher sets development mode. Run a clean copy so it cannot load the user's .env.
 for(const file of ['Mo-ung-dung.cmd','app.mjs','backend','frontend','shared','prompts','demo','tools/ffmpeg.exe','tools/ffprobe.exe']){
  if(existsSync(file))cpSync(file,join(dir,file),{recursive:true,filter:src=>!basename(src).startsWith('.')})
 }
 const listener=createServer().listen(0,'127.0.0.1')
 await once(listener,'listening')
 const port=listener.address().port
 await new Promise(resolve=>listener.close(resolve))
 const out=execFileSync('cmd.exe',['/d','/c','Mo-ung-dung.cmd'],{
  cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:30000,
  env:{...process.env,NODE_OPTIONS:'--import='+import.meta.url,KH_CMD_PROBE:'1',
   KH_HOME:join(dir,'home'),PORT:String(port),PUBLIC_ORIGIN:'http://127.0.0.1:'+port,KHUNG_HINH_NO_BROWSER:'1',
   DATABASE_DRIVER:'sqlite',DATABASE_URL:'',DATABASE_AUTO_MIGRATE:'1',STORAGE_PROVIDER:'local',KH_AI_MODE:'cloud'}
 })
 assert.match(out,/PASS Windows CMD/)
 console.log(out.trim())
}
if(process.env.KH_CMD_PROBE==='1'){
 if(process.argv.includes('--local-launcher'))setImmediate(checkLauncher)
}else{
 const dir=mkdtempSync(join(tmpdir(),'Khung Hình thử 14 - '))
 try{await smoke(dir)}finally{rmSync(dir,{recursive:true,force:true})}
}
