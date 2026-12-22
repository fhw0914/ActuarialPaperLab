// All documents, model answers and experiments are deterministic fixtures.
// This exercises the article workflow without a network or a paid model.
import assert from 'node:assert/strict'
import {longManuscript} from '../longform.js'
import {assembleRecords,typesetArticle,addSupplements,prepareLiterature,literatureGap} from '../journal.js'
import {manuscript} from '../research.js'
import {simulationBlock} from '../numerical.js'
import {reviewGuidance,writingGuidance} from '../criteria.js'

const never=()=>assert.fail('an external operation should not be needed')
const stages=['model','core','extension','illustration','limitations','conclusion','literature','opening']
const heads={model:'Model and benchmark',core:'Main result and proof',extension:'Extensions and boundary cases',
  illustration:'Actuarial illustration',limitations:'Implications and limitations',conclusion:'Conclusion',
  literature:'Related literature',opening:'Introduction'}
const paper=i=>({title:'A synthetic reporting delay analysis, version '+i,authors:['Anna Test'+i],
  date:'2021',journal:'IME',doi:'10.1234/synthetic.'+i})
const sources=[1,2].map(i=>({
  paper:paper(i),reading:{doi:paper(i).doi,pageCount:1,summary:'The analysis of reporting delays in case '+i,
    evidence:[{page:1,paragraph:1,quote:'The proposed bound for case '+i+' holds by domination.',kind:'命题',note:'Bounded lag.'}]}
}))
const extra=Array.from({length:30},(_,j)=>({...paper(j+3),scope:j===0?'excerpt':j===1?'full':'abstract',
  note:('Reporting delays affect the expected amount paid in claim group '+j+'. ').repeat(18)}))
const library=assembleRecords(sources,extra)
const params=()=>({topic:'Effects of reporting delay on claim forecasts',journal:'IME',sources,
  assessment:{verdict:'conditional',title:'Delay and a loss limit',comparison:'A [S1:E1] and B [S2:E1].',
    plan:'Derive the reserve under changed information.',rows:sources.map(({reading},i)=>({
      source:i+1,name:'Theorem 1',claim:'A reserve bound.',proof:'A dominating variable.',delta:'Different information.',
      statement:{quote:reading.evidence[0].quote},argument:{quote:'The fixed cap dominates losses.'}}))},
  critique:{verdict:'pass',compared:[1,2],counterexample:'What happens at zero delay?'},
  literature:structuredClone(library),sections:{}})
const parse=prompt=>{
  assert.ok(prompt.length<=85000,'prompt overflow')
  return JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
}
const study={title:'A hypothetical contract',description:'Amounts are in synthetic units.',link:'A model check.',
  runtime:'Mock Python',seed:17,draws:1000,plan:{scenario:'pricing'},xLabel:'Delay',yLabel:'Amount',
  rows:[{x:0,estimate:1,baseline:1,se:0},{x:1,estimate:2,baseline:2,se:0.1}]}
const own='Expected payments depend on the reporting lag under the maintained assumption [S1]. '+
  '[S2:n] study a distinct delay mechanism under a common contractual limit.'
const sectors='marine flood cyber property motor aviation liability health accident storm theft travel dental credit fire catastrophe business cargo professional workers construction agricultural stock surety disability longevity pandemic life critical illness'.split(' ')
const cited=(i,narrative=false)=>narrative?
  '[S'+i+':n] consider the effect of reporting delays in '+sectors[i-3]+' claims under bounded liability.':
  'The loss pattern in '+sectors[i-3]+' insurance depends on reporting delays and exposure [S'+i+'].'
