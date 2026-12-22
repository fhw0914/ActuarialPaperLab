// Run with node scripts/pipeline-test.mjs. The IO, research engine and all
// articles are synthetic. No model, account, browser, network or disk writes.
import assert from 'node:assert/strict'
import {createJob, runPipeline} from '../pipeline.js'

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
assert.throws(()=>createJob(topic,3,0))
assert.throws(()=>createJob(topic,3,2,'unknown'))

{
  // One failed download and a paper with incomplete evidence require two substitutes.
  const {run,log,io,calls}=setup({missing:[0],incomplete:[1],journal:'NAAJ'})
  const local=article(2)
  local.reading={...evidence(ids[2],local.pages),key:'already-read'}
  io.shelf.set(ids[2],local)
  const job=await run()
  assert.equal(job.status,'done')
  assert.equal(job.step,5)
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

console.log('Pipeline checks passed. All operations used synthetic data and mock engines.')
