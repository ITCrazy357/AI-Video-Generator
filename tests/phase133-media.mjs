import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import path from 'node:path'

const ff=(file,...args)=>execFileSync(mediaTools().ffmpeg,
 ['-hide_banner','-loglevel','error','-xerror','-threads','1','-i',file,...args,'pipe:1'],{windowsHide:true,maxBuffer:64*1024*1024})

// Match the upper half of every cut against the decoded take. Subtitles are below it.
const frameSize=128*36
const sample=(file,filter)=>ff(file,'-an','-vf',filter+',scale=128:72,crop=128:36:0:0,format=gray','-fps_mode','passthrough','-f','rawvideo')
const diff=(a,b)=>a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/frameSize
export async function verifyMedia({home,produce,outputs,stage,assertPackage}){
 for(const [duration,shotSeconds] of [[12,4],[30,5],[300,6]]){
  const record=await produce({general:{title:'Kiểm thử ngoại tuyến',topic:'Dọc theo dòng sông',duration},
   content:{shotSeconds},audio:{voiceMode:'mock',requireAudio:true,subtitles:true},output:{fps:24,height:144,ratio:'16:9'},
   limits:{allowDraft:true,concurrency:2,timeoutSeconds:1800}})
  const value=await outputs(record.id,duration*24,1200000)
  const out=key=>stage(value,key).doc.output
  const media=out('FINAL_VERIFICATION'),shots=out('VIDEO_GENERATION').shots,zip=out('DELIVERY')
  assert.equal(media.seconds,duration)
  assert(media.audio&&media.subtitles)
  assertPackage(path.join(home,zip.file),zip.entries)
  if(duration===300)assert(zip.excluded.length>0&&zip.excluded.every(file=>file.startsWith('audio/')&&file!=='audio/master.wav'))
  else assert.deepEqual(zip.excluded,[])
  assert.equal(shots.length,duration/shotSeconds)
  assert.deepEqual(shots.map(x=>x.shot),out('SHOT_PLANNING').shots.map(x=>x.id))
  const file=path.join(home,media.file)
  const audio=ff(file,'-vn','-ar','8000','-ac','1','-f','s16le')
  assert(Math.abs(audio.length/16000-duration)<0.05&&audio.some(n=>n!==0))
  const frames=ff(file,'-an','-vf','scale=2:2,format=gray','-fps_mode','passthrough','-f','rawvideo').length/4
  assert.equal(frames,duration*24)
  let start=0
  const times=shots.map(s=>{const at=start+Math.floor(s.frames/2);start+=s.frames;return at})
  assert.equal(start,frames)
  const mid=n=>'eq(n\\,'+n+')'
  const video=sample(file,'select='+times.map(mid).join('+'))
  assert.equal(video.length,frameSize*shots.length)
  const sources=shots.map(s=>sample(path.join(home,s.file),'select='+mid(Math.floor(s.frames/2))))
  let distinct=0,worst=0
  for(let i=0;i<shots.length;i++){
   const frame=video.subarray(i*frameSize,(i+1)*frameSize)
   const errors=sources.map(s=>diff(frame,s))
   worst=Math.max(worst,errors[i])
   if(errors.every((err,j)=>i===j||err>errors[i]))distinct++
   assert(errors[i]<8&&errors[i]<=Math.min(...errors)+0.25,'Unexpected cut '+i+' / '+errors[i])
  }
  assert.equal(distinct,shots.length)
  console.log('PASS media '+JSON.stringify({duration,frames,shots:shots.length,distinct,worst,excluded:zip.excluded,audioSeconds:audio.length/16000,
   subtitles:media.subtitles,sha:media.sha,elapsedMs:Math.round(performance.now()-record.started),home,file:media.file}))
 }
}
