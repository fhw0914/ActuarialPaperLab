// Offline cycle tests. Synthetic records refer to real UTF-16 spans on the
// in-memory shelf. Only the three potentially paid operations are simulated.
import assert from 'node:assert/strict'
import {exploreRounds} from '../topic-cycle.js'
import {isCurrentReading} from '../topic-reading.js'
import {trailView,trailMarkdown} from '../topic-trail.js'

const topic='养老金互助中的分组缴费与预算约束'
const papers=Array.from({length:18},(_,i)=>({
  doi:'10.8765/pension.'+i,title:'Pension pooling under constraint '+i,
  journal:['IME','ASTIN','NAAJ','SAJ'][i%4],authors:['Synthetic Author'],date:'2024-01-01'}))
const ids=indexes=>indexes.map(i=>papers[i].doi)
const range=(n,start=0)=>Array.from({length:n},(_,i)=>i+start)
const quote=(paper,page)=>page===1?'A pension pool is subject to '+paper.title+'.':
  'Joint survival may be dependent under '+paper.title+'.'
function copy(paper,edition=1){
  const prefix='📑 第 '+edition+' 版　'
  const evidence=[1,2].map(page=>({page,paragraph:1,kind:'假设',note:'互助池的预算假设。',
    start:prefix.length,end:prefix.length+quote(paper,page).length,quote:quote(paper,page)}))
  return {paper,doi:paper.doi,origin:'合成样本',pages:evidence.map(x=>prefix+x.quote+' End.'),
    reading:{key:paper.doi+'@'+edition,doi:paper.doi,pageCount:2,segmentCount:1,summary:'两页均已核对。',evidence}}
}
const question=n=>'养老金池如何同时满足第 '+n+' 组的预算约束？'
const idea=n=>({title:'第 '+n+' 组的养老金安排',question:question(n),baseline:'统一缴费。',
  delta:'改用分组缴费。',method:'枚举生存状态。',risk:'预算可能不可行。',test:'检验全体生存时的边界。',dois:ids([0,1])})
const grade=score=>({score,reason:'分组改变可行合同集合。'})

function fixture(plan){
  const lookup=new Map(papers.map(p=>[p.doi,{...p}]))
  const shelf=new Map(papers.map(p=>[p.doi,copy(p)]))
  const get=i=>shelf.get(papers[i].doi)
  const replace=i=>shelf.set(papers[i].doi,copy(papers[i],2))
  const cite=(i,j=0)=>{
    const {doi,reading:{evidence,key}}=get(i)
    const {page,start,end,quote}=evidence[j]
    return {doi,key,page,start,end,quote,reason:'原文列出了预算假设。'}
  }
  const calls=[],requests=[],rounds=[],checks=[],progress=[],controller=new AbortController()
  const engine={
    run:async input=>{
      const stage=plan[requests.length]
      assert.ok(stage,'unexpected additional exploration round')
      requests.push(input);calls.push('run')
      input.progress('模拟精读',3)
      input.checkpoint({summary:'暂存本轮初筛。'})
      stage.before?.()
      const use=stage.use??range(stage.count??6)
      const records=use.map(i=>({paper:lookup.get(papers[i].doi),scope:'full',reason:'本轮已核实'}))
      const read=use.map(i=>{
        const {doi,reading,origin}=get(i)
        assert.ok(isCurrentReading(shelf,doi,reading.key))
        return {doi,key:reading.key,origin,pages:2,count:2,reused:input.seen.includes(doi)}
      })
      const ideas=(stage.empty?[]:stage.ideas||input.initial?.ideas||[idea(1)]).map((item,index)=>{
        const [innovation,potential]=stage.scores?.[index]||[4,4]
        const evaluation=stage.unrated?null:{innovation:grade(innovation),difficulty:grade(3),potential:grade(potential),
          recommendation:'先检验预算可行性。',nextStep:'构造边界条件。',total:3.8,rank:index+1,
          evidence:use.length>=2?[cite(use[0]),cite(use.at(-1),1)]:[]}
        return {...item,originalIndex:index,evaluation}
      })
      const report={records,summary:'核对状态约束。',total:records.length,ideas,
        terms:['pension','budget','survival','pooling'],warnings:[],
        fullText:{limit:input.limit,read,skipped:(stage.skipped||[]).map(i=>({doi:papers[i].doi,reason:'缺少全文'}))}}
      stage.after?.(report)
      return report
    },
    audit:async({report,sources})=>{
      calls.push('audit')
      const stage=plan[requests.length-1]
      assert.equal(report.fullText.read.length,sources.length)
      const rows=report.ideas.map((item,index)=>({index,verdict:stage.verdict||'pass',
        reason:'检验逐状态预算约束。',claim:'各组领取额必须满足逐状态预算。',falsifier:'取相同的两组生存率。',
        evidence:structuredClone(item.evaluation.evidence)}))
      stage.audit?.(rows,report)
      return rows
    },
    revise:async({report,history})=>{
      calls.push('revise')
      assert.ok(report.ideas.length)
      const stage=plan[requests.length]
      assert.ok(stage,'unexpected attempt at a new question')
      const next=stage.repeat?report.ideas.map(x=>({...x,question:' '+x.question+'！'})):
        stage.revised||[idea(history.length+2)]
      stage.revise?.(report,history)
      return {summary:'改为分组预算。',terms:['pension budget'],ideas:next,records:[]}
    }
  }
  const input={topic,lookup,shelf,signal:controller.signal,refs:ids([0]),limit:6,batch:0,
    checkpoint:value=>checks.push(value),onRound:r=>rounds.push(structuredClone(r)),progress:(...args)=>progress.push(args)}
  return {run:(args={})=>exploreRounds({...input,...args},engine),shelf,lookup,controller,replace,get,cite,
    requests,calls,rounds,checks,progress}
}

