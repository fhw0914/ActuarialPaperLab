// Synthetic records only. Exercise multi-round retrieval and resumption
// without using any network, research account or stored documents.
import assert from 'node:assert/strict'
import {broaden,register,searchTerms} from '../frontier.js'
import {indexPapers} from '../library.js'

const local=i=>'10.1234/local.'+i
const remote=i=>'10.9999/outside.'+i
const link=doi=>({source:'Mock',url:'https://example.invalid/'+doi,version:'Preprint'})
const paper=(doi,title)=>({doi,title,date:'2025-01-01',journal:'ASTIN',authors:['Author']})
const ext=(n,accessible=true)=>({
  ...paper(remote(n),'Linear risk sharing in pool '+n),journal:'EXT',venue:'External research',
  via:'OpenAlex',...(accessible?{oa:link(remote(n))}:{})
})
const papers=indexPapers(Array.from({length:24},(_,i)=>paper(local(i),'Risk sharing and inflation '+i)))
const original='研究方向不应传至公开元数据接口'
const terms=['linear risk sharing under financial fairness','risk sharing','mutual insurance']
const job={history:[],direction:original,limit:2,external:[],version:5}
const index=new Map(papers.map(p=>[p.doi,p]))
const oa=Object.fromEntries(papers.map(p=>[p.doi,link(p.doi)]))
const shelf=new Map()
const sent=[]
let available=papers.slice(0,6),external=[ext(1),ext(2,false)],ranking=[],fail=false,warnings=[]
let calls=0,registrations=0
const io={papers,oa,shelf,
  async expand(...args){
    assert.equal(args.length,2)
    const [words,seeds]=args
    assert.ok(words.length>0&&words.length<=8)
    assert.ok(seeds.length<=4)
    assert.ok(!JSON.stringify(args).includes(original))
    assert.ok(!JSON.stringify(args).includes('SECRET_EVIDENCE'))
    sent.push({words,seeds})
    return {papers:external,providers:['Test index'],warnings}
  },
  register(){registrations++}
}
const discover=async q=>{
  calls++
  assert.equal(q,job.direction)
  return {matches:available,candidates:available,terms}
}
async function run(){
  const ask=async prompt=>{
    if(fail) throw new Error('pause during ranking')
    const {topic,records}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
    assert.equal(topic,job.direction)
    assert.equal(new Set(records.map(p=>p.id)).size,records.length)
    return {ranked:ranking.map(doi=>{
      const found=records.find(p=>p.title===index.get(doi).title)
      assert.ok(found,'must still rank '+doi)
      return {id:found.id,reason:'Synthetic assessment'}
    })}
  }
  await broaden({job,index,io,ask,step(){},check(){},discover})
  assert.ok(job.searched)
  assert.equal(job.query,undefined)
  assert.equal(job.candidates.length,new Set(job.candidates).size)
  assert.ok(job.candidates.every(d=>job.matches.includes(d)))
}
function remember(){
  const read=job.candidates.slice(0,job.limit).map(doi=>({doi,key:doi}))
  for(const source of read)shelf.set(source.doi,{reading:{...source,evidence:['SECRET_EVIDENCE']}})
  job.history.push({topic:job.direction,read,terms:job.terms,searchLog:structuredClone(job.searchLog),
    assessment:{challenge:'SECRET_EVIDENCE'}})
  job.direction=original+' '+job.history.length
  job.searched=false
  register(job.external,index,oa)
}

ranking=[remote(2),local(0),remote(1),local(1)]
await run()
assert.deepEqual(sent[0].words,terms)
assert.deepEqual(sent[0].seeds,papers.slice(0,4).map(r=>r.doi))
assert.equal(job.searchLog.freshCount,4)
assert.equal(job.searchLog.freshReadableCount,3)
assert.equal(job.searchLog.exhaustion,'')
assert.deepEqual(job.searchLog.unavailable,[remote(2)])
assert.deepEqual(job.candidates.slice(0,2),[local(0),remote(1)])
remember()

