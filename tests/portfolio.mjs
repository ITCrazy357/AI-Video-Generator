import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'

const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(resolve=>probe.close(resolve))
const url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],env:{
 ...process.env,APP_MODE:'portfolio',NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,
 DATABASE_URL:'',DATABASE_DRIVER:'none',STORAGE_PROVIDER:'public',KH_TEXT_LIVE:'0',MEDIA_WORKERS_ENABLED:'0',KH_PORTFOLIO_MAX_GUESTS:'3'
}})
let browser
const get=(path,cookie)=>fetch(url+path,{headers:cookie?{Cookie:cookie}:{}})
async function post(path,cookie,data={},status=200,headers={}){
 const res=await fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:url,...(cookie?{Cookie:cookie}:{}),...headers},body:JSON.stringify(data)})
 const reply=await res.json()
 assert.equal(res.status,status,JSON.stringify(reply))
 return reply
}

try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Portfolio startup failed')})])
 assert.equal((await (await get('/ready')).json()).appMode,'portfolio')
 assert.equal((await get('/backend/config.mjs')).status,404)
 assert.equal((await get('/data/khung.sqlite')).status,404)
 await post('/list',null,{},401)
 const [a,b]=await Promise.all([get('/'),get('/')])
 const html=await a.text()
 assert.equal(a.status,200,html.slice(0,400))
 assert.equal(b.status,200)
 assert(html.includes('Xưởng biên kịch'))
 const cookie=a.headers.get('set-cookie').split(';')[0],other=b.headers.get('set-cookie').split(';')[0]
 assert.notEqual(cookie,other)
 assert.match(a.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
 const access=await post('/access',cookie,{op:'list'})
 assert.equal(access.portfolio,true)
 assert.equal(access.enabled,false)
 assert.equal((await (await get('/health',cookie)).json()).liveText,'disabled')
 const {id}=await post('/sample',cookie,{index:0})
 const first=await post('/get',cookie,{id})
 assert(first.title.includes('Chuyến tàu cuối'))
 assert.deepEqual(await post('/list',other),[])
 await post('/get',other,{id},404)
 await post('/database-backup',cookie,{},404)
 await post('/migrate',cookie,{},404)
 await post('/access',cookie,{op:'save',group:'text',mode:'cloud'},403)
 await post('/access',cookie,{op:'check',group:'text',capability:'ideas'},403,{'X-Key':'synthetic'})
 await post('/list',cookie,{},403,{Origin:'https://other.invalid'})
 await post('/studio',cookie,{id,op:'connect'},403)
 const saved=await post('/studio',cookie,{id,op:'get'})
 const permission=await post('/access',cookie,{op:'check',group:'text',capability:'ideas'})
 assert.equal(permission.state,'MOCK')
 const ideas=await post('/studio',cookie,{id,rev:saved.rev,op:'generate',step:'ideas',count:3,operation:crypto.randomUUID(),token:crypto.randomUUID(),
  expectedProvider:permission.provider,expectedModel:permission.model})
 assert.equal(ideas.studio.ideas.length,3)
 const upload=await fetch(url+'/production-upload/'+id,{method:'POST',
  headers:{Cookie:cookie,Origin:url,'Content-Type':'application/octet-stream','X-File-Name':'sample.mp4'},body:fs.readFileSync('demo/1.mp4')})
 const clip=await upload.json()
 assert.equal(upload.status,200,JSON.stringify(clip))
 assert.equal(clip.meta.seconds,4)
 const clipUrl='/storage/'+id+'/production/imports/'+clip.id+'.mp4'
 const allowed=await fetch(url+clipUrl,{headers:{Cookie:cookie,Range:'bytes=0-31'}})
 assert.equal(allowed.status,206)
 assert.equal((await allowed.arrayBuffer()).byteLength,32)
 assert.equal((await get(clipUrl,other)).status,404)
 console.log('PASS Local routes, separate workspaces, no provider credentials, Mock idea generation, FFmpeg import and private Media Range')

 if(process.env.PW){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
  await page.goto(url)
  await page.getByText('PORTFOLIO',{exact:true}).waitFor()
  await page.waitForFunction(()=>document.querySelector('#projects option'))
  await page.getByRole('button',{name:/Xưởng biên kịch/}).click()
  await page.getByRole('button',{name:'Ý tưởng',exact:true}).click()
  await page.getByRole('button',{name:'Tạo ý tưởng',exact:true}).click()
  await page.getByRole('heading',{name:/Một chi tiết bị bỏ quên/}).first().waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS Chrome reused Local pages and generated ideas in Xưởng biên kịch')
 }
 assert.equal((await get('/')).status,process.env.PW?503:200)
}finally{
 await browser?.close()
 if(server.exitCode===null){
  const exit=once(server,'exit')
  server.kill()
  await exit
 }
}