// First-round approval is always provisional. The second search must add
// a distinct paper and contain a fresh, separately verified assessment.
{
  const t=fixture([{count:6,skipped:[6,8]},{count:8}])
  const result=await t.run()
  const {status,rounds}=result.exploration
  assert.equal(status,'passed')
  assert.deepEqual(t.calls,['run','audit','run','audit'])
  assert.deepEqual(t.requests.map(x=>x.limit),[6,8])
  assert.ok(t.requests.every(x=>x.diversified))
  assert.deepEqual(new Set(t.requests[1].seen),new Set(ids(range(6))))
  assert.ok(!t.requests[1].initial.ideas[0].evaluation)
  assert.deepEqual(rounds.map(r=>r.mode),['initial','verify'])
  assert.deepEqual(rounds.map(r=>r.qualified),[[],[0]])
  assert.deepEqual(rounds[1].added,ids([6,7]))
  assert.equal(t.rounds[0].exploration.status,'paused')
  assert.equal(t.rounds[0].exploration.rounds.length,1)
  assert.equal(t.checks.length,1)
  assert.deepEqual(new Set(t.progress.map(p=>p[2])),new Set([1,2]))
  assert.deepEqual(result.fullText.read.map(x=>x.doi),ids(range(8)))
  assert.deepEqual(result.fullText.skipped.map(x=>x.doi),ids([8]))
  assert.equal(result.records.length,8)
  assert.deepEqual(rounds[1].ideas,result.ideas)
  assert.ok(result.summary.includes(result.ideas[0].title))
  for(const text of [trailView(result),trailMarkdown(result).join('\n')]){
    assert.match(text,/扩检复核/)
    assert.match(text,/至少两刊/)
    assert.match(text,/通过选题门槛/)
  }
}
{
  // Additional papers were inspected; the two closest comparisons can
  // legitimately remain the same even after broadening the search.
  const t=fixture([{}, {count:8,after:r=>{r.ideas[0].evaluation.evidence=[t.cite(0),t.cite(5,1)]}}])
  const {exploration}=await t.run()
  assert.deepEqual(exploration.rounds[1].added,ids([6,7]))
  assert.deepEqual(exploration.rounds[1].audit[0].evidence,exploration.rounds[0].audit[0].evidence)
  assert.equal(exploration.status,'passed')
}

