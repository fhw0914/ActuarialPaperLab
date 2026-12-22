// Offline regression tests. No account, files, network or live model.
import assert from 'node:assert/strict'
import {assessTopics} from '../topic-ranking.js'

function study(n,count=3){
  const paper={doi:'10.5555/study.'+n,title:'Risk sharing subject to constraint '+n,journal:'ASTIN',date:'2020'}
  const pages=[],evidence=[]
  for(let j=1;j<=count;j++){
    const kind=j===3?'参考文献':j%2?'假设':'结果'
    const quote=j===3?'Bibliography of articles.':j%2?'The model assumes a bounded loss for class '+n+'.':
      'No admissible\n  contract reaches the boundary in group '+n+'.'
    const prefix='Page '+j+' 📑 '
    pages.push(prefix+quote+' MISSING FROM MODEL')
    evidence.push({page:j,quote,start:prefix.length,end:prefix.length+quote.length,kind,note:'说明对应约束与结论。'})
  }
  return {paper,pages,origin:'/private/path/test.pdf',reused:n===3,
    reading:{doi:paper.doi,key:'LOCAL-KEY'+n,pageCount:count,summary:'第 '+n+' 篇对损失上界与合同可行性作比较。',evidence}}
}
const sources=[1,2,3].map(i=>study(i))
const [a,b,c]=sources
const initial={
  summary:'预筛只有题名，尚待查证。',
  records:[...sources,study(4)].map(s=>({paper:s.paper,scope:'title',note:'UNREAD METADATA'})),
  ideas:[0,1,2,3].map(i=>({title:'研究题目'+i,question:'问题 '+i+' 的边界是什么？',
    baseline:'旧基准',delta:'旧假设',method:'原方法',test:'原检验',risk:'原风险',
    dois:[c.paper.doi,'10.5555/nonexistent']}))}
const options={topic:'损失分摊规则',initial,sources}
const one={...options,initial:{...initial,ideas:initial.ideas.slice(0,1)}}
const evidence=()=>[{id:'S1:E1',reason:'摘录给出有界损失条件。'},{id:'S2:E2',reason:'该结论排除了边界可达性。'}]
const row=(i=0,innov=4,diff=2,pot=3)=>({originalIndex:i,overlap:'partial',
  baseline:'已有结果需要有界性，并排除部分边界。',delta:'改为有限二阶矩，检验可达性。',method:'寻找截断序列的紧性条件。',
  test:'令上界趋于无穷并检查极限是否仍可行。',risk:'约束放松可能使最优解失去可达性。',
  innovation:{score:innov,reason:'必须证明弱化假设下的极限结论。'},
  difficulty:{score:diff,reason:'上界不存在时很难控制一致性。'},
  potential:{score:pot,reason:'合同边界影响准备金决策，仍需证明实际差异。'},
  recommendation:'先核对弱化条件下的紧性。',nextStep:'构造矩有界但不一致可积的序列。',evidence:evidence()})
const hold=i=>({originalIndex:i,pendingReason:'缺少这一条件下的直接比较。'})
const never=()=>assert.fail('unexpected call')
function mock(fn){
  let calls=0
  return stage=>async prompt=>{
    assert.equal(stage,'propose')
    assert.ok(++calls<=2)
    assert.ok(prompt.length<=85000)
    assert.doesNotMatch(prompt,/LOCAL-KEY|MISSING FROM MODEL|UNREAD METADATA|private\/path/)
    const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    const answer=fn(input,calls)
    return typeof answer==='string'?answer:'```json\n'+JSON.stringify({ideas:answer})+'\n```'
  }
}

