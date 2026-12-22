import assert from 'node:assert/strict'
import {parseReferee,reviewRound,pendingRound,panelMarkdown,roundJournals,reviewPrompt,MAX_FOCUS,MAX_PROMPT} from '../panel.js'
const issue={section:'2',quote:'excerpt missing',severity:'minor',problem:'check the cap',fix:'explain its units'}
const msg=(issues=[])=>JSON.stringify({decision:issues.length?'minor':'ready',summary:'session-only remark',issues})
const paper='Some manuscript. A concrete quotation.'
assert.throws(()=>parseReferee('bad JSON',paper,'IME'))
assert.throws(()=>parseReferee('{"decision":"ready","summary":"x","issues":[{}]}',paper,'IME'))
assert.equal(parseReferee(msg([issue]),paper,'SAJ').issues[0].verified,false)
const match={...issue,quote:'concrete quotation'}
assert.ok(parseReferee(msg([match]),paper,'SAJ').issues[0].verified)
const r={version:0,reviews:[]}
const d={title:'Local',body:paper,versions:[{body:paper}],panel:[r]}
let saved=0
const review=ask=>reviewRound(d,r,[],ask,()=>saved++,()=>{})
await assert.rejects(review(async prompt=>{
  if(saved===2)throw new Error('stopped')
  assert.ok(prompt.includes(paper))
  assert.ok(!prompt.includes('session-only remark'))
  return msg([match])
}))
assert.equal(saved,2)
assert.equal(pendingRound(d),r)
d.body='edited'
assert.equal(pendingRound(d),null)
await assert.rejects(review(async()=>msg()))
d.body=paper
await review(async prompt=>{
  assert.ok(!prompt.includes('session-only remark'))
  return msg()
})
assert.equal(saved,4)
assert.deepEqual(r.reviews.map(s=>s.journal),['ASTIN','IME','SAJ','NAAJ'])
assert.equal(pendingRound(d),null)
assert.ok(panelMarkdown(d).includes('concrete quotation'))
console.log('Independent prompts, verified anchors, stale drafts, interrupted rounds and export passed.')

// Standalone submissions use a pinned version, custom journal selection and
// the complete V7 report. No model, PDF library, browser or network required.
const tex=String.raw`\section{Two layers}
The original
  two layer estimate uses $\beta$.
One quote occurs twice.
One quote occurs twice.
\begin{equation}
\mathcal{E}(x)=\alpha+\beta
\end{equation}
A unique plain-language anchor before the calculation.
`
const full={
  decision:'major',summary:'比较分层合同的成本，估计边际付款率。',
  strengths:['第 2 节区分了两类合同。'],suggestions:['优先核实基准的费用定义。'],
  rationale:'对照条件影响合同排序。',limitations:'未提供逐笔数据。',
  issues:[
    {section:'Eq. (2)',severity:'major',quote:'The original two layer estimate',problem:'缺少基准。',fix:'对齐费用。'},
    {section:'Eq. (2)',severity:'minor',quote:'One quote occurs twice.',anchor:'unique plain-language anchor',problem:'记号未解释。',fix:'列出单位。'}
  ]
}
const json=obj=>JSON.stringify({...full,...obj})
function submission(journals,body=tex){
  const round={version:0,reviews:[],journals,focus:'检查费用与阈值',sha:'archived-version'}
  return {title:'费用与阈值',body,versions:[{body}],panel:[round]}
}
assert.deepEqual(roundJournals({}),['ASTIN','IME','SAJ','NAAJ'])
for(const journals of [[],['NA'],['IME','IME'],['__proto__'],'IME',null])
  assert.throws(()=>roundJournals({journals}),/期刊/)
assert.throws(()=>reviewPrompt('IME','  '),/正文/)
assert.throws(()=>reviewPrompt('IME',tex,[],'长'.repeat(MAX_FOCUS+1)),/审稿重点/)
assert.throws(()=>reviewPrompt('FAKE',tex),/期刊/)
for(const invalid of [{strengths:[]},{suggestions:['']},{rationale:null},{limitations:[]},
  {decision:'reject',issues:[issue]},{decision:'minor'},{decision:'ready'},{issues:[]}])
  assert.throws(()=>parseReferee(json(invalid),tex,'IME',true))
