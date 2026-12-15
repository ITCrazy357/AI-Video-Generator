import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {ff,home,hasFF} from './config.mjs'
import {local,mkdir} from './storage.mjs'
import {ffmpeg,atomic,sha256} from './video-media.mjs'
import {check} from './errors.mjs'
import {audioPlan,baseMix,dbGain,rate,roles,unitsAt} from '../shared/audio-model.mjs'
import {lengthOf} from '../shared/timeline-model.mjs'
import {available,mediaDemux,timelineDir} from './timeline-media.mjs'

const str=n=>String(+n.toFixed(8))
const filterList=['loudnorm','alimiter','amix','aresample','apad','atempo']
let declared
export async function audioCapabilities(){
 if(!hasFF)return Object.fromEntries(filterList.map(x=>[x,false]))
 if(!declared)declared=new Promise(resolve=>{
  const proc=spawn(ff,['-hide_banner','-filters'],{cwd:home,windowsHide:true,stdio:['ignore','pipe','ignore']})
  let out=''
  proc.stdout.on('data',b=>{if(out.length<200000)out+=b})
  proc.on('error',()=>resolve({}))
  proc.on('close',()=>resolve(Object.fromEntries(filterList.map(x=>[x,new RegExp('\\s'+x+'\\s').test(out)]))))
 })
 return declared
}
export const sourceSamples=a=>a.samples48??(a.frames&&a.fps?Math.round(a.frames/a.fps*rate):Math.round(a.seconds*rate))
const num=x=>typeof x==='string'||typeof x==='number'?Number.isFinite(+x)?+x:null:null
function loudness(log,output=false){
 const m=[...log.matchAll(/\{[\s\S]*?"input_i"[\s\S]*?\}/g)].at(-1)
 if(!m)return {lufs:null,truePeak:null,lra:null,threshold:null,offset:null,clipping:null}
 try{
  const p=JSON.parse(m[0]),prefix=output?'output_':'input_'
  const truePeak=num(p[prefix+'tp'])
  return {lufs:num(p[prefix+'i']),truePeak,lra:num(p[prefix+'lra']),threshold:num(p[prefix+'thresh']),
   offset:num(p.target_offset),clipping:truePeak===null?null:truePeak>=0}
 }catch{return {lufs:null,truePeak:null,lra:null,threshold:null,offset:null,clipping:null}}
}
export function ffInput(asset){
 const format=mediaDemux(asset)
 return ['-protocol_whitelist','file','-format_whitelist',format,...(asset.kind==='image'?['-f',format]:[]),'-max_pixels','16777216','-threads','2','-i',asset.path]
}
export async function measureAudio(file,{signal}={}){
 const support=await audioCapabilities()
 if(!support.loudnorm)return {lufs:null,truePeak:null,lra:null,clipping:null,available:false}
 const {log}=await ffmpeg(['-v','info','-xerror','-protocol_whitelist','file','-format_whitelist','mov,matroska,webm,avi,wav,mp3,aac,flac,ogg',
  '-i',file,'-map','0:a:0','-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],{signal})
 return {...loudness(log),available:true}
}
function envelope(points){
 if(!points.length)return null
 let value=String(points.at(-1).db)
 for(let i=points.length-2;i>=0;i--){
  const a=points[i],b=points[i+1],start=a.sample/rate,ending=b.sample/rate
  const line=a.db+'+('+str((b.db-a.db)/(ending-start))+')*(t-'+str(start)+')'
  value='if(lt(t,'+str(ending)+'),'+line+','+value+')'
 }
 return 'pow(10,if(lt(t,'+str(points[0].sample/rate)+'),'+points[0].db+','+value+')/20)'
}
function regionExpr(regions,origin,master,count){
 const attack=master.attackMs/1000,release=master.releaseMs/1000
 const near=regions.filter(x=>x.end+release*rate>origin&&x.start-attack*rate<origin+count)
 if(!near.length)return null
 const depths=near.map(x=>{
  const a=(x.start-origin)/rate,b=(x.end-origin)/rate
  return 'clip(min((t-('+str(a-attack)+'))/'+str(attack)+',(('+str(b+release)+')-t)/'+str(release)+'),0,1)'
 })
 const combine=items=>items.length===1?items[0]:'max('+combine(items.slice(0,Math.floor(items.length/2)))+','+combine(items.slice(Math.floor(items.length/2)))+')'
 return '1-'+str(1-dbGain(master.duckDb))+'*'+combine(depths)
}
const safetyLim=master=>'aresample=192000,alimiter=limit='+str(dbGain(master.ceilingDb))+':level=0:latency=1,aresample=48000'
export function mixGraph(doc,sources,{silence=0,role=null,label='afinal',measure=false,measured=null}={}){
 const frames=lengthOf(doc),samples=unitsAt(doc,frames),plan=audioPlan(doc,sources)
 const master=plan.master
 const f=['['+silence+':a]atrim=end_sample='+samples+',asetpts=PTS-STARTPTS[silent]']
 const used=['[silent]']
 const clips=plan.clips.filter(c=>!role||c.role===role)
 for(const [i,c] of clips.entries()){
  const asset=sources.get(c.source),count=c.end-c.start
  if(count<=0)continue
  check(Number.isInteger(asset.index),'Thiếu luồng âm thanh nguồn.')
  const sourceEnd=c.loop?sourceSamples(asset):c.sourceEnd
  const chain=['['+asset.index+':a:0]aresample=48000','aformat=sample_rates=48000:channel_layouts=stereo',
   'atrim=start_sample='+c.sourceStart+':end_sample='+sourceEnd,'asetpts=PTS-STARTPTS']
  if(c.speed!==1)chain.push('atempo='+str(c.speed))
  if(c.loop){
   const available=Math.floor((sourceEnd-c.sourceStart)/c.speed)
   check(available>0&&available<=rate*60,'Loop chỉ hỗ trợ đoạn nguồn tối đa 60 giây.')
   chain.push('apad=whole_len='+available,'atrim=end_sample='+available,'aloop=loop=-1:size='+available)
  }
  chain.push('apad=whole_len='+count,'atrim=end_sample='+count,'asetpts=PTS-STARTPTS')
  if(c.pan!==0){
   const left=1-Math.max(0,c.pan),right=1+Math.min(0,c.pan)
   chain.push('pan=stereo|FL='+str(left)+'*FL|FR='+str(right)+'*FR')
  }
  chain.push('volume='+str(c.volume))
  const curve=envelope(c.automation)
  if(curve)chain.push("volume='"+curve+"':eval=frame")
  if(master.duck&&['music','ambient'].includes(c.role)){
   const duck=regionExpr(plan.regions,c.start,master,count)
   if(duck)chain.push("volume='"+duck+"':eval=frame")
  }
  if(c.fadeIn>0)chain.push('afade=t=in:ss=0:ns='+Math.min(count,c.fadeIn))
  if(c.fadeOut>0)chain.push('afade=t=out:ss='+Math.max(0,count-c.fadeOut)+':ns='+Math.min(count,c.fadeOut))
  chain.push('adelay='+c.start+'S:all=1')
  const tag='mix'+i
  f.push(chain.join(',')+'['+tag+']')
  used.push('['+tag+']')
 }
 const out=[used.join('')+'amix=inputs='+used.length+':duration=first:normalize=0']
 if(!role){
  if(master.gainDb)out.push('volume='+str(dbGain(master.gainDb)))
  const loud='loudnorm=I='+master.target+':TP='+master.ceilingDb+':LRA=11'
  if(measure)out.push(loud+':print_format=json')
  else if(master.normalize&&measured?.lufs!=null&&measured.truePeak!=null&&measured.lra!=null&&measured.threshold!=null){
   out.push(loud+':measured_I='+measured.lufs+':measured_TP='+measured.truePeak+':measured_LRA='+measured.lra+
    ':measured_thresh='+measured.threshold+':offset='+(measured.offset??0)+':linear=true')
  }
  if(!measure)out.push(safetyLim(doc.master?master:{...master,ceilingDb:20*Math.log10(.97)}))
 }
 out.push('aresample=48000','apad=whole_len='+samples,'atrim=end_sample='+samples,'asetpts=PTS-STARTPTS')
 f.push(out.join(',')+'['+label+']')
 return {lines:f,plan,samples}
}
export async function measurePlan(doc,sources,inputs,path,options,silence=0){
 const master={...baseMix,...doc.master}
 if(!doc.master)return null
 const supported=(await audioCapabilities()).loudnorm
 if(!supported){check(!master.normalize,'FFmpeg chưa có loudnorm.');return null}
 if(!audioPlan(doc,sources).clips.length)return loudness('')
 const plan=mixGraph(doc,sources,{silence,measure:true})
 fs.writeFileSync(local(path),plan.lines.join(';\n'),{flag:'wx'})
 try{
  const {log}=await ffmpeg(['-v','info','-xerror',...inputs,'-filter_complex_script',path,'-map','[afinal]','-f','null','-'],options)
  return loudness(log)
 }finally{fs.rmSync(local(path),{force:true})}
}
export function wavInfo(file){
 const fd=fs.openSync(local(file),'r')
 try{
  const data=Buffer.alloc(65536),bytes=fs.readSync(fd,data)
  check(bytes>=44&&data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WAVE','Không đọc được WAV.')
  let header=null,frames=null
  for(let p=12;p+8<=bytes;){
   const id=data.toString('ascii',p,p+4),size=data.readUInt32LE(p+4)
   if(id==='fmt '&&size>=16&&p+24<=bytes)header={channels:data.readUInt16LE(p+10),rate:data.readUInt32LE(p+12),align:data.readUInt16LE(p+20),bitDepth:data.readUInt16LE(p+22)}
   if(id==='data'){check(header&&header.align>0&&size%header.align===0,'Header WAV không hợp lệ.');frames=size/header.align;break}
   p+=8+size+(size%2)
  }
  check(header&&frames!==null,'Không tìm thấy dữ liệu mẫu WAV.')
  return {...header,samples:frames,seconds:frames/header.rate}
 }finally{fs.closeSync(fd)}
}
export async function renderAudio(project,job,doc,assets,request,{signal,onFrame,attempt,publish}){
 const dir=timelineDir(project),prefix=dir+'/work/'+(attempt??job)
 mkdir(dir+'/work')
 mkdir(dir+'/exports')
 const filter=prefix+'-audio.txt',analysis=prefix+'-measure.txt'
 const {clips}=audioPlan(doc,assets),ids=new Set(clips.map(x=>x.source))
 const inputs=['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']
 const sourceMap=new Map()
 for(const id of ids){
  const a=assets.get(id)
  signal.throwIfAborted()
  check(available(a)&&a.sha&&await sha256(a.path)===a.sha,'Media âm thanh đã đổi hoặc thiếu: '+a.label)
  inputs.push(...ffInput(a));sourceMap.set(id,{...a,index:sourceMap.size+1})
 }
 check(sourceMap.size<=120,'Tối đa 120 nguồn âm thanh trong một lượt.')
 const options={signal,timeout:600000}
 const result={kind:'audio',fps:doc.fps,frames:lengthOf(doc),rate,samples:unitsAt(doc,lengthOf(doc)),seconds:unitsAt(doc,lengthOf(doc))/rate,files:{}}
 const stages=request.stems?[null,...Object.keys(roles)]:[null]
 const staged=new Map()
 try{
  for(const p of [filter,analysis])fs.rmSync(local(p),{force:true})
  result.before=await measurePlan(doc,sourceMap,inputs,analysis,options)
  for(const [i,role] of stages.entries()){
   const key=role||'master'
   const output=dir+'/exports/'+job+(role?'-'+role:'')+'.wav'
   const tempOutput=prefix+'-'+key+'.'+crypto.randomUUID()+'.part.wav'
   const compiled=mixGraph(doc,sourceMap,{role,measured:result.before})
   fs.writeFileSync(local(filter),compiled.lines.join(';\n'),{flag:'wx'})
   try{
    const info=await atomic(tempOutput,async temp=>{
     await ffmpeg(['-v','error','-xerror',...inputs,'-filter_complex_script',filter,'-map','[afinal]',
      '-c:a','pcm_s16le','-f','wav',temp],options)
     const a=wavInfo(temp)
     check(a.samples===result.samples&&a.channels===2&&a.rate===rate,'Bản WAV lệch số mẫu.')
     return a
    })
    staged.set(output,tempOutput)
    result.files[key]={file:output,...info,sha:await sha256(tempOutput),beforeMaster:!!role}
    onFrame?.(Math.round((i+1)/stages.length*result.frames))
   }finally{fs.rmSync(local(filter),{force:true})}
  }
  result.file=result.files.master.file
  result.loudness=clips.length?await measureAudio(staged.get(result.file),options):{...loudness(''),available:(await audioCapabilities()).loudnorm}
  const install=()=>{for(const [output,temp] of staged)fs.renameSync(local(temp),local(output))}
  if(publish)await publish(install)
  else install()
  return result
 }finally{for(const p of [filter,analysis,...staged.values()])fs.rmSync(local(p),{force:true})}
}
