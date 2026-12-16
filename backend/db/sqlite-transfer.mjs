import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import fs from 'node:fs'
import {inspectSqlite,backupSqlite} from './sqlite-file.mjs'
import {migratePostgres,pgTransaction,writeLock} from './postgres.mjs'

const expected=[
 'projects','scripts','assets','scenes','scene_versions','project_snapshots','legacy_imports',
 'library_versions','reference_images','storyboard_versions','generation_batches','generation_jobs',
 'generation_attempts','usage_logs','video_versions','video_imports','production_preferences',
 'quality_presets','quality_runs','quality_items','quality_issues','timeline_sequences','timeline_versions',
 'timeline_media','timeline_renders'
]
const pipelineTables=['pipeline_runs','pipeline_stages','pipeline_events','pipeline_templates']
const aiTables=['ai_routing','ai_budgets','ai_ledger']
function check(ok,message){if(!ok)throw new Error(message)}
function identifier(value){
 check(/^[a-z_][a-z_0-9]*$/.test(value),'Tên cột/bảng không tương thích.')
 return '"'+value+'"'
}
function register(db){
 const version=inspectSqlite(db)
 check([7,8,9,10].includes(version),'Công cụ yêu cầu bản SQLite schema 7 đến 10 đã kiểm tra.')
 const names=[...expected,...(version>=8?pipelineTables:[]),...(version>=10?aiTables:[])]
 const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(x=>x.name)
 check(tables.length===names.length&&names.every(name=>tables.includes(name)),'Danh mục bảng SQLite không khớp schema.')
 const done=new Set()
 return names.map(name=>{
  const keys=db.prepare('SELECT "table" FROM pragma_foreign_key_list(?)').all(name)
  check(keys.every(k=>k.table===name||done.has(k.table)),'Thứ tự khóa ngoại chưa tương thích ở '+name)
  const columns=db.prepare('SELECT name FROM pragma_table_info(?) ORDER BY cid').all(name).map(r=>r.name)
  check(columns.length&&columns.every(Boolean),'Không đọc được cột của '+name)
  done.add(name)
  return {name,columns}
 })
}
const fields=columns=>columns.map(identifier).join(',')
function sqliteRows(db,spec){
 return db.prepare('SELECT rowid AS kh_order,'+fields(spec.columns)+' FROM '+identifier(spec.name)+' ORDER BY rowid').iterate()
}
function canonical(row,spec){
 return ['kh_order',...spec.columns].map(k=>{
  const value=row[k]
  check(value!==undefined,'Thiếu cột khi đối chiếu '+spec.name+'.'+k)
  if(value instanceof Uint8Array)return {binary:Buffer.from(value).toString('base64')}
  if(typeof value==='number')check(Number.isFinite(value),'Số không hữu hạn trong '+spec.name+'.'+k)
  return value
 })
}
function accumulator(){
 const hash=createHash('sha256')
 let rows=0
 return {add(values){rows++;hash.update(JSON.stringify(values)+'\n')},result(){return {rows,sha256:hash.digest('hex')}}}
}
function summarize(db,specs){
 return specs.map(spec=>{
  const counter=accumulator()
  for(const row of sqliteRows(db,spec))counter.add(canonical(row,spec))
  return {table:spec.name,...counter.result()}
 })
}
const sourceHash=report=>createHash('sha256').update(JSON.stringify(report)).digest('hex')
function openReadOnly(file){
 const db=new DatabaseSync(resolve(file),{readOnly:true})
 db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=5000')
 return db
}
export function dryRunSqlite(file){
 const db=openReadOnly(file)
 try{
  db.exec('BEGIN')
  const tables=summarize(db,register(db))
  return {mode:'dry-run',schema:db.prepare('PRAGMA user_version').get().user_version,digest:sourceHash(tables),tables}
 }finally{db.close()}
}
export async function createMigrationBackup(source,destination){
 check(resolve(source)!==resolve(destination),'Chọn đường dẫn sao lưu khác nguồn.')
 const db=openReadOnly(source)
 try{
  await backupSqlite(db,resolve(destination))
  return dryRunSqlite(destination)
 }finally{db.close()}
}
async function insert(client,db,spec){
 const cols=['kh_order',...spec.columns]
 const sql='INSERT INTO '+identifier(spec.name)+'('+fields(cols)+') VALUES '
 let batch=[],bytes=0
 async function flush(){
  if(!batch.length)return
  const params=[]
  const groups=batch.map(row=>'('+row.map(value=>{
   params.push(value instanceof Uint8Array?Buffer.from(value):value)
   return '$'+params.length
  }).join(',')+')')
  await client.query(sql+groups.join(','),params)
  batch=[];bytes=0
 }
 for(const row of sqliteRows(db,spec)){
  const values=cols.map(c=>row[c])
  batch.push(values)
  bytes+=values.reduce((n,v)=>n+(typeof v==='string'?Buffer.byteLength(v):v?.byteLength??16),0)
  if(batch.length>=128||bytes>=2097152)await flush()
 }
 await flush()
}
async function summarizePostgres(client,specs){
 const report=[]
 for(const spec of specs){
  const counter=accumulator()
  const sql='SELECT kh_order,'+fields(spec.columns)+' FROM '+identifier(spec.name)
  let cursor=null
  for(;;){
   const result=cursor===null
    ?await client.query(sql+' ORDER BY kh_order LIMIT 128')
    :await client.query(sql+' WHERE kh_order>$1 ORDER BY kh_order LIMIT 128',[cursor])
   for(const row of result.rows)counter.add(canonical(row,spec))
   if(result.rowCount<128)break
   cursor=result.rows.at(-1).kh_order
  }
  report.push({table:spec.name,...counter.result()})
 }
 return report
}
async function setIdentity(client,table,column){
 const q=identifier(table),c=identifier(column)
 const {rows:[range]}=await client.query('SELECT max('+c+') maximum FROM '+q)
 if(range.maximum!==null){
  // ALTER SEQUENCE RESTART is transactional, unlike setval.
  const {rows:[{name}]}=await client.query('SELECT pg_get_serial_sequence($1,$2) name',[table,column])
  const sequence=name?.split('.').map(identifier).join('.')
  const next=range.maximum+1
  check(sequence&&Number.isSafeInteger(next),'Giá trị sequence không hợp lệ.')
  await client.query('ALTER SEQUENCE '+sequence+' RESTART WITH '+Math.max(1,next))
 }
}
export async function transferSqlite(backupPath,pool,expectedDigest){
 const db=openReadOnly(backupPath)
 try{
  db.exec('BEGIN')
  const specs=register(db),before=summarize(db,specs),digest=sourceHash(before)
  check(!expectedDigest||digest===expectedDigest,'Nội dung bản sao đã thay đổi sau khi kiểm tra.')
  await migratePostgres(pool)
  return await pgTransaction(pool,async client=>{
   await client.query('SELECT pg_advisory_xact_lock($1)',[writeLock])
   const {rows:[prior]}=await client.query('SELECT source_digest FROM kh_sqlite_imports LIMIT 1')
   if(prior)check(prior.source_digest===digest,'Đích đã có một lô nhập khác.')
   else{
    for(const name of [...expected,...pipelineTables,...aiTables,'app_users']){
     const {rowCount}=await client.query('SELECT 1 FROM '+identifier(name)+' LIMIT 1')
     check(!rowCount,'Đích không trống ở '+name+'. Hãy dùng database riêng.')
    }
    for(const spec of specs)await insert(client,db,spec)
   }
   const after=await summarizePostgres(client,specs)
   check(JSON.stringify(after)===JSON.stringify(before),'Dữ liệu PostgreSQL khác SQLite. Giao dịch đã rollback.')
   const owners=await client.query('SELECT 1 FROM projects WHERE owner_user_id IS NOT NULL LIMIT 1')
   check(!owners.rowCount,'Bản dữ liệu cũ phải chưa có chủ sở hữu.')
   await client.query('SET CONSTRAINTS ALL IMMEDIATE')
   if(!prior){
    for(const spec of specs)await setIdentity(client,spec.name,'kh_order')
    await setIdentity(client,'generation_attempts','id')
    await client.query('INSERT INTO kh_sqlite_imports(source_digest,tables) VALUES($1,$2)',[digest,JSON.stringify(after)])
   }
   return {mode:prior?'verified-existing':'applied',schema:db.prepare('PRAGMA user_version').get().user_version,digest,tables:after}
  })
 }finally{db.close()}
}
