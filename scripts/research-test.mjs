import assert from 'node:assert/strict'
import {readPaper, propose, writePaper} from '../research.js'

// Every response is synthetic. No model, network, filesystem or user data.
const paper = {title:'Synthetic contract', doi:'10.1234/mock', authors:['A. Example'], date:'2020', journal:'IME'}
const input = prompt => {
  assert.ok(prompt.length <= 35000)
  return JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
}
const answer = data => 'Result\n```json\n' + JSON.stringify(data) + '\n```'
const witness = p => ({
  page:p.page, quote:p.text.slice(0,64).trim(), note:'仅用于测试。', kind:'假设'
})
const pages = [
  'A title\n\nA second paragraph has an assumption.',
  'Escaped symbols "x" and \\n. 赔款✒️.\n'.repeat(2600),
  'Appendix. Limits are contractual.',
  ...Array.from({length:13}, (_,i) => 'record ' + i)
]
const progress = [], received = pages.map(() => '')
const reading = await readPaper(paper,pages,async prompt => {
  const obj = input(prompt)
  const evidence = obj.pages.map(piece => {
    const i = piece.page - 1
    assert.equal(piece.start,received[i].length)
    received[i] += piece.text
    return i === 0 ? {...witness(piece),quote:'A second paragraph'} : witness(piece)
  })
  return answer({summary:'测试摘要',evidence})
},(done,total) => progress.push({done,total}))
assert.deepEqual(received,pages)
assert.equal(reading.pageCount,pages.length)
assert.ok(reading.segmentCount > 1)
assert.equal(reading.evidence[0].paragraph,2)
assert.equal(progress.length,reading.segmentCount + 1)
progress.forEach(({done,total},i) => { assert.equal(done,i); assert.equal(total,reading.segmentCount) })
for (const e of reading.evidence) assert.equal(pages[e.page-1].slice(e.start,e.end),e.quote)
const badRead = list => readPaper(paper,['first fragment','second fragment'], async () =>
  answer({summary:'测试', evidence:list}))
const example = {page:1, quote:'first fragment', note:'测试'}
await assert.rejects(badRead([example]),/第 2 页/)
await assert.rejects(badRead([example,{...example,page:2}]),/匹配/)
await assert.rejects(badRead([{...example,page:8}]),/页码/)
await assert.rejects(readPaper(paper,['first',''], async () => assert.fail()),/第 2 页/)
await assert.rejects(readPaper(paper,['excerpt'],async () => 'malformed'), /JSON/)
await assert.rejects(readPaper(paper,['excerpt'],async () => answer({mismatch:true})), /题录/)

const sources = [{paper,reading}]
const mockPlan = {title:'候选命题',detail:'根据 [S1:E1] 核查',plan:'先构造反例。'}
const ideas = await propose('retention',sources,async prompt => {
  assert.equal(input(prompt).sources[0].evidence[0].quote,'A second paragraph')
  return answer({ideas:[mockPlan]})
})
assert.equal(ideas[0].detail,'根据 [S1, p. 1, ¶2] 核查')
await assert.rejects(propose('topic',sources,async () => answer([{...mockPlan,plan:'[S1:E200]'}])),/对应/)
await assert.rejects(propose('topic',[{paper:{...paper,doi:'10.1234/wrong'},reading}], async () => assert.fail()),/一致/)
const params = {mode:'draft', topic:'Limit the loss', journal:'IME', sources}
const markdown = '# Working title\n\n## Abstract\n\nFix the contract [S1:E1].'
const draft = await writePaper(params,async prompt => {
  assert.equal(input(prompt).mode,'draft')
  return '```markdown\n' + markdown + '\n```'
})
assert.ok(draft.includes('[S1, p. 1, ¶2]'))
assert.ok(draft.includes('https://doi.org/'+paper.doi))
await assert.rejects(writePaper(params,async () => markdown+' 10.9999/fake'),/DOI/)
await assert.rejects(writePaper(params,async () => markdown+' [S99:E1]'),/对应/)
await assert.rejects(writePaper(params,async () => markdown+' (Invented, 2024)'),/引文/)
await assert.rejects(writePaper(params,async () => markdown+'\n## References\nInvented'),/文献表/)
const large = Array.from({length:5},(_,i) => ({
  paper:{...paper,doi:'10.1234/volume'+i},
  reading:{evidence:Array.from({length:200},(_,j) => ({
    page:j+1, kind:'假设', note:'测试', quote:'Some text on page '+(j+1)
  }))}
}))
await propose('portfolio risk',large,async prompt => {
  const data=input(prompt)
  assert.equal(data.sources.length,5)
  for (const item of data.sources) {
    assert.ok(item.evidence.length >= 1 && item.evidence.length < item.totalEvidence)
    assert.equal(item.totalEvidence,200)
  }
  return answer({ideas:[mockPlan]})
})
const issue = {title:'风险范围',detail:'给出限额。',quote:'Fix the contract'}
const reviewed = await writePaper({...params,mode:'review',text:draft},async () => answer({issues:[
  issue, {...issue,quote:'invented'}, {...issue,quote:''}
]}))
assert.deepEqual(reviewed[0],{...issue,found:false})
assert.ok(reviewed.every(i => !i.quote || draft.includes(i.quote)))
const revised = await writePaper({...params,mode:'revise',text:draft,selected:[issue]},async prompt => {
  assert.deepEqual(input(prompt).selected,[issue])
  return draft.replace('Fix the contract','Fix the contract limit')
})
assert.ok(revised.includes('Fix the contract limit'))
assert.equal(revised.split(paper.doi).length,2)
await assert.rejects(writePaper({...params,mode:'revise',text:'no matching quote',selected:[issue]},async () => assert.fail()),/原句/)

const long = '# Title\n\n' + 'This is an original sentence. '.repeat(2600) + 'Tail only.'
let seen = ''
const longReview = await writePaper({mode:'review',text:long},async prompt => {
  const {text,partCount} = input(prompt)
  assert.ok(partCount > 1)
  seen += text
  return answer({issues:text.includes('Tail only.') ? [{...issue,quote:'Tail only.'}] : []})
})
assert.equal(seen,long)
assert.equal(longReview[0].quote,'Tail only.')
const modified = await writePaper({mode:'revise',text:long,selected:longReview},async prompt => {
  const {text} = input(prompt)
  return answer({edits:text.includes('Tail only.') ? [{before:'Tail only.',after:'Final sentence.'}] : []})
})
assert.equal(modified,long.replace('Tail only.','Final sentence.'))
console.log('Research checks passed. All model calls were mocked.')
