import assert from 'node:assert/strict'
import { scrutinize } from '../theorem.js'
import { manuscript } from '../research.js'

// All pages, identities and model responses are synthetic.
function article(n, pages, quotes) {
  const doi = '10.1234/demo'+n
  return {
    paper:{doi,title:'Insurance contract '+n,journal:'ASTIN',date:'2020',authors:['Example']},
    pages,
    reading:{doi,pageCount:pages.length,evidence:quotes.map((quote,i)=>{
      const start=pages[i].indexOf(quote)
      assert.ok(start>=0)
      return {page:i+1,start,end:start+quote.length,paragraph:1,quote,kind:'命题',note:'测试'}
    })}
  }
}
const theorem = 'A bounded loss admits a finite mean.'
const proof = 'Boundedness implies integrability by domination.'
const lemma = 'Equal weights are optimal under the variance criterion.'
const derivation = 'Expanding the square eliminates the common linear term.'
const a=article(1,[
  'Introduction. Theorem 1. '+theorem+' For details see the appendix.',
  'Discussion. This text is distinct from the proof.',
  'Appendix. Proof of Theorem 1. '+proof+' □',
], [theorem,'Discussion.',proof])
const b=article(2,[
  'Lemma 2.1. '+lemma+' Proof. '+derivation+' □ Proposition 2.2. Another claim is made. Proof. This argument belongs to another result. □'
], [lemma])
const c=article(3,['Proposition 4. A liability cap is binding. Proof omitted.'],['A liability cap is binding.'])
const sources=[a,b]
const leads=Array.from({length:19},(_,i)=>({title:'Search candidate '+i,abstract:'never send me',doi:'10.4321/other'+i}))
const topic='保险合同的分摊与方差'
const row={source:1,name:'Theorem 1',assumptions:'损失有界',claim:'均值有限',proof:'以常数控制损失',delta:'用随机变量替换常数并重新给出可积性条件',relation:'实质差异',
  statement:{page:1,quote:theorem},argument:{page:3,quote:proof}}
const second={source:2,name:'Lemma 2.1',assumptions:'目标为方差',claim:'等权最优',proof:'展开平方消去交叉项',delta:'加入责任额度，求受约束最优解',relation:'实质差异',
  statement:{page:1,quote:lemma},argument:{page:1,quote:derivation}}
const verdict={title:'最终题目',comparison:'有界性 [S1:E1] 与方差 [S2:E1]。',gap:'讨论个体额度。',challenge:'可能出现既有特例。',plan:'先构造可证伪的分离算例。',
  verdict:'conditional',rows:[row,second],terms:['risk sharing','insurance retention','optimal allocation'],nextTopic:'加入一个新的信息约束并检验均分。'}
