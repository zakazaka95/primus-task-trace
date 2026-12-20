import { $, make, put, save } from './ui.mjs'
import { networks, locate, follow, names, describe } from './trace.mjs'
import sample from './sample.json'
const utc=seconds=>new Date(1000*seconds).toISOString().replace('T',' ').slice(0,19)+' UTC'
const digits=n=>n.toLocaleString('en-US')
let active,location
function row(label, timestamp, caption, href) {
  const panel=make('div',null,'event')
  const line=make('div',null,'line')
  line.append(make('h3',label),make('time',utc(timestamp)))
  panel.append(line,make('p',caption))
  if(href) {
    const link=make('a','View result transaction ↗','small')
    link.href=href
    panel.append(link)
  }
  return panel
}
function present(r) {
  active=r
  const {then,now,event,tx,reportTx}=r, net=networks[r.chain]
  const detail=s=>'Block '+digits(s.block)+' · '+names[s.status]+' · '+s.received+'/'+s.assigned+' received'
  put('#mode',net.name+(reportTx?' · recorded replay':' · live read'))
  put('#label','Reports received')
  put('#ratio',now.received+' / '+now.assigned)
  $('.gauge').style.setProperty('--coverage',100*Math.min(now.received/now.assigned,1)+'%')
  put('#headline',names[now.status]+(now.overdue?' · overdue':''))
  put('#detail',describe(r))
  put('#timeout',now.timeout+' s')
  put('#ident',event.id)
  put('#interval',digits(now.time-now.submittedAt)+' s observed')
  $('#explorer').href=net.explorer+tx
  $('#flow').replaceChildren(
    row('Submitted',then.submittedAt,'Task creation time recorded by the contract.'),
    row(event.name+' block',then.time,detail(then)),
    row(reportTx?'ReportResult block':'Latest observation',now.time,detail(now),reportTx?net.explorer+reportTx:null))
  put('#scope',reportTx?'Two confirmed Base events share one task ID. Times are block timestamps. Replay the sample offline or trace the submission live to see its latest state.':
    'States are read at the end of each block. The observed interval includes time after completion and does not measure processing latency.')
  $('#result').hidden=false
}
function invalidate() {
  location=active=undefined
  $('#chooser').hidden=$('#result').hidden=true
  put('#error','')
}
function reset() {
  invalidate()
  $('#network').value=String(sample.chain)
  $('#tx').value=sample.tx
  present(sample)
}
async function query(reuse=false) {
  if(!reuse)invalidate()
  $('#result').hidden=true
  put('#error','')
  put('#busy','Reading the event and two contract snapshots…')
  $('#busy').hidden=false
  const controls=[$('#network'),$('#tx'),$('#reset'),$('#go'),$('#which')]
  controls.forEach(c=>c.disabled=true)
  try {
    if(!reuse){
      location=await locate(Number($('#network').value),$('#tx').value.trim())
      $('#which').replaceChildren(...location.list.map((e,i)=>new Option((i+1)+' · '+e.name+' · '+e.id.slice(0,12)+'…',i)))
      $('#chooser').hidden=location.list.length<2
    }
    present(await follow(location,Number($('#which').value)))
  } catch(e) {
    put('#error',e instanceof TypeError||e instanceof DOMException?'Could not reach the public RPC. Try again later or replay the stored sample.':
      e.message.length<125?e.message:'Unable to decode the public result. Try another confirmed transaction.')
  } finally {
    $('#busy').hidden=true
    controls.forEach(c=>c.disabled=false)
  }
}
$('#tx').oninput=invalidate
$('#network').onchange=invalidate
$('#tx').onkeydown=e=>{if(e.key==='Enter')query()}
$('#go').onclick=()=>query()
$('#which').onchange=()=>query(true)
$('#reset').onclick=reset
$('#export').onclick=()=>save('primus-task.json',active)
reset()
