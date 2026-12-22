// Actual readPaper batching, checkpoint and excerpt checks. Network, PDF
// retrieval, account requests and the local store are entirely synthetic.
import assert from 'node:assert/strict'
import {readTopics,isCurrentReading} from '../topic-reading.js'
import {validSource} from '../pipeline.js'

const papers=Array.from({length:12},(_,i)=>({doi:'10.4321/pool.'+i,
  title:'Survivor fund experiment '+i,date:'2024',journal:i===3?'EXT':'IME',
  authors:['Test Author'],...(i===3?{venue:'External venue'}:{})}))
const [a,b,c,d,e,f,g]=papers
const ids=list=>list.map(x=>x.doi)
const evidence=pages=>pages.map(({page,text})=>({page,quote:text.slice(0,90).trim(),
  kind:'假设',note:'模拟的限制条件。'}))
const reply=({pages})=>JSON.stringify({summary:'核对条件',evidence:evidence(pages)})
const pages=(p,n=2)=>Array.from({length:n},(_,i)=>'An independent test for '+p.doi+' on page '+(i+1)+'.')
const item=(p,n)=>({doi:p.doi,origin:'Local copy',pages:pages(p,n),paper:p})
function known(p){
  const saved=item(p)
  const spans=saved.pages.map((quote,i)=>({page:i+1,quote,kind:'假设',note:'原文',start:0,end:quote.length,paragraph:1}))
  saved.reading={doi:p.doi,key:'key-'+p.doi,pageCount:2,summary:'已核验历史记录。',segmentCount:1,evidence:spans}
  return saved
}
const shortlist=(list,groups)=>({
  records:list.map(paper=>({paper,reason:'候选文献',scope:'abstract',note:'PRIVATE UNVERIFIED NOTE'})),
  ideas:groups.map(group=>({dois:ids(group)}))
})
function fixture(list=[a,b,c,d],groups=[[a,b],[c,d]]){
  const shelf=new Map(),calls=[],fetches=[],messages=[],writes=[]
  const lookup=new Map(papers.map(p=>[p.doi,p]))
  const controller=new AbortController()
  const opts={initial:shortlist(list,groups),lookup,oa:{},shelf,signal:controller.signal,
    check(){},progress:s=>messages.push(s),
    update:async(doi,copy)=>{shelf.set(doi,structuredClone(copy));writes.push(doi)},
    retrieve:async(doi,signal)=>{
      assert.equal(signal,controller.signal)
      fetches.push(doi)
      shelf.set(doi,item(lookup.get(doi)))
    },
    ask:stage=>async prompt=>{
      assert.equal(stage,'read')
      assert.ok(prompt.length<=35000)
      assert.ok(!prompt.includes('PRIVATE UNVERIFIED NOTE'))
      const input=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
      assert.ok(!input.paper.origin&&!input.paper.oa&&!input.paper.abstract)
      calls.push(input)
      return reply(input)
    }}
  const put=record=>shelf.set(record.doi,record)
  const open=p=>{opts.oa[p.doi]={url:'https://example.invalid/author.pdf'}}
  return {opts,controller,put,open,shelf,calls,fetches,messages,writes,run:extra=>readTopics({...opts,...extra})}
}

{
  const f=fixture([a,b],[[a,b]])
  f.put(known(a));f.open(b);f.put(known(c))
  let attempts=0
  const r=await f.run({limit:2,retrieve:async()=>{throw Error('PDF 不可用')},refill:async failed=>{
    attempts++
    assert.deepEqual([...failed],[b.doi])
    return shortlist([a,b,c],[]).records
  }})
  assert.equal(attempts,1)
  assert.deepEqual(r.sources.map(s=>s.paper.doi),[a.doi,c.doi])
  assert.deepEqual(r.skipped.map(s=>s.doi),[b.doi])
}
for(const limit of [1,13,2.5,'3',null]){
  const s=fixture()
  await assert.rejects(s.run({limit}),/2–12/)
  assert.equal(s.calls.length,0)
}