function section(data,{to=24,bad='',budget=false}={}){
  const {stage,section:n,target}=data
  const chunks=['## '+n+'. '+heads[stage]]
  if(stage==='opening'){
    const abstract='We study a contract subject to delayed claims and an explicit indemnity limit. '.repeat(12)
    chunks.unshift('# Loss reserves with a lag\n\n## Abstract\n\n'+abstract+'\n\nKeywords. reserves, insurance, lag, claims')
  }
  if(['model','opening'].includes(stage))chunks.push(own)
  if(stage==='literature')for(let id=3;id<=to;id++)chunks.push(cited(id,id%2===0))
  if(stage==='core')chunks.push('**Theorem 1.** A bounded loss is integrable.\n\n**Proof.** Dominate it by the fixed limit.')
  if(stage==='extension')chunks.push('**Proposition 1.** Theorem 1 applies at zero lag.\n\n**Proof.** Substitute zero.')
  if(['model','core','extension','illustration'].includes(stage))
    chunks.push('$$\nY=\\min(X,d)'+(budget?'+\\frac{1}{K}'.repeat(1100):'')+'\n$$')
  if(data.experiment&&stage==='illustration')chunks.push('Table 1 reports the loss estimates. Figure 1 shows their uncertainties.')
  if(bad)chunks.push(bad)
  const fixed=chunks.slice(stage==='opening'?2:1).join(' ').replace(/\$\$[\s\S]+?\$\$/g,'').replace(/\[S\d+(:n)?\]/g,'')
  const remain=target-(fixed.match(/[A-Za-z]+/g)||[]).length
  for(let j=0;j<Math.floor(remain/12);j++)
    chunks.push('This '+stage+' calculation for item '+j+' concerns reserve estimates under a reporting lag.')
  return chunks.join('\n\n')
}

