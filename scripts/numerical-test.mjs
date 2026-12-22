// Exercise the actual Python worker with a deterministic plan, without a model.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {planExperiment,insertSimulation,simulationBlock,chartSVG,chartTex,chart,previewBlock,assertExperiment} from '../numerical.js'
import {register,rankClosest,searchTerms} from '../frontier.js'
import {toLatex} from '../latex.js'
const py=(code,input={})=>JSON.parse(execFileSync('python3',['-c',
  "import sys,json;sys.path.insert(0,'scripts');import experiment;print(json.dumps("+code+"))"],
  {input:JSON.stringify(input),encoding:'utf8'}))
const catalog=py('experiment.catalog()')
const run=plan=>py('experiment.execute(json.load(sys.stdin))',plan)
for(const [name,spec] of Object.entries(catalog)){
  const plan={...spec.example,draws:2000}
  const input={catalog,topic:'Test contract',core:'Hypothetical case.',assessment:{title:name}}
  const link='The rule changes when x>0. Check the boundary x<1.'
  const result=await planExperiment(input,async()=>JSON.stringify({plan,link}),run)
  const block=simulationBlock(result)
  const paper=insertSimulation('## 4. Application\n\n## 5. Robustness',result)
  assert.ok(block.includes('x>0')&&block.includes('x<1'))
  assert.ok(previewBlock(block).includes('x&gt;0')&&previewBlock(block).includes('x&lt;1'))
  assert.ok(!previewBlock(block.replace(link,'<iframe src="example">')).includes('<iframe'))
  assert.ok(paper.includes(block)&&paper.indexOf(block)<paper.indexOf('## 5.'))
  assert.equal(chart(block).points.length,plan.grid.length)
  assert.equal(chartSVG(block).match(/<circle /g).length,plan.grid.length)
  assert.ok(chartTex(block).includes('\\begin{picture}'))
  assert.ok(toLatex(paper).includes('\\begin{picture}'))
  assertExperiment(paper,paper+' More text.')
  assert.throws(()=>assertExperiment(paper,paper.replace('Table 1.','Table 9.')))
  assert.throws(()=>insertSimulation(paper,result))
  assert.equal(block.includes('Paired SE'),name==='paired')
}
const dense='| x | Estimate | Exact | MC SE |\n| 1.0000001 | 0 | 0 | 0 |\n| 1.0000002 | 0 | 0 | 0 |'
assert.equal(chart(dense).axis,'Table row')
assert.equal(chart(dense.replace('0 |','oops |')),null)
assert.deepEqual(searchTerms(['Lévy / ruin, capital','https://example.org','a@b.com','??']),['Levy ruin capital'])
const p={title:'Financial fairness',date:'2021',authors:['A'],doi:'10.1017/example',journal:'ASTIN'}
const index=new Map([[p.doi,p]]),oa={}
register([{...p,title:'Duplicate preprint',oa:{url:'https://arxiv.org/pdf/1234.5678'}}],index,oa)
assert.equal(index.get(p.doi),p)
assert.ok(oa[p.doi])
await assert.rejects(rankClosest('Topic',[p],async()=>({ranked:[{id:2,reason:'Invalid'}]})))
console.log('Verified all seven local simulation types, chart/TeX output, marker integrity and search input checks.')
