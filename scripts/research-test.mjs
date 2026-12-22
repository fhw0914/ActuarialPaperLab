import assert from 'node:assert/strict'
import {readPaper, propose, writePaper, assess, manuscript} from '../research.js'
import {reviewGuidance,writingGuidance} from '../criteria.js'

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
  assert.ok(prompt.includes(writingGuidance))
  return '```markdown\n' + markdown + '\n```'
})
assert.ok(draft.includes('[S1, p. 1, ¶2]'))
assert.ok(draft.includes('https://doi.org/'+paper.doi))
{
  const fromArchive=async cover=>writePaper({...params,sources:[{reading,
    paper:{...paper,version:'Example · 仓储稿（版次待核）'},pages:[cover]}]},async()=>markdown)
  const copy=await fromArchive('Downloaded from http://hdl.handle.net/1959.4/mock_123 in the archive')
  assert.match(copy,/Example repository PDF \(Handle 1959.4\/mock_123\)/)
  assert.doesNotMatch(copy,/version to verify/)
  assert.doesNotMatch(await fromArchive('Handle: https://example.invalid/?secret=123'),/secret|invalid/)
}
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
const reviewed = await writePaper({...params,mode:'review',text:draft},async prompt => {
  assert.ok(prompt.includes(reviewGuidance))
  assert.match(prompt,/background citation establishes precedent only/)
  return answer({issues:[issue, {...issue,quote:'invented'}, {...issue,quote:''}]})
})
assert.deepEqual(reviewed[0],{...issue,found:false})
assert.ok(reviewed.every(i => !i.quote || draft.includes(i.quote)))
const revised = await writePaper({...params,mode:'revise',text:draft,selected:[issue]},async prompt => {
  assert.deepEqual(input(prompt).selected,[issue])
  assert.ok(prompt.includes(writingGuidance))
  assert.match(prompt,/Retain adverse, null and small effects/)
  return draft.replace('Working title','Suggested title').replace('Fix the contract','Fix the contract limit')
})
assert.ok(revised.startsWith('# Working title\n'))
await assert.rejects(writePaper({...params,mode:'revise',text:draft,selected:[issue]},
  async()=>draft.replace('Working title','Suggested title')),/原稿保持不变/)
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
  assert.ok(prompt.includes(writingGuidance))
  return answer({edits:text.includes('Tail only.') ? [{before:'Tail only.',after:'Final sentence.'}] : []})
})
assert.equal(modified,long.replace('Tail only.','Final sentence.'))

// V3. Retry a malformed response once. Never retry connection or identity errors.
let tries = 0
const good = answer({summary:'测试', evidence:[example]})
for (const wrong of ['invalid',answer({summary:'测试',evidence:[{...example,quote:'made up'}]})]) {
  tries = 0
  await readPaper(paper,['first fragment'],async () => ++tries === 1 ? wrong : good,undefined,{retries:1})
  assert.equal(tries,2)
}
tries = 0
await assert.rejects(readPaper(paper,['first fragment'],async () => {
  tries++
  throw new Error('cancelled')
},undefined,{retries:1}), /cancelled/)
assert.equal(tries,1)
tries = 0
await assert.rejects(readPaper(paper,['first fragment'],async () => {
  tries++
  return answer({mismatch:true})
},undefined,{retries:1}), /题录/)
assert.equal(tries,1)
tries = 0
await assert.rejects(readPaper(paper,['first fragment'],async () => {
  tries++
  return 'broken'
},undefined,{retries:20}), /JSON/)
assert.equal(tries,2)

// Retry just rejected page fragments. Whitespace-equivalent quotes retain
// the PDF's original code-unit offsets and actual line breaks.
{
  const pages=['📄\n\nRisk\tand  liability\nlimits.','Claim totals change.','An appendix.','7']
  const requests=[]
  const result=await readPaper(paper,pages,async prompt=>{
    const list=input(prompt).pages
    requests.push(list.map(p=>p.page))
    if(requests.length===1)return answer({summary:'discard this incomplete summary',
      evidence:[{...example,quote:'Risk and liability limits.'},{...example,page:2,quote:'Claim totals change!'},
        {...example,page:4,quote:'7'}]})
    return answer({summary:'补读',evidence:list.map(witness)})
  },undefined,{retries:1})
  assert.deepEqual(requests,[[1,2,3,4],[2,3]])
  assert.equal(result.evidence[0].quote,'Risk\tand  liability\nlimits.')
  assert.equal(result.evidence[0].paragraph,2)
  assert.deepEqual(result.evidence.map(e=>e.page),[1,2,3,4])
  for(const e of result.evidence)assert.equal(pages[e.page-1].slice(e.start,e.end),e.quote)
  assert.ok(!result.summary.includes('discard'))
  for(const quote of ['a','claim totals change.','Claim totals change!','Claimtotals change.']){
    await assert.rejects(readPaper(paper,[pages[1]],async()=>answer({summary:'x',evidence:[{...example,quote}]})),/匹配|过短/)
  }
  let attempts=0
  await assert.rejects(readPaper(paper,pages,async()=>{attempts++;return answer({mismatch:'yes',summary:'x',evidence:[]})},
    undefined,{retries:1}),/题录/)
  assert.equal(attempts,1)
  await assert.rejects(readPaper(paper,pages,async()=>answer({summary:'x',evidence:[]}),undefined,{retries:1}),/缺少/)
}