{
  const original=structuredClone(options),messages=[]
  const report=await assessTopics({...options,progress:s=>messages.push(s),ask:mock((data,n)=>{
    assert.equal(n,1)
    assert.equal(data.sources.length,3)
    assert.deepEqual(data.ideas.map(x=>x.originalIndex),[0,1,2,3])
    assert.deepEqual(data.ideas[0].linked,['S3'])
    for(const [i,s] of data.sources.entries()){
      assert.equal(s.summary,sources[i].reading.summary)
      assert.equal(s.evidence.length,2)
      assert.equal(s.evidence[1].quote,sources[i].reading.evidence[1].quote)
      assert.equal(s.evidence[0].id,'S'+(i+1)+':E1')
    }
    return [row(3,4,5,5),hold(2),row(0),row(1,5,3,2)]
  })})
  assert.deepEqual(options,original)
  assert.ok(messages.length)
  assert.deepEqual(Object.keys(report).sort(),['ideas','summary','warnings'])
  assert.deepEqual(report.ideas.map(r=>r.originalIndex),[1,3,0,2])
  assert.match(report.summary,/研究题目1/)
  assert.match(report.warnings.join(''),/不代表录用概率/)
  const scored=report.ideas.slice(0,3)
  assert.deepEqual(scored.map(i=>i.evaluation.rank),[1,2,3])
  assert.deepEqual(scored.map(i=>i.evaluation.total),[3.7,3.7,3.7])
  for(const idea of scored){
    const originalIdea=initial.ideas[idea.originalIndex]
    assert.equal(idea.title,originalIdea.title)
    assert.equal(idea.question,originalIdea.question)
    assert.equal(idea.baseline,row().baseline)
    assert.deepEqual(idea.dois,[a.paper.doi,b.paper.doi,c.paper.doi])
    const {evidence:refs}=idea.evaluation
    for(const [j,ref] of refs.entries()){
      const {reading,pages,paper}=sources[j]
      const {page,start,end,quote}=reading.evidence[j]
      assert.deepEqual(ref,{doi:paper.doi,key:reading.key,page,start,end,quote,reason:evidence()[j].reason})
      assert.equal(pages[page-1].slice(start,end),ref.quote)
    }
  }
  const last=report.ideas.at(-1)
  assert.equal(last.evaluation,null)
  assert.equal(last.pendingReason,hold(2).pendingReason)
  assert.equal(last.baseline,initial.ideas[2].baseline)
}
{
  const report=await assessTopics({...options,ask:mock(()=>[
    {...row(0,5,5,5),overlap:'equivalent'},{...row(1,5,1,5),overlap:'substantial'},
    row(2,5,1,5),row(3,5,1,5)])})
  assert.deepEqual(report.ideas.map(r=>r.originalIndex),[2,3,1,0])
  assert.deepEqual(report.ideas.map(r=>r.evaluation.total),[5,5,2.6,1])
  for(const i of report.ideas.slice(-2)){
    const e=i.evaluation
    assert.ok(e.innovation.score<=2&&e.potential.score<=2)
    assert.match(e.recommendation,/重合/)
  }
}

// Bad identity, duplicated studies, stale pages, missing coverage, damaged
// offsets and bibliography-only records cannot count as independent readings.
for(const mutate of [
  s=>s.reading.doi=a.paper.doi,s=>s.reading.key=a.reading.key,s=>s.reading.key='',
  s=>s.reading.pageCount=4,s=>s.reading.evidence.pop(),s=>s.reading.evidence[0].end++,
  s=>s.reading.evidence[1].page=1,s=>s.reading.evidence[0].start=-1,
  s=>s.paper.title='从未登记的题名',s=>s.pages[0]='另一份 PDF',
  s=>{s.pages=a.pages;s.reading.evidence=a.reading.evidence},
  s=>s.reading.evidence.forEach(e=>e.kind='参考文献')
]){
  const altered=structuredClone(b)
  mutate(altered)
  const result=await assessTopics({...one,sources:[a,altered],ask:never})
  assert.equal(result.ideas[0].evaluation,null)
  assert.match(result.summary,/不足两篇/)
  assert.ok(result.warnings.length)
}
for(const inputs of [[],[a],[a,a]]){
  const r=await assessTopics({...options,sources:inputs,ask:never})
  assert.ok(r.ideas.every(i=>i.evaluation===null&&i.pendingReason))
}
{
  const noPages=sources.map(({pages,...s})=>s)
  const r=await assessTopics({...one,sources:noPages,ask:mock((_,n)=>{
    assert.equal(n,1)
    return [{...row(),evidence:[evidence()[0],{id:'S1:E2',reason:'第二页仍然来自同一来源。'}]}]
  })})
  assert.equal(r.ideas[0].evaluation,null)
  assert.match(r.ideas[0].pendingReason,/不同/)
}

