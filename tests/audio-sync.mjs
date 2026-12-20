import {mediaTools} from '../backend/media-tools.mjs'
// Dùng với sequence thử trống, không nhạc, hiệu ứng, đổi tốc độ hoặc ducking.
import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const rate=48000
const profiles={short:[24,1,288], trim:[24,1,312], long:[24,1,7200], ntsc:[30000,1001,9000]}
const [mode, profile, path]=process.argv.slice(2)
assert(Object.hasOwn(profiles,profile) && path && ['make','check'].includes(mode),
  'node audio-sync.mjs make|check short|trim|long|ntsc <path>')
const [num,den,count]=profiles[profile]
function at(frame,units) {
  const n=BigInt(frame)*BigInt(den)*BigInt(units)
  return Number((2n*n+BigInt(num))/(2n*BigInt(num)))
}
const total=at(count,rate)
const frames=[12,Math.floor(count/2),count-18]
const starts=frames.map(f=>at(f,rate))
function stamp(f) {
  const ms=at(f,1000), pad=n=>String(n).padStart(2,'0')
  return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60]
    .map(pad).join(':')+','+String(ms%1000).padStart(3,'0')
}
if(mode==='make') {
  mkdirSync(path,{recursive:true})
  const b=Buffer.alloc(44+total*2)
  b.write('RIFF',0)
  b.writeUInt32LE(b.length-8,4)
  b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16)
  b.writeUInt16LE(1,20)
  b.writeUInt16LE(1,22)
  b.writeUInt32LE(rate,24)
  b.writeUInt32LE(rate*2,28)
  b.writeUInt16LE(2,32)
  b.writeUInt16LE(16,34)
  b.write('data',36)
  b.writeUInt32LE(total*2,40)
  for(const s of starts) for(let i=0;i<4800;i++) {
    b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*i/48)),44+2*(s+i))
  }
  const save=(ext,value)=>writeFileSync(join(path,profile+'.'+ext),value,{flag:'wx'})
  save('wav',b)
  save('srt',frames.map((f,i)=>
    (i+1)+'\n'+stamp(f)+' --> '+stamp(f+10)+'\nĐồng bộ '+(i+1)+' — Khung '+f+'\n').join('\n'))
  save('json',JSON.stringify({num,den,count,rate,total,frames,starts},null,2))
  console.log(profile,total,starts)
} else {
  const r=spawnSync(mediaTools().ffmpeg,
    ['-nostdin','-v','error','-xerror','-i',path,'-map','0:a:0','-ac','1','-ar','48000',
     '-c:a','pcm_s16le','-f','s16le','pipe:1'],{windowsHide:true,maxBuffer:64*1024*1024})
  if(r.error) throw r.error
  assert.equal(r.status,0,r.stderr.toString())
  const pcm=r.stdout
  const found=[]
  let previous=-rate
  for(let i=0;i<pcm.length/2;i++){
    if(Math.abs(pcm.readInt16LE(i*2))<1000) continue
    if(i-previous>rate/10) found.push(i)
    previous=i
  }
  assert.equal(found.length,3,'Số tín hiệu âm thanh không đúng')
  const offsets=found.map((s,i)=>s-starts[i])
  const tail=pcm.length/2-total
  console.log(JSON.stringify({profile,offsetSamples:offsets,tailSamples:tail}))
  assert(offsets.every(x=>Math.abs(x)<=Math.floor(rate*den/num)), 'Độ lệch vượt một frame')
  assert(Math.abs(tail)<=1024,'Độ dài lệch quá 1024 mẫu. Kiểm tra padding của codec')
}
