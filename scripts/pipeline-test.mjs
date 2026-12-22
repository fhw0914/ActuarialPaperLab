// Run with node scripts/pipeline-test.mjs. The IO, research engine and all
// articles are synthetic. No model, account, browser, network or disk writes.
import assert from 'node:assert/strict'
import {createJob, runPipeline, phases} from '../pipeline.js'
import {insertSimulation, experimentPattern} from '../numerical.js'

const topic = 'Claims reserving'
const title = '# Reserving on a changing portfolio'
const draft = title+'\n\nA synthetic draft with an explicit assumption.'
const edit = (body,n) => body+'\n\nVerified revision '+n+'.'
const papers = Array.from({length:8},(_,i) => ({
  doi:'10.1234/test.'+i, title:'Synthetic article '+i, authors:['Author '+i],
  journal:['IME','ASTIN','NAAJ','SAJ'][i%4],date:'2025-01-01'
}))
const ids = papers.map(p => p.doi)
const article = i => ({origin:'Preprint',pages:['First page '+i+'.','Second page '+i+'.']})
const evidence = (doi,pages) => ({
  doi,pageCount:pages.length,summary:'A synthetic observation.',
  evidence:pages.map((quote,i) => ({page:i+1,quote,start:0,end:quote.length,paragraph:1,kind:'假设',note:'Test.'}))
})

function setup({count=5,limit=3,rounds=2,journal='',verdict='advance',missing=[],incomplete=[]}={}) {
  const job = createJob(topic,limit,rounds,journal)
  job.version=4 // Resume legacy jobs with the previous decision rules.
  const log = {calls:[],retrieved:[],snapshots:[],reviewed:[],revised:[],assess:[],drafts:[]}
  const state = {pause:false,quota:'',noIssues:false,shorten:false}
  const io = {
    papers,oa:{},shelf:new Map(),
    check() { if (state.pause) throw new Error('已暂停') },
    save(current,saveDoc) {
      // Simulate persisted checkpoints: earlier snapshots must not change.
      log.snapshots.push({job:structuredClone(current),saveDoc})
    },
    ask:stage=>async prompt=>{
      log.calls.push({stage,prompt})
      if (state.quota===stage) throw new Error('账号额度不足')
      return stage==='search' ? '```json\n{"ok":true}\n```' : 'mocked'
    },
    async retrieve(doi) {
      const i=ids.indexOf(doi)
      log.retrieved.push(i)
      if (missing.includes(i)) throw new Error('无公开版本')
      io.shelf.set(doi,article(i))
    },
    async update(doi,item) { io.shelf.set(doi,item) }
  }
  const engine = {
    async discover(query,index,oa,ask,local) {
      assert.equal(query,topic)
      assert.equal(index,papers)
      assert.deepEqual(local,[...io.shelf.keys()])
      assert.deepEqual(await ask('search'),{ok:true})
      // A repeated ID and an unknown ID must never cause extra downloads.
      const candidates=[...papers.slice(0,count),papers[0],{doi:'10.1234/unknown'}]
      return {terms:['reserving'],matches:papers,candidates}
    },
    async readPaper(p,pages,ask,progress) {
      await ask(p.doi)
      progress(1,1)
      const result=evidence(p.doi,pages)
      if (incomplete.includes(ids.indexOf(p.doi))) result.evidence.pop()
      return result
    },
    async assess(query,sources,nearby,ask) {
      assert.equal(query,topic)
      assert.ok(sources.length>=2)
      assert.ok(sources.every(s=>s.reading.doi===s.paper.doi && s.paper.version==='Preprint'))
      const used=sources.map(s=>s.paper.doi)
      assert.ok(nearby.every(p=>!used.includes(p.doi)))
      log.assess.push(used)
      await ask('novelty')
      return {title:'Test proposition',verdict}
    },
    async manuscript(params,ask) {
      assert.equal(params.assessment.verdict,'advance')
      log.drafts.push(params)
      await ask('draft')
      return draft
    },
    async writePaper(params,ask) {
      const {mode,text,selected}=params
      await ask(mode)
      if (mode==='review') {
        log.reviewed.push(text)
        return state.noIssues ? [] : [{title:'Check '+log.reviewed.length,detail:'Test proof.'}]
      }
      assert.equal(mode,'revise')
      const n=log.reviewed.length
      assert.equal(selected[0].title,'Check '+n)
      assert.equal(log.reviewed.at(-1),text)
      log.revised.push(text)
      return state.shorten ? '# Incomplete' : edit(text,n)
    }
  }
  const run=(current=job)=>runPipeline(current,io,engine)
  const saved=()=>structuredClone(log.snapshots.at(-1).job)
  const calls=stage=>log.calls.filter(c=>c.stage===stage).length
  return {job,io,engine,state,log,run,saved,calls}
}

