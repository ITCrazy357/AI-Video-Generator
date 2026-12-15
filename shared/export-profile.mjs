import {rateChoices,ratioOf} from './audio-model.mjs'

// Short edge in pixels. A square uses the same edge on both axes.
export const sizes=['720','1080','1440','2160']
export const aspects=['16:9','9:16','1:1']
export const cadences=rateChoices.map(pair=>pair.join('/'))
export const presets={
 youtube:{title:'YouTube',aspect:'16:9',mbps:10},
 tiktok:{title:'TikTok',aspect:'9:16',mbps:8},
 reels:{title:'Facebook Reels',aspect:'9:16',mbps:8},
 square:{title:'Bài đăng vuông',aspect:'1:1',mbps:6}
}
export function presetOutput(key){
 const {aspect,mbps}=presets[key]
 return {size:'1080',aspect,fit:'contain',fps:'30/1',codec:'h264',control:'bitrate',value:mbps,encoder:'cpu'}
}
const keys=Object.keys(presetOutput('youtube'))
export function normalizeOutput(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||
    !keys.every(k=>Object.hasOwn(x,k))||!sizes.includes(x.size)||!aspects.includes(x.aspect)||
    !['contain','crop'].includes(x.fit)||!(x.fps==='source'||cadences.includes(x.fps))||
    !['h264','hevc'].includes(x.codec)||!['cpu','auto'].includes(x.encoder)||!Number.isInteger(x.value)||
    !(x.control==='bitrate'&&x.value>=1&&x.value<=100||
      x.control==='crf'&&x.encoder==='cpu'&&x.value>=14&&x.value<=32))return null
 return Object.fromEntries(keys.map(k=>[k,x[k]]))
}
export function outputPlan(doc,frames,profile){
 const edge=Number(profile.size),long=edge*16/9
 const width=profile.aspect==='16:9'?long:edge,height=profile.aspect==='9:16'?long:edge
 const [n,d]=profile.fps==='source'?ratioOf(doc):profile.fps.split('/').map(Number)
 const [a,b]=ratioOf(doc)
 const count=Math.max(1,Math.floor((2*frames*b*n+a*d)/(2*a*d)))
 return {width,height,frames:count,fpsRatio:[n,d],fps:n/d,seconds:count*d/n}
}
