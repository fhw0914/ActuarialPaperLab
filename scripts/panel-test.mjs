import assert from 'node:assert/strict'
import {criteria,reviewGuidance} from '../criteria.js'
import {parseReferee,reviewRound,pendingRound,panelMarkdown,responseChecklist,panelSummary,roundJournals,reviewPrompt,
  studyExcerpts,frozenExcerpts,scopeNote,checkLabels,MAX_FOCUS,MAX_PROMPT} from '../panel.js'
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
const detailed='复核网络的需求与各类割。'.repeat(200)
assert.equal(parseReferee(json({rationale:detailed}),full.issues[0].quote,'SAJ',true).rationale,detailed)
assert.throws(()=>parseReferee(json({rationale:'a'.repeat(6001)}),'text','SAJ',true),/不完整/)
const checks=criteria.map(({id},i)=>({
  id,status:['sound','minor','major','uncertain','sound','na'][i],
  note:['第 1 节明确费率适用哪项合同。','第 2 节的费用上限尚缺单位。','式 (2) 未说明边际导数可交换。',
    '缺少与原基准同口径的费用表。','摘要列出适用的合同范围。','仅介绍历史定价沿革，没有可检验的边界命题。'][i]
}))
const rubricReply=(changes={})=>json({checks,...changes})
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

// A failed transport and a malformed response are separate checkpoints.
// Neither should leak its payload into the archive or block the other seats.
const multi=submission(['ASTIN','IME','SAJ','NAAJ'])
const open=multi.panel[0],frozen=structuredClone(multi.versions)
const checkpoints=[],progress=[]
let currentUsage=null
const run=(ask,only,save=()=>checkpoints.push(structuredClone(open)))=>
  reviewRound(multi,open,[],ask,save,(...event)=>progress.push(event),
    {independent:true,only,usage:()=>currentUsage})
let sent=0
await run(async prompt=>{
  assert.ok(prompt.endsWith(tex))
  assert.ok(!prompt.includes(full.rationale))
  currentUsage={input_tokens:100,output_tokens:25,cached_input_tokens:12}
  switch(++sent){
    case 1:return json()
    case 2:currentUsage=null;throw new Error('sensitive error text')
    case 3:return 'sensitive malformed response'
    case 4:return json({issues:[{...full.issues[0],quote:'original two layer estimate uses'}]})
  }
})
assert.deepEqual(progress,[['ASTIN',0,4],['IME',1,4],['SAJ',2,4],['NAAJ',3,4]])
assert.equal(checkpoints.length,4)
assert.deepEqual(checkpoints.map(r=>r.reviews.length),[1,1,1,2])
assert.deepEqual(open.attempts.map(a=>a.status),['done','failed','invalid','done'])
assert.ok(open.attempts.every(a=>Number.isInteger(a.elapsedMs)&&a.elapsedMs>0))
assert.ok(!JSON.stringify(multi).includes('sensitive'))
assert.equal(pendingRound(multi),open)
const summary=panelSummary(open,tex)
assert.deepEqual(summary.seats.map(s=>s.state),['大修','请求失败','报告无效','大修'])
assert.deepEqual(summary.seats.map(s=>s.tokens),['125','—','125','125'])
assert.equal(summary.seats[0].major,1)
assert.equal(summary.seats[0].minor,1)
assert.equal(summary.seats[1].major,undefined)
assert.equal(summary.total,3)
assert.equal(summary.verified,3)
assert.equal(summary.shared.length,1)
assert.equal(summary.shared[0].quote,'original\n  two layer estimate')
assert.deepEqual(summary.shared[0].refs.map(x=>x.journal),['ASTIN','NAAJ'])
const partial=panelMarkdown(multi)
for(const marker of ['审稿总览','多席引用的原文 · 1 处','原文定位','原稿第 2–3 行','各席请求记录',
  '待评期刊为 IME、SAJ','| ASTIN | 大修 | 1 | 1 | 2 / 2 |','| IME | 请求失败 | — | — |',
  'SAJ · 第 1 次 · 报告无效','输入 100 · 输出 25','original\n  two layer estimate'])
  assert.ok(partial.includes(marker),marker)