assert.throws(()=>createJob('   '))
assert.throws(()=>createJob(topic,1,2))
assert.equal(createJob(topic).rounds,0)
assert.equal(createJob(topic,3,0).rounds,0)
assert.throws(()=>createJob(topic,3,-1))
assert.throws(()=>createJob(topic,3,2,'unknown'))
assert.equal(phases.length,7)

{
  // One failed download and a paper with incomplete evidence require two substitutes.
  const {run,log,io,calls}=setup({missing:[0],incomplete:[1],journal:'NAAJ'})
  const local=article(2)
  local.reading={...evidence(ids[2],local.pages),key:'already-read'}
  io.shelf.set(ids[2],local)
  const job=await run()
  assert.equal(job.status,'done')
  assert.equal(job.step,phases.length-1)
  assert.equal(job.completed,2)
  assert.deepEqual(log.retrieved,[0,1,3,4])
  assert.equal(calls('read'),3)
  assert.deepEqual(job.skipped.map(s=>s.doi),ids.slice(0,2))
  assert.deepEqual(job.read.map(r=>r.doi),ids.slice(2,5))
  assert.deepEqual(log.assess,[ids.slice(2,5)])
  assert.equal(log.drafts[0].journal,'NAAJ')
  assert.deepEqual(job.doc.requiredRefs,ids.slice(2,5))
  const first=edit(draft,1), second=edit(first,2)
  assert.deepEqual(log.reviewed,[draft,first])
  assert.deepEqual(log.revised,[draft,first])
  assert.deepEqual(job.doc.versions.map(v=>v.body),[draft,first,second])
  assert.deepEqual(job.doc.versions.slice(0,2).map(v=>v.report[0].title),['Check 1','Check 2'])
  assert.equal(job.doc.body,second)
  assert.equal(job.doc.round,2)
  const writes=log.snapshots.filter(s=>s.saveDoc).map(s=>s.job)
  assert.deepEqual(writes.map(s=>s.doc.body),[draft,draft,first,first,second])
  assert.deepEqual(writes.map(s=>!!s.pending),[false,true,false,true,false])
  assert.ok(writes.every(s=>s.doc.time===s.savedAt))
  const before=log.calls.length
  await run(job)
  assert.equal(log.calls.length,before,'finished job reran')
}

for (const opts of [{count:1},{count:3,missing:[0],incomplete:[1]},{verdict:'hold'}]) {
  const {run,log,calls}=setup(opts)
  const job=await run()
  assert.equal(job.status,'hold')
  assert.equal(log.assess.length,opts.verdict?1:0)
  assert.equal(job.doc,undefined)
  assert.equal(calls('draft'),0)
  const before=log.calls.length
  await run(job)
  assert.equal(log.calls.length,before)
}

{
  const {io,run,job,log}=setup()
  io.ask=()=>async()=>'{invalid reply'
  await assert.rejects(run(),/检索结果格式/)
  assert.ok(!job.searched)
  assert.deepEqual(log.retrieved,[])
}

