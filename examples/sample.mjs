// Dữ liệu mẫu có chủ đích riêng, tách khỏi provider và logic biên kịch.
export const title='Tiếng rao cuối phố'
const beats=[
 ['Chiếc loa im bặt','Đặt câu hỏi ngay trong ba giây đầu','Ngõ nhỏ','Loa phường rè lên một tiếng rồi tắt. Linh giơ máy ghi âm, chờ một âm thanh vẫn đến mỗi sáng.','Cận đèn đỏ nhấp nháy, lấy nét sang con ngõ trống.','Tiếng điện rè, tiếng chim xa','Chờ đợi',''],
 ['Khung giờ trống','Cho thấy điều sắp biến mất','Phòng thu','Trên màn hình là bản đồ âm thanh của khu phố. Ô sáu giờ sáng còn trống. Linh nhìn tờ thông báo đóng cửa lò bánh hôm nay.','Máy trượt từ bản đồ xuống dòng ngày tháng được khoanh tròn.','Nhịp tích tắc','Sốt ruột','Linh|Còn thiếu tiếng rao của bác.'],
 ['Chuyến xe cuối','Tìm nguồn âm thanh','Cửa lò bánh','Linh chạy đến khi bác An vừa khóa cửa. Chiếc xe đạp cũ đã tháo chiếc loa con khỏi ghi đông.','Theo vai Linh, dừng ở vòng kẹp trống.','Khóa sắt khép, chân chống bật','Hụt hẫng','An|Hôm nay bác nghỉ rồi, cháu ạ.'],
 ['Xin một lần nữa','Đặt hai mong muốn đối diện nhau','Cửa lò bánh','Linh chìa máy ghi âm. Bác An nhìn dãy nhà bên kia đường, rồi khẽ đẩy máy xuống.','Trung cảnh hai người, giữ khoảng lặng sau câu nói.','Tiếng xích xe','Ngập ngừng','An|Rao mà không có bánh, người ta chờ.'],
 ['Cánh cửa mở','Đảo chiều người lên tiếng','Ngõ nhỏ','Một cánh cửa hé mở. Linh cất máy, hít một hơi rồi gọi như mọi sáng vẫn nghe. Những cửa sổ khác lần lượt sáng đèn.','Lùi chậm theo con ngõ, giữ Linh ở tiền cảnh.','Chốt cửa, tiếng dép trên cầu thang','Ấm áp','Linh|Bánh mì nóng đây!'],
 ['Âm thanh còn lại','Trả lời câu hỏi đầu phim','Ngõ nhỏ','Bác An bật cười. Linh bấm ghi. Trên bản đồ âm thanh, ô sáu giờ sáng hiện một dải sóng mang tên Tiếng cười của bác An.','Cận ngón tay bấm ghi, nối hình sang dải sóng màu hổ phách.','Tiếng cười và chuông xe khuất dần','Lưu luyến','']
]
export async function sample(api){
 const project=await api('create',{doc:{title,idea:'Thu lại âm thanh một khu phố trước khi lò bánh cuối cùng đóng cửa.',style:'Phim đời thường, ánh sáng sớm',count:3,ratio:'16:9',audio:false,secs:4,shots:[]}})
 let v={id:project.id,rev:1}
 async function call(op,data={}){v=await api('studio',{id:project.id,rev:v.rev,op,...data});return v}
 const gen=(step,data={})=>call('generate',{step,token:crypto.randomUUID(),operation:crypto.randomUUID(),...data})
 await call('get')
 const brief={...v.studio.brief,topic:'Ký ức âm thanh của một con phố',category:'Phim ngắn',genre:'Đời thường',platform:'YouTube',audience:'Người trẻ sống xa nhà',emotion:'Bâng khuâng',tone:'Ấm áp, tiết chế',duration:60,characters:2,dialogue:'yes',narration:'no',source:beats.map(x=>x[3]).join('\n'),ending:'Một tiếng cười thay cho tiếng rao'}
 await call('save',{brief,mode:'PROFESSIONAL'})
 await gen('ideas',{count:3})
 const ideas=v.studio.ideas
 Object.assign(ideas[0],{title,logline:'Muốn giữ tiếng rao cuối cùng của bác bán bánh, Linh lại thu được âm thanh cô chưa từng để ý.',hook:'Sáu giờ sáng. Vì sao ngoài ngõ vẫn im lặng?',usp:'Kể chuyện mất mát qua một âm thanh vắng mặt.'})
 await call('save',{ideas,selected:[ideas[0].id],favorites:[ideas[0].id]})
 for(const k of ['direction','outline','screenplay','dialogue'])await gen(k)
 const script=v.studio.script
 Object.assign(script,{characters:['Linh','An'],locations:['Ngõ nhỏ','Phòng thu','Cửa lò bánh'],openingHook:ideas[0].hook,storyStructure:'Vắng âm → tìm kiếm → từ chối → cuộc gọi đáp',conflict:'Linh muốn lưu tiếng rao. Bác An không muốn người mua chờ bánh.',climax:'Linh tự cất tiếng rao.',resolution:'Máy ghi lại tiếng cười của bác An.',synopsis:'Trong buổi sáng cuối của lò bánh, Linh tìm bác An để hoàn tất bản đồ âm thanh khu phố. Khi bác từ chối rao suông, cô bất ngờ tự mình gọi cả con ngõ thức dậy.'})
 script.scenes.forEach((a,i)=>{
  const [title,narrativePurpose,location,action,cameraSuggestion,sound,emotion,line]=beats[i]
  const [speaker,words]=line.split('|')
  Object.assign(a,{title,narrativePurpose,action,location,cameraSuggestion,emotion,timeOfDay:'Sáu giờ sáng',characters:i<2?['Linh']:['Linh','An'],dialogue:line?[{speaker,line:words}]:[],soundEffects:sound.split(', '),visualDescription:action,backgroundMusic:i===5?'Hai nốt piano sau tiếng cười':'Không nhạc',continuityNotes:'Máy ghi âm màu bạc trong tay phải Linh. Ánh sáng từ đầu ngõ bên trái.',transition:i===5?'Mờ dần':'Cắt theo âm thanh'})
 })
 await call('save',{script})
 for(const k of ['continuity','review'])await gen(k)
 await call('lock',{sceneId:script.scenes[0].sceneId})
 await call('approve')
 return v
}
