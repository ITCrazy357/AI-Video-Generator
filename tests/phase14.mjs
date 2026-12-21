import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {fromProject,splitScript,readings} from '../shared/story.mjs'
import {home,api,url,stop,assertIntegrity} from './harness.mjs'
process.env.KH_HOME=home
const {ff,config}=await import('../backend/config.mjs')
assert.equal(config.home,home)

const processMedia=args=>execFileSync(ff,['-v','error','-y',...args],{cwd:home,windowsHide:true,maxBuffer:4*1024*1024})
const probe=(file,...args)=>JSON.parse(execFileSync(config.ffprobe,['-v','error','-of','json',...args,file],{cwd:home,windowsHide:true}))
const post=(action,b={},status)=>api('pipeline',{op:'story',action,...b},status)
async function upload(id,file,route='timeline'){
 const res=await fetch(url+'/'+route+'-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':file},body:fs.readFileSync(path.join(home,file))})
 const m=await res.json()
 assert.equal(res.status,200,m.error)
 return m.id
}
const evidence=process.env.KH_PHASE133_EVIDENCE
const metrics={}
async function timed(name,task){
 const t=performance.now()
 const result=await task()
 metrics[name]=Math.round(performance.now()-t)
 return result
}
try{
 const lines=[
  'Sáng nay, An trở về làng sau một mùa mưa dài.', 'Cây cầu tre đã mất một nhịp.', 'Bên kia sông, ngôi trường vừa lên đèn.',
  'An tìm thấy chiếc thuyền gỗ của ông.', 'Dưới đáy thuyền còn một lỗ thủng.', 'An mang nó lên bờ cát.',
  'Cô chạy về lấy hộp đồ nghề.', 'Trong hộp có mảnh gỗ nhỏ vừa khít.', 'Cô đo lại lần nữa rồi cưa thật chậm.',
  'An đóng chiếc đinh đầu tiên.', 'Mũi búa trượt trên lớp gỗ ướt.', 'An dừng lại và lau khô cán búa.',
  'Lần này chiếc đinh nằm ngay ngắn.', 'Cô phủ nhựa cây lên đường ghép.', 'Gió từ sông thổi khô lớp nhựa.',
  'An kéo thuyền ra chỗ nước nông.', 'Một giọt nước thấm vào chân cô.', 'Cô cúi xuống nhìn thật kỹ.',
  'Đó chỉ là giọt mưa từ vành nón.', 'An bật cười rồi nhấc mái chèo.', 'Cô chất những thùng sách lên thuyền.',
  'Mây tan dần sau ngọn đồi.', 'An chèo qua khúc sông rộng nhất.', 'Mái trường bên kia đã hiện rõ.',
  'Đám trẻ ùa xuống bến đón An.', 'Mỗi bạn mang một chồng sách nhỏ.', 'An buộc thuyền vào gốc đa.',
  'Trong lớp, cô mở cuốn sách đầu tiên.', 'Trang bìa vẽ một cây cầu xanh.', 'An kể cho cả lớp nghe chuyện chiếc thuyền.'
 ]
 const p=await api('create',{doc:{title:'Chuyến đò của An',count:3,secs:4,ratio:'9:16',shots:[],audio:false}})
 const d=fromProject(p)
 d.source=lines.join('\n')
 d.duration=120
 d.scenes=splitScript(d.source,120)
 for(const s of d.scenes){
  s.visual='An đội nón, mặc áo xanh bên sông. '+s.lines[0].text
  s.lines[0].role='Người kể'
  s.lines[0].note='Ấm, chậm, nghỉ một nhịp cuối câu.'
 }
 d.approved=true
 d.step=2
 const req=()=>({id:p.id,rev:p.rev})
 async function save(){
  const r=await post('save',{...req(),title:p.title,story:d})
  p.rev=r.rev
  Object.assign(d,r.story)
 }
 async function render(){
  const r=await post('render',{...req(),hold:true})
  p.rev=r.rev
  for(let i=0;i<900;i++){
   const {result}=await post('status',req())
   if(result.file)return result.file
   if(!['RUNNING','CREATED'].includes(result.state))throw Error(JSON.stringify(result))
   await delay(400)
  }
  throw Error('Render timeout')
 }
 await save()
 const words=readings((await post('open',req())).story)['loi-doc.txt']
 assert.equal(words,d.source)
 if(evidence)fs.writeFileSync(path.join(evidence,'loi-doc.txt'),words)
 const sources=[]
 for(const color of ['red','lime','blue']){
  const file=color+'.mp4'
  processMedia(['-f','lavfi','-i','color='+color+':s=180x320:r=24:d=4','-c:v','libx264',file])
  sources.push(await upload(p.id,file))
 }
 d.scenes.forEach((s,i)=>Object.assign(s.shots[0],{video:sources[i%3],approved:true}))
 d.step=3
 await save()
 const before=d.scenes.map(s=>s.shots[0].video)
 for(const action of ['projects','open']){
  const ms=[]
  for(let i=0;i<7;i++){
   const start=performance.now()
   const out=await post(action,req())
   if(action==='open')assert.equal(out.story.scenes.length,30)
   ms.push(performance.now()-start)
  }
  metrics[action+'MedianMs']=+ms.sort((a,b)=>a-b)[3].toFixed(2)
 }
 const pack=await timed('capcutMs',()=>post('capcut',req()))
 assert.deepEqual(pack.missing,[])
 const zip=path.join(home,pack.files[0]),folder=path.join(home,'clips')
 fs.mkdirSync(folder)
 execFileSync('tar',['-xf',zip,'-C',folder],{windowsHide:true})
 assert.equal(fs.readdirSync(path.join(folder,'01-clips')).length,30)
 const csv=fs.readFileSync(path.join(folder,'05-noi-dung','thu-tu-canh.csv'),'utf8').trim().split(/\r?\n/)
 assert.equal(csv.length,31)
 for(let i=0;i<30;i++){
  const row=csv[i+1].split(',')
  assert.equal(row[1],d.scenes[i].id)
  assert.equal(+row[4],4*i)
  const video=path.join(folder,row[3])
  const rgb=processMedia(['-i',video,'-vf','scale=1:1','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
  assert.equal(rgb.indexOf(Math.max(...rgb)),i%3)
 }
 metrics.zipBytes=fs.statSync(zip).size
 if(evidence)fs.copyFileSync(zip,path.join(evidence,'capcut-before-voice.zip'))
 for(const [take,hz] of [440,660].entries()){
  // Pure tones are timing markers, never a claim of synthesized or recorded speech.
  const wav='marker'+take+'.wav'
  processMedia(['-f','lavfi','-i','sine=f='+hz+':r=48000:d=120',wav])
  d.step=4
  d.voices=[await upload(p.id,wav,'audio')]
  d.confirmed=true
  await save()
  const file=await timed(take?'rerenderMs':'renderMs',render)
  const {streams:[v,a]}=probe(file,'-count_frames','-show_streams')
  assert.deepEqual([v.width,v.height,v.codec_name,v.r_frame_rate,+v.nb_read_frames,a.codec_name],[720,1280,'h264','24/1',2880,'aac'])
  const frames=processMedia(['-i',file,'-vf','fps=1/4,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-'])
  assert.equal(frames.length,90)
  for(let i=0;i<30;i++){
   const rgb=frames.subarray(i*3,i*3+3)
   assert.equal(rgb.indexOf(Math.max(...rgb)),i%3)
  }
  const pcm=processMedia(['-i',file,'-vn','-ar','8000','-ac','1','-f','s16le','-'])
  const samples=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2)
  assert(samples.length>=960000)
  for(let i=0;i<120;i++){
   const sec=samples.subarray(i*8000,(i+1)*8000)
   const count=sec.reduce((n,s,j)=>n+Number(s>=0&&sec[j-1]<0),0)
   assert(Math.abs(count-hz)<4,'Audio at second '+i+' expected '+hz+' got '+count)
  }
  assert.deepEqual((await post('open',req())).story.scenes.map(s=>s.shots[0].video),before)
  assert.equal((await api('ai-settings',{op:'history',project:p.id})).length,0)
  metrics['mp4Bytes'+take]=fs.statSync(path.join(home,file)).size
  if(evidence)fs.copyFileSync(path.join(home,file),path.join(evidence,'An-'+hz+'.mp4'))
  console.log('PASS 2880 frames, 30 ordered scenes, 120 audio markers including tail',hz)
 }
 console.log('PASS reused 30 clips, 0 AI entries',await assertIntegrity(),JSON.stringify(metrics))
}finally{await stop()}
