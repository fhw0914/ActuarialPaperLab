import {fmt} from './library.js'
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const axes=[['innovation','理论创新'],['difficulty','研究难度'],['potential','发表潜力']]
const formula='推荐分 = 理论创新 × 50% + 发表潜力 × 30% + (6 − 研究难度) × 20%'
const caveat='三项均为 1–5 分。难度越高，所需的证明、数据或计算工作越多。发表潜力反映学术价值和期刊适配度，不代表录用概率。'
const labels=['检索文献','匹配全文','逐页精读','评估排序']
const no=i=>String(i+1).padStart(2,'0')
const refNum=(r,d)=>no(r.records.findIndex(x=>x.paper.doi===d))
const totalPages=rows=>rows.reduce((n,x)=>n+x.pages,0)
const countUsage=r=>(r.calls||0)+' 次模型返回 · '+fmt(r.tokens||0)+' tokens'+(r.unknown?'（部分用量未知）':'')
const pensionCode='https://github.com/fhw0914/ActuarialPaperLab/blob/main/scripts/pension_examples.py'
export function readControl(limit,local,label='开始多轮探索',batch=0,more=false){
  return `<div class="readControl">${more?'':`<label>首轮精读<select id="readTarget" aria-label="首轮精读目标">${[6,8,10,12].map(n=>`<option value="${n}" ${n===limit?'selected':''}>${n} 篇</option>`).join('')}</select></label>`}
    <label>轮次<select id="roundBatch" aria-label="自动探索轮次">${[0,1,3,5].map(n=>`<option value="${n}" ${batch===n?'selected':''}>${n?'最多 '+n+' 轮':'直到达标'}</option>`).join('')}</select></label>
    <button type="button" class="btn primary" data-topic="${more?'resume':'rank'}">${local?label:'去本机多轮探索'}</button></div>`
}
export function readingProgress(run){
  return `<section class="readingProgress"><div class="line"><h2>多轮探索${run.round?' · 第 '+run.round+' 轮':''}</h2><button class="btn sm" type="button" data-topic="stop">停止</button></div>
    <ol>${labels.map((label,i)=>`<li ${i+1===run.stage?'aria-current="step"':''} class="${i+1<run.stage?'past':''}"><span>${i+1<run.stage?'✓':i+1}</span>${label}</li>`).join('')}</ol>
    <p class="flowMessage inProgress" role="status">${e(run.message)}</p>
    <small>${countUsage(run)}　·　停止后保留本页已完成的轮次及本机精读分段。已发出的请求可能仍计入用量。</small></section>`
}

