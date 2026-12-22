// All titles, source identifiers, ratings and counterarguments are synthetic.
import assert from 'node:assert/strict'
import {trailView,trailMarkdown} from '../topic-trail.js'

const records=Array.from({length:6},(_,i)=>({paper:{title:'Pension pool study '+(i+1),doi:'10.4321/fund.'+(i+1)}}))
const ids=records.map(r=>r.paper.doi)
const read=ids.map((doi,i)=>({doi,pages:15+i,origin:'/local/PRIVATE_FILE',key:'PRIVATE_KEY'}))
const ref=i=>({doi:ids[i],page:i+1,reason:'给出第 '+(i+1)+' 种边界的预算假设。',quote:'PRIVATE_QUOTE'})
const idea=(title,innovation=4)=>({title,question:'养老金如何分担长寿风险？',delta:'把统一缴费改成随年龄调整的缴费。',
  baseline:'先核对固定缴费约束。',method:'按生存状态写出现金流。',risk:'可行域可能为空。',test:'检验全体生存的状态。',
  evaluation:{innovation:{score:innovation,reason:'缴费档位改变了约束。'},difficulty:{score:3,reason:'需枚举共同生存状态。'},
    potential:{score:4,reason:'影响年金领取者的收入波动。'},total:4.1,recommendation:'先试两个年龄组。',
    nextStep:'检验边界可达性。',evidence:[ref(0),ref(1)]}})
const audit=(index,verdict='pass')=>({index,verdict,claim:'两组领取者能共享同一预算。',
  reason:verdict==='pass'?'当前对照未覆盖年龄分段。':'既有命题包括这个特例。',
  falsifier:'令两个年龄组的生存率相同。',evidence:[ref(index)]})
const first={round:1,topic:'固定缴费下的养老金互助',terms:['pension pool'],summary:'按年龄拆分约束。',
  fullText:{read:read.slice(0,3)},added:ids.slice(0,3),notes:['还需扩展检索。'],
  ideas:[idea('统一领取',3),{title:'退出补偿',question:'如何计量退出成本？',evaluation:null,pendingReason:'尚缺成本模型。'}],
  audit:[audit(0,'revise')],qualified:[]}
const last={round:2,topic:'分年龄缴费下的养老金互助',terms:['age bands'],summary:'检验预算边界。',
  fullText:{read},added:ids.slice(3),notes:[],ideas:[idea('高分但有反例',5),idea('年龄分组领取')],
  audit:[{...audit(1),evidence:[ref(5)]},audit(0,'revise')],qualified:[1]}
const report={exploration:{rounds:[first,last],status:'passed',reason:'一个方向已达到选题门槛。'},
  sample:true,records,ideas:last.ideas,fullText:last.fullText}
