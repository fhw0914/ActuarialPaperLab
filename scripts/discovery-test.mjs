import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {discover} from '../discovery.js'
import {indexPapers} from '../library.js'

// All model replies are synthetic. No network or account access.
const load = name => JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)))
const papers = indexPapers(load('papers'))
const oa = load('open_access')
function input(prompt) {
  assert.ok(prompt.length <= 35000)
  return JSON.parse(prompt.split('\nINPUT_JSON\n')[1])
}

async function exercise(topic, terms, relevant) {
  let calls = 0
  const reply = async prompt => {
    calls++
    const query = input(prompt)
    assert.equal(query.topic,topic)
    const selected = query.titles.filter(t => relevant.test(t.title)).map(t => t.id)
    assert.ok(selected.length, 'local shortlist should include relevant titles for '+topic)
    return {terms, selected}
  }
  const result = await discover(topic,papers,oa,reply)
  assert.equal(calls,1)
  const {matches,candidates} = result
  assert.ok(matches.length > 0)
  assert.ok(matches.every(p => papers.includes(p) && relevant.test(p.title)),topic)
  assert.equal(matches.length,new Set(matches.map(p => p.doi)).size)
  assert.ok(candidates.every(p => oa[p.doi] && matches.includes(p)))
  assert.ok(matches.some(p => !oa[p.doi]))
  return result
}

for (const topic of ['再保险','optimal reinsurance']) {
  const {terms,candidates} = await exercise(topic,['reinsurance','Reinsurance','risk'],/reinsurance/i)
  assert.equal(terms.length,1)
  assert.ok(candidates.length >= 15)
  assert.ok(new Set(candidates.slice(0,10).map(p => p.journal)).size > 1)
}
for (const topic of ['未决赔款准备金','claims reserving']) {
  const {candidates} = await exercise(topic,['reserving','IBNR','chain ladder'],/reserving|IBNR|chain.ladder/i)
  assert.ok(candidates.length >= 15)
}
await exercise('死亡率预测',["mortality"],/mortalit(y|ies)/i)
await exercise('尾部相依',['tail dependence'],/tail dependence/i)
await exercise('非寿险',['nonlife'],/non.life|nonlife/i)
const cyber = await exercise('网络风险',['cyber'],/cyber/i)
assert.equal(cyber.candidates.length,Math.min(40,cyber.matches.filter(p => oa[p.doi]).length))

const fixture = indexPapers([
  'Reinsurance for personal lines', 'Reinsurance of credit losses', 'Mortality forecasting',
  'Reinsurance for private pension pools', 'Solvency and cyber risk', 'Dynamic cyber insurance'
].map((title,i) => ({doi:'10.1234/'+i,title,authors:['Author '+i],date:'2025-10-01',journal:'IME'})))
const available = Object.fromEntries(fixture.slice(1).map(p => [p.doi,{url:'https://example.org/paper.pdf'}]))
const {matches,candidates} = await discover('再保险',[...fixture,fixture[1]],available,async prompt => {
  const {titles} = input(prompt)
  assert.equal(titles.length,3)
  return {terms:['reinsurance'],selected:[titles.find(t => t.title.includes('credit')).id,1,1]}
},new Set([fixture[0].doi,fixture[2].doi]))
assert.equal(candidates[0],fixture[0])
assert.equal(matches.length,2)
assert.ok(matches.includes(fixture[1]))
assert.ok(!matches.includes(fixture[3]),'do not re-add rejected titles')
const fallback = await discover('数字化保单攻击',fixture,available,async () =>
  ({terms:['cyber insurance'],selected:[]}))
assert.deepEqual(fallback.candidates,[fixture[5]])
const absent = await discover('双星轨道物理学',fixture,available,async () =>
  ({terms:['binary star orbits'],selected:[]}))
assert.deepEqual(absent.matches,[])
assert.deepEqual(absent.candidates,[])

await assert.rejects(discover(' ',papers,oa,async () => assert.fail()),/研究方向/)
await assert.rejects(discover('保险',papers,oa,async () => {throw new Error('模型不可用')}),/模型不可用/)
for (const bad of [null,{},'text',{terms:[],selected:[]},{terms:['mortality'],selected:[999]},
  {terms:['risk','insurance'],selected:[]},{terms:['mortality'],selected:['10.1234/0']}]) {
  await assert.rejects(discover('死亡率',fixture,oa,async () => bad),/检索/)
}
console.log('Discovery checks passed. All model calls mocked.')
