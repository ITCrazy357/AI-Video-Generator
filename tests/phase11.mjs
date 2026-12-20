import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {api,boot,stop,home,url,fixtureWrite} from './harness.mjs'
import {affectedStages,orderedStages,stageGraph} from '../shared/pipeline.mjs'
import {prompt,savePrompt} from '../shared/production.mjs'
import {upload} from './phase06-fixtures.mjs'
import {capture,restoreBackup} from '../scripts/pipeline-backup.mjs'
import path from 'node:path'

const post=(op,args={},status=200)=>api('pipeline',{op,...args},status)
const detail=run=>post('get',{run})
const stage=(state,key)=>state.stages.find(s=>s.stage===key)
const command=(op,value,args={},status=200)=>post(op,{run:value.run.id,revision:value.run.revision,...args},status)
const brief={general:{title:'Một buổi sớm',topic:'Một buổi sớm bên dòng nước',duration:12},
 content:{shotSeconds:4},audio:{voiceMode:'mock',requireAudio:true},output:{fps:24,height:144},limits:{allowDraft:true}}
function assertPackage(file,expected){
 const bytes=fs.readFileSync(file)
 const archive=new Map()
 let cursor=0
 while(bytes.readUInt32LE(cursor)===0x04034b50){
  const size=bytes.readUInt32LE(cursor+18),nameSize=bytes.readUInt16LE(cursor+26),extra=bytes.readUInt16LE(cursor+28)
  const name=bytes.toString('utf8',cursor+30,cursor+30+nameSize)
  const start=cursor+30+nameSize+extra
  archive.set(name,bytes.subarray(start,start+size));cursor=start+size
 }
 const manifest=JSON.parse(archive.get('manifest.json'))
 assert.deepEqual(manifest.files,expected)
 for(const {name,sha256} of manifest.files)assert.equal(createHash('sha256').update(archive.get(name)).digest('hex'),sha256,name)
 assert(archive.get('subtitles.srt').toString().includes('-->'))
 assert(archive.get('audio/master.wav').subarray(0,4).equals(Buffer.from('RIFF')))
}
async function until(id,ready,timeout=180000){
 const expiry=Date.now()+timeout
 let value
 while(Date.now()<expiry){
  value=await detail(id)
  if(ready(value))return value
  if(['WAITING_APPROVAL','FAILED','BLOCKED','UNKNOWN','CANCELLED'].includes(value.run.state)){
   throw Error(JSON.stringify({run:value.run.state,stages:value.stages.filter(s=>s.doc.message).map(s=>[s.stage,s.state,s.doc.message]),events:value.events.slice(0,5)}))
  }
  await delay(200)
 }
 throw Error('Pipeline timeout '+JSON.stringify(value?.stages.map(s=>[s.stage,s.state])))
}
async function produce(brief,options={}){
 const started=performance.now()
 const record=await post('create',{token:crypto.randomUUID(),mode:'FULL_AUTO',provider:'mock',brief,...options})
 const value=await detail(record.id)
 await command(value.run.mode==='MANUAL'?'run-stage':'start',value)
 return {...record,started}
}
async function outputs(id,frames,timeout=240000){
 const value=await until(id,s=>s.run.state==='COMPLETED',timeout)
 assert.equal(stage(value,'FINAL_VERIFICATION').doc.output.frames,frames)
 return value
}
async function testModes(){
 const semi=await produce({...brief,audio:{}},{mode:'SEMI_AUTO'})
 const scriptGate=await until(semi.id,s=>s.run.state==='WAITING_APPROVAL')
 assert.equal(stage(scriptGate,'SCRIPT_REVIEW').state,'WAITING_APPROVAL')
 const draft=await api('script',{id:semi.project})
 draft.studio.script.scenes[0].action+=' Máy quay tiến lại gần.'
 const edited=await api('studio',{id:semi.project,rev:draft.rev,op:'save',script:draft.studio.script})
 assert(edited.rev>draft.rev)
 await command('approve',scriptGate,{stage:'SCRIPT_REVIEW'})
 const boardGate=await until(semi.id,s=>s.run.state==='WAITING_APPROVAL')
 assert.equal(stage(boardGate,'STORYBOARD_GENERATION').state,'WAITING_APPROVAL')
 await command('approve',boardGate,{stage:'STORYBOARD_GENERATION'})
 await outputs(semi.id,288)
 console.log('PASS Semi Auto edited screenplay, script and storyboard approvals, 288 frames')

 const p=await api('create',{doc:{title:'Dự án nhập tay',ratio:'16:9',count:3,secs:4,audio:true,shots:[]}})
 const clips=[]
 for(let i=1;i<=3;i++)clips.push((await upload(p.id,'demo/'+i+'.mp4','clip-'+i+'.mp4')).id)
 const manual=await produce({...brief,audio:{}},{id:p.id,provider:'local',mode:'MANUAL',
  input:{sourceText:'Thuyền rời bến.\nThuyền qua cầu.\nThuyền cập bờ.',videos:clips}})
 for(const key of orderedStages(stageGraph).slice(1)){
  let state=await until(manual.id,s=>['PAUSED','WAITING_APPROVAL'].includes(s.run.state))
  if(state.run.state==='WAITING_APPROVAL'){
   assert.equal(stage(state,'SCRIPT_REVIEW').state,'WAITING_APPROVAL')
   await command('approve',state,{stage:'SCRIPT_REVIEW'})
   state=await until(manual.id,s=>s.run.state==='PAUSED')
  }
  await command('run-stage',state,{stage:key})
 }
 const done=await outputs(manual.id,288)
 assert.equal(stage(done,'SCRIPT_GENERATION').state,'SKIPPED')
 assert.equal(stage(done,'VIDEO_GENERATION').doc.output.source,'MANUAL_IMPORT')
 console.log('PASS Manual TXT and imported media, step-by-step, 288 frames')
}
async function testScale(long){
 const fps=long?24:30,duration=long?300:30,count=long?50:6
 const record=await produce({general:{title:long?'Từ bến tới biển':'Một sáng dọc bờ biển',topic:'Thuyền rời bến',duration},
  content:{shotSeconds:duration/count},audio:{subtitles:false},output:{fps,height:long?144:256,ratio:long?'16:9':'9:16'},
  limits:{allowDraft:true,timeoutSeconds:1800,concurrency:long?3:1}})
 const value=await outputs(record.id,fps*duration,900000)
 const media=stage(value,'FINAL_VERIFICATION').doc.output
 assert.equal(stage(value,'VIDEO_GENERATION').doc.output.shots.length,count)
 assert.equal(media.seconds,duration)
 if(!long)assert(Math.abs(media.width/media.height-9/16)<0.015)
 console.log(JSON.stringify({case:long?'E':'D',frames:media.frames,seconds:media.seconds,mediaBytes:media.bytes,width:media.width,height:media.height,
  totalMs:Math.round(performance.now()-record.started),renderMs:stage(value,'FINAL_RENDER').durationMs,verifyMs:stage(value,'FINAL_VERIFICATION').durationMs}))
 if(long){
  const before=stage(value,'VIDEO_GENERATION').doc.output.shots
  const shot=before[11].shot
  const reference=stage(value,'STORYBOARD_GENERATION').doc.output
  const data=await api('board',{id:record.project,op:'list'})
  const doc=await api('board',{id:record.project,op:'get',board:reference.board,version:reference.version})
  const selected=doc.shots.find(x=>x.id===shot)
  const script=data.scripts.find(x=>x.rev===doc.script).script
  const scene=script.scenes.find(x=>x.sceneId===selected.scene)
  savePrompt(doc,selected,scene,'video',(selected.prompts.video?.text??prompt(doc,selected,scene,'video').text)+' · Sửa riêng shot 12')
  const saved=await api('board',{id:record.project,op:'save',rev:data.rev,seq:data.seq,doc})
  const request={stage:'VIDEO_GENERATION',version:saved.version,shots:[shot]}
  const impact=await post('impact',{run:record.id,...request})
  assert.equal(impact.reused.length,49)
  await command('regenerate',value,request)
  const after=stage(await outputs(record.id,7200,900000),'VIDEO_GENERATION').doc.output.shots
  assert.equal(after.filter(row=>before.some(old=>old.id===row.reusedFrom&&old.sha===row.sha&&old.file===row.file)).length,49)
  assert.equal(after.find(row=>row.shot===shot).reusedFrom,null)
  console.log('PASS G Shot 12 prompt edited and approved in a new storyboard revision, 49 sources reused by checksum')
 }
}
async function testFailure(){
 const options={mode:'FULL_AUTO',provider:'mock',token:crypto.randomUUID(),brief}
 const projects=await api('list')
 await fixtureWrite("CREATE TRIGGER phase11_rollback BEFORE INSERT ON pipeline_events BEGIN SELECT RAISE(ABORT,'fixture transaction abort'); END")
 try{
  await post('create',options,500)
  assert.deepEqual(await api('list'),projects)
 }finally{await fixtureWrite('DROP TRIGGER phase11_rollback')}
 const rolledBack=await post('create',options)
 const stamp=new Date(0).toISOString()
 await fixtureWrite("UPDATE pipeline_stages SET state='PENDING' WHERE run_id=?",rolledBack.id)
 await fixtureWrite("UPDATE pipeline_stages SET state='RUNNING',lease=?,expires=? WHERE run_id=? AND stage='BRIEF_VALIDATION'",
  crypto.randomUUID(),stamp,rolledBack.id)
 await fixtureWrite("UPDATE pipeline_runs SET state='RUNNING',updated=? WHERE id=?",new Date().toISOString(),rolledBack.id)
 const recovered=await outputs(rolledBack.id,288)
 assert(recovered.events.some(e=>e.stage==='BRIEF_VALIDATION'&&e.message.includes('hết hạn')))
 console.log('PASS create rolls back after a database exception; expired stage lease gets reclaimed')

 const active=await produce({...brief,audio:{}})
 const working=await until(active.id,s=>stage(s,'VIDEO_GENERATION').doc.checkpoint?.job)
 await command('cancel',working)
 const cancelled=await detail(active.id)
 assert.equal(cancelled.run.state,'CANCELLED')
 assert.equal(stage(cancelled,'VIDEO_GENERATION').state,'CANCELLED')
 await command('retry',cancelled)
 const state=await outputs(active.id,288)
 assert.notEqual(stage(state,'VIDEO_GENERATION').doc.output.batch,stage(cancelled,'VIDEO_GENERATION').doc.checkpoint.job)
 const artifact=stage(state,'FINAL_VERIFICATION').doc.output
 const file=path.join(home,artifact.file),data=fs.readFileSync(file)
 fs.renameSync(file,file+'.hold')
 await post('package',{run:active.id,parts:['video']},400)
 fs.writeFileSync(file,'metadata checksum mismatch')
 await post('package',{run:active.id,parts:['video']},400)
 fs.writeFileSync(file,data)
 fs.unlinkSync(file+'.hold')
 const clean=await post('package',{run:active.id,parts:['video']})
 assert(clean.entries.some(f=>f.name==='video.mp4'&&f.sha256===artifact.sha))
 console.log('PASS cancelled batch retry, missing artifact blocks, bad checksum blocks, package after restore')
}
const hook=source=>['--import','data:text/javascript,'+encodeURIComponent(source)]
async function testResourceFailures(){
 await stop()
 await boot(home,hook("import fs from 'node:fs';fs.statfsSync=()=>({bavail:8,bsize:4096})"))
 const resource=await produce({...brief,audio:{}})
 const disk=await until(resource.id,s=>s.run.state==='BLOCKED')
 assert.match(stage(disk,'BRIEF_VALIDATION').doc.message,/64 MiB/)
 await stop()
 await boot(home,hook(`import child from 'node:child_process';import{syncBuiltinESMExports}from'node:module';
  const run=child.spawn;child.spawn=(file,args,options)=>String(file).includes('ffmpeg')&&args.includes('-filter_complex_script')?
   run(process.execPath,['-e','process.exit(71)'],options):run(file,args,options);syncBuiltinESMExports()`))
 await command('retry',await detail(resource.id))
 const ff=await until(resource.id,s=>s.run.state==='FAILED')
 assert.equal(stage(ff,'FINAL_RENDER').state,'FAILED')
 const takes=stage(ff,'VIDEO_GENERATION').doc.output.shots
 const render=stage(ff,'FINAL_RENDER').doc.checkpoint.job
 await stop()
 await boot()
 await command('retry',await detail(resource.id))
 const next=await outputs(resource.id,288)
 assert.equal(stage(next,'FINAL_RENDER').doc.output.job,render)
 assert.deepEqual(stage(next,'VIDEO_GENERATION').doc.output.shots,takes)
 console.log('PASS simulated low disk and FFmpeg exit, same render job and source checksums after retry')
}
async function testTwoWorkers(){
 const probe=createServer().listen(0,'127.0.0.1')
 await once(probe,'listening')
 const port=String(probe.address().port)
 await new Promise(resolve=>probe.close(resolve))
 const peer=spawn(process.execPath,['app.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],env:{...process.env,
  NODE_ENV:'test',APP_MODE:'local',HOST:'127.0.0.1',PORT:port,PUBLIC_ORIGIN:'http://127.0.0.1:'+port,KH_HOME:home,
  DATABASE_DRIVER:'sqlite',DATABASE_URL:'',STORAGE_PROVIDER:'local',MEDIA_WORKERS_ENABLED:'1',KH_TEXT_LIVE:'0',KHUNG_HINH_NO_BROWSER:'1'}})
 try{
  await Promise.race([once(peer.stdout,'data'),once(peer,'exit').then(()=>{throw Error('Peer startup failed')})])
  const record=await produce({...brief,audio:{}})
  const state=await outputs(record.id,288)
  const db=new DatabaseSync(path.join(home,'data','khung.sqlite'),{readOnly:true})
  try{
   assert.equal(db.prepare('SELECT count(*) n FROM generation_batches WHERE project=?').get(record.project).n,1)
   assert.equal(db.prepare('SELECT count(*) n FROM video_versions WHERE project=?').get(record.project).n,3)
   assert.equal(db.prepare('SELECT count(*) n FROM timeline_renders WHERE project=?').get(record.project).n,1)
   assert.equal(stage(state,'BRIEF_VALIDATION').attempt,1)
  }finally{db.close()}
  console.log('PASS two server processes share SQLite, one batch and one renderJob, with no duplicate takes')
 }finally{
  if(peer.exitCode===null&&peer.signalCode===null){const stopped=once(peer,'exit');peer.kill();await stopped}
 }
}
async function testRepair(){
 await stop()
 await boot(home,hook(`import child from 'node:child_process';import{syncBuiltinESMExports}from'node:module';
  const run=child.spawn;let pending=true;child.spawn=(file,args,options)=>{
   if(pending&&String(file).includes('ffmpeg')&&args.some(arg=>arg.includes('trim=start_frame='))){
    pending=false;return run(process.execPath,['-e','process.exit(71)'],options)
   }
   return run(file,args,options)
  };syncBuiltinESMExports()`))
 const record=await produce({...brief,audio:{},limits:{...brief.limits,autoRepair:true}})
 const state=await outputs(record.id,288)
 const video=stage(state,'VIDEO_GENERATION')
 assert.equal(video.doc.checkpoint.repairs,1)
 assert.equal(video.doc.output.shots.length,3)
 const db=new DatabaseSync(path.join(home,'data','khung.sqlite'),{readOnly:true})
 try{
  assert.equal(db.prepare('SELECT sum(retries) n FROM generation_jobs WHERE batch=?').get(video.doc.output.batch).n,1)
  assert.equal(db.prepare('SELECT count(*) n FROM video_versions WHERE batch=?').get(video.doc.output.batch).n,3)
 }finally{db.close()}
 console.log('PASS a failed FFmpeg normalization retried once using the same source and batch')
}
async function testProviders(){
 for(const scenario of ['rate-limit','unavailable','corrupt','timeout']){
  const p=await api('create',{doc:{title:'Fixture '+scenario,ratio:'16:9',count:1,secs:4,audio:false,shots:[]}})
  await api('production',{op:'preferences',id:p.id,value:{project:{scenario}}})
  const record=await produce({...brief,general:{...brief.general,duration:4},audio:{},limits:{...brief.limits,concurrency:1}},{id:p.id})
  const review=await until(record.id,s=>s.run.state==='WAITING_APPROVAL')
  assert.equal(stage(review,'SCRIPT_REVIEW').state,'WAITING_APPROVAL')
  await command('approve',review,{stage:'SCRIPT_REVIEW'})
  let state=await until(record.id,s=>['FAILED','UNKNOWN'].includes(s.run.state))
  const generation=stage(state,'VIDEO_GENERATION'),original=generation.doc.checkpoint.job
  if(scenario==='timeout'){
   assert.equal(state.run.state,'UNKNOWN')
   await command('retry',state,{},409)
   const child=await api('production',{op:'state',id:p.id,batch:original})
   assert.equal(child.jobs.filter(x=>x.status==='UNKNOWN').length,1)
   assert.equal(child.takes.length,0)
  }else{
   assert.equal(state.run.state,'FAILED')
   await command('retry',state)
   state=await outputs(record.id,96)
   assert.equal(stage(state,'VIDEO_GENERATION').doc.output.batch,original)
  }
  console.log('PASS provider fault '+scenario+' at pipeline level')
 }
}
try{
 if(process.argv.includes('--media133')){
  const {verifyMedia}=await import('./phase133-media.mjs')
  await verifyMedia({home,produce,outputs,stage,assertPackage})
 }
 else if(process.argv.includes('--modes'))await testModes()
 else if(process.argv.includes('--vertical'))await testScale(false)
 else if(process.argv.includes('--long'))await testScale(true)
 else if(process.argv.includes('--failure'))await testFailure()
 else if(process.argv.includes('--resources'))await testResourceFailures()
 else if(process.argv.includes('--workers'))await testTwoWorkers()
 else if(process.argv.includes('--repair'))await testRepair()
 else if(process.argv.includes('--providers'))await testProviders()
 else{
 assert.equal(orderedStages(stageGraph).length,22)
 assert.throws(()=>orderedStages({a:['b'],b:['a']}),/vòng tròn/)
 assert(!affectedStages(['AUDIO_MIXING']).includes('VIDEO_GENERATION'))
 assert.deepEqual((await post('parse',{prompt:'Phim hoạt hình hài hước 5 phút, 3 nhân vật, lời thoại, 16:9'})).brief.general.duration,300)
 const options={token:crypto.randomUUID(),mode:'FULL_AUTO',provider:'mock',brief}
 await post('create',{...options,provider:'cloud'},403)
 const [a,b]=await Promise.all([post('create',options),post('create',options)])
 assert.equal(a.id,b.id)
 assert.equal(a.project,b.project)
 await post('create',{...options,brief:{...brief,general:{...brief.general,title:'Khác'}}},409)
 const initial=await detail(a.id)
 await command('start',initial)
 await command('start',initial,{},409)
 await until(a.id,s=>stage(s,'VIDEO_GENERATION').doc.checkpoint?.job)
 await stop()
 await boot()
 const completed=await until(a.id,s=>s.run.state==='COMPLETED')
 const out=stage(completed,'FINAL_VERIFICATION').doc.output,zip=stage(completed,'DELIVERY').doc.output
 assert.equal(out.frames,288)
 assert.equal(out.seconds,12)
 assert(out.audio&&out.subtitles)
 assert.equal(stage(completed,'VIDEO_GENERATION').doc.output.shots.length,3)
 assert(fs.readFileSync(home+'/'+zip.file).subarray(0,2).equals(Buffer.from('PK')))
 for(const file of ['video.mp4','script.json','storyboard.json','production-manifest.json','audio/master.wav','subtitles.srt'])
  assert(zip.entries.some(x=>x.name===file),file)
 assertPackage(path.join(home,zip.file),zip.entries)
 assert.equal((await fetch(url+'/'+out.file)).status,200)
 assert.equal((await fetch(url+'/'+zip.file)).status,200)
 console.log('PASS full auto, checkpoint restart, idempotency, 12 s/288 frames, AAC, subtitles and ZIP')
 const shot=stage(completed,'VIDEO_GENERATION').doc.output.shots[0].shot
 const impact=await post('impact',{run:a.id,stage:'VIDEO_GENERATION',shots:[shot]})
 assert.equal(impact.shots.length,1)
 assert.equal(impact.reused.length,2)
 const before=stage(completed,'VIDEO_GENERATION').doc.output.shots
 await command('regenerate',completed,{stage:'VIDEO_GENERATION',shots:[shot]})
 const next=await until(a.id,s=>s.run.state==='COMPLETED')
 const after=stage(next,'VIDEO_GENERATION').doc.output.shots
 assert.equal(after.filter(row=>before.find(old=>old.id===row.id)).length,2)
 console.log('PASS regenerate one shot and retain two original take IDs')
 const mix=stage(next,'AUDIO_MIXING').doc.output
 const uploadAudio=await fetch(url+'/audio-upload/'+a.project,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream',
  'X-File-Name':'music.wav'},body:fs.readFileSync(path.join(home,mix.file))})
 assert.equal(uploadAudio.status,200)
 const audio=await uploadAudio.json(),audioBrief=structuredClone(next.run.doc.configuration.brief)
 audioBrief.audio.musicAsset=audio.id
 await command('regenerate',next,{stage:'AUDIO_MIXING',brief:audioBrief})
 const remixed=await outputs(a.id,288)
 assert.deepEqual(stage(remixed,'VIDEO_GENERATION').doc.output.shots,after)
 assert.notEqual(stage(remixed,'AUDIO_MIXING').doc.output.sequence,mix.sequence)
 assert.notEqual(stage(remixed,'AUDIO_MIXING').doc.output.files.master.sha,mix.files.master.sha)
 console.log('PASS H background music remix preserves original take paths and SHA-256')
 const report={url,home,run:a.id,project:a.project,video:stage(remixed,'FINAL_VERIFICATION').doc.output,delivery:stage(remixed,'DELIVERY').doc.output}
 if(process.env.KH_PHASE11_REPORT)fs.writeFileSync(process.env.KH_PHASE11_REPORT,JSON.stringify(report,null,2))
 const inFlight=await produce(brief)
 await until(inFlight.id,s=>stage(s,'VIDEO_GENERATION').doc.checkpoint?.job)
 const started=await detail(inFlight.id)
 await command('pause',started)
 const paused=await detail(inFlight.id)
 assert.equal(paused.run.state,'PAUSED')
 await stop()
 const snapshot=home+'-snapshot',restored=home+'-restored'
 const saved=await capture(home,snapshot)
 assert(saved.runs.some(x=>x.id===inFlight.id&&x.state==='PAUSED'&&x.stages===22&&x.revision===paused.run.revision))
 assert.deepEqual(await restoreBackup(snapshot,restored),saved)
 await boot(restored)
 await command('resume',await detail(inFlight.id))
 const resumed=await outputs(inFlight.id,288)
 assert.equal(stage(resumed,'VIDEO_GENERATION').doc.output.batch,stage(paused,'VIDEO_GENERATION').doc.checkpoint.job)
 console.log('PASS M active run paused, SQLite/media backup verified, and original child batch resumed in restored workspace')
 }
}finally{await stop()}
