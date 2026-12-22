// Synthetic journal records. No network, disk, account, or model required.
import assert from 'node:assert/strict'
import {createJob,runPipeline,continueToDraft,priorObjection} from '../pipeline.js'
import {scrutinize} from '../theorem.js'

const topic='Under what conditions do reserving forecasts respond to a reporting lag?'

const primary=['SAJ','NAAJ','ASTIN','IME'].map((journal,i)=>({
  journal,title:'Lagged reserve forecast '+i,authors:['Author '+i],
  doi:'10.1234/primary.'+i,date:'2020'
}))
const other={journal:'EXT',title:'Reporting delays outside the catalog',doi:'10.5678/outside',
  venue:'Outside venue',authors:['Other'],date:'2022',oa:{url:'https://example.invalid/report.pdf'}}
const source=(paper,i)=>{
  const pages=['Theorem 1. A bounded delay implies integrable claims under condition '+i+'.',
    'Proof of Theorem 1. Domination supplies an integrable bound for the cash flow '+i+'. □']
  return {origin:'Mock',pages,reading:{key:paper.doi,pageCount:2,doi:paper.doi,summary:'Mock',
    evidence:pages.map((text,j)=>{
      const quote=text.slice(text.indexOf('. ')+2).replace(/ □$/,'')
      const start=text.indexOf(quote)
      return {quote,page:j+1,start,end:start+quote.length,paragraph:1,kind:'命题',note:'Mock'}
    })}}
}
const proposal={title:'Reporting lag under a revised information set',
  verdict:'conditional',comparison:'有界条件 [S1:E1] 和支配条件 [S2:E1]。',
  challenge:'是否等价于观察时点的替换？',gap:'改变可用信息，影响准备金估计。',
  plan:'先比较 S1 与 S2 的支配条件，再证明延迟报告条件下的估计界，检验零延迟时的退化情况。'}
const pass={verdict:'pass',reason:'无法直接换元。',contribution:'可观察信息改变赔款预测。',
  counterexample:'逐项代入零延迟情形。',compared:[1,2]}

function setup({cycles=0,options={},papers=primary,missingExpand=false,verdict='conditional',
                conflict=false,counter=pass,design=null}={}){
  const job=createJob(topic,2,0,'',cycles,options)
  const shelf=new Map([...papers,other].map((p,i)=>[p.doi,source(p,i)]))
  const calls=[],drafts=[],saved=[]
  const io={papers,shelf,oa:{},check(){},save(job){saved.push(structuredClone(job))},
    expand:missingExpand?undefined:async()=>({papers:[other]}),
    ask:stage=>async prompt=>{
      calls.push(stage)
      const payload=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      if(stage==='search'){
        const ranked=payload.records.slice().sort((a,b)=>Number(b.title===other.title)-Number(a.title===other.title))
        return {ranked:ranked.map(r=>({id:r.id,reason:'Synthetic ranking'}))}
      }
      if(stage==='propose'){
        if(payload.proposal)return counter
        return JSON.stringify({...proposal,verdict,rows:job.read.map(({doi},i)=>{
          const [statement,argument]=shelf.get(doi).reading.evidence
          return {source:i+1,name:'Theorem 1',assumptions:'有界',claim:'可积',proof:'支配',
            delta:'需重新推导条件期望 '+i,relation:conflict&&i===0?'特殊情形':'实质差异',statement,argument}
        }),nextTopic:'Study dependence under fluctuating observation delays '+job.history.length})
      }
      if(stage==='design')return {plan:design,reason:'不符合假设。',link:'A matching example'}
      assert.fail('Unexpected automatic request '+stage)
    },
    scenarios:async()=>({pricing:{example:{}}}),
    simulate:async plan=>({plan,rows:[0,1].map(x=>({x,estimate:x,baseline:x,se:0}))})}
  const engine={scrutinize,
    async discover(q,local){assert.equal(local,papers);return {matches:papers,candidates:papers,terms:['reserving lag']}},
    async manuscript(params){
      drafts.push(params)
      if(params.experiment)await params.experiment('## 2. Loss process')
      return '# Conditional estimates for late claims\n\nProof.'
    }}
  return {job,io,engine,calls,drafts,saved,run:(j=job)=>runPipeline(j,io,engine)}
}

