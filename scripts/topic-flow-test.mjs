// Offline integration. All four production stages run against synthetic
// bibliography, model replies, local pages and a memory-backed shelf.
import assert from 'node:assert/strict'
import {fullExploration,outdated,asUnverified} from '../topic-flow.js'
import {indexPapers} from '../library.js'

const papers=indexPapers(['Reinsurance with a premium budget','Reinsurance with full loss observations'].map((title,i)=>
  ({title,doi:'10.4321/flow.'+i,authors:['Test Author'],journal:i?'ASTIN':'IME',date:'2024-02-01'})))
const [a,b]=papers
const ids=papers.map(p=>p.doi)
const short={baseline:'核对损失可以完整观测时的保费限制。',method:'在有限状态列出合同约束。',
  test:'以所有损失相同为边界检验。',risk:'信息约束可能已隐含在原有模型中。'}
function proposals({records},empty){
  const ids=records.map(r=>r.id)
  return {summary:empty?'还需核对信息时点。':'比较再保合同的观测条件。',
    records:records.map(({id})=>({id,reason:'核对损失观测时点和保费约束。'})),
    ideas:empty?[]:[
      {...short,ids,title:'逐状态预算',question:'预算按状态约束是否可行？',delta:'把平均预算改成逐状态预算。'},
      {...short,ids,title:'延迟观测',question:'观测延迟时合同是否可达？',delta:'把即时信息改成延迟信息。'}]}
}
function ratings({ideas,sources},oneSource){
  const score=n=>({score:n,reason:'待核实可行域是否因信息限制严格缩小。'})
  return {ideas:ideas.map(({originalIndex:i})=>({...short,originalIndex:i,overlap:'partial',
    delta:i?'仅观察上一期赔款。':'预算须在每个状态分别满足。',innovation:score(i?4:3),difficulty:score(3),
    potential:score(3),recommendation:'先验证合同集合是否严格收缩。',nextStep:'构造两个赔款状态。',evidence:
    sources.map((s,k)=>({id:(oneSource?sources[0]:s).evidence[k].id,reason:'原文说明预算或观测条件。'}))}))}
}
const parse=prompt=>JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
const summary='逐页核对了模型的预算约束与观测条件。'
const firstStages=['search','bibliography','screen']
function fixture({empty=false,stillEmpty=false,oneSource=false,invalid=false}={}){
  const shelf=new Map(papers.map((paper,i)=>[paper.doi,{paper,doi:paper.doi,origin:'本机合成样本',
    pages:['The premium for portfolio '+i+' must remain below a fixed budget. PRIVATE PAGE TAIL',
      'The aggregate loss in portfolio '+i+' is observed before settlement. PRIVATE PAGE TAIL']}]))
  const calls=[],progress=[],checkpoints=[],controller=new AbortController()
  const io={limit:2,topic:'再保险的保费预算与损失观测',excerpt:'UNVERIFIED FRAGMENT',
    refs:[a.doi],references:[a],papers,lookup:new Map(papers.map(p=>[p.doi,p])),shelf,oa:{},
    signal:controller.signal,check:()=>controller.signal.throwIfAborted(),
    progress:(msg,n)=>progress.push(n),
    checkpoint:record=>checkpoints.push(structuredClone(record)),
    register:rows=>assert.deepEqual(rows,[]),
    update:async(doi,item)=>shelf.set(doi,structuredClone(item)),
    literature:async(terms,dois,signal)=>{
      calls.push('bibliography')
      assert.equal(signal,controller.signal)
      assert.doesNotMatch(JSON.stringify([terms,dois]),/UNVERIFIED|PRIVATE/)
      return {records:papers.map(p=>({...p,scope:'abstract',note:'ABSTRACT ONLY'}))}
    },
    ask:stage=>async prompt=>{
      const data=parse(prompt)
      if(stage==='search'){
        calls.push('search')
        return JSON.stringify({terms:['reinsurance'],selected:data.titles.map(t=>t.id)})
      }
      if(stage==='read'){
        calls.push('read '+data.paper.doi)
        assert.doesNotMatch(prompt,/UNVERIFIED|ABSTRACT ONLY/)
        return JSON.stringify({summary,evidence:data.pages.map(({page,text})=>({page,kind:'假设',note:'核对约束。',
          quote:invalid&&data.paper.doi===b.doi?'An invented claim that cannot be located.':text.split(' PRIVATE')[0]}))})
      }
      assert.equal(stage,'propose')
      assert.doesNotMatch(prompt,/PRIVATE PAGE TAIL/)
      if(data.sources){
        calls.push('rate')
        assert.equal(data.sources.length,2)
        assert.doesNotMatch(prompt,/ABSTRACT ONLY|UNVERIFIED FRAGMENT/)
        return JSON.stringify(ratings(data,oneSource))
      }
      const fallback=!data.terms
      calls.push(fallback?'reconsider':'screen')
      assert.equal(data.records.length,2)
      if(fallback)assert.ok(data.records.every(r=>r.scope==='reading'&&r.note===summary))
      return JSON.stringify(proposals(data,fallback?stillEmpty:empty))
    }}
  return {io,shelf,calls,progress,checkpoints,controller,run:extra=>fullExploration({...io,...extra})}
}
const readBoth=ids.map(d=>'read '+d)
const throughRead=[...firstStages,...readBoth]

