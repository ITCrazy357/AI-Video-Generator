import http from 'node:http'
import {setTimeout as delay} from 'node:timers/promises'

export const workspaceVersion='14.0.0-local'

// Probe only the configured loopback address. Never follow redirects or send credentials.
async function runningMode({host,port}){
 const url='http://'+(host==='::1'?'[::1]':host)+':'+port
 try{
  const response=await new Promise((resolve,reject)=>{
   http.get(url+'/health',{agent:false,signal:AbortSignal.timeout(2000)},resolve).on('error',reject)
  })
  if(response.statusCode!==200){response.destroy();return 'unknown'}
  let body=''
  for await(const chunk of response){
   body+=chunk
   if(body.length>8192)return 'unknown'
  }
  const info=JSON.parse(body)
  if(info?.appMode==='local'&&Number.isInteger(info.schema)&&typeof info.hasFF==='boolean'
     &&['manual','disabled'].includes(info.liveText))return info.workspaceVersion===workspaceVersion?info.liveText:'older'
 }catch(error){
  if(error.code==='ECONNREFUSED')return 'free'
 }
 return 'unknown'
}

export async function prepareLauncher(config){
 const expected=config.live?'manual':'disabled'
 const deadline=Date.now()+120000
 let waiting=false
 for(;;){
  const mode=await runningMode(config)
  if(mode==='free')return 'start'
  if(mode===expected){
   console.log('Khung Hình đã chạy đúng chế độ tại '+config.origin+'. Dùng lại cửa sổ đang chạy.')
   return 'reuse'
  }
  if(mode==='unknown'){
   console.error('Cổng '+config.port+' đang bận hoặc không phản hồi. Không xác nhận được Khung Hình Local. Không dừng tiến trình khác.')
   return 'blocked'
  }
  if(!waiting){
   console.log(mode==='older'?'Đang chạy phiên bản Khung Hình cũ trên cổng '+config.port+'.':'Khung Hình đang chạy trên cổng '+config.port+' với kết nối AI văn bản '+(mode==='manual'?'được phép kiểm thử.':'đang tắt.'))
   console.log('Lưu công việc và chờ xuất video xong. Nhấn Ctrl+C ở cửa sổ Khung Hình CŨ. Cửa sổ này tự chạy tiếp trong vòng 2 phút.')
   waiting=true
  }
  if(Date.now()>=deadline){
   console.error('Hết thời gian chờ. Hãy mở lại sau khi đóng cửa sổ Khung Hình cũ.')
   return 'blocked'
  }
  await delay(1000)
 }
}