{
  const {io,run,job,calls}=setup()
  io.retrieve=async()=>{throw new Error('本机服务未登录')}
  await assert.rejects(run(),/未登录/)
  assert.equal(job.skipped.length,0)
  assert.equal(calls('read'),0)
}

{
  const {state,run,saved,calls,log}=setup({limit:2})
  state.quota='propose'
  await assert.rejects(run(),/额度不足/)
  const copy=saved()
  assert.equal(copy.read.length,2)
  state.quota=''
  const result=await run(copy)
  assert.equal(calls('read'),2,'resumed work should reuse verified sources')
  assert.deepEqual(log.retrieved,[0,1])
  assert.equal(result.doc.journal,papers[0].journal)
  assert.equal(result.doc.refs.length,2)
}

{
  // Pause immediately after persisting a review, then reconstruct the job from storage.
  const {io,state,run,saved,calls,log}=setup()
  const save=io.save
  io.save=(job,doc)=>{
    save(job,doc)
    if (job.pending && !job.completed) state.pause=true
  }
  await assert.rejects(run(),/暂停/)
  const copy=saved()
  assert.ok(copy.pending)
  assert.equal(copy.doc.versions.length,1)
  assert.equal(calls('revise'),0)
  state.pause=false
  io.save=save
  const resumed=await run(copy)
  assert.equal(resumed.status,'done')
  assert.equal(calls('search'),1)
  assert.equal(calls('propose'),1)
  assert.equal(calls('draft'),1)
  assert.deepEqual(log.reviewed,[draft,edit(draft,1)])
  assert.equal(resumed.doc.body,edit(edit(draft,1),2))
}

for (const stage of ['search','read','propose','draft','review','revise']) {
  const {state,run,saved,calls}=setup()
  state.quota=stage
  await assert.rejects(run(),/额度不足/)
  const copy=saved()
  assert.deepEqual(copy.skipped,[],'quota must not be reported as a bad PDF')
  if (stage==='revise') {
    assert.equal(copy.pending,true)
    assert.equal(copy.doc.body,draft)
  }
  state.quota=''
  const resumed=await run(copy)
  assert.equal(resumed.status,'done')
  assert.equal(calls('review'),stage==='review'?3:2)
  assert.equal(calls('draft'),stage==='draft'?2:1)
  assert.equal(calls('search'),stage==='search'?2:1)
}

{
  const {state,run,saved,log,io}=setup()
  state.quota='revise'
  await assert.rejects(run(),/额度不足/)
  state.quota=''
  const before=log.calls.length
  for (const mutate of [
    j=>{j.doc.body='Manual edits'},
    j=>{j.doc.time++},
    j=>{delete j.doc}
  ]) {
    const copy=saved()
    mutate(copy)
    const original=structuredClone(copy.doc)
    await assert.rejects(run(copy),/修改|删除/)
    assert.deepEqual(copy.doc,original)
  }
  for (const change of [
    item=>{item.reading.key='replacement'},
    item=>{item.pages[0]='changed text'},
    item=>{item.reading.evidence.pop()},
    item=>{Object.assign(item.reading.evidence[0],{end:0,quote:''})},
    item=>{Object.assign(item.reading.evidence[0],{page:0,quote:undefined})},
    item=>{item.reading.evidence[0].end=9999}
  ]) {
    const item=io.shelf.get(ids[0]), copy=structuredClone(item)
    change(copy)
    io.shelf.set(ids[0],copy)
    await assert.rejects(run(saved()),/证据|精读/)
    io.shelf.set(ids[0],item)
  }
  assert.equal(log.calls.length,before,'conflict checks must precede all model calls')
}

for (const stage of ['review','revise']) {
  // The in-memory working copy can be modified independently of IO checks.
  const {engine,job,run,log}=setup()
  const write=engine.writePaper
  engine.writePaper=async (p,ask)=>{
    const result=await write(p,ask)
    if (p.mode===stage) {
      job.doc.body='Working copy edited manually during '+stage
      if (stage==='revise') job.doc.time++
    }
    return result
  }
  await assert.rejects(run(),/修改|删除/)
  assert.equal(job.doc.body,'Working copy edited manually during '+stage)
  assert.equal(job.doc.versions.length,1)
  assert.equal(job.completed,0)
  assert.equal(log.snapshots.at(-1).job.doc.body,draft)
}

