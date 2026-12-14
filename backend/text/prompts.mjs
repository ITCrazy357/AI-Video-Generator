import fs from 'node:fs'
import {schemas} from './schema.mjs'
import {check} from '../errors.mjs'
export const steps=['ideas','direction','outline','screenplay','dialogue','continuity','review','revision']
export function prompt(step,ctx){
 check(steps.includes(step))
 const t=JSON.parse(fs.readFileSync(new URL('../../prompts/'+step+'/v1.1.json',import.meta.url)))
 const input=Object.fromEntries(t.inputVariables.map(k=>[k,ctx[t.mapping[k]]]))
 return {name:t.name,version:t.version,output:t.outputSchema,schema:schemas[t.outputSchema],
  messages:[{role:'system',content:t.system},{role:'user',content:JSON.stringify(input)}]}
}

