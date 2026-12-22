import assert from 'node:assert/strict'
import {parseReferee,reviewRound,pendingRound,panelMarkdown} from '../panel.js'
const issue={section:'2',quote:'excerpt missing',severity:'minor',problem:'check the cap',fix:'explain its units'}
const msg=(issues=[])=>JSON.stringify({decision:issues.length?'minor':'ready',summary:'session-only remark',issues})
const paper='Some manuscript. A concrete quotation.'
assert.throws(()=>parseReferee('bad JSON',paper,'IME'))
assert.throws(()=>parseReferee('{"decision":"ready","summary":"x","issues":[{}]}',paper,'IME'))
assert.equal(parseReferee(msg([issue]),paper,'SAJ').issues[0].verified,false)
const match={...issue,quote:'concrete quotation'}
assert.ok(parseReferee(msg([match]),paper,'SAJ').issues[0].verified)
const r={version:0,reviews:[]}
const d={title:'Local',body:paper,versions:[{body:paper}],panel:[r]}
let saved=0
const review=ask=>reviewRound(d,r,[],ask,()=>saved++,()=>{})
await assert.rejects(review(async prompt=>{
  if(saved===2)throw new Error('stopped')
  assert.ok(prompt.includes(paper))
  assert.ok(!prompt.includes('session-only remark'))
  return msg([match])
}))
assert.equal(saved,2)
assert.equal(pendingRound(d),r)
d.body='edited'
assert.equal(pendingRound(d),null)
await assert.rejects(review(async()=>msg()))
d.body=paper
await review(async prompt=>{
  assert.ok(!prompt.includes('session-only remark'))
  return msg()
})
assert.equal(saved,4)
assert.deepEqual(r.reviews.map(s=>s.journal),['ASTIN','IME','SAJ','NAAJ'])
assert.equal(pendingRound(d),null)
assert.ok(panelMarkdown(d).includes('concrete quotation'))
console.log('Independent prompts, verified anchors, stale drafts, interrupted rounds and export passed.')