// The preference covers both directions. After the first extra paper for
// direction one, direction two gets priority over another similar paper.
{
  const s=fixture([a,b,c,d,e],[[a,b,c],[c,d]])
  s.put(known(a));s.put(item(b));s.put(item(c));s.open(d);s.put(known(g))
  const before=structuredClone(s.opts.initial)
  const {sources,skipped,warnings}=await s.run({refs:[c.doi,c.doi]})
  assert.deepEqual(sources.map(s=>s.paper.doi),ids([c,a,d]))
  assert.deepEqual(sources.map(s=>s.reused),[false,true,false])
  assert.deepEqual(skipped,[])
  assert.deepEqual(warnings,[])
  assert.equal(sources[2].paper.venue,d.venue)
  assert.equal(sources[0].origin,'Local copy')
  assert.deepEqual(s.fetches,ids([d]))
  assert.deepEqual(s.calls.map(x=>x.paper.doi),ids([c,d]))
  assert.deepEqual(s.opts.initial,before)
  assert.ok(s.messages.length&&s.messages.every(line=>/\p{Script=Han}/u.test(line)))
  for(const {paper,reading} of sources){
    assert.ok(validSource(s.shelf.get(paper.doi),paper))
    assert.ok(isCurrentReading(s.shelf,paper.doi,reading.key))
    assert.equal(s.shelf.get(paper.doi).readingCheckpoint,undefined)
    assert.equal(reading.evidence.length,2)
  }
  const again=await s.run({refs:[c.doi]})
  assert.ok(again.sources.every(s=>s.reused))
  assert.equal(s.calls.length,2)
}

// A title or an initial scope of reading never substitutes for current pages.
// A failed download, uncitable source and blank page leave room for vetted
// fallback records, even when no proposed direction cites them yet.
{
  const s=fixture([a,b,c,d,e,f],[[a,b],[c,d]])
  s.opts.initial.records[0].scope='reading'
  s.opts.initial.records[4].reason='补充检索 · 其他精算方法'
  s.open(b);s.put(item(c));s.put({...item(d),pages:['An introduction','  ']})
  s.put(item(e));s.put(known(f));s.put(known(g))
  const result=await s.run({limit:2,refs:[a.doi],
    retrieve:async()=>{throw Error('公开来源返回 HTTP 403')},
    ask:stage=>async prompt=>{
      const response=await s.opts.ask(stage)(prompt)
      if(s.calls.at(-1).paper.doi!==c.doi)return response
      const parsed=JSON.parse(response)
      parsed.evidence[0].quote='This was never printed.'
      return JSON.stringify(parsed)
    }})
  assert.deepEqual(result.skipped.map(x=>x.doi),ids([a,b,c,d]))
  assert.match(result.skipped[0].reason,/全文/)
  assert.match(result.skipped[1].reason,/HTTP 403/)
  assert.match(result.skipped[2].reason,/匹配/)
  assert.match(result.skipped[3].reason,/OCR/)
  assert.deepEqual(s.calls.map(x=>x.pages.map(p=>p.page)),[[1,2],[1],[1,2]])
  assert.deepEqual(result.sources.map(x=>x.paper.doi),ids([e,f]))
  assert.ok(result.warnings.some(w=>w.includes('方向 1、2')))
  assert.ok(!s.shelf.get(c.doi).reading)
}

// Account failure stops the queue immediately. Completed full readings and
// the first ten-page checkpoint survive. The retry sends page 11 only.
{
  const s=fixture([a,b,c],[[a],[b],[c]])
  s.put(item(a));s.put(item(b,11));s.open(c)
  const out=Error('ChatGPT 额度不足')
  await assert.rejects(s.run({ask:stage=>async prompt=>{
    const response=await s.opts.ask(stage)(prompt)
    if(s.calls.length===3)throw out
    return response
  }}),err=>err===out)
  assert.equal(s.fetches.length,0)
  assert.equal(s.calls.length,3)
  assert.ok(s.shelf.get(a.doi).reading.key)
  assert.equal(s.shelf.get(b.doi).readingCheckpoint.parts.length,1)
  assert.equal(s.shelf.get(b.doi).reading,undefined)
  const result=await s.run({limit:2})
  assert.deepEqual(result.sources.map(x=>x.reused),[true,false])
  assert.equal(s.calls.length,4)
  assert.deepEqual(s.calls.at(-1).pages.map(x=>x.page),[11])
  assert.equal(result.sources[1].reading.pageCount,11)
  assert.equal(result.sources[1].reading.evidence.length,11)
}

// Recheck every UTF-16 offset and page, including split pages. An invalid
// cache is read again. Older complete records without a key get a stable key.
{
  const s=fixture([a,b],[[a,b]])
  s.put(known(a));s.put(known(b))
  const first=s.shelf.get(a.doi),key=first.reading.key
  for(const change of [
    x=>{x.doi=b.doi},x=>{x.paper={...x.paper,doi:b.doi}},x=>{x.reading.key='stale'},
    x=>{x.reading.doi=b.doi},x=>{x.reading.pageCount++},x=>{x.reading.evidence.pop()},
    x=>{x.reading.evidence[0].start++},x=>{x.reading.evidence[1].end++},
    x=>{x.reading.evidence[0].page=0},x=>{x.pages[1]='Different page'}
  ]){
    const wrong=structuredClone(first)
    change(wrong)
    s.shelf.set(a.doi,wrong)
    assert.equal(isCurrentReading(s.shelf,a.doi,key),false)
  }
  const long='An exact paragraph including 🚲 and accents. '.repeat(1500)
  s.put({...first,pages:[long,'📄  Observations from\t the appendix.']})
  delete s.shelf.get(b.doi).reading.key
  assert.ok(!isCurrentReading(s.shelf,b.doi,undefined))
  const {sources}=await s.run({limit:2})
  assert.equal(sources[0].reused,false)
  assert.equal(sources[1].reused,true)
  assert.notEqual(sources[0].reading.key,key)
  assert.ok(sources[1].reading.key)
  assert.ok(s.calls.length>=2)
  const fragments=s.calls.flatMap(x=>x.pages)
  assert.equal(fragments.filter(x=>x.page===1).map(x=>x.text).join(''),long)
  assert.ok(s.calls.every(x=>x.paper.doi===a.doi))
  assert.ok(sources[0].reading.evidence.some(e=>e.start>32000))
}

