// Run with node scripts/anchor-test.mjs. All papers, replies and downloads
// are synthetic. No account, filesystem data or network is used.
import assert from 'node:assert/strict'
import {anchorDois,externalRecords,register} from '../frontier.js'
import {createJob,runPipeline,continueToDraft} from '../pipeline.js'
import {anchorStatus,innovationReport,openWorkspace} from '../workspace.js'
import {autopilot} from '../autopilot.js'

const topic='Mortality pooling with a fixed retention limit'
const title='PRIVATE proposal title'
const revised='Does a survival guarantee alter the feasible payout cap?'
const paper=(id,journal='IME')=>({doi:'10.1234/'+id,title:'Mock actuarial publication '+id,
  journal,date:'2023',authors:['Sample Author']})
const core=Array.from({length:20},(_,i)=>paper('paper.'+i))
const external={...paper('chosen','EXT'),venue:'External journal'}
const legacy={...paper('s1234(99)005-2','EXT'),venue:'Legacy title'}
const unseen=paper('not-in-core','EXT')
const link={url:'https://example.invalid/fixture.pdf',source:'Fixture',version:'Author copy'}
const ids=rows=>rows.map(p=>p.doi)
const text=doi=>({origin:'Local fixture',pages:['Theorem 1 for '+doi,'Proof of the bound for '+doi]})
const evidence=(doi,pages)=>({doi,pageCount:pages.length,
  evidence:pages.map((quote,i)=>({quote,page:i+1,start:0,end:quote.length}))})
const cached=doi=>{
  const item=text(doi)
  return {...item,reading:{...evidence(doi,item.pages),key:'key-'+doi}}
}

function setup({anchors=[],limit=3,cycles=0,assess=false}={}){
  const job=createJob(topic,limit,0,'',cycles,{anchors,ideaTitle:title,stopAfterAssessment:assess})
  const config={ranked:core.slice(0,5),matches:core.slice(0,5),external:[],invalid:[],broken:[],
    holdFirst:false,interrupt:false}
  const log={seeds:[],records:[],reads:[],drafts:[],nearby:[],retrieved:[]}
  const io={papers:core,oa:{},shelf:new Map(core.slice(0,5).map(p=>[p.doi,cached(p.doi)])),
    check(){},save(){},
    async expand(terms,seeds){
      assert.ok(seeds.length<=4&&seeds.every(d=>/^10\.\d+\/[a-z0-9._-]+$/.test(d)))
      assert.ok(!JSON.stringify([terms,seeds]).includes(title))
      log.seeds.push(seeds)
      return {papers:config.external}
    },
    ask:stage=>async prompt=>{
      assert.equal(stage,'search')
      const {records}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      log.records.push(records)
      if(config.interrupt)throw new Error('interrupted')
      const selected=config.ranked.map(p=>records.find(r=>p.title===r.title))
      return {ranked:selected.map(({id})=>({id,reason:'Model rank'}))}
    },
    async retrieve(doi){
      log.retrieved.push(doi)
      if(config.broken.includes(doi))throw new Error('No public PDF')
      io.shelf.set(doi,text(doi))
    },
    async update(doi,item){io.shelf.set(doi,item)}
  }
  const engine={
    async discover(q){
      const matches=q===topic?config.matches:(config.revised||config.matches)
      return {terms:['survival pooling'],matches,candidates:matches}
    },
    async readPaper(p,pages){
      log.reads.push(p.doi)
      const r=evidence(p.doi,pages)
      if(config.invalid.includes(p.doi))r.evidence[0].quote='fabricated'
      return r
    },
    async scrutinize(q,sources,nearby){
      log.nearby.push(ids(nearby))
      assert.ok(nearby.every(p=>!p.reading&&!p.pages))
      if(q===topic&&config.holdFirst){
        config.ranked=config.nextRanked
        return {verdict:'hold',title:topic,nextTopic:revised,challenge:'Test alternative',rows:[]}
      }
      return {verdict:'conditional',title:q,rows:sources.map(({reading},i)=>({
        source:i+1,relation:'实质差异',statement:reading.evidence[0],argument:reading.evidence[1]
      }))}
    },
    async challenge(){return {verdict:'pass',compared:[1,2]}},
    async manuscript({sources}){
      log.drafts.push(sources.map(s=>s.paper.doi))
      return '# Synthetic paper\n\nMock.'
    }
  }
  return {job,config,io,log,run:(j=job)=>runPipeline(j,io,engine)}
}

