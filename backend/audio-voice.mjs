import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {check,PublicError} from './errors.mjs'
import {registerAudio,audioSlot} from './audio-media.mjs'
import {local,mkdir} from './storage.mjs'
import {timelineDir,getSource,available} from './timeline-media.mjs'
import {atomic,ffmpeg,sha256} from './video-media.mjs'
import {guard,inspect} from './access.mjs'
import {textStamp} from '../shared/audio-model.mjs'

const exec=promisify(execFile)
const host='powershell.exe'
const voiceCode=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
 if ($env:KH_VOICE_OPERATION -eq 'list') {
  $items = @($s.GetInstalledVoices() | Where-Object Enabled | ForEach-Object {
   [pscustomobject]@{name=$_.VoiceInfo.Name;lang=$_.VoiceInfo.Culture.Name;gender=$_.VoiceInfo.Gender.ToString()}
  })
  ConvertTo-Json -InputObject $items -Compress
 } else {
  $s.SelectVoice($env:KH_VOICE_NAME)
  $s.Rate = [int]$env:KH_VOICE_RATE
  $s.SetOutputToWaveFile($env:KH_VOICE_WAV)
  $s.Speak([IO.File]::ReadAllText($env:KH_VOICE_TEXT, [Text.Encoding]::UTF8))
  $s.SetOutputToNull()
 }
} finally { $s.Dispose() }
`
async function systemVoice(operation,values={},signal){
 check(process.platform==='win32','Windows Speech chỉ có trên Windows.')
 const encoded=Buffer.from('[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)\n'+voiceCode,'utf16le').toString('base64')
 return exec(host,['-NoProfile','-NonInteractive','-EncodedCommand',encoded],{
  windowsHide:true,timeout:operation==='list'?8000:90000,maxBuffer:256*1024,signal,env:{...process.env,KH_VOICE_OPERATION:operation,...values}
 })
}
let voicesAt=0,voiceCache=[]
export async function localVoices(){
 if(Date.now()-voicesAt<60000)return voiceCache
 voicesAt=Date.now()
 try{
  const result=await systemVoice('list')
  voiceCache=JSON.parse(result.stdout).filter(v=>typeof v.name==='string'&&typeof v.lang==='string')
 }catch{voiceCache=[]}
 return voiceCache
}
const groups={tts:['audio','speech'],stt:['audio','transcribe'],music:['music','music'],lip:['lip-sync','sync']}
export function cloudVoice(client,operation){
 const pair=groups[operation]
 check(pair,'Tác vụ AI không hợp lệ.')
 const [group,capability]=pair
 if(inspect(client,group,capability).mode==='mock')check(false,'Hãy chọn chế độ Cloud trong Quản lý API, hoặc chọn nút Mock riêng.',403)
 guard(client,group,capability)
 throw new PublicError('Chưa triển khai adapter AI cho tác vụ này.',403)
}
export async function makeVoice(b,cue,{takeId,signal}={}){
 check(['local','mock'].includes(b.mode),'Chọn giọng cục bộ hoặc xác nhận âm thử MOCK.')
 const localRun=b.mode==='local'
 const lang=cue.lang.toLowerCase().split('-')[0]
 const name=String(b.voice||cue.voice||'')
 if(localRun){
  const voices=await localVoices()
  check(voices.some(v=>v.name===name&&v.lang.toLowerCase().split('-')[0]===lang),'Không có giọng Windows phù hợp ngôn ngữ này. Hãy thu âm hoặc nhập take.')
 }else check(b.confirmMock===true,'Xác nhận âm thử MOCK.')
 const speed=Number(b.speed??0)
 check(Number.isInteger(speed)&&speed>=-5&&speed<=5,'Tốc độ đọc cục bộ từ -5 đến +5.')
 return audioSlot(async()=>{
  signal?.throwIfAborted()
  const cached=takeId&&await getSource(b.id,takeId)
  if(cached){
   check(available(cached)&&cached.sha===await sha256(cached.path),'Take lời đọc đã thay đổi hoặc bị mất.')
   return cached
  }
  const id=takeId??crypto.randomUUID(),dir=timelineDir(b.id),staging=dir+'/work/'+crypto.randomUUID(),output=dir+'/media/'+id+'.wav'
  mkdir(dir+'/work')
  const source=staging+'.wav',input=staging+'.txt'
  try{
   if(localRun){
    fs.writeFileSync(local(input),cue.text,{flag:'wx'})
    await systemVoice('speak',{KH_VOICE_NAME:name,KH_VOICE_RATE:String(speed),KH_VOICE_WAV:local(source),KH_VOICE_TEXT:local(input)},signal)
    await atomic(output,tmp=>ffmpeg(['-v','error','-xerror','-protocol_whitelist','file','-format_whitelist','wav','-i',source,
     ...(cue.pauseMs?['-af','apad=pad_dur='+cue.pauseMs/1000]:[]),'-ar','48000','-ac','2','-c:a','pcm_s16le','-f','wav',tmp],{signal}))
   }else{
    const seconds=Math.max(.35,Math.min(6,cue.text.trim().split(/\s+/).length*.27+cue.pauseMs/1000))
    await atomic(output,tmp=>ffmpeg(['-v','error','-f','lavfi','-i','sine=f=610:r=48000:d='+seconds,
     '-af','volume=0.2,afade=in:d=0.03,afade=out:st='+Math.max(.1,seconds-.08)+':d=0.08','-ac','2','-c:a','pcm_s16le','-f','wav',tmp],{signal}))
   }
   return await registerAudio(b.id,(localRun?'Giọng Windows · ':'MOCK · Tín hiệu thử · ')+cue.speaker,output,{
    origin:localRun?'local':'mock',voice:localRun?name:null,stamp:textStamp(cue.text),lang:cue.lang,cost:0
   },id)
  }catch(error){
   fs.rmSync(local(output),{force:true})
   throw new PublicError(localRun?'Windows không tạo được giọng đọc cho câu này. Hãy chọn giọng khác hoặc nhập take.':error.message)
  }finally{for(const p of [source,input])fs.rmSync(local(p),{force:true})}
 })
}