{
  const s=setup()
  const j=await s.run()
  assert.equal(j.status,'assessed')
  assert.equal(j.step,2)
  assert.equal(j.direction,topic)
  assert.equal(j.searchLog.ranking[0].doi,other.doi,'retain the external overlap threat')
  assert.deepEqual(j.read.map(x=>x.doi),primary.slice(0,2).map(x=>x.doi),'prioritize journal full text')
  assert.equal(j.innovation.level,'conditional')
  assert.ok(j.innovation.canDraft)
  assert.equal(j.innovation.dimensions.length,5)
  assert.match(j.innovation.dimensions[1].detail,/S1 Theorem 1.*第 2 页.*重新推导/)
  assert.match(j.innovation.dimensions[2].detail,/代入零延迟/)
  assert.match(j.innovation.dimensions[4].detail,/退化情况/)
  assert.equal(j.doc,undefined)
  assert.equal(s.drafts.length,0)
  const before=s.calls.slice()
  await s.run()
  const resumed=continueToDraft(structuredClone(s.saved.at(-1)))
  const done=await s.run(resumed)
  assert.deepEqual(s.calls,before,'no discovery, simulation, reviewer or revision repeated')
  assert.equal(done.status,'done')
  assert.equal(s.drafts[0].experiment,null)
  assert.equal(s.drafts[0].critique.verdict,'pass')
  assert.equal(done.doc.round,0)
  assert.equal(done.doc.versions.length,1)
  assert.deepEqual(done.doc.study.innovation,j.innovation)
  assert.throws(()=>continueToDraft(done))
}
{
  const s=setup({missingExpand:true,verdict:'advance'})
  const j=await s.run()
  assert.match(j.innovation.dimensions[0].detail,/只检索本地/)
  assert.equal(j.innovation.level,'substantial')
  continueToDraft(j)
  j.assessment.rows[0].argument.quote='Changed evidence'
  await assert.rejects(s.run(),/原文位置/)
  assert.equal(s.drafts.length,0)
}
for(const [arg,level] of [
  [{papers:[],missingExpand:true},'insufficient'],
  [{papers:primary.slice(0,1),missingExpand:true},'insufficient'],
  [{conflict:true},'overlap'],
  [{counter:{...pass,verdict:'revise'}},'unresolved'],
  [{counter:{...pass,compared:[1,1]}},'unresolved']
]){
  const s=setup({...arg,options:{stopAfterAssessment:false}})
  const j=await s.run()
  assert.equal(j.status,'hold')
  assert.equal(j.innovation.level,level)
  assert.equal(j.innovation.canDraft,false)
  assert.equal(j.history.length,0)
  assert.throws(()=>continueToDraft(j))
  assert.equal(s.drafts.length,0)
  if(arg.papers)assert.equal(j.read.length,arg.papers.length)
}
{
  const s=setup({cycles:3,conflict:true})
  const j=await s.run()
  assert.equal(j.status,'paused')
  assert.equal(j.history.length,3)
  assert.ok(j.history.every(h=>h.innovation.level==='overlap'&&h.assessment.rows.length===2))
  assert.equal(j.innovation,undefined)
  assert.equal(s.drafts.length,0)
}
for(const design of [null,{scenario:'pricing'}]){
  const s=setup({design,options:{stopAfterAssessment:false,numerical:true}})
  const j=await s.run()
  assert.equal(j.status,'done')
  assert.equal(s.drafts.length,1)
  if(design)assert.equal(j.experiment.plan.scenario,'pricing')
  else {
    assert.ok(!j.doc.study.experiment)
    assert.match(j.doc.study.numericalNote,/未执行模拟/)
  }
}
console.log('V7 research: evidence tiers, four-journal priority, theory checkpoint, explicit drafting, optional numerical work and prior reports passed.')

{
  const old={id:'old',status:'hold',topic,assessment:{challenge:'Boundary fails',verdict:'hold'},critique:{reason:'Missing benchmark'}}
  assert.equal(priorObjection({...old,status:'done'}),null)
  const s=setup()
  s.job.prior=priorObjection(old)
  assert.deepEqual(s.job.prior,{id:'old',topic,challenge:'Missing benchmark\nBoundary fails'})
  let checked=false
  s.engine.scrutinize=(...args)=>{
    assert.deepEqual(args[4],s.job.prior)
    checked=true
    return scrutinize(...args)
  }
  await s.run()
  assert.ok(checked)
}