const answer=obj=>'Result\n```json\n'+JSON.stringify(obj)+'\n```'
const never=async()=>assert.fail('no calls expected')
const run=(ask,papers=sources,prior=null)=>scrutinize(topic,papers,leads,ask,prior)
let calls=0
const assessment=await run(async prompt=>{
  calls++
  const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
  assert.ok(prompt.length<=57000)
  assert.equal(input.nearby.length,15)
  assert.ok(!prompt.includes('never send me'))
  assert.equal(input.prior.title,'原方向')
  assert.equal(input.sources.find(s=>s.source===1).pairs[0].argument[0].page,3)
  return answer(verdict)
},sources,{title:'原方向'})
assert.equal(calls,1)
{
  const text=article(1,['Assume an AR(1) ACF.\nTheorem 1. '+theorem,
    'This conﬁrms Theorem\n1. However, the illustrative case is different.',
    'Appendix A. Proof of Theorem 1. '+proof+' □'],[theorem,'illustrative case',proof])
  const descriptive=article(4,['Claims are aggregated by the year of notification.'],['year of notification'])
  const result=await run(async prompt=>{
    const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    const one=input.sources.find(s=>s.source===1)
    assert.equal(one.pairs[0].statement[0].page,1)
    assert.equal(one.pairs[0].argument[0].page,3)
    assert.equal(input.background.find(s=>s.source===3).excerpts[0].quote,'year of notification')
    assert.ok(!input.sources.some(s=>s.source===3))
    return answer(verdict)
  },[text,b,descriptive])
  assert.equal(result.verdict,'conditional')
}
{
  for(const notice of ['The details are left to the reader.','The proof is omitted.',
                       'We leave the details to the reader.','See Appendix A.']){
    const incomplete=article(1,['Theorem 1. '+theorem,'Proof of Theorem 1. '+notice+' □'],[theorem,notice])
    assert.equal((await run(never,[incomplete,b])).verdict,'hold')
  }
  const appendix=article(1,['Theorem 1. '+theorem+' The proof is provided in Appendix A.',
    'Proof of Theorem 1. See Appendix A.','Appendix A. Proof of Theorem 1. '+proof+' □'],
    [theorem,'See Appendix A.',proof])
  const ok=await run(async()=>answer(verdict),[appendix,b])
  assert.equal(ok.verdict,'conditional')
  assert.equal(ok.rows[0].argument.page,3)
}
assert.equal(assessment.verdict,'conditional')
assert.equal(assessment.rows.length,2)
assert.ok(assessment.comparison.includes('[S1, p. 1, ¶1]') && assessment.comparison.includes('[S2, p. 1, ¶1]'))
for(const r of assessment.rows) for(const e of [r.argument,r.statement]){
  assert.equal(sources[r.source-1].pages[e.page-1].slice(e.start,e.end),e.quote)
}
// Reaching the first writing request means V3 accepted the grounded citations.
await assert.rejects(manuscript({topic,sources,assessment},async()=>{throw new Error('mock writer reached')}),/mock writer reached/)
for(const records of [[a],[a,a],[a,c],[a,{...b,reading:{...b.reading,doi:'wrong'}}],
  [a,{...b,reading:{...b.reading,evidence:[{page:1,quote:'fabricated'}]}}]]) {
  const res=await run(never,records)
  assert.equal(res.verdict,'hold')
  assert.ok(res.nextTopic && res.terms.length)
}
for(const change of [
  {argument:{page:3,quote:'fabricated quotation from the appendix'}},
  {argument:{page:2,quote:'This text is distinct from the proof.'}},
  {argument:{page:1,quote:theorem}},
  {statement:{page:1,quote:'For details see the appendix.'},name:'Lemma 9'},
  {proof:''}
]){
  calls=0
  const res=await run(async()=>{calls++;return answer({...verdict,rows:[{...row,...change},second]})})
  assert.equal(res.verdict,'hold')
  assert.equal(res.rows.length,1)
  assert.equal(calls,2)
}
const badProof={...second,argument:{page:1,quote:'This argument belongs to another result.'}}
for(const valid of [true,false]){
  let count=0
  const fixed=await run(async prompt=>{
    if(++count===1)return answer({...verdict,comparison:'[S1:E100] [S2:E1]'})
    const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.deepEqual(Object.keys(input.fields),['comparison'])
    assert.ok(!input.evidence.some(e=>e.id==='S1:E2'))
    return answer({verdict:'advance',fields:{comparison:valid?verdict.comparison:'[S1:E2] [S2:E1]',plan:'wrong'}})
  })
  assert.equal(fixed.verdict,valid?'conditional':'hold')
  if(!valid)assert.match(fixed.comparison,/已定位 2 组命题与证明/)
  assert.equal(fixed.plan,verdict.plan)
}
assert.equal((await run(async()=>answer({...verdict,rows:[row,badProof]}))).verdict,'hold')
for(const comparison of ['[S1:E2] [S2:E1]','[S1:E1] [N1]','[S1:E100] [S2:E1]','[S1:E1]']){
  assert.equal((await run(async()=>answer({...verdict,comparison}))).verdict,'hold')
}
for(const relation of ['相同','特殊情形','未确定','未知','special_case']){
  calls=0
  const res=await run(async()=>{calls++;return answer({...verdict,rows:[row,{...second,relation}]})})
  assert.equal(res.verdict,'hold')
  assert.equal(res.nextTopic,verdict.nextTopic)
  assert.equal(calls,1)
}
calls=0
assert.equal((await run(async()=> ++calls===1?'invalid':answer({...verdict,verdict:'advance'}))).verdict,'advance')
assert.equal(calls,2)
calls=0
await assert.rejects(run(async()=>{calls++;throw new Error('cancelled')}),/cancelled/)
assert.equal(calls,1)
console.log('Theorem checks passed. All model calls were mocked.')