// A pass with unchanged evidence is insufficient. Two fruitless searches
// stop an otherwise unbounded run. A novel question alone cannot pass.
{
  const t=fixture([{count:6},{use:range(6).reverse()},{count:6}])
  const {exploration,fullText}=await t.run()
  assert.equal(exploration.status,'exhausted')
  assert.equal(fullText.read.length,6)
  assert.deepEqual(exploration.rounds.map(r=>r.added.length),[6,0,0])
  assert.ok(exploration.rounds.every(r=>!r.qualified.length))
  assert.deepEqual(t.calls,['run','audit','run','audit','revise','run','audit'])
}

// A successful run stops automatically. Only an explicit subsequent call
// reopens it. The ordered array can differ from both originalIndex and the
// order of the reviews. Retain the two winners and re-index only weak ideas.
{
  const candidates=[idea(21),idea(22),idea(23),idea(24)]
  const names=arr=>arr.map(x=>x.title)
  const t=fixture([
    {ideas:candidates},
    {count:8,after:r=>{
      r.ideas=[3,0,2,1].map((i,pos)=>{
        const item=r.ideas[i]
        item.evaluation.rank=pos+1
        return item
      })
    },audit:rows=>{
      rows.forEach((a,i)=>{
        if(i===0||i===2)a.verdict='revise'
        a.reason='异议涉及 '+[24,21,23,22][i]+' 组。'
      })
      rows.reverse()
    }},
    {count:10,revised:[idea(24),idea(25),idea(26),idea(27)],
      revise:(report,history)=>{
        assert.deepEqual(names(report.ideas),names([idea(24),idea(23)]))
        assert.equal(history.length,1)
        assert.equal(report.audit.length,2)
        for(const row of report.audit){
          assert.equal(row.verdict,'revise')
          assert.equal(row.reason,'异议涉及 '+[24,23][row.index]+' 组。')
          assert.equal(report.ideas[row.index].title,idea([24,23][row.index]).title)
        }
      },
      audit:(rows,r)=>{
        assert.deepEqual(names(r.ideas),names([idea(21),idea(22),idea(25),idea(26)]))
        assert.equal(rows.length,4)
        // Previous qualification cannot override a new counterexample.
        rows[0].verdict=rows[3].verdict='revise'
        rows.reverse()
      }}
  ])
  const prior=await t.run()
  assert.equal(prior.exploration.status,'passed')
  assert.deepEqual(t.calls,['run','audit','run','audit'])
  assert.deepEqual(prior.exploration.rounds[1].qualified,[1,3])
  const snapshot=structuredClone(prior)
  const next=await t.run({prior,batch:1})
  assert.deepEqual(prior,snapshot)
  assert.deepEqual(t.calls,['run','audit','run','audit','revise','run','audit'])
  const round=next.exploration.rounds[2]
  assert.equal(round.mode,'revise')
  assert.deepEqual(round.qualified,[1,2])
  assert.deepEqual(round.added,ids([8,9]))
  assert.ok(next.summary.includes(idea(22).title))
  assert.deepEqual(next.exploration.rounds.slice(0,2),snapshot.exploration.rounds)
  const current=t.requests[2].initial.ideas
  assert.deepEqual(names(current),names([idea(21),idea(22),idea(25),idea(26)]))
  assert.ok(current.every(i=>!('evaluation' in i||'originalIndex' in i||'rank' in i)))
}

// When every question passed there are no weak directions to revise.
// Re-evaluate the whole set with fresh sources and fresh verdicts; all
// answers can still be rejected, and the original record must survive.
{
  const candidates=[idea(41),idea(42),idea(43),idea(44)]
  const t=fixture([{ideas:candidates},{count:8},{count:10,verdict:'revise'}])
  const prior=await t.run()
  assert.deepEqual(prior.exploration.rounds[1].qualified,[0,1,2,3])
  assert.equal(t.requests.length,2)
  const next=await t.run({prior,batch:1})
  assert.deepEqual(t.calls,['run','audit','run','audit','run','audit'])
  assert.deepEqual(t.requests[2].initial.ideas,candidates)
  assert.equal(next.exploration.status,'paused')
  assert.equal(next.exploration.rounds[2].mode,'verify')
  assert.deepEqual(next.exploration.rounds[2].qualified,[])
  assert.deepEqual(next.exploration.rounds[1].qualified,[0,1,2,3])
  assert.deepEqual(prior.exploration.rounds.length,2)
}

