import assert from 'node:assert/strict'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {randomUUID as uid} from 'node:crypto'
import {home,url,api,stop,boot} from './harness.mjs'
import {schema,schemas,screenplay} from '../backend/text/schema.mjs'
import {payload} from '../backend/text/adapters.mjs'
import {prompt} from '../backend/text/prompts.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome'})
let n=0,p
const ok=x=>console.log(++n,'PASS',x)
const doc={title:'Bản thử',idea:'',style:'',guide:'',ratio:'16:9',secs:4,count:3,audio:false,shots:[]}
const ref=()=>({id:p.id,rev:p.rev})
async function op(op,args={},status=200){
 const data=await api('studio',{...ref(),op,...args},status)
 if(status===200)p=data
 return data
}
const save=data=>op('save',data)
const gen=(step,data={},status=200)=>op('generate',{step,token:uid(),operation:uid(),...data},status)
async function fresh(){p=await api('create',{doc});await op('get')}
try{
 const dir=home+'/upgrade'
 fs.mkdirSync(dir+'/data',{recursive:true})
 const db=new DatabaseSync(dir+'/data/khung.sqlite')
 db.exec(fs.readFileSync('backend/migrations/001.sql','utf8'))
 db.exec("pragma user_version=1; INSERT INTO projects VALUES('first','old','ACTIVE',1,'a','a'); INSERT INTO scripts VALUES('first',1,'{}','a'); INSERT INTO assets VALUES('id','first','demo/1.mp4'); INSERT INTO scenes VALUES('s','first',0); INSERT INTO scene_versions VALUES('v','first','s','{}','a','id'); INSERT INTO generation_jobs(id,project,scene,version,provider,model,request,status,created,updated) VALUES('j','first','s','v','mock','m','{}','COMPLETED','a','a'); INSERT INTO usage_logs VALUES('j',0.25,'a')")
 db.exec("CREATE TABLE video_usage_v1(id TEXT)")
 db.close()
 const upgrade=()=>execFileSync(process.execPath,['backend/database.mjs'],{env:{...process.env,KH_HOME:dir},stdio:'pipe'})
 assert.throws(upgrade)
 const old=new DatabaseSync(dir+'/data/khung.sqlite')
 assert.equal(old.prepare('pragma user_version').get().user_version,1)
 old.exec('DROP TABLE video_usage_v1');old.close()
 upgrade()
 const migrated=new DatabaseSync(dir+'/data/khung.sqlite')
 assert.equal(migrated.prepare('pragma user_version').get().user_version,10)
 for(const table of ['projects','assets','scene_versions','scripts','generation_jobs','usage_logs'])assert.equal(migrated.prepare('SELECT count(*) n FROM '+table).get().n,1)
 assert.equal(migrated.prepare('SELECT cost FROM usage_logs').get().cost,0.25)
 assert.equal(migrated.prepare('pragma foreign_key_check').all().length,0)
 assert(fs.readdirSync(dir+'/data/backups').some(f=>f.endsWith('.sqlite')))
 migrated.close()
 ok('v1 backup, forced rollback, migration and video usage preserved')
 for(const [category,characters,dialogue,narration,duration] of [
  ['Quảng cáo sản phẩm',0,'no','yes',30],['Hài',4,'yes','no',45],['Kinh dị',0,'no','no',60],['Giáo dục',0,'no','yes',90],['Phim ngắn',2,'yes','yes',480]
 ]){
  await fresh()
  await save({brief:{...p.studio.brief,category,characters,dialogue,narration,duration},mode:'PROFESSIONAL'})
  await gen('ideas',{count:5})
  assert.equal(p.studio.ideas.length,5)
  const pick=p.studio.ideas[1].id
  await save({selected:[pick],favorites:[pick]})
  for(const k of ['direction','outline','screenplay','dialogue','continuity','review'])await gen(k)
  const s=p.studio
  assert.equal(s.script.title,s.ideas[1].title)
  assert.equal(s.script.totalDuration,duration)
  assert.equal(s.script.characters.length,characters)
  assert.equal(s.script.scenes.some(x=>x.dialogue.length>0),dialogue==='yes')
  assert.equal(s.script.scenes.some(x=>!!x.narration.text),narration==='yes')
  assert.equal(s.review.criteria.some(c=>c.name==='dialogue'),dialogue==='yes')
  assert(s.review.score<=100&&s.continuity.criteria.length)
  if(category==='Giáo dục')assert(s.script.factChecks.length)
  if(duration>300)assert(s.script.scenes.length>30)
  await op('approve')
  assert.equal(p.studio.status,'APPROVED')
  ok('End-to-end '+category+' '+duration+'s')
 }
 const approved=p.rev,original=p.studio.script
 const sceneId=original.scenes[0].sceneId
 await op('lock',{sceneId})
 await gen('revision',{sceneId,instruction:'test'},400)
 const changed=structuredClone(original);changed.scenes[0].action='khác'
 await op('save',{script:changed},400)
 await gen('revision',{instruction:'Tăng nhịp'})
 assert.deepEqual(p.studio.proposal.script.scenes[0],original.scenes[0])
 assert.deepEqual(p.studio.script,original)
 await op('apply')
 assert.equal(p.studio.status,'DRAFT')
 assert.deepEqual((await api('script',{id:p.id,rev:approved})).studio.script,original)
 ok('Locked scene and preview protect approved revision')
 const second=p.studio.script.scenes[1],selected=second.action.slice(0,3)
 await gen('revision',{sceneId:second.sceneId,instruction:'Thử',selected,start:0,end:3})
 assert.equal(p.studio.proposal.script.scenes[1].action,'Thử'+second.action.slice(3))
 await op('discard')
 await op('restore',{version:approved})
 assert.deepEqual(p.studio.script,original)
 ok('Partial revision, discard and history restore')
 const first=p.studio.script.scenes[0]
 for(const mutate of [
  d=>delete d.title,d=>d.scenes[1].sceneId=first.sceneId,d=>d.scenes[1].duration=-1,
  d=>{d.scenes[1].startTime++;d.scenes[1].endTime++},d=>{d.scenes[1].startTime--;d.scenes[1].endTime--},
  d=>d.totalDuration++,d=>d.scenes[0].dialogue[0].speaker='???',d=>d.scenes[0].narration.text='nói '.repeat(100)
 ]){
  const x=structuredClone(original);mutate(x);assert.throws(()=>screenplay(x,p.studio.brief))
 }
 assert.throws(()=>schema(schemas.CreativeBrief,{...p.studio.brief,unexpected:1}))
 ok('Schema, IDs, gaps, overlaps, duration, character and speech validation')
 const rev=p.rev
 for(const [fault,status] of Object.entries({invalid:422,missing:400,duration:400,timeout:422,rate:422,auth:422,credits:422,unavailable:422,partial:422,duplicate:422})){
  await gen('screenplay',{fault},status)
  await op('get')
  assert.equal(p.rev,rev);assert.deepEqual(p.studio.script,original)
 }
 assert.equal(p.usage.filter(r=>r.status==='UNKNOWN').length,2)
 ok('10 provider faults preserve valid content')
 await fresh()
 const token=uid(),operation=uid()
 await gen('ideas',{count:10,token,operation,fault:'unknownCost'})
 assert.equal(p.usage[0].cost,null)
 assert.equal(p.usage[0].total_tokens,p.usage[0].input_tokens+p.usage[0].output_tokens)
 await gen('ideas',{count:3,token},409)
 await save({config:{...p.studio.config,requests:1}})
 await gen('outline',{operation},400)
 await save({config:{...p.studio.config,budget:0}})
 await gen('outline',{},400)
 await save({config:{...p.studio.config,budget:1,requests:4,retries:2,revisions:0}})
 await gen('ideas',{count:3,fault:'rate'},422)
 await op('get')
 assert.equal(p.usage.length,4)
 await gen('revision',{instruction:'x'},400)
 ok('Null costs, tokens, duplicate key, request and retry caps, revision limit, budget')
 const t=prompt('ideas',{brief:p.studio.brief,count:3})
 for(const provider of ['openai','openrouter']){
  const body=payload({...p.studio.config,provider,model:p.models[provider]},t)
  assert.equal(body.response_format.type,'json_schema')
  assert.equal(body.messages[1].role,'user')
  assert(!body.messages[0].content.includes(p.studio.brief.title))
  await save({config:{...p.studio.config,provider,model:p.models[provider]}})
  await gen('ideas',{count:3,confirm:true},400)
 }
 ok('Offline payloads, system data separation, live connections blocked')
 await fresh()
 await gen('ideas',{count:3})
 await save({selected:p.studio.ideas.slice(0,2).map(i=>i.id)})
 await gen('ideas',{count:1,instruction:'combine'})
 await save({selected:[p.studio.ideas.at(-1).id]})
 await gen('ideas',{count:3,instruction:'variation'})
 assert.equal(new Set(p.studio.ideas.map(x=>x.id)).size,7)
 await gen('outline')
 await stop();await boot();await op('get')
 assert.equal(p.studio.stages.outline,'DONE')
 await gen('screenplay')
 await gen('review')
 await op('decide',{name:'hook',index:0,choice:'accepted'})
 await op('approve')
 const backup=await api('backup',ref())
 const restored=await api('recover',{id:p.id,snapshot:backup.id})
 assert.deepEqual(restored.studio.script,p.studio.script)
 assert.equal((await api('studio',{id:restored.id,op:'get'})).usage.length,p.usage.length)
 assert.equal(restored.studio.decisions['hook-0'],'accepted')
 assert.equal(restored.studio.status,'APPROVED')
 ok('Idea merge, variations, restart, review decision and full restore')
 await fresh()
 const page=await browser.newPage({viewport:{width:1366,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(8000)
 await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort())
 await page.goto(url+'/studio.html?id='+p.id)
 const field=k=>page.locator('[data-field="'+k+'"]').first()
 const btn=name=>page.getByRole('button',{name,exact:true}).first().click()
 await field('topic').fill('Chuyển động')
 await field('source').fill('Mặt nước lặng.\nGió đẩy lá đi.\nLá dừng bên bờ.')
 await page.waitForFunction(()=>document.querySelector('#state').textContent==='Đã lưu')
 await page.reload()
 assert.equal(await field('topic').inputValue(),'Chuyển động')
 await page.selectOption('#mode','QUICK')
 await page.waitForFunction(()=>document.querySelector('#steps').children.length===1)
 await page.click('#flow')
 await field('action').waitFor()
 assert.equal(await field('action').inputValue(),'Mặt nước lặng.')
 await btn('Nhân bản')
 await page.waitForFunction(()=>document.querySelectorAll('.sceneFields').length===4)
 await btn('Xóa')
 await page.waitForFunction(()=>document.querySelectorAll('.sceneFields').length===3)
 await btn('Chia')
 await page.waitForFunction(()=>document.querySelectorAll('.sceneFields').length===4)
 await btn('Gộp sau')
 await page.waitForFunction(()=>document.querySelectorAll('.sceneFields').length===3)
 await btn('↓')
 await page.waitForFunction(()=>document.querySelector('[data-field=action]').value==='Gió đẩy lá đi.')
 await field('duration').fill('14')
 await page.waitForFunction(()=>document.querySelector('#state').textContent==='Đã lưu')
 await page.reload()
 assert.equal(await field('duration').inputValue(),'14')
 assert.equal(await page.locator('#badge').textContent(),'MOCK MODE')
 for(const width of [1366,390]){
  await page.setViewportSize({width,height:880})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 assert.deepEqual(errors,[])
 ok('Chrome quick mode, source, autosave, reload, duplicate, delete, split, merge, reorder, recalculate, desktop/mobile')
 await fresh()
 await page.goto(url+'/studio.html?id='+p.id)
 await field('topic').fill('Gió mùa')
 await page.click('#flow')
 await page.waitForSelector('.score')
 await op('get')
 assert.deepEqual(p.usage.map(r=>r.step).reverse(),['direction','outline','screenplay','review'])
 await btn('Chấp nhận')
 await page.waitForSelector('button.on:text-is("Chấp nhận")')
 await btn('Yêu cầu sửa')
 await page.waitForSelector('.pair pre')
 await btn('Áp dụng')
 await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('Bản nháp'))
 await btn('Duyệt kịch bản')
 await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('Đã duyệt'))
 await btn('Kịch bản')
 await field('action').fill('Mở cửa đón gió.')
 await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('Bản nháp'))
 await op('get')
 assert.equal(p.studio.script.scenes[0].action,'Mở cửa đón gió.')
 assert.equal(p.versions[1].status,'APPROVED')
 assert.deepEqual(errors,[])
 ok('Standard mode, accept suggestion, preview, apply, approve and fork on editing')
}finally{await browser.close();await stop()}
