import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {config} from '../config.mjs'
import {check,PublicError} from '../errors.mjs'

// Separate the vault from project data, exported backups and other Local installations.
const partition=createHash('sha256').update(config.home.toLowerCase()).digest('hex')
const base=config.mode==='test'?process.env.TEMP:process.env.LOCALAPPDATA
const directory=base&&path.join(base,'KhungHinh','Accounts',partition)
const powershell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
const supported=process.platform==='win32'&&!!directory&&path.isAbsolute(directory)&&config.localControl
const providers=['openai','openrouter']
const filename=provider=>path.join(directory,provider+'.dpapi')
const pending=new Set()
export async function vaultStatus(){
 const saved=[]
 if(supported)for(const id of providers){
  try{if((await fs.lstat(filename(id))).isFile())saved.push(id)}catch{}
 }
 return {supported,saved}
}

// Only binary data passes through the anonymous pipes. No user input is executable.
function transform(provider,bytes,opening){
 const script=`$ErrorActionPreference='Stop'
 try {
  Add-Type -AssemblyName System.Security
  $buffer=New-Object System.IO.MemoryStream
  [Console]::OpenStandardInput().CopyTo($buffer)
  $entropy=[Text.Encoding]::UTF8.GetBytes('KhungHinh/v1/${partition}/${provider}')
  $out=[Security.Cryptography.ProtectedData]::${opening?'Unprotect':'Protect'}($buffer.ToArray(),$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser)
  [Console]::OpenStandardOutput().Write($out,0,$out.Length)
  [Array]::Clear($out,0,$out.Length)
 }catch{exit 1}`
 return new Promise((resolve,reject)=>{
  const child=execFile(powershell,['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],
   {encoding:'buffer',windowsHide:true,timeout:8000,maxBuffer:16384},(error,out)=>{
    if(error||!out.length)return reject(Error('DPAPI'))
    resolve(out)
   })
  child.stdin.on('error',()=>reject(Error('DPAPI')))
  child.stdin.end(bytes)
 })
}

export async function vaultAction(provider,op,value){
 check(supported&&providers.includes(provider),'Máy này chưa hỗ trợ lưu khóa bằng Windows.',409)
 check(!pending.has(provider),'Đang cập nhật khóa. Vui lòng kiểm tra lại.',409)
 pending.add(provider)
 const file=filename(provider)
 let plain,temp
 try{
  if(op==='remove'){await fs.rm(file,{force:true});return}
  if(op==='open'){
   const info=await fs.lstat(file)
   if(!info.isFile()||info.size>16384)throw Error()
   plain=await transform(provider,await fs.readFile(file),true)
   const key=plain.toString('utf8')
   if(!/^[!-~]{1,512}$/.test(key))throw Error()
   return key
  }
  if(op!=='save'||!value)throw Error()
  plain=Buffer.from(value)
  const encrypted=await transform(provider,plain,false)
  await fs.mkdir(directory,{recursive:true})
  temp=file+'.'+randomUUID()
  await fs.writeFile(temp,encrypted,{flag:'wx',mode:0o600})
  await fs.rename(temp,file)
  temp=null
 }catch{
  throw new PublicError('Windows không thể cập nhật hoặc mở khóa đã ghi nhớ. Kiểm tra tài khoản Windows.',409)
 }finally{
  plain?.fill(0)
  if(temp)await fs.rm(temp,{force:true}).catch(()=>{})
  pending.delete(provider)
 }
}
