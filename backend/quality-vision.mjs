import {guard,inspect} from './access.mjs'
import {check} from './errors.mjs'
import {config} from './config.mjs'

export class MockVisionProvider{
 getCapabilities(){return {mode:'mock',implemented:true,image:true,comparison:true,frames:true,video:false,review:true,continuity:true}}
 validateConfiguration(scenario){check(['neutral','style','continuity'].includes(scenario),'Kịch bản Mock không hợp lệ.')}
 estimateCost(){return 0}
 normalizeResponse(scenario,op){
  return {source:'MOCK',scenario,op,score:null,simulated:true,cost:0,findings:[
   scenario==='style'?'MOCK • Ví dụ nhắc người duyệt so sánh phong cách.':
   scenario==='continuity'?'MOCK • Ví dụ nhắc người duyệt đối chiếu trang phục.':'MOCK • Phản hồi kiểm thử định trước.'
  ]}
 }
 analyzeImage(s){return this.normalizeResponse(s,'image')}
 compareImages(s){return this.normalizeResponse(s,'compare')}
 analyzeFrames(s){return this.normalizeResponse(s,'frames')}
 analyzeVideo(){check(false,'Mock Vision chưa nhận luồng video.')}
 reviewShot(s){return this.normalizeResponse(s,'shot')}
 reviewContinuity(s){return this.normalizeResponse(s,'continuity')}
}
export function vision(client,mode,scenario='neutral'){
 if(mode==='mock'){
  if(config.features.portfolioMode==='official')guard(client,'vision','inspect')
  const mock=new MockVisionProvider()
  mock.validateConfiguration(scenario);return mock.reviewShot(scenario)
 }
 check(mode==='cloud'||mode==='local')
 if(mode==='cloud'&&inspect(client,'vision','inspect').mode==='mock')check(false,'Chọn Cloud trong Quản lý API hoặc chọn Mock riêng.',403)
 guard(client,'vision','inspect')
 check(false,'Vision AI thật chưa được triển khai.',403)
}
