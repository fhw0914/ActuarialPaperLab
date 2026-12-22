// Offline bibliography, DOI and manuscript integration tests.
import assert from 'node:assert/strict'
import {assembleRecords,labelReferences,prepareLiterature,referenceLine,typesetArticle,addSupplements,literatureGap} from '../journal.js'
import {autopilot} from '../autopilot.js'
import {simulationBlock} from '../numerical.js'

const note='A synthetic review examines the sensitivity of the pension funding ratio to the timing of contributions.'
const paper=n=>({doi:'10.9999/mock.'+n,title:'Synthetic pension funding exercise '+n,
  year:2020,authors:['Anna Test'+n],journal:'IME',volume:'91',pages:'1 - 22',scope:'abstract',note})
const sources=[1,2].map(i=>({paper:{...paper(i),date:'2020-01-01'},
  reading:{doi:paper(i).doi,summary:note,evidence:[{page:i,quote:'A synthetic passage from manuscript '+i+'.',note:'not for selection'}]}}))
// Published metadata from https://doi.org/10.1108/eb043483. The test note
// below is a description, not a quotation of the publisher's abstract.
const pension={
  doi:'  https://doi.org/10.1108/EB043483 ',year:' 2001 ',
  title:' Asset/Liability Management for Pension Funds Using CVaR Constraints ',
  authors:['Erik Bogentoft','Romeijn, H. Edwin',{family:' Uryasev ',given:'Stanislav'}],
  volume:3,issue:1,pages:'57-71',journal:'Journal of Risk Finance',scope:'excerpt',
  note:'This study considers the use of CVaR constraints in the management of pension assets and liabilities.'
}
const legacy='10.1016/0024-3795(77)90073-8'
const manual={doi:'DOI: '+legacy,title:'M-matrix characterizations. I—Nonsingular M-matrices',
  authors:[{family:'Plemmons',given:'R.J.'}],year:1977,volume:'18',issue:'2',pages:'175–188',
  journal:'Linear Algebra and its Applications',scope:'excerpt',
  note:'The survey groups equivalent conditions for a matrix to be a nonsingular M-matrix.'}
const testRows=assembleRecords(sources,[pension,manual,null,{...pension,doi:'10.1108/eb043483'},
  {...manual,doi:'10.8888/other'}, {...paper(0),scope:'title'},{...paper(7),note:'  '},
  {...paper(8),authors:['  ']},{...paper(9),year:'20e2'},{...paper(10),journal:'EXT'},
  {...paper(11),doi:'10.1108/x,doi:10.1234/invalid'},{...paper(12),title:'\u200b  '}])
assert.equal(testRows.length,4)
assert.deepEqual(testRows.map(x=>x.scope),['full','full','excerpt','excerpt'])
assert.equal(testRows[2].doi,'10.1108/eb043483')
assert.equal(testRows[3].doi,legacy)
assert.equal(testRows[2].label,'Bogentoft et al. (2001)')
assert.equal(referenceLine(pension),referenceLine(testRows[2]))
assert.match(referenceLine(testRows[2]),/Bogentoft, E\., Romeijn, H\.E\., Uryasev, S\., 2001\..*3\(1\), 57–71\./)
assert.ok(referenceLine(testRows[3]).endsWith('https://doi.org/'+legacy))
assert.deepEqual(testRows[0].evidence,[{page:1,quote:'A synthetic passage from manuscript 1.'}])
for(const reading of [{evidence:[]},{doi:'10.9999/other',evidence:[{page:1,quote:'text'}]}])
  assert.throws(()=>assembleRecords([{paper:paper(1),reading}],[]),/证据/)
const recovery=assembleRecords([{...sources[0],paper:{...paper(1),volume:'',pages:''}}],[{...paper(1),provider:'用户补充'}])
assert.equal(recovery[0].volume,'91')
assert.equal(recovery[0].pages,'1–22')
const enriched=assembleRecords(sources,[{...paper(1),authors:['Wrong Name'],provider:'用户补充'},
  {...paper(1),volume:'100',scope:'title',provider:'Crossref'}])
assert.equal(enriched[0].volume,'100')
assert.equal(enriched[0].scope,'full')
assert.equal(enriched[0].label,'Test1 (2020)')
const restored=assembleRecords([{...sources[0],paper:{...paper(1),journal:'EXT'}}],
  [{...paper(1),provider:'用户补充'}])
assert.equal(restored[0].journal,'Insurance: Mathematics and Economics')
assert.equal(restored[0].scope,'full')

// The citation suffix is fixed by the actual cited set, not discovery order.
const same=['Zulu','Alpha','Middle'].map((title,i)=>({...paper(i),title,id:'S'+(i+1),
  authors:['Jean-Pierre van der Meer','J. Smith','L. Young']}))
