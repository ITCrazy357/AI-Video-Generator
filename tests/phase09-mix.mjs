import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {api,boot,home,stop,url} from './harness.mjs'
import {sample} from './phase06-fixtures.mjs'
import {clip,track,uid} from '../shared/timeline-model.mjs'
import {baseMix,clipMix,mixerOf} from '../shared/audio-model.mjs'

const ff=mediaTools().ffmpeg
const enc=(...args)=>execFileSync(ff,['-hide_banner','-nostdin','-v','error','-y',...args],{windowsHide:true,maxBuffer:12e6})
async function upload(id,path,name,status=200,stream=0){
 const response=await fetch(url+'/audio-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream',
  'X-File-Name':encodeURIComponent(name),'X-Audio-Stream':String(stream)},body:fs.readFileSync(path)})
 const a=await response.json()
 assert.equal(response.status,status,a.error)
 return a
}
const rms=(b,start,end)=>{
 let power=0
 for(let k=start;k<end;k++)power+=b.readInt16LE(k*2)**2
 return Math.sqrt(power/(end-start))
}
try{
 const {id}=await sample()
 const act=(op,b)=>api('timeline',{id,op,...b})
 const snd=(op,b)=>api('audio',{id,op,...b})
 const file=home+'/source.wav',stem=home+'/voice.wav',silent=home+'/mute.mp4',multi=home+'/multi.mp4',broken=home+'/broken.mp3'
 enc('-f','lavfi','-i','sine=r=44100:f=235:d=1','-ac','2','-c:a','pcm_s16le',file)
 enc('-f','lavfi','-i','sine=r=48000:f=630:d=2','-ac','1','-c:a','pcm_s16le',stem)
 enc('-f','lavfi','-i','color=s=256x144:r=24:d=6','-an','-c:v','libx264','-pix_fmt','yuv420p',silent)
 enc('-i',silent,'-i',file,'-i',stem,'-map','0:v','-map','1:a','-map','2:a','-c:v','copy','-c:a','aac',multi)
 fs.writeFileSync(broken,'Invalid stream')
 await upload(id,broken,'Hỏng.mp3',400)
 await upload(id,silent,'Không âm.mp4',400)
 const music=await upload(id,file,'Nhạc 44,1 stereo.wav')
 const speech=await upload(id,stem,'Thoại 48 mono.wav')
 const second=await upload(id,multi,"Xe's âm.mp4",200,1)
 assert.equal(music.samples48,48000);assert.equal(speech.samples48,96000)
 assert.equal(second.streams.length,2);assert.equal(second.originalStream,1)
 const listed=await act('list')
 const res=await fetch(url+'/timeline-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':'multi.mp4'},body:fs.readFileSync(multi)})
 const video=await res.json()
 assert.equal(res.status,200,video.error)
 const extracted=await snd('extract',{source:video.id,stream:0})
 assert.equal(extracted.originalSource,video.id)
 const blank=await act('create',{title:'Kiểm bộ trộn'})
 const {doc}=blank,sequence=blank.id
 doc.tracks[0].clips=[clip('video',0,144,{source:video.id})]
 const v=doc.tracks[0].clips[0]
 const m=doc.tracks[1]
 m.mixer={...mixerOf(m),role:'music'}
 m.clips.push(clip('audio',0,144,{source:music.id,fadeIn:7,fadeOut:7,mix:{...clipMix({}),loop:true}}))
 for(const [role,start] of [['dialogue',36],['narration',60]]){
  const t=track('audio',role);t.mixer={...mixerOf(t),role}
  t.clips.push(clip('audio',start,48,{source:speech.id,mix:{...clipMix({}),automation:[{frame:0,db:-3},{frame:24,db:0}]}}))
  doc.tracks.push(t)
 }
 const original=track('audio','Âm gốc đã tách')
 original.mixer={...mixerOf(original),role:'original'}
 original.clips.push(clip('audio',0,Math.floor(extracted.samples48/2000),{source:extracted.id,
  mix:{...clipMix({}),anchor:'picture',picture:v.id}}))
 doc.tracks.push(original)
 doc.master={...baseMix,duck:true,normalize:true}
 const first=await act('save',{sequence,revision:1,doc})
 const manifest=await snd('manifest',{sequence,revision:first.revision})
 assert.equal(manifest.plan.clips.filter(x=>x.role==='original').length,1)
 assert.equal(manifest.plan.regions.length,1)
 async function run(revision,stems){
  const j=await act('render',{sequence,revision,token:uid(),audio:true,stems})
  for(const deadline=Date.now()+60000;Date.now()<deadline;await delay(120)){
   const r=(await act('renders',{sequence})).renders.find(r=>r.id===j.id)
   if(r.state==='COMPLETED')return r
   if(r.state==='FAILED')throw Error(r.error)
  }
  throw Error('Export timeout')
 }
 const mixed=await run(first.revision,true)
 const wav=enc('-i',home+'/'+mixed.result.files.music.file,'-ac','1','-f','s16le','-')
 const quiet=rms(wav,48000*2,48000*3),before=rms(wav,24000,48000)
 assert(quiet<before/3,`Ducking ${before}/${quiet}`)
 assert(mixed.result.loudness.truePeak<=-1.4)
 assert(Number.isFinite(mixed.result.before.lufs)&&Number.isFinite(mixed.result.loudness.lufs))
 doc.tracks.filter(t=>['dialogue','narration'].includes(t.mixer?.role)).forEach(t=>{t.muted=true})
 const muted=await act('save',{sequence,revision:first.revision,doc})
 const noDuck=await run(muted.revision,true)
 const secondWav=enc('-i',home+'/'+noDuck.result.files.music.file,'-ac','1','-f','s16le','-')
 const level=rms(secondWav,48000*2,48000*3)
 assert(level>quiet*3)
 doc.tracks.forEach(t=>{if(t.kind!=='subtitle')t.muted=true})
 const allMuted=await act('save',{sequence,revision:muted.revision,doc})
 const none=await run(allMuted.revision,false)
 assert.equal(none.result.loudness.lufs,null)
 const decoded=enc('-i',home+'/'+none.file,'-ac','1','-f','s16le','-')
 assert(decoded.every(x=>x===0))
 assert.equal(decoded.length/2,288000)
 doc.width=144;doc.height=256
 doc.tracks[2].clips.push(clip('subtitle',10,20,{text:"Tiếng Việt: Chiếc vé của Lan's.\nDòng hai."}))
 const portrait=await act('save',{sequence,revision:allMuted.revision,doc})
 async function wait(job,expected){
  for(const deadline=Date.now()+65000;Date.now()<deadline;await delay(60)){
   const r=(await act('renders',{sequence})).renders.find(x=>x.id===job)
   if(r.state===expected)return r
   if(r.state==='FAILED')throw Error(r.error)
   if(r.state==='COMPLETED'&&expected!=='COMPLETED')throw Error('Đã hoàn thành trước khi thử '+expected)
  }
  throw Error('Quá thời gian chờ '+expected)
 }
 const p=await act('render',{sequence,revision:portrait.revision,token:uid()})
 const port=await wait(p.id,'COMPLETED')
 assert(port.result.burnSubtitles&&port.result.width===144&&port.result.height===256&&port.result.frames===144)
 const target=home+'/'+music.path
 fs.renameSync(target,target+'.hidden')
 try {
  await api('timeline',{id,op:'render',sequence,revision:first.revision,token:uid(),audio:true},400)
 }finally{fs.renameSync(target+'.hidden',target)}
 doc.tracks[0].clips[0].length=144
 doc.tracks[0].clips.push(clip('placeholder',144,7056))
 const long=await act('save',{sequence,revision:portrait.revision,doc})
 const j=await act('render',{sequence,revision:long.revision,token:uid(),audio:true,stems:true})
 await wait(j.id,'RUNNING')
 await stop();await boot()
 const recovered=await wait(j.id,'COMPLETED')
 assert.equal(recovered.attempts,2);assert.equal(recovered.result.samples,14400000)
 const retry=await act('render',{sequence,revision:long.revision,token:uid(),audio:true,stems:true})
 await wait(retry.id,'RUNNING')
 await act('job',{job:retry.id,action:'cancel'})
 assert.equal((await wait(retry.id,'CANCELLED')).file,null)
 await act('job',{job:retry.id,action:'retry'})
 assert.equal((await wait(retry.id,'COMPLETED')).attempts,2)
 console.log(JSON.stringify({portrait:[port.result.width,port.result.height],recovered:recovered.attempts,cancelRetry:true,level,quiet,before,measuredBefore:mixed.result.before,measuredAfter:mixed.result.loudness,
  silence:none.result.samples,stream:second.originalStream,formatFixtures:listed.sources.length}))
}finally{await stop()}
