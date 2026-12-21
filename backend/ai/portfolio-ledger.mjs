import {createHash} from 'node:crypto'
import pg from 'pg'
import {allowance,sessionLimit,trialLimit} from './portfolio-credit.mjs'

// Dedicated database, independent from project migrations and ephemeral guest SQLite files.
const migration=`CREATE TABLE kh_trial_reservations (
 token uuid PRIMARY KEY, visitor uuid NOT NULL,
 amount integer NOT NULL CHECK (amount BETWEEN 1 AND 500000000),
 created timestamptz NOT NULL DEFAULT now()
)`
const checksum=createHash('sha256').update(migration).digest('hex')
async function migrate(c){
 await c.query('CREATE TABLE IF NOT EXISTS kh_trial_schema (version integer PRIMARY KEY, checksum text NOT NULL)')
 const {rows}=await c.query('SELECT version,checksum FROM kh_trial_schema')
 if(!rows.length){
  await c.query(migration)
  await c.query('INSERT INTO kh_trial_schema VALUES (1,$1)',[checksum])
 }else if(rows.length!==1||rows[0].version!==1||rows[0].checksum!==checksum)throw Error('Trial schema mismatch')
}

// Render may paste a quoted value or a trailing newline. Never log the original input.
function cleanSetting(raw){
 const value=typeof raw==='string'?raw.trim():''
 return /^(['"])(.*)\1$/.exec(value)?.[2].trim()??value
}
function configurationStatus(db,key){
 if(!key&&!db)return 'NOT_CONFIGURED'
 if(!key)return 'KEY_MISSING'
 if(!/^sk-(?!or-)[a-zA-Z0-9_-]{16,500}$/.test(key))return 'KEY_FORMAT'
 if(!db)return 'LEDGER_MISSING'
 try{
  const url=new URL(db)
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname)return 'LEDGER_FORMAT'
 }catch{return 'LEDGER_FORMAT'}
 return 'CONFIGURED'
}
export function trialLedger(dbValue,keyValue){
 const connectionString=cleanSetting(dbValue),key=cleanSetting(keyValue)
 const status=configurationStatus(connectionString,key),enabled=status==='CONFIGURED'
 let pool,ready=false
 async function request(visitor,claim={}){
  if(!enabled)return {ok:false}
  let c
  try{
   if(!pool){
    pool=new pg.Pool({connectionString,max:3,connectionTimeoutMillis:4000,statement_timeout:5000,query_timeout:6000})
    pool.on('error',()=>{})
   }
   const charge=claim.token!==undefined
   const amount=charge?allowance(claim.group,claim.refs):0
   if(charge&&amount!==claim.amount)return {ok:false}
   c=await pool.connect()
   await c.query('BEGIN ISOLATION LEVEL READ COMMITTED')
   // Serialize all visitors and overlapping deploys. Read totals AFTER acquiring the lock.
   await c.query('SELECT pg_advisory_xact_lock(13440001)')
   if(!ready)await migrate(c)
   const {rows:[row]}=await c.query(`SELECT COALESCE(sum(amount),0) AS total,
    COALESCE(sum(amount) FILTER (WHERE visitor=$1),0) AS used FROM kh_trial_reservations`,[visitor])
   const session=sessionLimit-Number(row.used),trial=trialLimit-Number(row.total)
   if(!Number.isSafeInteger(session)||!Number.isSafeInteger(trial))throw Error('Invalid totals')
   const denied=charge&&amount>Math.min(session,trial)
   if(charge&&!denied)await c.query('INSERT INTO kh_trial_reservations(token,visitor,amount) VALUES ($1,$2,$3)',[claim.token,visitor,amount])
   await c.query('COMMIT')
   ready=true
   // No retries or automatic credits, even if the child dies before it receives this response.
   if(denied)return {ok:false,denied:true}
   return charge?{ok:true,key}:{ok:true,session,trial}
  }catch{
   if(c){c.release(true);c=null}
   return {ok:false}
  }finally{c?.release()}
 }
 return {enabled,status,request,close:()=>pool?.end()}
}
