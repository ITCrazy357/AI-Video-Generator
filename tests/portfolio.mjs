import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {setTimeout as delay} from 'node:timers/promises'
import {scene} from '../shared/story.mjs'
import {apiKeyRequired,groups} from '../shared/ai-contract.mjs'

const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(resolve=>probe.close(resolve))
const url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],env:{
 ...process.env,KH_PORTFOLIO_OPENAI_KEY:'',KH_PORTFOLIO_DATABASE_URL:'',APP_MODE:'portfolio',NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),PUBLIC_ORIGIN:url,
 DATABASE_URL:'',DATABASE_DRIVER:'none',STORAGE_PROVIDER:'public',KH_TEXT_LIVE:'0',MEDIA_WORKERS_ENABLED:'0',KH_PORTFOLIO_MAX_GUESTS:'3'
}})
let browser
const get=(path,cookie)=>fetch(url+path,{headers:cookie?{Cookie:cookie}:{}})
const demo='/demo-workspace'
const open=(path='/portfolio/session',origin=url,cookie)=>fetch(url+path,{method:'POST',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{})},redirect:'manual'})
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
 for(let i=0;i<5;i++){
  const landing=await get('/')
  assert.equal(landing.status,200)
  assert.equal(landing.headers.get('set-cookie'),null)
  assert.match(await landing.text(),/pipeline\/workspace.js/)
 }
 assert.equal(await (await get('/portfolio')).text(),fs.readFileSync('frontend/local/pipeline/workspace.html','utf8'))
 assert.match(await (await get('/showcase')).text(),/Mở xưởng chỉnh sửa/)
 assert.equal((await (await get('/health')).json()).needsSession,true)
 assert.equal((await get('/frontend/local/pipeline/connections.js')).status,401)
 assert.equal((await get('/frontend/local/pipeline/workspace.js')).status,200)
 assert.equal((await open('/portfolio/session','https://other.invalid')).status,403)
 const [a,b]=await Promise.all([open(),open(demo+'/session')])
 assert.equal(a.status,303)
 assert.equal(b.status,303)
 assert.equal(a.headers.get('location'),'/')
 assert.equal(b.headers.get('location'),demo+'/')
 const cookie=a.headers.get('set-cookie').split(';')[0],other=b.headers.get('set-cookie').split(';')[0]
 assert.notEqual(cookie,other)
 assert.match(a.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
 assert.match(b.headers.get('set-cookie'),/Path=\/demo-workspace\/; HttpOnly; SameSite=Strict/)
 assert.match(await (await get('/',cookie)).text(),/pipeline\/workspace.js/)
 const initial=await post('/pipeline',cookie,{op:'story',action:'projects'})
 assert.equal(initial.length,6)
 const example=await post('/pipeline',cookie,{op:'story',action:'open',id:'starter-cover'})
 assert.equal(example.title,'Tu tiên')
 assert.equal(example.story.step,3)
 assert(example.story.approved&&example.story.scenes[0].accepted)
 const samplePath=example.sources.find(s=>s.id===example.story.scenes[0].image).path
 assert.deepEqual(Buffer.from(await (await get('/'+samplePath,cookie)).arrayBuffer()),fs.readFileSync('frontend/demo/media/tu-tien.r1.png'))
 assert.equal((await get(demo+'/'+samplePath,other)).status,404)
 const blank=await post('/pipeline',cookie,{op:'story',action:'open',id:'starter-1'})
 assert.equal(blank.story.step,1)
 assert.equal(blank.title,'Video mới')
 assert.notEqual(blank.id,example.id)
 const access=await post('/access',cookie,{op:'list'})
 assert.equal(access.portfolio,true)
 assert.equal(access.portfolioMode,'official')
 assert.equal(access.enabled,false)
 assert.match(access.notice,/chưa nhận khóa OpenAI/)
 assert.equal((await (await get('/health')).json()).trialStatus,'NOT_CONFIGURED')
 assert.equal((await (await get('/health',cookie)).json()).liveText,'disabled')
 assert.equal((await (await get(demo+'/health',other)).json()).portfolioMode,'demo')
 const demoAI=demo+'/ai-settings'
 const demoCatalog=await post(demoAI,other,{op:'catalog'})
 assert(demoCatalog.models.length&&demoCatalog.models.every(model=>model.mode==='MOCK'))
 const officialCatalog=await post('/ai-settings',cookie,{op:'catalog'})
 assert.equal(officialCatalog.portfolioMode,'official')
 assert(officialCatalog.providers.every(provider=>provider.connection!=='READY'))
 const ideaModel=demoCatalog.models.find(model=>model.category==='text')
 const scope={op:'save-routing',scope:'APP',task:'idea',revision:0}
 await post('/ai-settings',cookie,{...scope,model:ideaModel.id},403)
 assert.equal((await post(demoAI,other,{...scope,model:ideaModel.id}))[0].model,ideaModel.id)
 assert.deepEqual(await post('/ai-settings',cookie,{op:'routing'}),[])
 await post(demoAI,cookie,{op:'routing'},401)
 await post(demoAI,other,{op:'catalog'},403,{'X-Key':'fixture-header-value'})
 for(const op of ['budgets','history','errors','unresolved','review-missing']){
  await post(demoAI,other,{op},403)
  await post('/ai-settings',cookie,{op},403)
 }
 const sampleEstimate=await post(demoAI,other,{op:'estimate',input:{seconds:12,simulate:false}})
 assert.equal(sampleEstimate.basis,'MOCK_FIXTURE')
 assert.equal((await get(demo+'/demo/1.mp4',cookie)).status,401)
 assert.equal((await get('/demo/1.mp4',cookie)).status,404)
 await post('/sample',cookie,{index:0},404)
 const {id:officialId}=await post('/create',cookie,{doc:{title:'Kịch bản mới',ratio:'16:9',count:3,secs:4,audio:false,shots:[]}})
 const {id}=await post(demo+'/sample',other,{index:0})
 for(const [prefix,session,project] of [['',cookie,officialId],[demo,other,id]]){
  assert.equal((await post(prefix+'/timeline',session,{id:project,op:'list'})).advancedExport,false)
  await post(prefix+'/timeline',session,{id:project,op:'render',output:{size:'2160'}},403)
 }
 const first=await post(demo+'/get',other,{id})
 assert(first.title.includes('Chuyến tàu cuối'))
 await post('/get',cookie,{id},404)
 await post(demo+'/get',cookie+'; '+other,{id:officialId},404)
 await post('/database-backup',cookie,{},404)
 await post('/migrate',cookie,{},404)
 await post('/access',cookie,{op:'save',group:'text',mode:'cloud'},403)
 await post('/access',cookie,{op:'check',group:'text',capability:'ideas'},403,{'X-Key':'synthetic'})
 await post('/list',cookie,{},403,{Origin:'https://other.invalid'})
 await post('/studio',cookie,{id,op:'connect'},403)
 for(const [group,[,,capabilities]] of Object.entries(groups))for(const capability of capabilities){
  const blocked=await post('/access',cookie,{op:'check',group,capability})
  assert.equal(blocked.state,'MISSING_API_KEY')
  assert.equal(blocked.allowed,false)
  if((group==='text'&&capability==='screenplay')||(group==='image'&&capability==='textToImage')){
   assert.equal(blocked.hosted,true)
   assert.match(blocked.message,/tạm ngưng/)
  }
  else assert.equal(blocked.message,apiKeyRequired)
 }
 const saved=await post('/studio',cookie,{id:officialId,op:'get'})
 const denied=await post('/studio',cookie,{id:officialId,op:'generate',rev:saved.rev,step:'ideas',count:3,operation:crypto.randomUUID(),token:crypto.randomUUID(),expectedProvider:'mock',expectedModel:'fixture-v1'},403)
 assert.equal(denied.error,apiKeyRequired)
 assert.equal((await post('/audio',cookie,{id:officialId,op:'cloud',operation:'tts'},403)).error,apiKeyRequired)
 assert.equal((await post('/audio',cookie,{id:officialId,op:'voice',mode:'mock'},403)).error,apiKeyRequired)
 assert.equal((await post('/quality',cookie,{id:officialId,op:'vision',mode:'mock'},403)).error,apiKeyRequired)
 const draft=await post('/studio',cookie,{id:officialId,rev:saved.rev,op:'manual'})
 assert.equal(draft.studio.status,'DRAFT')
 assert.equal(draft.studio.ideas.length,0)
 assert.equal(draft.usage.length,0)
 assert.equal(draft.studio.script.scenes[0].action,'')
 await post('/studio',cookie,{id:officialId,rev:draft.rev,op:'manual'},409)
 const demoStudio=await post(demo+'/studio',other,{id,op:'get'})
 const permission=await post(demo+'/access',other,{op:'check',group:'text',capability:'ideas'})
 assert.equal(permission.state,'MOCK')
 const ideas=await post(demo+'/studio',other,{id,rev:demoStudio.rev,op:'generate',step:'ideas',count:3,operation:crypto.randomUUID(),token:crypto.randomUUID(),
  expectedProvider:permission.provider,expectedModel:permission.model})
 assert.equal(ideas.studio.ideas.length,3)
 const upload=await fetch(url+'/production-upload/'+officialId,{method:'POST',
  headers:{Cookie:cookie,Origin:url,'Content-Type':'application/octet-stream','X-File-Name':'sample.mp4'},body:fs.readFileSync('demo/1.mp4')})
 const clip=await upload.json()
 assert.equal(upload.status,200,JSON.stringify(clip))
 assert.equal(clip.meta.seconds,4)
 const clipUrl='/storage/'+officialId+'/production/imports/'+clip.id+'.mp4'
 const allowed=await fetch(url+clipUrl,{headers:{Cookie:cookie,Range:'bytes=0-31'}})
 assert.equal(allowed.status,206)
 assert.equal((await allowed.arrayBuffer()).byteLength,32)
 assert.equal((await get(clipUrl,other)).status,401)
 assert.equal((await get(demo+clipUrl,cookie+'; '+other)).status,404)
 console.log('PASS official AI permissions, manual drafts, Demo mock ideas, FFmpeg import, byte ranges and mode isolation')

 const story=(action,extra={},status=200)=>post('/pipeline',cookie,{op:'story',action,id:officialId,...extra},status)
 const opened=await story('open')
 const d={...opened.story,duration:4,scenes:[scene('Một buổi sáng')],approved:true,silent:true}
 const save={title:opened.title,rev:opened.rev,story:d}
 await story('save',{...save,story:{...d,duration:61}},400)
 await story('quote',{kind:'kling'},403)
 await story('quote',{kind:'veo'},403)
 await story('poll',{kind:'poll'},403)
 await story('quote',{kind:'text'},403)
 await story('quote',{kind:'imageAI'},403)
 await post(demo+'/pipeline',other,{op:'story',action:'projects'},403)
 d.scenes[0].shots[0].video=clip.id
 d.scenes[0].shots[0].approved=true
 const savedStory=await story('save',save)
 const cap=await story('capcut',{rev:savedStory.rev})
 assert.equal((await get('/'+cap.files[0],cookie)).status,200)
 await story('render',{rev:savedStory.rev})
 let mp4
 for(let i=0;i<360;i++){
  mp4=(await story('status')).result
  assert(!mp4.error,JSON.stringify(mp4))
  if(mp4.file)break
  await delay(300)
 }
 assert(mp4.file,JSON.stringify(mp4))
 assert.equal((await get('/'+mp4.file,cookie)).status,200)
 assert.equal((await get(demo+'/'+mp4.file,other)).status,404)
 console.log('PASS official story import, CapCut, verified MP4, isolation and guest limits')

 const brief={general:{title:'Pipeline Portfolio',topic:'Dòng sông',duration:12},audio:{voiceMode:'none'},
  output:{height:144},limits:{timeoutSeconds:900,allowDraft:true}}
 const pipeline={op:'create',mode:'FULL_AUTO',provider:'mock',brief}
 await post('/pipeline',cookie,{op:'list'},404)
 await post(demo+'/pipeline',other,{...pipeline,provider:'cloud',token:crypto.randomUUID()},403)
 await post(demo+'/pipeline',other,{...pipeline,token:crypto.randomUUID(),brief:{...brief,general:{...brief.general,duration:31}}},403)
 const run=await post(demo+'/pipeline',other,{...pipeline,token:crypto.randomUUID()})
 await post(demo+'/pipeline',other,{op:'get',run:run.id},200)
 await post(demo+'/pipeline',cookie,{op:'get',run:run.id},401)
 await post(demo+'/pipeline',other,{op:'start',run:run.id,revision:1})
 let workflow
 for(let i=0;i<320;i++){
  workflow=await post(demo+'/pipeline',other,{op:'get',run:run.id})
  if(workflow.run.state!=='RUNNING')break
  await delay(300)
 }
 assert.equal(workflow.run.state,'COMPLETED',JSON.stringify(workflow.stages.filter(x=>x.doc.message).map(x=>[x.stage,x.state,x.doc.message])))
 const artifact=workflow.stages.find(x=>x.stage==='FINAL_VERIFICATION').doc.output
 assert.equal(artifact.frames,288)
 assert.equal((await get(demo+'/'+artifact.file,other)).status,200)
 assert.equal((await get('/'+artifact.file,cookie)).status,404)
 assert.match(await (await get('/preview')).text(),/Tiến độ sản xuất · Mô phỏng/)
 console.log('PASS Portfolio pipeline Mock, 288 frames, mode and session isolation, duration cap and lightweight progress')

 if(process.env.PW){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  const context=await browser.newContext({viewport:{width:1280,height:900}})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await context.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
  await page.goto(url+'/portfolio')
  await page.getByRole('heading',{name:'Dự án gần đây'}).waitFor()
  assert.equal(page.url(),url+'/')
  assert.equal((await context.cookies()).length,0)
  assert.equal(await page.locator('nav a').count(),3)
  assert.equal(await page.getByText('Mở xưởng chỉnh sửa').count(),0)
  await page.locator('.cover img').first().evaluate(img=>img.decode())
  assert.deepEqual(await page.locator('article h3').allTextContents(),['Tu tiên',...Array(5).fill('Video mới')])
  for(const width of [1876,390]){
   await page.setViewportSize({width,height:900})
   assert.equal(await page.locator('.grid').evaluate(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length),width===390?1:3)
   if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/portfolio-projects-'+width+'.png'})
  }
  await page.setViewportSize({width:1280,height:900})
  const [opening,stream]=await Promise.all([
   page.waitForResponse(res=>res.url()===url+'/portfolio/session'),
   page.waitForResponse(res=>res.url().startsWith(url+'/production-events/')),
   page.getByRole('link',{name:'Tiếp tục'}).first().click()
  ])
  assert.equal(opening.status(),200)
  assert.equal(stream.status(),200)
  assert.equal(stream.url(),url+'/production-events/'+new URL(page.url()).searchParams.get('id'))
  await page.locator('[data-do=still]').waitFor()
  assert.equal(await page.locator('[data-key=title]').inputValue(),'Tu tiên')
  assert(!page.url().includes(example.id))
  await page.locator('nav').getByText('Dự án').click()
  await page.locator('.cover img').first().evaluate(img=>img.decode())
  assert.equal(await page.locator('article').count(),6)
  await page.locator('nav').getByText('Cài đặt').click()
  await page.getByText('OpenAI đang tạm ngưng.',{exact:true}).waitFor()
  assert.deepEqual(await page.locator('.writing h2').allTextContents(),['OpenAI','Kling AI','Giới hạn chi phí'])
  await page.locator('[data-do=refresh]').click()
  await page.locator('#message.error').filter({hasText:'Máy chủ chưa nhận khóa OpenAI'}).waitFor()
  assert.equal(await page.locator('input[type=password]').count(),0)
  if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/portfolio-settings.png'})
  await page.locator('nav').getByText('Dự án').click()
  await page.locator('.title a.main').click()
  await page.locator('[data-key=source]').fill('Lời kể đầu tiên')
  await page.locator('[data-do=text]').click()
  await page.locator('#aiNotice').getByText(/OpenAI đang tạm ngưng/).first().waitFor()
  await page.locator('#aiNotice').getByRole('button',{name:'Đóng'}).click()
  await page.locator('[data-do=split]').click()
  await page.locator('[data-do=approve]').click()
  await page.locator('[data-do=skip]').click()
  await page.locator('[data-file=video]').waitFor({state:'attached'})
  assert.equal(await page.locator('[data-do=kling],[data-do=remaining]').count(),0)
  assert(await page.getByRole('button',{name:'Dự toán Kling'}).isDisabled())
  if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/portfolio-clip.png'})
  // A guest can change only their own projects. Returning from trash preserves the revision and source.
  const browserId=new URL(page.url()).searchParams.get('id')
  await page.locator('nav').getByText('Dự án').click()
  const target=page.locator('article[data-id="'+browserId+'"]')
  await target.waitFor()
  await page.setViewportSize({width:390,height:844})
  if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/project-delete.png'})
  page.once('dialog',d=>d.dismiss())
  await target.getByRole('button',{name:'Xóa',exact:true}).click()
  assert(await target.isVisible())
  page.once('dialog',d=>d.accept())
  await target.getByRole('button',{name:'Xóa',exact:true}).click()
  await target.waitFor({state:'detached'})
  await page.reload()
  await page.getByRole('link',{name:'Thùng rác'}).click()
  await target.getByRole('button',{name:'Khôi phục'}).waitFor()
  if(process.env.KH_PHASE133_EVIDENCE)await page.screenshot({path:process.env.KH_PHASE133_EVIDENCE+'/project-trash.png'})
  await target.getByRole('button',{name:'Khôi phục'}).click()
  await page.getByText('Thùng rác trống').waitFor()
  await page.getByRole('link',{name:'Về dự án'}).click()
  await target.getByRole('link',{name:'Tiếp tục'}).click()
  await page.locator('[data-file=video]').waitFor({state:'attached'})
  assert.equal(new URL(page.url()).searchParams.get('id'),browserId)
  await page.setViewportSize({width:1280,height:900})
  console.log('PASS guest cancel, trash, reload, restore and reopen same project')
  await context.addCookies([{name:'khPortfolioDemo',value:other.split('=')[1],domain:'127.0.0.1',path:demo+'/',httpOnly:true,sameSite:'Strict'}])
  const demoPage=await context.newPage()
  demoPage.on('pageerror',error=>errors.push(error.message))
  await demoPage.goto(url+'/showcase')
  await demoPage.getByRole('button',{name:'Mở bản Demo'}).click()
  await demoPage.locator('.kh-mode').filter({hasText:/^Demo · Mock$/}).waitFor()
  await demoPage.getByRole('button',{name:/Gợi ý 3 ý tưởng/}).click()
  await demoPage.waitForURL('**/demo-workspace/studio.html*')
  // The API fixture above already added ideas with the same title. Wait for this click's response.
  const generated=demoPage.waitForResponse(r=>r.url()===url+demo+'/studio'&&
   r.request().method()==='POST'&&r.request().postDataJSON()?.op==='generate')
  await demoPage.getByRole('button',{name:'Tạo ý tưởng',exact:true}).click()
  assert.equal((await generated).status(),200)
  await demoPage.getByRole('heading',{name:/Một chi tiết bị bỏ quên/}).first().waitFor()
  const requests=[]
  demoPage.on('request',r=>{
   if(r.method()==='POST'&&r.postData()?.match(/"op":"(?:generate|save|approve|create|render)"/))requests.push(r.url())
  })
  const tour=demoPage.locator('.demo-tour')
  await demoPage.getByRole('button',{name:'Hướng dẫn tạo video',exact:true}).click()
  for(const [i,title] of ['Nhập chủ đề và thể loại','Chọn ý tưởng','Viết và duyệt kịch bản','Chuẩn bị nhân vật và bối cảnh',
   'Chia cảnh thành cú máy','Chuẩn bị clip cho từng shot','Kiểm tra clip trước khi dựng','Dựng Timeline, âm thanh và phụ đề','Xuất video'].entries()){
   await tour.getByRole('heading',{name:title,exact:true}).waitFor()
   await tour.locator('.demo-tour-ring').waitFor({state:'visible'})
   assert.equal(await tour.locator('.demo-tour-count').textContent(),`Bước ${i+1} / 9`)
   if(i===1){
    await tour.getByRole('button',{name:'Quay lại'}).click()
    await tour.getByRole('heading',{name:'Nhập chủ đề và thể loại'}).waitFor()
    await tour.getByRole('button',{name:'Tiếp theo'}).click()
    await tour.getByRole('heading',{name:title,exact:true}).waitFor()
   }
   await tour.getByRole('button',{name:i===8?'Hoàn tất':'Tiếp theo'}).click()
  }
  await tour.waitFor({state:'hidden'})
  assert.deepEqual(requests,[])
  await page.reload()
  await page.locator('[data-file=video]').waitFor({state:'attached'})
  assert.deepEqual(errors,[])
  console.log('PASS same Chrome context can use independent Official and Demo tabs with the same Local interface')
 }else assert.equal((await open()).status,303)
 assert.match(await (await get('/')).text(),/pipeline\/workspace.js/)
 const waiting=await get('/showcase')
 assert.equal(waiting.status,200)
 assert.equal(waiting.headers.get('set-cookie'),null)
 const lobby=await waiting.text()
 assert.match(lobby,/Các phiên chỉnh sửa đang bận/)
 assert.equal(lobby.match(/<button[^>]*>Mở bản Demo<\/button>/g)?.length,1)
 assert.doesNotMatch(lobby,/href="\/preview"/)
 const full=await open()
 assert.equal(full.status,503)
 assert.match(full.headers.get('content-type'),/^text\/html/)
 assert.match(await full.text(),/Mở bản Demo/)
 const fallback=await open(demo+'/session')
 assert.equal(fallback.status,303)
 assert.equal(fallback.headers.get('location'),'/preview')
 assert.equal(fallback.headers.get('set-cookie'),null)
 const reopening=await open(demo+'/session',url,other)
 assert.equal(reopening.status,303)
 assert.equal(reopening.headers.get('location'),demo+'/')
 const preview=await get('/preview')
 assert.equal(preview.status,200)
 assert.equal(preview.headers.get('set-cookie'),null)
 assert.match(await preview.text(),/DEMO MODE/)
 const previewIdeas=await post('/demo/mock',null,{step:'ideas',title:'Bản nháp thử',idea:'Ngọn đèn',genre:'Tự do'})
 assert.equal(previewIdeas.result.ideas.length,3)
 assert.equal((await get('/',cookie)).status,200)
 assert.equal((await get(demo+clipUrl,other)).status,404)
 if(browser){
  const visitor=await browser.newPage({viewport:{width:390,height:720},isMobile:true,hasTouch:true})
  await visitor.goto(url+'/pipeline.html')
  await visitor.getByRole('heading',{name:'Các phiên chỉnh sửa đang bận'}).waitFor()
  await visitor.getByRole('link',{name:'Mở bản Demo'}).click()
  assert.equal(await visitor.getByRole('button',{name:'Mở bản Demo',exact:true}).count(),1)
  await visitor.getByRole('button',{name:'Mở bản Demo',exact:true}).click()
  await visitor.waitForURL('**/preview')
  await visitor.getByText('DEMO MODE',{exact:true}).waitFor()
  const trigger=visitor.getByRole('button',{name:'Hướng dẫn tạo video',exact:true})
  const tour=visitor.locator('.demo-tour')
  const storage=await visitor.evaluate(()=>localStorage.getItem('khung-hinh-demo-v1'))
  await trigger.click()
  for(let step=1;step<=9;step++){
   await tour.getByText(`Bước ${step} / 9`,{exact:true}).waitFor()
   await tour.locator('.demo-tour-ring').waitFor({state:'visible'})
   const card=await tour.locator('.demo-tour-card').boundingBox()
   assert(card.x>=0&&card.y>=0&&card.x+card.width<=390&&card.y+card.height<=720,JSON.stringify({step,card}))
   await tour.getByRole('button',{name:step===9?'Hoàn tất':'Tiếp theo'}).click()
  }
  await tour.waitFor({state:'hidden'})
  assert.equal(await visitor.evaluate(()=>localStorage.getItem('khung-hinh-demo-v1')),storage)
  await trigger.focus()
  await visitor.keyboard.press('Enter')
  await tour.getByRole('heading',{name:'Đặt tên và chọn thể loại'}).waitFor()
  await visitor.keyboard.press('Escape')
  await tour.waitFor({state:'hidden'})
  await visitor.waitForFunction(()=>document.activeElement===document.querySelector('#demoGuide'))
  await visitor.locator('#samplesList').getByRole('button',{name:'Mở bản mẫu'}).first().click()
  await visitor.getByLabel('Ý tưởng video').fill('Nội dung đang nhập, chưa lưu')
  await trigger.click()
  await tour.getByRole('button',{name:'Tiếp theo'}).click()
  await tour.getByRole('button',{name:'Đóng'}).click()
  await tour.waitFor({state:'hidden'})
  // close() hides the dialog before its close event restores the form.
  await visitor.waitForFunction(()=>document.querySelector('[aria-label="Ý tưởng video"]')?.value==='Nội dung đang nhập, chưa lưu')
  assert.equal(await visitor.getByLabel('Ý tưởng video').inputValue(),'Nội dung đang nhập, chưa lưu')
  console.log('PASS spotlight tours across full Demo pages and lightweight Demo mobile, including keyboard and unchanged drafts')
 }
 console.log('PASS full guest capacity still serves the landing page and lightweight Demo; existing workspaces remain isolated')
}finally{
 await browser?.close()
 if(server.exitCode===null){
  const exit=once(server,'exit')
  server.kill()
  await exit
 }
}
