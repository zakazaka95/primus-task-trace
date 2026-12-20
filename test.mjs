import test from 'node:test'
import assert from 'node:assert/strict'
import { Interface } from '@ethersproject/abi'
import config from './network.json' with {type:'json'}
import sample from './sample.json' with {type:'json'}
import { events, locate, follow, state, reports, describe } from './trace.mjs'
const abi=new Interface(config.abi)
const member='0x'+'1'.repeat(40), other='0x'+'2'.repeat(40), zero='0x'+'0'.repeat(40)
const id=sample.event.id
const address=config.addresses[8453]
const log={address,...abi.encodeEventLog('SubmitTask',[member,id,'test',[member],10])}
const report={address,...abi.encodeEventLog('ReportResult',[member,id,other,1,2,3])}
const receipt={status:'0x1',logs:[log,report],transactionHash:sample.tx,blockNumber:'0xb',blockHash:sample.tx}
test('recognize both ABI events in receipt order',()=>{
  assert.deepEqual(events(8453,receipt),[{name:'SubmitTask',id},{name:'ReportResult',id}])
})
test('only selected contract and active logs',()=>{
  assert.throws(()=>events(84532,receipt))
  assert.throws(()=>events(8453,{...receipt,logs:[{...log,removed:true}]}))
  assert.deepEqual(events(8453,{...receipt,logs:[{...log,address:other},report]}),[{name:'ReportResult',id}])
})
test('distinguish failed and unconfirmed transactions',()=>{
  assert.throws(()=>events(8453,null),/confirmed/)
  assert.throws(()=>events(8453,{...receipt,status:'0x0'}),/succeed/)
})
test('invalid input makes zero RPC calls',async()=>{
  let called=false
  await assert.rejects(locate(8453,'wrong',()=>{called=true}))
  assert.equal(called,false)
})
test('mismatched chain fails before lookup',async()=>{
  await assert.rejects(locate(8453,sample.tx,async()=> '0x1'),/chain/)
})
test('preallocated slots are not reports',()=>{
  assert.equal(reports({attestors:[member],taskResults:[{attestor:zero,taskId:'0x'+'0'.repeat(64)}]},id),0)
})
test('deduplicate reporters and require the correct task and assignment',()=>{
  const r={attestor:member,taskId:id}
  assert.equal(reports({attestors:[member],taskResults:[r,r,{...r,attestor:other},{...r,taskId:sample.tx}]},id),1)
})
for(const [status,overdue] of [[0,true],[1,false],[2,true],[3,false],[4,false]])test('timeout after deadline, state '+status,()=>{
  assert.equal(state(status,1,2,10,900,{time:910}).overdue,false)
  assert.equal(state(status,1,2,10,900,{time:911}).overdue,overdue)
})
test('historical replay is 0 to 1 with one report in 12s',()=>{
  assert.deepEqual([sample.then.received,sample.now.received,sample.now.time-sample.then.time],[0,1,12])
  assert.equal(sample.now.status,1)
  assert.match(describe(sample),/arrived/)
})
test('RPC reads are pinned to their observed blocks',async()=>{
  const reads=[]
  const mock=async(chain,method,params)=>{
    if(method==='eth_chainId')return '0x2105'
    if(method==='eth_getTransactionReceipt')return receipt
    if(method==='eth_getBlockByNumber')return {number:params[0]==='latest'?'0xd':'0xb',timestamp:'0x15',hash:sample.tx}
    assert.equal(method,'eth_call')
    assert.equal(params[0].to,address)
    reads.push(params[1])
    const fn=abi.parseTransaction({data:params[0].data}).name
    return abi.encodeFunctionResult(fn,fn==='taskTimeout'?[900]:[['sample',other,[member],[],10,0,zero,0]])
  }
  const loc=await locate(8453,sample.tx,mock)
  const result=await follow(loc,0,mock)
  assert.deepEqual(reads,['0xb','0xb','0xd','0xd'])
  assert.ok(!JSON.stringify(result).includes(other))
  assert.equal(result.now.block,13)
})
