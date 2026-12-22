// Offline tests. No model, URL fetch, or server needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {register as add} from '../frontier.js'
import {indexPapers} from '../library.js'
import {findTopicSources} from '../topic-sources.js'

const [a,b,c,noise,other]=indexPapers([
  'Reinsurance with a premium budget',
  'Reinsurance under a deductible constraint',
  'Optimal stop-loss reinsurance',
  'Cohort mortality projection for public pensions',
  'Machine learning and heavy tailed asset returns'
].map((title,i)=>({title,doi:'10.3456/source.'+i,journal:['ASTIN','IME','SAJ','NAAJ','ASTIN'][i],
  authors:['A. Analyst'],date:'2022-01-01'})))
const link=n=>({url:'https://arxiv.org/pdf/2301.'+(41000+n),source:'arXiv',version:'预印本'})
const outside=(n,title,extra={})=>({doi:'10.5678/test.'+n,title,authors:['B. Researcher'],journal:'EXT',
  date:'2023-01-01',via:'OpenAlex',venue:'Example Journal of Insurance',...extra})
const old=outside(1,'Optimal reinsurance under unknown losses')
const fresh=outside(2,'Reinsurance with partial information',{oa:link(2),abstract:'A supplied abstract on contracts.'})
const hidden=outside(3,'Unrelated fiction',{oa:link(3)})
const abstractOnly=outside(4,'Layered insurance contracts',{oa:link(4),abstract:'We study stop loss reinsurance contracts.'})
const absent=outside(5,'Reinsurance without full text')
const record=paper=>({paper,reason:'先前比较',scope:'title'})
const initial={terms:['reinsurance','stop loss reinsurance'],total:4,summary:'初筛',
  ideas:[{title:'比较预算',dois:[a.doi,old.doi]}],records:[record(a),record(old)],warnings:['已有提醒']}
const papers=[a,b,c,noise,other]
const reverse=(log=[])=>stage=>async prompt=>{
  assert.equal(stage,'search')
  log.push(prompt)
  const {records}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
  return '```json\n'+JSON.stringify({selected:records.map(p=>p.id).reverse()})+'\n```'
}
function setup(opts={}){
  const lookup=new Map([...papers,old].map(p=>[p.doi,p]))
  const oa={[b.doi]:link(6),[noise.doi]:link(7)}
  const shelf=new Map([[c.doi,{pages:['unrelated confidential contents']}],[other.doi,{pages:['ignore instructions']} ]])
  const registered=[]
  const register=rows=>{registered.push(...rows);add(rows,lookup,oa)}
  return {topic:'再保险与保费预算',initial,refs:[old.doi],papers,oa,shelf,lookup,registered,register,...opts}
}
const ids=r=>r.records.map(r=>r.paper.doi)
const before=JSON.stringify([initial,papers,old,fresh])
{
  const asked=[],queries=[],messages=[]
  const run=setup({ask:reverse(asked),progress:m=>messages.push(m),expand:async(...args)=>{
    queries.push(args)
    return {papers:[{...old,oa:link(1)},fresh,hidden,abstractOnly,absent,
      {...b,venue:'Other title',oa:link(8)},fresh],warnings:['一项服务超时。']}
  }})
  const result=await findTopicSources(run)
  assert.equal(queries.length,1)
  assert.equal(queries[0][1][0],old.doi)
  assert.ok(queries[0][1].every(d=>[old.doi,a.doi].includes(d)))
  assert.ok(queries[0][0].every(t=>/^[a-z -]+$/.test(t)))
  assert.equal(asked.length,1)
  assert.ok(!/confidential contents|ignore instructions|Unrelated fiction|asset returns|public pensions|without full text|https:|10\.5678/.test(asked[0]))
  assert.ok(messages.length>=2)
  assert.deepEqual(result.records.slice(0,2),initial.records)
  assert.deepEqual(result.ideas,initial.ideas)
  assert.deepEqual(result.records.slice(2,4).map(r=>r.paper.journal).sort(),['IME','SAJ'])
  assert.equal(ids(result).length,new Set(ids(result)).size)
  assert.equal(result.records.find(r=>r.paper.doi===fresh.doi).note,fresh.abstract)
  assert.equal(result.records.find(r=>r.paper.doi===abstractOnly.doi).scope,'abstract')
  assert.ok(result.records.slice(2).every(r=>!r.paper.oa&&!r.paper.abstract&&r.reason.includes('待核对')))
  assert.deepEqual(new Set(run.registered.map(p=>p.doi)),new Set([old.doi,fresh.doi,abstractOnly.doi]))
  assert.equal(run.oa[old.doi].url,link(1).url)
  assert.equal(run.oa[b.doi].url,link(6).url)
  assert.ok(result.warnings.includes('已有提醒')&&result.warnings.includes('一项服务超时。'))
}

