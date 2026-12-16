import fs from 'node:fs'
import {schemas} from './schema.mjs'
import {check} from '../errors.mjs'
export const steps=['ideas','direction','outline','screenplay','dialogue','continuity','review','revision']
function template(step){
 check(steps.includes(step))
 return JSON.parse(fs.readFileSync(new URL('../../prompts/'+step+'/v1.1.json',import.meta.url)))
}
export const promptVersion=step=>template(step).version
export function prompt(step,ctx){
 const t=template(step)
 const input=Object.fromEntries(t.inputVariables.map(k=>[k,ctx[t.mapping[k]]]))
 return {name:t.name,version:t.version,output:t.outputSchema,schema:schemas[t.outputSchema],
  messages:[{role:'system',content:t.system},{role:'user',content:JSON.stringify(input)}]}
}

