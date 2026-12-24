// Synthetic model replies only. No network, credentials or browser storage.
import assert from 'node:assert/strict'
import {writeSurveyPaper} from '../survey-writing.js'
import {toLatex} from '../latex.js'
import {bibFile,manuscriptStats} from '../journal.js'

const stages=['model','core','extension','illustration','limitations','conclusion','literature','opening']
const never=()=>assert.fail('Unexpected call')
const record=n=>({
  paper:{doi:'10.1234/pool.'+n,title:'Synthetic pension study '+n,date:'2022-04-03',
    authors:['Joan Grant','Peter Cox'],journal:['IME','NAAJ','ASTIN','SAJ'][n%4]},
  note:'This note compares how distinct settlement conventions affect retirement income stability in pool '+n+'.',
  scope:n%2?'abstract':'reading',model:'Pooled reserve',finding:'An estimated effect.',
  pages:['Private page content must never appear in the writing prompt.']})
const report=n=>{
  const records=Array.from({length:n},(_,i)=>record(i+1))
  const idea={title:'共同准备金与养老金给付的调整幅度',question:'共同准备金是否提高最低容差？',
    method:'Use backward induction.',delta:'A shared reserve.',baseline:'Separate reserves.',
    test:'Use three groups.',risk:'A subgroup condition may fail.',dois:[record(n).paper.doi]}
  return {topic:'集体养老金给付的稳定性',ideas:[{...idea,title:'UNSELECTED other research question'},idea],
    records:[{...record(0),scope:'title',note:'Title only, not evidence.'},...records]}
}
const input=(n=24)=>{
  const r=report(n)
  return {report:r,idea:r.ideas[1],brief:'Focus on two periods.',journal:'ASTIN'}
}
function parse(prompt){
  assert.ok(prompt.length<=84000)
  assert.doesNotMatch(prompt,/Title only, not evidence|UNSELECTED|Private page content/)
  const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
  assert.equal(data.selected.delta,'A shared reserve.')
  return data
}
const author=(fn)=>stage=>{
  assert.equal(stage,'draft')
  return async prompt=>fn(parse(prompt))
}
const wordBlock=(stage,n)=>Array.from({length:Math.ceil(n/12)},(_,i)=>
  'The '+stage+' restriction for cohort '+i+' changes the decision under a joint reserve.').join(' ')
function section({section:n,target,stage,sources},{bad='',omit=false}={}){
  const chunks=['## '+n+'. '+(stage==='opening'?'Introduction':stage)]
  if(stage==='opening'){
    chunks.unshift('# A common reserve and stable pensions\n\n## Abstract\n\n'+wordBlock('opening',155)+'\n\nKeywords. pensions, stability, longevity, reserves')
  }
  if(stage==='literature'&&!omit)for(const [i,s] of sources.entries()){
    chunks.push(i%2===0?
      '['+s.id+':n] examine income stability in retirement cohort '+i+' under pooled benefit adjustment.':
      'Retirement cohort '+i+' uses a finite common reserve for redistribution ['+s.id+'].')
  }
  if(stage==='core'||stage==='extension'){
    chunks.push('**'+(stage==='core'?'Theorem 1':'Proposition 1')+'.** Feasible payments exhaust the entire reserve.')
    if(!omit)chunks.push('**Proof.** A positive remainder admits a Pareto improvement.')
  }
  if(n>=3&&n<=6)chunks.push('Let $t\\in[0,1]$ and $x<y$ with $y>0$.\n\n$$\nR=\\sum_i x_i.\n$$')
  chunks.push(wordBlock(stage,target),bad)
  return chunks.join('\n\n')
}

