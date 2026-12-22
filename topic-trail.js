// Read-only history. Array positions, not display ranks, address past ideas.
// Never infer a pass from a high score or a favourable review on its own.
const list=x=>Array.isArray(x)?x:[]
const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():''
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const md=x=>clean(x).replace(/([\\`*_{}[\]#|])/g,'\\$1').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const id=x=>{
  const doi=clean(x).toLowerCase().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/,'')
  return /^10\.\d{4,9}\/[a-z0-9._;()/:+-]{1,192}$/.test(doi)?doi:''
}
const axes=[['innovation','理论创新'],['difficulty','研究难度'],['potential','发表潜力']]
const rule='达标条件　完成扩展检索，逐页核实至少 6 篇全文，覆盖精算四刊中的至少两刊。理论创新和发表潜力均 ≥ 4 分（满分 5 分），并通过独立反方核查。'
const limit='达标只表示建议继续研究。创新性和证明仍需验证，发表潜力不代表录用概率。'
const stage=(topic,last,i,mode)=>!i?'初始问题':mode==='verify'?'扩检复核':
  mode==='revise'||topic&&last&&topic!==last?'调整问题':'继续核查'
const count=n=>String(n).padStart(2,'0')
const pages=x=>Number.isInteger(x)&&x>0
const score=x=>Number.isInteger(x)&&x>=1&&x<=5
const link=d=>`<a href="https://doi.org/${e(d)}" target="_blank" rel="noopener noreferrer">${e(d)} ↗</a>`

// Include only positions in the full texts available up to this round.
// Never include raw pages, file locations, quotes or internal keys in exports.
function evidence(rows,reads){
  const result=[]
  for(const ref of list(rows)){
    const doi=id(ref?.doi),page=ref?.page
    if(!reads.has(doi)||!pages(page)||pages(reads.get(doi))&&page>reads.get(doi))continue
    result.push({doi,page,reason:clean(ref.reason)})
  }
  return result
}
function direction(idea,index,round,reads){
  const v=idea?.evaluation
  const scores=axes.map(([key,label])=>({label,value:v?.[key]?.score,reason:clean(v?.[key]?.reason)}))
  const rated=scores.every(s=>score(s.value))
  const total=rated&&Number.isFinite(v.total)&&v.total>=1&&v.total<=5?v.total.toFixed(1):''
  const marks=rated?scores.map(s=>s.label+' '+s.value):['暂不评分']
  if(total)marks.push('推荐分 '+total)
  const audit=list(round.audit).find(r=>r?.index===index)
  const pass=audit?.verdict==='pass'
  const high=rated&&v.innovation.score>=4&&v.potential.score>=4
  const qualified=list(round.qualified).includes(index)&&pass&&reads.size>=6&&high
  const decision=pass?'反方核查通过':audit?.verdict==='revise'?'反方建议调整':
    rated&&!high?'分数未达门槛':'尚无反方结论'
  const prose=[
    ['研究问题',idea?.question],['拟议变化',idea?.delta],['暂缓原因',!rated&&idea?.pendingReason],
    ['待核查命题',audit?.claim],['反方意见',audit?.reason],['反例检验',audit?.falsifier]
  ].filter(([,text])=>clean(text))
  const details=[
    ['对照基准',idea?.baseline],['推导路线',idea?.method],['验证方法',idea?.test],['主要难点',idea?.risk],
    ...scores.map(s=>[s.label,s.reason]),['推荐意见',v?.recommendation],['下一步',v?.nextStep]
  ].filter(([,text])=>clean(text))
  return {index,title:clean(idea?.title)||'方向 '+(index+1),qualified,decision,marks,prose,details,
    audit:evidence(audit?.evidence,reads),refs:evidence(v?.evidence,reads)}
}

function history(report){
  const run=report?.exploration
  if(report?.stale||!list(run?.rounds).length)return null
  const titles=new Map(list(report.records).map(r=>[id(r?.paper?.doi),clean(r?.paper?.title)]))
  const reads=new Map()
  const rounds=run.rounds.map((round,i)=>{
    const topic=clean(round.topic),previous=clean(run.rounds[i-1]?.topic)
    for(const r of list(round.fullText?.read)){
      const doi=id(r?.doi)
      if(doi)reads.set(doi,r.pages)
    }
    const added=[...new Set(list(round.added).map(id))].filter(d=>reads.has(d))
      .map(doi=>({doi,title:titles.get(doi),pages:reads.get(doi)}))
    const ideas=list(round.ideas).map((x,j)=>direction(x,j,round,reads))
    const qualified=ideas.filter(x=>x.qualified).length
    return {index:i,number:pages(round.round)?round.round:i+1,stage:stage(topic,previous,i,round.mode),topic,added,
      summary:clean(round.summary),terms:list(round.terms).map(clean).filter(Boolean).join(' / '),
      notes:list(round.notes).map(clean).filter(Boolean),ideas,qualified,
      stats:'增读 '+added.length+' 篇 · '+ideas.length+' 个方向 · '+qualified+' 题达标'}
  })
  const passed=run.status==='passed'&&rounds.at(-1).qualified>0
  const status=passed?'通过选题门槛':run.status==='exhausted'?'暂未达标':'已暂停'
  const stats=(report.sample?'公开示例 · ':'')+rounds.length+' 轮 · 共核实 '+reads.size+' 篇全文'
  return {rounds,status,stats,passed,reason:clean(run.reason)}
}

function citeView(label,rows){
  if(!rows.length)return ''
  return `<div class="trailRefs"><b>${label}</b>${rows.map(r=>
    `<p>${link(r.doi)}<span>PDF 第 ${r.page} 页</span>${e(r.reason)}</p>`).join('')}</div>`
}
const lines=rows=>rows.map(([label,text])=>`<p><b>${label}</b>${e(clean(text))}</p>`).join('')
function ideaView(item,round){
  const {title,qualified,decision,marks,prose,details,audit,refs,index}=item
  return `<div class="trailIdea">
    <div class="trailHeading"><h4>${e(title)}</h4>
      <button type="button" class="btn sm" data-topic="past:${round.index}:${index}" aria-label="选择第 ${round.number} 轮第 ${index+1} 题 · ${e(title)}">选择此题</button></div>
    <div class="trailMarks"><strong class="${qualified?'meets':''}">${qualified?'达标 · ':''}${decision}</strong>${marks.map(x=>`<span>${x}</span>`).join('')}</div>
    ${lines(prose)}${citeView('反方依据',audit)}
    ${details.length||refs.length?`<details class="trailMore"><summary>研究方法与评分依据</summary>${lines(details)}${citeView('评分依据',refs)}</details>`:''}
  </div>`
}
function roundView(r){
  return `<details class="trailRound">
    <summary><span class="trailNum">第 ${count(r.number)} 轮</span><span class="trailQuestion"><b>${r.stage}</b>${e(r.topic)}</span>
      <span class="trailCounts${r.qualified?' meets':''}">${r.stats}</span></summary>
    <div class="trailBody">
      ${r.summary?`<p>${e(r.summary)}</p>`:''}
      ${r.notes.map(text=>`<p class="trailNote">${e(text)}</p>`).join('')}
      ${r.terms?`<small>检索词　${e(r.terms)}</small>`:''}
      ${r.added.length?`<details class="trailMore"><summary>增读文献 · ${r.added.length} 篇</summary>
        ${r.added.map(x=>`<p>${e(x.title)}${pages(x.pages)?'　'+x.pages+' 页':''}　${link(x.doi)}</p>`).join('')}</details>`:''}
      ${r.ideas.map(item=>ideaView(item,r)).join('')||'<p>本轮未形成可比较的题目。</p>'}
    </div>
  </details>`
}
export function trailView(report){
  const trail=history(report)
  if(!trail)return ''
  const {rounds,status,stats,passed,reason}=trail
  const fold=rounds.length>3?rounds.length-2:0
  return `<section class="ideaTrail" aria-label="逐轮选题记录">
    <div class="trailTop">
      <div class="trailHeading"><h2>选题调整记录</h2><small>${stats}</small><strong class="${passed?'meets':''}">${status}</strong></div>
      ${reason?`<p>${e(reason)}</p>`:''}
      <small>${rule}</small><small>${limit}</small>
    </div>
    ${fold?`<details class="trailEarly"><summary>查看前 ${fold} 轮记录</summary>${rounds.slice(0,fold).map(roundView).join('')}</details>`:''}
    ${rounds.slice(fold).map(roundView).join('')}
  </section>`
}

export function trailMarkdown(report){
  const trail=history(report)
  if(!trail)return []
  const out=['## 选题调整记录',trail.stats+' · '+trail.status,md(trail.reason),rule,limit]
  const addEvidence=(label,rows)=>{
    for(const {doi,page,reason} of rows)out.push(label+'　<https://doi.org/'+doi+'> · PDF 第 '+page+' 页　'+md(reason))
  }
  for(const r of trail.rounds){
    out.push('### 第 '+r.number+' 轮 · '+r.stage,md(r.topic),r.stats,md(r.summary),...r.notes.map(md))
    if(r.terms)out.push('检索词　'+md(r.terms))
    for(const x of r.added)out.push('增读　'+md(x.title)+(pages(x.pages)?'　'+x.pages+' 页':'')+'　<https://doi.org/'+x.doi+'>')
    if(!r.ideas.length)out.push('本轮未形成可比较的题目。')
    for(const item of r.ideas){
      out.push('#### '+(item.index+1)+'　'+md(item.title),
        (item.qualified?'达标 · ':'')+item.decision+'　'+item.marks.join(' · '))
      for(const [label,value] of item.prose)out.push(label+'　'+md(value))
      addEvidence('反方依据',item.audit)
      for(const [label,value] of item.details)out.push(label+'　'+md(value))
      addEvidence('评分依据',item.refs)
    }
  }
  return out.filter(Boolean)
}
