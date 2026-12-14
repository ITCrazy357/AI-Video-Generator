import {clip} from './storage.mjs'
import {check} from './errors.mjs'
export function text(s='',limit=100000){
 check(typeof s==='string'&&s.length<=limit&&!s.includes('\0')&&!/sk-[\w-]{6,}/i.test(s),'Văn bản không hợp lệ hoặc chứa khóa.')
 return s
}
export function title(s){check(text(s,500).trim(),'Thiếu tên dự án.');return s}
export function spec(p){
 check([4,6,8].includes(p.secs)&&['9:16','16:9'].includes(p.ratio)&&Number.isInteger(p.count)&&p.count>=1&&p.count<=30&&typeof p.audio==='boolean','Kiểm tra lại cấu hình.')
 return {secs:p.secs,ratio:p.ratio,count:p.count,audio:p.audio}
}
function file(f){if(!f)return undefined;check(typeof f==='string'&&clip.test(f),'Sai đường dẫn video.');return f}
export function validate(j){
 check(j&&Array.isArray(j.shots)&&(!j.shots.length||j.shots.length===j.count))
 return {title:title(j.title),idea:text(j.idea),style:text(j.style),guide:text(j.guide),...spec(j),
  sample:j.sample===true,final:file(j.final),shots:j.shots.map(s=>{
   check(s&&typeof s.prompt==='string')
   if(s.job)check(/^[a-zA-Z0-9_.:-]{1,250}$/.test(text(s.job)))
   return {beat:text(s.beat),line:text(s.line),prompt:text(s.prompt),file:file(s.file),job:s.job||undefined}
  })}
}

