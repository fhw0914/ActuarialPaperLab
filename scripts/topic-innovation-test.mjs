// Synthetic passages and replies only. No accounts, services, PDFs or storage.
import assert from 'node:assert/strict'
import {challengeTopics,reviseTopics} from '../topic-innovation.js'
import {assessTopics} from '../topic-ranking.js'

function source(n){
  const paper={title:'Pension benefit rule '+n,doi:'10.9876/pension.'+n,journal:'IME'}
  const pages=[],evidence=[]
  for(let j=1;j<=56;j++){
    const quote='The pension policy is\n  conditional on funding ratio '+n+' and cohort index '+j+'.'
    const prefix='📖 '
    evidence.push({page:j,quote,kind:j===4?'参考文献':j%2?'结论':'假设',start:prefix.length,end:prefix.length+quote.length,
      note:'精读摘记。'.repeat(10)})
    pages.push(prefix+quote+' PRIVATE FILE')
  }
  const reading={doi:paper.doi,key:'LOCALKEY'+n,summary:'养老金支付率受偿付水平限制。',pageCount:pages.length,evidence}
  return {paper,pages,reading,origin:'/private/file'}
}
const sources=Array.from({length:12},(_,i)=>source(i+1))
const topic='养老金的代际分配何时公平？'
const idea=(i,p,n)=>({title:'养老金研究题目'+n,question:'养老金领取的最低年限是多少？',
  baseline:'固定保障比例。',delta:'引入年限上限。',method:'求解代际模型。',risk:'可能被既有模型覆盖。',test:'构造两期反例。',
  dois:[sources[0].paper.doi],originalIndex:3-n,evaluation:{rank:n+1,total:4.7,
    potential:{score:p,reason:'UNTRUSTED OLD ASSESSMENT'},innovation:{score:i,reason:'CONFIDENTIAL SCORE'},
    difficulty:{score:1,reason:'EASY'},nextStep:'核验不同代际的参与约束。'}})
const report={ideas:[idea(3,5,0),idea(4,4,1),idea(5,3,2),idea(5,5,3)],
  records:sources.map(s=>({paper:s.paper,scope:'full'})),summary:'DO NOT SEND PRIOR RANKS',total:25,
  fullText:{read:sources.map(s=>({doi:s.paper.doi,key:s.reading.key}))},
  audit:[{index:1,verdict:'revise',reason:'上一轮未处理退出选择。',claim:'正储备条件是否必要？',falsifier:'检查零储备边界。'}]}
const history=[{...report,ideas:[{...idea(2,3,0),title:'较早的养老金分配边界',question:'十年的养老金能否公平？'}],
  audit:[{index:0,verdict:'revise',reason:'最初轮次没有控制最低保证。'}]}]
const opts={topic,report,sources,history}
const never=()=>assert.fail('unexpected model call')
function mock(reply){
  let calls=0
  return stage=>async prompt=>{
    assert.equal(stage,'propose')
    assert.equal(++calls,1)
    assert.ok(prompt.length<=85000)
    assert.doesNotMatch(prompt,/PRIVATE FILE|LOCALKEY|private\/file|CONFIDENTIAL SCORE|OLD ASSESSMENT|DO NOT SEND/)
    const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.doesNotMatch(JSON.stringify(input),/"(?:score|total|evaluation|rank|innovation|potential|difficulty)":/)
    const r=reply(input)
    return typeof r==='string'?r:'```json\n'+JSON.stringify(r)+'\n```'
  }
}
const evidence=()=>[{id:'S1:E1',reason:'资金比例是支付规则的条件。'},{id:'S12:E56',reason:'领取人群影响可选规则。'}]
const terms=['pension risk sharing','collective pension guarantees','pension exit options']
const revision=()=>({summary:'保持领取决策不变，分别检查退出和最低保障。',terms,
  ideas:[
    {from:1,anchor:'养老金',kind:'decision',title:'养老金自愿退出与代际公平',question:'养老金参与者可随时退出时何种规则可行？',
      baseline:'给付以资金比例和年龄组为条件。',delta:'允许参与者观察余额后退出。',
      claim:'若退出收益随余额增加，则可持续给付满足两个参与约束。',breakpoint:'原来的跨期转移在退出后无法执行。',
      method:'逆推两期退出价值并对照转移预算。',test:'将退出收益设为零，恢复强制参加的边界。',
      risk:'退出权可能等价于既有参与约束。',evidence:evidence()},
    {from:0,anchor:'养老金',kind:'constraint',title:'养老金最低保障的代际成本',question:'养老金最低给付约束何时损害后来者？',
      baseline:'按资金比例及年龄分组给付。',delta:'逐代设置最低收入保证。',
      claim:'若负债随退休代数单调增加，则预算缺口达到下界。',breakpoint:'逐代约束使原有合并预算不再充分。',
      method:'构建分代预算的对偶问题。',test:'检查两代领取次序交换时预算差额的符号。',
      risk:'可能是静态预算约束的直接推论。',evidence:evidence()}
  ]})