{
  const {run,io,calls}=setup({limit:2})
  const stale=article(0)
  stale.reading={...evidence(ids[0],stale.pages),key:'bad-evidence'}
  stale.reading.evidence.forEach(e=>Object.assign(e,{quote:'',end:0}))
  io.shelf.set(ids[0],stale)
  const result=await run()
  assert.equal(calls('read'),2,'blank citations must trigger a fresh read')
  assert.notEqual(result.read[0].key,'bad-evidence')
}

{
  // Reproduce the UI's optimistic concurrency check. An editor can save
  // a newer version while the revision request is in flight.
  const {io,job,run,log}=setup()
  const ask=io.ask, save=io.save
  let editorDoc=null
  io.save=(value,doc)=>{
    if (doc) editorDoc=structuredClone(value.doc)
    save(value,doc)
  }
  io.check=()=>{
    if (job.docId && editorDoc?.time!==job.savedAt) throw new Error('人工更新')
  }
  io.ask=stage=>async prompt=>{
    const result=await ask(stage)(prompt)
    if (stage==='revise') {
      editorDoc.time++
      editorDoc.body='Edited directly while waiting'
    }
    return result
  }
  await assert.rejects(run(),/人工更新/)
  assert.equal(editorDoc.body,'Edited directly while waiting')
  assert.equal(log.snapshots.at(-1).job.pending,true)
  assert.equal(job.doc.body,draft)
}

{
  const {state,run,saved,calls}=setup()
  state.shorten=true
  await assert.rejects(run(),/大幅缩减|过短/)
  assert.equal(saved().doc.body,draft)
  assert.equal(saved().pending,true)
  state.shorten=false
  assert.equal((await run(saved())).completed,2)
  assert.equal(calls('review'),2)
}
{
  const {state,run,calls}=setup()
  state.noIssues=true
  const job=await run()
  assert.equal(job.status,'done')
  assert.equal(job.doc.versions.length,1)
  assert.equal(job.completed,0)
  assert.equal(calls('revise'),0)
}

for(const verdict of ['hold','conditional']){
  const {run,engine}=setup()
  let probes=0
  engine.assess=async(q,s,n,ask,previous)=>{
    probes++
    if(!previous)return {verdict:'hold',title:'blocked',recheck:true}
    assert.equal(previous.title,'blocked')
    return {verdict,title:'narrower question'}
  }
  engine.manuscript=async params=>{
    assert.equal(params.assessment.verdict,'conditional')
    return draft
  }
  const result=await run()
  assert.equal(probes,2)
  assert.equal(result.status,verdict==='hold'?'hold':'done')
  if(verdict==='conditional')assert.equal(result.doc.study.firstAssessment.title,'blocked')
}

// V4 uses the real external-ranking, adjustment, experiment and table
// orchestration. Only the providers, files, model responses and Python IO
// are mocked. Persist and restore each interrupted job independently.
const narrower='Reserving with an unobserved inflation factor'
const hint='inflation adjusted reserve'
const core='## 2. Model\n\nA year-end payment of 100 increases with inflation.'
const plan={scenario:'reserving',grid:[0,.01,.02,.03,.04],draws:2000,seed:42,
  params:{payments:[100],interest:0,volatility:.2}}
const scenario={title:'Outstanding claims',description:'A lognormal severity shock multiplies a payment.',
  xLabel:'Annual inflation',yLabel:'Mean reserve',grid:'Increasing rates',limits:'Mock limits',
  params:{payments:'Schedule',interest:'Interest rate',volatility:'Log SD'},example:plan}
