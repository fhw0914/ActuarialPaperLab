// Deterministic orchestration test. All model and publication records here are synthetic.
import assert from 'node:assert/strict'
import {createJob,runPipeline} from '../pipeline.js'
import {nextQuestion,rollForward,challenge} from '../evolution.js'
const topic='Price a nonlife policy under partial observation'
const plan={scenario:'pricing',seed:1,draws:1000,grid:[0,1],params:{}}
const result={plan,draws:1000,seed:1,runtime:'Test',rows:[0,1].map(x=>({x,estimate:x,baseline:x,se:0}))}
const revise='A different information set on reported frequencies'
const source=i=>{
  const pages=['Lemma 1. Hypothesis '+i,'Proof. Identity '+i]
  return {pages,origin:'Test',doi:'10.1234/paper'+i,reading:{key:'key'+i,doi:'10.1234/paper'+i,pageCount:2,
    evidence:pages.map((quote,j)=>({page:j+1,quote,start:0,end:quote.length}))}}
}
const papers=Array.from({length:12},(_,i)=>({title:'Test '+i,doi:source(i).doi,journal:'IME',date:'2020',authors:['Test']}))
function suite(cycles=0){
  const job=createJob(topic,2,2,'',cycles)
  job.version=5 // Exercise persisted V5 tasks with opt-in automatic evolution.
  const shelf=new Map(papers.map((p,i)=>[p.doi,source(i)]))
  let searches=0,scans=0,tests=0,drafts=0,runs=0,edits=0,stop=false,last
  const io={papers,shelf,oa:{},expand:async()=>{searches++;return {papers:[],providers:['Mock']}},
    check(){if(stop)throw Error('interrupt')},
    save:j=>{last=structuredClone(j)},scenarios:()=>({pricing:{example:plan}}),
    simulate:p=>{assert.deepEqual(p,plan);runs++;return result},
    ask:stage=>async prompt=>{
      const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      if(stage==='search')return {ranked:input.records.slice(0,2).map(({id})=>({id,reason:'Shared problem'}))}
      if(stage==='design')return {plan,link:'Illustrative pricing experiment'}
      assert.equal(stage,'propose')
      assert.ok(!('verdict' in input))
      tests++
      if(stop)throw Error('interrupt')
      return {verdict:tests>=3?'pass':'revise',reason:'test',counterexample:'trial boundary',contribution:'proof',
        compared:[1,2],nextTopic:revise+' '+tests,terms:['pricing under imperfect data']}
    }}
  const engine={
    discover:async()=>({terms:['Insurance pricing'],matches:papers.slice(searches*2,searches*2+2),candidates:[]}),
    scrutinize:async(q,sources)=>{
      ++scans
      const rows=sources.map((p,i)=>({source:i+1,relation:'实质差异',statement:p.reading.evidence[0],argument:p.reading.evidence[1]}))
      return {verdict:scans===1||scans===3?'hold':'conditional',title:'Test',rows,plan:'Test proof',gap:'Difference',
        challenge:'adverse result',nextTopic:'A revised contract model '+scans,terms:['new observation structure']}
    },
    manuscript:async params=>{
      drafts++
      assert.equal(params.critique.verdict,'pass')
      assert.equal(scans,5)
      assert.deepEqual(await params.experiment('core'),{...result,link:'Illustrative pricing experiment'})
      return '# Paper\n\nNew result and worked example.'
    },
    writePaper:async({mode,text})=>mode==='review'?[{title:'Check'}]:text+'\nRevision '+ ++edits
  }
  return {job,io,engine,run:(j=job)=>runPipeline(j,io,engine),read:()=>({searches,scans,tests,drafts,runs,edits,stop,last})}
}
assert.equal(createJob(topic).version,7)
assert.throws(()=>createJob(topic,2,2,'',-1))
for(const cycles of [0,3]){
  const s=suite(cycles)
  let out=await s.run()
  if(cycles){
    assert.equal(out.status,'paused')
    assert.equal(s.read().tests,1)
    assert.equal(out.history.length,3)
    assert.equal(s.read().drafts,0)
    out=await s.run(s.read().last)
  }
  assert.equal(out.status,'done')
  assert.deepEqual(out.history.map(h=>h.critique?.verdict),[undefined,'revise',undefined,'revise'])
  assert.equal(new Set(out.history.map(h=>h.topic)).size,4)
  assert.equal(out.doc.study.critique.verdict,'pass')
  assert.equal(out.doc.study.direction,revise+' 2')
  assert.equal(out.doc.versions.length,3)
  assert.deepEqual((({searches,scans,tests,drafts,runs,edits})=>[searches,scans,tests,drafts,runs,edits])(s.read()),[5,5,3,1,1,2])
}
{
  const job=createJob(topic)
  job.assessment={nextTopic:topic,rows:[]}
  assert.equal((await challenge(job,[],()=>assert.fail())).verdict,'revise')
  await assert.rejects(nextQuestion(job,async()=>({direction:topic,terms:[]})),/重复/)
  for(let i=0;i<3;i++){
    job.read=[{doi:'10.1234/example'}]
    job.searchLog={freshCount:0}
    const pause=rollForward(job,{direction:'Another specific question '+i,terms:['term']})
    assert.equal(Boolean(pause),i===2)
  }
}
{
  const s=suite()
  const ask=s.io.ask
  let fail=true
  s.io.ask=stage=>async p=>{
    if(stage==='propose'&&fail){fail=false;throw Error('quota')}
    return ask(stage)(p)
  }
  await assert.rejects(s.run(),/quota/)
  assert.equal(s.read().last.history.length,1)
  const end=await s.run(s.read().last)
  assert.equal(end.status,'done')
  assert.equal(s.read().searches,5)
  assert.equal(s.read().scans,5)
}
console.log('V5: five-round progression, objections, pause/resume, quota, repetition and verified-only writing passed.')