const output=r=>[trailView(r),trailMarkdown(r).join('\n\n')]
const before=structuredClone(report)
for(const absent of [undefined,{}, {exploration:{rounds:[]}}, {...report,stale:true}]){
  assert.equal(trailView(absent),'')
  assert.deepEqual(trailMarkdown(absent),[])
}
{
  const [html,md]=output(report)
  assert.deepEqual(report,before)
  assert.ok(trailMarkdown(report).every(line=>typeof line==='string'&&line.trim()))
  for(const text of [html,md]){
    for(const content of ['公开示例','2 轮','共核实 6 篇全文','通过选题门槛','至少 6 篇','≥ 4','独立反方核查',
      '创新性和证明仍需验证','不代表录用概率','初始问题','调整问题',first.topic,last.topic,
      first.summary,last.summary,'pension pool','age bands','增读 3 篇','还需扩展检索。','尚缺成本模型。',
      '反方建议调整','反方核查通过','两组领取者能共享同一预算。','既有命题包括这个特例。','令两个年龄组的生存率相同。',
      '理论创新 5','研究难度 3','发表潜力 4','推荐分 4.1','需枚举共同生存状态。','年龄分组领取',
      '把统一缴费改成随年龄调整的缴费。','给出第 6 种边界的预算假设。','PDF 第 6 页']){
      assert.ok(text.includes(content),'Missing '+content)
    }
    for(const {paper} of records){
      assert.ok(text.includes(paper.title))
      assert.ok(text.includes('https://doi.org/'+paper.doi))
    }
    assert.doesNotMatch(text,/PRIVATE_|undefined|NaN|null/)
    assert.equal(text.split('达标 · 反方核查通过').length,2)
    assert.ok(text.indexOf('高分但有反例')<text.lastIndexOf('既有命题包括这个特例。'))
    assert.ok(text.indexOf('年龄分组领取')<text.indexOf('达标 · 反方核查通过'))
  }
  assert.deepEqual(Array.from(html.matchAll(/data-topic="([^"]+)"/g),m=>m[1]),
    ['past:0:0','past:0:1','past:1:0','past:1:1'])
  assert.doesNotMatch(html,/aria-pressed="true"|autofocus|<details[^>]* open/)
  assert.equal(html.match(/<details/g).length,html.match(/<\/details>/g).length)
  assert.match(html,/target="_blank" rel="noopener noreferrer"/)
  assert.doesNotMatch(md,/data-topic|<button|<details/)
  assert.ok(md.startsWith('## 选题调整记录'))
}

// A review only applies to its own index. Scores cannot independently
// qualify a topic. Repeated DOIs cannot meet the six-paper requirement.
for(const change of [
  x=>{x.qualified=[]},x=>{x.audit=[]},x=>{x.audit[0].verdict='revise'},
  x=>{x.ideas[1].evaluation.potential.score=3},x=>{x.ideas[1].evaluation.innovation.score=3},
  x=>{x.fullText.read=[...read.slice(0,5),read[0]]}
]){
  const copy=structuredClone(report)
  change(copy.exploration.rounds[1])
  for(const text of output(copy))assert.doesNotMatch(text,/通过选题门槛|达标 · 反方核查通过/)
}
for(const [status,label] of [['paused','已暂停'],['exhausted','暂未达标']]){
  const r={records,exploration:{status,reason:'缺少进一步对照。',rounds:[first]}}
  for(const text of output(r)){
    assert.ok(text.includes(label)&&text.includes(r.exploration.reason))
    assert.doesNotMatch(text,/公开示例|通过选题门槛/)
  }
}
{
  const rows=Array.from({length:6},(_,i)=>({...first,round:i+4,added:[],ideas:i?first.ideas:[]}))
  const r={records,exploration:{status:'paused',rounds:rows}}
  const [html,md]=output(r)
  assert.ok(html.includes('查看前 4 轮记录'))
  assert.ok(html.includes('past:5:1')&&html.includes('past:1:0'))
  assert.equal(html.match(/data-topic="past:/g).length,10)
  for(const text of [html,md]){
    assert.match(text,/本轮未形成可比较的题目/)
    assert.match(text,/继续核查/)
    assert.match(text,/共核实 3 篇全文/)
  }
}

// Public samples and model prose never become raw markup. Ignore unknown
// sources and invalid positions instead of claiming to have verified them.
{
  const copy=structuredClone(report)
  copy.exploration.reason='<script>bad()</script>'
  copy.exploration.rounds[0].topic='[open](javascript:run)'
  copy.exploration.rounds[0].ideas[0].title='"><img src=x>'
  copy.exploration.rounds[0].audit[0].evidence=[
    {doi:ids[0],page:999,reason:'INVALID POSITION'},
    {doi:ids[3],page:2,reason:'FUTURE PAPER'},
    {doi:'javascript:run',page:1,reason:'BAD DOI'}]
  const [html,md]=output(copy)
  for(const text of [html,md])assert.doesNotMatch(text,/<script|<img|href="javascript|INVALID POSITION|FUTURE PAPER|BAD DOI/)
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(!md.includes('[open](javascript:run)'))
}
console.log('Topic trail passed: history, selection indices, gates, pension sample, safe Markdown and DOI links.')