const labeled=labelReferences(same)
assert.deepEqual(labeled.map(r=>r.stamp),['2020c','2020a','2020b'])
assert.equal(labeled[0].label,'van der Meer et al. (2020c)')
assert.ok(referenceLine(labeled[0]).startsWith('van der Meer, J.-P.'))
const subset=typesetArticle('[S1:n] considers this.\n\nAnother case [S2], [S1].',same,2)
assert.match(subset.body,/van der Meer et al\. \(2020b\) considers this/)
assert.match(subset.body,/\(van der Meer et al\., 2020a; van der Meer et al\., 2020b\)/)
assert.deepEqual(subset.refs.map(x=>x.title),['Alpha','Zulu'])
assert.equal(termsOf(subset.body),2)
function termsOf(body){return body.match(/https:\/\/doi\.org\//g)?.length||0}
assert.ok(typesetArticle('[S1]\n\n[S2]',same,2).body.includes('2020b)\n\n('))
const plenty=Array.from({length:28},(_,i)=>({...paper(i),authors:['A. Lee']}))
const labels=labelReferences(plenty).map(x=>x.stamp)
assert.equal(new Set(labels).size,28)
assert.ok(labels.includes('2020aa')&&labels.includes('2020ab'))
assert.throws(()=>labelReferences([manual,{...manual,doi:legacy.toUpperCase()}]),/重复/)
for(const raw of [' ','[S0]','[S1:x]','[N8]','[S12]','[s1]','[S1, p. 1]','https://example.org','## 8. References','\\cite{other}'])
  assert.throws(()=>typesetArticle(raw,same,0),/为空|编号|标识/)
assert.throws(()=>typesetArticle('[S1] [S2]',[same[0],{...same[1],id:'S1'}],1),/编号/)
assert.throws(()=>typesetArticle('[S1] [S1]',same,2),/不足/)

// Test the injected transport boundary, a large mixed candidate list and
// excerpt-only continuation after a failed network lookup.
const job=()=>({terms:['  Pension funds ','PENSION FUNDS','\n','private@example.org','bad\nquery'],
  direction:'Contributions to a retirement scheme',assessment:{title:'Contribution timing'},
  read:sources.map(s=>({doi:s.paper.doi})),matches:['doi: '+legacy,pension.doi,'invalid/doi']})
const select=prompt=>{
  assert.ok(prompt.length<=85000)
  const {candidates}=JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
  assert.ok(!prompt.includes('not for selection'))
  return candidates
}
const task=job()
task.supplements=[{...pension,scope:'full'},manual,{...paper(7),note:'x'}]
const candidates=Array.from({length:80},(_,i)=>({...paper(i+12),note:note.repeat(24),
  title:paper(i+12).title+' '+('long title '.repeat(60))}))
const io={
  literature:async (terms,ids)=>{
    assert.deepEqual(terms,['pension funds'])
    assert.deepEqual(ids,['10.9999/mock.1','10.9999/mock.2',legacy,'10.1108/eb043483'])
    return {records:candidates,warnings:[]}
  },check:()=>{}
}
const library=await prepareLiterature(task,sources,io,async prompt=>{
  const items=select(prompt)
  assert.equal(items.length,82)
  assert.equal(items[0].scope,'excerpt')
  assert.ok(items[0].excerpt&&!items[0].abstract)
  assert.equal(items[2].scope,'abstract')
  return '```json\n'+JSON.stringify({ids:['S2','S999','S3',...items.map(x=>x.id)]})+'\n```'
})
assert.equal(library.length,30)
assert.deepEqual(library.map(r=>r.id),Array.from({length:30},(_,i)=>'S'+(i+1)))
assert.equal(library[2].scope,'excerpt')
assert.equal(library[2].doi,'10.1108/eb043483')
assert.ok(task.literatureWarnings.some(m=>m.includes('1 条补录')))
assert.equal(await prepareLiterature(task,sources,{},assert.fail),library)
await assert.rejects(prepareLiterature(task,sources.toReversed(),{},assert.fail),/本轮全文/)
const offline={...job(),supplements:candidates.slice(0,18)}
const local=await prepareLiterature(offline,sources,{literature:async()=>{throw Error('network down')}},
  async prompt=>JSON.stringify({ids:select(prompt).map(r=>r.id)}))
assert.equal(local.length,20)
assert.equal(offline.literatureWarnings.length,1)
assert.ok(local.slice(2).every(x=>x.scope==='excerpt'))
await assert.rejects(prepareLiterature(job(),sources,{},assert.fail),/仅有 2 篇/)
await assert.rejects(prepareLiterature(job(),sources,io,async()=>'{"ids":["S1","S99"]}'),/筛选后/)
await assert.rejects(prepareLiterature(job(),sources,{literature:async()=>{throw new DOMException('stop','AbortError')}},
  assert.fail),{name:'AbortError'})

// Generate actual bounded Monte Carlo estimates from a deterministic sample.
// Uniform loss U, deductible d and payment max(U-d,0), mean (1-d)^2/2.
let state=17
const draws=4096,rows=[0,.25,.5,.75].map(x=>{
  let sum=0,squares=0
  for(let i=0;i<draws;i++){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    const v=Math.max(state/2**32-x,0)
    sum+=v;squares+=v*v
  }
  const estimate=sum/draws,baseline=(1-x)**2/2
  const se=Math.sqrt((squares-draws*estimate**2)/(draws*(draws-1)))
  assert.ok(Math.abs(estimate-baseline)<4*se)
  return {x,estimate,baseline,se}
})
const result=simulationBlock({title:'Uniform loss under a deductible',description:'Synthetic uniform losses.',
  link:'Numerical cross-check.',runtime:'JavaScript',seed:17,draws,plan:{scenario:'pricing'},xLabel:'Deductible',yLabel:'Payment',rows})
const draft=library.slice(0,20).map(r=>'A separate documented comparison ['+r.id+'].').join('\n\n')+'\n\n'+result
const final=typesetArticle(draft,library)
assert.deepEqual(Object.keys(final).sort(),['body','refs'])
assert.equal(final.refs.length,20)
assert.ok(final.body.includes(result))
assert.equal(termsOf(final.body),20)
// The old persisted message is enough to recover a blocked V9 project.
// A different transport failure leaves the accepted bibliography locked.
const paused={id:'old',version:7,topic:'Sample',read:[],step:3,status:'paused',journalLength:true,
  message:'可实质对照的文献不足，已保留现有章节。Missing a comparison.',
  literature:labeled,sections:{longform:{signature:'demo',parts:{model:'previous'}}}}
const oldCopy=structuredClone(paused)
assert.ok(literatureGap(paused))
assert.throws(()=>addSupplements({...paused,message:'Network timeout'},[manual]),/不能替换/)
assert.throws(()=>addSupplements({...paused,status:'done',docId:'final'},[manual]),/尚未成稿/)
assert.throws(()=>addSupplements(paused,[]),/80/)
assert.throws(()=>addSupplements(paused,Array(81).fill(manual)),/80/)
assert.deepEqual(paused,oldCopy)
const working=structuredClone(paused)
addSupplements(working,[manual])
assert.ok(working.sections.longform.evidenceGap)
assert.equal(working.pendingLiterature.length,1)
assert.equal(working.pendingLiterature[0].scope,'excerpt')
assert.deepEqual(paused,oldCopy)
const originalDocument=globalThis.document
try{
  globalThis.document={addEventListener(){}}
  let active=paused
  const desk=autopilot({projects:{get:()=>active},badge:()=>'',register(){},icon:()=>''})
  const render=()=>desk.render('project=old')
  assert.match(render(),/补充缺失的研究依据/)
  assert.match(render(),/id="literatureFile"/)
  active={...paused,message:'Network timeout'}
  assert.doesNotMatch(render(),/id="literatureFile"/)
  active={...paused,status:'done',message:'done',cited:[{doi:same[0].doi.toUpperCase(),label:'van der Meer et al. (2020)'}]}
  const html=render()
  assert.match(html,/正文实引/)
  assert.match(html,/未引用/)
  assert.match(html,/van der Meer et al\. \(2020\)/)
  assert.ok(!html.includes(labeled[0].label))
  assert.ok(!html.includes('id="literatureFile"'))
  active={...active,cited:[{doi:same[0].doi}]}
  assert.match(render(),/van der Meer et al\. \(2020\)/)
  assert.ok(!render().includes(labeled[0].label))
  assert.deepEqual(paused,oldCopy)
}finally{
  if(originalDocument===undefined)delete globalThis.document
  else globalThis.document=originalDocument
}
console.log('Journal checks passed: DOI, author-year labels, manual scope, bounded selection, offline recovery and numerical integration.')

const {bibFile,manuscriptStats}=await import('../journal.js')
const stats=manuscriptStats('# Title\nA short sentence. $a = b$\n\n## References\nX https://doi.org/10.1111/TEST+1\nX https://doi.org/10.1111/test+1')
assert.deepEqual(stats,{count:3,ids:['10.1111/test+1']})
const bib=bibFile([pension,{...paper(7),title:'Special 20% & TeX {under_score}'}])
assert.equal(bib.match(/@article/g).length,2)
assert.ok(bib.includes('Special 20\\% \\& TeX')&&bib.includes('under\\_score'))
assert.ok(bib.includes('pages = {57--71}')&&bib.includes('doi = {10.1108/eb043483}'))
const preprint=bibFile([{...paper(8),journal:'arXiv preprint',doi:'10.48550/arXiv.2201.12345'}])
assert.match(preprint,/^@misc\{/)
assert.match(preprint,/eprint = \{2201\.12345\}/)
assert.doesNotMatch(preprint,/journal = /)