// A cancelled reading can resume only a verified prefix, with matching DOI,
// page content, fragment boundaries and exact locators.
{
  const pages=Array.from({length:21},(_,i)=>'Page '+(i+1)+' contains a coverage example.')
  const respond=msg=>answer({summary:'阅读摘要',evidence:input(msg).pages.map(witness)})
  const snapshots=[]
  await assert.rejects(readPaper(paper,pages,async msg=>{
    if(input(msg).pages[0].page===21)throw Error('interrupted')
    return respond(msg)
  },undefined,{onPart:async cp=>{await Promise.resolve();snapshots.push(cp)}}),/interrupted/)
  assert.deepEqual(snapshots.map(p=>p.parts.length),[1,2])
  const checkpoint=snapshots[1]
  const calls=[]
  const resumed=await readPaper(paper,pages,async msg=>{
    calls.push(input(msg).pages[0].page)
    return respond(msg)
  },undefined,{checkpoint,onPart:async cp=>snapshots.push(cp)})
  assert.deepEqual(calls,[21])
  assert.equal(resumed.evidence.length,21)
  assert.equal(checkpoint.parts.length,2)
  assert.deepEqual(await readPaper(paper,pages,async()=>assert.fail('no reread'),undefined,
    {checkpoint:snapshots.at(-1)}),resumed)
  const wrong=structuredClone(checkpoint)
  wrong.parts[1].evidence[0].start++
  for(const [prior,meta,text,start] of [[wrong,paper,pages,11],
    [checkpoint,{...paper,doi:'10.1234/different'},pages,1],
    [checkpoint,paper,[...pages.slice(0,-1),'An updated final page.'],1],
    [{...checkpoint,segmentCount:42},paper,pages,1]]){
    await assert.rejects(readPaper(meta,text,async msg=>{
      assert.equal(input(msg).pages[0].page,start)
      throw Error('rescan')
    },undefined,{checkpoint:prior}),/rescan/)
  }
  let callsBeforeFailure=0
  await assert.rejects(readPaper(paper,pages,async msg=>{callsBeforeFailure++;return respond(msg)},undefined,
    {retries:1,onPart:async()=>{throw Error('storage failure')}}),/storage failure/)
  assert.equal(callsBeforeFailure,1)
}

const paper2 = {...paper,doi:'10.1234/second',title:'Second example'}
const reading2 = await readPaper(paper2,['Second example with cap.'],async () =>
  answer({summary:'第二篇',evidence:[{page:1,quote:'example with cap',note:'第二个假设',kind:'假设'}]}))
