import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {api,home,url,stop} from './harness.mjs'
import {upload} from './phase06-fixtures.mjs'
import {ff} from '../backend/config.mjs'
import {estimatePipeline,workload} from '../shared/pipeline-eta.mjs'
import {blank} from '../shared/creative.mjs'

const brief={general:{title:'Kiểm tra dữ liệu ghép',duration:4},content:{shotSeconds:4},audio:{subtitles:false},output:{height:144},limits:{allowDraft:true}}
const post=(op,body={},status=200)=>api('pipeline',{op,...body},status)
const get=run=>post('get',{run})
const stage=(r,key)=>r.stages.find(s=>s.stage===key)
async function until(run,test){
 for(let i=0;i<400;i++){
  const value=await get(run)
  if(test(value))return value
  if(['FAILED','UNKNOWN','BLOCKED','CANCELLED'].includes(value.run.state))
   throw Error(JSON.stringify(value.stages.filter(s=>s.doc.message).map(s=>[s.stage,s.state,s.doc.message])))
  if(value.run.state==='WAITING_APPROVAL')await post('approve',{run,revision:value.run.revision})
  await delay(160)
 }
 throw Error('Timeout')
}
async function produce(options){
 const spec={mode:'FULL_AUTO',provider:'mock',brief,...options}
 const ready=await post('preflight',spec)
 assert.deepEqual(ready.missing,[])
 const run=await post('create',{token:crypto.randomUUID(),...spec})
 await post('start',{run:run.id,revision:1})
 return run
}
async function newProject(title){
 return api('create',{doc:{title,ratio:'16:9',count:1,secs:4,audio:true,shots:[]}})
}
async function fixtureAudio(project){
 const source=home+'/intake.wav'
 execFileSync(ff,['-v','error','-y','-f','lavfi','-i','sine=f=330:r=48000:d=4',source],{windowsHide:true})
 const r=await fetch(url+'/audio-upload/'+project,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':'music.wav'},body:fs.readFileSync(source)})
 assert.equal(r.status,200)
 return (await r.json()).id
}
async function lockBrief(run){
 const code="import{DatabaseSync}from'node:sqlite';const d=new DatabaseSync(process.argv[1]);d.exec('PRAGMA busy_timeout=2500; BEGIN IMMEDIATE');console.log('locked');setTimeout(()=>{d.exec('COMMIT');d.close()},1300)"
 const child=spawn(process.execPath,['--input-type=module','-e',code,home+'/data/khung.sqlite'],
  {stdio:['ignore','pipe','inherit'],windowsHide:true})
 const exit=once(child,'exit')
 await Promise.race([once(child.stdout,'data'),exit.then(()=>{throw Error('Lock subprocess failed')})])
 await exit
 const current=await until(run,s=>s.run.state==='COMPLETED')
 assert.equal(stage(current,'FINAL_VERIFICATION').doc.output.frames,96)
 return current
}
try{
 const end=s=>s.run.state==='COMPLETED'
 const need=await post('preflight',{brief,provider:'local',input:{rough:crypto.randomUUID()}})
 assert(need.missing.some(x=>x.key==='project'))
 const first=await produce({brief:{...brief,general:{...brief.general,idea:'Một bờ biển yên tĩnh'}}})
 const firstDone=await until(first.id,end)
 assert.equal(stage(firstDone,'IDEA_GENERATION').state,'SKIPPED')
 const board=stage(firstDone,'STORYBOARD_GENERATION').doc.output
 const reused=await produce({id:first.project,startAt:'VIDEO_GENERATION',input:{board:board.board,boardVersion:board.version}})
 const cached=await until(reused.id,end)
 assert.equal(stage(cached,'VIDEO_GENERATION').doc.output.source,'REUSED')
 assert.deepEqual(stage(cached,'VIDEO_GENERATION').doc.output.shots,stage(firstDone,'VIDEO_GENERATION').doc.output.shots)
 const assembly=await api('production',{op:'rough',id:first.project,board:board.board,version:board.version,confirmQuality:true})
 const roughExport=assembly.file.split('/').at(-1).slice(0,-4)
 assert((await post('rough-cuts',{id:first.project})).cuts.some(x=>x.id===roughExport))
 const fromExport=await produce({id:first.project,startAt:'FINAL_RENDER',provider:'local',input:{roughExport}})
 const existing=await until(fromExport.id,end)
 assert.equal(stage(existing,'ROUGH_CUT').doc.output.file,assembly.file)
 assert.equal(stage(existing,'FINAL_VERIFICATION').doc.output.frames,96)

 const p=await newProject('Rough cut và track nhập')
 const rough=(await upload(p.id,'demo/1.mp4','rough.mp4')).id,audio=await fixtureAudio(p.id)
 const captions='1\n00:00:00,000 --> 00:00:03,250\nPhụ đề từ đầu vào.'
 const postOnly=await produce({id:p.id,startAt:'SUBTITLE_GENERATION',provider:'local',input:{rough,audio:[{id:audio,role:'music',gain:-8}],subtitles:{text:captions}}})
 const postDone=await lockBrief(postOnly.id)
 assert.equal(stage(postDone,'VIDEO_GENERATION').state,'SKIPPED')
 assert.equal(stage(postDone,'FINAL_VERIFICATION').doc.output.subtitles,true)
 assert(stage(postDone,'AUDIO_MIXING').doc.output.files.music)
 const parts={run:postOnly.id,parts:['video','subtitles']}
 const [pack,again]=[await post('package',parts),await post('package',parts)]
 assert.equal(pack.file,again.file);assert.equal(pack.sha,again.sha)
 const plan=await post('preflight',{id:p.id,brief,provider:'local',input:{rough,subtitles:{text:captions}}})
 assert.deepEqual(plan.artifacts.filter(x=>['rough','subtitles'].includes(x.key)).map(x=>x.state),['AVAILABLE','AVAILABLE'])

 const fork=await newProject('Danh sách shot và prompt')
 const clip=await upload(fork.id,'demo/2.mp4','plan.mp4')
 let library=await api('library',{op:'get',id:fork.id})
 const profile=[]
 for(const [type,name] of [['character','Người quan sát'],['environment','Bờ nước']]){
  const item=blank(type,name)
  library=await api('library',{op:'save',id:fork.id,rev:library.rev,seq:library.seq,item})
  profile.push(item.id)
 }
 const art=home+'/intake.png'
 execFileSync(ff,['-v','error','-y','-f','lavfi','-i','color=c=blue:s=96x64','-frames:v','1','-threads','1',art],{windowsHide:true})
 const picture=await api('board',{op:'upload',id:fork.id,rev:library.rev,seq:library.seq,
  file:{name:'intake.png',data:fs.readFileSync(art).toString('base64')}})
 const input={shots:[{scene:1,frames:48,title:'Mở đầu'},{scene:1,frames:48,title:'Kết'}],
  prompts:[{shot:1,text:'Người xem thấy mặt nước vào bình minh.'}],videoMap:[{shot:2,id:clip.id}],
  characters:[profile[0]],environments:[profile[1]],references:[picture.image]}
 const scripted=await produce({id:fork.id,startAt:'PROMPT_GENERATION',input})
 const scriptDone=await until(scripted.id,end)
 const video=stage(scriptDone,'VIDEO_GENERATION').doc.output
 assert.equal(video.shots.length,2)
 assert.deepEqual(new Set(video.shots.map(x=>x.provider)),new Set(['MANUAL_IMPORT','MOCK_GENERATION']))
 assert.equal(stage(scriptDone,'PROMPT_GENERATION').doc.output.shots[0].prompt,input.prompts[0].text)
 assert.equal(stage(scriptDone,'REFERENCE_PREPARATION').doc.output.images[0].id,picture.image)
 assert.equal(stage(scriptDone,'CHARACTER_PLANNING').doc.output.items[0].id,profile[0])
 assert.equal(stage(scriptDone,'ENVIRONMENT_PLANNING').doc.output.items[0].id,profile[1])
 console.log('PASS imported profiles and reference image, rough cut reused without copying source video')
 console.log('PASS Idea, approved storyboard take reuse, mixed shot input, rough cut, audio, subtitles, SQLite lock and idempotent ZIP')

 const completed=await post('eta',{run:scripted.id})
 assert(completed.elapsedMs>0);assert.equal(completed.remainingMs,0);assert(completed.renderFps>0)
 const config=scriptDone.run.doc.configuration
 const shape=workload(config,{shots:2})
 const history=[1000,2000,3000].map(ms=>({work:{...shape},stages:Object.fromEntries(scriptDone.stages.map(x=>[x.stage,ms]))}))
 const running={...scriptDone.run,state:'RUNNING',doc:{...scriptDone.run.doc,activeSince:new Date(Date.now()-1000).toISOString()}}
 const pending=scriptDone.stages.map(s=>({...s,state:'PENDING',started:null,finished:null}))
 assert.equal(estimatePipeline(running,pending,[]).remainingMs,null)
 const eta=estimatePipeline(running,pending,history)
 assert(eta.remainingMs>0&&eta.completeAt&&eta.criticalPathMs<=eta.remainingMs)
 const list=await post('list',{limit:2})
 assert(list.next&&list.runs.length===2)
 const more=await post('list',{before:list.next,limit:2})
 assert(more.runs.every(x=>!list.runs.some(y=>y.id===x.id)))
 const metrics=await post('resources')
 assert.equal(metrics.database.driver,'sqlite');assert.equal(metrics.ffmpeg.active,0)
 const db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
 try{
  const index=db.prepare("SELECT name FROM pragma_index_list('pipeline_stages') WHERE name='pipeline_stage_expiry' AND partial=1").get()
  assert.equal(index?.name,'pipeline_stage_expiry')
 }finally{db.close()}
 console.log('PASS ETA fallback, history model, FPS, resource telemetry, cursor pagination and indexed lease select')
}finally{await stop()}