assert.deepEqual(anchorDois([null,{},'not a DOI',' '+external.doi.toUpperCase()+' ',external.doi,
  legacy.doi,core[0].doi,core[1].doi]),ids([external,legacy,core[0]]))
assert.deepEqual(anchorDois('not an array'),[])

// The model omits all three selections. One PDF still needs reading, one has
// no full text and a third has a valid legacy DOI outside the seed allowlist.
{
  const anchors=ids([external,core[19],legacy])
  const {job,config,io,log,run}=setup({anchors,assess:true})
  job.external=externalRecords([external,legacy])
  config.matches=config.ranked=core.slice(0,18)
  config.external=[{...external,title:'An inconsistent title from expansion',oa:link}]
  io.shelf.set(legacy.doi,cached(legacy.doi))
  config.interrupt=true
  await assert.rejects(run(),/interrupted/)
  config.interrupt=false
  const report=await run(structuredClone(job))
  assert.equal(report.status,'assessed')
  assert.deepEqual(log.seeds,[[anchors[0],anchors[1],core[0].doi,core[1].doi]])
  assert.deepEqual(log.records[0],log.records[1])
  assert.deepEqual(log.records[0].slice(0,3).map(r=>r.title),[external.title,core[19].title,legacy.title])
  assert.deepEqual(ids(report.searchLog.ranking),ids(config.ranked))
  assert.equal(report.searchLog.freshCount,18)
  assert.equal(report.searchLog.freshReadableCount,5)
  assert.ok(report.searchLog.unavailable.includes(anchors[1]))
  assert.equal(report.external[0].title,external.title)
  assert.equal(report.external[0].oa.url,link.url)
  assert.deepEqual(log.nearby[0][0],anchors[1])
  const read=ids([external,legacy,core[0]])
  assert.deepEqual(ids(report.read),read)
  assert.deepEqual(log.reads,[external.doi])
  const changed=structuredClone(report)
  io.shelf.get(external.doi).reading.key='changed'
  await assert.rejects(run(continueToDraft(changed)),/证据已变化/)
  io.shelf.get(external.doi).reading.key=report.read[0].key
  const {doc}=await run(continueToDraft(report))
  assert.deepEqual(doc.study.anchors,anchors)
  assert.equal(doc.study.ideaTitle,title)
  assert.deepEqual(doc.requiredRefs,read)
  assert.deepEqual(doc.refs,read)
  assert.deepEqual(log.drafts,[read])
  assert.deepEqual(log.retrieved,[external.doi])
  assert.equal(doc.study.nearby[0],anchors[1])
  assert.equal(doc.study.nearby.length,15)
  const checked=anchorStatus(doc.study,new Map(),io.shelf)
  assert.equal(checked[0].title,external.title)
  assert.match(checked[0].status,/已精读 · S1/)
  assert.match(checked[1].status,/未取得全文/)
  io.shelf.delete(external.doi)
  assert.match(anchorStatus(doc.study,new Map(),io.shelf)[0].status,/原版已移除/)
  assert.ok(innovationReport(doc.study,new Map()).includes(title))
}