// A veto triggers a new question. Only the passing, properly supported
// candidate should be recommended, even if it was ranked second initially.
{
  const t=fixture([{verdict:'revise'},{count:8,ideas:[idea(2),idea(3)],audit:rows=>{
    rows[0].verdict='revise'
    rows.reverse()
  }}])
  const result=await t.run()
  assert.deepEqual(t.calls,['run','audit','revise','run','audit'])
  assert.equal(result.exploration.status,'passed')
  const last=result.exploration.rounds.at(-1)
  assert.equal(last.mode,'revise')
  assert.deepEqual(last.qualified,[1])
  assert.ok(result.summary.includes(idea(3).title))
  assert.ok(!result.summary.includes(idea(2).title))
  assert.match(trailView(result),/调整问题/)
}

// Scores at the threshold can pass. Neither a missing audit nor a forged
// locator nor two excerpts from one study can supply independent support.
for(const alteration of [
  {verdict:'revise'}, {scores:[[3,5]]}, {scores:[[5,3]]}, {unrated:true},
  {audit:rows=>{rows.length=0}}, {audit:rows=>rows.push(structuredClone(rows[0]))},
  {audit:rows=>{rows[0].claim=' '}}, {audit:rows=>{rows[0].falsifier=''}},
  {audit:rows=>{rows[0].evidence[0].key='old key'}},
  {audit:rows=>{rows[0].evidence[0].quote='Different quote.'}},
  {audit:rows=>{rows[0].evidence[0].page=2}},
  {audit:rows=>{rows[0].evidence[0].start++}},
  {audit:rows=>{rows[0].evidence[0].end++}},
  {audit:rows=>{rows[0].evidence[1]=rows[0].evidence[0]}},
  {after:r=>{r.ideas[0].evaluation.evidence[1].start++}},
  {after:r=>{r.ideas[0].evaluation.evidence[0].doi=papers[12].doi}}
]){
  const t=fixture([{}, {count:8,...alteration}])
  const {exploration}=await t.run({batch:1})
  assert.equal(exploration.status,'paused')
  const result=await t.run({prior:t.rounds[0],batch:1})
  assert.equal(result.exploration.status,'paused')
  assert.deepEqual(result.exploration.rounds[1].qualified,[])
  if(alteration.scores||alteration.unrated)assert.equal(t.calls.filter(c=>c==='audit').length,1)
}
{
  const t=fixture([{}, {count:8}])
  for(const [i,p] of [...t.lookup.values()].entries())p.journal=i<4?'ASTIN':'EXT'
  const prior=await t.run({batch:1})
  const result=await t.run({prior,batch:1})
  assert.equal(result.exploration.status,'paused')
  assert.deepEqual(result.exploration.rounds[1].qualified,[])
}

// A batch pauses after the requested number of *new* rounds. Resuming
// must not re-run the first pass, mutate the prior or reuse old scores.
{
  const t=fixture([{count:4},{count:6,verdict:'revise'},{count:8}])
  const first=await t.run({batch:1})
  assert.deepEqual(t.calls,['run'])
  const copy=structuredClone(first)
  const second=await t.run({batch:1,prior:first})
  assert.equal(second.exploration.status,'paused')
  assert.equal(second.exploration.rounds.length,2)
  assert.deepEqual(first,copy)
  const result=await t.run({batch:1,prior:second})
  assert.equal(result.exploration.status,'passed')
  assert.deepEqual(result.exploration.rounds.map(r=>r.round),[1,2,3])
  assert.deepEqual(t.calls,['run','run','audit','revise','run','audit'])
}
{
  const t=fixture(Array.from({length:3},(_,i)=>({count:6+i*2,verdict:'revise'})))
  const r=await t.run({batch:3})
  assert.equal(r.exploration.status,'paused')
  assert.equal(r.exploration.rounds.length,3)
}
{
  const t=fixture([{count:12},{use:[0,11,...range(10,1)]},{use:[0,10,...range(8,2),12,13]}])
  const r=await t.run({limit:12})
  const current=t.requests[2]
  assert.equal(current.seen[0],papers[0].doi)
  assert.equal(current.seen.length,10)
  assert.equal(current.failed.size,2)
  assert.ok([...current.failed].every(d=>!current.seen.includes(d)))
  assert.ok(t.requests.every(r=>r.limit<=12))
  assert.equal(r.fullText.read.length,14)
}