function scale(value,k,label){
  return `<div class="rateScale ${k}" aria-label="${label} ${value} 分"><small>${label}</small><span aria-hidden="true">${[1,2,3,4,5].map(n=>`<i class="${n<=value?'lit':''}"></i>`).join('')}</span><b>${value}</b></div>`
}
export function ratingOverview(report,picked){
  const {ideas,fullText:{read,skipped},sample,stale}=report
  if(stale)return ''
  const reuse=read.filter(r=>r.reused).length
  const count=ideas.filter(i=>i.evaluation).length
  const approved=report.exploration?.rounds.at(-1)?.qualified
  return `<section class="rateBoard" aria-label="推荐排序">
    <div class="line"><h2>${count?(approved&&!approved.length?'本轮比较 · 暂无达标方向':'推荐排序'):'全文核验结果'}</h2><small>${approved?report.exploration.rounds.length+' 轮　/　':''}${read.length} 篇全文　/　${totalPages(read)} 页　/　${read.reduce((n,r)=>n+r.count,0)} 条核对记录</small></div>
    ${count?`<div class="rateTable">
      <div class="rateRow rateHeader"><span>方向</span>${axes.map(([,name])=>`<span>${name}</span>`).join('')}<span>推荐分</span><span></span></div>
      ${ideas.map((x,i)=>{
        const v=x.evaluation
        return `<div class="rateRow ${picked===i?'active':''}"><button type="button" class="rateName" data-topic="inspect:${i}"><span>${v?no(v.rank-1):'—'}</span><div>${e(x.title)}${approved?`<small class="qualify ${approved.includes(i)?'recommended':''}">${approved.includes(i)?'优先推荐 · 已通过反方核查':'备选 · 尚未达标'}</small>`:''}</div></button>
          ${v?axes.map(([k,name])=>scale(v[k].score,k,name)).join('')+`<strong>${v.total.toFixed(1)}<small> / 5</small></strong>`:`<span class="rateMissing">暂不评分</span>`}
          <button type="button" class="btn sm" data-topic="choose:${i}" aria-label="选择方向 ${i+1}" aria-pressed="${picked===i}">${picked===i?'已选':'选择'}</button></div>`
      }).join('')}</div>
      <details class="rateRule"><summary>评分依据与权重</summary>
        <p>${formula}</p><p>${caveat}</p>
        <p>至少要有两篇不同全文的直接证据。理论创新衡量假设、结论或证明的实质变化。若与已有结果等价，创新和潜力最高为 1 分，有实质重合时最高为 2 分。同分优先看创新，再看发表潜力。</p></details>`:''}
    <details class="readLedger" ${read.length<2?'open':''}><summary>核对精读范围${skipped.length?' · 跳过 '+skipped.length+' 篇':''}</summary>
      ${read.map(x=>`<p><b>${refNum(report,x.doi)}</b> ${e(report.records.find(r=>r.paper.doi===x.doi)?.paper.title||x.doi)}
        <small>${e(x.origin)} · ${x.pages} 页 · ${x.count} 条证据${x.reused&&!sample?' · 复用已核实记录':''}</small></p>`).join('')}
      ${skipped.map(x=>`<p>${e(report.records.find(r=>r.paper.doi===x.doi)?.paper.title||x.doi)}<small>跳过 · ${e(x.reason)}</small></p>`).join('')}
    </details>
    ${report.reproduction?`<details class="readLedger exampleCheck"><summary>算例复算 · 公平约束会增加多少给付波动？</summary>${report.reproduction.map(line=>`<p>${e(line)}</p>`).join('')}<a class="textLink" href="${pensionCode}" target="_blank" rel="noopener noreferrer">查看计算代码 ↗</a></details>`:''}
    <small>${sample?'实测示例 · 查看不消耗额度':(reuse?'复用 '+reuse+' 篇已核实的精读记录　·　':'')+(report.usage?countUsage(report.usage):'')}${count?'　·　难度越高越难完成。点击题目查看评分理由。':''}</small>
  </section>`
}
export function ratingNotes(report,x,index){
  const v=x.evaluation
  if(!v)return x.pendingReason?`<p class="ratingHold">暂不评分 · ${e(x.pendingReason)}</p>`:''
  const review=report.exploration?.rounds.at(-1)?.audit.find(a=>a.index===index)
  return `<div class="rateNotes"><b>初评意见</b><p>${e(v.recommendation)}</p>
    ${review?`<details class="topicVerdict"><summary>反方核查 · ${review.verdict==='pass'?'通过':'建议调整'}</summary>
      ${review.claim?`<b>待证命题</b><p>${e(review.claim)}</p>`:''}
      <b>复核意见</b><p>${e(review.reason)}</p>${review.falsifier?`<b>反例检验</b><p>${e(review.falsifier)}</p>`:''}
      ${review.evidence.map((r,j)=>`<p><button class="textLink" type="button" data-topic="proof:${index}:${j+v.evidence.length}">反方依据 · 文献 ${refNum(report,r.doi)} · 第 ${r.page} 页</button>　${e(r.reason)}</p>`).join('')}
    </details>`:''}
    <details class="rateReasons"><summary>三项评分与原文依据</summary>
      ${axes.map(([key,name])=>`<b>${name}　${v[key].score} / 5</b><p>${e(v[key].reason)}</p>`).join('')}
      <b>先验证什么</b><p>${e(v.nextStep)}</p>
      <b>对照原文</b>${v.evidence.map((r,j)=>`<div class="rateCite"><button type="button" data-topic="proof:${index}:${j}" class="textLink">文献 ${refNum(report,r.doi)} · 第 ${r.page} 页 ↗</button><p>${e(r.reason)}</p></div>`).join('')}
    </details></div>`
}
export function ratingMarkdown(report){
  if(!report.fullText||report.stale)return []
  const {read,skipped}=report.fullText
  const out=['## 全文评估与推荐排序',formula,caveat,
    '已核实 '+read.length+' 篇全文，共 '+totalPages(read)+' 页。'+(report.usage?countUsage(report.usage):'')]
  for(const x of read)out.push('文献 '+refNum(report,x.doi)+' · '+x.origin+' · '+x.pages+' 页 · '+x.count+' 条证据')
  for(const x of skipped)out.push('未读　'+x.doi+' · '+x.reason)
  if(report.reproduction)out.push('## 算例复算',...report.reproduction,'[复算代码]('+pensionCode+')')
  return out
}
export function itemMarkdown(report,item){
  const v=item.evaluation
  if(!v)return item.pendingReason?['暂不评分　'+item.pendingReason]:[]
  return ['推荐顺序 '+v.rank+'　综合 '+v.total.toFixed(1)+' / 5　'+v.recommendation,
    ...axes.map(([k,name])=>name+' '+v[k].score+' / 5　'+v[k].reason),'优先验证　'+v.nextStep,
    ...v.evidence.map(r=>'文献 '+refNum(report,r.doi)+' · PDF 第 '+r.page+' 页 · '+r.reason+'　https://doi.org/'+r.doi)]
}
