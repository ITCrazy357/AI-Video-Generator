import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {api,home,url,stop,boot} from './harness.mjs'
import {sample,makeBoard,create,complete,state,args,production,upload} from './phase06-fixtures.mjs'
import {clips,evaluate} from './quality-dataset.mjs'
import {setTimeout as delay} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'

const qc=(id,op,b={},status=200)=>api('quality',{id,op,...b},status)
const folder='examples/phase07'
fs.mkdirSync(folder,{recursive:true})
let count=0,browser
const pass=x=>console.log(++count,'PASS',x)
const start=(id,input)=>qc(id,'enqueue',{token:crypto.randomUUID(),...input})
async function wait(id,run,done=x=>x.done,timeout=22000){
 const until=Date.now()+timeout
 while(Date.now()<until){
  const s=await qc(id,'state',{run})
  if(done(s))return s
  await delay(125)
 }
 throw Error('Timeout '+JSON.stringify(await qc(id,'state',{run})).slice(0,1200))
}
async function result(id,input){
 const run=await start(id,input),state=await wait(id,run.id)
 assert.equal(state.items[0].state,'COMPLETED',state.items[0].error)
 return qc(id,'detail',{item:state.items[0].id})
}
try{
 const a=await sample()
 const files=['Rough-Cut-12s.mp4','Rough-Cut-5m.mp4']
 for(const [i,file] of files.entries()){
  const imported=await upload(a.id,'examples/phase06/'+file,file)
  const duration=i?300:12,frames=duration*24
  const v=await result(a.id,{scope:'import',importId:imported.id,expected:{fps:24,frames,seconds:duration},settings:{mode:i?'Deep':'Standard'}})
  assert.equal(v.report.meta.frames,frames)
  assert.equal(v.report.meta.seconds,duration)
  assert(v.report.meta.sha&&['ffmpeg','ffprobe+ffmpeg'].includes(v.report.meta.method))
  assert(v.report.metrics.sampled>=frames/(i?1:4))
  assert.equal(v.metrics.groups.prompt.value,null)
  pass((i?'B':'A')+' • '+duration+' s, '+frames+' decoded frames, '+v.report.metrics.sampled+' analyzed, '+v.report.meta.method)
 }
 const data=clips(folder+'/dataset'),d=await sample(3),results={}
 for(const label of data){
  const name=label.file,file=folder+'/dataset/'+name
  const safe=label.case===25?folder+'/dataset/01.mp4':file
  const imp=await upload(d.id,safe,name)
  if(label.case===25)fs.copyFileSync(file,home+'/'+imp.file)
  const v=await result(d.id,{scope:'import',importId:imp.id,expected:label.expectedSettings,settings:{mode:'Deep',...label.preset}})
  results[label.case]=v.issues.map(x=>x.issue)
  if(label.case===25){
   assert.equal(v.techReady,false)
   assert(results[label.case].some(x=>x.type==='DECODE_ERROR'))
   await qc(d.id,'approve',{item:v.id,status:'APPROVED'},400)
  }
 }
 const evaluation=evaluate(data,results)
 for(const key of ['BLACK','WHITE','FREEZE','EXACT_DUPLICATE','FPS_MISMATCH','RESOLUTION_MISMATCH','AUDIO_MISSING'])assert(evaluation.metrics[key].TP>=1,key)
 fs.writeFileSync(folder+'/detectors.json',JSON.stringify({fixtureCount:data.length,mode:'Deep',...evaluation},null,2))
 pass('C • 30 labeled videos, confusion counts and corrupted file rejection')
 const b=await makeBoard(await sample(),{preferred:3},true)
 const made=await create(b,{settings:{mode:'MOCK_GENERATION',height:144}})
 const work=await complete(b,made.id)
 const first=b.doc.shots[0],second=b.doc.shots[1]
 const old=work.takes.find(x=>x.shot===first.id&&x.selected)
 const settings={mode:'Deep'}
 const frozen=await result(b.id,{...args(b),scope:'take',take:old.id,settings})
 const open=frozen.issues.filter(x=>x.issue.severity==='WARNING')
 assert(open.length>0)
 await qc(b.id,'approve',{item:frozen.id,status:'APPROVED'},400)
 await production(b.id,'rough',args(b),409)
 assert.equal((await production(b.id,'rough',{...args(b),confirmQuality:true})).meta.frames,288)
 await qc(b.id,'findings',{issues:open.map(x=>x.id),status:'ACCEPTED',intent:'Hiệu ứng có chủ đích',notes:'Take mô phỏng dùng khung tĩnh.'})
 await qc(b.id,'approve',{item:frozen.id,status:'APPROVED_WITH_EXCEPTIONS',notes:'Đã xem hiệu ứng chủ đích.'})
 const ev=await qc(b.id,'evidence',{item:frozen.id,issue:open.find(x=>x.issue.from).id,keep:true})
 assert(fs.existsSync(home+'/'+ev.file));assert(ev.sha)
 const duplicate=await result(b.id,{...args(b),scope:'take',take:old.id,settings})
 assert.equal(duplicate.report.cacheFrom,frozen.id)
 const latest=await qc(b.id,'manifest',args(b))
 assert.equal(latest.shots[0].qualityStatus,'NEEDS_REVIEW')
 await qc(b.id,'approve',{item:duplicate.id,status:'NEEDS_REVIEW'})
 const archive=(await qc(b.id,'zip',{run:frozen.run}))
 const zip=execFileSync('tar.exe',['-tf',home+'/'+archive.file],{encoding:'utf8',windowsHide:true})
 assert.match(zip,/quality-report.json/);assert.match(zip,/\.jpg/)
 const review=await qc(b.id,'detail',{item:frozen.id})
 assert.equal(review.status,'APPROVED_WITH_EXCEPTIONS');assert.equal(review.metrics.groups.human.value,100)
 pass('Review, evidence cache and ZIP, two approval states, scoring and explicit rough warning')
 const repair=await qc(b.id,'repair',{take:old.id,token:crypto.randomUUID(),settings:{brightness:.08,contrast:1.1,saturation:.8}})
 const repaired=await complete(b,repair.id)
 const fresh=repaired.takes.find(t=>t.batch===repair.id)
 assert(!fresh.selected)
 assert.notEqual(fresh.doc.processed.sha,old.doc.processed.sha)
 await production(b.id,'review',{take:fresh.id,action:'select'})
 assert.equal((await qc(b.id,'detail',{item:frozen.id})).status,'OUTDATED')
 const neighbor=await result(b.id,{...args(b),scope:'shots',shots:[second.id]})
 assert(neighbor.issues.some(x=>x.issue.type==='DEPENDENCY_OUTDATED'))
 assert.equal((await qc(b.id,'manifest',args(b))).shots[0].qualityStatus,'NEEDS_REVIEW')
 pass('D • immutable repair take, explicit promotion, outdated review and dependent shot')
 const recover=await start(b.id,{...args(b),scope:'storyboard',paused:true})
 const job=await wait(b.id,recover.id,s=>s.items.every(x=>x.state==='PENDING'))
 assert.equal(job.items.length,4)
 let db=new DatabaseSync(home+'/data/khung.sqlite')
 db.prepare("UPDATE quality_items SET state='RUNNING',lease='test-lease',expires=?,attempts=1 WHERE id=?").run(new Date(Date.now()-300).toISOString(),job.items[0].id)
 db.close()
 await stop();await boot()
 await qc(b.id,'queue',{run:recover.id,action:'resume'})
 const after=await wait(b.id,recover.id)
 assert.equal(after.items[0].state,'COMPLETED');assert.equal(after.items[0].attempts,2)
 assert(after.items.every(x=>x.state==='COMPLETED'))
 pass('E • persisted expired lease recovered after restart, one final item per target')
 const info=await api('board',{id:b.id,op:'list'})
 const snapshots=await Promise.all(['backup','snapshot'].map(route=>api(route,{id:b.id,rev:info.rev})))
 const duplicateProject=await api('duplicate',{id:b.id,rev:info.rev})
 const reviewedCreated=(await qc(b.id,'report',{run:frozen.run})).run.created
 const recipients=[duplicateProject,...await Promise.all(snapshots.map(snap=>api('recover',{id:b.id,snapshot:snap.id})))]
 for(const copy of recipients){
  const v=await qc(copy.id,'overview')
  assert(v.runs.length>=3)
  const archived=v.runs.find(x=>x.scope==='take'&&x.created===reviewedCreated)
  assert(archived)
  const report=await qc(copy.id,'report',{run:archived.id})
  const kept=report.items.flatMap(x=>x.issues).find(x=>x.evidence)
  assert(kept&&JSON.parse(kept.evidence).file.includes(copy.id))
  assert.equal(kept.status,'ACCEPTED')
 }
 db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
 assert.equal(db.prepare('PRAGMA user_version').get().user_version,6)
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);db.close()
 pass('F • full backup, lightweight snapshot, duplication, restored evidence and review')
 browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
 const page=await browser.newPage({viewport:{width:1460,height:940},acceptDownloads:true})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 let connections=0;page.on('response',r=>{if(r.url().includes('/production-events/')&&r.ok())connections++})
 const link=url+'/quality.html?id='+b.id+'&board='+b.board+'&version='+b.version+'&run='+frozen.run
 await page.goto(link);await page.waitForSelector('#shots button')
 await page.waitForFunction(()=>document.querySelector('#counts').textContent.includes('Trực tiếp'))
 await page.getByRole('button',{name:'So sánh khung hình'}).click()
 await page.waitForSelector('#popup canvas');await page.screenshot({path:folder+'/comparison.png'})
 await page.locator('#popup button').first().click()
 const r=await page.request.post(url+'/access',{headers:{Origin:url},data:{op:'disconnect',group:'vision'}});assert.equal(r.ok(),true)
 await stop();await delay(550);await boot()
 for(let i=0;i<60&&connections<2;i++)await delay(150)
 assert(connections>=2,'SSE không kết nối lại.')
 await page.request.post(url+'/access',{headers:{Origin:url},data:{op:'disconnect',group:'vision'}})
 await page.click('#vision');await page.getByRole('button',{name:'Kiểm tra quyền Vision Cloud'}).click()
 await page.waitForSelector('#aiNotice[open]')
 assert.equal(await page.textContent('#aiMessage'),'Đã hết Token API, vui lòng nạp thêm hoặc đổi API khác để tiếp tục sử dụng')
 const tab=page.waitForEvent('popup')
 await page.click('#aiNotice .aiPrimary')
 const vision=await tab;await vision.waitForSelector('#secret');assert(vision.url().endsWith('#vision'));await vision.close()
 await page.locator('#popup button').first().click()
 const mock=await qc(b.id,'vision',{mode:'mock',scenario:'style'})
 assert.equal(mock.source,'MOCK');assert.equal(mock.score,null)
 await page.click('#export')
 await page.getByRole('button',{name:'Issue CSV'}).waitFor()
 const dl=page.waitForEvent('download')
 await page.getByRole('button',{name:'Issue CSV'}).click()
 await (await dl).saveAs(folder+'/Issues.csv')
 await page.locator('#popup button').first().click()
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 pass('G • browser comparison, CSV, mobile, Cloud guard, deep link and Mock isolation')
}finally{await browser?.close();await stop()}
