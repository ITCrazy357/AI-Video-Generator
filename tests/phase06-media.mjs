import {mediaTools} from '../backend/media-tools.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {api,home,stop} from './harness.mjs'
import {sample,makeBoard,create,complete,args,production,upload,artifact} from './phase06-fixtures.mjs'
const cmd=(args)=>execFileSync(mediaTools().ffmpeg,['-v','error','-nostdin','-y',...args],{windowsHide:true})
try{
 let d=await sample()
 for(const name of ['sketch.png','Storyboard.png']){
  const file=fs.readFileSync('examples/phase05/'+name).toString('base64')
  await api('board',{id:d.id,op:'upload',rev:d.rev,seq:d.seq,file:{name,data:file}})
  d=await api('board',{id:d.id,op:'list'})
 }
 const b=await makeBoard(d,{preferred:3})
 const doc=await api('board',{id:b.id,op:'get',board:b.board})
 doc.shots[0].refs=d.images.map(x=>x.image)
 const updated=await api('board',{id:d.id,op:'save',rev:d.rev,seq:d.seq,doc})
 b.version=updated.version
 const initial={board:b.board,version:b.version,shots:[doc.shots[0].id]}
 const batch=await create(b,{shots:initial.shots,settings:{mode:'LOCAL_RENDER',height:144,effect:'ken-burns',transition:'crossfade',fade:true}})
 const done=await complete(b,batch.id,25000)
 const t=done.takes.find(x=>x.batch===batch.id)
 assert.equal(t.doc.processed.frames,72)
 const proxy=await production(b.id,'proxy',{take:t.id})
 assert(fs.statSync(home+'/'+proxy.file).size>0)
 const z=await production(b.id,'package',initial)
 const list=execFileSync('tar.exe',['-tf',home+'/'+z.file],{encoding:'utf8',windowsHide:true})
 assert.equal(list.split('\n').filter(x=>x.includes('/reference-images/')).length,2)
 artifact(z.file,'Shot-Package.zip')
 console.log('PASS multi-image Ken Burns, crossfade, fade, proxy and ZIP reference bytes')
 await production(b.id,'rough',args(b),400)
 const placeholder=await production(b.id,'rough',{...args(b),placeholder:true})
 assert.equal(placeholder.report.missing.length,3);assert.equal(placeholder.meta.frames,288)
 console.log('PASS missing-shot refusal and explicit placeholder')
 const short=home+'/short.webm'
 cmd(['-f','lavfi','-i','testsrc2=size=180x120:rate=25','-f','lavfi','-i','sine=frequency=440','-t','1.2','-c:v','libvpx-vp9','-c:a','libopus',short])
 const video=await upload(b.id,short,'short.webm')
 assert.equal(video.meta.codec,'vp9')
 assert.match(video.meta.audio,/opus/)
 const s={mode:'MANUAL_IMPORT',height:144,importId:video.id,fit:'crop'}
 const plan=await production(b.id,'plan',{...initial,settings:s})
 assert(plan.errors.some(x=>x.message.includes('ngắn')))
 const shortBatch=await create(b,{shots:initial.shots,settings:{...s,speed:.75,hold:true}})
 const held=await complete(b,shortBatch.id)
 const take=held.takes.find(x=>x.batch===shortBatch.id)
 assert.equal(take.doc.processed.frames,72);assert.match(take.doc.processed.audio,/aac/)
 console.log('PASS WebM with Opus audio, short source warning, speed, hold and crop')
}finally{await stop()}
