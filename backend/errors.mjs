export class PublicError extends Error {
 constructor(message,status=400){super(message);this.status=status}
}
export function check(ok,msg='Dữ liệu không hợp lệ.',status){if(!ok)throw new PublicError(msg,status)}
export const conflict='Dữ liệu đã thay đổi ở tab khác. Giữ bản nháp thành bản sao hoặc tải lại.'
