import {parseArgs} from 'node:util'
import {createPool,migratePostgres} from '../backend/db/postgres.mjs'
import {createMigrationBackup,dryRunSqlite,transferSqlite} from '../backend/db/sqlite-transfer.mjs'

async function main(){
 const {values}=parseArgs({options:{
  source:{type:'string'},backup:{type:'string'},'dry-run':{type:'boolean'},apply:{type:'boolean'},'schema-only':{type:'boolean'}
 }})
 const modes=[values['dry-run'],values.apply,values['schema-only']].filter(Boolean).length
 if(modes!==1)throw new Error('Chọn đúng một chế độ --dry-run, --apply hoặc --schema-only.')
 if(values['dry-run']){
  if(!values.source)throw new Error('Cần --source là tệp SQLite schema 7.')
  return dryRunSqlite(values.source)
 }
 const dsn=process.env.MIGRATION_DATABASE_URL
 if(!dsn)throw new Error('Cần MIGRATION_DATABASE_URL riêng cho công cụ.')
 let target
 try{target=new URL(dsn)}catch{throw new Error('MIGRATION_DATABASE_URL không hợp lệ.')}
 if(!['postgres:','postgresql:'].includes(target.protocol)||!target.pathname.slice(1))throw new Error('MIGRATION_DATABASE_URL không hợp lệ.')
 if(!['127.0.0.1','localhost','[::1]'].includes(target.hostname)&&target.searchParams.get('sslmode')!=='verify-full'){
  throw new Error('Kết nối ngoài loopback cần sslmode=verify-full.')
 }
 const pool=createPool(dsn,1)
 try{
  if(values['schema-only']){await migratePostgres(pool);return {mode:'schema-only',ok:true}}
  if(!values.source||!values.backup)throw new Error('Cần --source và --backup là đường dẫn mới.')
  const before=await createMigrationBackup(values.source,values.backup)
  return await transferSqlite(values.backup,pool,before.digest)
 }finally{await pool.end()}
}
try{console.log(JSON.stringify(await main(),null,2))}
catch(error){
 console.error(error.code?'Thao tác thất bại ('+error.code+'). Không in chi tiết kết nối hoặc dữ liệu.':error.message)
 process.exitCode=1
}