const simulation={plan,title:scenario.title,description:scenario.description,xLabel:scenario.xLabel,
  yLabel:scenario.yLabel,rows:plan.grid.map(x=>({x,estimate:100.1*(1+x),baseline:100*(1+x),se:.45})),
  draws:plan.draws,seed:plan.seed,runtime:'Python (mock)',checks:['Synthetic check'],
  estimateLabel:'Monte Carlo mean',baselineLabel:'Exact value'}
const link='The mean of the payment under a lognormal shock is compared to its exact value.'
const expanded = i => ({
  doi:'10.9999/expanded.'+i,title:'External reserves '+i,authors:['Other author '+i],
  date:'2023-11-19',journal:'EXT',venue:'Synthetic Journal',via:'OpenAlex',
  abstract:'Preliminary metadata only.',
  oa:{url:'https://example.invalid/paper'+i+'.pdf',source:'Institutional archive',version:'Preprint'}
})
function setupV4({outcomes=['hold','advance'],register=true,explicitNext=true}={}) {
  const base=setup({limit:2})
  const {io,engine,log,state}=base
  Object.assign(log,{queries:[],expansions:[],registrations:[],ranks:[],scrutiny:[],plans:[],catalogs:0})
  io.oa={[ids[0]]:{url:'https://example.invalid/local0.pdf'},[ids[2]]:{url:'https://example.invalid/local2.pdf'}}
  engine.discover=async (q,index,oa,ask)=>{
    log.queries.push(q)
    assert.equal(index,papers)
    const i=q===topic?0:2
    assert.deepEqual(await ask('local titles'),{ok:true})
    return {terms:[i?'reserving with inflation':'claims reserving'],matches:papers.slice(i,i+2),
      candidates:[papers[i]]}
  }
  io.expand=async(terms,seeds)=>{
    const n=log.expansions.length
    log.expansions.push({terms,seeds})
    assert.ok(n<2,'a third search is not allowed')
    assert.deepEqual(seeds.slice(0,2),ids.slice(2*n,2*n+2))
    if (n===1) {
      assert.ok(terms.includes(hint),'reformulated search must use the new keywords')
      assert.ok(seeds.includes(expanded(0).doi),'first round should inform citation search')
    }
    return {papers:[expanded(n)],providers:['Crossref','OpenAlex'],warnings:['Test provider warning']}
  }
  if (register) io.register=rows=>log.registrations.push(rows.map(p=>p.doi))
  io.retrieve=async doi=>{
    assert.ok(io.oa[doi]?.url,'external full text was not registered')
    log.retrieved.push(doi)
    io.shelf.set(doi,article(doi))
  }
  io.scenarios=async()=>{
    log.catalogs++
    return {reserving:scenario}
  }
  io.simulate=async given=>{
    assert.deepEqual(given,plan)
    log.plans.push(given)
    return structuredClone(simulation)
  }
  const ask=io.ask
  io.ask=stage=>async prompt=>{
    const raw=await ask(stage)(prompt)
    if (!prompt.includes('\nINPUT_JSON\n')) return raw
    const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    if (stage==='search') {
      log.ranks.push(input.topic)
      if (state.stopAtRanking) throw new Error('ranking interrupted')
      assert.equal(input.records.length,3)
      assert.equal(input.records[2].venue,expanded(0).venue)
      return JSON.stringify({ranked:[3,1,2].map(id=>({id,reason:'Synthetic match '+id}))})
    }
    if (stage==='propose') {
      assert.equal(input.direction,topic)
      assert.ok(input.overlap)
      return JSON.stringify({direction:narrower,terms:[hint]})
    }
    if (stage==='design') {
      assert.equal(input.model,core)
      assert.deepEqual(input.catalog.reserving.example,plan)
      assert.equal(input.topic,log.queries.at(-1))
      return JSON.stringify({plan,link})
    }
    throw new Error('Unexpected structured prompt '+stage)
  }
  engine.assess=async()=>assert.fail('V4 must use theorem scrutiny')
  engine.scrutinize=async(q,sources,nearby,ask,prior)=>{
    const n=log.scrutiny.length
    const verdict=outcomes[n]
    assert.ok(verdict,'unexpected assessment')
    assert.equal(q,n?narrower:topic)
    assert.equal(prior?.verdict,n?'hold':undefined)
    assert.deepEqual(sources.map(s=>s.paper.doi),[expanded(n).doi,ids[n*2]])
    assert.equal(sources[0].paper.venue,expanded(n).venue)
    assert.ok(sources.every(s=>s.pages.length===s.reading.pageCount))
    assert.deepEqual(nearby.map(p=>p.doi),[ids[n*2+1]],'metadata-only records are not full-text sources')
    await ask('compare proofs')
    const rows=sources.map((s,i)=>({
      source:i+1,name:'Theorem 1',assumptions:'Finite mean',claim:'Claim '+i,
      proof:'By linearity',delta:'Inflation stress',relation:verdict==='hold'?'等价':'实质差异',
      statement:s.reading.evidence[0],argument:s.reading.evidence[1]
    }))
    const result={title:'Proposal '+n,comparison:'Synthetic comparison [S1, p. 1] [S2, p. 1]',
      verdict,rows,gap:'Information structure',challenge:'Same proof?',plan:'Check a special case',
      nextTopic:explicitNext?narrower:'',terms:[hint]}
    log.scrutiny.push(result)
    return result
  }
  engine.manuscript=async(params,ask,progress)=>{
    assert.ok(['advance','conditional'].includes(params.assessment.verdict))
    assert.equal(params.topic,log.queries.at(-1))
    assert.equal(typeof params.experiment,'function')
    if (!params.sections.core) {
      await ask('derive core')
      params.sections.core=core
    }
    progress('Writing example')
    const experiment=await params.experiment(params.sections.core)
    assert.deepEqual(experiment,{...simulation,link})
    if (state.stopAfterExperiment) throw new Error('application interrupted')
    await ask('write application')
    log.drafts.push(params.topic)
    return insertSimulation(draft+'\n\n'+core+'\n\n## 4. Application\n\nStress test.\n\n## 5. Limits',experiment)
  }
  return base
}

