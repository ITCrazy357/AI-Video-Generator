import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'
import {api,home,url,stop} from './harness.mjs'
import {args,complete,create,makeBoard,sample} from './phase06-fixtures.mjs'
import {clip,defaults,trim,validate,uid} from '../shared/timeline-model.mjs'
import {baseMix,cueFields,mixerOf,textStamp,unitsAt} from '../shared/audio-model.mjs'
import {exportSubtitles,parseCues} from '../shared/subtitle-model.mjs'

const dir=home+'/fixtures'
const out=process.env.KH_PHASE09_EVIDENCE||home+'/evidence'
fs.mkdirSync(out,{recursive:true})
const ff=fs.realpathSync('ffmpeg.exe')
process.env.FFMPEG_PATH=ff
const sync=(mode,name,p)=>execFileSync(process.execPath,['tests/audio-sync.mjs',mode,name,p],{windowsHide:true,encoding:'utf8'}).trim()
const timeline=(id,op,b={},status=200)=>api('timeline',{id,op,...b},status)
const audio=(id,op,b={},status=200)=>api('audio',{id,op,...b},status)
async function load(id,route,file,name,status=200,extra={}){
 const r=await fetch(url+'/'+route+'/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream',
  'X-File-Name':encodeURIComponent(name),...extra},body:fs.readFileSync(file)})
 const value=await r.json()
 assert.equal(r.status,status,value.error)
 return value
}
async function render(id,sequence,revision,opts={}){
 const req={sequence,revision,token:uid(),allowDraft:true,...opts}
 const {id:job}=await timeline(id,'render',req)
 assert.equal((await timeline(id,'render',req)).id,job)
 for(const deadline=Date.now()+180000;Date.now()<deadline;await delay(150)){
  const r=(await timeline(id,'renders',{sequence})).renders.find(x=>x.id===job)
  if(r?.state==='COMPLETED')return r
  if(r?.state==='FAILED')throw Error(r.error)
 }
 throw Error('Hết thời gian render.')
}
const label=(t,role)=>{t.mixer={...mixerOf(t),role};return t}
const cmd=args=>execFileSync(ff,['-nostdin','-hide_banner','-v','error','-y',...args],{windowsHide:true,maxBuffer:64*1024*1024})
const report={sync:{},metadata:[],ui:{},checks:[]}
const pass=(name,details)=>{report.checks.push({name,details});console.log('PASS',name,JSON.stringify(details??''))}
let browser
try{
 const project=await makeBoard(await sample(0),{preferred:3},false,doc=>{
  doc.shots[0].dialogue='Lan • Chuyến tàu vừa đến.'
  doc.shots[1].narration='Ngoài sân ga, gió vẫn thổi.'
 })
 const {id}=project
 const generated=await create(project,{settings:{mode:'MOCK_GENERATION',height:144}})
 await complete(project,generated.id)
 const handoff=await timeline(id,'create',{...args(project)})
 const root={sequence:handoff.id}
 const base=await timeline(id,'get',root)
 const caps=await audio(id,'capabilities')
 assert.equal(caps.offline,true)
 assert(caps.filters.loudnorm&&caps.filters.alimiter)
 const denied=await audio(id,'cloud',{operation:'tts'},403)
 assert.equal(denied.error,'Đã hết Token API, vui lòng nạp thêm hoặc đổi API khác để tiếp tục sử dụng')
 const health=await (await fetch(url+'/health')).json()
 assert.equal(health.liveText,'disabled')
 pass('Ngoại tuyến, capability FFmpeg và chặn AI', {voices:caps.voices,denied:denied.error})
 const suggestions=await audio(id,'suggest',{...root,revision:1})
 assert(suggestions.cues.length>0)
 assert.deepEqual((await audio(id,'suggest',{...root,revision:1})).cues.map(x=>x.id),suggestions.cues.map(x=>x.id))
 for(const [name,frames,fps] of [['short',288,24],['trim',312,24],['long',7200,24],['ntsc',9000,30000/1001]]){
  sync('make',name,dir)
  const fixture=JSON.parse(fs.readFileSync(dir+'/'+name+'.json'))
  const asset=await load(id,'audio-upload',dir+'/'+name+'.wav','Ñ • Âm chuẩn '+name+'.wav')
  assert.equal(asset.samples48,fixture.total)
  let sequence=handoff.id
  let doc=structuredClone(base.doc)
  if(name!=='short'){
   const blank=await timeline(id,'create',{title:'Đo đồng bộ '+name})
   sequence=blank.id
   const video=name==='trim'?'Trim-13s.mp4':'Rough-Cut-5m.mp4'
   let v
   if(name==='ntsc'){
    const source=home+'/ntsc.mp4'
    cmd(['-f','lavfi','-i','color=0x242c3d:s=256x144:r=30000/1001','-frames:v','9000','-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast',source])
    v=await load(id,'timeline-upload',source,name+'.mp4')
   }else if(name==='trim'){
    const source=home+'/before-trim.mp4'
    cmd(['-i','examples/phase06/'+video,'-vf','tpad=stop_mode=clone:stop_duration=1','-frames:v','336','-an','-c:v','libx264','-preset','ultrafast',source])
    v=await load(id,'timeline-upload',source,name+'.mp4')
   }else v=await load(id,'timeline-upload','examples/phase06/'+video,name+'.mp4')
   const meta=v.meta??v
   doc=defaults('Đo '+name,fps,meta.width,meta.height)
   if(name==='ntsc')doc.fpsRatio=[30000,1001]
   const n=name==='long'?50:1,step=frames/n
   doc.tracks[0].clips=Array.from({length:n},(_,i)=>clip('video',i*step,name==='trim'?336:step,{source:v.id,trim:i*step,label:'Hình '+(i+1),muted:true}))
   if(name==='trim')trim(doc,doc.tracks[0].clips[0].id,'end',312)
  }
  doc.tracks[0].muted=true
  doc.master={...baseMix}
  label(doc.tracks[1],'dialogue').clips=[clip('audio',0,frames,{source:asset.id,label:'Tín hiệu đồng bộ'})]
  doc.tracks[2].language='vi'
  doc.tracks[2].clips=parseCues(fs.readFileSync(dir+'/'+name+'.srt','utf8'),doc).map(x=>clip('subtitle',x.start,x.length,x))
  assert.equal(unitsAt(doc,frames),fixture.total)
  if(name==='short'){
   doc.voiceCues=suggestions.cues
   doc.voiceCues.push(cueFields({text:'The last train is here.',speaker:'Narrator',lang:'en',frame:110,frames:70}))
   const c=doc.voiceCues[0]
   c.take=uid();c.takes=[{id:c.take,media:asset.id,label:'Tín hiệu tham chiếu',source:'imported',stamp:textStamp(c.text),approval:'approved',locked:true,in:0,frames,created:new Date().toISOString()}]
  }
  const saved=await timeline(id,'save',{sequence,revision:1,doc})
  const revision=saved.revision
  const a=await render(id,sequence,revision,{audio:true,stems:name==='short'})
  const v=await render(id,sequence,revision,{language:'vi'})
  assert.equal(a.result.samples,fixture.total)
  assert.equal(v.result.frames,frames)
  assert.equal(v.result.audioSamples,fixture.total)
  assert(v.result.burnSubtitles)
  if(name==='short'){
   assert.equal(Object.keys(a.result.files).length,8)
   assert(Object.values(a.result.files).every(x=>x.samples===fixture.total&&x.rate===48000))
   assert.equal(JSON.parse(sync('check',name,home+'/'+a.result.files.dialogue.file)).tailSamples,0)
  }
  const wav=JSON.parse(sync('check',name,home+'/'+a.file))
  const mp4=JSON.parse(sync('check',name,home+'/'+v.file))
  assert.equal(wav.tailSamples,0)
  const log=spawnSync(ff,['-hide_banner','-nostdin','-i',home+'/'+v.file,'-vf','showinfo','-af','ashowinfo','-frames:v','2','-frames:a','2','-f','null','-'],{encoding:'utf8',windowsHide:true}).stderr
  const pts=log.split(/\r?\n/).filter(s=>/n:\s*0\s+pts:/.test(s)).map(x=>({type:x.includes('ashowinfo')?'audio':'video',pts:Number(/pts:\s*(-?\d+)/.exec(x)[1])}))
  assert.equal(pts.length,2);assert(pts.every(o=>o.pts===0))
  const expected=doc.tracks[2].clips.map(c=>[c.start,c.length,c.text])
  for(const format of ['srt','vtt'])assert.deepEqual(parseCues(exportSubtitles(doc,format,'vi'),doc,format).map(c=>[c.start,c.length,c.text]),expected)
  report.sync[name]={wav,mp4,pts,frames,samples:fixture.total,seconds:v.result.seconds,sequence,id,revision}
  pass('Đồng bộ '+name,report.sync[name])
  fs.copyFileSync(home+'/'+v.file,out+'/'+name+'.mp4')
  if(name==='short'||process.env.KH_KEEP_LONG_WAV==='1')fs.copyFileSync(home+'/'+a.file,out+'/'+name+'.wav')
  if(name==='short'){
   const en=saved.doc.voiceCues.find(c=>c.lang==='en')
   if(caps.voices.length){
    const voice=await audio(id,'voice',{sequence,revision,cue:en.id,mode:'local',voice:caps.voices[0].name})
    assert(voice.samples48>0&&voice.origin==='local'&&voice.cost===0)
    pass('Windows Speech tiếng Anh tạo WAV thật', {voice:voice.voice,samples:voice.samples48})
   }
   const bare=await render(id,sequence,revision,{burnSubtitles:false})
   const capture=(job,frame)=>cmd(['-ss',String(frame/fps),'-i',home+'/'+job.file,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
   assert(capture(v,12).compare(capture(bare,12))!==0)
   const last=fixture.frames.at(-1)
   assert(capture(v,last).compare(capture(bare,last))!==0)
   pass('Phụ đề thật trên khung hình đầu/cuối và chế độ tắt')
   const manifest=await audio(id,'manifest',{sequence,revision})
   const verify=await audio(id,'verify-manifest',{sequence,revision,manifest})
   assert(verify.sources.every(s=>s.intact&&s.originalIntact!==false))
   assert.equal(verify.outputs.length,3)
   await audio(id,'verify-manifest',{sequence,revision,manifest:{...manifest,fingerprint:'tampered'}},409)
   const changed=structuredClone(saved.doc)
   changed.voiceCues[0].takes[0].in++
   await timeline(id,'save',{sequence,revision,doc:changed},400)
   changed.voiceCues[0].takes[0].in--
   changed.voiceCues[0].text+=' đã sửa.'
   const edit=await timeline(id,'save',{sequence,revision,doc:changed})
   assert.equal(edit.doc.voiceCues[0].takes[0].approval,'approved')
   await timeline(id,'save',{sequence,revision,doc:changed},409)
   const l=await api('board',{id,op:'list'})
   const backup=await api('backup',{id,rev:l.rev})
   const copy=await api('recover',{id,snapshot:backup.id})
   const restored=(await timeline(copy.id,'list')).timelines[0]
   const revived=await timeline(copy.id,'get',{sequence:restored.id})
   assert(revived.doc.voiceCues[0].takes[0].locked)
   const copied=revived.renders.find(m=>m.request.stems)
   assert.equal(copied.result.files.dialogue.sha,a.result.files.dialogue.sha)
   assert(fs.existsSync(home+'/'+copied.result.files.dialogue.file))
   const first=await audio(id,'waveform',{source:asset.id,start:0,duration:4,bins:120})
   const again=await audio(id,'waveform',{source:asset.id,start:0,duration:4,bins:120})
   assert(first.values.some(x=>x>0)&&again.cached)
   pass('Manifest kiểm hash, xung đột revision, take khóa, cache waveform và full restore')
  }
 }
 const long=report.sync.long
 const source=(await timeline(id,'get',{sequence:long.sequence})).doc.tracks[0].clips[0].source
 for(const count of [10,50,100,500]){
  const d=defaults('Benchmark '+count)
  d.tracks[0].clips=Array.from({length:count},(_,i)=>clip('video',i*12,12,{source,trim:0}))
  const start=performance.now(),json=JSON.stringify(validate(d)),elapsed=performance.now()-start
  const seq=await timeline(id,'create',{title:d.title})
  const round=performance.now()
  const result=await timeline(id,'save',{sequence:seq.id,revision:1,doc:d})
  const got=await timeline(id,'get',{sequence:seq.id,version:result.revision})
  assert.equal(got.doc.tracks[0].clips.length,count)
  report.metadata.push({count,bytes:Buffer.byteLength(json),serializeMs:elapsed,saveReadMs:performance.now()-round})
 }
 pass('Benchmark metadata 10/50/100/500',report.metadata)
 if(process.env.PW){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome',
   args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
  for(const name of ['short','long']){
   const s=report.sync[name]
   const page=await browser.newPage({viewport:{width:1536,height:960}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   let releaseCapabilities
   if(name==='short'){
    const pendingCapabilities=new Promise(resolve=>{releaseCapabilities=resolve})
    await page.route('**/audio',async route=>{
     if(route.request().postDataJSON()?.op==='capabilities')await pendingCapabilities
     await route.continue()
    })
   }
   await page.goto(url+'/timeline.html?id='+s.id+'&sequence='+s.sequence+'&audio=1')
   await page.locator('#audioWorkspace').waitFor()
   const ruler=page.locator('.ruler')
   await page.locator('.timeline-clip').first().waitFor()
   const seek=[]
   for(const x of name==='short'?[270,295,284]:[560,590,575]){
    const start=performance.now()
    await ruler.click({position:{x,y:12}})
    await page.waitForFunction(()=>document.querySelector('#clock').dataset.seekReadyMs!==undefined)
    seek.push({wallMs:Math.round(performance.now()-start),decodeMs:Number(await page.locator('#clock').getAttribute('data-seek-ready-ms'))})
   }
   await page.locator('#play').click()
   await page.waitForTimeout(350)
   await page.locator('#play').click()
   const clock=await page.locator('#clock').textContent()
   await page.waitForTimeout(150)
   assert.equal(await page.locator('#clock').textContent(),clock)
   await page.getByRole('button',{name:'Bộ trộn',exact:true}).click()
   await page.locator('.clip-wave[data-wave-ms]').first().waitFor()
   const wave=Number(await page.locator('.clip-wave[data-wave-ms]').first().getAttribute('data-wave-ms'))
   const memory=await page.evaluate(()=>performance.memory?.usedJSHeapSize??null)
   report.ui[name]={seek,wave,memory,errors}
   assert.deepEqual(errors,[])
   if(name==='short'){
    await page.getByRole('button',{name:'Lời thoại & take',exact:true}).click()
    await page.getByRole('button',{name:'＋ Câu thoại',exact:true}).click()
    await page.getByRole('button',{name:'Bật micro và thu'}).click()
    releaseCapabilities()
    await page.getByText('Đang thu âm',{exact:true}).waitFor()
    await page.waitForTimeout(650)
    await page.getByRole('button',{name:'Dừng thu',exact:true}).click()
    await page.getByRole('button',{name:'Lưu bản thu thành take'}).click()
    await page.getByRole('button',{name:'Nghe A',exact:true}).waitFor()
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
    await page.getByRole('button',{name:'Bật micro và thu'}).click()
    await page.locator('#toast').getByText('Micro chưa cấp quyền hoặc không khả dụng.',{exact:false}).waitFor()
    await page.screenshot({path:out+'/desktop.png'})
   }
   await page.close()
  }
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const s=report.sync.short
  await p.goto(url+'/timeline.html?id='+s.id+'&sequence='+s.sequence+'&audio=1')
  await p.locator('#audioWorkspace').getByRole('button',{name:'Phụ đề',exact:true}).click()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.screenshot({path:out+'/mobile.png',fullPage:true})
  pass('Trình duyệt desktop/mobile giả lập, seek, waveform, thu bằng thiết bị giả lập và từ chối micro',report.ui)
 }
}finally{
 fs.writeFileSync(out+'/evidence.json',JSON.stringify(report,null,2))
 await browser?.close()
 await stop()
}