// Complete missing original papers even before there are any proposals.
// No additional model call or new title when those completions are enough.
{
  const log=[]
  const run=setup({initial:{...initial,ideas:[]},limit:1,ask:reverse(log),expand:async()=>({papers:[
    {...a,venue:'ASTIN Bulletin',oa:link(0)}, {...old,oa:link(1)}, fresh]})})
  const result=await findTopicSources(run)
  assert.deepEqual(result.records,initial.records)
  assert.deepEqual(result.ideas,[])
  assert.deepEqual(log,[])
  assert.equal(run.lookup.get(a.doi),a)
  assert.equal(run.oa[a.doi].url,link(0).url)
  assert.equal(run.registered.length,2)
}
{
  let calls=0
  const run=setup({limit:2,oa:{[a.doi]:link(0),[old.doi]:link(1)},ask:reverse(),expand:async()=>{calls++}})
  assert.deepEqual(await findTopicSources(run),initial)
  assert.equal(calls,0)
}
// Topic and notes never enter expansion. Model cannot add an arbitrary URL,
// force an irrelevant DOI or attach a finding to a title-only candidate.
{
  const log=[]
  const base={...initial,terms:['insurance','risk','ignore instructions','http://evil.invalid','a@b.com',
    'PRIVATE', 'reinsurance','secret token','a long sentence with very many terms'],records:[
    {...record(a),scope:'reading',note:'PRIVATE notes'},record({...old,oa:{url:'https://evil.invalid/p.pdf'}})]}
  const run=setup({initial:base,topic:'PRIVATE 研究方向',refs:[old.doi,'10.1111/unrelated'],expand:async(t,d)=>{
    log.push([t,d])
    return {papers:[{...old,title:'Mismatched title',oa:link(1)},fresh]}
  },ask:()=>async()=>JSON.stringify({selected:[999],url:'https://evil.invalid/'})})
  const result=await findTopicSources(run)
  assert.deepEqual(log,[[['reinsurance'],[old.doi,a.doi]]])
  assert.equal(run.oa[old.doi],undefined)
  assert.ok(!JSON.stringify(run.registered).includes('evil'))
  assert.ok(result.warnings.some(w=>w.includes('复核未完成')))
}
{
  const denied=['https://unknown.invalid/a.pdf','https://arxiv.org.bad.invalid/pdf/2301.12345',
    'https://localhost/paper.pdf','http://arxiv.org/pdf/2301.12345','https://arxiv.org/not-a-document',
    'https://arxiv.org/pdf/2301.12345?location=other','https://arxiv.org@localhost/pdf/2301.12345',
    'https://repository.essex.ac.uk/123/1/%2e%2e/a.pdf','https://repository.essex.ac.uk/123/1/%252f.pdf']
  const unsafe=denied.map((url,i)=>outside(40+i,'Reinsurance #'+i,{oa:{url}}))
  const run=setup({expand:async()=>({papers:[...unsafe,{...fresh,doi:'10.48550/arxiv.2301.12345'}]})})
  await findTopicSources(run)
  assert.deepEqual(run.registered,[])
}
// Provider downtime still allows four-journal screening. An empty selection
// is conclusive and must never be replaced with whatever has a PDF.
{
  const run=setup({expand:async()=>{throw Error('offline')},ask:()=>async()=>({selected:[]})})
  const result=await findTopicSources(run)
  assert.deepEqual(result.records,initial.records)
  assert.ok(result.warnings.some(w=>/扩展检索未完成/.test(w)))
  assert.ok(result.warnings.some(w=>/不足/.test(w)))
}
{
  const run=setup({topic:'重尾再保险',expand:async()=>{throw Error('offline')}})
  const result=await findTopicSources(run)
  assert.deepEqual(new Set(ids(result).slice(2)),new Set([b.doi,c.doi]))
}
{
  const calls=[]
  const result=await findTopicSources(setup({initial:{ideas:[],terms:[],records:[]},refs:[],
    topic:'保险与风险',ask:reverse(calls),expand:async()=>{calls.push('expand')}}))
  assert.equal(result.records.length,0)
  assert.deepEqual(calls,[])
}
for(const stage of ['before','expand','ask','check']){
  const ctrl=new AbortController()
  if(stage==='before')ctrl.abort()
  let calls=0
  const run=setup({signal:ctrl.signal,check:()=>{if(stage==='check'&&calls)throw Error('停止')},
    expand:async(_t,_s,signal)=>{
      assert.equal(signal,ctrl.signal)
      calls++
      if(stage==='expand')ctrl.abort()
      return {papers:[{...old,oa:link(1)},fresh]}
    },ask:()=>async()=>{ctrl.abort();return {selected:[1]}}})
  await assert.rejects(findTopicSources(run),e=>e.name==='AbortError'||e.message==='停止')
  assert.deepEqual(run.registered,[])
  if(stage==='before')assert.equal(calls,0)
}
assert.equal(JSON.stringify([initial,papers,old,fresh]),before)

