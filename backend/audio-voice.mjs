import fs from 'node:fs'
import {config} from './config.mjs'
import {check} from './errors.mjs'
import {registerAudio,audioSlot} from './audio-media.mjs'
import {local} from './storage.mjs'
import {timelineDir,getSource,available} from './timeline-media.mjs'
import {atomic,ffmpeg,sha256} from './video-media.mjs'
import {textStamp} from '../shared/audio-model.mjs'

// Fixture only. Existing imported and recorded takes keep their original metadata.
export async function makeMockVoice(b,cue,{takeId,signal}={}){
 check(b.mode==='mock'&&b.confirmMock===true&&(config.features.portfolioMode==='demo'||config.mode==='test'&&!config.localControl&&!config.features.portfolioGuest),'Hãy nhập giọng đọc từ tệp âm thanh.',403)
 return audioSlot(async()=>{
  signal?.throwIfAborted()
  const cached=takeId&&await getSource(b.id,takeId)
  if(cached){
   check(available(cached)&&cached.sha===await sha256(cached.path),'Take lời đọc đã thay đổi hoặc bị mất.')
   return cached
  }
  const id=takeId??crypto.randomUUID(),dir=timelineDir(b.id),output=dir+'/media/'+id+'.wav'
  try{
   const seconds=Math.max(.35,Math.min(6,cue.text.trim().split(/\s+/).length*.27+cue.pauseMs/1000))
   await atomic(output,tmp=>ffmpeg(['-v','error','-f','lavfi','-i','sine=f=610:r=48000:d='+seconds,
     '-af','volume=0.2,afade=in:d=0.03,afade=out:st='+Math.max(.1,seconds-.08)+':d=0.08','-ac','2','-c:a','pcm_s16le','-f','wav',tmp],{signal}))
   return await registerAudio(b.id,'MOCK · Tín hiệu thử · '+cue.speaker,output,{
    origin:'mock',voice:null,stamp:textStamp(cue.text),lang:cue.lang,cost:0
   },id)
  }catch(error){
   fs.rmSync(local(output),{force:true})
   throw error
  }
 })
}
