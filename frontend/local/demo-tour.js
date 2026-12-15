import {createDemoTour} from '../common/demo-tour.js'

const base='/demo-workspace/'
const steps=[
 {page:'studio.html',tab:'brief',target:'[data-demo-focus="topic"]',heading:'Nhập chủ đề và thể loại',
  body:'Nhập điều video muốn nói ở ô Chủ đề. Sau đó chọn Loại video và Thể loại ngay bên dưới, ví dụ quảng cáo, phim ngắn hoặc giáo dục.'},
 {page:'studio.html',tab:'ideas',target:'[data-demo-focus="ideas"]',heading:'Chọn ý tưởng',
  body:'Bạn có thể viết ý tưởng ở tab Yêu cầu. Để thử AI mô phỏng, bấm Tạo ý tưởng rồi bấm Chọn ở phương án muốn phát triển.'},
 {page:'studio.html',tab:'script',target:'[data-demo-focus="script"]',heading:'Viết và duyệt kịch bản',
  body:'Dùng Viết kịch bản để thử Mock hoặc chọn Tự soạn kịch bản. Sửa nội dung cảnh, thời lượng và lời thoại rồi bấm Duyệt bản này để đưa kịch bản sang Storyboard.'},
 {page:'library.html',tab:'home',target:'[data-demo-focus="assets"]',heading:'Chuẩn bị nhân vật và bối cảnh',
  body:'Sau khi duyệt kịch bản, trích xuất nhân vật và địa điểm ở đây. Bổ sung trang phục, đạo cụ và ảnh tham chiếu để các cảnh dùng nhất quán.'},
 {page:'storyboard.html',target:'#new',heading:'Chia cảnh thành cú máy',
  body:'Bấm Tạo bảng, chọn kịch bản đã duyệt rồi lập storyboard. Chỉnh góc máy, thời lượng và prompt từng shot. Duyệt bảng để chuyển sang sản xuất.'},
 {page:'video-production.html',target:()=>document.querySelector('#method')?.closest('label')||document.querySelector('#start'),heading:'Chuẩn bị clip cho từng shot',
  body:'Chọn chế độ Mock để thử với clip mẫu hoặc nhập video của bạn. Bấm Tạo batch để đưa các shot trong storyboard đã duyệt vào hàng đợi.'},
 {page:'quality.html',target:'#start',heading:'Kiểm tra clip trước khi dựng',
  body:'Chọn storyboard và đợt sản xuất. Bấm Phân tích để kiểm tra clip, xem cảnh báo rồi chọn take phù hợp để đưa vào Timeline.'},
 {page:'timeline.html',target:'#audioToggle',heading:'Dựng Timeline, âm thanh và phụ đề',
  body:'Tạo bản dựng từ storyboard hoặc nhập media. Sắp xếp, cắt clip rồi mở Âm thanh & Phụ đề để chỉnh lời đọc, nhạc nền và mốc hiện chữ.'},
 {page:'timeline.html',target:'#export',heading:'Xuất video',
  body:'Bấm Xuất MP4 để chạy FFmpeg và tải video sau khi xuất xong. Nút Phụ đề bên cạnh cho phép xuất tệp riêng.'}
]

if(location.pathname.startsWith(base)){
 const entry=document.createElement('button')
 entry.type='button';entry.textContent='Hướng dẫn tạo video'
 document.querySelector('header')?.append(entry)
 const url=new URL(location.href),pending=url.searchParams.get('tour')
 const project=()=>document.body.dataset.khProject||document.querySelector('select#projects,select#project')?.value||url.searchParams.get('id')
 const tour=createDemoTour({steps,trigger:entry,prepare(step,index){
  const id=project()
  if(!id)return false
  if(location.pathname===base+step.page&&(!step.tab||location.hash==='#'+step.tab))return true
  const dest=new URL(base+step.page,location.origin)
  dest.searchParams.set('id',id);dest.searchParams.set('tour',index)
  if(step.tab)dest.hash=step.tab
  location.assign(dest)
  return false
 }})
 if(pending!==null){
  url.searchParams.delete('tour');history.replaceState(history.state,'',url)
  const index=Number(pending)
  if(/^\d+$/.test(pending)&&steps[index]?.page===location.pathname.slice(base.length))tour.show(index)
 }
}
