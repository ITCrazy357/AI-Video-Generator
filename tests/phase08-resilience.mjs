import {mediaTools} from '../backend/media-tools.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {api,boot,home,stop,url} from './harness.mjs'
import {clip} from '../shared/timeline-model.mjs'

let alive=true
try{
 const {id}=await api('sample',{index:1})
 const request=(op,b={})=>api('timeline',{id,op,...b})
 const timeline=await request('create',{title:'Timeline recovery smoke'})
 const sequence=timeline.id,doc=timeline.doc
 const fixture=home+'/static.png'
 execFileSync(mediaTools().ffmpeg,['-v','error','-f','lavfi','-i','color=blue:size=256x144','-threads','1','-frames:v','1','-update','1',fixture],{windowsHide:true})
 const res=await fetch(url+'/timeline-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':'static.png'},body:fs.readFileSync(fixture)})
 assert.equal(res.status,200)
 const image=await res.json()
 doc.width=1280;doc.height=720;doc.fps=30
 doc.tracks[0].clips=[clip('image',0,720,{source:image.id,label:'720 frames'})]
 const {revision}=await request('save',{sequence,revision:1,doc})
 const started=await request('render',{sequence,revision,token:crypto.randomUUID()})
 async function getItem(state,job=started.id){
  const deadline=Date.now()+45000
  while(Date.now()<deadline){
   const {renders}=await request('renders',{sequence})
   const record=renders.find(x=>x.id===job)
   if(record.state===state)return record
   if(record.state==='FAILED')throw Error(record.error)
   if(record.state==='COMPLETED'&&state!=='COMPLETED')throw Error('Completed before '+state)
   await delay(50)
  }
  throw Error('Timeout '+state)
 }
 await getItem('RUNNING')
 await stop();alive=false;await boot();alive=true
 const recovered=await getItem('COMPLETED')
 assert.equal(recovered.attempts,2);assert.equal(recovered.result.frames,720)
 const r=await request('render',{sequence,revision,token:crypto.randomUUID()})
 await getItem('RUNNING',r.id)
 await request('job',{job:r.id,action:'cancel'})
 const cancelled=await getItem('CANCELLED',r.id)
 assert.equal(cancelled.file,null)
 console.log('PASS Timeline render restart recovery, exact 720 frames and active FFmpeg cancellation')
}finally{if(alive)await stop()}