{
  const options=input(),saved=[],messages=[],calls=[]
  const result=await writeSurveyPaper({...options,progress:(...a)=>messages.push(a),
    checkpoint:async c=>saved.push(c),ask:author(data=>{
      calls.push(data.stage)
      assert.equal(data.journal,'ASTIN Bulletin')
      assert.equal(data.brief,options.brief)
      if(data.sources.length){
        assert.equal(data.sources[0].title,'Synthetic pension study 24')
        assert.equal(data.sources[0].anchor,true)
      }
      if(data.stage==='opening')assert.ok(data.prior.core.includes('Theorem 1'))
      return section(data)
    })})
  assert.deepEqual(calls,stages)
  assert.deepEqual(saved.map(x=>x.done),[1,2,3,4,5,6,7,8])
  assert.deepEqual(Object.keys(saved[0].parts),['model'])
  assert.deepEqual(messages.at(-1).slice(1),[8,8])
  assert.equal(result.title,'A common reserve and stable pensions')
  assert.ok(result.body.startsWith('# '+result.title+'\n\n## Abstract'))
  assert.deepEqual([...result.body.matchAll(/^## (\d+)\./gm)].map(m=>Number(m[1])),[1,2,3,4,5,6,7,8])
  assert.ok(result.words>7000)
  assert.equal(result.cited.length,24)
  assert.deepEqual(result.refs,manuscriptStats(result.body).ids)
  assert.match(result.body,/Grant and Cox \(2022[a-z]\) examine/)
  assert.match(result.body,/\(Grant and Cox, 2022[a-z]\)/)
  assert.doesNotMatch(result.body,/\[S\d+|Private page content|UNSELECTED|10\.1234\/pool\.0\b/)
  assert.match(bibFile(result.cited),/@article\{/)
  assert.match(toLatex(result.body),/\\papertitle\{A common reserve and stable pensions\}/)
  assert.equal((await writeSurveyPaper({...options,prior:saved.at(-1),ask:never})).body,result.body)
  const incompatible=async opts=>assert.rejects(writeSurveyPaper({...options,...opts,prior:saved.at(-1),
    ask:author(data=>{assert.equal(data.stage,'model');throw Error('fresh start')})}),/fresh start/)
  await incompatible({brief:'New wording'})
  await incompatible({idea:{...options.idea,title:'Another mechanism'}})
  await incompatible({journal:'IME'})
  options.report.records[1].note='A different note about retirement decision uncertainty and benefits.'
  await incompatible({})
}

{
  // Only actually used sources get into the bibliography. Ignore bad metadata,
  // a second version of the same article and title-only material.
  const options=input(2)
  options.report.records.push(record(2),{...record(3),paper:{...record(3).paper,doi:'invalid'}},
    {...record(4),paper:{...record(4).paper,title:record(2).paper.title}},
    {...record(5),note:''})
  const result=await writeSurveyPaper({...options,ask:author(d=>section({...d,sources:d.sources.slice(0,1)}))})
  assert.deepEqual(result.refs,[record(2).paper.doi])
  assert.match(result.warnings.join(' '),/少于/)
  const empty=await writeSurveyPaper({...input(0),ask:author(d=>{
    assert.deepEqual(d.sources,[])
    return section(d)
  })})
  assert.equal(empty.cited.length,0)
  assert.doesNotMatch(empty.body,/## References/)
  assert.match(empty.body,/relationship to published findings remains/)
  assert.match(empty.warnings.join(' '),/补查参考文献/)
  await assert.rejects(writeSurveyPaper({...input(0),idea:null,ask:never}),/选择/)
}

{
  // A completed scan keeps title leads and even rejected abstracts visible.
  // Only passages tied to an accepted comparison may reach the writer.
  const options=input(4),rows=options.report.records
  options.report.analysed=1
  rows[4].note='Opening discussion. The common reserve redistributes longevity gains. Unused material.'
  rows[4].support=[2]
  rows[1].support=[999]
  rows[2].support=['2']
  rows[3].support=[]
  const result=await writeSurveyPaper({...options,ask:author(d=>{
    if(d.stage==='literature'){
      assert.equal(d.sources.length,1)
      assert.equal(d.sources[0].note,'The common reserve redistributes longevity gains.')
    }
    return section(d)
  })})
  assert.deepEqual(result.refs,[rows[4].paper.doi])
}

{
  let saved
  const options=input(),calls=[]
  await assert.rejects(writeSurveyPaper({...options,checkpoint:x=>saved=x,ask:author(d=>{
    calls.push(d.stage)
    if(d.stage==='extension')throw Error('offline')
    return section(d)
  })}),/offline/)
  assert.deepEqual(calls,stages.slice(0,3))
  assert.equal(saved.done,2)
  const next=[]
  await writeSurveyPaper({...options,prior:saved,ask:author(d=>{next.push(d.stage);return section(d)})})
  assert.deepEqual(next,stages.slice(2))
  saved.parts.core='Broken section'
  await assert.rejects(writeSurveyPaper({...options,prior:saved,ask:author(d=>{
    assert.equal(d.stage,'core')
    throw Error('rebuild')
  })}),/rebuild/)
}

{
  const canceled=new AbortController()
  let saved
  await assert.rejects(writeSurveyPaper({...input(),signal:canceled.signal,checkpoint:x=>saved=x,ask:author(d=>{
    if(d.stage==='illustration')canceled.abort()
    return section(d)
  })}),{name:'AbortError'})
  assert.equal(saved.done,3)
  await assert.rejects(writeSurveyPaper({...input(),signal:canceled.signal,ask:never}),{name:'AbortError'})
}

{
  // Stress prompt limits with long notes, escape-heavy algebra and an attempted
  // forged citation. The repaired text never gets into later prompts as a source.
  const options=input(48)
  for(const r of options.report.records)r.note+=('The formula \\frac{a}{1+b} in "model" was estimated by recurrence. ').repeat(65)
  const stagesSeen=[]
  const result=await writeSurveyPaper({...options,ask:author(d=>{
    stagesSeen.push(d.stage)
    const content=section(d)
    if(d.stage==='literature'){
      assert.equal(d.sources.length,30)
      if(!d.correction)return content+'\n\nAn entirely made up source supports this calculation [S999].'
      assert.match(d.correction.issue,/S999/)
    }
    return content
  })})
  assert.equal(result.cited.length,30)
  assert.equal(stagesSeen.length,9)
}

for(const [stage,bad,match] of [
  ['model','The annual reserve target in this example changes [S999].',/S999/],
  ['model','The annual reserve target in this example changes [S1] [S2].',/堆叠/],
  ['model','Theorem 3 proves existence in general pension pools [S1].',/定理/],
  ['model','Smith et al. (2021) estimated a reserve.',/手写/],
  ['model','The actuarial source is https://example.invalid/123.',/手写/],
  ['model','Theorem 1 is taken from 10.1100/unknown.',/手写/],
  ['model','We ran a Monte Carlo simulation with unexpected results.',/模拟/],
  ['model','## References\n\nInvented work.',/书目/],
  ['model','$$\nx=R',/公式/],
  ['core','',/Proof/],
  ['literature','',/对照/]
]){
  let saved,attempts=0
  const options=input()
  await assert.rejects(writeSurveyPaper({...options,checkpoint:c=>saved=c,ask:author(d=>{
    if(d.stage!==stage)return section(d)
    attempts++
    return section(d,{bad,omit:!bad})
  })}),match)
  assert.equal(attempts,2)
  assert.equal(saved.repair.stage,stage)
  let first=true
  await writeSurveyPaper({...options,prior:saved,ask:author(d=>{
    if(first){assert.equal(d.stage,stage);assert.match(d.correction.issue,match);first=false}
    return section(d)
  })})
}
console.log('Survey writer passed. Eight sections, selected innovation, bounded prompts, journal references, evidence gaps, cancellation and resumption checked offline.')