// Search -> shortlist -> verified reading -> comparison. Check locators
// against saved pages, not a model's restatement, then resume the shortlist.
{
  const t=fixture()
  const report=await t.run()
  assert.deepEqual(t.calls,[...throughRead,'rate'])
  assert.deepEqual([...new Set(t.progress)],[1,2,3,4])
  assert.equal(outdated(report,t.shelf),false)
  assert.deepEqual(report.fullText.read.map(r=>r.doi),ids)
  assert.ok(report.fullText.read.every(r=>!r.reused&&r.pages===2&&r.count===2&&r.key))
  assert.ok(report.records.every(r=>r.scope==='full'&&r.note===summary))
  assert.ok(t.checkpoints.at(-1).ideas.every(x=>x.evaluation===null))
  assert.deepEqual(report.ideas.map(i=>i.originalIndex),[1,0])
  assert.deepEqual(report.ideas.map(i=>i.evaluation.total),[3.5,3])
  for(const idea of report.ideas){
    const evidence=idea.evaluation.evidence
    assert.deepEqual(evidence.map(e=>e.doi),ids)
    for(const {doi,page,start,end,key,quote} of evidence){
      assert.equal(t.shelf.get(doi).reading.key,key)
      assert.equal(t.shelf.get(doi).pages[page-1].slice(start,end),quote)
    }
  }
  assert.doesNotMatch(JSON.stringify([report,t.checkpoints]),/PRIVATE PAGE TAIL/)
  t.calls.length=0
  const again=await t.run({initial:t.checkpoints[1]})
  assert.deepEqual(t.calls,['rate'])
  assert.ok(again.fullText.read.every(r=>r.reused))
  assert.deepEqual(again.fullText.read.map(r=>r.key),report.fullText.read.map(r=>r.key))
  const copy=structuredClone(t.shelf.get(b.doi))
  for(const mutate of [
    ()=>{t.shelf.get(b.doi).reading.key='different edition'},
    ()=>{t.shelf.get(b.doi).pages[1]='Corrected version'},
    ()=>{t.shelf.delete(b.doi)}
  ]){
    mutate()
    assert.equal(outdated(report,t.shelf),true)
    t.shelf.set(b.doi,structuredClone(copy))
    assert.equal(outdated(report,t.shelf),false)
  }
  const pending=asUnverified(report)
  assert.equal(pending.stale,true)
  assert.ok(pending.ideas.every(x=>x.evaluation===null&&x.pendingReason))
  assert.deepEqual(pending.ideas.map(x=>x.originalIndex),[0,1])
  assert.ok(report.ideas.every(x=>x.evaluation))
}