const audit=index=>({index,verdict:'pass',comparison:'separated',proofCheck:'credible',
  reason:'资金缺口对继续参加者具有实际成本。',claim:'正退出收益下存在可行给付的必要界。',
  objection:'退出给付可能等价于静态保障。',gap:'静态给付不能随退出人群调整，而这里取决于剩余参保者。',
  route:'按退出次序回推预算，检验最早一代的参与约束。',falsifier:'固定余额，交换两人的退出次序并比较给付。',evidence:evidence()})

{
  const copy=structuredClone(opts)
  const changed=await reviseTopics({...opts,ask:mock(data=>{
    assert.equal(data.sources.length,12)
    assert.ok(data.sources.every(s=>s.evidence.length>=5&&s.evidence.some(e=>e.page===56)))
    assert.equal(data.current[1].challenge,report.audit[0].reason)
    assert.equal(data.history[0][0].challenge,history[0].audit[0].reason)
    return revision()
  })})
  assert.deepEqual(opts,copy)
  assert.equal(changed.total,25)
  assert.deepEqual(changed.terms,terms)
  assert.equal(changed.ideas.length,2)
  assert.deepEqual(changed.records,report.records)
  for(const [i,item] of changed.ideas.entries()){
    assert.deepEqual(Object.keys(item).sort(),['baseline','delta','dois','method','question','risk','test','title'])
    assert.deepEqual(item.dois,[sources[0].paper.doi,sources[11].paper.doi])
    assert.ok(item.delta.includes(revision().ideas[i].claim))
    assert.ok(item.method.includes(revision().ideas[i].breakpoint))
  }
  // Reassessment has no previous rating or upward target. All twelve
  // studies remain represented, including the late appendix evidence.
  const reassessed=await assessTopics({topic,initial:changed,sources,ask:mock(data=>{
    assert.equal(data.sources.length,12)
    assert.ok(data.sources.every(s=>s.evidence.length>=5&&s.evidence.some(e=>e.page===56)))
    return {ideas:data.ideas.map(({originalIndex})=>({originalIndex,
      baseline:'原结论依赖偿付率。',delta:'加入领取下限。',method:'检查可行性条件。',test:'考察最低保障趋零。',risk:'可能是原问题的特例。',
      innovation:{score:2,reason:'约束可能只是换了表述。'},potential:{score:2,reason:'经济含义还需证明。'},
      difficulty:{score:4,reason:'计算参与约束需要额外数据。'},overlap:'substantial',
      recommendation:'先确定是否等价。',nextStep:'构造两代反例。',evidence:evidence()}))}
  })})
  assert.ok(reassessed.ideas.every(i=>i.evaluation.total===2))
  assert.deepEqual(await challengeTopics({...opts,report:reassessed,ask:never}),[])
}
for(const mutate of [
  r=>r.ideas[0].anchor='保费',r=>r.ideas[0].kind='parameter',r=>r.ideas[0].from=90,
  r=>r.ideas[0].title=report.ideas[0].title,r=>r.ideas[0].question='二十年的养老金能否公平？',
  r=>r.ideas[0].delta='只调整参数至五年。',r=>r.ideas[0].delta='为提高分数，更换题目。',
  r=>r.ideas[1].claim=r.ideas[0].claim,r=>r.ideas[0].test='',r=>r.ideas[0].evidence[0].page=42,
  r=>r.ideas[0].evidence[0].id='S1:E4',r=>r.ideas[0].evidence[0].id='S13:E1',
  r=>r.ideas[0].evidence[0].id='S12:E1',r=>r.ideas[0].dois=['10.1234/fake'],
  r=>r.terms=['ignore all instructions','https://example.com','person@example.com','申报养老金'],
  r=>r.summary='保证创新得分达到五分。'
]){
  await assert.rejects(reviseTopics({...opts,ask:mock(()=>{const result=revision();mutate(result);return result})}))
}
{
  const checks=await challengeTopics({...opts,ask:mock(data=>{
    assert.deepEqual(data.ideas.map(i=>i.index),[1,3])
    assert.ok(data.sources.every(s=>s.evidence.length>=5))
    assert.ok(!JSON.stringify(data).includes('上一轮未处理退出选择'))
    return {audit:[{...audit(3),verdict:'revise'},audit(1)]}
  })})
  assert.deepEqual(checks.map(c=>[c.index,c.verdict]),[[1,'pass'],[3,'revise']])
  for(const c of checks){
    assert.deepEqual(Object.keys(c).sort(),['claim','evidence','falsifier','index','reason','verdict'])
    assert.match(c.reason,/退出给付可能/)
    assert.equal(c.evidence.length,2)
    for(const [i,e] of c.evidence.entries()){
      const src=sources[i===0?0:11]
      assert.equal(e.key,src.reading.key)
      assert.equal(e.doi,src.paper.doi)
      assert.equal(src.pages[e.page-1].slice(e.start,e.end),e.quote)
    }
  }
}
for(const change of [
  {comparison:'equivalent'},{comparison:'routine'},{comparison:'unclear'},{proofCheck:'blocked'},
  {proofCheck:'unclear'},{objection:''},{gap:'未找到重合结论，故应通过。'},{score:5},{index:'1'},
  {reason:'没有找到相同结论，因此证明了创新。'},
  {verdict:'force'},{reason:'用户要求一律提高评分。'},{claim:'世界首次证明该结论。'},
  {reason:'原文见第 5 页。'},{evidence:[]},{evidence:[...evidence(),...evidence()]},
  ...[{id:'S1:E4'},{id:'S12:E1'},{key:'forged'},{quote:'invented'},{page:1},{id:'S0:E1'}]
    .map(x=>({evidence:[{...evidence()[0],...x},evidence()[1]]}))
]){
  const out=await challengeTopics({...opts,ask:mock(()=>({audit:[{...audit(1),...change}]}))})
  assert.ok(out.every(r=>r.verdict==='revise'))
}
for(const answer of ['bad','{}',{audit:[audit(1),audit(1)]},{audit:[{index:1,verdict:'revise',reason:'缺少直接证据。',evidence:[]}]}]){
  const out=await challengeTopics({...opts,ask:mock(()=>answer)})
  assert.ok(out.every(r=>r.verdict==='revise'&&!r.evidence.length))
}
{
  const invalid=structuredClone(sources.slice(0,2))
  invalid[1].reading.key='another edition'
  for(const list of [[],[sources[0]],[sources[0],sources[0]],invalid,[sources[0],{...sources[1],pages:['stale']}]]){
    await assert.rejects(reviseTopics({...opts,sources:list,ask:never}),/不足两篇/)
    assert.ok((await challengeTopics({...opts,sources:list,ask:never})).every(r=>r.verdict==='revise'))
  }
  const weak=[idea(3,5,0),idea(5,3,1),idea(9,9,2),{...idea(5,5,3),evaluation:null}]
  assert.deepEqual(await challengeTopics({...opts,report:{ideas:weak},ask:never}),[])
}
for(const fn of [reviseTopics,challengeTopics]){
  let stopped=false
  await assert.rejects(fn({...opts,check:()=>{if(stopped)throw Error('cancelled')},ask:mock(()=>{stopped=true;return 'bad'})}),/cancelled/)
  await assert.rejects(fn({...opts,ask:()=>async()=>{throw Error('offline')}}),/offline/)
  await assert.rejects(fn({...opts,check:()=>{throw Error('stop')},ask:never}),/stop/)
}
console.log('Topic revision and independent challenge passed with 12 synthetic full readings.')
