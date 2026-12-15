import {ffmpeg} from './video-media.mjs'

const cpu={h264:'libx264',hevc:'libx265'}
function codecArgs(profile,name){
 const hevc=profile.codec==='hevc'
 const quality=profile.control==='crf'?['-crf',String(profile.value)]:['-b:v',profile.value+'M']
 return ['-c:v',name,...(name===cpu[profile.codec]?['-preset','veryfast']:[]),
  ...(name==='libx265'?['-x265-params','pools=2:frame-threads=2:log-level=error']:[]),
  ...(hevc?['-tag:v','hvc1']:[]),...quality]
}

// Probe the requested dimensions and rate on the device, not just the build's encoder list.
export async function chooseEncoder(profile,plan,signal,run=ffmpeg){
 const software=cpu[profile.codec]
 if(profile.encoder==='auto'){
  const input='color=s='+plan.width+'x'+plan.height+':r='+plan.fpsRatio.join('/')
  for(const driver of ['nvenc','qsv','amf','videotoolbox']){
   signal.throwIfAborted()
   const name=profile.codec+'_'+driver,args=codecArgs(profile,name)
   try{
    const test=await run(['-v','error','-f','lavfi','-i',input,'-frames:v','1','-pix_fmt','yuv420p',
     ...args,'-f','null','-'],{signal,timeout:8000})
    if(test.frames===1)return {name,args,fallback:false}
   }catch{signal.throwIfAborted()}
  }
 }
 return {name:software,args:codecArgs(profile,software),fallback:profile.encoder==='auto'}
}
