import {criteria} from './criteria.js'
import {checkLabels,verdicts} from './panel.js'
import {manuscriptStats} from './journal.js'

const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ordinal=n=>String(n+1).padStart(2,'0')
export function rubricList(focus=false){
  return `<div class="rubricList">${criteria.map((group,i)=>`<details name="commonTopics">
    <summary><span class="questionNo">${ordinal(i)}</span><strong>${group.label}</strong>
    <small>${group.items.map(x=>x.title).join(' · ')}</small><i aria-hidden="true"></i></summary>
    <div>${group.items.map((x,k)=>`<div><b>${x.title}</b><p>${x.question}</p>
      ${focus?`<button type="button" class="textLink" data-referee="addFocus:${i}:${k}" aria-label="将${x.title}加入审稿重点">＋ 加入重点</button>`:''}</div>`).join('')}</div>
  </details>`).join('')}</div>`
}

// Each prompt can also serve as a question for manual inspection. A pattern
// hit only finds text to read, never assigns a score or a decision.
const hints={
  contribution:[/premium|insur|solvency|pension|mortality|reserve|reinsur|定价|精算|保费|险|准备金|资本|养老金|死亡率/i,
    /literature|earlier work|previous studies|related work|prior (?:research|work)|已有|现有研究|相关文献|前人/i,
    /generaliz|contribut|special case|extend|extension|unlike|in contrast|贡献|推广|特例|放宽|扩展|增量/i],
  model:[/filtration|observ(?:able|ation|ed)|information set|at renewal|sample period|past (?:year|claim)|观测|信息集|可用信息|时点|续保/i,
    /\b(?:denote|define|let|exposure|units?)\b|记为|设定|定义|暴露|单位|记作/i,
    /assum|suppose|independen|identifiab|conditional on|假设|条件于|假定|独立|可识别/i],
  proof:[/\b(?:proof|derive|implies|yields|by conditioning|it follows|identification)\b|由此|推导|证明|可得|识别策略/i,
    /necessary|sufficient|if and only if|global|equality|unique|充要|充分|必要|唯一|全局|取等/i,
    /appendi[xc]|supplement|lemma|\\(?:eq|auto)?ref\{|附录|引理|补充材料/i],
  evidence:[/benchmark|baseline|compar(?:e|ison)|relative to|same budget|同一口径|相同|基准|对照|比较/i,
    /seed|replication|standard error|sampling error|confidence interval|bootstrap|random number|种子|重复实验|标准误|不确定性|置信区间/i,
    /materiality|practi(?:ce|cal)|empirical|percentage point|hypothetical|illustrative|实际|实务|量级|假设算例|实证|百分点/i],
  writing:[/abstract\b|summary\b|摘要|关键词|keywords\b/i,
    /introduction|section \d|conclusion|outline|remainder of|引言|结论|下文|第.{1,4}节/i,
    /\(\d{4}[a-z]?\)|,\s*(?:19|20)\d{2}[a-z]?\)|\[(?:S?\d+)(?:[,\s:][^\]]{0,35})?\]|\\cite\w*\{|（(?:19|20)\d\d年?）|10\.\d{4,9}\//i],
  challenge:[/counterexample|alternative explanation|objection|falsif|confound|sensitivity|反例|替代解释|混杂|异议|敏感性/i,
    /degenerate|boundary|limiting|approaches zero|edge case|vanish|limsup|极限|边界|趋于|退化/i,
    /limitation|caution|fail(?:s|ure)?\b|restrict(?:ion|ed)|cannot|no (?:effect|gain|benefit)|adverse|不足|局限|失效|不利|不适用|未能|无法/i]
}

// Use the same boundary for plain text, PDF text, Markdown and TeX.
const bibliography=/^[ \t]*(?:#{1,6}[ \t]*)?(?:\d+[. \t]+)?(?:References|Bibliography|参考文献|\\(?:section\*?\{(?:References|Bibliography|参考文献)\}|begin\{thebibliography\}(?:\{[^}]*\})?|bibliography\{[^}]*\}))[ \t]*$/im
function parts(text){
  const raw=String(text).replace(/\r\n?/g,'\n')
  const index=raw.search(bibliography)
  return index<0?[raw,'']:[raw.slice(0,index),raw.slice(index)]
}
export function scanManuscript(text){
  const [main]=parts(text)
  const lines=main.split('\n')
  return criteria.map(({id,label,items})=>({id,label,items:items.map((item,k)=>{
    const pattern=hints[id][k]
    for(const [i,line] of lines.entries()){
      const match=pattern.exec(line)
      if(!match)continue
      const start=Math.max(0,match.index-47)
      const end=match.index+match[0].length+90
      return {...item,line:i+1,sample:(start?'…':'')+line.slice(start,end).trim()+(line.length>end?'…':'')}
    }
    return {...item,line:0,sample:''}
  })}))
}
export function selfCheck(text){
  const [main,refs]=parts(text)
  const {count}=manuscriptStats(main),groups=scanManuscript(text)
  const ids=new Set((refs.toLowerCase().match(/\b10\.\d{4,9}\/[-a-z0-9._;()/:+]+/g)||[]).map(s=>s.replace(/[.;]+$/,'')))
  const absent=groups.reduce((n,row)=>n+row.items.filter(x=>!x.line).length,0)
  return `<div class="panel selfCheck">
    <div class="line"><h2>投稿前自查</h2><span>${count?'约 '+count.toLocaleString('en-US')+' 个英文词 · ':''}${refs?'书目识别到 '+ids.size+' 个 DOI':'未识别到独立书目'}</span></div>
    <p class="muted">${absent?'有 '+absent+' 项未匹配到文字，可优先核对。':'18 项均找到文字线索。'}按关键词查找送审文本的行号，无法验证证明、创新或引文是否成立。请结合稿型判断哪些问题适用。</p>
    <div class="scanGrid">${groups.map(({label,items},i)=>`<section><h3><span>${ordinal(i)}</span>${label}</h3>
      ${items.map((item,k)=>`<details><summary>${item.title}<small class="${item.line?'':'notLocated'}">${item.line?'第 '+item.line+' 行':'待查找'} ＋</small></summary>
        <p>${item.question}</p>${item.line?`<blockquote>${e(item.sample)}</blockquote>`:''}
        <button type="button" class="textLink" data-referee="addFocus:${i}:${k}">加入模拟审稿重点</button></details>`).join('')}</section>`).join('')}</div>
      <div class="actions"><button type="button" data-referee="toReview" class="btn primary sm">用这份稿件设置模拟审稿</button>
      <button type="button" data-referee="saveScan" class="btn sm">下载自查清单</button></div></div>`
}
export function checklistText(text){
  return ['# 投稿前自查','以下是关键词定位和人工核对问题。未调用模型，未审核结论。行号以当前文本为准。',
    ...scanManuscript(text).map(g=>'## '+g.label+'\n\n'+g.items.map(x=>'- [ ] '+x.title+'　'+x.question+'\n\n  '+(x.line?'第 '+x.line+' 行　'+x.sample:'未找到关键词，请按稿型判断是否适用。')).join('\n\n'))].join('\n\n')
}

export function matrix(dimensions){
  if(!dimensions?.length)return ''
  const columns=dimensions[0].cells
  return `<section class="reviewMatrix"><h3>六维评审对照</h3>
    <p class="muted">展开任一行查看各席依据。待核实表示现有材料不足。各项判断不折算成总分。</p>
    <div class="matrixContent" style="--seats:${columns.length}">
      <div class="matrixHead"><b>共同标准</b>${columns.map(c=>'<b>'+e(c.journal)+'</b>').join('')}</div>
      ${dimensions.map(g=>`<details><summary><strong>${e(g.label)}</strong>
        ${g.cells.map(c=>`<span class="checkState ${e(c.status||'pending')}"><span>${e(c.journal)} · </span>${e(checkLabels[c.status]||'未完成')}</span>`).join('')}<i aria-hidden="true"></i></summary>
        <div>${g.cells.map(c=>`<p><b>${e(c.journal)}</b> ${e(c.note||'待本席完成后显示。')}</p>`).join('')}</div>
      </details>`).join('')}
    </div></section>`
}

// Carry related evidence only when the saved paper matches the submission.
// Never inherit reports or an old compiled PDF.
export function revisionSource(record,docs){
  const body=record.versions[record.panel[0].version].body
  const source=record.docId&&docs.find(d=>d.id===record.docId&&d.body===body)
  if(!source)return {}
  const fields=['topic','lang','journal','refs','deep','study','requiredRefs','dossier']
  return structuredClone(Object.fromEntries(fields.filter(k=>source[k]!=null).map(k=>[k,source[k]])))
}

// Select only verifiable, unchanged excerpts from the frozen submission.
export function revisionIssues(record){
  const round=record.panel[0],body=record.versions[round.version].body
  return round.reviews.flatMap(seat=>seat.issues.filter(i=>i.verified&&i.quote&&body.slice(i.start,i.end)===i.quote)
    .map(i=>({title:seat.journal+' · '+i.section+' · '+verdicts[i.severity],
      detail:i.problem+'\n'+i.fix,quote:i.quote,found:true,start:i.start,severity:i.severity})))
    .sort((a,b)=>Number(a.severity!=='major')-Number(b.severity!=='major')||a.start-b.start)
}

const sections=[
  ['引言','先交代保险决策及后果，再写最接近的已有结论。用一句有条件的主张说明本文改变了什么，最后按实际章节给出阅读路线。','摘要写清对象、方法、核心发现和限制。标题只概括已经做到的事。'],
  ['文献与贡献','按方法或争议组织文献。逐篇对照采用的假设、已知结论和仍未回答的问题，把引用放到对应论断旁。','引用摘要时只陈述摘要能支持的内容。若借用定理，到原文核对条件、命题和证明。'],
  ['模型与基准','先画出时间顺序。依次定义暴露、观察到的报告、未知风险、决策及目标函数。说明保费单位和信息集。','给出一个能手算的基准。检查它与新模型是否使用相同信息和预算。'],
  ['定理与证明','逐项写明成立条件、量词与结论。证明中先标出关键一步，再给出中间推导，交代可积性、极限和等号。','对照已有定理。哪些步骤能直接沿用，哪一步必须另证？'],
  ['扩展与边界','一次改变一项假设，推导更一般的结论或构造反例。明确是充分、必要还是充要条件。','尝试零暴露、成本相等或完全相关等边界，说明结论在哪里失效。'],
  ['算例与验证','在同一口径下比较新方案和基准。区分解析计算、模拟及真实数据，交代参数、样本、误差和图表单位。','给出效果的实际量级。没有运行模拟时，不报告模拟结果。'],
  ['实务与局限','写明谁能在什么时间依据结论改变决策。讨论估计误差、偏差、替代解释和可能推翻结论的观察。','保留效果很小甚至方向相反的结果，说明是否值得改变业务做法。'],
  ['结论','回到开篇问题，分别概括已证结果、适用条件、尚缺的证据和一个值得继续研究的问题。','逐句对照摘要与结论。需要新增证据的主张应回到正文处理。']
]
export function writingPlan(){
  return `<section class="writingPlan"><div class="line"><h2>英文长稿怎么写</h2><a href="#example" class="textLink">看改稿示例 ↗</a></div>
    <p>成稿按以下八节组织。写作时先完成模型与论证，再根据已证结果写摘要和引言。</p>
    <div class="planGrid">${sections.map(([label,text,test],i)=>`<details><summary><span>${ordinal(i)}</span>${label}<i aria-hidden="true"></i></summary><p>${text}</p><p>${test}</p></details>`).join('')}</div>
  </section>`
}
