import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {api,home,url,stop,boot} from './harness.mjs'
import {sample} from './phase06-fixtures.mjs'
import {defaults,clip} from '../shared/timeline-model.mjs'
import {presetOutput,outputPlan} from '../shared/export-profile.mjs'
import {ff as binary} from '../backend/config.mjs'
import {chooseEncoder} from '../backend/export-encoder.mjs'

const ff=args=>execFileSync(binary,['-v','error','-nostdin','-y',...args])
let browser
try{
 const {id}=await sample()
 const timeline=(op,args={},status)=>api('timeline',{id,op,...args},status)
 assert.equal((await timeline('list')).advancedExport,true)
 const {id:sequence}=await timeline('create',{title:'Xuất đa nền tảng'})
 const source=home+'/source.mp4'
 ff(['-f','lavfi','-i','color=red:s=640x360:r=24:d=1','-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=1',
  '-c:v','libx264','-c:a','aac',source])
 async function upload(file,name){
  const res=await fetch(url+'/timeline-upload/'+id,{method:'POST',
   headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':name},body:fs.readFileSync(file)})
  const asset=await res.json()
  assert.equal(res.status,200,asset.error)
  return asset.id
 }
 const red=await upload(source,'red.mp4')
 const doc=defaults('Bản thử')
 doc.tracks[0].clips.push(clip('video',0,13,{source:red}))
 doc.tracks[2].clips.push(clip('subtitle',0,12,{text:'Chuyến tàu cuối'}))
 const {revision}=await timeline('save',{sequence,revision:1,doc})
 const saved=await timeline('get',{sequence})
 const base=presetOutput('youtube')
 const ticket={sequence,revision,token:crypto.randomUUID(),output:base}
 for(const change of [{value:0},{value:101},{value:1.1},{fps:'29.97'},{size:'4320'},{aspect:'2:1'},{encoder:'nvenc'},
  {codec:'x264'},{fit:'stretch'},{control:'crf',value:18,encoder:'auto'},{args:[]}]){
  await timeline('render',{...ticket,output:{...base,...change}},400)
 }
 for(const change of [{audio:true},{preview:true},{output:null}])await timeline('render',{...ticket,...change},400)
 assert.equal((await timeline('renders',{sequence})).renders.length,0)
 const p=outputPlan({fpsRatio:[30000,1001]},9000,base)
 assert.equal(p.frames,9009)
 const signal=new AbortController().signal
 const gpu={...base,encoder:'auto'}
 assert.equal((await chooseEncoder(gpu,p,signal,async()=>({frames:1}))).name,'h264_nvenc')
 assert.equal((await chooseEncoder(gpu,p,signal,async()=>{throw Error()})).fallback,true)
 console.log('PASS validation, rational cadence and simulated device selection')
 async function wait(job){
  for(let i=0;i<1200;i++){
   const j=(await timeline('renders',{sequence})).renders.find(x=>x.id===job)
   if(j?.state==='COMPLETED')return j.result
   if(j?.state==='FAILED')throw Error(j.error)
   await delay(200)
  }
  throw Error('Timeout')
 }
 const cases=[
  [{...presetOutput('tiktok'),size:'720',encoder:'auto'},720,1280,16],
  [{...presetOutput('reels'),size:'720',fit:'crop',fps:'60/1'},720,1280,33],
  [{...presetOutput('square'),fps:'30000/1001'},1080,1080,16],
  [{...base,size:'1440',fps:'source',codec:'hevc',control:'crf',value:23},2560,1440,13],
  [{...base,size:'2160',fps:'24/1',control:'crf',value:20},3840,2160,13]
 ]
 for(const [output,width,height,frames] of cases){
  const req={...ticket,token:crypto.randomUUID(),output}
  const job=await timeline('render',req)
  assert.equal((await timeline('render',req)).id,job.id)
  await timeline('render',{...req,output:{...output,fit:output.fit==='crop'?'contain':'crop'}},409)
  const r=await wait(job.id)
  assert.deepEqual([r.width,r.height,r.frames,r.audioSamples,r.meta.codec,r.draft,r.burnSubtitles],[width,height,frames,26000,output.codec,false,true])
  const file=home+'/'+r.file
  const bytes=fs.readFileSync(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),r.meta.sha)
  assert(bytes.indexOf('moov')<bytes.indexOf('mdat'))
  if(width===720){
   const rgb=ff(['-i',file,'-vf','scale=16:16','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
   assert(rgb[(8*16+8)*3]>180)
   assert(output.fit==='contain'?rgb[0]<15:rgb[0]>180)
  }
  const audio=ff(['-i',file,'-vn','-ac','1','-ar','48000','-f','s16le','-'])
  assert(Math.abs(audio.length/2-26000)<1024&&audio.some(x=>x>0))
  console.log('PASS',width,height,frames,r.encoder,r.fpsRatio.join('/'),r.meta.bytes)
 }
 assert.deepEqual((await timeline('get',{sequence})).doc,saved.doc)
 if(process.env.PW){
  browser=await createRequire(import.meta.url)(process.env.PW).chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1366,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url+'/timeline.html?id='+id+'&sequence='+sequence)
  await page.waitForSelector('.timeline-clip')
  await page.click('#export')
  const box=page.locator('#dialog')
  await box.getByLabel('Cấu hình xuất').selectOption('tiktok')
  assert.match(await box.locator('output').innerText(),/1080 × 1920/)
  await box.getByLabel('Bản xem trước nhẹ').check()
  assert(await box.locator('.export-grid').isHidden())
  await box.getByLabel('Bản xem trước nhẹ').uncheck()
  for(const [width,height] of [[1366,900],[390,844]]){
   await page.setViewportSize({width,height})
   assert(await box.evaluate(d=>d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().width<=innerWidth))
   await box.screenshot({path:home+'/dialog-'+width+'.png'})
  }
  const posted=page.waitForResponse(r=>r.url()===url+'/timeline'&&r.request().postDataJSON()?.op==='render')
  await box.getByText('Đưa vào hàng đợi').click()
  const job=await (await posted).json()
  const rendered=await wait(job.id)
  assert.equal(rendered.height,1920)
  await page.waitForSelector('.job:first-child button:text("Thông số JSON")')
  const download=page.waitForEvent('download')
  await page.locator('.job:first-child').getByText('Thông số JSON').click()
  const manifest=JSON.parse(fs.readFileSync(await (await download).path()))
  assert.equal(manifest.sha256,rendered.meta.sha)
  assert(!JSON.stringify(manifest).includes('storage/'))
  assert.deepEqual(errors,[])
  console.log('PASS desktop/mobile dialog, queue and receipt')
 }
 const movie=defaults('Thung lũng thức giấc',24,1280,720)
 const lines=['Bình minh chạm vào rừng thông.','Gió đưa ta rời mặt đất.','Thung lũng đã thức giấc.']
 for(const [i,text] of lines.entries()){
  const source=await upload('demo/'+(i+1)+'.mp4','shot'+i+'.mp4')
  movie.tracks[0].clips.push(clip('video',96*i,96,{source}))
  movie.tracks[2].clips.push(clip('subtitle',96*i+6,84,{text}))
 }
 const music=await upload('frontend/demo/media/score.r1.m4a','music.m4a')
 movie.tracks[1].clips.push(clip('audio',0,288,{source:music,fadeOut:12}))
 const version=await timeline('save',{sequence,revision,doc:movie})
 const final=await timeline('render',{...ticket,revision:version.revision})
 async function until(job,state){
  for(let i=0;i<400;i++){
   const j=(await timeline('renders',{sequence})).renders.find(x=>x.id===job)
   if(j.state===state)return j
   assert(!['COMPLETED','FAILED','CANCELLED'].includes(j.state),j.error||j.state)
   await delay(50)
  }
  throw Error('Timeout '+state)
 }
 await until(final.id,'RUNNING')
 await stop()
 await boot()
 const result=await wait(final.id)
 const recovered=await until(final.id,'COMPLETED')
 assert.deepEqual(recovered.request.output,base)
 assert.equal(recovered.attempts,2)
 assert.deepEqual([result.frames,result.audioSamples,result.width,result.height,result.seconds,result.burnSubtitles],
  [360,576000,1920,1080,12,true])
 assert.deepEqual((await timeline('get',{sequence,version:revision})).doc,saved.doc)
 fs.copyFileSync(home+'/'+result.file,home+'/KhungHinh-Phase10-1080p.mp4',fs.constants.COPYFILE_EXCL)
 console.log('PASS restart, three shots, music and subtitles, 12 s at 30 FPS',result.meta.sha)
 const cancelled=await timeline('render',{...ticket,revision:version.revision,token:crypto.randomUUID()})
 await until(cancelled.id,'RUNNING')
 await timeline('job',{job:cancelled.id,action:'cancel'})
 assert.equal((await until(cancelled.id,'CANCELLED')).file,null)
 console.log('PASS active export cancellation')
}finally{await browser?.close();await stop()}
