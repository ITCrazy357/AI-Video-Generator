import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {fromProject,splitScript,readings,retime,fitVoices,lengthFrames} from '../shared/story.mjs'
import {home,api,url,stop,assertIntegrity,fixtureWrite} from './harness.mjs'
process.env.KH_HOME=home
const {ff,config}=await import('../backend/config.mjs')
assert.equal(config.home,home)
const {partition}=await import('../backend/pipeline/story-media.mjs')

const processMedia=args=>execFileSync(ff,['-v','error','-y',...args],{cwd:home,windowsHide:true})
const probe=(file,...args)=>JSON.parse(execFileSync(config.ffprobe,['-v','error','-of','json',...args,file],{cwd:home,windowsHide:true}))
const post=(action,b={},status)=>api('pipeline',{op:'story',action,...b},status)
async function upload(id,file,route='timeline'){
 const res=await fetch(url+'/'+route+'-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':file},body:fs.readFileSync(path.join(home,file))})
 const m=await res.json()
 assert.equal(res.status,200,m.error)
 return m.id
}
try{
 const test={scenes:splitScript('[00:00:01] Lan: Hẹn ở Huế (quê tôi). [nhạc]\n00:00:03,000 --> 00:00:06,000 An: (thì thầm) Được rồi!',6)}
 assert.equal(readings(test)['loi-doc.txt'],'Hẹn ở Huế (quê tôi).\nĐược rồi!')
 assert.equal(readings(test,'An')['loi-doc.txt'],'Được rồi!')
 const drift={scenes:splitScript('Một\nHai\nBa',12)}
 const ids=drift.scenes.map(s=>s.lines[0].id)
 fitVoices(drift,[{samples48:192001},{samples48:192001},{samples48:192001}])
 assert.equal(lengthFrames(drift),289)
 assert.deepEqual(drift.scenes.map(s=>s.lines[0].id),ids)
 assert.throws(()=>fitVoices(drift,[{samples48:384000},{samples48:1},{samples48:1}]))
 assert.equal(lengthFrames(drift),289)
 const doc={title:'Ba sắc màu',count:3,secs:4,ratio:'9:16',shots:[],audio:true}
 let p=await api('create',{doc})
 const d=fromProject(p)
 d.source='Lan: Xin chào.\nTôi đến đây.\nMình cùng đi nhé!'
 d.scenes=splitScript(d.source,12)
 d.approved=true
 d.step=3
 assert.equal(readings(d)['loi-doc.txt'],'Xin chào.\nTôi đến đây.\nMình cùng đi nhé!')
 const req=()=>({id:p.id,rev:p.rev})
 async function save(){
  const r=await post('save',{...req(),title:p.title,story:d})
  p.rev=r.rev
  Object.assign(d,r.story)
 }
 async function render(){
  const r=await post('render',{...req(),hold:true})
  p.rev=r.rev
  await post('cancelRender',{...req(),run:crypto.randomUUID()},409)
  for(let i=0;i<900;i++){
   const {result}=await post('status',req())
   if(result.file)return result.file
   if(!['RUNNING','CREATED'].includes(result.state))throw Error(JSON.stringify(result))
   await delay(400)
  }
  throw Error('Render timeout')
 }
 const colors=['red','lime','blue']
 for(const [i,color] of colors.entries()){
  const file=color+'.mp4'
  processMedia(['-f','lavfi','-i','color='+color+':s=180x320:r=24:d=4','-f','lavfi','-i','sine=f=200:d=4','-c:v','libx264','-c:a','aac',file])
  const q=d.scenes[i].shots[0]
  q.video=await upload(p.id,file)
  q.approved=true
 }
 await save()
 assert.equal((await post('open',req())).story.step,3)
 await post('save',{...req(),title:'Sai',story:d,rev:1},409)
 const other=await api('create',{doc})
 await post('save',{id:other.id,rev:1,title:'Khác',story:d},400)
 d.scenes[2].shots[0].approved=false
 await save()
 const partial=await post('capcut',req())
 assert.deepEqual(partial.missing,['003_01'])
 d.scenes[2].shots[0].approved=true
 await save()
 const pack=await post('capcut',req())
 const folder=path.join(home,'package')
 fs.mkdirSync(folder)
 execFileSync('tar',['-xf',path.join(home,pack.files[0]),'-C',folder],{windowsHide:true})
 for(let i=0;i<3;i++){
  const file=path.join(folder,'01-clips','00'+(i+1)+'_01.mp4')
  const {streams}=probe(file,'-count_frames','-show_streams')
  assert.equal(streams.length,1)
  assert.equal(+streams[0].nb_read_frames,96)
 }
 assert.equal(fs.readFileSync(path.join(folder,'05-noi-dung','loi-doc.txt'),'utf8'),readings(d)['loi-doc.txt'])
 assert.equal(partition([{name:'a',text:'a'.repeat(60)},{name:'b',text:'b'.repeat(60)}],180).length,2)
 assert.equal(partition([{name:'a',text:'a'.repeat(60)}],120),null)
 const large=path.join(home,'capacity.bin')
 fs.closeSync(fs.openSync(large,'wx'))
 fs.truncateSync(large,120*1024*1024)
 const entry={name:'sample',file:'capacity.bin'}
 assert.equal(partition([entry,entry]).length,2)
 fs.truncateSync(large,241*1024*1024)
 assert.equal(partition([entry]),null)
 fs.unlinkSync(large)
 console.log('PASS isolation, revision, independent partial and complete CapCut, extracted silent clips, partition guard')
 async function voice(i,seconds){
  const file='voice'+i+'.wav'
  processMedia(['-f','lavfi','-i','sine=f='+(500+i)+':r=48000:d='+seconds,file])
  return upload(p.id,file,'audio')
 }
 d.voices=[await voice(0,12)]
 d.confirmed=true
 d.step=4
 d.burn=true
 await save()
 const file=await render()
 const {streams}=probe(file,'-count_frames','-show_streams')
 assert.equal(+streams[0].nb_read_frames,288)
 assert.equal(streams[0].width*16,streams[0].height*9)
 assert.equal(streams[1].codec_name,'aac')
 for(let i=0;i<3;i++){
  const rgb=processMedia(['-ss',String(4*i+1),'-i',file,'-vf','scale=1:1','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
  assert.equal(rgb.indexOf(Math.max(...rgb)),i)
 }
 const pcm=processMedia(['-i',file,'-vn','-ar','8000','-ac','1','-f','s16le','-'])
 const samples=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2)
 const crossings=samples.reduce((n,s,i)=>n+Number(s>=0&&samples[i-1]<0),0)
 assert(Math.abs(crossings-6000)<30)
 console.log('PASS 288 frames, RGB order, AAC single 500Hz narration, burn',file)
 d.voices=[await voice(1,13)]
 await save()
 await post('render',req(),400)
 d.silent=true
 await save()
 const silent=await render()
 assert(processMedia(['-i',silent,'-vn','-ar','8000','-ac','1','-f','s16le','-']).every(b=>b===0))
 console.log('PASS longer voice blocked and silent rerender')
 d.silent=false
 d.voices=[await voice(20,12)]
 d.music=await voice(100,12)
 d.subtitles='WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nGiọng mới\n'
 await save()
 const withMusic=await render()
 assert.equal(+probe(withMusic,'-count_frames','-show_streams').streams[0].nb_read_frames,288)
 assert.notEqual(withMusic,file)
 console.log('PASS replacement voice plus music, ducking and WebVTT render')
 d.music=null;d.subtitles=''
 const {id:snapshot}=await api('backup',req())
 const recovered=await api('recover',{...req(),snapshot})
 const restored=await post('open',{id:recovered.id})
 assert.equal(restored.story.scenes.length,3)
 assert.equal(restored.story.voices.length,1)
 assert.notEqual(restored.story.voices[0],d.voices[0])
 assert(restored.story.scenes.every(s=>s.shots[0].takes.includes(s.shots[0].video)))
 assert.equal((await post('capcut',{id:recovered.id,rev:recovered.rev})).missing.length,0)
 console.log('PASS snapshot recovery with checked clips and separate media IDs')
 const copy=await api('duplicate',req())
 const again=await post('open',{id:copy.id})
 assert.notEqual(again.story.voices[0],d.voices[0])
 assert.equal((await post('capcut',{id:copy.id,rev:copy.rev})).missing.length,0)
 console.log('PASS duplicate remaps media')
 const source=d.scenes[0].shots[0].video
 d.scenes=splitScript(Array.from({length:30},(_,i)=>'Câu '+i).join('\n'),120)
 for(const s of d.scenes)Object.assign(s.shots[0],{video:source,approved:true})
 d.duration=120
 d.voices=[]
 for(let i=0;i<30;i++)d.voices.push(await voice(i+2,4))
 d.silent=false
 d.burn=false
 retime(d,120*24)
 await save()
 const long=await render()
 assert.equal(+probe(long,'-count_frames','-show_streams').streams[0].nb_read_frames,2880)
 assert.equal((await api('ai-settings',{op:'history',project:p.id})).length,0)
 const stamp=new Date().toISOString()
 await fixtureWrite("INSERT INTO ai_ledger(id,project,operation,task,provider,model,mode,fingerprint,reserved,actual,state,snapshot,created,updated) VALUES(?,?,?,'script','openrouter','retired','CLOUD',?,5000,4000,'SETTLED','{}',?,?)",
  crypto.randomUUID(),other.id,crypto.randomUUID(),'a'.repeat(64),stamp,stamp)
 const [legacy]=await api('ai-settings',{op:'history',project:other.id})
 assert.equal(legacy.provider,'openrouter')
 assert.equal(legacy.actual,4000)
 console.log('PASS historical provider and original cost preserved')
 console.log('PASS 120 seconds, 30 external WAVs, zero AI, '+await assertIntegrity())
}finally{await stop()}
