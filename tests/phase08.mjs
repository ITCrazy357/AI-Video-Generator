import {mediaTools} from '../backend/media-tools.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {setTimeout as delay} from 'node:timers/promises'
import {api,home,url,stop} from './harness.mjs'
import {sample,makeBoard,args,create,complete} from './phase06-fixtures.mjs'
import {clip,defaults,dissolve,exportSRT,lengthOf,parseSRT,remove,split,track,trim,validate} from '../shared/timeline-model.mjs'

const folder='examples/phase08'
fs.mkdirSync(folder,{recursive:true})
const srt='1\n00:00:00,500 --> 00:00:02,500\nChuyến tàu cuối\n\n2\n00:00:04,000 --> 00:00:05,000\nMột lời chào.\n'
const cmd=args=>execFileSync(mediaTools().ffmpeg,['-v','error','-nostdin','-y',...args],{encoding:'utf8',windowsHide:true})
const ts=(id,op,b={},status=200)=>api('timeline',{id,op,...b},status)
const report=[]
let browser
const pass=x=>{report.push(x);console.log(report.length,'PASS',x)}
async function upload(id,file,name,status=200){
 const response=await fetch(url+'/timeline-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(name)},body:fs.readFileSync(file)})
 const body=await response.json();assert.equal(response.status,status,body.error);return body
}
async function wait(id,sequence,job,accepted=['COMPLETED'],timeout=90000){
 const t=Date.now()+timeout
 while(Date.now()<t){
  const r=(await ts(id,'renders',{sequence})).renders.find(x=>x.id===job)
  if(r&&accepted.includes(r.state))return r
  if(r?.state==='FAILED')throw Error(r.error)
  await delay(100)
 }
 throw Error('Timeline render timeout')
}
const val=fn=>assert.doesNotThrow(fn)
try{
 const doc=defaults('Đơn vị test')
 doc.tracks[0].clips=[clip('video',0,96,{source:crypto.randomUUID()}),clip('video',96,96,{source:crypto.randomUUID()})]
 const second=doc.tracks[0].clips[1]
 dissolve(doc,second.id,12);assert.equal(second.start,84);assert.equal(lengthOf(doc),180)
 val(()=>validate(doc))
 assert.throws(()=>split(doc,second.id,86))
 const part=split(doc,second.id,129);assert.equal(part.trim,45);val(()=>validate(doc))
 trim(doc,part.id,'end',170);assert.equal(lengthOf(doc),170)
 remove(doc,part.id,true);assert.equal(lengthOf(doc),129)
 doc.tracks[2].clips=parseSRT(srt,24)
 assert.match(exportSRT(doc),/00:00:00,500 --> 00:00:02,500/)
 assert.throws(()=>parseSRT('1\n00:99:00,500 --> 00:00:02,500\nSai',24))
 pass('Frame math, dissolve, trim, split, ripple, validation and UTF-8 SRT')
 const setup=await makeBoard(await sample(),{preferred:3})
 const {id}=setup
 const renderBatch=await create(setup,{settings:{mode:'MOCK_GENERATION',height:144}})
 await complete(setup,renderBatch.id)
 const made=await ts(id,'create',{...args(setup)})
 const sequence=made.id
 let detail=await ts(id,'get',{sequence})
 assert.equal(detail.doc.tracks[0].clips.length,4);assert.equal(lengthOf(detail.doc),288)
 assert(Object.values(detail.qc).every(x=>x.qualityStatus==='NEEDS_REVIEW'))
 const firstRender={sequence,revision:1,token:crypto.randomUUID(),burnSubtitles:false}
 await ts(id,'render',firstRender,409)
 const ticket=await ts(id,'render',{...firstRender,allowDraft:true})
 assert.equal((await ts(id,'render',{...firstRender,allowDraft:true})).id,ticket.id)
 const baseline=await wait(id,sequence,ticket.id)
 assert.equal(baseline.result.frames,288);assert.equal(baseline.result.seconds,12)
 pass('Handoff from approved storyboard, QC warning, idempotent export and 12 seconds')
 const wave=home+'/bell.wav',image=home+'/overlay.jpg'
 cmd(['-f','lavfi','-i','sine=f=640:r=48000','-t','12','-c:a','pcm_s16le',wave])
 cmd(['-f','lavfi','-i','color=c=red:size=256x144','-frames:v','1','-threads','1','-update','1',image])
 const audio=await upload(id,wave,'Chuông.wav'),still=await upload(id,image,'Overlay.jpg')
 await upload(id,wave,'Sai.png',400)
 const edited=structuredClone(detail.doc)
 edited.tracks[2].clips=parseSRT(srt,24)
 edited.tracks[1].clips.push(clip('audio',0,288,{source:audio.id,label:'Âm thanh thử',volume:.6,fadeIn:6,fadeOut:12}))
 const overlay=track('video','Lớp ảnh')
 overlay.clips.push(clip('image',24,24,{source:still.id,opacity:.6,label:'Ảnh chồng'}))
 edited.tracks.splice(1,0,overlay)
 dissolve(edited,edited.tracks[0].clips[1].id,12)
 const v2=await ts(id,'save',{sequence,revision:1,doc:edited})
 assert.equal(v2.revision,2)
 await ts(id,'save',{sequence,revision:1,doc:edited},409)
 const aud=await ts(id,'render',{sequence,revision:2,token:crypto.randomUUID(),allowDraft:true})
 const rich=await wait(id,sequence,aud.id)
 assert.equal(rich.result.frames,288);assert(rich.result.burnSubtitles);assert.match(rich.result.meta.audio,/48000 Hz/)
 const md5=cmd(['-i',home+'/'+rich.file,'-map','0:v:0','-f','framemd5','-'])
 assert.equal(md5.split('\n').filter(x=>x.startsWith('0,')).length,288)
 const audioLevel=spawnSync(mediaTools().ffmpeg,['-hide_banner','-nostdin','-i',home+'/'+rich.file,'-map','0:a:0','-af','volumedetect','-f','null','-'],{encoding:'utf8',windowsHide:true})
 const level=/max_volume: (-?[\d.]+) dB/.exec(audioLevel.stderr)
 assert(level&&+level[1]>-35,'Kết quả trộn âm không có sóng kiểm chứng.')
 const bare=await ts(id,'render',{sequence,revision:2,token:crypto.randomUUID(),burnSubtitles:false,allowDraft:true})
 const noCaption=await wait(id,sequence,bare.id)
 const pixel=(file,filter,time)=>execFileSync(mediaTools().ffmpeg,['-v','error','-ss',time,'-i',home+'/'+file,'-vf',filter,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'],{windowsHide:true})
 const color=pixel(rich.file,'scale=1:1','1.300')
 assert(color[0]>color[1]+35,'Ảnh đỏ không xuất hiện ở lớp overlay.')
 const caption=pixel(rich.file,'crop=200:40:28:104','1.300')
 const clean=pixel(noCaption.file,'crop=200:40:28:104','1.300')
 assert(caption.reduce((n,x,i)=>n+Math.abs(x-clean[i]),0)>25000,'Bản burn-in không khác bản không có phụ đề.')
 fs.copyFileSync(home+'/'+rich.file,folder+'/Timeline-Demo.mp4')
 fs.writeFileSync(folder+'/Timeline-Demo.srt',exportSRT(edited))
 pass('Imported audio and image, layer opacity, 12-frame dissolve, burnt Vietnamese subtitles and verified MP4')
 const verifyArtifacts=await ts(id,'get',{sequence,version:1})
 assert.equal(verifyArtifacts.doc.tracks.length,3)
 const other=(await sample(2)).id
 await ts(other,'get',{sequence},404)
 const b=await api('board',{id,op:'list'})
 const saved=await api('backup',{id,rev:b.rev})
 const duplicate=await api('duplicate',{id,rev:b.rev})
 const restored=await api('recover',{id,snapshot:saved.id})
 for(const copy of [duplicate,restored]){
  const rows=await ts(copy.id,'list')
  const tl=await ts(copy.id,'get',{sequence:rows.timelines[0].id})
  assert.equal(tl.revision,2);assert.equal(tl.history.length,2)
  assert(tl.sources.some(x=>x.kind==='audio'&&x.path.includes(copy.id)))
  assert(tl.renders.some(x=>x.result?.frames===288&&x.file.includes(copy.id)))
 }
 pass('Read-only prior version, project isolation, full backup and duplicate preserve tracks, renders and media')
 {
  browser=await createRequire(import.meta.url)(process.env.PW||'playwright-core').chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1536,height:980},acceptDownloads:true})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url+'/timeline.html?id='+id+'&sequence='+sequence)
  await page.waitForSelector('.timeline-clip')
  const firstClip=page.locator('.timeline-clip[data-kind=video]').first()
  await firstClip.click()
  const handle=await firstClip.locator('.trim-handle.left').boundingBox()
  await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down()
  await page.mouse.move(handle.x+handle.width/2+25,handle.y+handle.height/2);await page.mouse.up()
  await page.waitForFunction(()=>Number(document.querySelector('#inspector input[type=number]').value)>0)
  await page.getByRole('button',{name:'Hoàn tác'}).click()
  assert.equal(await page.getByLabel('Bắt đầu (frame)').inputValue(),'0')
  const overlayClip=page.locator('.timeline-clip[data-kind=image]').first()
  const bounds=await overlayClip.boundingBox()
  await page.mouse.move(bounds.x+12,bounds.y+15);await page.mouse.down()
  await page.mouse.move(bounds.x+42,bounds.y+15);await page.mouse.up()
  await overlayClip.click()
  assert(+await page.getByLabel('Bắt đầu (frame)').inputValue()>24,'Kéo clip không đổi vị trí.')
  await page.getByRole('button',{name:'Hoàn tác'}).click()
  await page.getByRole('button',{name:'Đánh dấu'}).click()
  await page.waitForSelector('[data-marker]')
  await page.getByRole('button',{name:'Hoàn tác'}).click()
  assert.equal(await page.locator('[data-marker]').count(),0)
  await page.getByRole('button',{name:'Làm lại'}).click()
  await page.waitForSelector('[data-marker]')
  await page.getByRole('button',{name:'Lưu',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('#sync').textContent.includes('Đã lưu'))
  await page.reload();await page.waitForSelector('[data-marker]')
  await page.locator('.timeline-clip').first().click()
  await page.getByRole('button',{name:'Tới đầu clip'}).click()
  await page.screenshot({path:folder+'/desktop.png'})
  await page.click('#srt');const dl=page.waitForEvent('download')
  await page.getByRole('button',{name:'Tải SRT'}).click()
  assert((await dl).suggestedFilename().endsWith('.srt'))
  await page.locator('#dialog button').first().click()
  for(const width of [320,390,768]){
   await page.setViewportSize({width,height:840})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  }
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:folder+'/mobile.png'})
  assert.deepEqual(errors,[])
  pass('Desktop/mobile, drag trim and move, marker undo/redo, autosave and reload, SRT download')
 }
}finally{await browser?.close();await stop();fs.writeFileSync(folder+'/tests.txt',report.map((x,i)=>(i+1)+' PASS '+x).join('\n')+'\n')}