{
  const {run,log,calls}=setupV4()
  const result=await run()
  assert.equal(result.status,'done')
  assert.equal(result.step,phases.length-1)
  assert.deepEqual(log.queries,[topic,narrower])
  assert.deepEqual(log.ranks,[topic,narrower])
  assert.deepEqual(log.scrutiny.map(x=>x.verdict),['hold','advance'])
  assert.equal(result.history.length,1)
  assert.equal(result.history[0].topic,topic)
  assert.deepEqual(result.history[0].read.map(r=>r.doi),[expanded(0).doi,ids[0]])
  assert.equal(result.direction,narrower)
  assert.equal(result.doc.topic,narrower)
  assert.equal(result.doc.study.originalTopic,topic)
  assert.deepEqual(result.doc.study.history,result.history)
  assert.deepEqual(result.doc.study.searchLog.warnings,['Test provider warning'])
  assert.deepEqual(result.doc.study.searchLog.providers,['Crossref','OpenAlex'])
  assert.deepEqual(result.doc.study.external.map(p=>p.doi),[expanded(0).doi,expanded(1).doi])
  assert.ok(result.external.every(p=>!('abstract' in p)))
  assert.ok(log.registrations.some(dois=>dois.includes(expanded(1).doi)))
  assert.deepEqual(log.drafts,[narrower])
  assert.deepEqual(result.doc.refs,[expanded(1).doi,ids[2]])
  assert.equal(result.doc.journal,papers[2].journal,'use the first native journal, not EXT')
  assert.deepEqual(log.plans,[plan])
  assert.equal(log.catalogs,1)
  assert.equal(calls('design'),1)
  assert.deepEqual(result.doc.study.experiment,{...simulation,link})
  assert.deepEqual(log.reviewed,result.doc.versions.slice(0,2).map(v=>v.body))
  assert.equal(result.completed,2)
  assert.equal(result.doc.versions.length,3)
  const blocks=result.doc.versions.map(v=>v.body.match(experimentPattern))
  assert.equal(blocks[0].length,1)
  assert.match(blocks[0][0],/100\.1/)
  assert.match(blocks[0][0],/seed 42/)
  assert.deepEqual(blocks[1],blocks[0])
  assert.deepEqual(blocks[2],blocks[0])
}