assert.throws(()=>parseReferee(msg([issue]),tex,'IME',true))
const duplicate=parseReferee(msg([{...issue,quote:'One quote occurs twice.'}]),tex,'IME').issues[0]
assert.equal(duplicate.verified,false)
assert.match(duplicate.location,/多处/)
const regexLiteral=String.raw`\alpha.[a+] \sum_{t=0}^x`
const special=parseReferee(msg([{...issue,quote:regexLiteral}]),regexLiteral.replace(' ','\n '),'IME').issues[0]
assert.equal(special.verified,true)
assert.equal(special.quote,regexLiteral.replace(' ','\n '))
const one=submission(['NAAJ'])
const first=one.panel[0],prior=structuredClone(one.versions)
const ticks=[]
let calls=0
await reviewRound(one,first,[],async prompt=>{
  calls++
  assert.ok(prompt.endsWith(tex))
  assert.match(prompt,/North American Actuarial Journal/)
  assert.match(prompt,/检查费用与阈值/)
  assert.match(prompt,/不得杜撰/)
  assert.match(prompt,/不输出修订稿/)
  return '```json\n'+json()+'\n```'
},()=>{},(...args)=>ticks.push(args))
assert.equal(calls,1)
assert.deepEqual(ticks,[['NAAJ',0,1]])
assert.deepEqual(one.versions,prior)
assert.equal(one.body,tex)
assert.equal(pendingRound(one),null)
const [lead,secondary]=first.reviews[0].issues
assert.match(lead.location,/第 2–3 行/)
assert.equal(lead.quote,'The original\n  two layer estimate')
assert.match(secondary.location,/相邻原句/)
for(const a of [lead,secondary]){
  assert.equal(a.verified,true)
  assert.equal(tex.slice(a.start,a.end),a.quote)
}
const report=panelMarkdown(one)
for(const marker of ['1/1','审稿重点','具体优点','贡献概述','关键问题','次要意见','后续建议','决定依据','核验局限',
  full.strengths[0],full.suggestions[0],full.rationale,full.limitations,lead.quote,secondary.quote,'archived-version'])
  assert.ok(report.includes(marker),marker)
assert.equal(report.includes('0/4'),false)
assert.throws(()=>panelMarkdown(one,1),/轮次/)
const two=submission(['SAJ','IME'])
const rr=two.panel[0],evidence={extracts:[{title:'Earlier result',quote:'only in the reference'}]}
const incomplete=async prompt=>{
  assert.ok(prompt.includes('Earlier result'))
  if(rr.reviews.length)throw new Error('stop now')
  return json()
}
await assert.rejects(reviewRound(two,rr,evidence,incomplete),/stop now/)
assert.equal(rr.reviews.length,1)
assert.equal(pendingRound(two),rr)
assert.match(panelMarkdown(two),/待评期刊为 IME/)
await reviewRound(two,rr,evidence,async prompt=>{
  assert.ok(!prompt.includes(full.rationale))
  assert.match(prompt,/Insurance: Mathematics and Economics/)
  return json({issues:[{...full.issues[0],quote:'only in the reference'}]})
})
assert.equal(rr.reviews[1].issues[0].verified,false)
assert.deepEqual(rr.reviews.map(j=>j.journal),['SAJ','IME'])
assert.equal(pendingRound(two),null)
const archived=structuredClone(r)
archived.version=1
archived.reviews[0].issues[0].response='历史答复'
archived.response='本轮记录'
two.versions.push({body:paper})
two.panel.push(archived)
const older=panelMarkdown(two,1)
assert.ok(older.includes('4/4')&&older.includes('历史答复')&&older.includes('本轮记录'))
assert.ok(!older.includes(full.summary))
assert.ok(panelMarkdown(two,0).includes(full.summary))
assert.ok(panelMarkdown(two).includes('第 2 轮 · V2'))
const corrupted=submission(['IME'])
await assert.rejects(reviewRound(corrupted,corrupted.panel[0],[],async()=>{
  corrupted.panel[0].focus='不同的要求'
  return json()
}),/重点发生变化/)
assert.equal(corrupted.panel[0].reviews.length,0)
const outdated=submission(['ASTIN'])
await assert.rejects(reviewRound(outdated,outdated.panel[0],[],async()=>{
  outdated.versions[0].body+='edited'
  return json()
}),/原稿发生变化/)
assert.equal(outdated.panel[0].reviews.length,0)
const raw=String.raw`\begin{align} a&=b \end{align}
`
const longTex=raw.repeat(6800)+'UNIQUE END OF MANUSCRIPT'
const large=submission(['ASTIN'],longTex)
await reviewRound(large,large.panel[0],[],async prompt=>{
  assert.ok(prompt.endsWith(longTex))
  return json({decision:'ready',issues:[]})
})
assert.equal(large.panel[0].reviews.length,1)
const shortest=roundJournals({}).map(k=>[k,reviewPrompt(k,'A',[],first.focus).length])
  .sort(([,a],[,b])=>a-b)
const boundary='A'.repeat(MAX_PROMPT-shortest[0][1]+1)
const selected=[shortest[0][0],shortest.at(-1)[0]]
assert.equal(reviewPrompt(selected[0],boundary,[],first.focus).length,MAX_PROMPT)
const over=submission(selected,boundary)
let paid=0
await assert.rejects(reviewRound(over,over.panel[0],[],async()=>{paid++;return json()}),/未截断原稿/)
assert.equal(paid,0)
assert.equal(over.panel[0].reviews.length,0)
assert.throws(()=>reviewPrompt('IME',tex,[{quote:'x'.repeat(MAX_PROMPT)}]),/超过本机/)
console.log('V7 custom panels, isolated opinions, full TeX, exact anchors, export, preflight and V6 history passed.')