const two = [...sources,{paper:paper2,reading:reading2}]
const screening = {
  verdict:'advance',title:'限额对赔付的影响',comparison:'第一篇 [S1:E1] 与第二篇 [S2:E1]。',
  gap:'在指定假设下考察赔付层宽度。',challenge:'只比较受限的分布。',plan:'先证明凸性，再检查原子。'
}
const leads = Array.from({length:18},(_,i) => ({...paper,title:'Candidate '+i,doi:'10.1234/other'+i,abstract:'never use this'}))
const topic = 'Coverage limits'
const noModel = () => assert.fail('unexpected model call')
assert.equal((await assess(topic,sources,[],noModel)).verdict,'hold')
assert.equal((await assess(topic,[...sources,...sources],[],noModel)).verdict,'hold')
for (const fields of [{comparison:'无定位。'},{verdict:'hold'},{blocker:'已有相同命题'},{comparison:'误引 [S1:E1] [S2:E2]'},{gap:'以 [N1] 为证据。'}]) {
  const r = await assess(topic,two,leads,async () => answer({...screening,...fields}))
  assert.equal(r.verdict,'hold')
}
const assessment = await assess(topic,two,leads,async prompt => {
  const data = input(prompt)
  assert.equal(data.nearby.length,15)
  assert.ok(!JSON.stringify(data.nearby).includes('never use this'))
  return answer({...screening,challenge:'需核查 [N1]。',blocker:'none'})
})
assert.equal(assessment.verdict,'advance')
assert.ok(assessment.comparison.includes('[S2, p. 1, ¶1]'))
assert.ok(assessment.challenge.includes('Candidate 0'))
// Only a substantive, cited first analysis may receive one independent recheck.
const adverse=await assess(topic,two,leads,async()=>answer({...screening,verdict:'hold',blocker:'尚有等价疑点'}))
assert.equal(adverse.recheck,true)
const conditional=await assess(topic,two,leads,async prompt=>{
  assert.equal(input(prompt).prior.verdict,'hold')
  return answer({...screening,verdict:'conditional',blocker:'none'})
},adverse)
assert.equal(conditional.verdict,'conditional')
for(const fields of [{verdict:'advance',blocker:'none'},{verdict:'conditional',blocker:'疑似重复'},{verdict:'hold',blocker:'已有同一结果'}]){
  const rechecked=await assess(topic,two,leads,async()=>answer({...screening,...fields}),adverse)
  assert.equal(rechecked.verdict,'hold')
  assert.ok(!rechecked.recheck)
}
const config = {topic,sources:two,assessment,journal:'ASTIN'}
await assert.rejects(manuscript({...config,assessment:{verdict:'hold'}},noModel),/停止/)
await assert.rejects(manuscript(config,async () => 'Partial'),/章节/)