// No original ranking is fabricated even when the only available evidence
// is a pair selected by the user after job creation.
{
  const {job,config,io,run}=setup({limit:2})
  job.anchors=ids([core[18],external])
  job.external=externalRecords([external])
  config.ranked=[]
  config.matches=[]
  for(const doi of job.anchors)io.shelf.set(doi,cached(doi))
  const j=await run()
  assert.equal(j.status,'done')
  assert.deepEqual(j.searchLog.ranking,[])
  assert.equal(j.searchLog.freshCount,0)
  assert.deepEqual(j.doc.refs,job.anchors)
}

// A broken link and an unresolved DOI are not evidence and do not block
// retrieval. One selected article also appears in the ranking and is read once.
{
  const anchors=ids([external,unseen,core[0]])
  const {job,log,config,run}=setup({anchors})
  job.external=externalRecords([{...external,oa:link}])
  config.broken=[external.doi]
  const j=await run()
  assert.deepEqual(log.retrieved,[external.doi])
  assert.deepEqual(ids(j.skipped),[external.doi])
  assert.ok(j.searchLog.unavailable.includes(unseen.doi))
  assert.deepEqual(j.doc.requiredRefs,ids(core.slice(0,3)))
  assert.equal(new Set(j.candidates).size,j.candidates.length)
  assert.deepEqual(j.doc.study.anchors,anchors)
  assert.ok(!j.doc.study.nearby.includes(unseen.doi))
}

// Failure to verify three optional PDFs must leave room for ranked fallbacks.
{
  const anchors=ids(core.slice(6,9))
  const {config,io,run}=setup({anchors})
  config.invalid=anchors
  for(const doi of anchors)io.shelf.set(doi,text(doi))
  const j=await run()
  assert.deepEqual(ids(j.skipped),anchors)
  assert.ok(j.skipped.every(s=>s.verification))
  assert.deepEqual(j.doc.refs,ids(core.slice(0,3)))
}

// Reformulation changes the question. New seeds and newly ranked references
// take priority over the original options without deleting their provenance.
{
  const anchors=ids([external,core[0]])
  const {job,config,io,log,run}=setup({anchors,cycles:3,limit:2})
  job.external=externalRecords([external])
  io.shelf.set(external.doi,cached(external.doi))
  config.holdFirst=true
  config.revised=config.nextRanked=core.slice(9,13)
  for(const p of config.revised)io.shelf.set(p.doi,cached(p.doi))
  const j=await run()
  assert.deepEqual(ids(j.history[0].read),anchors)
  assert.equal(j.doc.topic,revised)
  assert.deepEqual(j.doc.study.anchors,anchors)
  assert.deepEqual(j.doc.refs,ids(config.revised.slice(0,2)))
  assert.match(anchorStatus(j.doc.study,new Map(),io.shelf)[0].status,/已精读 · S1/)
  assert.deepEqual(log.seeds[1].slice(0,2),ids(config.revised.slice(0,2)))
  assert.ok(!log.seeds[1].some(d=>anchors.includes(d)))
}

// The old selected benchmark can be relevant again. A new outside threat
// must still get a slot ahead of a previously ranked four-journal paper.
{
  const anchors=ids(core.slice(0,2))
  const {config,io,log,run}=setup({anchors,cycles:3,limit:2})
  config.holdFirst=true
  config.ranked=config.matches=core.slice(0,3)
  config.revised=[core[0],core[2]]
  config.external=[external]
  config.nextRanked=[...config.revised,external]
  io.shelf.set(external.doi,cached(external.doi))
  const j=await run()
  assert.deepEqual(ids(j.searchLog.ranking),ids(config.nextRanked))
  assert.deepEqual(j.doc.refs,ids([core[0],external]))
  assert.ok(log.seeds[1].some(d=>anchors.includes(d)))
}

// No selection fields on a legacy record, no new priority or study fields.
{
  const {job,config,log,run}=setup({limit:2})
  delete job.anchors
  delete job.ideaTitle
  const j=await run()
  assert.deepEqual(log.seeds[0],ids(config.matches.slice(0,4)))
  assert.deepEqual(j.matches,ids(config.ranked))
  assert.deepEqual(j.doc.refs,ids(config.ranked.slice(0,2)))
  assert.ok(!('anchors' in j.doc.study)&&!('ideaTitle' in j.doc.study))
}

