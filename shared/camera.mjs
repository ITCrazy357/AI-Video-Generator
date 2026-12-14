const lines={
 size:['Extreme Wide Shot|Đại viễn cảnh, nhấn quy mô khi chủ thể nhỏ giữa thiên nhiên','Wide Shot|Toàn cảnh, xác định tương quan người và không gian khi mở cảnh','Full Shot|Trọn thân, thấy bước chân khi diễn hình thể','Medium Wide Shot|Từ gối lên, giữ cử chỉ tay trong cảnh nhóm','Medium Shot|Ngang thắt lưng, cân bằng nét mặt và cử chỉ khi trò chuyện','Medium Close-up|Từ ngực lên, nhấn phản ứng nhẹ trong đối thoại','Close-up|Cận mặt, tập trung cảm xúc ở điểm chuyển biến','Extreme Close-up|Đặc tả chi tiết nhỏ khi cần nhấn mắt hoặc vật chứng','Insert Shot|Cảnh chèn vật thể, làm rõ một thao tác','Establishing Shot|Cảnh định vị, giới thiệu địa điểm khi đổi không gian'],
 angle:['Eye Level|Ngang tầm mắt, tạo cảm giác gần gũi khi đối thoại','High Angle|Từ trên nhìn xuống, gợi sự nhỏ bé khi nhân vật yếu thế','Low Angle|Từ dưới nhìn lên, tôn chiều cao khi giới thiệu chủ thể','Bird’s Eye View|Nhìn từ cao, đọc địa hình khi mở không gian','Worm’s Eye View|Sát mặt đất nhìn lên, nhấn quy mô công trình','Dutch Angle|Nghiêng đường chân trời, gợi bất an khi nhịp thay đổi','Over the Shoulder|Qua vai, nối ánh mắt trong đối thoại','Point of View|Góc nhìn chủ quan, nhập vai khi khám phá','Top Down|Nhìn thẳng xuống, tách vật thể khi quay bàn sản phẩm'],
 movement:['Static|Máy đứng yên, giữ sự tập trung khi diễn xuất tinh tế','Pan Left|Lia trái, theo vật di chuyển về trái','Pan Right|Lia phải, hé lộ không gian bên phải','Tilt Up|Ngẩng máy, lộ chiều cao từ chân lên đỉnh','Tilt Down|Cúi máy, dẫn mắt xuống một chi tiết','Zoom In|Tăng tiêu cự, thu hẹp sự chú ý khi phát hiện chi tiết','Zoom Out|Giảm tiêu cự, tiết lộ môi trường xung quanh','Dolly In|Tiến máy, tăng chiều sâu khi tới gần','Dolly Out|Lùi máy, tạo xa cách khi kết cảnh','Tracking Shot|Di chuyển theo, bám sát hành trình chủ thể','Orbit|Đi vòng quanh, thể hiện khối khi quay sản phẩm','Crane|Nâng hạ máy, đổi cao độ khi chuyển cảnh','Handheld|Cầm tay, tăng tính tức thời trong cảnh tài liệu','Drone|Máy bay, mở rộng tầm nhìn trong ngoại cảnh','Push In|Đẩy gần, nhấn thời điểm nhận ra sự việc','Pull Back|Kéo xa, trả lại không gian khi khép cảnh'],
 lens:['14mm|Siêu rộng, nhấn phối cảnh khi không gian hẹp','24mm|Góc rộng, giữ kiến trúc khi đi vào phòng','35mm|Rộng vừa, giữ môi trường khi kể chuyện','50mm|Góc vừa, cân đối trong cảnh đời thường','85mm|Tele ngắn, tách nền khi chụp chân dung','100mm|Tele, nhấn chi tiết khi quay sản phẩm','135mm|Tele dài, cô lập chủ thể từ xa'],
 composition:['Rule of Thirds|Một phần ba, đặt điểm chú ý lệch tâm khi chừa hướng nhìn','Centered|Chính giữa, tập trung vào sản phẩm đơn lẻ','Symmetrical|Đối xứng, nhấn cân bằng trong kiến trúc','Leading Lines|Đường dẫn, hướng mắt theo chiều sâu khi có lối đi','Negative Space|Khoảng trống, dành chỗ cho chữ hoặc cảm giác cô đơn','Frame Within Frame|Khung trong khung, tạo lớp khi có cửa hoặc vòm']
}
export const cameras=Object.fromEntries(Object.entries(lines).map(([k,list])=>[k,Object.fromEntries([...list,'Custom|Tùy chỉnh, nhập chỉ dẫn riêng khi cần vượt mẫu có sẵn'].map(x=>x.split('|')))]))
export const cameraText=c=>Object.entries(c).filter(([,x])=>x).map(([k,x])=>cameras[k]?.[x]?x+' ('+cameras[k][x]+')':k+' '+x).join(', ')
export function sketch(k,v){
 const canvas=document.createElement('canvas');canvas.width=184;canvas.height=92
 const g=canvas.getContext('2d'),i=Object.keys(cameras[k]).indexOf(v)
 g.fillStyle='#101113';g.fillRect(0,0,184,92);g.strokeStyle='#65666c';g.fillStyle='#ffca82'
 const line=(x,y,a,b)=>{g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
 const x=k==='composition'?[61,92,92,92,28,92][i]||92:92
 const r=k==='size'?[3,6,9,11,14,19,30,49,24,5][i]||10:k==='lens'?6+i*4:10
 if(k==='angle'&&i===5)g.rotate(-.17)
 line(0,72,184,72)
 g.beginPath();g.arc(x,38,r,0,Math.PI*2);g.fill();g.fillRect(x-r*1.3,40+r,r*2.6,r*3)
 if(k==='angle'){const y=[38,15,68,3,86,58,40,36,4][i]||40;g.fillRect(i===8?86:14,y-4,12,8);line(i===8?92:24,y,92,38)}
 if(k==='movement'){g.font='26px Segoe UI Symbol';g.fillText(['■','←','→','↑','↓','⊕','⊖','↗','↙','⇢','↻','↕','≈','⤴','⇒','⇐'][i]||'?',135,44)}
 if(k==='composition'){
  if(i===0)for(const a of [1,2]){line(61*a,0,61*a,92);line(0,31*a,184,31*a)}
  if(i===1||i===2)line(92,0,92,92)
  if(i===2)for(const a of [18,142])g.strokeRect(a,14,24,58)
  if(i===3){line(0,90,92,42);line(184,90,92,42)}
  if(i===5)g.strokeRect(48,8,88,78)
 }
 return canvas
}
