import { locate, follow } from './trace.mjs'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const start=await locate(8453,'0xa122a3465f4fd22a1ad1c425269e5b7aab5c3c37bd73889d977429042aeeabc8')
const finish=await locate(8453,'0x0c499f1683a3863667050c7331905a123d39dcaab258776f2d185ba69aa8d87e')
const index=start.list.findIndex(x=>x.name==='SubmitTask'&&finish.list.some(y=>y.name==='ReportResult'&&y.id===x.id))
assert.ok(index>=0,'No shared task')
const sample=await follow(start,index,undefined,'0x'+finish.eventBlock.toString(16))
sample.reportTx=finish.tx
const content=JSON.stringify(sample,null,2)+'\n'
if(process.argv.includes('--check')) assert.equal(content,await readFile('sample.json','utf8'))
else await writeFile('sample.json',content)
console.log('Replayed submission and report',sample.then.status,sample.now.status,sample.now.time-sample.then.time,'seconds')