// Deliberately synthetic prose tests the assembly and preservation contracts.
const filler = 'A loss above the policy limit contributes no additional indemnity. '
const sections = {
  core:'## 2. Model and benchmark\n\nA unit contract [S1:E1].\n\n'+filler.repeat(22)+
    '\n\n## 3. Main result and proof\n\nProposition 1. The capped loss is bounded.\n\n$$Y=\\min(X,d)$$\n\nProof. Take a minimum.\n\n'+filler.repeat(21),
  application:'## 4. Worked comparison\n\n'+filler.repeat(13)+
    '\n\n## 5. Robustness and limitations\n\n'+filler.repeat(13)+'\n\n## 6. Conclusion\n\nUse the contractual limit.',
  opening:'# A contract limit\n\n## Abstract\n\n'+filler.repeat(8)+
    '\n\nKeywords. insurance, claims, limit, risk\n\n## 1. Introduction\n\nOne [S1:E1]. Two [S2:E1].\n\n'+filler.repeat(9)
}
const stages = [], status = []
const article = await manuscript(config,async prompt => {
  const data = input(prompt)
  assert.ok(prompt.includes(writingGuidance))
  stages.push(data.stage)
  if (data.stage !== 'core') assert.ok(data.core.includes('Proof.'))
  if (data.stage === 'opening') assert.ok(data.application.includes('Conclusion'))
  return sections[data.stage]
},message => status.push(message))
assert.deepEqual(stages,['core','application','opening'])
assert.equal(status.length,3)
assert.ok(article.startsWith('# A contract limit'))
assert.ok(article.includes('## References'))
assert.ok(article.includes(paper.doi) && article.includes(paper2.doi))
assert.equal((article.match(/## References/g)||[]).length,1)
assert.ok(!article.includes('[S2:E1]'))
// V7 can carry the actual counterexample and comparison through a theory-only
// manuscript. Even an optional design that returns no match cannot invent data.
for(const experiment of [null,async()=>null]){
  const theory={...config,critique:{counterexample:'Adverse limit when the delay is zero.'},
    assessment:{...config.assessment,rows:[{source:1,name:'Theorem 1',proof:'A synthetic step.'}]},
    sections:{},experiment}
  const checked=await manuscript(theory,async prompt=>{
    const {stage,assessment}=input(prompt)
    assert.equal(assessment.independentChallenge.counterexample,theory.critique.counterexample)
    assert.equal(assessment.proofComparison[0].proof,'A synthetic step.')
    if(stage!=='core'||!experiment)assert.match(prompt,/No experiment was executed/)
    assert.doesNotMatch(prompt,/Leave sampling design to the executed experiment/)
    return sections[stage]
  })
  assert.equal(checked,article)
}
await assert.rejects(manuscript({...config,sections:{}},async()=>{
  return sections.core+'\nWe ran a Monte Carlo experiment with 1,000 replicates.'
}),/未经执行/)
await assert.rejects(manuscript({...config,sections:{}},async()=>{
  return sections.core+'\nOur Monte Carlo study used 30,000 paths and yielded a mean error of 0.07.'
}),/未经执行/)
{
  const cache={}
  const calls=[]
  const write=async prompt=>{
    const {stage}=input(prompt)
    calls.push(stage)
    return sections[stage]+(calls.length===2?'\nMissing (2024) established this.':'')
  }
  await assert.rejects(manuscript({...config,sections:cache},write),/引文/)
  assert.deepEqual(Object.keys(cache),['core'])
  await manuscript({...config,sections:cache},write)
  assert.deepEqual(calls,['core','application','application','opening'])
  const legacy={core:sections.core+'\nSee (Missing, 2024).',application:sections.application}
  calls.length=0
  await manuscript({...config,sections:legacy,experiment:async()=>{
    assert.equal(legacy.rebuildExperiment,true)
    assert.equal(legacy.application,undefined)
    return null
  }},async prompt=>{const {stage}=input(prompt);calls.push(stage);return sections[stage]})
  assert.deepEqual(calls,['core','application','opening'])
}
{
  const extra=two.map(({paper,reading},i)=>{
    const doi='10.1234/additional'+i
    return {paper:{...paper,title:'Other analysis '+i,doi},reading:{...reading,doi}}
  })
  await assert.rejects(manuscript({...config,sources:[...two,...extra],sections:{}},async prompt=>{
    const {stage}=input(prompt)
    return stage==='opening'?sections.opening.replace('S1:E1','S3:E1').replace('S2:E1','S4:E1'):sections[stage]
  }),/理论评估/)
}
const partial={}
await assert.rejects(manuscript({...config,sections:partial},async prompt=>{
  if(input(prompt).stage!=='core')throw new Error('pause')
  return sections.core
}),/pause/)
assert.equal(partial.core,sections.core.trim())
const restored=await manuscript({...config,sections:partial},async prompt=>{
  assert.notEqual(input(prompt).stage,'core')
  return sections[input(prompt).stage]
})
assert.equal(restored,article)
const reviseConfig = {mode:'revise',text:article,sources:two,selected:[{...issue,quote:'A unit contract'}]}
const safe = await writePaper(reviseConfig,async () => answer({edits:[{before:'A unit contract',after:'A capped contract'}]}))
assert.equal(safe,article.replace('A unit contract','A capped contract'))
const displayed=article.replace('## 5.', '<!-- actuarial-simulation -->\n\nTable 1\n\n<!-- /actuarial-simulation -->\n\n## 5.')
const heading=displayed.match(/^## 5\..+/m)[0]
const withChart=await writePaper({...reviseConfig,text:displayed},async()=>answer({edits:[
  {before:'A unit contract',after:'A capped contract'},
  {before:'Proof. Take a minimum.',after:''},
  {before:heading,after:'<svg xmlns="http://www.w3.org/2000/svg"></svg>\n\nFigure 1\n\n'+heading}
]}))
assert.equal(withChart,displayed.replace('A unit contract','A capped contract'))
await assert.rejects(writePaper(reviseConfig,async () => answer({edits:[{before:'Proof. Take a minimum.',after:'Undemonstrated.'}]})),/证明/)
await assert.rejects(writePaper(reviseConfig,async () => answer({edits:[{before:'## 2. Model and benchmark',after:'Removed'}]})),/章节/)
await assert.rejects(writePaper(reviseConfig,async () => answer({edits:[{before:paper2.title,after:'Other title'}]})),/书目/)

// A typical 30k-character manuscript stays in one review or revision request.
const mid = article.replace('A unit contract',filler.repeat(340)+'A unit contract')
assert.ok(mid.length >= 25000 && mid.length <= 32000)
for (const mode of ['review','revise']) {
  let count = 0
  await writePaper({...reviseConfig,mode,text:mid},async prompt => {
    assert.ok(prompt.length <= 60000)
    const obj = JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.equal(obj.text,mid)
    assert.equal(obj.partCount,1)
    count++
    return answer(mode === 'review' ? {issues:[]} : {edits:[{before:'A unit contract',after:'A second contract'}]})
  })
  assert.equal(count,1)
}
// Eight-section journal articles use author-year references and may include
// independent proofs, multiple result types and unnumbered appendices.
{
  const journalText=[
    '# A synthetic contract','## Abstract','A renewal decision.','**Keywords** claims, pricing',
    '## 1. Introduction','Renewals have a benchmark (Bolancé et al., 2003).',
    '## 2. Related literature','### 2.1. Credibility',
    'In this setting Bühlmann (1967) studies pricing. Van der Meer and Li (2020a) compare risks.',
    'Another case is known (Meurant, 1992; Usmani, 1994). Pinquet (2020b) examines seasonal risk.',
    '## 3. The model','**Lemma 1.** Losses are bounded.','**Proof.** Apply the cap.',
    '## 4. Renewal constraints','**Theorem 1.** Expected losses are finite.',
    '**Proof.** The loss is dominated by the policy limit.','$$\nX=0\n$$',
    '## 5. Unequal costs','**Theorem 2.** Claims are integrable.',
    '### 5.3. Proof of Theorem 2','Apply the bound established in Section 4.',
    '## 6. Numerical illustrations','The cap equals one unit.',
    '## 7. Implications for experience rating','The contract covers one renewal.',
    '## 8. Conclusion','The guarantee is conditional.',
    '## Appendix A. Further details','The intercept is bounded by the indemnity limit.',
    '## Appendix B. Arithmetic','Dividing by the price gives a single unit of coverage.',
    '## References','Bühlmann, H., 1967. Example. Journal. https://doi.org/10.1234/mock',
    'Van der Meer, C.-Y., Li, J., 2020a. Second example. Journal. https://doi.org/10.1234/example'
  ].join('\n\n')
  const edit=(before,after,text=journalText)=>writePaper({
    mode:'revise',text,sources,selected:[{...issue,quote:before}]
  },async prompt=>{
    assert.ok(prompt.length<=120000)
    assert.match(prompt,/author–year citations/)
    assert.ok(prompt.includes(writingGuidance))
    assert.match(prompt,/author's title verbatim/)
    assert.doesNotMatch(prompt,/use its exact locator token/)
    const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    return answer({edits:data.text.includes(before)?[{before,after}]:[]})
  })
  for(const [before,after,reason] of [
    ['(Bolancé et al., 2003)','under this condition',/引文/],
    ['Bühlmann (1967)','Buhlmann (1967)',/引文/],
    ['Van der Meer and Li (2020a)','Meer and Li (2020a)',/引文/],
    ['Pinquet (2020b)','Pinquet (2020a)',/引文/],
    ['(Meurant, 1992; Usmani, 1994)','(Usmani, 1994)',/引文/],
    ['The cap equals one unit.','The cap equals one unit [S1:E1].',/引文/],
    ['The cap equals one unit.','The cap equals one unit (Bolancé et al., 2003).',/引文/],
    ['**Theorem 2.**','**Theorem 3.**',/证明/],
    ['**Proof.** Apply the cap.','Apply the cap.',/证明/],
    ['**Proof.** Apply the cap.','**Proof.** Omitted.',/证明/],
    ['### 5.3. Proof of Theorem 2','### Alternative',/章节/],
    ['## Appendix A. Further details','## Alternative',/章节/],
    ['Second example. Journal.','A different journal.',/书目/]
  ])await assert.rejects(edit(before,after),reason)
  const before='In this setting Bühlmann (1967)',after='For these portfolios Bühlmann (1967)'
  assert.equal(await edit(before,after),journalText.replace(before,after))
  const expanded=journalText.replace('The cap equals',filler.repeat(750)+'The cap equals')
  assert.ok(expanded.length>35000&&expanded.length<70000)
  await writePaper({mode:'review',text:expanded,sources},async prompt=>{
    const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.equal(data.partCount,1)
    assert.equal(data.text,expanded)
    assert.ok(prompt.length<=85000)
    return answer({issues:[]})
  })
  const multi=expanded.replace('The cap equals',filler.repeat(850)+'The cap equals')
  assert.equal(await edit(before,after,multi),multi.replace(before,after))
  const dense=journalText.replace('The cap equals','State bounds. '.repeat(5650)+'The cap equals')
  let requests=0
  const revised=await writePaper({mode:'revise',text:dense,sources,selected:[{...issue,quote:before}]},async prompt=>{
    requests++
    const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.equal(data.partCount,1)
    assert.equal(data.text,dense)
    assert.ok(prompt.length<=120000)
    return answer({edits:[{before,after}]})
  })
  assert.equal(requests,1)
  assert.equal(revised,dense.replace(before,after))
  const longer=multi.replace('The cap equals',filler.repeat(1100)+'The cap equals')
  assert.equal(await edit(before,after,longer),longer.replace(before,after))
}
console.log('Research checks passed. All model calls were mocked.')
