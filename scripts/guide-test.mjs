import assert from 'node:assert/strict'
import {criteria} from '../criteria.js'
import {rubricList,scanManuscript,selfCheck,checklistText,matrix,revisionIssues,revisionSource,writingPlan} from '../guide.js'
import {panelSummary} from '../panel.js'

const ids=['contribution','model','proof','evidence','writing','challenge']
assert.deepEqual(criteria.map(c=>c.id),ids)
assert.ok(criteria.every(c=>c.items.length===3))
assert.equal((rubricList(true).match(/data-referee="addFocus:/g)||[]).length,18)
assert.doesNotMatch(rubricList(),/data-referee/)
assert.equal((writingPlan().match(/<details>/g)||[]).length,8)
const body='Abstract\r\nThe premium <img src=x> is observed.\r\nProof of the result.\r\nThe estimate fails.'
for(const heading of ['## 9. References','References','参考文献','Bibliography','\\section*{References}','\\begin{thebibliography}{99}']){
  const text=body+'\n'+heading+'\nCounterexample. Bootstrap. doi:10.1000/xyz.\nhttps://doi.org/10.1000/XYZ'
  const groups=scanManuscript(text)
  assert.equal(groups[0].items[0].line,2)
  assert.equal(groups[2].items[0].line,3)
  assert.equal(groups[5].items[2].line,4)
  assert.equal(groups[5].items[0].line,0)
  assert.equal(groups[3].items[1].line,0)
  assert.equal(groups[4].items[2].line,0)
  const result=selfCheck(text)
  assert.match(result,/书目识别到 1 个 DOI/)
  assert.match(result,/&lt;img src=x&gt;/)
  assert.doesNotMatch(result,/<img|Counterexample|录用率/)
  assert.equal((checklistText(text).match(/^- \[ \]/gm)||[]).length,18)
}
assert.equal(matrix([]),'')
const issue=(quote,severity='minor')=>{
  const start=body.indexOf(quote)
  return {severity,section:'2.1',problem:'Check',fix:'Recalculate',quote,verified:true,start,end:start+quote.length}
}
const round={journals:['IME','SAJ'],rubricVersion:1,version:0,reviews:[
  {journal:'IME',decision:'major',issues:[issue('The premium'),issue('The estimate fails.','major'),
    {...issue('Proof of the result.'),verified:false},{...issue('The premium'),start:0}],
    checks:ids.map(id=>({id,status:'major',note:'<script>bad</script>'}))}]}
const report={docId:'a',panel:[round],versions:[{body}]}
const display=matrix(panelSummary(round,body).dimensions)
assert.equal((display.match(/需大修/g)||[]).length,6)
assert.equal((display.match(/未完成/g)||[]).length,6)
assert.match(display,/&lt;script&gt;bad/)
assert.doesNotMatch(display,/<script>/)
assert.deepEqual(revisionIssues(report).map(x=>x.quote),['The estimate fails.','The premium'])
const doc={id:'a',body,refs:['d'],deep:true,study:{read:[1]},edition:'old',panel:[round],versions:report.versions}
const copy=revisionSource(report,[doc])
assert.deepEqual(copy,{refs:['d'],deep:true,study:{read:[1]}})
copy.study.read.push(2)
assert.deepEqual(doc.study.read,[1])
assert.deepEqual(revisionSource(report,[{...doc,body:body+' new'}]),{})
assert.deepEqual(revisionSource(report,[{...doc,id:'b'}]),{})
assert.deepEqual(revisionSource({...report,docId:null},[doc]),{})
console.log('Shared criteria, self-check, comparison and revision sources passed')