// Exercise the UI handoff and durable fallback with a minimal in-memory form.
// Pause before the first search, drop the catalogue and reopen the project.
{
  const backup=new Map(['document','localStorage','indexedDB','window'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
  const install=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,value})
  const memory=new Map()
  install('indexedDB',undefined)
  install('localStorage',{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)})
  install('window',{location:{href:''}})
  const open=async(local=true)=>{
    const events={},lookup=new Map(),oa={}
    let fields={},calls=0
    const {projects}=await openWorkspace()
    install('document',{querySelector:k=>fields[k],addEventListener:(name,fn)=>{events[name]=fn}})
    const ui={projects,local,lookup,oa,papers:[],shelf:new Map(),localURL:'http://127.0.0.1:8773',
      register:rows=>register(rows,lookup,oa),icon:()=>'',stamp:()=>'',badge:()=>'',ready:()=>true,
      busy:()=>false,toast:msg=>assert.fail(msg),
      navigate(page,arg){assert.equal(page,'research');fields={};flow.render(arg)},
      async process(){calls++;throw new Error('Paused before first search')}}
    const flow=autopilot(ui)
    const submit=async(command,selected=null)=>{
      if(command==='start'){
        const values={direction:topic,flowLimit:'3',flowJournal:'',flowNumerical:'0',
          goal:selected?'assess':'draft',flowCycles:'0',paperFormat:'brief'}
        fields=Object.fromEntries(Object.entries(values).map(([k,value])=>['#'+k,{value}]))
        if(selected)fields['#topicSelection']={dataset:{idea:title},querySelectorAll:()=>selected.map(value=>({value}))}
      }
      events.click({target:{closest:s=>s==='[data-flow]'?{dataset:{flow:command}}:null}})
      await new Promise(resolve=>setImmediate(resolve))
    }
    return {lookup,projects,flow,submit,calls:()=>calls}
  }
  try{
    const screen=await open(false)
    screen.lookup.set(external.doi,external)
    await screen.submit('start',[external.doi])
    const arg=decodeURIComponent(window.location.href.split('#research/')[1])
    assert.deepEqual(new URLSearchParams(arg).getAll('ref'),[external.doi])
    assert.equal(screen.calls(),0)
    const local=await open()
    local.lookup.set(external.doi,external)
    assert.ok(local.flow.render(arg).includes(external.title))
    assert.equal(local.calls(),0,'the local handoff cannot launch a model request')
    await local.submit('start',[external.doi])
    const [saved]=local.projects.list()
    assert.equal(saved.status,'paused')
    assert.equal(saved.stopAfterAssessment,true)
    assert.equal(saved.journalLength,false)
    assert.equal(saved.external[0].doi,external.doi)
    const restored=await open()
    assert.equal(restored.lookup.size,0)
    const view=restored.flow.render('project='+saved.id)
    assert.ok(view.includes(title)&&view.includes(external.title)&&view.includes('尚未核实'))
    assert.ok(restored.lookup.has(external.doi))
    await restored.submit('resume')
    assert.equal(restored.calls(),1)
    assert.deepEqual(restored.projects.get(saved.id).anchors,[external.doi])
    const direct=restored.flow.render('')
    assert.ok(direct.includes('id="flowStart"')&&!direct.includes('id="topicSelection"'))
    await restored.submit('start')
    const other=restored.projects.list().find(j=>j.id!==saved.id)
    assert.equal(other.stopAfterAssessment,false)
    assert.equal(other.anchors,undefined)
    assert.equal(other.ideaTitle,undefined)
  }finally{
    for(const [key,descriptor] of backup){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor)
      else delete globalThis[key]
    }
  }
}
console.log('Selected articles: safe seeds, full-text fallback, handoff, restoration and evidence checks passed.')
