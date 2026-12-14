import {spawnSync} from 'node:child_process'
const cases=['phase01','phase02','phase03','phase031','phase04','phase04_1','phase05',
 'phase06','phase06-media','phase07','phase07-controls','phase071','phase08','phase08-resilience','phase09','phase09-mix']
const failures=[]
for(const name of cases){
 const result=spawnSync(process.execPath,['tests/'+name+'.mjs'],{stdio:'inherit',windowsHide:true,env:{...process.env,KH_TEXT_LIVE:'0'}})
 console.log(name+' result '+(result.status??result.signal??'startup-error'))
 if(result.status!==0)failures.push(name)
}
console.log('Regression '+(cases.length-failures.length)+'/'+cases.length)
if(failures.length){console.error('Failed: '+failures.join(', '));process.exitCode=1}
