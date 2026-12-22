// Test the exploration UI without starting a paid task or a research job.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {topicDesk,toResearch,comparisonText} from '../topics.js'
import {example} from '../topic-example.js'
import {rankedExample} from '../topic-ranked-example.js'
import {indexPapers} from '../library.js'
import {register} from '../frontier.js'

const papers=indexPapers(JSON.parse(fs.readFileSync(new URL('../data/papers.json',import.meta.url))))
const lookup=new Map(papers.map(p=>[p.doi,p])),oa={},shelf=new Map()
const [a,b,c,d]=example.records.map(x=>x.paper.doi)
const first=example.ideas[0],question='有时滞时，等待期与理赔记录的权重如何变化？& #'
assert.equal(example.ideas.length,3)
assert.equal(example.records.length,8)
for(const item of example.ideas)for(const id of item.dois)assert.ok(example.records.some(r=>r.paper.doi===id))
assert.ok(example.records.every(r=>!r.note&&!r.paper.abstract))
assert.throws(()=>toResearch(first,'   ',[],lookup))
assert.throws(()=>toResearch(first,'a'.repeat(601),[],lookup))
const params=toResearch(first,question,['10.1111/missing',d,d,b],lookup)
assert.equal(params.get('topic'),question)
assert.equal(params.get('stage'),'assess')
assert.equal(params.get('idea'),first.title)
assert.deepEqual(params.getAll('ref'),[d,b,a])
const md=comparisonText(example,'车险',0,question)
for(const v of [question,b,'主要难点','如何验证','DOI'.toLowerCase()+'.org/',example.ideas[2].title])assert.ok(md.includes(v))