// One chosen retry, then the remaining failed seat. Already completed
// journals are never requested, including a repeated button action.
const retry=async prompt=>{
  sent++
  currentUsage={input_tokens:260,output_tokens:40}
  if(sent===5)assert.match(prompt,/Scandinavian Actuarial Journal/)
  else assert.match(prompt,/Insurance: Mathematics and Economics/)
  return json({decision:'ready',issues:[]})
}
await assert.rejects(run(retry,'other'),/送审范围/)
await run(retry,'NAAJ')
await run(retry,'SAJ')
await run(retry,'SAJ')
assert.equal(sent,5)
assert.equal(pendingRound(multi),open)
await run(retry)
await run(retry)
assert.equal(sent,6)
assert.equal(open.reviews.length,4)
assert.equal(pendingRound(multi),null)
assert.deepEqual(panelSummary(open,tex).seats.map(s=>s.tokens),['125','300*','425','125'])
assert.deepEqual(multi.versions,frozen)
assert.equal(multi.body,tex)
assert.match(panelMarkdown(multi),/IME · 第 2 次 · 已完成/)
assert.ok(!panelMarkdown(multi).includes('待评期刊'))
assert.deepEqual(panelSummary(open,'edited').shared,[])
assert.equal(panelSummary(open,'edited').verified,0)

// A hard stop, mutation or failed save must prevent subsequent requests.
for(const limit of ['abort','mutation','save']){
  const stop=submission(['ASTIN','IME'])
  const round=stop.panel[0]
  let requests=0
  await assert.rejects(reviewRound(stop,round,[],async()=>{
    requests++
    if(limit==='abort')throw new DOMException('stop','AbortError')
    if(limit==='mutation')stop.body='different'
    return json()
  },()=>{if(limit==='save')throw new Error('out of storage')},()=>{},{independent:true}))
  assert.equal(requests,1)
  if(limit==='abort')assert.equal(round.attempts[0].status,'stopped')
  if(limit==='mutation')assert.equal(round.reviews.length,0)
}

// Group only genuine shared intervals in the same immutable manuscript.
// The middle quotation overlaps two others with no three-way intersection.
const line='First insurance layer and second insurance layer and final attachment.'
const groupRound={journals:['ASTIN','IME','SAJ'],reviews:[]}
function quoteSeat(journal,quotes,body=line){
  return parseReferee(msg(quotes.map(quote=>({...issue,quote}))),body,journal)
}
groupRound.reviews.push(quoteSeat('ASTIN',['First insurance layer']),
  quoteSeat('IME',['insurance layer and second insurance layer']),
  quoteSeat('SAJ',['second insurance layer and final attachment.']))
const chain=panelSummary(groupRound,line)
assert.deepEqual(chain.shared.map(span=>span.refs.map(x=>x.journal)),[['ASTIN','IME'],['IME','SAJ']])
assert.equal(chain.shared[0].quote,'insurance layer')
assert.equal(chain.shared[1].quote,'second insurance layer')
for(const span of chain.shared)assert.equal(line.slice(span.start,span.end),span.quote)
const onlyOne=quoteSeat('ASTIN',['First insurance layer','First insurance layer'])
assert.equal(panelSummary({reviews:[onlyOne]},line).shared.length,0)
const forced=quoteSeat('IME',['insurance layer'])
Object.assign(forced.issues[0],{verified:true,start:6,end:21})
assert.equal(panelSummary({reviews:[onlyOne,forced]},line).shared.length,0)
assert.equal(panelSummary({reviews:[onlyOne,forced]},line).verified,2)
const tooShort=quoteSeat('IME',['layer and second'])
assert.equal(panelSummary({reviews:[onlyOne,tooShort]},line).shared.length,0)
const neighbor=quoteSeat('IME',['unique plain-language anchor'],tex)
const adjacentRound={reviews:[first.reviews[0],neighbor]}
assert.equal(panelSummary(adjacentRound,tex).shared[0].refs.find(x=>x.journal==='NAAJ').adjacent,true)
assert.match(panelMarkdown({versions:[{body:tex}],panel:[{...adjacentRound,version:0}]}),/NAAJ · 次要 1 · 以相邻原句定位/)
console.log('V8 seat recovery, independent retries, cancelled requests, per-attempt usage, shared excerpts and comparison export passed.')

