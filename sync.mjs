import { createRequire } from 'node:module'
import { readFile,writeFile } from 'node:fs/promises'
const sdk=createRequire(createRequire(import.meta.url).resolve('@primuslabs/network-js-sdk'))
const chains=sdk('./config/constants.js').SUPPORTEDCHAINIDSMAP
const abi=sdk('./config/taskAbi.json').filter(x=>
  x.type==='function' && ['taskTimeout','queryTask'].includes(x.name) ||
  x.type==='event' && ['ReportResult','SubmitTask'].includes(x.name))
if(abi.length!==4)throw Error('Missing task ABI entries')
const addresses=Object.fromEntries([8453,84532].map(id=>[id,chains[id].taskContractAddress]))
const data=JSON.stringify({addresses,abi},null,2)+'\n'
if(process.argv.includes('--check')){
  if(data!==await readFile('network.json','utf8')) throw Error('SDK contract definitions differ')
}else await writeFile('network.json',data)
