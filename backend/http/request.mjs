import {PublicError,check} from '../errors.mjs'

export const session=req=>req.headers.cookie?.match(/(?:^|; *)kh31=([a-f0-9-]{36})(?:;|$)/)?.[1]
export function sendJSON(res,value,status=200){
 if(res.headersSent||res.destroyed)return
 const body=JSON.stringify(value)
 res.writeHead(status,{'Content-Type':'application/json;charset=utf-8','Content-Length':Buffer.byteLength(body)})
 res.end(body)
}
export async function readJSON(req){
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){
  body+=chunk
  check(body.length<16000000,'Dữ liệu quá dài.')
 }
 return JSON.parse(body)
}
export function handleError(res,error){
 if(res.headersSent){res.destroy();return}
 if(error instanceof PublicError)return sendJSON(res,{error:error.message,access:error.access},error.status)
 if(error instanceof SyntaxError)return sendJSON(res,{error:'JSON không hợp lệ.'},400)
 return sendJSON(res,{error:'Không thể xử lý. Kiểm tra dữ liệu, tệp và quyền ghi.'},500)
}
