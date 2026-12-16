import {config} from '../config.mjs'
import {PublicError,check} from '../errors.mjs'

export const session=req=>req.headers.cookie?.match(/(?:^|; *)kh31=([a-f0-9-]{36})(?:;|$)/)?.[1]
export function sendJSON(res,value,status=200){
 if(res.headersSent||res.destroyed)return
 const body=JSON.stringify(value)
 res.writeHead(status,{'Content-Type':'application/json;charset=utf-8','Content-Length':Buffer.byteLength(body)})
 res.end(body)
}
export async function readJSON(req){
 check(!req.headers['content-length']||Number(req.headers['content-length'])<=config.jsonLimit,'Dữ liệu quá dài.',413)
 const chunks=[]
 let bytes=0
 for await(const chunk of req){
  bytes+=chunk.length
  check(bytes<=config.jsonLimit,'Dữ liệu quá dài.',413)
  chunks.push(chunk)
 }
 return JSON.parse(Buffer.concat(chunks,bytes).toString('utf8'))
}
export function handleError(res,error){
 if(res.headersSent){res.destroy();return}
 if(error instanceof PublicError)return sendJSON(res,{error:error.message,access:error.access,code:error.code},error.status)
 if(error instanceof SyntaxError)return sendJSON(res,{error:'JSON không hợp lệ.'},400)
 return sendJSON(res,{error:'Không thể xử lý. Kiểm tra dữ liệu, tệp và quyền ghi.'},500)
}