{
  const s=fixture([a,b,c],[])
  s.open(a);s.open(b);s.open(c)
  s.controller.abort()
  await assert.rejects(s.run(),{name:'AbortError'})
  assert.equal(s.fetches.length,0)
}
{
  const s=fixture([a,b,c],[[a,b]])
  s.put(item(a));s.open(b)
  await assert.rejects(s.run({ask:stage=>async prompt=>{
    const r=await s.opts.ask(stage)(prompt)
    s.controller.abort()
    return r
  }}),{name:'AbortError'})
  assert.equal(s.calls.length,1)
  assert.deepEqual(s.writes,[])
}
for(const error of [new Error('本机服务已重启'),new Error('请在本机登录'),new DOMException('Stop','AbortError')]){
  const s=fixture()
  s.open(a);s.open(b)
  let calls=0
  await assert.rejects(s.run({retrieve:async()=>{calls++;throw error}}),err=>err===error)
  assert.equal(calls,1)
}
{
  const s=fixture()
  s.put(item(a,14));s.open(b)
  await assert.rejects(s.run({update:async()=>{throw Error('存储失败')}}),/存储失败/)
  assert.equal(s.calls.length,1)
  assert.equal(s.fetches.length,0)
}
{
  const s=fixture()
  s.put(item(a));s.open(b)
  const replacement={...item(a),pages:['New edition']}
  await assert.rejects(s.run({ask:stage=>async prompt=>{
    const r=await s.opts.ask(stage)(prompt)
    s.put(replacement)
    return r
  }}),/替换/)
  assert.equal(s.shelf.get(a.doi),replacement)
  assert.deepEqual(s.writes,[])
  assert.equal(s.fetches.length,0)
}
{
  const s=fixture([a,b],[[a,b]])
  s.put(known(a));s.put(item(b))
  await assert.rejects(s.run({ask:stage=>async prompt=>{
    const r=await s.opts.ask(stage)(prompt)
    s.shelf.get(a.doi).reading.key='another edition'
    return r
  }}),/已精读的原文或证据发生变化/)
  assert.equal(s.calls.length,1)
}

// Duplicate versions, unknown preferences and mismatched entries cannot
// count as distinct papers. Nothing outside the shortlist may be read.
{
  const s=fixture([a,a,b,c,d],[[a,b,c,d]])
  s.put(known(a));s.put({...item(b),pages:pages(a)});s.put(known(c));s.put(known(d));s.put(known(g))
  s.opts.lookup.set(c.doi,{...c,title:'Different title'})
  s.opts.lookup.set(d.doi,{...d,title:a.title})
  s.opts.initial.records[4]={paper:{...d,title:a.title}}
  const result=await s.run({refs:[g.doi]})
  assert.deepEqual(result.sources.map(x=>x.paper.doi),[a.doi])
  assert.deepEqual(result.skipped.map(x=>x.doi),ids([g,b,c,d]))
  assert.ok(result.warnings.length)
  assert.equal(s.calls.length,0)
}

// Bounded attempts. A long paper keeps its verified prefix, and complete
// cached sources remain available when the fresh-request limit is reached.
{
  const s=fixture([a,b,c],[[a],[b],[c]])
  s.put(item(a,161));s.put(known(b));s.put(known(c))
  const first=await s.run({limit:2})
  assert.equal(s.calls.length,16)
  assert.equal(s.shelf.get(a.doi).readingCheckpoint.parts.length,16)
  assert.equal(s.shelf.get(a.doi).reading,undefined)
  assert.ok(first.warnings.some(w=>w.includes('请求上限')))
  assert.deepEqual(first.sources.map(x=>x.paper.doi),ids([b,c]))
  const second=await s.run({limit:2})
  assert.equal(s.calls.length,17)
  assert.equal(second.sources[0].reading.evidence.length,161)
}
{
  const s=fixture(papers,[])
  papers.forEach(s.open)
  let total=0
  const result=await s.run({limit:2,retrieve:async()=>{total++;throw Error('HTTP 404')}})
  assert.equal(total,6)
  assert.equal(result.sources.length,0)
  assert.ok(result.warnings.some(w=>w.includes('公开全文获取上限')))
}
// Retain the entire previous round in its own order (not just three anchors).
// A previously cached but newly introduced source counts once as a new DOI.
{
  const s=fixture(papers,[])
  papers.forEach(p=>s.put(known(p)))
  const previous=[g,c,a,b,d]
  const prior=ids(previous)
  const sourceOrder=ids(papers.slice().reverse())
  const result=await s.run({diversified:true,seen:[...prior,prior[0].toUpperCase()],
    initial:{...s.opts.initial,sourceOrder},limit:12})
  assert.equal(result.sources.length,12)
  assert.deepEqual(result.sources.slice(0,5).map(x=>x.paper.doi),prior)
  assert.equal(result.freshCount,7)
  assert.ok(result.sources.every(x=>x.reused))
  assert.equal(s.calls.length,0)
}