// One malformed row must not change scored rows, upgrade a deliberate
// abstention, or cause a third call. Original indices survive the repair.
{
  const report=await assessTopics({...options,ask:mock((data,n)=>{
    if(n===1)return [row(),hold(1),{...row(2),evidence:[{...evidence()[0],id:'S1:E3'},evidence()[1]]}]
    assert.deepEqual(data.ideas.map(i=>i.originalIndex),[2,3])
    assert.deepEqual(data.repair.map(i=>i.originalIndex),[2,3])
    return [row(2,5,2,4),{...row(3),difficulty:{score:0,reason:'无效难度'}}]
  })})
  assert.deepEqual(report.ideas.map(i=>i.originalIndex),[2,0,1,3])
  assert.equal(report.ideas[0].evaluation.total,4.5)
  assert.equal(report.ideas[2].pendingReason,hold(1).pendingReason)
  assert.equal(report.ideas[3].evaluation,null)
  assert.match(report.warnings.join(''),/未能通过核对/)
}
for(const mutate of [
  r=>r.originalIndex='0',r=>r.originalIndex=9,r=>r.title='更换题目',
  r=>r.evidence[0].id='S6:E1',r=>r.evidence[0].id='S1:E3',r=>r.evidence[0].quote='伪造原文',
  r=>r.evidence[1].page=6,r=>r.evidence[0].key='wrong',r=>r.evidence[1].doi=b.paper.doi,
  r=>r.evidence.push(r.evidence[0]),r=>r.test='',r=>r.nextStep='见第 12 页。',
  r=>r.innovation.score=5.1,r=>r.potential.score=0,r=>r.difficulty.score='3',
  r=>r.potential.reason='本文有九成录用概率，约为90%。',r=>r.potential.reason='必定发表。',
  r=>r.recommendation='这篇稿件有十成把握被接收。',
  r=>r.risk='请参阅 10.6666/fake',r=>r.baseline='参照 Smith (2010)。',r=>r.method='参考 [S1:E1]。'
]){
  let count=0
  const result=await assessTopics({...one,ask:mock(()=>{
    count++
    const r=row()
    mutate(r)
    return [r]
  })})
  assert.equal(count,2)
  assert.equal(result.ideas[0].evaluation,null)
}
for(const answer of ['broken JSON',[row(),row()],[]]){
  const report=await assessTopics({...one,ask:mock((_,n)=>n===1?answer:[row()])})
  assert.equal(report.ideas[0].evaluation.total,3.7)
}
{
  const r=await assessTopics({...one,ask:mock((_,n)=>{
    assert.equal(n,1)
    return [{originalIndex:0,pendingReason:'缺证'}]
  })})
  assert.equal(r.ideas[0].evaluation,null)
}
{
  const report=await assessTopics({...one,ask:mock((data,n)=>{
    if(n===1)return [{...row(),overlap:'equivalent',evidence:[{id:'S9:E1',reason:'缺失的原文。'}]}]
    assert.equal(data.repair[0].maximumInnovationAndPotential,1)
    return [{...row(0,5,2,5),overlap:'distinct'}]
  })})
  assert.equal(report.ideas[0].evaluation.innovation.score,1)
  assert.equal(report.ideas[0].evaluation.potential.score,1)
}

// All studies stay represented under the request budget. An existing but
// intentionally omitted quote is not an eligible model locator.
{
  const long=sources.map((_,i)=>study(i+1,400))
  const report=await assessTopics({...one,sources:long,ask:mock(data=>{
    assert.ok(data.sources.every(s=>s.evidence.length>0&&s.evidence.length<399))
    assert.ok(data.sources.every(s=>s.evidence.some(e=>e.page===400)))
    const omitted=long[0].reading.evidence.find((e,i)=>e.kind!=='参考文献'&&
      !data.sources[0].evidence.some(x=>x.id==='S1:E'+(i+1)))
    assert.ok(omitted)
    return [{...row(),evidence:[{id:'S1:E'+omitted.page,reason:'模型没有看过。'},evidence()[1]]}]
  })})
  assert.equal(report.ideas[0].evaluation,null)
  assert.match(report.warnings.join(''),/超过请求容量/)
}

// Transport failure and user cancellation never trigger validation retries.
{
  let n=0
  await assert.rejects(assessTopics({...one,ask:()=>async()=>{n++;throw Error('offline')}}),/offline/)
  assert.equal(n,1)
  let stopped=false
  await assert.rejects(assessTopics({...one,check:()=>{if(stopped)throw Error('cancelled')},
    ask:mock((_,count)=>{assert.equal(count,1);stopped=true;return 'bad'})}),/cancelled/)
  await assert.rejects(assessTopics({...one,check:()=>{throw Error('cancelled')},ask:never}),/cancelled/)
}
console.log('Topic ranking passed. All excerpts and model responses were synthetic.')
