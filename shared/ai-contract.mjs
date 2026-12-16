export const tokenNotice='Đã hết Token API, vui lòng nạp thêm hoặc đổi API khác để tiếp tục sử dụng'
export const apiKeyRequired='Cần cung cấp API key để sử dụng chức năng AI này.'
export const groups={
 text:['TEXT_AI','AI văn bản',['ideas','direction','outline','screenplay','dialogue','continuity','review','revision','director','enhance','characters','environments','shots','chapter','visualText','motionText']],
 image:['IMAGE_AI','AI hình ảnh',['textToImage','imageToImage']],
 video:['VIDEO_AI','AI video',['generate','poll']],
 audio:['AUDIO_AI','AI giọng nói',['speech','transcribe']],
 music:['MUSIC_AI','AI âm nhạc',['music']],
 'lip-sync':['LIP_SYNC_AI','AI đồng bộ khẩu hình',['sync']],
 vision:['VISION_AI','AI phân tích hình ảnh',['inspect']]
}
export const providers={openrouter:'OpenRouter',openai:'OpenAI',local:'Local AI',mock:'Mock'}
export const reasons={
 NOT_CONFIGURED:'Chưa cấu hình nhà cung cấp cho nhóm này.',
 MISSING_API_KEY:'Chưa cấp khóa cho nhóm hoặc phiên đã kết thúc.',
 INVALID_API_KEY:'Khóa API không hợp lệ. Hãy kiểm tra hoặc thay khóa.',
 INSUFFICIENT_CREDITS:'Tài khoản không còn đủ số dư.',
 QUOTA_EXCEEDED:'Đã hết hạn mức sử dụng của khóa.',
 RATE_LIMITED:'Tạm vượt tần suất yêu cầu. Hãy chờ rồi thử lại.',
 CONNECTION_ERROR:'Không thể kết nối. Kiểm tra mạng hoặc thời gian chờ.',
 MODEL_UNAVAILABLE:'Model không khả dụng hoặc chưa được cấp quyền.',
 PROVIDER_NOT_IMPLEMENTED:'Chưa hỗ trợ kết nối',
 READY:'Đã kiểm tra kết nối',LOCAL_READY:'Model cục bộ sẵn sàng',MOCK:'MOCK • Dữ liệu thử nghiệm'
}
export function decision(group,mode,provider,model,state,detail){
 const reason=detail||reasons[state]
 const exhausted=mode==='cloud'&&['NOT_CONFIGURED','MISSING_API_KEY','INSUFFICIENT_CREDITS','QUOTA_EXCEEDED'].includes(state)
 return {group,mode,provider,model,state,reason,message:state==='MISSING_API_KEY'&&detail?detail:exhausted?tokenNotice:reason,allowed:['READY','LOCAL_READY','MOCK'].includes(state)}
}
export function classify(status,code){
 if(['insufficient_quota','quota_exceeded','billing_hard_limit_reached'].includes(code))return 'QUOTA_EXCEEDED'
 if(code==='insufficient_credits'||status===402)return 'INSUFFICIENT_CREDITS'
 if(status===401)return 'INVALID_API_KEY'
 if(status===429)return 'RATE_LIMITED'
 if(status===403||status===404)return 'MODEL_UNAVAILABLE'
 return 'CONNECTION_ERROR'
}