const mount=(local=true,overrides={})=>{
  const events={},messages=[],jobs=[],downloads=[],requests=[]
  const el={innerHTML:'',focus(){},scrollIntoView(){}}
  const nodes={'#topicDesk':el,'#topicSeed':el,'#refCount':{},'#topicPicks':{},'#topicLookup':{},'#topicMatches':{}}
  globalThis.document={querySelector:selector=>nodes[selector],addEventListener:(event,fn)=>events[event]=fn}
  const desk=topicDesk({lookup,papers,oa,shelf,local,localURL:'http://127.0.0.1:8773',
    icon:()=>'',badge:()=>'',register:rows=>register(rows,lookup,oa),
    ready:()=>true,busy:()=>false,navigate:(...args)=>jobs.push(args),
    toast:m=>messages.push(m),download:(...args)=>downloads.push(args),
    pop:(...args)=>messages.push(args.join(' ')),process:async(...args)=>{
      requests.push(args[0])
      throw new Error('无法连接 <test>')
    },...overrides})
  const click=topic=>events.click({target:{closest:()=>({dataset:{topic}})}})
  const input=(id,value)=>events.input({target:{id,value}})
  const submit=()=>events.submit({target:{id:'topicForm'},preventDefault(){}})
  return {desk,el,click,input,submit,messages,jobs,downloads,requests}
}
{
  const {desk,el,click,input,submit,messages,jobs,downloads,requests}=mount()
  const html=desk.render('ref='+encodeURIComponent(a))
  assert.match(html,/Weekly dynamic motor insurance/)
  assert.match(html,/1 \/ 3/)
  assert.match(desk.render('ref='+encodeURIComponent(b)),/2 \/ 3/)
  await click('add:'+c)
  await click('add:'+d)
  assert.match(messages.pop(),/已选三篇/)
  await click('remove:2')
  await submit()
  assert.match(el.innerHTML,/选择这个方向/)
  assert.equal(requests.length,0)
  assert.match(desk.render('example'),/续保时零报案应获多少优待/)
  await click('choose:0')
  input('topicBrief',question)
  await click('choose:1')
  assert.doesNotMatch(el.innerHTML,/等待期与理赔记录/)
  await click('choose:0')
  assert.match(el.innerHTML,/等待期与理赔记录/)
  assert.equal(jobs.length,0)
  await click('export')
  assert.ok(downloads[0][1].includes(question))
  await click('continue')
  assert.equal(jobs.length,1)
  const [route,fields]=jobs[0]
  assert.equal(route,'research')
  const q=new URLSearchParams(fields)
  assert.equal(q.get('topic'),question)
  assert.equal(q.get('stage'),'assess')
  assert.deepEqual(q.getAll('ref'),[a,b,c])
  assert.equal(requests.length,0)
  assert.match(desk.render(),/等待期与理赔记录/)
  await click('edit')
  input('topicSeed','<script>unsafe</script>再保险')
  assert.doesNotMatch(desk.render(),/<script>|返回上次比较/)
  await click('deep')
  assert.equal(requests.length,1)
  assert.match(el.innerHTML,/无法连接 &lt;test&gt;/)
  assert.match(el.innerHTML,/快速探索/)
  assert.doesNotMatch(el.innerHTML,/<script>/)
  await click('reset')
  await submit()
  assert.ok(messages.pop().includes('请填写'))
}
{
  const {desk,input,click,messages,requests,jobs}=mount(false)
  desk.render('ref='+encodeURIComponent(a))
  input('topicSeed','车险')
  input('topicExcerpt','Private file text')
  await click('deep')
  assert.equal(requests.length,0)
  assert.equal(jobs.length,0)
  assert.match(messages[0],/127\.0\.0\.1:8773\/#ideas\//)
  assert.ok(messages[0].includes(encodeURIComponent(encodeURIComponent(a))))
  assert.doesNotMatch(messages[0],/Private/)
}
{
  const id='10.9999/other',stages=[]
  const note='A synthetic abstract for the selected reference.'
  let lookups=0
  const {desk,input,click,el,jobs,downloads}=mount(true,{
    literature:async(terms,ids)=>{
      if(lookups++)throw new Error('offline')
      assert.deepEqual([terms,ids],[[],[id]])
      return {records:[{doi:id,title:'Reinsurance retention levels',year:2020,journal:'Test',
        authors:[{family:'Example'}],scope:'abstract',note}]}
    },
    process:async(_,run)=>run(stage=>async prompt=>{
      stages.push(stage)
      if(stage==='search')return JSON.stringify({terms:['reinsurance retention'],selected:[]})
      const r=JSON.parse(prompt.split('\nINPUT_JSON\n')[1]).records.find(x=>x.chosen)
      assert.equal(r.note,note)
      assert.equal(r.scope,'abstract')
      const {dois,...fields}=first
      return JSON.stringify({summary:'待核实该假设。',records:[{id:r.id,reason:'基准待核对。'}],ideas:[{...fields,ids:[r.id]}]})
    },null,()=>{})
  })
  desk.render('再保险')
  input('topicLookup',id)
  await click('doi')
  assert.match(el.innerHTML,/Reinsurance retention levels/)
  await click('add:'+id)
  await click('deep')
  assert.deepEqual(stages,['search','propose'])
  assert.match(el.innerHTML,/GPT 深度探索/)
  assert.match(el.innerHTML,/未取得 Crossref 结果/)
  assert.ok(el.innerHTML.includes(note))
  assert.equal(jobs.length,0)
  await click('export')
  assert.ok(downloads[0][1].includes(id))
  await click('choose:0')
  await click('continue')
  assert.deepEqual(new URLSearchParams(jobs[0][1]).getAll('ref'),[id])
}
{
  const {desk,click,el,jobs,requests,downloads}=mount()
  const html=desk.render('ranking')
  assert.match(html,/推荐排序/)
  assert.match(html,/69 页/)
  assert.doesNotMatch(html,/已选中，编辑问题/)
  assert.equal(rankedExample.ideas.length,3)
  assert.ok(rankedExample.records.every(r=>!r.note&&!r.paper.abstract))
  for(const [i,{evaluation:v}] of rankedExample.ideas.entries()){
    assert.equal(v.rank,i+1)
    assert.ok(new Set(v.evidence.map(x=>x.doi)).size>=2)
    for(const x of v.evidence){
      assert.ok(!x.quote&&!x.start&&!x.key)
      assert.ok(rankedExample.fullText.read.some(s=>s.doi===x.doi&&x.page<=s.pages&&x.page>0))
    }
  }
  await click('choose:1')
  assert.match(el.innerHTML,/已选中，编辑问题/)
  assert.equal(jobs.length,0)
  await click('export')
  assert.match(downloads[0][1],/推荐顺序 2/)
  assert.match(downloads[0][1],/PDF 第 12 页/)
  await click('continue')
  assert.equal(requests.length,0)
  const q=new URLSearchParams(jobs[0][1])
  assert.equal(q.get('stage'),'assess')
  assert.equal(q.get('idea'),rankedExample.ideas[1].title)
}
delete globalThis.document
console.log('Topic UI selection, switching, edits, DOI handoff, public mode, safe preview and export passed.')