// A V10 round applies the same author-facing checks to every seat, even the
// editor's original four-seat layout with no explicit list or focus.
{
  assert.deepEqual(criteria.map(c=>c.id),['contribution','model','proof','evidence','writing','challenge'])
  const parse=reply=>parseReferee(reply,tex,'IME',true,1)
  for(const bad of [null,[],checks.slice(1),[...checks,checks[0]],[checks[1],...checks.slice(1)],
    ...[{id:'extra'},{status:'accepted'},{status:'__proto__'},{note:' '},{note:42}].map(change=>
      [{...checks[0],...change},...checks.slice(1)])]){
    assert.throws(()=>parse(json({checks:bad})),/六维/)
  }
  assert.throws(()=>parse(json()),/六维/)
  assert.throws(()=>parse(rubricReply({decision:'ready',issues:[]})),/六维/)
  assert.deepEqual(parse(rubricReply({checks:[...checks].reverse()})).checks,checks)
  assert.throws(()=>reviewPrompt('IME',tex,[],'',2),/审稿标准/)
  assert.throws(()=>reviewPrompt(selected[0],boundary,[],first.focus,1),/未截断原稿/)
  const editor={version:0,rubricVersion:1,reviews:[]}
  const doc={title:'Editor',body:tex,versions:[{body:tex}],panel:[editor]}
  const prompts=[]
  await assert.rejects(reviewRound(doc,editor,[],async prompt=>{
    prompts.push(prompt)
    return prompts.length===2?json():rubricReply()
  }),/六维/)
  assert.deepEqual(editor.reviews.map(r=>r.journal),['ASTIN'])
  assert.equal(pendingRound(doc),editor)
  await reviewRound(doc,editor,[],async prompt=>{prompts.push(prompt);return rubricReply()})
  assert.equal(prompts.length,5)
  assert.equal(pendingRound(doc),null)
  assert.equal(editor.reviews.length,4)
  for(const p of prompts){
    assert.ok(p.endsWith(tex)&&p.includes(reviewGuidance)&&p.includes('不得预测录用'))
    assert.ok(!p.includes(checks[0].note)&&!p.includes(full.rationale))
    assert.deepEqual(JSON.parse(p.split('\n').find(s=>s.startsWith('{"decision"'))).checks.map(c=>c.id),
      criteria.map(c=>c.id))
  }
  assert.deepEqual(panelSummary(editor,tex).dimensions[0].cells.map(c=>c.journal),roundJournals({}))
  const stale=submission(['IME'])
  stale.panel[0].rubricVersion=1
  await assert.rejects(reviewRound(stale,stale.panel[0],[],async()=>{
    stale.versions[0].body='New manuscript'
    return rubricReply()
  }),/原稿发生变化/)
  assert.equal(stale.panel[0].reviews.length,0)
  const drift=submission(['NAAJ'])
  drift.panel[0].rubricVersion=1
  await assert.rejects(reviewRound(drift,drift.panel[0],[],async()=>{
    delete drift.panel[0].rubricVersion
    return rubricReply()
  }),/标准发生变化/)
  assert.equal(drift.panel[0].reviews.length,0)
}
{
  const copy=submission(['SAJ','IME','NAAJ'])
  const round=copy.panel[0]
  round.rubricVersion=1
  let count=0
  const resume=(ask,only)=>reviewRound(copy,round,[],async p=>{
    count++
    assert.ok(p.endsWith(tex)&&p.includes(round.focus)&&p.includes(reviewGuidance))
    assert.ok(!p.includes(checks[1].note))
    return ask(p)
  },()=>{},()=>{},{independent:true,only})
  await resume(()=>count===1?json({checks:checks.slice(1)}):rubricReply())
  assert.equal(count,3)
  assert.deepEqual(round.attempts.map(a=>a.status),['invalid','done','done'])
  assert.deepEqual(panelSummary(round,tex).dimensions[0].cells[0],{journal:'SAJ',status:null,note:null})
  assert.match(panelMarkdown(copy),/\| 共用标准 \| SAJ \| IME \| NAAJ \|/)
  assert.ok(panelMarkdown(copy).includes('| '+criteria[0].label+' | — | 依据充分 | 依据充分 |'))
  await resume(()=>assert.fail('completed seat replayed'),'IME')
  await resume(p=>{
    assert.match(p,/Scandinavian Actuarial Journal/)
    return rubricReply({checks:checks.map(c=>c.id==='contribution'?{...c,status:'uncertain',note:'需补充甲合同的基准。'}:c)})
  },'SAJ')
  assert.equal(count,4)
  assert.equal(pendingRound(copy),null)
  const md=panelMarkdown(copy)
  assert.ok(md.includes('| '+criteria[0].label+' | 待核实 | 依据充分 | 依据充分 |'))
  for(const c of checks)assert.ok(md.includes(c.note)&&md.includes(checkLabels[c.status]))
  assert.match(responseChecklist(copy),/六维审查对照/)
  assert.equal((md.match(/#### 六维审查依据/g)||[]).length,3)
  // Keep a half-finished older submission on its original protocol.
  const old=submission(['IME','SAJ'])
  old.panel[0].reviews.push(parseReferee(json(),tex,'IME',true))
  await reviewRound(old,old.panel[0],[],async p=>{
    assert.ok(!p.includes(reviewGuidance)&&!p.includes('"checks"'))
    return json()
  })
  assert.deepEqual(panelSummary(old.panel[0],tex).dimensions,[])
  old.panel.push(round)
  assert.doesNotMatch(panelMarkdown(old,0),/六维审查/)
  assert.match(panelMarkdown(old,1),/六维审查对照/)
}
console.log('V10 common checks, legacy submissions, independent retries, editor rounds and comparison export passed.')

// Only the paired original spans can cross the standalone submission boundary.
const statement={page:3,quote:'For any feasible contract, loss is bounded.'}
const argument={page:9,quote:'In the proof, one takes the limit from below.'}
const sourceRow={source:2,doi:'10.1111/wrong',claim:'PRIVATE assessment',proof:'PRIVATE paraphrase',
  statement:{...statement,start:25,end:70,note:'PRIVATE rationale'},argument:{...argument,extra:'PRIVATE summary'}}
const doi='10.1016/j.insmatheco.2020.01.001'
const study={read:[{doi:'10.1111/other'},{doi,title:'PRIVATE title',pages:['PRIVATE fulltext']}],
  history:[{assessment:{rows:['PRIVATE history']}}],assessment:{rows:[sourceRow],challenge:'PRIVATE challenge'}}
const expected=[{source:2,doi,statement,argument}]
assert.deepEqual(studyExcerpts(study),expected)
assert.deepEqual(studyExcerpts(),[])
assert.deepEqual(studyExcerpts({assessment:study.assessment}),[])
assert.deepEqual(studyExcerpts({...study,read:[{doi}]}),[])
assert.deepEqual(studyExcerpts({...study,read:[{}, {doi:'bad DOI'}]}),[])
for(const bad of [{source:0},{source:'2'},{argument:null},{argument:statement},
  {statement:{page:-1,quote:statement.quote}},{argument:{page:1,quote:'x'.repeat(241)}}])
  assert.deepEqual(studyExcerpts({...study,assessment:{rows:[{...sourceRow,...bad}]}}),[])
assert.deepEqual(frozenExcerpts({theoremExcerpts:[{...sourceRow,doi}]}),expected)
assert.throws(()=>frozenExcerpts({theoremExcerpts:[{bad:true}]}),/不完整/)
assert.throws(()=>reviewPrompt(selected[0],boundary,expected,first.focus),/未截断原稿/)

// Simulate the desk's event handlers in memory, without starting a browser.
const listeners={},fields={'#reviewBody':{},'#reviewOffer':{},'#reviewCount':{},'#loadNotice':{},'#readResults':{}}
globalThis.location={origin:'http://127.0.0.1:8773',hash:'#review'}
globalThis.document={addEventListener:(k,f)=>listeners[k]=f,querySelector:s=>fields[s]||null,querySelectorAll:()=>[]}
const {studio}=await import('../studio.js')
const {refereeDesk}=await import('../referee.js')
let local=true
Object.defineProperties(studio,{online:{get:()=>true},local:{get:()=>local}})
studio.badge=()=>''
const queries=[],messages=[],copies=new Map()
const sourceDoc={id:'research',title:'Selected draft',body:tex,study:structuredClone(study),panel:[{reviews:['PRIVATE review']}]}
const ordinary={id:'ordinary',title:'Other draft',body:tex}
const drafts=[sourceDoc,ordinary]
const archive={get:id=>copies.get(id),list:()=>[...copies.values()],save(record){
  copies.set(record.id,structuredClone(record))
  return true
}}
studio.referee=fn=>fn(async prompt=>{
  queries.push(prompt)
  if(queries.length===6)throw new Error('temporary outage')
  return rubricReply()
})
const desk=refereeDesk({archive,docs:()=>drafts,toast:v=>messages.push(v),icon:()=>'',journalTag:k=>k,
  stamp:()=>'',esc:x=>String(x??''),navigate:(page,id)=>desk.render(id)})
const choose=(field,props)=>listeners.change({target:{id:field,...props}})
const toggle=()=>choose('attachEvidence',{checked:true})
const click=key=>listeners.click({target:{closest:()=>({dataset:{referee:key}})}})
async function waitDesk(){
  for(let n=0;n<100;n++){
    await new Promise(r=>setTimeout(r,2))
    if(![...copies.values()].some(r=>['pending','running'].includes(r.status)))return
  }
  assert.fail('mock review did not settle')
}
local=false
assert.ok(!desk.render('from=research').includes('id="attachEvidence"'))
local=true
assert.ok(!desk.render('from=ordinary').includes('id="attachEvidence"'))
const preview=desk.render('from=research')
assert.match(preview,/id="attachEvidence">/)
assert.ok(preview.includes(statement.quote)&&preview.includes(argument.quote)&&!preview.includes('PRIVATE'))
toggle()
choose('reviewChoice',{value:'ordinary'})
assert.equal(fields['#reviewOffer'].innerHTML,'')
choose('reviewChoice',{value:'research'})
assert.match(fields['#reviewOffer'].innerHTML,/id="attachEvidence">/)
toggle()
listeners.input({target:{id:'reviewBody',dataset:{},value:tex+' edit'}})
assert.equal(fields['#reviewOffer'].innerHTML,'')
click('run')
await waitDesk()
assert.equal(queries.length,4)
assert.ok(queries.every(p=>!p.includes(doi)))
assert.ok(!archive.list()[0].theoremExcerpts)
desk.render('from=research')
toggle()
sourceDoc.study.assessment.rows[0].statement.quote='Source changed during preview.'
click('run')
await waitDesk()
assert.equal(queries.length,4)
assert.match(messages.at(-1),/已变化/)
sourceDoc.study=structuredClone(study)
desk.render('from=research')
toggle()
click('run')
await waitDesk()
const submitted=archive.list()[1]
assert.equal(submitted.status,'paused')
assert.deepEqual(submitted.theoremExcerpts,expected)
assert.ok(!JSON.stringify(submitted).includes('PRIVATE'))
assert.ok(desk.render(submitted.id).includes(statement.quote))
drafts.splice(0,1)
click('retry:IME')
await waitDesk()
assert.equal(queries.length,9)
for(const p of queries.slice(4)){
  assert.ok(p.includes(JSON.stringify(expected))&&p.endsWith(tex))
  assert.ok(!p.includes('PRIVATE')&&!p.includes(full.summary))
}
const finalCopy=copies.get(submitted.id)
assert.equal(finalCopy.status,'done')
assert.equal(finalCopy.versions[0].body,tex)
assert.equal(finalCopy.panel[0].rubricVersion,1)
assert.ok(finalCopy.panel[0].reviews.every(r=>r.checks?.length===6))
assert.ok(queries.every(p=>p.includes(reviewGuidance)))
const md=panelMarkdown(finalCopy)
for(const value of ['S2 · DOI '+doi,'定理 · 第 3 页','证明 · 第 9 页',statement.quote,argument.quote])
  assert.ok(md.includes(value),value)
assert.ok(!md.includes('PRIVATE'))
console.log('Local-only excerpt preview, opt-in, edit reset, stale source, minimal frozen retry and export passed.')

{
  const pending={title:'Review test',versions:[{body:'A precise first part. Another later excerpt.'}],
    panel:[{version:0,journals:['IME','SAJ','ASTIN'],reviews:[
      {journal:'IME',decision:'major',issues:[{...issue,quote:'Another later excerpt',severity:'major'},issue]},
      {journal:'SAJ',decision:'major',issues:[{...issue,quote:'A precise first part',severity:'major'}]}
    ]}]}
  const tasks=responseChecklist(pending)
  assert.ok(tasks.indexOf('SAJ · 主要问题 1')<tasks.indexOf('IME · 主要问题 1'))
  assert.match(tasks,/尚未完成的席位为 ASTIN/)
  assert.match(tasks,/待人工定位/)
  assert.equal((tasks.match(/作者回复及依据/g)||[]).length,3)
}
assert.match(scopeNote('[S3, p. 1, ¶1] [S4] [S3] [S2]',[{source:1},{source:1},{source:2}]),
  /摘录来自 S1、S2。稿件中的 S3、S4 未附摘录/)
assert.equal(scopeNote('[S3]',[]),'')

assert.match(scopeNote('Text\n## References\na https://doi.org/10.1000/xy\nb https://doi.org/10.1000/abc',[{source:2,doi:'10.1000/XY'}]),/2 个 DOI 有 1 个/)
