import { Interface } from '@ethersproject/abi'
import config from './network.json' with {type:'json'}
export const networks = {
  8453:{name:'Base',endpoint:'https://mainnet.base.org',explorer:'https://basescan.org/tx/'},
  84532:{name:'Base Sepolia',endpoint:'https://sepolia.base.org',explorer:'https://sepolia.basescan.org/tx/'}
}
const abi=new Interface(config.abi)
const known=['SubmitTask','ReportResult'].map(n=>abi.getEventTopic(n))
const hash=h=>typeof h==='string' && /^0x[a-f0-9]{64}$/i.test(h)
const quantity=hex=>{
  const n=Number(hex)
  if(!/^0x[0-9a-f]+$/i.test(hex)||!Number.isSafeInteger(n))throw Error('Unexpected block metadata.')
  return n
}
export async function rpc(chain,method,params) {
  const r=await fetch(networks[chain].endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',method,params,id:1}),signal:AbortSignal.timeout(16000),credentials:'omit',
    referrerPolicy:'no-referrer'})
  if(!r.ok)throw Error('RPC unavailable. Try again later.')
  const reply=await r.json()
  if(reply.error)throw Error('RPC declined this read. Historical state or the public rate limit may be unavailable.')
  return reply.result
}
export function events(chain,receipt) {
  if(!receipt) throw Error('No confirmed receipt on this network.')
  if(receipt.status!=='0x1')throw Error('The transaction did not succeed.')
  const address=config.addresses[chain]?.toLowerCase()
  const tasks=[]
  for(const log of receipt.logs){
    if(log.removed || log.address?.toLowerCase()!==address || !known.includes(log.topics?.[0]))continue
    const event=abi.parseLog(log)
    tasks.push({name:event.name,id:event.args.taskId})
  }
  if(!tasks.length)throw Error('No Primus submission or report in this receipt.')
  return tasks
}
export async function locate(chain,tx,request=rpc) {
  if(!Object.hasOwn(networks,chain) || !hash(tx))throw Error('Enter a full public transaction hash on Base or Base Sepolia.')
  const call=(method,params)=>request(chain,method,params)
  if(quantity(await call('eth_chainId',[]))!==Number(chain)) throw Error('Unexpected chain.')
  const r=await call('eth_getTransactionReceipt',[tx])
  const list=events(chain,r)
  if(r.transactionHash.toLowerCase()!==tx.toLowerCase())throw Error('Receipt hash mismatch.')
  return {tx,chain:Number(chain),eventBlock:quantity(r.blockNumber),blockHash:r.blockHash,list}
}
export const names=['Pending','Success','Partial','Partial settled','Failed']
// The contract allocates one empty result slot per attestor before any report arrives.
export function reports(task, id) {
  const assigned = new Set(task.attestors.map(a=>a.toLowerCase()))
  const seen = new Set()
  for (const r of task.taskResults) {
    const address = r.attestor.toLowerCase()
    if (r.taskId===id && assigned.has(address) && !/^0x0+$/.test(address)) seen.add(address)
  }
  return seen.size
}
export function state(status,received,assigned,submittedAt,timeout,block) {
  if(!names[status]||!submittedAt || !assigned || submittedAt>block.time)throw Error('No supported task state at this block.')
  const open=status===0||status===2
  const overdue=open && block.time>submittedAt+timeout
  return {...block,status,received,assigned,submittedAt,timeout,overdue}
}
export async function follow(location,index=0,request=rpc,observation='latest') {
  const {chain,tx,list,eventBlock,blockHash}=location
  const event=list[index]
  if(!event)throw Error('Choose an event from this transaction.')
  const call=(m,p)=>request(chain,m,p)
  async function snapshot(tag,expectedHash){
    const b=await call('eth_getBlockByNumber',[tag,false])
    if(!b || (tag!=='latest'&&quantity(b.number)!==quantity(tag)) || (expectedHash && b.hash!==expectedHash))
      throw Error('Block changed. Run the lookup again.')
    async function read(name,args) {
      const to=config.addresses[chain]
      const result=await call('eth_call',[{to,data:abi.encodeFunctionData(name,args)},b.number])
      if(!result||result==='0x')throw Error('Task state unavailable at this block.')
      return abi.decodeFunctionResult(name,result)[0]
    }
    const task=await read('queryTask',[event.id])
    const timeout=await read('taskTimeout',[])
    // Discard request, account, template, result content and sender as soon as the call is decoded.
    return state(task.taskStatus,reports(task,event.id),task.attestors.length,task.submittedAt.toNumber(),
      timeout.toNumber(),{block:quantity(b.number),time:quantity(b.timestamp)})
  }
  const then=await snapshot('0x'+eventBlock.toString(16),blockHash)
  const now=await snapshot(observation)
  if(now.block<then.block||now.submittedAt!==then.submittedAt)throw Error('Inconsistent block observations. Retry later.')
  return {chain,tx,event,then,now}
}
export function describe({now}) {
  if(now.status===1)return 'All assigned reports arrived. Use the result data to evaluate the actual application condition.'
  if(now.status===3)return 'Settled with partial coverage. Review how your app handles missing reports.'
  if(now.status===4)return 'The contract recorded a failed task. Check its timeline before creating another request.'
  if(now.overdue)return 'The reporting window has passed. The stored state is still open. Check for settlement later.'
  return 'The reporting window is open. Refresh later to check for additional reports.'
}
