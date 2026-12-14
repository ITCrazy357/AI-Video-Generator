import {check} from '../errors.mjs'
export const models={mock:'fixture-v1',openai:'gpt-4.1-mini',openrouter:'openai/gpt-4.1-mini'}
export const defaults={provider:'mock',model:models.mock,temperature:0.7,maxTokens:12000,timeout:60,retries:0,requests:8,revisions:5,budget:0.50,threshold:80,reserve:0.1}
export function config(x){
 check(x&&Object.keys(x).length===Object.keys(defaults).length&&Object.hasOwn(models,x.provider)&&typeof x.model==='string'&&/^[a-zA-Z0-9_./:-]{1,100}$/.test(x.model)&&!x.model.toLowerCase().includes('sk-'),'Cấu hình model không hợp lệ.')
 for(const [k,min,max] of [['temperature',-1,2],['maxTokens',64,100000],['timeout',1,300],['retries',0,2],['requests',1,20],['revisions',0,100],['budget',0,10000],['threshold',1,100],['reserve',0.000001,10000]]){
  check(Number.isFinite(x[k])&&x[k]>=min&&x[k]<=max&&(['temperature','budget','reserve'].includes(k)||Number.isInteger(x[k])),'Sai cấu hình '+k)
 }
 return x
}