// No papers, too few new papers, repeated empty ideas or a cosmetic
// rewording should all terminate safely without more calls.
for(const plan of [
  [{count:0,empty:true}],
  [{count:4},{count:4}],
  [{empty:true},{count:8,empty:true}],
  [{verdict:'revise'},{repeat:true}]
]){
  const t=fixture(plan)
  const result=await t.run()
  assert.equal(result.exploration.status,'exhausted')
  assert.equal(t.requests.length,plan.at(-1).repeat?1:plan.length)
  assert.ok(!result.exploration.rounds.some(r=>r.qualified.length))
}
for(const args of [{limit:5},{limit:13},{batch:2},{batch:-1}]){
  const t=fixture([])
  await assert.rejects(t.run(args),/设置/)
  assert.deepEqual(t.calls,[])
}

// The first round has only four papers. Counting a duplicate as a sixth
// paper in round two would otherwise produce a pass with five unique DOIs.
{
  const t=fixture([{count:4},{use:[0,1,2,3,3,4]}])
  await assert.rejects(t.run(),/重复|唯一/)
  assert.equal(t.rounds.length,1)
  assert.equal(t.calls.filter(x=>x==='audit').length,0)
}
{
  const t=fixture([{}])
  const prior=await t.run({batch:1})
  await assert.rejects(t.run({prior,topic:'车险费率的年度调整'}),/主题|问题|选题|重新/)
  assert.deepEqual(t.calls,['run','audit'])
}

// Cancellation, account and verification failures are not per-paper
// failures. The last complete round stays resumable without a false pass.
{
  const t=fixture([])
  t.controller.abort()
  await assert.rejects(t.run(),{name:'AbortError'})
  assert.deepEqual(t.calls,[])
}
for(const stage of ['before','audit','revise']){
  const stop=()=>t.controller.abort()
  const t=fixture(stage==='revise'?[{verdict:'revise'},{revise:stop}]:[{[stage]:stop}])
  await assert.rejects(t.run(),{name:'AbortError'})
  assert.equal(t.rounds.length,stage==='revise'?1:0)
  assert.equal(t.calls.at(-1),stage==='before'?'run':stage)
}
{
  const failure=Error('账号额度不足。')
  const t=fixture([{audit:()=>{throw failure}}])
  await assert.rejects(t.run(),err=>err===failure)
  assert.deepEqual(t.rounds,[])
}
for(const mutate of [t=>t.replace(0), t=>t.shelf.delete(papers[0].doi),
  t=>{t.get(0).pages[1]='Edition replaced.'}]){
  const t=fixture([{}])
  const prior=await t.run({batch:1})
  mutate(t)
  await assert.rejects(t.run({prior}),/旧版|变|重新/)
  assert.deepEqual(t.calls,['run','audit'])
}
for(const flag of ['sample','stale']){
  const t=fixture([{}])
  const prior=await t.run({batch:1})
  await assert.rejects(t.run({prior:{...prior,[flag]:true}}),/旧版|重新/)
  assert.equal(t.requests.length,1)
}
for(const stage of ['before','after','audit']){
  const t=fixture([{}, {count:8,[stage]:()=>t.replace(2)}])
  await assert.rejects(t.run(),/更换|变|重新/)
  assert.equal(t.rounds.length,1)
}
{
  const t=fixture([{verdict:'revise'}, {repeat:true,revise:()=>t.replace(3)}])
  await assert.rejects(t.run(),/更换|变|重新/)
  assert.deepEqual(t.calls,['run','audit','revise'])
}
{
  const t=fixture([{}])
  await assert.rejects(t.run({batch:1,onRound:async()=>{t.controller.abort()}}),{name:'AbortError'})
  assert.deepEqual(t.calls,['run','audit'])
}
{
  const t=fixture([{}, {count:8}])
  await assert.rejects(t.run({onRound:async report=>{
    if(report.exploration.status==='passed')t.replace(0)
  }}),/更换|变|重新/)
  assert.deepEqual(t.calls,['run','audit','run','audit'])
}

