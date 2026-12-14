import {config} from './config.mjs'
// Optional inventory probe. A listed model is not a generation adapter.
export async function probeLocal(group,model){
 const port=config.localCatalogPort
 if(!Number.isInteger(port)||port<1024||port>65535||!model)
  return {state:'MODEL_UNAVAILABLE',reason:'Chọn model và cấu hình dịch vụ danh mục Local AI trên máy chủ (KH_LOCAL_CATALOG_PORT).'}
 try{
  const response=await fetch('http://127.0.0.1:'+port+'/models',{redirect:'error',signal:AbortSignal.timeout(3000)})
  if(!response.ok)throw Error()
  const {models}=await response.json()
  if(!Array.isArray(models))throw Error()
  const entry=models.find(x=>x?.group===group&&x.id===model)
  if(!entry)return {state:'MODEL_UNAVAILABLE',reason:'Dịch vụ cục bộ không có model đã chọn cho nhóm này.'}
  return {state:'PROVIDER_NOT_IMPLEMENTED',reason:'Đã tìm thấy model cục bộ. Chưa hỗ trợ kết nối để tạo nội dung.'}
 }catch{return {state:'CONNECTION_ERROR',reason:'Không đọc được danh mục model. Kiểm tra dịch vụ Local AI và cổng trên máy này.'}}
}
