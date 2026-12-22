import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indexPapers,doiLink} from '../library.js'
import {exploreIdeas} from '../ideas.js'

const read=file=>JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'))
const papers=Object.freeze(indexPapers(read('papers')).map(p=>Object.freeze(p)))
const oa=Object.freeze(read('open_access'))
const run=(topic,extra={})=>exploreIdeas({topic,papers,oa,...extra})
const ids=r=>r.records.map(x=>x.paper.doi)
const byTitle=re=>papers.find(p=>re.test(p.heading))
const check=r=>{
  assert.match(r.summary,/题录/)
  assert.match(r.summary,/核对原文/)
  assert.ok(r.total>=r.records.length && r.records.length<=12)
  assert.equal(r.records.length,new Set(ids(r)).size)
  assert.equal(r.terms.length,new Set(r.terms).size)
  assert.ok(r.terms.length)
  for(const {paper,reason} of r.records){
    assert.ok(papers.includes(paper))
    assert.match(reason,/参照|题名|DOI/)
    for(const [,word] of reason.matchAll(/“([^”]+)”/g))assert.ok(paper.heading.includes(word),reason)
  }
  assert.equal(r.ideas.length,3)
  for(const key of ['title','question','baseline','delta','method','test','risk']){
    assert.equal(new Set(r.ideas.map(i=>i[key])).size,3)
    assert.ok(r.ideas.every(i=>i[key]?.length>5))
  }
  for(const {dois} of r.ideas){
    assert.ok(dois.length && dois.length<=3)
    assert.equal(dois.length,new Set(dois).size)
    assert.ok(dois.every(d=>ids(r).includes(d)))
  }
}

// Every offline track has a real title in this index. Equivalent Chinese
// and English terms must lead to the same article set and problem family.
const samples=[
  ['互助养老','tontine'],['赔款准备金','claims reserving'],['车险','motor insurance'],
  ['再保险','reinsurance'],['线性风险分担','linear risk sharing'],['网络保险','cyber'],
  ['指数保险','index insurance'],['死亡率','mortality'],['年金','annuities'],
  ['破产概率','ruin probability'],['长期护理','long-term care'],['退保','lapse'],
  ['尾部相依','tail dependence'],['资产负债管理','asset-liability management'],
  ['保险定价','insurance pricing'],['保险欺诈','fraud']
]
const titles=new Set()
for(const [cn,en] of samples){
  const r=run(cn)
  check(r)
  assert.deepEqual(ids(r),ids(run(en)),cn)
  assert.deepEqual(r,run(cn))
  for(const plan of r.ideas)titles.add(plan.title)
}
assert.equal(titles.size,3*samples.length)
for(const topic of ['','   ',null,'精算','保险精算研究','理赔','保费','预测','风险','保险与风险','risk insurance model',
  'Theoretical interstellar spaceship trajectories','天体物理双星轨道','极地植物生长']){
  const x=run(topic)
  assert.equal(x.total,0,String(topic))
  assert.deepEqual(x.records,[])
  assert.deepEqual(x.ideas,[])
}
assert.equal(exploreIdeas().total,0)
assert.equal(exploreIdeas({topic:'再保险'}).total,0)
const mixed=run('车险经验费率、报案延迟与动态信度')
check(mixed)
for(const cue of [/motor|auto|vehicle|telematics/i,/delay|ibnr/i,/credib/i]){
  assert.ok(mixed.records.some(x=>cue.test(x.paper.title)),String(cue))
}
assert.match(mixed.ideas[0].question,/报告|报案|迟报/)
assert.match(run('车联网').ideas[0].question,/驾驶/)
assert.match(run('保费预算下的最优再保险').ideas[0].title,/预算/)
assert.match(run('保险定价公平').ideas[0].question,/费率差/)
assert.match(run('死亡率与退保').ideas[0].title,/退保|死亡/)
assert.ok(run('机器学习与赔款准备金').ideas.every(x=>x.test.includes('样本外')))
assert.equal(run('IBNR').ideas[0].title,run('报案时滞').ideas[0].title)
assert.match(run('生存基金').ideas[0].question,/死亡率|生存/)
assert.equal(run('再保险').records.length,12)
assert.ok(run('再保险').total>12)
const ref=byTitle(/on the ordering of credibility factors/)
const other=byTitle(/tontine/)
const third=byTitle(/linear risk sharing/)
const group=Object.freeze([ref,{...ref,doi:ref.doi.toUpperCase()},other,third,papers[7]])
const chosen=run('',{references:group})
check(chosen)
assert.deepEqual(ids(chosen).slice(0,3),[ref.doi,other.doi,third.doi])
assert.ok(chosen.total>3)
assert.ok(chosen.ideas.every(x=>x.dois.includes(ref.doi)&&!x.dois.includes(other.doi)))
for(const topic of [doiLink(ref),ref.doi.toUpperCase(),ref.title]){
  const x=run(topic)
  check(x)
  assert.equal(x.records[0].paper,ref)
}
const collision=run('线性风险分担',{references:[other]})
assert.equal(collision.records[0].paper,other)
assert.ok(collision.ideas.every(x=>!x.dois.includes(other.doi)))
const solo=exploreIdeas({references:[ref]})
check(solo)
assert.equal(solo.total,1)
const unusual=run('',{references:[byTitle(/orthogonal density expansions of compound sums/)]})
assert.ok(unusual.total>=2)
assert.ok(unusual.records.every(x=>/compound sums/i.test(x.paper.title)))
assert.deepEqual(unusual.ideas,[])
const unrelated=byTitle(/lee-carter/)
const outsider={...ref,journal:'EXT'}
const noisy=indexPapers([outsider,{...unrelated,authors:[ref.title]},ref,{...ref,doi:ref.doi.toUpperCase()}])
assert.equal(run('信度',{papers:noisy}).total,1)
assert.equal(run('再保险',{papers:noisy,references:[outsider]}).total,0)
// Copy availability breaks ties only. It cannot insert a different subject.
const candidates=papers.filter(p=>/\breinsurance\b/i.test(p.title)).slice(0,3)
const [a,b,c]=candidates
const copies=run('再保险',{papers:[...candidates,unrelated],shelf:new Map([[c.doi,{}],[unrelated.doi,{}]]),oa:{[b.doi]:{url:'test'}}})
assert.deepEqual(ids(copies),[c.doi,b.doi,a.doi])
assert.deepEqual(ids(run('再保险',{papers:candidates,oa:{}})),[a.doi,b.doi,c.doi])
console.log('Offline ideas passed on '+papers.length+' catalog titles and '+titles.size+' research designs.')