// Neither an abstract nor a failed quotation can complete the second source.
// Even two genuine readings cannot support a score citing only one paper.
for(const n of [0,1]){
  const t=fixture()
  for(const d of ids.slice(n))t.shelf.delete(d)
  const report=await t.run()
  assert.deepEqual(t.calls,[...firstStages,...readBoth.slice(0,n)])
  assert.equal(report.fullText.read.length,n)
  assert.equal(report.fullText.skipped.length,2-n)
  assert.equal(report.records.filter(r=>r.scope==='full').length,n)
  assert.equal(report.ideas.length,2)
  assert.ok(report.ideas.every(i=>i.evaluation===null&&i.pendingReason))
}
{
  const t=fixture({invalid:true})
  const report=await t.run()
  assert.deepEqual(t.calls,[...throughRead,readBoth[1]])
  assert.deepEqual(report.fullText.read.map(r=>r.doi),[a.doi])
  assert.equal(report.fullText.skipped[0].doi,b.doi)
  assert.ok(report.ideas.every(i=>i.evaluation===null))
}
{
  const t=fixture({oneSource:true})
  const report=await t.run()
  assert.deepEqual(t.calls,[...throughRead,'rate'])
  assert.ok(report.ideas.every(i=>i.evaluation===null&&i.pendingReason))
}

// A single reconsideration uses the verified summaries. If no question can
// be formulated or only one paper is present, no ranking call is allowed.
for(const stillEmpty of [false,true]){
  const t=fixture({empty:true,stillEmpty})
  const report=await t.run()
  assert.deepEqual(t.calls,[...throughRead,'reconsider',...(stillEmpty?[]:['rate'])])
  assert.equal(report.ideas.length,stillEmpty?0:2)
  if(stillEmpty)assert.match(report.summary,/信息时点/)
  else assert.ok(report.ideas.every(i=>i.evaluation?.evidence.length===2))
}
{
  const t=fixture({empty:true})
  t.shelf.delete(b.doi)
  const report=await t.run()
  assert.deepEqual(t.calls,[...firstStages,readBoth[0]])
  assert.deepEqual(report.ideas,[])
}

// Cancellation and replacement during an awaited reply must invalidate
// even well-formed output. A stopped run can still reuse completed papers.
{
  const t=fixture()
  await assert.rejects(t.run({limit:1}),/2–12/)
  t.controller.abort()
  await assert.rejects(t.run(),{name:'AbortError'})
  assert.deepEqual(t.calls,[])
}
{
  const t=fixture(),stopped=Error('已停止后续步骤。')
  let halted=false
  await assert.rejects(t.run({
    checkpoint:value=>{if(value.fullText)halted=true},
    check:()=>{if(halted)throw stopped}
  }),err=>err===stopped)
  assert.deepEqual(t.calls,throughRead)
  assert.ok(ids.every(d=>t.shelf.get(d).reading.key))
}
for(const stopAt of ['search','screen',readBoth[1],'reconsider','rate']){
  const t=fixture({empty:stopAt==='reconsider'})
  await assert.rejects(t.run({ask:stage=>async prompt=>{
    const answer=await t.io.ask(stage)(prompt)
    if(t.calls.at(-1)===stopAt)t.controller.abort()
    return answer
  }}),{name:'AbortError'})
  assert.equal(t.calls.at(-1),stopAt)
  if(stopAt===readBoth[1]){
    assert.ok(t.shelf.get(a.doi).reading.key)
    assert.equal(t.shelf.get(b.doi).reading,undefined)
    t.calls.length=0
    const next=await t.run({initial:t.checkpoints.at(-1),signal:new AbortController().signal,check:()=>{}})
    assert.deepEqual(t.calls,[readBoth[1],'rate'])
    assert.deepEqual(next.fullText.read.map(r=>r.reused),[true,false])
  }
}
for(const changeAt of ['reconsider','rate']){
  const t=fixture({empty:changeAt==='reconsider'})
  await assert.rejects(t.run({ask:stage=>async prompt=>{
    const answer=await t.io.ask(stage)(prompt)
    if(t.calls.at(-1)===changeAt)t.shelf.get(a.doi).reading.key='replacement'
    return answer
  }}),/变化|替换/)
  assert.equal(t.calls.at(-1),changeAt)
}
console.log('Topic flow passed: full offline screening, evidence gates, reuse, reconsideration, cancellation and stale editions.')
