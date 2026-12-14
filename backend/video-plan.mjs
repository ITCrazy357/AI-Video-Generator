import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {one,all} from './database.mjs'
import {getBoard,listBoards} from './board-store.mjs'
import {read} from './repository.mjs'
import {load} from './library.mjs'
import {manifest,validateManifest} from '../shared/production.mjs'
import {references,ratio} from '../shared/planning.mjs'
import {check,PublicError} from './errors.mjs'
import {adapters,cloudModes,modes,scenarios} from './video-providers.mjs'
import {fileOK,uuid} from './video-media.mjs'

export const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const json=JSON.stringify
export const defaults={mode:'LOCAL_RENDER',height:360,speed:1,hold:false,fit:'pad',effect:'static',transition:'cut',fade:false,scenario:'success',delay:0}
export const controls={local:2,mock:3,total:3,attempts:3,shotBudget:null,batchBudget:null,projectBudget:null}
export async function preferences(id){
 const row=await one('SELECT doc FROM production_preferences WHERE project=?',id)
 return row?JSON.parse(row.doc):{project:{},scenes:{},shots:{},limits:controls}
}
const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
const integer=(x,min,max)=>Number.isInteger(x)&&number(x,min,max)
export function overrides(value={}){
 check(value&&typeof value==='object'&&!Array.isArray(value))
 const result={}
 for(const [k,v] of Object.entries(value)){
  const ok={
   brightness:number(v,-.5,.5),contrast:number(v,.5,2),saturation:number(v,0,2),mode:modes.includes(v),height:integer(v,144,1080)&&v%2===0,speed:number(v,.5,2),hold:typeof v==='boolean',
   fit:['pad','crop'].includes(v),effect:['static','pan','zoom','ken-burns'].includes(v),
   transition:['cut','crossfade'].includes(v),fade:typeof v==='boolean',scenario:scenarios.includes(v),delay:integer(v,0,30000),
   importId:uuid(v),trimIn:integer(v,0,864000),trimOut:integer(v,0,864000),withoutDependency:typeof v==='boolean'
  }[k]
  check(ok,'Cài đặt không hợp lệ: '+k)
  result[k]=v
 }
 return result
}
export function checkedPreferences(value){
 check(value&&typeof value==='object')
 const group=obj=>{
  check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length<=2000)
  return Object.fromEntries(Object.entries(obj).map(([id,opt])=>{
   check(/^[a-zA-Z0-9_-]{1,100}$/.test(id));return [id,overrides(opt)]
  }))
 }
 const limits={...controls}
 for(const [k,v] of Object.entries(value.limits||{})){
  check(Object.hasOwn(controls,k))
  check(k.endsWith('Budget')?(v===null||number(v,0,1000000)):integer(v,1,k==='attempts'?10:6),'Giới hạn không hợp lệ.')
  limits[k]=v
 }
 return {project:overrides(value.project),scenes:group(value.scenes||{}),shots:group(value.shots||{}),limits}
}
export const importRow=async (id,key)=>{
 const row=await one('SELECT * FROM video_imports WHERE project=? AND id=?',id,key||'')
 return row&&{...row,meta:JSON.parse(row.meta)}
}
export async function boardChoices(id){
 const distinct=new Map()
 for(const r of await listBoards(id)){
  if(['APPROVED','READY_FOR_GENERATION'].includes(r.status)){
   const key=r.board+':'+r.version;distinct.set(key,r)
  }
 }
 return [...distinct.values()]
}
export async function canonical(id,board,version,submitted){
 const p=await read(id)
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 const d=await getBoard(id,board,version)
 check(d,'Phiên bản storyboard không tồn tại.',404)
 const data=await load(id),v=data.scripts.find(x=>x.rev===d.script)
 check(v,'Bản kịch bản đã duyệt không còn.')
 let m
 try{
  m=manifest(d,data,v.script,p.studio?.script||v.script)
  validateManifest(m)
 }catch(e){throw new PublicError('Manifest không hợp lệ. '+e.message)}
 if(submitted){
  try{validateManifest(submitted)}catch{throw new PublicError('Production Manifest không hợp lệ.')}
  const expected=manifest(d,data,v.script,v.script)
  check(isDeepStrictEqual(submitted,m)||isDeepStrictEqual(submitted,expected),'Manifest khác snapshot của storyboard trong dự án.')
 }
 return m
}
export function dependencyOrder(items){
 const map=new Map(items.map(s=>[s.id,s])),visiting=new Set(),done=new Set(),order=[]
 const visit=item=>{
  if(done.has(item.id))return
  check(!visiting.has(item.id),'Phụ thuộc vòng tại shot '+item.number+'.')
  visiting.add(item.id)
  if(item.depends){
   const parent=map.get(item.depends.id)
   check(parent,'Thiếu shot nguồn cho shot '+item.number+'.')
   visit(parent)
  }
  visiting.delete(item.id);done.add(item.id);order.push(item.id)
 }
 for(const item of items)visit(item)
 return order
}
export const selectedTake=async (id,m,shot)=>await one('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? AND shot=? AND selected=1 AND archived=0',id,m.storyboardId,m.storyboardVersion,shot)
export function isOutdated(row,m,picked,seen=new Set()){
 if(!row)return true
 if(seen.has(row.id))return true
 seen.add(row.id)
 const d=JSON.parse(row.doc)
 if(!d.parentShot)return false
 const source=picked.get(d.parentShot)
 return !source||source.id!==d.parentTake||isOutdated(source,m,picked,seen)
}
export async function makePlan(b){
 check(uuid(b.id)&&uuid(b.board)&&integer(b.version,1,1e9))
 const m=await canonical(b.id,b.board,b.version,b.manifest),prefs=await preferences(b.id)
 const errors=m.validation.filter(w=>['ERROR','BLOCKING'].includes(w.level)||w.msg.startsWith('Prompt cũ')).map(w=>({shot:w.id||null,message:w.msg+(w.detail?' · '+w.detail:'')}))
 if(!m.contentReady)errors.push({message:'Bản nội dung chưa sẵn sàng. Kiểm tra lại duyệt và dữ liệu nguồn.'})
 let order=[]
 try{order=dependencyOrder(m.shots)}catch(e){errors.push({message:e.message})}
 const picked=new Map((await all('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? AND selected=1',b.id,b.board,b.version)).map(row=>[row.shot,row]))
 const requested=overrides(b.settings),shotOptions=b.shotSettings||{}
 check(typeof shotOptions==='object'&&!Array.isArray(shotOptions)&&Object.keys(shotOptions).length<=2000)
 const ids=b.shots
 check(ids===undefined||Array.isArray(ids)&&ids.every(id=>m.shots.some(s=>s.id===id)),'Danh sách shot không hợp lệ.')
 const failed=new Set(b.scope==='failed'?(await all("SELECT shot FROM generation_jobs WHERE project=? AND status='FAILED' AND batch IN (SELECT id FROM generation_batches WHERE board=? AND version=?)",b.id,b.board,b.version)).map(j=>j.shot):[])
 const compatible=new Set(m.shots.filter(s=>!isOutdated(picked.get(s.id),m,picked)&&fileOK(JSON.parse(picked.get(s.id).doc).trimmed)).map(s=>s.id))
 const candidates=m.shots.filter(s=>
  (!ids||ids.includes(s.id))&&(!b.scene||s.scene===b.scene)&&
  (b.scope!=='missing'||!compatible.has(s.id))&&(b.scope!=='failed'||failed.has(s.id)))
 const chosen=new Set(candidates.map(s=>s.id)),settings={},imports=new Map()
 const images=new Map(m.images.map(r=>[r.image,r]))
 const sceneNumbers=new Map(m.scenes.map((s,i)=>[s.sceneId,i+1]))
 for(const s of candidates){
  try{
   const o={...defaults,...prefs.project,...prefs.scenes[s.scene],...prefs.shots[s.id],...requested,...overrides(shotOptions[s.id])}
   const r=ratio(m.output.ratio),w=Math.round(o.height*r/2)*2
   check(w>=144&&w<=1920,'Độ phân giải hoặc tỷ lệ vượt giới hạn 144–1920 px. Giảm chiều cao hoặc đổi tỷ lệ.')
   check(o.mode==='MANUAL_IMPORT'||o.trimOut===undefined,'Trim Out tùy chọn áp dụng cho video nhập.')
   check(s.frames<=14400&&s.timing.generation<=14400,'Shot vượt 14.400 frame.')
   if(!o.withoutDependency&&s.depends)check(chosen.has(s.depends.id)||compatible.has(s.depends.id),'Shot nguồn chưa có take hợp lệ. Chọn cả shot nguồn hoặc bỏ phụ thuộc có chủ đích.')
   const input=o.importId?(imports.get(o.importId)||await importRow(b.id,o.importId)):undefined
   if(input)imports.set(o.importId,input)
   const cfg={...o,width:w,fps:m.output.fps,frames:s.frames,generation:s.timing.generation,trimIn:o.trimIn??s.timing.trimIn,
    sceneNumber:sceneNumbers.get(s.scene),dependency:o.withoutDependency?null:s.depends?.id??null,
    pinnedParent:o.withoutDependency||!s.depends||chosen.has(s.depends.id)?null:picked.get(s.depends.id)?.id??null}
   if(o.mode==='MANUAL_IMPORT'&&input&&o.trimOut!==undefined){
    const available=Math.round(input.meta.seconds/o.speed*cfg.fps)
    check(available-cfg.trimIn-o.trimOut===cfg.frames,'Trim In và Trim Out phải giữ đúng số frame theo kế hoạch.')
   }
   const prompt=s.prompts.video?.text
   check(typeof prompt==='string'&&prompt.trim()&&prompt.length<=30000,'Prompt video trống hoặc vượt giới hạn.')
   check(Object.values(s.prompts).every(p=>Number.isInteger(p.version)&&typeof p.text==='string'),'Phiên bản prompt không hợp lệ.')
   const refs=[...new Set(references(s))].map(id=>images.get(id))
   cfg.ignoredHints=o.mode==='MANUAL_IMPORT'||cloudModes.includes(o.mode)?[]:[...(s.settings.seed?['Seed']:[]),...(s.settings.negative?['Negative prompt']:[]),...(s.settings.requirements?['Yêu cầu model']:[])]
   check(refs.every(Boolean),'Thiếu ảnh theo manifest.')
   if(!cloudModes.includes(o.mode)){
    check(o.mode==='MANUAL_IMPORT'||cfg.trimIn+cfg.frames<=cfg.generation,'Trim In vượt thời lượng tạo.')
    adapters[o.mode].validateInput(s,cfg,input)
   }
   const fingerprint=hash({provider:o.mode,model:adapters[o.mode]?.getCapabilities().model||null,cfg,source:input?.meta.sha,
    prompts:s.prompts,camera:s.camera,layout:s.layout,assets:s.assets,refs:refs.map(x=>x.sha),first:s.first,last:s.last,
    required:s.settings.requirements,seed:s.settings.seed,negative:s.settings.negative})
   settings[s.id]={...cfg,fingerprint,estimated:adapters[o.mode]?.estimateCost()??null}
  }catch(e){errors.push({shot:s.id,message:e.message})}
 }
 const items=candidates.map(s=>({shot:s.id,episode:s.scene,number:s.number,frames:s.frames,setting:settings[s.id]}))
 const estimated=items.every(i=>i.setting?.estimated===0)?0:null
 return {manifest:m,items,order:order.filter(id=>chosen.has(id)),errors,limits:prefs.limits,estimated}
}
