export const modes=['FULL_AUTO','SEMI_AUTO','MANUAL']
export const stageGraph={
 BRIEF_VALIDATION:[],IDEA_GENERATION:['BRIEF_VALIDATION'],SCRIPT_GENERATION:['IDEA_GENERATION'],
 SCRIPT_REVIEW:['SCRIPT_GENERATION'],ENTITY_EXTRACTION:['SCRIPT_REVIEW'],
 CHARACTER_PLANNING:['ENTITY_EXTRACTION'],ENVIRONMENT_PLANNING:['ENTITY_EXTRACTION'],
 STORYBOARD_GENERATION:['CHARACTER_PLANNING','ENVIRONMENT_PLANNING'],SHOT_PLANNING:['STORYBOARD_GENERATION'],
 PROMPT_GENERATION:['SHOT_PLANNING'],REFERENCE_PREPARATION:['PROMPT_GENERATION'],
 VIDEO_GENERATION:['REFERENCE_PREPARATION'],QUALITY_CONTROL:['VIDEO_GENERATION'],
 SHOT_REPAIR:['QUALITY_CONTROL'],ROUGH_CUT:['SHOT_REPAIR'],TIMELINE_ASSEMBLY:['ROUGH_CUT'],
 VOICE_PRODUCTION:['TIMELINE_ASSEMBLY'],AUDIO_MIXING:['VOICE_PRODUCTION'],SUBTITLE_GENERATION:['AUDIO_MIXING'],
 FINAL_RENDER:['SUBTITLE_GENERATION'],FINAL_VERIFICATION:['FINAL_RENDER'],DELIVERY:['FINAL_VERIFICATION']
}
export const stageKeys=Object.keys(stageGraph)
export const reviewStages=['IDEA_GENERATION','SCRIPT_REVIEW','CHARACTER_PLANNING','ENVIRONMENT_PLANNING','STORYBOARD_GENERATION',
 'PROMPT_GENERATION','VIDEO_GENERATION','ROUGH_CUT','AUDIO_MIXING','FINAL_VERIFICATION']
export const completed=['COMPLETED','SKIPPED']
export const transitions={
 CREATED:['PENDING','CANCELLED'],PENDING:['READY','CANCELLED','OUTDATED'],READY:['RUNNING','CANCELLED','OUTDATED'],
 RUNNING:['READY','COMPLETED','SKIPPED','WAITING_APPROVAL','BLOCKED','FAILED','RETRYING','UNKNOWN','CANCELLED','PAUSED'],
 WAITING_APPROVAL:['READY','COMPLETED','FAILED','OUTDATED','CANCELLED'],
 PAUSED:['READY','CANCELLED','OUTDATED'],BLOCKED:['READY','CANCELLED','OUTDATED'],
 RETRYING:['READY','CANCELLED'],FAILED:['READY','OUTDATED','CANCELLED'],CANCELLED:['READY'],
 COMPLETED:['OUTDATED'],SKIPPED:['OUTDATED'],OUTDATED:['PENDING'],UNKNOWN:['READY','CANCELLED']
}
export function orderedStages(graph){
 const seen=new Set(),visiting=new Set(),order=[]
 function visit(key){
  if(!Object.hasOwn(graph,key)||visiting.has(key))throw Error('Dependency không hợp lệ hoặc có vòng tròn.')
  if(seen.has(key))return
  visiting.add(key);graph[key].forEach(visit);visiting.delete(key);seen.add(key);order.push(key)
 }
 Object.keys(graph).forEach(visit)
 return order
}
export function affectedStages(keys,graph=stageGraph){
 const affected=new Set(keys)
 for(const key of orderedStages(graph))if(graph[key].some(dependency=>affected.has(dependency)))affected.add(key)
 return [...affected]
}
const presets=[
 ['tiktok','TikTok 30 giây',30,'9:16',30,5],['shorts','YouTube Shorts 60 giây',60,'9:16',30,5],
 ['animation','Hoạt hình 3 phút',180,'16:9',24,6],['story','Kể chuyện 5 phút',300,'16:9',24,6],
 ['product','Quảng cáo sản phẩm',30,'16:9',24,5],['education','Giáo dục',60,'16:9',24,6],
 ['silent','Video không lời thoại',12,'16:9',24,4],['custom','Tùy chỉnh',12,'16:9',24,4]
]
export const productionTemplates=presets.map(([id,name,duration,ratio,fps,shotSeconds])=>({id,name,brief:{
 general:{duration,platform:id==='tiktok'?'TikTok':id==='shorts'?'YouTube Shorts':''},
 content:{pacing:'Normal',shotSeconds},visual:{style:id==='animation'?'Hoạt hình':''},
 audio:{dialogue:id==='silent'?'no':'auto',narration:id==='silent'?'no':'yes',subtitles:id!=='silent'},
 output:{ratio,fps}
}}))
