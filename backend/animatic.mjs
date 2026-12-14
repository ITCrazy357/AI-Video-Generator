import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {ff,hasFF,home} from './config.mjs'
import {local,target} from './storage.mjs'
import {check} from './errors.mjs'
import {getBoard} from './board-store.mjs'
import {read} from './repository.mjs'
import {ratio} from '../shared/planning.mjs'
const jobs=new Map()
function clear(job){
 jobs.delete(job.token)
 clearTimeout(job.timer)
 for(const name of job.files)fs.unlink(local(name),()=>{})
}
async function encode(job){
 const {fps,width,height,files,counts}=job
 const path=target(job.project,'exports')
 const opts={cwd:home,windowsHide:true,timeout:600000}
 const encoder=spawn(ff,['-v','error','-nostdin','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-max_pixels','2073600','-i','pipe:0','-an','-vf','scale='+width+':'+height+',setsar=1','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-movflags','+faststart','-n',path],opts)
 encoder.stderr.resume();encoder.stdin.on('error',()=>{})
 const done=once(encoder,'close')
 try{
  for(const [i,file] of files.entries()){
   const bytes=await fs.promises.readFile(local(file))
   for(let n=0;n<counts[i];n++){
    check(!encoder.stdin.destroyed,'FFmpeg dừng sớm.')
    if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain')
   }
  }
  encoder.stdin.end()
  check((await done)[0]===0,'Không thể mã hóa animatic.')
 }catch(e){encoder.kill();throw e}
 const verify=spawn(ff,['-hide_banner','-nostdin','-nostats','-progress','pipe:1','-i',path,'-f','null','-'],opts)
 let log='',stats=''
 verify.stderr.on('data',x=>log+=x);verify.stdout.on('data',x=>stats+=x)
 const [code]=await once(verify,'close')
 const frames=Number([...stats.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1])
 const match=log.match(/Video: [^\n]*?, (\d{2,5})x(\d{2,5})[^\n]*? ([\d.]+) fps/)
 const dur=log.match(/Duration: (\d+):(\d+):([\d.]+)/)
 const seconds=dur&&Number(dur[1])*3600+Number(dur[2])*60+Number(dur[3])
 check(code===0&&match&&+match[1]===width&&+match[2]===height&&+match[3]===fps&&frames===counts.reduce((a,b)=>a+b,0)&&Math.abs(seconds-frames/fps)<=.011,'Không khớp FPS, kích thước, số frame hoặc thời lượng.')
 return {path,width,height,fps,frames,seconds}
}
export async function animatic(b){
 check(hasFF&&(await read(b.id)).status==='ACTIVE','Cần FFmpeg và dự án đang hoạt động.')
 if(!b.token){
  const d=await getBoard(b.id,b.board,b.version)
  check(d?.shots.length&&jobs.size<4,'Cần bản đã lưu có shot và hàng đợi trống.')
  const counts=d.shots.map(s=>s.frames),fps=d.options.fps
  check(counts.reduce((x,y)=>x+y,0)<=216000,'Tối đa 216.000 frame mỗi lần xuất.')
  const r=ratio(d.options.ratio),width=Math.round(480*Math.min(1,r))*2,height=Math.round(480/Math.max(1,r))*2
  const token=crypto.randomUUID(),job={token,project:b.id,counts,width,height,fps,files:[]}
  job.timer=setTimeout(()=>clear(job),900000);job.timer.unref()
  jobs.set(token,job)
  return {token,width,height}
 }
 const job=jobs.get(b.token)
 check(job&&job.project===b.id&&!job.running,'Phiên xuất đã kết thúc.')
 if(b.frame){
  check(b.index===job.files.length&&b.index<job.counts.length)
  const bytes=Buffer.from(b.frame,'base64')
  check(bytes.length>4&&bytes.length<2000000&&bytes.readUInt16BE()===65496&&bytes.readUInt16BE(bytes.length-2)===65497,'Cần ảnh JPEG.')
  const file='storage/'+b.id+'/exports/'+crypto.randomUUID()+'.jpg'
  fs.writeFileSync(local(file),bytes,{flag:'wx'})
  job.files.push(file)
  return {received:b.index}
 }
 check(job.files.length===job.counts.length)
 job.running=true;clearTimeout(job.timer)
 try{return await encode(job)}finally{clear(job)}
}
