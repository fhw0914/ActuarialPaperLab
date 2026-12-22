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
console.log('Topic source screening passed with '+available.length+' indexed OA candidates.')