{
  const input=params(),calls=[]
  await assert.rejects(longManuscript({...input,authorNotes:'x'.repeat(4001)},never),/4,000/)
  input.authorNotes='Check the low-count bound.'
  const raw=await longManuscript(input,async prompt=>{
    const data=parse(prompt)
    assert.equal(data.proposal.authorNotes,input.authorNotes)
    assert.ok(prompt.includes(writingGuidance)&&prompt.includes(reviewGuidance))
    assert.match(prompt,/manuscript must stay in English/)
    assert.deepEqual(data.outline.map(row=>row.section),[1,2,3,4,5,6,7,8])
    if(data.stage==='opening'){
      const core=data.outline[3]
      assert.equal(core.title,'## 4. Main result and proof')
      assert.equal(core.cues[1].paragraph,2)
      assert.ok(core.cues[1].start.startsWith('**Proof.**'))
      assert.ok(data.prior.core.includes(core.cues[1].start))
    }
    assert.ok(data.literature.slice(2).every(r=>r.scope==='abstract'))
    assert.ok(!data.repair)
    assert.ok(!data.experiment)
    calls.push(data.stage)
    return section(data,{budget:true})
  })
  assert.deepEqual(calls,stages)
  assert.ok(!raw.includes('## References'))
  assert.deepEqual([...raw.matchAll(/^## (\d+)\./gm)].map(m=>+m[1]),[1,2,3,4,5,6,7,8])
  const text=typesetArticle(raw,library)
  assert.equal(text.refs.length,24)
  assert.match(text.body,/Test2 \(2021\) study/)
  assert.match(text.body,/\(Test1, 2021\)/)
  assert.equal(await longManuscript(structuredClone(input),never),raw)
  assert.equal(await manuscript(input,never),text.body,'old eligibility and journal formatter agree')
}
{
  const input=params()
  let experiments=0
  input.experiment=async core=>{
    assert.ok(core.includes('Theorem 1')&&core.includes('Proposition 1'))
    experiments++
    return study
  }
  const seen=[]
  await assert.rejects(longManuscript(input,async prompt=>{
    const data=parse(prompt)
    seen.push(data.stage)
    if(data.stage==='limitations')throw Error('transport interrupted')
    return section(data)
  }),/interrupted/)
  assert.deepEqual(seen,stages.slice(0,5))
  const resumed=[]
  const body=await longManuscript({...input,sections:structuredClone(input.sections)},async prompt=>{
    const d=parse(prompt)
    resumed.push(d.stage)
    return section(d)
  })
  assert.deepEqual(resumed,stages.slice(4))
  assert.equal(experiments,1)
  assert.ok(body.includes(simulationBlock(study)))
  assert.ok(body.indexOf('<!-- actuarial-simulation -->')>body.indexOf('## 6.'))
  assert.ok(body.indexOf('<!-- /actuarial-simulation -->')<body.indexOf('## 7.'))
}
{
  const input=params()
  input.literature=input.literature.slice(0,20)
  const calls=[]
  input.experiment=async()=>null
  const raw=await longManuscript(input,async prompt=>{
    const d=parse(prompt)
    calls.push(d.stage)
    assert.ok(!d.experiment)
    if(d.stage==='literature'&&!d.repair)return section(d,{to:19})
    if(d.stage==='literature'){
      assert.match(d.repair.issue,/20/)
      assert.ok(prompt.includes(writingGuidance))
      assert.match(prompt,/retain small, null and adverse findings/)
    }
    return section(d,{to:20})
  })
  assert.deepEqual(calls,[...stages.slice(0,-1),'literature','opening'])
  assert.equal(typesetArticle(raw,input.literature).refs.length,20)
  assert.ok(!raw.includes('<!-- actuarial-simulation'))
}
{
  const input=params(),got=[]
  await assert.rejects(longManuscript(input,async prompt=>{
    const d=parse(prompt)
    got.push(d.stage)
    return section(d,{bad:d.stage==='core'?'This contradicts Section 99.':''})
  }),/仅重写本节/)
  assert.deepEqual(got,['model','core','core'])
  const after=[]
  await longManuscript(input,async prompt=>{
    const d=parse(prompt)
    after.push(d.stage)
    return section(d)
  })
  assert.deepEqual(after,stages.slice(1))
  input.topic='A different claim process'
  await assert.rejects(longManuscript(input,async prompt=>{
    assert.equal(parse(prompt).stage,'model')
    throw Error('topic changed')
  }),/topic changed/)
}
for(const [invalid,match] of [
  ['Prior variable delays were limited in the example [S999].',/找不到/],
  ['The quoted records support this description of the loss [S1] [S2].',/堆叠/],
  ['A claim for sector 3 depends on a delay [S3]. A claim for sector 4 depends on a delay [S4].',/同一论断/],
  ['The solution of the delayed claims problem satisfies $X=[S4]$.',/公式和标题/],
  ['A new theorem proves a necessary condition on the reserve [S4].',/只有摘要/],
  ['We ran a Monte Carlo simulation on a sample of claims.',/未执行/],
  ['Jones et al. (2022) derived this rate.',/手写/],
  ['## References\n\nUnregistered article.',/只返回|书目/],
  ['The claim depends on Lemma 42.',/编号/]
]){
  await assert.rejects(longManuscript(params(),async prompt=>section(parse(prompt),{bad:invalid})),match)
}
await assert.rejects(longManuscript(params(),async prompt=>
  section(parse(prompt)).replace('Dominate it by the fixed limit.', 'Omitted.')),/独立的 Proof/)
{
  const input=params()
  await assert.rejects(longManuscript(input,async prompt=>{
    const data=parse(prompt)
    return data.stage==='literature'?'EVIDENCE_GAP insufficient comparable sources':section(data)
  }),/insufficient comparable sources/)
  assert.deepEqual(Object.keys(input.sections.longform.parts),stages.slice(0,6))
  assert.equal(input.sections.longform.evidenceGap.stage,'literature')
  const resumed=[]
  await longManuscript(input,async prompt=>{
    const data=parse(prompt)
    resumed.push(data.stage)
    return section(data)
  })
  assert.deepEqual(resumed,['literature','opening'])
  assert.ok(!input.sections.longform.evidenceGap)
}
{
  // An explicit supplement after a gap must not change any source number,
  // redo a checked simulation or discard passed technical sections.
  const input={...params(),journalLength:true,status:'paused'}
  let runs=0
  input.experiment=async()=>{runs++;return study}
  await assert.rejects(longManuscript(input,async prompt=>{
    const data=parse(prompt)
    return data.stage==='literature'?'EVIDENCE_GAP: missing a comparable delay study':section(data)
  }),/补充文献/)
  const prior=structuredClone(input.sections.longform.parts)
  const original=structuredClone(input.literature)
  const newPaper={...paper(50),scope:'full',note:'A new synthetic source discusses how reporting dates affect the timing of payments.'}
  assert.equal(literatureGap(input).reason,'missing a comparable delay study')
  assert.throws(()=>addSupplements(input,[paper(60)]),/第 1 条/)
  assert.throws(()=>addSupplements(input,[extra[0]]),/已收录/)
  assert.deepEqual(input.literature,original)
  addSupplements(input,[newPaper,newPaper,extra[0]])
  const newId='S'+(original.length+1)
  const io={literature:never}
  await assert.rejects(prepareLiterature(input,sources,io,async()=>'{"ids":["S1"]}'),/没有通过/)
  assert.deepEqual(input.literature,original)
  await prepareLiterature(input,sources,io,async prompt=>{
    const data=parse(prompt)
    assert.equal(data.missingEvidence,'missing a comparable delay study')
    assert.deepEqual(data.candidates.map(r=>r.id),[newId])
    assert.equal(data.candidates[0].scope,'excerpt')
    return JSON.stringify({ids:[newId]})
  })
  assert.equal(input.literature.at(-1).id,newId)
  assert.equal(input.literature.at(-1).scope,'excerpt')
  assert.deepEqual(input.literature.slice(0,-1),original)
  assert.ok(!input.pendingLiterature)
  assert.equal(await prepareLiterature(input,sources,io,never),input.literature)
  const altered={...input,literature:structuredClone(input.literature),sections:structuredClone(input.sections)}
  altered.literature[2].note='Old evidence was replaced.'
  await assert.rejects(longManuscript(altered,never),/既有文献/)
  const resumed=[]
  const body=await longManuscript(input,async prompt=>{
    const data=parse(prompt)
    resumed.push(data.stage)
    if(data.stage==='literature'){
      assert.deepEqual(data.citations.supplement.added,[newId])
      assert.equal(data.literature.at(-1).id,newId)
      return section(data,{bad:cited(original.length+1)})
    }
    return section(data)
  })
  assert.deepEqual(resumed,['literature','opening'])
  assert.equal(runs,1)
  assert.ok(body.includes(simulationBlock(study)))
  for(const [id,text] of Object.entries(prior))assert.equal(input.sections.longform.parts[id],text)
  assert.ok(typesetArticle(body,input.literature).refs.some(r=>r.id===newId))
  assert.equal(literatureGap(input),null)
  assert.ok(!input.sections.rebuildExperiment)
}
{
  const input=params()
  input.literature=input.literature.slice(0,19)
  await assert.rejects(longManuscript(input,never),/20/)
  const duplicate=params()
  duplicate.literature[5].doi=duplicate.literature[1].doi
  await assert.rejects(longManuscript(duplicate,never),/独立/)
  const sparse=params()
  sparse.literature[4].note=''
  await assert.rejects(longManuscript(sparse,never),/证据/)
  const invalid=params()
  invalid.experiment=async()=>({...study,rows:[]})
  await assert.rejects(longManuscript(invalid,async p=>section(parse(p))),/可核验的模拟结果/)
  assert.ok(!Object.hasOwn(invalid.sections.longform,'experiment'))
}
console.log('Long research article checks passed. All literature, model output and experiments are synthetic.')

{
  // A formula-heavy 1,300-word core within the cumulative budget should not
  // trigger another paid turn. A missing proof still fails on the same text.
  for(const [target,dense,proof,expected] of [[1312,true,true,1],[1312,false,true,2],[1100,true,true,2],[1312,true,false,2]]){
    let calls=0
    const result=await longManuscript(params(),async prompt=>{
      const d=parse(prompt)
      if(d.stage!=='core'||++calls>1)return section(d)
      const raw=section({...d,target})+(dense?'\n\n$$\nX=1\n$$\n'.repeat(4):'')
      return proof?raw:raw.replace('**Proof.**','')
    })
    assert.ok(result.includes('## 8.'))
    assert.equal(calls,expected)
  }
}
