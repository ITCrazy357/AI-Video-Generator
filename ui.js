const $=id=>document.getElementById(id),el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
const note=t=>$('notice').textContent=t
const empty=()=>({title:'Dự án mới',idea:'',style:'',ratio:'9:16',count:3,secs:4,audio:false,guide:'',shots:[]})
const demo={...empty(),sample:true,title:'Thung lũng thức giấc',idea:'Theo chân một khinh khí cầu đỏ và vàng bay qua thung lũng lúc mặt trời mọc.',ratio:'16:9',style:'Hoạt hình 2D, tranh du lịch cổ điển',guide:'Layered plum hills, apricot dawn, red-and-gold striped balloon, swallows, stylized animated landscape.',shots:[
{beat:'Khinh khí cầu nhô lên khỏi thung lũng phủ sương.',prompt:'Wide shot. A striped balloon rises above rows of purple pine forests as the golden sun emerges. Slow lateral tracking.',line:'Bình minh chạm vào rừng thông.'},
{beat:'Máy quay tiến gần, đàn chim lướt qua.',prompt:'Close tracking shot of the red-and-gold balloon floating across the warm sky, birds crossing in front of a huge amber sun.',line:'Gió đưa ta rời mặt đất.'},
{beat:'Khinh khí cầu bay qua mặt trời rồi thu nhỏ dần.',prompt:'Pull back to a wide view. The balloon drifts across the sun and away, above the misty violet hills.',line:'Thung lũng đã thức giấc.'}
].map((s,i)=>({...s,file:'demo/'+(i+1)+'.mp4'}))}
const saved=JSON.parse(localStorage.getItem('khung-1')||'null')
let projects=saved?.projects||[structuredClone(demo)],index=saved?.index||0,p=projects[index],busy=false,stop=false
const save=()=>localStorage.setItem('khung-1',JSON.stringify({projects,index}))
function spec(){return {ratio:p.ratio,secs:p.secs,count:p.count,audio:p.audio}}
async function api(path,b){
 const res=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Key':$('key').value.trim()},body:JSON.stringify(b)})
 const j=await res.json();if(!res.ok)throw Error(j.error);return j
}
function paid(q){if(!$('key').value.trim())throw Error('Điền khóa OpenRouter ở đầu trang để dùng AI. Xem mẫu và tự soạn không cần khóa.');return confirm(q+'\nYêu cầu này gửi nội dung đến OpenRouter và có thể tính phí.')}
function lock(v){busy=v;document.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=v);$('stop').disabled=false;if(!v)$('stop').hidden=true}
async function run(fn){if(busy)return;stop=false;note('');lock(true)
 try{await fn()}catch(e){note(e.message)}finally{lock(false);save()}}
