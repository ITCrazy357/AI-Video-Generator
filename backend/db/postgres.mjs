import pg from 'pg'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const files=['001_schema_7.sql','002_project_ownership.sql','003_sqlite_import_registry.sql','004_pipeline.sql','005_pipeline_indexes.sql','006_ai_provider_foundation.sql']
export const schemaLock=9209101
export const writeLock=9209102
const number=value=>{
 const n=Number(value)
 if(!Number.isSafeInteger(n))throw new Error('Số nguyên PostgreSQL vượt giới hạn JavaScript.')
 return n
}
const types={getTypeParser(oid,format){
 if(format!=='binary'&&[20,1700].includes(oid))return oid===20?number:Number
 if(format!=='binary'&&[114,3802].includes(oid))return value=>value
 return pg.types.getTypeParser(oid,format)
}}
export function createPool(connectionString,max=4){
 const pool=new pg.Pool({connectionString,max,types,connectionTimeoutMillis:5000,idleTimeoutMillis:15000,
  query_timeout:22000,application_name:'khung-hinh'})
 pool.on('error',()=>console.error('Mất kết nối PostgreSQL nhàn rỗi.'))
 return pool
}
export async function pgTransaction(pool,fn){
 const client=await pool.connect()
 let unusable=false
 try{
  await client.query('BEGIN')
  await client.query("SET LOCAL statement_timeout = '20s'; SET LOCAL idle_in_transaction_session_timeout = '45s'")
  const result=await fn(client)
  await client.query('COMMIT')
  return result
 }catch(error){
  try{await client.query('ROLLBACK')}catch{unusable=true}
  throw error
 }finally{client.release(unusable)}
}
async function manifest(){
 return Promise.all(files.map(async(name,index)=>{
  const sql=await readFile(new URL('./postgres/'+name,import.meta.url),'utf8')
  return {version:index+1,sql,hash:createHash('sha256').update(sql).digest('hex')}
 }))
}
async function verify(client,apply){
 const rs=await client.query('SELECT version, checksum FROM kh_schema_migrations ORDER BY version')
 const migrations=await manifest()
 for(const [i,row] of rs.rows.entries()){
  if(row.version!==i+1||row.checksum!==migrations[i]?.hash)throw new Error('Lịch sử migration PostgreSQL không khớp.')
 }
 if(!apply&&rs.rowCount!==migrations.length)throw new Error('Cần áp dụng migration PostgreSQL trước khi khởi động.')
 for(const m of migrations.slice(rs.rowCount)){
  await client.query(m.sql)
  await client.query('INSERT INTO kh_schema_migrations(version,checksum) VALUES($1,$2)',[m.version,m.hash])
 }
}
export async function migratePostgres(pool){
 return pgTransaction(pool,async client=>{
  await client.query('SELECT pg_advisory_xact_lock($1)',[schemaLock])
  await client.query('SELECT pg_advisory_xact_lock($1)',[writeLock])
  await client.query('CREATE TABLE IF NOT EXISTS kh_schema_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)')
  await verify(client,true)
 })
}

const json=/json_extract\(([\w.]+),\s*'\$\.([\w.]+)'\)/g
const compiled=new Map()
export function postgresSQL(source){
 if(compiled.has(source))return compiled.get(source)
 const ignore=/^INSERT OR IGNORE INTO\b/i.test(source)
 const returning=/^INSERT INTO generation_attempts\s*\(job,kind,created,result\)/i.test(source)
 let sql=source.replace(/^INSERT OR IGNORE INTO\b/i,'INSERT INTO')
  .replace(json,(_match,field,key)=>{
   const p="'{"+key.split('.').join(',')+"}'"
   if(key==='studio.script')return '(('+field+'::json #> '+p+')::text)'
   const access='('+field+'::json #>> '+p+')'
   return ['version','meta.frames'].includes(key)?'('+access+'::bigint)':access
  })
  .replace(/json_type\(([\w.]+),\s*'\$\.([\w.]+)'\)/g,(_m,field,key)=>"json_typeof("+field+"::json #> '{"+key.split('.').join(',')+"}')")
  .replace(/json_set\(([\w.]+),\s*'\$\.([\w.]+)',\s*\?\)/g,(_m,field,key)=>"(jsonb_set("+field+"::jsonb, '{"+key.split('.').join(',')+"}', to_jsonb(?::text)))::text")
  .replace(/\bjson_group_array\(/g,'json_agg(')
  .replace(/\bjson_object\(/g,'json_build_object(')
  .replace(/\bIS NOT\s+\?/gi,'IS DISTINCT FROM ?')
  .replace(/\browid\b/gi,'kh_order')
 let n=0
 sql=sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g,token=>token==='?'?'$'+(++n):token)
 if(ignore)sql+=' ON CONFLICT DO NOTHING'
 if(returning)sql+=' RETURNING id'
 const query={sql,n,returning}
 if(compiled.size<512)compiled.set(source,query)
 return query
}
function applicationRow(row){
 if(!row)return undefined
 delete row.kh_order
 delete row.owner_user_id
 return row
}
async function execute(client,kind,source,args){
 const {sql,n,returning}=postgresSQL(source)
 if(args.length!==n)throw new Error('Số tham số SQL không khớp.')
 const r=await client.query(sql,args.map(x=>x instanceof Uint8Array&&!Buffer.isBuffer(x)?Buffer.from(x):x))
 if(kind==='run')return {changes:r.rowCount,...(returning?{lastInsertRowid:r.rows[0]?.id}:{})}
 if(kind==='one')return applicationRow(r.rows[0])
 return r.rows.map(applicationRow)
}
export async function postgresStore(config){
 const pool=createPool(config.databaseUrl,config.dbPool)
 try{
  if(config.autoMigrate)await migratePostgres(pool)
  else await verify(pool,false)
 }catch(error){await pool.end();throw error}
 return {
  stats:()=>({connections:pool.totalCount,idle:pool.idleCount,queued:pool.waitingCount,compiled:compiled.size}),
  execute:(kind,sql,args)=>execute(pool,kind,sql,args),
  transaction:fn=>pgTransaction(pool,async client=>{
   await client.query('SELECT pg_advisory_xact_lock($1)',[writeLock])
   const bind=kind=>(sql,args)=>execute(client,kind,sql,args)
   return fn({one:bind('one'),all:bind('all'),run:bind('run')})
  }),
  close:()=>pool.end()
 }
}