{
  const {run,log,calls}=setupV4({outcomes:['hold','hold'],explicitNext:false})
  const result=await run()
  assert.equal(result.status,'hold')
  assert.equal(result.history.length,1)
  assert.equal(result.assessment.verdict,'hold')
  assert.equal(result.doc,undefined)
  assert.equal(result.experiment,undefined)
  assert.deepEqual(log.queries,[topic,narrower])
  assert.equal(log.expansions.length,2)
  assert.equal(log.catalogs,0)
  assert.equal(calls('propose'),3,'two comparisons and one explicit reformulation')
  for (const stage of ['draft','design','review','revise']) assert.equal(calls(stage),0)
  await run(result)
  assert.equal(log.expansions.length,2)
}

{
  // Restoring the second query must not lose the first failed direction,
  // rerank that old pool or reinstate its papers as manuscript references.
  const {run,state,io,log,saved}=setupV4()
  const expand=io.expand
  io.expand=async (terms,seeds)=>{
    const result=await expand(terms,seeds)
    if (terms.includes(hint)) state.stopAtRanking=true
    return result
  }
  await assert.rejects(run(),/ranking interrupted/)
  const next=saved()
  assert.equal(next.history[0].assessment.verdict,'hold')
  assert.equal(next.direction,narrower)
  assert.equal(next.query.external[0].doi,expanded(1).doi)
  assert.deepEqual(next.read,[])
  state.stopAtRanking=false
  const final=await run(next)
  assert.deepEqual(log.queries,[topic,narrower])
  assert.deepEqual(log.ranks,[topic,narrower,narrower])
  assert.equal(log.expansions.length,2)
  assert.equal(final.status,'done')
  assert.deepEqual(final.doc.refs,[expanded(1).doi,ids[2]])
}

{
  // Resume first from the remote-query checkpoint, then from the simulation
  // checkpoint, then from a saved review. Neither search nor simulation repeats.
  const {state,run,saved,log,calls,io}=setupV4({outcomes:['conditional'],register:false})
  state.stopAtRanking=true
  await assert.rejects(run(),/ranking interrupted/)
  const queried=saved()
  assert.equal(queried.query.external[0].doi,expanded(0).doi)
  state.stopAtRanking=false
  state.stopAfterExperiment=true
  delete io.oa[expanded(0).doi]
  await assert.rejects(run(queried),/application interrupted/)
  const checkpoint=saved()
  assert.deepEqual(checkpoint.experiment,{...simulation,link})
  assert.equal(checkpoint.sections.core,core)
  assert.equal(checkpoint.assessment.verdict,'conditional')
  assert.equal(checkpoint.doc,undefined)
  state.stopAfterExperiment=false
  state.quota='revise'
  await assert.rejects(run(checkpoint),/额度不足/)
  const pending=saved()
  assert.equal(pending.pending,true)
  assert.equal(pending.doc.versions.length,1)
  state.quota=''
  const done=await run(pending)
  assert.equal(done.status,'done')
  assert.equal(done.completed,2)
  assert.equal(log.expansions.length,1)
  assert.equal(log.queries.length,1)
  assert.equal(log.scrutiny.length,1)
  assert.equal(log.retrieved.length,2)
  assert.equal(log.plans.length,1)
  assert.equal(calls('design'),1)
  assert.equal(calls('draft'),2)
  assert.equal(calls('review'),2)
}
console.log('Pipeline checks passed. All operations used synthetic data and mock engines.')