// Exercise the actual integration too. The cache is synthetic and complete,
// no external services are present. Six, then eight sources must reach both
// independent prompts. Old ratings must never appear in the audit payload.
{
  const {shelf,lookup}=fixture([])
  const initial={terms:['pension pooling','risk sharing'],summary:'检验预算。',total:2,warnings:[],
    records:papers.slice(0,2).map(paper=>({paper,reason:'预算',scope:'title'})),ideas:[idea(1),idea(2)]}
  const calls=[]
  const report=await exploreRounds({topic,shelf,lookup,papers,refs:ids([0]),initial,limit:6,batch:3,register(){},
    ask:stage=>async prompt=>{
      const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      if(stage==='search'){
        calls.push('search')
        return JSON.stringify({selected:data.records.slice(0,15).map(r=>r.id)})
      }
      assert.equal(stage,'propose')
      const evidence=data.sources.slice(0,2).map(s=>({id:s.evidence[0].id,reason:'该约束只涉及固定缴费。'}))
      if(data.ideas[0].index!==undefined){
        calls.push('audit '+data.sources.length)
        assert.doesNotMatch(JSON.stringify(data),/"score"|"evaluation"|"rank"|"total"|"originalIndex"|"qualified"/)
        // Always support the same question, even when the two scores invert.
        const positive=data.ideas.find(i=>i.title===idea(2).title)
        const negative=data.ideas.find(i=>i.title===idea(1).title)
        assert.ok(positive&&negative)
        return JSON.stringify({audit:[{index:negative.index,verdict:'revise',reason:'尚需另一项分组约束的证据。',evidence:[]},
          {index:positive.index,verdict:'pass',comparison:'separated',proofCheck:'credible',
          reason:'分组预算可能约束领取上限。',claim:'假设全体生存，预算必须覆盖每组领取支出。',objection:'原有约束可否分拆为分组预算？',
          gap:'既有统一预算允许跨组补贴。',route:'分别刻画各子集的预算上界。',falsifier:'比较两组在相同生存率下的预算缺口。',evidence}]})
      }
      calls.push('rank '+data.sources.length)
      assert.doesNotMatch(JSON.stringify(data),/"score"|"evaluation"|"rank"|"qualified"/)
      return JSON.stringify({ideas:data.ideas.map(({originalIndex})=>({
        originalIndex,overlap:'partial',innovation:grade(originalIndex===1?5:4),difficulty:grade(3),
        potential:grade(4),recommendation:'先核对模型约束。',nextStep:'构造两组算例。',baseline:'全体采用统一预算。',
        method:'分组列出预算约束。',risk:'可行域可能为空。',test:'检验全体生存时的边界。',delta:'分别核算年龄组预算。',evidence}))})
    }})
  assert.deepEqual(calls,['search','rank 6','audit 6','search','rank 8','audit 8'])
  assert.equal(report.exploration.status,'passed')
  assert.deepEqual(report.exploration.rounds.map(r=>r.added.length),[6,2])
  assert.deepEqual(report.exploration.rounds.map(r=>r.qualified),[[],[1]])
  assert.deepEqual(report.exploration.rounds.map(r=>r.audit.find(a=>a.verdict==='pass').index),[0,1])
  for(const round of report.exploration.rounds){
    const accepted=round.audit.find(a=>a.verdict==='pass')
    assert.equal(round.ideas[accepted.index].title,idea(2).title)
    assert.equal(accepted.evidence.length,2)
    for(const ref of accepted.evidence){
      const item=shelf.get(ref.doi)
      assert.equal(item.reading.key,ref.key)
      assert.equal(item.pages[ref.page-1].slice(ref.start,ref.end),ref.quote)
    }
  }
}

console.log('Topic cycle passed: verified pension sources, stop rules, independent challenges, pauses, resumes and version checks.')
