import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {local} from './storage.mjs'
import {all} from './database.mjs'
import {check} from './errors.mjs'
import {atomic,directory} from './video-media.mjs'

const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^(n&1?0xedb88320:0)
 return n>>>0
})
function crcUpdate(crc,data){
 for(const byte of data)crc=(crc>>>8)^crcTable[(crc^byte)&255]
 return crc
}
async function measure(entry,signal){
 let crc=0xffffffff,size=0
 const data=entry.file?fs.createReadStream(local(entry.file)):[Buffer.from(entry.text)]
 for await(const block of data){signal?.throwIfAborted();crc=crcUpdate(crc,block);size+=block.length}
 return {crc:(crc^0xffffffff)>>>0,size}
}
export async function zip(dest,entries,{signal,publish}={}){
 return atomic(dest,async temp=>{
  const file=await fs.promises.open(local(temp),'wx')
  const central=[]
  let cursor=0,offset=0
  try{
   for(const entry of entries){
    signal?.throwIfAborted()
    if(entry.file)check(cursor+(await fs.promises.stat(local(entry.file))).size<256*1024*1024,'Gói ZIP tối đa 256 MiB.')
    const {crc,size}=await measure(entry,signal)
    check(cursor+size<256*1024*1024,'Gói ZIP tối đa 256 MiB.')
    const name=Buffer.from(entry.name),head=Buffer.alloc(30),dir=Buffer.alloc(46)
    head.writeUInt32LE(0x04034b50);head.writeUInt16LE(20,4);head.writeUInt16LE(0x800,6)
    head.writeUInt16LE(33,12);head.writeUInt32LE(crc,14);head.writeUInt32LE(size,18)
    head.writeUInt32LE(size,22);head.writeUInt16LE(name.length,26)
    dir.writeUInt32LE(0x02014b50);dir.writeUInt16LE(20,4);head.copy(dir,6,4,30);dir.writeUInt32LE(cursor,42)
    await file.writeFile(head);await file.writeFile(name)
    let copied=0,verified=0xffffffff
    const data=entry.file?fs.createReadStream(local(entry.file)):[Buffer.from(entry.text)]
    for await(const block of data){
     signal?.throwIfAborted()
     copied+=block.length
     check(copied<=size,'Tệp thay đổi khi đóng gói.')
     verified=crcUpdate(verified,block)
     await file.writeFile(block)
    }
    check(copied===size&&((verified^0xffffffff)>>>0)===crc,'Tệp thay đổi khi đóng gói.')
    central.push(dir,name)
    cursor+=head.length+name.length+size
   }
   offset=cursor
   for(const block of central){await file.writeFile(block);cursor+=block.length}
   const tail=Buffer.alloc(22)
   tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(entries.length,8);tail.writeUInt16LE(entries.length,10)
   tail.writeUInt32LE(cursor-offset,12);tail.writeUInt32LE(offset,16)
   await file.writeFile(tail)
  }finally{await file.close()}
 },{publish})
}
export const numbered=n=>String(n).padStart(3,'0')
export function fileStem(m,shot){
 return 'Scene_'+numbered(m.scenes.findIndex(s=>s.sceneId===shot.scene)+1)+'_Shot_'+numbered(m.shots.filter(x=>x.scene===shot.scene&&x.number<=shot.number).length)
}
export async function shotPackage(m,ids,configs){
 const references=await all('SELECT r.image,r.mime,a.path FROM reference_images r JOIN assets a ON a.id=r.asset WHERE r.project=?',m.projectId)
 const map=new Map(references.map(x=>[x.image,x]))
 const shots=m.shots.filter(s=>!ids||ids.includes(s.id))
 check(shots.length>0&&shots.length<=150,'Chọn 1–150 shot cho mỗi gói.')
 const entries=[]
 for(const s of shots){
  const prefix=fileStem(m,s)+'/'
  const text=(name,value)=>entries.push({name:prefix+name,text:value})
  const image=(name,id)=>{
   const r=map.get(id)
   if(!r)return
   entries.push({name:prefix+name+'.'+r.path.split('.').at(-1),file:r.path})
  }
  text('README.txt','Dùng prompt và ảnh khi bạn tạo video bằng công cụ bên ngoài. Giữ tên '+fileStem(m,s)+' hoặc '+s.id+' để gợi ý ánh xạ khi nhập lại. Khung Canvas được mô tả trong shot-metadata.json.')
  text('prompt.txt',s.prompts.combined.text)
  text('video-prompt.txt',s.prompts.video.text)
  text('image-prompt.txt',s.prompts.image.text)
  text('motion-prompt.txt',s.prompts.motion.text)
  text('generation-settings.json',JSON.stringify({output:m.output,timing:s.timing,settings:configs[s.id]?.setting||s.settings},null,2))
  text('shot-metadata.json',JSON.stringify(s,null,2))
  image('first-frame',s.first);image('last-frame',s.last)
  const refs=new Set([...s.refs,...s.assets.map(a=>a.image),s.layout.background,...s.layout.layers.map(l=>l.image)])
  for(const r of refs)if(r)image('reference-images/'+r,r)
 }
 check(entries.length<=65535,'Gói ZIP có quá nhiều mục.')
 const file=directory(m.projectId)+'/exports/'+randomUUID()+'.zip'
 await zip(file,entries)
 return {file,shots:shots.length}
}
export function suggestMapping(manifest,items){
 const shots=manifest.shots.map(s=>({id:s.id,stem:fileStem(manifest,s).toLowerCase()}))
 return items.map(item=>{
  const name=item.name.toLowerCase()
  const candidates=shots.filter(s=>name.includes(s.id)||new RegExp('(?:^|[^a-z0-9])'+s.stem+'(?:[^a-z0-9]|$)').test(name))
  return {id:item.id,name:item.name,shot:candidates.length===1?candidates[0].id:null,ambiguous:candidates.length>1}
 })
}