function video(file){const v=el('video');v.src='/'+file;v.controls=true;v.playsInline=true;v.preload='metadata';return v}
function link(file,label){const a=el('a',label,'link');a.href='/'+file;a.download=file.split('/').pop();return a}
function download(data,name){const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function field(s,name,label,rows){let l=el('label',label),t=el('textarea');t.rows=rows;t.value=s[name]||'';t.oninput=()=>{s[name]=t.value;save()};l.append(t);return l}
function showTime(){ $('length').textContent='Dự kiến '+p.count*p.secs+' giây  ·  '+p.ratio+'  ·  720p' }
function render(){
 $('projects').replaceChildren(...projects.map((x,i)=>new Option(x.title,i,false,i===index)))
 for(const k of ['idea','style','ratio','count','secs','guide'])$(k).value=p[k]
 $('audio').checked=p.audio;showTime()
 $('title').textContent=p.title
 $('progress').textContent=p.shots.filter(s=>s.file).length+' / '+p.shots.length+' cảnh đã có video'
 $('status').textContent=p.sample?'Bản mẫu cục bộ • 12 giây • Tạo dự án mới để bắt đầu từ trang trắng.':p.shots.length?'Sửa mô tả trước khi dựng. Nếu sửa prompt của clip đã có, hãy chọn Dựng lại để cập nhật video.':'Nhập ý tưởng ở mục 01 hoặc chọn Tự soạn từng cảnh.'
 $('actions').hidden=!p.shots.length;$('actions').style.display=p.shots.length?'flex':'none';$('look').hidden=!p.shots.length
 $('player').replaceChildren()
 if(p.final)$('player').append(video(p.final),link(p.final,'Tải phim hoàn chỉnh'))
 $('cards').replaceChildren()
 p.shots.forEach((s,i)=>{
 const card=el('div',undefined,'scene'),bar=el('div',undefined,'bar'),box=el('div',undefined,'box'),info=el('div'),more=el('details'),ctrl=el('div',undefined,'row')
 bar.append(el('span','CẢNH '+String(i+1).padStart(2,'0')+'  /  '+i*p.secs+'–'+(i+1)*p.secs+'s','num'),el('small',s.job?'Đang có tác vụ':s.file?'Đã có clip':'Chưa dựng'))
 info.append(field(s,'beat','Nội dung',2),field(s,'line','Lời đọc hoặc phụ đề',2))
 box.append(s.file?video(s.file):el('div','Khung xem trước','placeholder'),info)
 more.append(el('summary','Chỉnh prompt gửi cho Veo'),field(s,'prompt','Mô tả chính xác hình ảnh và chuyển động',4))
 if(!s.file)more.open=true
 const btn=el('button',s.job?'Kiểm tra tác vụ':s.file?'Dựng lại cảnh này':'Dựng cảnh này')
 btn.onclick=()=>run(()=>generate([i]));ctrl.append(btn)
 if(s.file)ctrl.append(link(s.file,'Tải clip'))
 if(s.job){const j=el('small','ID: '+s.job);j.style.overflowWrap='anywhere';ctrl.append(j)}
 card.append(bar,box,more,ctrl);$('cards').append(card)
 })
 lock(busy);save()
}
function use(i){index=i;p=projects[i];$('ideas').replaceChildren();$('look').open=false;note('');render()}
function add(data){projects.push(data);use(projects.length-1)}
$('projects').onchange=()=>use(+$('projects').value)
$('create').onclick=()=>{const title=prompt('Tên dự án','Dự án '+projects.length);if(title?.trim())add({...empty(),title:title.trim()})}
for(const k of ['idea','style','guide'])$(k).oninput=()=>{p[k]=$(k).value;save()}
for(const k of ['count','ratio','secs','audio'])$(k).onchange=()=>{
 let v=k==='audio'?$(k).checked:k==='ratio'?$(k).value:k==='count'?Math.max(1,Math.min(30,Math.round(+$(k).value)||1)):+$(k).value
 if(v===p[k])return render()
 if(p.shots.length){if(!confirm('Tạo bản mới theo thông số này? Bản cũ vẫn được giữ.'))return render()
 return add({...empty(),...spec(),title:p.title+' • Bản mới',idea:p.idea,style:p.style,[k]:v})}
 p[k]=v;render()
}
$('suggest').onclick=()=>run(async()=>{
 if(!paid('Yêu cầu GPT gợi ý 3 ý tưởng?'))return
 note('Đang tìm ý tưởng…')
 const r=await api('ideas',{...spec(),idea:p.idea,style:p.style})
 $('ideas').replaceChildren(...r.ideas.map(item=>{const a=el('button',item);a.onclick=()=>{p.idea=item;$('idea').value=item;save();note('Đã chọn ý tưởng. Bấm Viết kịch bản và chia cảnh để tiếp tục.')};return a}))
 note('Chọn một trong ba ý tưởng.')
})
function plan(j){
 if(p.shots.length)add({...empty(),...spec(),style:p.style,idea:p.idea,...j})
 else{Object.assign(p,j);render()}
}
$('manual').onclick=()=>plan({title:p.shots.length?p.title+' • Tự soạn':p.title,guide:p.style,shots:Array.from({length:p.count},()=>({beat:'',line:'',prompt:''}))})
$('write').onclick=()=>run(async()=>{
 if(!p.idea.trim())throw Error('Nhập ý tưởng hoặc yêu cầu gợi ý trước.')
 if(!paid('Viết kịch bản '+p.count+' cảnh? Chưa gọi Veo.'))return
 note('Đang viết kịch bản…');plan(await api('write',{...spec(),idea:p.idea,style:p.style}));note('Hãy kiểm tra prompt của từng cảnh rồi dựng thử cảnh đầu tiên.')
})
$('stop').onclick=()=>{stop=true;note('Đang dừng chờ. Tác vụ đã gửi vẫn có thể được tính phí.')}
async function generate(ids){
 const n=ids.filter(i=>!p.shots[i].job).length
 if(!ids.length)throw Error('Các cảnh đều đã có clip.')
 if(ids.some(i=>!p.shots[i].job&&!p.shots[i].prompt?.trim()))throw Error('Điền prompt cho tất cả cảnh cần dựng.')
 if(n&&!paid('Gửi '+n+' yêu cầu tạo video, tổng '+n*p.secs+' giây?'))return
 if(!$('key').value.trim())throw Error('Điền khóa đã dùng cho tác vụ.')
 $('stop').hidden=false
 try{
 for(const i of ids){
  const s=p.shots[i]
  if(stop)return
  note('Đang gửi cảnh '+(i+1)+'…')
  if(!s.job){
   const r=await api('start',{...spec(),guide:p.guide,prompt:s.prompt})
   s.job=r.job;save();render()
  }
  for(let k=0;k<150;k++){
   if(stop)return
   note('Chờ cảnh '+(i+1)+' • '+s.job)
   const r=await api('poll',{job:s.job})
   if(r.failed){delete s.job;render();throw Error('Tác vụ thất bại. Kiểm tra Activity trước khi thử lại.')}
   if(r.file){s.file=r.file;delete s.job;delete p.final;p.sample=false;render();break}
   await new Promise(ok=>setTimeout(ok,6000))
  }
  if(s.job)throw Error('Đã lưu mã tác vụ. Chọn Kiểm tra tác vụ để tiếp tục.')
 }
 note('Đã tải clip về máy. Có thể ghép MP4 khi đủ cảnh.')
 }catch(e){throw Error(e.message+' Nếu mạng bị ngắt, hãy kiểm tra Activity trước khi gửi lại.')}
}
$('all').onclick=()=>run(()=>generate(p.shots.map((s,i)=>!s.file||s.job?i:-1).filter(i=>i>=0)))
$('join').onclick=()=>run(async()=>{
 if(p.shots.some(s=>s.job||!s.file))throw Error('Cần hoàn tất tất cả cảnh trước khi ghép.')
 note('Đang ghép các cảnh…')
 p.final=(await api('join',{files:p.shots.map(s=>s.file),audio:p.audio})).file
 render();note('Đã ghép xong.');$('player').scrollIntoView({behavior:'smooth'})
})
$('backup').onclick=()=>download(JSON.stringify(p,null,2),'kich-ban.json')
$('restore').onclick=()=>$('import').click()
$('import').onchange=async e=>{
 try{const j=JSON.parse(await e.target.files[0].text())
 if(!Array.isArray(j.shots)||!['9:16','16:9'].includes(j.ratio)||![4,6,8].includes(j.secs)||!Number.isInteger(j.count)||j.count<1||j.count>30||(j.shots.length&&j.shots.length!==j.count))throw Error()
 const valid=f=>f==null||typeof f==='string'&&(!f||/^(demo\/[123]|output\/[a-f0-9-]{36})\.mp4$/.test(f))
 const textFields=(obj,keys)=>keys.every(k=>obj[k]==null||typeof obj[k]==='string')
 if(!textFields(j,['title','idea','style','guide'])||!valid(j.final)||
    !j.shots.every(s=>s&&valid(s.file)&&typeof s.prompt==='string'&&textFields(s,['beat','line','job'])))throw Error()
 add({...empty(),...j})}catch{note('Chọn JSON đã lưu từ Khung Hình.')}finally{e.target.value=''}
}
$('srt').onclick=()=>{
 const stamp=t=>new Date(t*1000).toISOString().slice(11,19)+',000'
 let n=0;const lines=p.shots.map((s,i)=>{
  const line=String(s.line??'').trim()
  return line?[++n,stamp(i*p.secs)+' --> '+stamp((i+1)*p.secs),line].join('\n'):''
 }).filter(Boolean)
 if(!n)return note('Điền lời đọc hoặc phụ đề trước.')
 download('\ufeff'+lines.join('\n\n')+'\n','phu-de.srt')
}
render()
fetch('/health').then(r=>r.json()).then(j=>$('ff').textContent=j.hasFF?'✓ FFmpeg đã sẵn sàng':'Cài FFmpeg để ghép MP4. Các chức năng khác vẫn dùng được.')
