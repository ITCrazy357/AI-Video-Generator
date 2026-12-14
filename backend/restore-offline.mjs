import {offline} from './recovery.mjs'
const [project,snapshot,checksum]=process.argv.slice(2)
const result=await offline(project,snapshot,checksum)
console.log('Đã tạo dự án mới',result.id)
