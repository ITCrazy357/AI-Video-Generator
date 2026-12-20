// Real 240 MiB boundaries. Allocate up to 1.5 GiB only in this harness's fresh test store.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {api,url,home,stop} from './harness.mjs'
import {fromProject,splitScript} from '../shared/story.mjs'

const ff=process.env.FFMPEG_PATH||(process.platform==='win32'?'./ffmpeg.exe':'ffmpeg')
const limit=240*1024**2
const root=fs.realpathSync(home)
assert.equal(path.dirname(root),fs.realpathSync(tmpdir()))
assert.match(path.basename(root),/^kh-test-[a-z0-9]{6}$/i)
try{
 const p=await api('create',{doc:{title:'Kiểm tra gói lớn',count:1,secs:4,ratio:'9:16',audio:true,shots:[]}})
 const story={...fromProject(p),approved:true,scenes:splitScript('Câu thử.',4)}
 const action=(action,body={})=>api('pipeline',{op:'story',action,id:p.id,rev:p.rev,...body})
 async function add(seconds){
  const file='voice-'+seconds+'.m4a'
  execFileSync(ff,['-v','error','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t',String(seconds),'-c:a','aac',file],{cwd:home,windowsHide:true})
  const res=await fetch(url+'/audio-upload/'+p.id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':file},body:fs.readFileSync(path.join(home,file))})
  assert.equal(res.status,200)
  const m=await res.json()
  assert(Math.abs(m.seconds-seconds)<.1)
  return m
 }
 async function pack(...voices){
  story.voices=voices.map(v=>v.id)
  p.rev=(await action('save',{title:p.title,story})).rev
  const result=await action('capcut')
  assert.deepEqual(result.missing,['001_01'])
  return result
 }
 const a=await add(670),b=await add(680)
 const split=await pack(a,b)
 assert.equal(split.files.length,2)
 const names=[]
 for(const file of split.files){
  assert(fs.statSync(path.join(home,file)).size<=limit)
  names.push(...execFileSync('tar',['-tf',file],{cwd:home,encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/))
 }
 assert.deepEqual(names.filter(x=>x.endsWith('.wav')),['03-am-thanh/giong-001.wav','03-am-thanh/giong-002.wav'])
 assert(names.includes('HUONG-DAN.txt')&&names.includes('05-noi-dung/thu-tu-canh.csv'))
 console.log('PASS two independent ZIP files below 240 MiB, both M4A sources accounted for')
 const big=await add(1320)
 assert(big.bytes>limit)
 const bundle=await pack(big)
 assert(bundle.folder.startsWith('storage/'+p.id+'/pipeline/'))
 const folder=path.join(home,bundle.folder)
 assert.equal(fs.statSync(path.join(folder,'03-am-thanh/giong-001.wav')).size,big.bytes)
 assert.match(fs.readFileSync(path.join(folder,'HUONG-DAN.txt'),'utf8'),/Chưa đủ cảnh/)
 console.log('PASS oversized single file in local folder with verified copy, bytes',big.bytes)
}finally{
 await stop()
 if(fs.realpathSync(home)===root)fs.rmSync(root,{recursive:true,force:true,maxRetries:3})
}
