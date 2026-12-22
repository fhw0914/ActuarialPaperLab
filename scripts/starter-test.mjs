import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indexPapers,journals,doiLink} from '../library.js'
import {starter} from '../starter.js'

const data = JSON.parse(readFileSync(new URL('../data/papers.json',import.meta.url),'utf8'))
const papers = Object.freeze(indexPapers(data).map(p=>Object.freeze(p)))
const all = topic => starter(topic,papers,Infinity)
const dois = result => result.entries.map(({paper})=>paper.doi).sort()

for (const [cn,en] of [
  ['重尾风险下的最优再保险','Optimal reinsurance with heavy-tailed losses'],
  ['赔款准备金','claims reserving'],
  ['相依赔款的准备金估计','Dependent claims reserving'],
  ['线性风险分担','Linear risk-sharing'],
  ['非寿险定价','Non-life insurance pricing'],
  ['机器学习在赔款准备金估计中的应用','Machine learning for claims reserving'],
  ['扭曲风险度量下的最优再保险','Optimal reinsurance under distortion risk measures'],
  ['随机死亡率与长寿风险','Stochastic mortality and longevity risk'],
  ['股利','Dividends'],
  ['尾部相依','Tail dependence'],
  ['网络风险','Cyber risks'],
  ['已发生未报告赔款','IBNR'],
  ['Lee–Carter 死亡率模型','Lee-Carter mortality model']
]) {
  const result = all(cn)
  assert.ok(result.total>0,cn)
  assert.deepEqual(dois(result),dois(all(en)),en)
  assert.deepEqual(Object.keys(result.counts),Object.keys(journals))
  const counts = Object.fromEntries(Object.keys(journals).map(j=>[j,0]))
  const unique = new Set()
  for(const {paper,matched,reason} of result.entries) {
    assert.ok(papers.includes(paper),'use original record')
    assert.ok(!unique.has(paper.doi))
    unique.add(paper.doi)
    counts[paper.journal]++
    assert.ok(matched.length>0)
    assert.ok(matched.every(t=>paper.heading.includes(t) && reason.includes(t)))
  }
  assert.equal(unique.size,result.total)
  assert.deepEqual(result.counts,counts)
  const short = starter(cn,papers,2)
  assert.equal(short.total,result.total)
  assert.deepEqual(short.counts,counts)
  assert.deepEqual(short.entries,result.entries.slice(0,2))
}

const machine = all('机器学习在赔款准备金估计中的应用')
assert.deepEqual(machine.directions,['赔款准备金'])
assert.deepEqual(machine.methods,['机器学习'])
assert.ok(machine.terms.includes('machine learning'))
assert.ok(machine.entries.every(e=>/reserving|ibnr|loss reserve/i.test(e.paper.title)))
assert.ok(machine.entries.every(e=>e.matched.length>=2))
const nonLife = papers.find(p=>/non-life insurance/i.test(p.heading))
assert.equal(starter('寿险',[nonLife]).total,0)
assert.equal(starter('非寿险',[nonLife]).total,1)
assert.ok(all('IBNR').entries.every(e=>/ibnr|incurred but not reported/i.test(e.paper.title)))
assert.ok(all('重尾风险下的最优再保险').entries.every(e=>!e.reason.includes('extreme') || e.reason.includes('相邻术语')))
assert.ok(all('扭曲风险度量下的最优再保险').entries.every(e=>/distort/i.test(e.paper.title)))
assert.ok(all('尾部相依').entries[0].matched.includes('tail dependence'))
const longQuery='车险经验定价，考虑非平稳报案延迟下的负信度与 Poisson 预测。对比 On the ordering of credibility factors。'
const preview=starter(longQuery,papers)
assert.equal(preview.entries[0].paper.doi,'10.1016/j.insmatheco.2021.10.005')
assert.match(preview.entries[0].reason,/直接提及/)
assert.ok(preview.entries.some(e=>/reporting delays/i.test(e.paper.title)))
assert.ok(preview.relatedCount>0)
assert.deepEqual(preview.entries,all(longQuery).entries.slice(0,6))
assert.equal(all('On the ordering of credibility factors').entries[0].paper.doi,'10.1016/j.insmatheco.2021.10.005')

// A paper from another venue, author metadata, or a title matching only
// the method must not be used to fill a sparse result.
const only = all('再保险的边际赔付函数')
const paper = only.entries.find(e=>e.paper.doi==='10.1016/j.insmatheco.2015.12.003').paper
const other = papers.find(p=>p.title.includes('Lee-Carter') && !/reinsurance/i.test(p.title))
const noisy = indexPapers([paper,paper,{...paper,doi:paper.doi.toUpperCase()},
  {...paper,doi:'',journal:'IME'},{...paper,journal:'EXT'},
  {...other,authors:[paper.title]}])
assert.equal(starter('再保险的边际赔付函数',noisy,20).total,1)
assert.equal(starter('再保险与 Lee-Carter 模型',noisy).total,0)
assert.equal(starter('再保险',[{...paper,journal:'EXT'}]).total,0)
assert.equal(starter('再保险',[other]).total,0)
assert.equal(starter('再保险',[paper],0).entries.length,0)
assert.equal(starter('再保险',[paper],0).total,1)
const raw = data.find(p=>p.doi===paper.doi)
assert.equal(starter('再保险',[raw]).entries[0].paper,raw)
assert.equal(starter(doiLink(paper),papers).entries[0].paper,paper)
assert.equal(starter(paper.doi.toUpperCase(),papers).total,1)
for(const topic of ['',null,'保险精算研究','保险与风险','insurance and risk','Quantifying binary star orbits','双星轨道物理学']) {
  const empty = starter(topic,papers)
  assert.equal(empty.total,0)
  assert.deepEqual(empty.entries,[])
  assert.ok(Object.values(empty.counts).every(n=>n===0))
}

// Run on every catalog year separately. No cutoff year, ranking bonus,
// or small output limit should change the number of matching titles.
const years = [...new Set(papers.map(p=>p.date.slice(0,4)))]
for(const topic of ['再保险','年金','死亡率预测','车险定价','破产概率','巨灾','可信度理论']) {
  const yearly = years.map(y=>starter(topic,papers.filter(p=>p.date.startsWith(y)),1))
  assert.equal(yearly.reduce((n,r)=>n+r.total,0),all(topic).total)
}
console.log('Starter checks passed on '+papers.length+' catalog records across '+years.length+' years.')
