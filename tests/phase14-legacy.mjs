import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {home,api,boot,stop,url,assertIntegrity} from './harness.mjs'
import {readings} from '../shared/story.mjs'

const call=(action,b,status)=>api('pipeline',{op:'story',action,...b},status)
try{
 const file='output/'+randomUUID()+'.mp4'
 const source=path.join(home,file)
 fs.mkdirSync(path.dirname(source),{recursive:true})
 fs.copyFileSync(path.join(home,'demo','1.mp4'),source)
 const original=fs.readFileSync(source)
 const doc={title:'Thử đường dẫn cũ',ratio:'16:9',audio:false,count:1,secs:4,shots:[{prompt:'Sông',line:'Một ngày mới.',file}]}
 const {ids:[id]}=await api('migrate',{raw:JSON.stringify({projects:[doc]})})
 await stop()
 const {FFMPEG_PATH,FFPROBE_PATH}=process.env
 process.env.FFMPEG_PATH=path.join(home,'missing-ffmpeg.exe')
 process.env.FFPROBE_PATH=path.join(home,'missing-ffprobe.exe')
 await boot()
 const health=await (await fetch(url+'/health')).json()
 assert.equal(health.hasFF,false)
 const opened=await call('open',{id})
 assert.equal(opened.legacy[0],file)
 assert.equal(opened.mediaReady,false)
 const range=await fetch(url+'/'+file,{headers:{Range:'bytes=0-127'}})
 assert.equal(range.status,206)
 assert.deepEqual(Buffer.from(await range.arrayBuffer()),original.subarray(0,128))
 const {story}=opened
 story.scenes[0].lines[0].text='An trở về bên sông.'
 story.approved=true
 story.step=3
 const {rev}=await call('save',{id,rev:opened.rev,title:doc.title,story})
 assert.equal(readings((await call('open',{id})).story)['loi-doc.txt'],'An trở về bên sông.')
 assert.match((await call('render',{id,rev},503)).error,/FFprobe/)
 for(const [key,v] of Object.entries({FFMPEG_PATH,FFPROBE_PATH})){
  if(v)process.env[key]=v
  else delete process.env[key]
 }
 await stop()
 await boot()
 const q=story.scenes[0].shots[0]
 const imported=await call('legacy',{id,rev,index:0,shot:q.id})
 assert(imported.id)
 const after=await call('open',{id})
 assert(after.sources.some(s=>s.id===imported.id&&s.path.startsWith('storage/'+id+'/')))
 assert.deepEqual(fs.readFileSync(source),original)
 const {id:snapshot}=await api('backup',{id,rev})
 const recovered=await api('recover',{id,rev,snapshot})
 assert.notEqual(recovered.id,id)
 assert((await call('open',{id:recovered.id})).legacy[0].startsWith('storage/'+recovered.id+'/'))
 assert.deepEqual(fs.readFileSync(source),original)
 console.log('PASS missing tools, draft, Range, legacy output import and isolated restored media',await assertIntegrity())
}finally{await stop()}