// An important inaccessible paper and previously read benchmark disappear
// from the remote service but remain eligible for assessment from history.
external=[ext(3),ext(4,false)]
ranking=[remote(2),local(0),remote(1),local(1),remote(3),remote(4)]
fail=true
await assert.rejects(run(),/pause during ranking/)
assert.equal(calls,2)
assert.equal(sent.length,2)
assert.ok(sent[1].words.includes('financial fairness'))
assert.ok(sent[1].seeds.includes(remote(2)))
assert.ok(sent[1].seeds.every(d=>!sent[0].seeds.includes(d)))
job.query=structuredClone(job.query)
fail=false
await run()
assert.equal(calls,2)
assert.equal(sent.length,2)
assert.deepEqual(job.matches,ranking)
assert.equal(job.searchLog.freshCount,2)
assert.equal(job.searchLog.freshReadableCount,1)
assert.equal(job.searchLog.reusedCount,1)
assert.deepEqual(job.candidates.slice(0,2),[local(0),remote(3)])
assert.deepEqual(job.searchLog.unavailable,[remote(2),remote(4)])
remember()

// Added a new paywalled lead alone. It remains a threat, not evidence.
external=[ext(5,false)]
ranking=[remote(5),local(0),remote(3)]
await run()
assert.equal(job.searchLog.freshCount,1)
assert.equal(job.searchLog.freshReadableCount,0)
assert.match(job.searchLog.exhaustion,/全文/)
assert.ok(sent[2].seeds.includes(remote(3)))
assert.equal(job.matches[0],remote(5))
assert.ok(!job.candidates.includes(remote(5)))
remember()

// The only incoming DOI was ranked on the first round, not on the last.
external=[ext(1,false)]
ranking=[remote(1)]
warnings=['One provider failed']
await run()
assert.equal(job.searchLog.freshCount,0)
assert.match(job.searchLog.exhaustion,/未完成/)
assert.equal(job.candidates.length,1)
assert.equal(job.external.find(p=>p.doi===remote(1)).oa.url,link(remote(1)).url,
  'a later metadata-only result must not lose a public link on reload')
remember()

// Exhaustion never introduces unrelated filler to reach the target.
external=[]
ranking=[]
warnings=[]
await run()
assert.deepEqual(job.matches,[])
assert.deepEqual(job.candidates,[])
assert.equal(job.searchLog.freshCount,0)
assert.match(job.searchLog.exhaustion,/未新增/)
assert.ok(registrations>=sent.length)
assert.deepEqual(searchTerms(['a@example.org','https://example.invalid','multi\nline',
  'Bühlmann–Straub','portfolio / insurance'] ),['Buhlmann-Straub','portfolio insurance'])

// The first thirty local matches have already been screened. Retain the
// closest benchmarks while making space for lower-ranked fresh evidence.
{
  const all=indexPapers(Array.from({length:45},(_,i)=>paper(local(i),'Tail dependence in portfolio '+i)))
  const book=new Map(all.map(p=>[p.doi,p]))
  const history=[0,1].map(n=>({
    terms:['multivariate tail dependence'],read:[],
    searchLog:{seeds:[],ranking:all.slice(n*15,n*15+15).map(({doi})=>({doi}))}
  }))
  const current={version:5,direction:'相依性',history,limit:2,external:[]}
  let words
  await broaden({
    job:current,index:book,step(){},check(){},
    io:{papers:all,shelf:new Map(),oa:{},expand:async t=>{words=t;return {papers:[]}}},
    discover:async()=>({terms:['multivariate tail dependence'],matches:all,candidates:[]}),
    ask:async p=>{
      const records=JSON.parse(p.split('\nINPUT_JSON\n')[1]).records
      assert.ok(records.some(r=>r.title===all[0].title&&r.rankedBefore))
      const challenger=records.find(r=>r.title===all[35].title)
      assert.ok(challenger)
      assert.equal(challenger.rankedBefore,undefined)
      return {ranked:[{id:challenger.id,reason:'Comparison'}]}
    }
  })
  assert.equal(words[0],'tail dependence')
  assert.equal(current.searchLog.freshCount,1)
  assert.equal(current.candidates.length,0)
}
console.log('Multi-round retrieval checks passed. All providers and replies mocked.')