// Unread old matches which were excluded in the new screen cannot fill any
// gaps. A failed first choice for a missing journal leaves it uncovered.
{
  const s=fixture()
  const list=papers.slice(0,9).map((p,i)=>({...p,journal:['IME','IME','SAJ','EXT','ASTIN','SAJ','NAAJ','IME','ASTIN'][i]}))
  const [old,repeat,broken,external,astin,saj,naaj,oldTwo,rejected]=list
  for(const p of list){
    s.opts.lookup.set(p.doi,p)
    if(p!==broken)s.put(p===rejected?item(p):known(p))
  }
  s.open(broken)
  const current=shortlist([repeat,broken,external,astin,saj,naaj,rejected],[[rejected,repeat]])
  const sourceOrder=ids([repeat,external,broken,astin,saj,naaj])
  const result=await s.run({diversified:true,initial:{...current,sourceOrder},limit:6,
    seen:ids([oldTwo,old]),refs:ids([rejected]),retrieve:async()=>{throw Error('PDF unavailable')}})
  assert.deepEqual(result.sources.map(x=>x.paper.doi),ids([oldTwo,old,astin,saj,naaj,repeat]))
  assert.equal(result.freshCount,4)
  assert.deepEqual(ids(result.skipped),ids([broken]))
  assert.equal(s.calls.length,0)
  const empty=await s.run({diversified:true,initial:{...current,sourceOrder:[]},limit:6,
    seen:ids([old]),refs:ids([rejected])})
  assert.deepEqual(empty.sources.map(x=>x.paper.doi),ids([old]))
  assert.equal(empty.freshCount,0)
  assert.ok(empty.warnings.some(t=>t.includes('未达到')))
}
// Restore up to three explicitly verified references omitted from an older
// cached queue. Prefer a new journal over a second selected paper from one.
{
  const s=fixture()
  const list=papers.slice(0,7).map((p,i)=>({...p,journal:['SAJ','NAAJ','ASTIN','SAJ','IME','ASTIN','NAAJ'][i]}))
  const [first,second,third,extra,ime,similar,wrong]=list
  for(const p of list){s.opts.lookup.set(p.doi,p);s.put(known(p))}
  const cached={...shortlist([third,similar,ime],[]),sourceOrder:ids([similar,third,ime])}
  const r=await s.run({limit:5,diversified:true,initial:cached,refs:ids([first,second,third,extra])})
  assert.deepEqual(r.sources.map(x=>x.paper.doi),ids([first,second,third,ime,similar]))
  assert.equal(new Set(r.sources.slice(0,4).map(x=>x.paper.journal)).size,4)
  assert.ok(r.sources.every(x=>x.reused))
  assert.equal(s.calls.length,0)
  s.shelf.get(second.doi).reading.evidence[0].end++
  s.shelf.get(wrong.doi).paper={...wrong,title:'Conflicting bibliographic identity'}
  const stale=await s.run({limit:3,diversified:true,initial:cached,refs:ids([second,wrong,first]),failed:new Set(ids([first]))})
  assert.deepEqual(stale.sources.map(x=>x.paper.doi),ids([similar,ime,third]))
}
// Missing or damaged prior evidence is neither counted as new nor silently
// admitted as a reading on the basis of a previous DOI alone.
{
  const s=fixture([a,b,c],[])
  s.put(item(a));s.put(known(b));s.put(known(c))
  const r=await s.run({limit:2,diversified:true,seen:ids([a,b])})
  assert.deepEqual(r.sources.map(x=>x.paper.doi),ids([b,c]))
  assert.equal(r.freshCount,1)
  assert.equal(s.calls.length,0)
  assert.deepEqual(ids(r.skipped),ids([a]))
}
console.log('Topic reading passed: selection, 12-source reuse, journal coverage, genuine page checks, fallback and bounded resume.')
