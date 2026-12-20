import {mediaTools} from '../backend/media-tools.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
export function ff(args){
 return execFileSync(mediaTools().ffmpeg,['-v','error','-nostdin','-y','-filter_threads','1','-filter_complex_threads','1',...args],{encoding:'utf8',windowsHide:true,timeout:120000})
}
const fps=24,width=320,height=180
const test='testsrc2=size='+width+'x'+height+':rate='+fps
export function clips(folder){
 fs.mkdirSync(folder,{recursive:true})
 const labels=[]
 function make(no,title,source,filter,truth={},intent=false,notes='',options={}){
  const file=folder+'/'+String(no).padStart(2,'0')+'.mp4',duration=options.seconds??5
  const description={case:no,title,file:file.split('/').at(-1),intentionalEffect:intent,expected:truth,allowedToleranceSeconds:.85,
   expectedSettings:options.expected||{},preset:options.preset||{},groundTruth:{recipe:source,filter,notes,width,height,fps,duration,...options.truth}}
  labels.push(description)
  if(!fs.existsSync(file)){
   if(options.custom)options.custom(file)
   else ff(['-f','lavfi','-i',source,...(options.audio?['-f','lavfi','-i','sine=frequency=330:sample_rate=48000']:[]),
    ...(filter?['-vf',filter]:[]),'-t',String(duration),'-threads','2','-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast',
    ...(options.audio?['-c:a','aac']:['-an']),...(options.flags||[]),file])
  }
  return file
 }
 const motion=make(1,'Chuyển động bình thường',test,'',{BLACK:false,WHITE:false,FREEZE:false,BLUR:false,FLICKER:false,SCENE_CUT:false})
 make(2,'Màn đen bất thường',test,"drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='between(t,1.5,3)'",{BLACK:[1.5,3]})
 make(3,'Fade to black',test,'fade=out:st=4:d=1',{BLACK:false},true,'Mờ dần về đen ở cuối.')
 make(4,'Fade from black',test,'fade=in:st=0:d=1',{BLACK:false},true,'Mờ dần từ đen ở đầu.')
 make(5,'Cảnh tối có chủ đích',test,'eq=brightness=-0.30:contrast=0.8',{BLACK:false,UNDEREXPOSURE:false},true)
 make(6,'Màn trắng bất thường',test,"drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='between(t,1.5,3)'",{WHITE:[1.5,3]})
 make(7,'Đứng hình 3 giây',test+',trim=duration=2','tpad=stop_mode=clone:stop_duration=3',{FREEZE:[2,5]})
 make(8,'Ảnh tĩnh có chủ đích',test+',trim=end_frame=1','tpad=stop_mode=clone:stop_duration=5',{FREEZE:false},true)
 make(9,'Chuyển động chậm',test,'setpts=3*PTS',{FREEZE:false},false,'Giãn timestamp ba lần rồi encode CFR.')
 const fine="drawgrid=w=10:h=10:t=1:c=white@0.8"
 make(10,'Mờ toàn khung',test,fine+',gblur=sigma=9',{BLUR:[0,5]})
 make(11,'Mờ hậu cảnh',test,'split[a][b];[a]gblur=sigma=12[x];[b]crop=128:100:96:40[y];[x][y]overlay=96:40',{BLUR:false},true)
 make(12,'Tăng sáng đột ngột',test,"eq=brightness=0.35:enable='gte(t,2)'",{BRIGHTNESS_JUMP:[1.8,2.2]})
 make(13,'Nhấp nháy',test,"eq=brightness='if(lt(mod(t,0.5),0.25),-0.22,0.25)':eval=frame",{FLICKER:[0,5]})
 make(14,'Nhảy frame',test,"select='not(between(t,1.5,2.5))',setpts=N/(24*TB)",{MOTION_JUMP:[1.4,1.6]},false,'Bỏ 1 giây nội dung. Đo xem tín hiệu chuyển động đủ lớn hay không.',{seconds:4})
 make(15,'Trùng tệp',test,'',{EXACT_DUPLICATE:[0,5]},false,'SHA-256 giống ca 01.',{custom:f=>fs.copyFileSync(motion,f)})
 make(16,'Encode lại gần giống',test,'',{NEAR_DUPLICATE:[0,5]},false,'Cùng mẫu 01, khác codec profile hoặc độ nén.',{custom:f=>ff(['-i',motion,'-c:v','libx264','-preset','fast','-crf','34','-threads','2',f])})
 make(17,'Cùng frame đầu, nội dung khác',test,'',{NEAR_DUPLICATE:false},false,'Giữ frame đầu rồi tạo chuyển động khác hẳn.',{custom:f=>ff(['-i',motion,'-f','lavfi','-i','smptebars=size=320x180:rate=24','-filter_complex','[0:v]trim=end_frame=1,setpts=PTS-STARTPTS[a];[1:v]trim=duration=4.96,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0','-c:v','libx264','-threads','2',f])})
 make(18,'Sai FPS',test,'fps=15',{FPS_MISMATCH:true},false,'FPS kỳ vọng 24.',{expected:{fps:24},truth:{fps:15}})
 make(19,'Sai độ phân giải',test,'scale=240:136',{RESOLUTION_MISMATCH:true},false,'Kỳ vọng 320×180.',{expected:{width,height},truth:{width:240,height:136}})
 make(20,'Nguồn quá ngắn',test,'',{DURATION_MISMATCH:true},false,'Kỳ vọng 5 giây, file 2 giây.',{expected:{seconds:5},seconds:2})
 make(21,'Video có audio',test,'',{AUDIO_MISSING:false},false,'AAC mono 48 kHz.',{audio:true,preset:{audio:'required'},truth:{audio:'aac'}})
 make(22,'Video silent hợp lệ',test,'',{AUDIO_MISSING:false},true,'Silent Video.',{preset:{audio:'silent'},truth:{audio:null}})
 make(23,'Thiếu audio bắt buộc',test,'',{AUDIO_MISSING:true},false,'Không có audio, preset yêu cầu.',{preset:{audio:'required'}})
 make(24,'Xoay bằng metadata',test,'',{ROTATION:true},false,'Display matrix 90°.',{truth:{rotation:90},custom:f=>ff(['-display_rotation','90','-i',motion,'-map','0','-c','copy',f])})
 make(25,'Video hỏng',test,'',{DECODE_ERROR:true},false,'Byte không tạo thành video.',{custom:f=>fs.writeFileSync(f,Buffer.from('damaged fixture'))})
 make(26,'Timestamp VFR',test,"select='not(mod(n,2))*between(t,0,2)+gt(t,2)'",{VFR_INDICATOR:true},false,'12 fps trong đoạn đầu, 24 fps ở đoạn sau.',{flags:['-fps_mode','vfr'],truth:{vfr:true}})
 make(27,'Chuyển màu có chủ đích',test,"hue=h='45*t':s=1.25",{COLOR_SHIFT:false},true)
 const cut=(sourceA,sourceB,file)=>ff(['-f','lavfi','-i',sourceA,'-f','lavfi','-i',sourceB,
  '-filter_complex','[0:v]trim=duration=2,setpts=PTS-STARTPTS[a];[1:v]trim=duration=3,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0','-threads','2','-c:v','libx264','-preset','ultrafast',file])
 make(28,'Scene cut đúng kế hoạch',test,'',{SCENE_CUT:false},true,'Cut theo kế hoạch tại 2 giây.',{custom:f=>cut(test,'color=yellow:size=320x180:rate=24',f)})
 make(29,'Scene cut ngoài kế hoạch',test,'',{SCENE_CUT:[1.85,2.15]},false,'Hard cut thêm vào tại 2 giây.',{custom:f=>cut(test,'color=white:size=320x180:rate=24',f)})
 make(30,'Freeze cuối có chủ đích',test+',trim=duration=3','tpad=stop_mode=clone:stop_duration=2',{FREEZE:false},true)
 fs.writeFileSync(folder+'/labels.json',JSON.stringify({schema:1,purpose:'Bộ tổng hợp FFmpeg. Ý đồ là nhãn đánh giá người dùng, thuật toán không đọc nhãn.',cases:labels},null,2))
 return labels
}
export function evaluate(labels,report){
 const metrics={},cases=[]
 for(const config of labels){
  const issues=report[config.case]
  for(const [type,truth] of Object.entries(config.expected)){
   const detected=issues.filter(x=>x.type===type)
   const expected=truth!==false
   const matched=expected&&(Array.isArray(truth)?detected.some(x=>!x.from||x.from.time<=truth[1]+config.allowedToleranceSeconds&&x.to.time>=truth[0]-config.allowedToleranceSeconds):detected.length>0)
   const outcome=expected?(matched?'TP':'FN'):(detected.length?'FP':'TN')
   const row=metrics[type]??={TP:0,FP:0,TN:0,FN:0};row[outcome]++
   cases.push({case:config.case,type,truth,detected:detected.map(x=>x.from?[x.from.time,x.to.time]:true),outcome})
  }
 }
 for(const row of Object.values(metrics)){
  row.precision=row.TP+row.FP?row.TP/(row.TP+row.FP):null
  row.recall=row.TP+row.FN?row.TP/(row.TP+row.FN):null
  row.f1=2*row.TP+row.FP+row.FN?2*row.TP/(2*row.TP+row.FP+row.FN):null
 }
 return {metrics,cases}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))clips(process.argv[2]||'examples/phase07/dataset')
