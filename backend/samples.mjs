import {schemas,screenplay} from './text/schema.mjs'
import {initial} from './text/workflow.mjs'
import {tx,run,now} from './database.mjs'
import {create,commit} from './repository.mjs'
import {check} from './errors.mjs'
import {blank,analyze,context} from '../shared/creative.mjs'
const samples=[
 ['Chuyến tàu cuối',['Lam','Minh'],['Sân ga','Toa tàu'],'Cinematic','Vé tàu',['Lam đưa tấm vé cho Minh khi còi tàu vang lên.','Minh nhìn qua cửa kính, Lam chạy dọc sân ga.']],
 ['Bình giữ nhiệt',[],['Bàn trưng bày','Bàn trưng bày'],'Product Commercial','Bình giữ nhiệt',['Ánh sáng lướt qua lớp thép mờ.','Nắp bình khép lại, logo hiện rõ.']],
 ['Đôi bạn rừng xanh',['Sóc','Thỏ'],['Bìa rừng','Gốc cây'],'3D Animation','Hạt dẻ',['Sóc và Thỏ nhìn thấy một hạt dẻ.','Hai bạn cùng gieo hạt vào đất.']],
 ['Theo dòng sông',[],['Thượng nguồn','Làng chài','Cửa biển'],'Documentary','Thuyền gỗ',['Dòng nước len giữa đá.','Thuyền cập bến lúc chợ mở.','Sông hòa vào biển.']],
 ['Vòng nước',[],['Mặt hồ','Tầng mây'],'Watercolor','Giọt nước',['Nước bốc hơi dưới ánh nắng.','Hơi nước ngưng tụ thành giọt nhỏ.']]
]
const empty=schema=>Object.fromEntries(Object.keys(schema.properties).map(k=>[k,'']))
export async function sample({index}){
 check(Number.isInteger(index)&&samples[index])
 return await tx(async ()=>{
  const [title,characters,places,style,prop,actions]=samples[index]
  const p=await create({title:'Mẫu • '+title,style,ratio:'16:9',secs:4,count:places.length,audio:false,shots:[]})
  const s=initial(p)
  Object.assign(s.brief,{duration:places.length*6,characters:characters.length})
  s.script=screenplay({...empty(schemas.Screenplay),title,characters,locations:[...new Set(places)],totalDuration:s.brief.duration,
   factChecks:index===4?['Kiểm tra mô tả ngưng tụ']:[],scenes:places.map((location,i)=>({
    ...empty(schemas.ScriptScene),sceneId:'S0'+(i+1),sceneNumber:i+1,title:location,location,action:actions[i],
    characters:i===1&&index===0?['Minh']:characters,startTime:i*6,endTime:i*6+6,duration:6,
    timeOfDay:i?'Chiều':'Sáng',visualDescription:actions[i],cameraSuggestion:i?'Cận cảnh':'Toàn cảnh',
    dialogue:[],narration:{text:index===4?actions[i]:''},soundEffects:[]
   }))},s.brief)
  s.status='APPROVED';s.meta={reason:'Mẫu cục bộ',created:now(),parent:1}
  const {rev}=await commit(p.id,{...p,studio:s})
  const items=analyze({rev,script:s.script})
  const obj=blank('prop',prop,rev);obj.fields['Trạng thái']='Nguyên vẹn'
  obj.links=s.script.scenes.map(x=>context(rev,x))
  const look=blank('style',style,rev);look.primary=true;look.fields={Preset:style,'Bảng màu':'#1b4652, #f6cb88'}
  items.push(obj,look)
  for(const a of items.filter(x=>x.type==='character')){
   const c=blank('costume','Khăn của '+a.name,rev);c.fields={'Chủ nhân':a.id,'Phụ kiện':'Khăn len','Bảng màu':'Đỏ gạch'}
   Object.assign(a.fields,{'Loại chủ thể':index===2?'Động vật':'Người','Trang phục':c.id,'Màu chính':'#1b4652','Màu phụ':'#f6cb88','Dấu hiệu':'Khăn len đỏ gạch'})
   a.locks=['Màu chính'];items.push(c)
  }
  for(const [i,a] of items.entries())await run('INSERT INTO library_versions VALUES(?,?,?,?,?)',p.id,i+1,now(),a.id,JSON.stringify({...a,version:1}))
  return {id:p.id}
 })
}
