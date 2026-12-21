import {check} from '../errors.mjs'

// Integer billionths of a dollar. Published limits apply across all projects.
export const sessionLimit=500_000_000,trialLimit=2_000_000_000

export function allowance(group,refs=0){
 check(Number.isInteger(refs)&&refs>=0&&refs<=4&&
  (group==='text'&&refs===0||group==='image'),'Yêu cầu ngoài hạn mức dùng thử.',403)
 return group==='text'?100_000_000:200_000_000+refs*50_000_000
}
