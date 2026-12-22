import assert from 'node:assert/strict'
import {roundAudit,roundDisplay} from '../rounds.js'
import {responseChecklist,reviewRound} from '../panel.js'
const old='Case A is feasible.\n\n## References\nhttps://doi.org/10.9999/first'
const current='Case A is feasible in the interior.\n\n## References\nhttps://doi.org/10.9999/second'
const report=(journal,status)=>({journal,decision:status,issues:[
  {quote:'Case A is feasible',severity:status,section:'2',problem:'Which scope?',fix:'Check boundary',response:'Revised '+status}],
  checks:[{id:'model',status,note:'<tag>'+status+'</tag>'}]})
const r={version:1,rubricVersion:1,reviews:[report('IME','minor')],attempts:[
 {journal:'IME',status:'failed',elapsedMs:2000},{journal:'IME',status:'done',elapsedMs:1000,input:100,output:25}]}
const doc={body:current,title:'T',versions:[{body:old},{body:current}],panel:[
 {version:0,rubricVersion:1,reviews:[report('IME','major')]},r]}
const out=roundAudit(doc,1),html=roundDisplay(doc,1)
assert.ok(out.same&&!out.repeated)
assert.equal(out.seats[1].changes.length,1)
assert.equal(out.seats[1].tokens,'125*')
assert.equal(out.seats[0].changes.length,0)
assert.deepEqual(out.removed,['10.9999/first'])
assert.deepEqual(out.added,['10.9999/second'])
assert.match(html,/需大修 → 需小修/)
assert.match(html,/&lt;tag&gt;/)
assert.doesNotMatch(html,/<tag>/)
assert.match(responseChecklist(doc,1),/Revised minor/)
assert.match(responseChecklist(doc,1),/\[x\] 已准备回复/)
assert.doesNotMatch(responseChecklist(doc,1),/Revised major/)
assert.match(responseChecklist(doc),/Revised major/)
const ready=structuredClone(doc)
Object.assign(ready.panel[1].reviews[0],{decision:'ready',issues:[],suggestions:['Add table <tag>'],suggestionReply:'Table 1'})
assert.match(responseChecklist(ready,1),/Add table &lt;tag&gt;/)
assert.match(responseChecklist(ready,1),/Table 1/)
assert.doesNotMatch(responseChecklist(ready,0),/Table 1/)
assert.equal(roundDisplay(doc,2),'')
const before=structuredClone(doc)
doc.body='modified after submission'
assert.match(roundDisplay(doc,1),/只适用于送审/)
doc.panel[1].version=0
assert.match(roundDisplay(doc,1),/两轮原文相同/)
delete doc.panel[0].rubricVersion
assert.deepEqual(roundAudit(doc,1).seats[1].changes,[])
const newRound={version:1,reviews:[],rubricVersion:1}
let calls=0,saves=0
await assert.rejects(reviewRound(before,newRound,[],async()=>{calls++;return 'no JSON'},()=>{saves++},()=>{},
  {recordAttempts:true,usage:()=>({input_tokens:14,output_tokens:7})}),/不完整/)
assert.equal(calls,1)
assert.equal(saves,1)
assert.equal(newRound.reviews.length,0)
assert.equal(newRound.attempts[0].status,'invalid')
assert.equal(newRound.attempts[0].input,14)
console.log('Review history, changes in sources, author replies and failed call accounting passed.')