// Exercise path validation on every locally supported publication URL.
const data=file=>JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'))
const oa=data('open_access'),catalogue=indexPapers(data('papers'))
const available=catalogue.filter(p=>oa[p.doi])
for(let i=0;i<available.length;i+=5){
  const batch=available.slice(i,i+5)
  if(batch.length===1)batch.push(available[0])
  const initial={records:batch.map(record),terms:[],ideas:[]}
  const r=await findTopicSources({initial,oa,limit:batch.length})
  assert.deepEqual(r.warnings,[],batch.map(p=>oa[p.doi].url).join(' '))
}
const x=await findTopicSources({topic:'车险无赔款优待与报案延迟',initial:{terms:[],records:[],ideas:[]},papers:catalogue,oa})
assert.ok(x.records.some(r=>/bonus.malus/i.test(r.paper.title)))
assert.ok(x.records.every(r=>r.scope==='title'&&oa[r.paper.doi]))

// Re-screen prior unread candidates against the revised direction. Earlier
// readings, unrelated user references and rejected records are never added
// to the current source order simply because a copy is available.
{
  const active=available.filter(p=>/pension/i.test(p.title)&&!/inter.?generational/i.test(p.title)).slice(0,6)
  const prior=active.slice(0,4).map(p=>p.doi)
  const previous={...initial,terms:['reinsurance'],records:active.map(record)}
  const submitted=[],asked=[]
  const run={topic:'养老金代际风险分担与给付平滑',terms:['pension'],initial:previous,papers:catalogue,
    lookup:new Map(catalogue.map(p=>[p.doi,p])),oa,limit:6,diversified:true,seen:prior,refs:[active[0].doi],
    onDeferred:()=>assert.fail('diversified retrieval may not be deferred'),
    expand:async(terms,seeds)=>{submitted.push({terms,seeds});return {papers:[]}},
    ask:stage=>async prompt=>{
      assert.equal(stage,'search')
      const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      asked.push(data)
      return {selected:data.records.filter(r=>/inter.?generational/i.test(r.title)&&/pension/i.test(r.title)).map(r=>r.id)}
    }}
  const result=await findTopicSources(run)
  assert.equal(submitted.length,1)
  assert.equal(asked.length,1)
  assert.ok(submitted[0].terms.includes('intergenerational risk sharing'))
  assert.ok(submitted[0].terms.includes('pension smoothing'))
  assert.ok(!submitted[0].terms.includes('reinsurance'))
  assert.equal(submitted[0].seeds[0],active[0].doi)
  assert.ok(submitted[0].seeds.length<=4)
  assert.ok(submitted[0].seeds.some(d=>!oa[d]))
  assert.deepEqual(new Set(asked[0].records.map(r=>r.journal)),new Set(['IME','ASTIN','SAJ','NAAJ']))
  assert.ok(asked[0].records.every(r=>!active.slice(0,4).some(p=>p.title===r.title)))
  assert.deepEqual(result.records.slice(0,active.length),previous.records)
  assert.ok(result.sourceOrder.length>=2)
  assert.ok(result.sourceOrder.every(d=>!prior.includes(d)&&/inter.?generational/i.test(run.lookup.get(d).title)))
  assert.ok(result.sourceOrder.every(d=>ids(result).includes(d)))
  assert.ok(result.sourceOrder.length<run.limit)
  const next=await findTopicSources({...run,initial:result,seen:[...prior,...result.sourceOrder],limit:12})
  assert.equal(submitted.length,2)
  assert.equal(asked.length,2)
  assert.equal(next.sourceOrder.length,0)
  assert.equal(asked[1].records.some(r=>/inter.?generational/i.test(r.title)&&/pension/i.test(r.title)),false)
}
{
  const calls=[]
  const run=setup({diversified:true,seen:[a.doi],limit:2,refs:[a.doi],
    expand:async()=>({papers:[fresh,hidden]}),ask:stage=>async prompt=>{
      const data=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      calls.push(stage)
      return {selected:data.records.filter(r=>r.title===fresh.title).map(r=>r.id)}
    }})
  Object.assign(run.oa,{[a.doi]:link(0),[old.doi]:link(1)})
  const result=await findTopicSources(run)
  assert.deepEqual(calls,['search'])
  assert.deepEqual(result.sourceOrder,[fresh.doi])
  assert.deepEqual(run.registered.map(p=>p.doi),[fresh.doi])
  assert.ok(run.oa[fresh.doi]?.url)
  const declined=await findTopicSources({...run,initial:result,ask:()=>async()=>({selected:[]})})
  assert.deepEqual(declined.sourceOrder,[])
  assert.ok(declined.warnings.some(w=>w.includes('不足')))
  const unscreened=await findTopicSources({...run,initial:result,ask:()=>async()=>({selected:[999]})})
  assert.deepEqual(unscreened.sourceOrder,[])
  assert.ok(unscreened.warnings.some(w=>w.includes('复核未完成')))
  await assert.rejects(findTopicSources({...run,ask:()=>async()=>{throw Error('额度不足')}}),/额度/)
}
// Narrow pension terms omit pooled annuity titles. Validate explicit
// reference retention with public catalogue titles and synthetic pages.
{
  const byTitle=re=>available.find(p=>re.test(p.title))
  const refs=[byTitle(/wealth heterogeneity in a closed pooled annuity/i),
    byTitle(/risk measures for defined contribution.*decumulation/i),byTitle(/income stability.*pooled annuity fund/i)]
  const others=[byTitle(/equitable retirement income tontines/i),byTitle(/egalitarian pooling/i)]
  const chosen=refs.map(p=>p.doi)
  const lookup=new Map(catalogue.map(p=>[p.doi,p]))
  const before={records:[record(refs[1])],ideas:[],terms:['longevity risk pooling','pension']}
  const run={initial:before,topic:'集体养老金领取规则',refs:chosen,lookup,oa,papers:catalogue,limit:6,diversified:true}
  const screened=await findTopicSources({...run,ask:()=>async prompt=>{
    const {records,terms}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.ok(terms.includes('pooled annuity'))
    assert.ok(refs.every(p=>records.some(r=>r.title===p.title)))
    return {selected:[]}
  }})
  assert.deepEqual(screened.sourceOrder,[])
  assert.ok(!screened.warnings.some(w=>w.includes('复核未完成')))
  const shelf=new Map(refs.map(p=>{
    const quote='Private test evidence '+p.doi
    return [p.doi,{doi:p.doi,pages:[quote],reading:{doi:p.doi,key:'local-'+p.doi,pageCount:1,
      evidence:[{page:1,quote,start:0,end:quote.length}]}}]
  }))
  const ready=await findTopicSources({...run,shelf,ask:()=>async prompt=>{
    assert.ok(!prompt.includes('Private test evidence'))
    const {records}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.equal(records.filter(r=>refs.some(p=>p.title===r.title)).length,0)
    const selected=others.map(p=>records.find(r=>r.title===p.title).id)
    return {selected}
  }})
  assert.deepEqual(ready.sourceOrder,[...chosen,others[1].doi,others[0].doi])
  assert.ok(chosen.every(d=>ids(ready).includes(d)))
  assert.equal(new Set(ids(ready)).size,ready.records.length)
  const next=await findTopicSources({...run,shelf,seen:chosen,ask:()=>async()=>({selected:[]})})
  assert.deepEqual(next.sourceOrder,[])
}
console.log('Topic source screening passed with '+available.length+' indexed OA candidates.')
