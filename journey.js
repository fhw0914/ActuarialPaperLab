import {surveyIdeas,surveyTitles} from './survey.js'
import {writeSurveyPaper} from './survey-writing.js'
import {doiLink,journals,fmt,search} from './library.js'
import {pensionExample} from './topic-pension-example.js'
import {typeset} from './typeset.js'

const $=s=>document.querySelector(s)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const no=i=>String(i+1).padStart(2,'0')
const button=(act,label,cls='textLink')=>`<button type="button" class="${cls}" data-journey="${esc(act)}">${label}</button>`
const venues=Object.keys(journals)
const label={title:'仅题名',abstract:'摘要',reading:'已有笔记'}
const subjects=[['养老金','集体养老金如何在稳定给付和不同寿命人群的公平之间取得平衡？'],['车险定价','报案延迟对车险续保定价和无赔款优待有什么影响？'],['再保险','巨灾损失存在尾部相依时，如何设计有预算约束的最优再保险合同？']]
const statusLabel={reading:'通读未完成',readPause:'通读已暂停',compare:'比较创新点',picked:'已选择创新点',writing:'写作未完成',writePause:'写作已暂停',draft:'初稿待保存',saved:'已保存稿件'}
const path=id=>'#ideas/study='+encodeURIComponent(id)
const known=r=>r.scope!=='title'&&r.note?.trim()
const author=p=>p.authors.map(x=>typeof x==='string'?x:[x.given,x.family].filter(Boolean).join(' ')).join(', ')
const tag=k=>`<span class="tag ${esc(k)}">${esc(k)}</span>`
const valid=p=>p&&Object.hasOwn(journals,p.journal)
const hints=['研究方向','通读与选题','英文写作','保存稿件','模拟审稿']
const newEntry=(topic,refs=[],excerpt='')=>({topic,refs,excerpt,kind:'survey',journal:'IME',status:'reading',picked:null,edits:{},usage:{calls:0,tokens:0,unknown:0}})
const staging=s=>!s?0:s.status==='saved'?4:s.draft?3:s.picked!=null?2:1
const steps=n=>`<ol class="pathSteps" aria-label="研究进度">${hints.map((t,i)=>`<li ${n===i?'aria-current="step"':''} class="${i<n?'finished':''}"><span>${i<n?'✓':no(i)}</span>${t}</li>`).join('')}</ol>`
const material=r=>[...(r?.records||[])].filter(known)
const paperLink=p=>`<a href="${esc(doiLink(p))}" rel="noopener noreferrer" target="_blank">${esc(p.title)} ↗</a>`
const trim=s=>String(s??'').trim()
const fields=[['baseline','已有研究'],['delta','可能的创新'],['question','研究问题'],['method','研究方法'],['test','如何检验'],['risk','重合风险与难点']]
const question=x=>x.question||x.title

// Reuse only the public assessments from actual earlier comparisons. They are
// labelled as notes and never get promoted to abstracts or points of priority.
export function comparisonSurvey(r,topic,choices=r.ideas){
  const history=r.exploration?.rounds||[{ideas:r.ideas,audit:[]}]
  const evidence=history.flatMap(h=>[...h.ideas.map(x=>x.evaluation),...h.audit].flatMap(a=>a?.evidence||[]))
  const records=r.records.filter(x=>valid(x.paper)).map(x=>{
    const pairs=evidence.filter(d=>d.doi===x.paper.doi)
    const finding=pairs[0]?.reason||''
    const note=trim(x.note)||[...new Set(pairs.map(p=>p.reason))].slice(0,4).join(' ')
    const scope=!note?'title':x.scope==='abstract'?'abstract':'reading'
    return {paper:x.paper,scope,note,model:'',finding,reason:x.reason,locator:pairs.length?'旧版比较笔记 · PDF 第 '+[...new Set(pairs.map(v=>v.page))].join('、')+' 页':'已有选题记录'}
  })
  const ids=new Set(records.filter(known).map(x=>x.paper.doi))
  const ideas=choices.map(({title,question,baseline,delta,method,test,risk,dois})=>({
    title,question,baseline,delta,method,test,risk,dois:dois.filter(d=>ids.has(d))}))
  return {topic,records,ideas,terms:r.terms||[],phase:'done',scanned:records.length,
    summary:'以下内容来自已有的文献对照记录。请在写作前确认想研究的变化，理论命题仍须验证。',
    warnings:['当前展示已有比较中的四刊资料，没有发起新检索。无可用笔记的论文仅列为题名线索。']}
}

const sampleModels={
  '10.1017/asb.2016.19':'混合年龄群体的退休收入分配',
  '10.1017/asb.2020.33':'养老金池人数与收入稳定性',
  '10.1017/asb.2025.10064':'相关死亡率下的风险分担规则',
  '10.1016/j.insmatheco.2024.09.003':'生存给付的统一比例调整',
  '10.1080/03461238.2023.2234916':'不同账户余额的封闭年金池',
  '10.1080/10920277.2026.2612750':'缴费确定型养老金的领取风险',
  '10.1017/asb.2025.16':'社会经济群体之间的年金再分配',
  '10.1017/asb.2026.10090':'终身养老金的给付门槛和投资决策',
  '10.1016/j.insmatheco.2016.11.004':'异质死亡率信念下的风险再分配',
  '10.1016/j.insmatheco.2019.01.010':'稳定年金给付与投资风险缓冲',
  '10.1017/asb.2023.35':'带提款限制的长寿风险共担'
}
export function pensionSurvey(){
  const r=comparisonSurvey(pensionExample,subjects[0][1])
  for(const row of r.records)row.model=sampleModels[row.paper.doi]||''
  r.summary='现有模型分别考察群体公平、领取稳定性与退出安排。尚需检验的是，加入共同准备金或事先约定的退出条款后，这些承诺能否同时兑现。'
  return r
}

export function surveyText(r){
  const out=['# '+r.topic,r.summary,...(r.warnings||[]),'## 候选创新点']
  for(const [i,x] of r.ideas.entries())out.push('### '+no(i)+'　'+x.title,...fields.map(([k,n])=>n+'　'+x[k]),'相关文献　'+x.dois.join('、'))
  out.push('## 四刊文献对照')
  for(const {paper:p,scope,model,finding,reason} of r.records)out.push('### '+p.title,
    author(p)+' ('+p.date.slice(0,4)+') · '+p.journal+' · '+doiLink(p),label[scope],model,finding,reason)
  return out.filter(Boolean).join('\n\n')+'\n'
}

export function journeyDesk(ui,engine={}){
  const {local,icon,papers,lookup,projects,toast}=ui
  const survey=engine.surveyIdeas||surveyIdeas,write=engine.writeSurveyPaper||writeSurveyPaper
  const form={topic:'',refs:[],excerpt:''}
  let state=null,run=null,alert='',filter='',scope='',from='',saving=false
  const held=new Set()
  const arrow=icon('arrow-right',17)
  const indexed=papers.some(p=>p.hasAbstract)
  const count=k=>{
    const list=papers.filter(p=>p.journal===k)
    return fmt(list.length)+(indexed?' <em>摘要 '+fmt(list.filter(p=>p.hasAbstract).length)+'</em>':'')
  }
  const query=()=>form.topic.trim()||form.refs.map(d=>lookup.get(d)?.title).filter(Boolean).join(' · ')||form.excerpt.trim().slice(0,500)
  function list(all=false){
    const jobs=projects.list()
    if(!jobs.length)return ''
    return `<section class="caseList journeyCases"><div class="line"><h2>${all?'通读与写作记录':'继续上次的研究'}</h2>${all?'':'<a class="textLink" href="#docs">我的工作 '+arrow+'</a>'}</div>
      ${jobs.slice(0,all?jobs.length:3).map(j=>`<div class="line jobLine"><a href="${path(j.id)}"><h3>${esc(j.topic)}</h3>
        <small>${esc(j.report?.ideas?.[j.picked]?.title||statusLabel[j.status])} · ${ui.stamp(j.updated)}${held.has(j.id)?' · 仅本页可用':''}</small></a>
        ${button('remove:'+j.id,icon('trash-2',16)+'<span>删除</span>','plain rmJob')}</div>`).join('')}</section>`
  }
  function references(){
    return form.refs.map((d,i)=>`<li>${tag(lookup.get(d).journal)} <span>${esc(lookup.get(d).title)}</span>${button('unpin:'+i,'移除')}</li>`).join('')
  }
  function seed(){
    return `<section class="seedSpread">
      <div class="seedWrite">
        <h2><label for="journeyTopic">想研究什么问题？</label></h2>
        <textarea id="journeyTopic" rows="4" maxlength="1500" placeholder="例如，养老金池允许提前退出时，怎样保障留池成员的收入？">${esc(form.topic)}</textarea>
        <div class="seedSamples"><small>试试</small>${subjects.map(([k],i)=>button('try:'+i,k,'chip')).join('')}</div>
        <details class="seedMore" ${form.excerpt||form.refs.length?'open':''}><summary>${icon('book-marked',16)} 添加参考论文或研究思路 <small>可选</small></summary>
          <input type="search" id="journeyRef" autocomplete="off" aria-label="搜索参照论文" placeholder="输入四刊论文题名、作者或 DOI" maxlength="350">
          <div id="journeyHits"></div><ul id="journeyRefs">${references()}</ul>
          <textarea id="journeyNote" aria-label="补充研究思路" rows="3" maxlength="3500" placeholder="希望借鉴的模型、要改变的条件，或一段可分享的参考摘要">${esc(form.excerpt)}</textarea>
        </details>
        <div class="seedActions">${button('read',(local?'通读四刊，寻找创新点':'去本机通读四刊')+arrow,'btn primary')}${button('titles','先看匹配题名')}</div>
        <p class="hint">${local?'使用本机 ChatGPT 额度分批处理题录、摘要和已有笔记，不下载 PDF。':'在线可查题名和体验示例。通读与写作需要本机已登录的 ChatGPT。'}</p>
        <details class="usageMore"><summary>检索范围和用量</summary><p>对照四刊目录与可获取的历史题录。只有题名的论文不用于判断已有结论。方向、参照和已取得的摘要或笔记会交给 GPT。命中越多，调用次数可能越多，可以随时暂停。未检索到相同研究不代表首创。</p></details>
      </div>
      <aside class="seedJournals"><div class="entryLabel">JOURNAL INDEX</div><h2>精算四刊</h2>
      <p>${indexed?`本机收录 ${fmt(papers.length)} 条题录，其中 ${fmt(papers.filter(p=>p.hasAbstract).length)} 篇有摘要。`:`从 ${fmt(papers.length)} 条题录出发，本机通读时扩展检索往年文献。`}</p>
      ${venues.map(k=>`<a href="#library/${k}">${tag(k)}<span>${esc(journals[k].name)}</span><small>${count(k)}</small></a>`).join('')}
      <div class="readMore"><span>需要逐页核对原文？</span><a href="#ideas/deep" class="textLink">全文精读与评分 ${icon('arrow-up-right',15)}</a></div></aside>
    </section>
    <div id="titlePreview"></div>
    <a class="journeySample" href="#ideas/demo"><div>${icon('lightbulb',21)}</div><span><small>养老金选题示例　·　不消耗额度</small><b>集体养老金能否兼顾给付稳定与公平？</b></span><strong>查看 4 个创新点 ${arrow}</strong></a>
    ${list()}`
  }
  function headings(){
    const t=query()
    if(!t)return toast('先输入方向，或者选一篇参照论文。')
    const a=surveyTitles(t,papers,form.refs)
    const entries=a.length?a:search(papers,t,true)
    const box=$('#titlePreview')
    box.innerHTML=`<section class="surveySheet"><div class="line"><h2>本地题名匹配 · ${entries.length} 篇</h2>${button('hide','收起')}</div>
      <p class="hint">按题名关键词和近义词匹配，包含已选参照。通读时还会查摘要、筛选相关性，篇数会有变化。</p>
      ${venues.map(k=>{
        const items=entries.filter(p=>p.journal===k)
        return `<details class="surveyShelf"><summary>${tag(k)} ${items.length} 篇</summary>${items.map(p=>`<div>${paperLink(p)}${button('pin:'+p.doi,'添加参照')}</div>`).join('')}</details>`
      }).join('')}</section>`
    box.scrollIntoView({block:'start'})
  }

  function sources(r){
    const rows=r.records.map((row,i)=>({...row,i})).filter(row=>
      (!filter||row.paper.journal===filter)&&(!scope||(scope==='notes'?known(row):!known(row)))&&
      (!from||[row.paper.title,row.paper.doi,author(row.paper),row.model,row.finding].join(' ').toLowerCase().includes(from)))
    return `<small>显示 ${rows.length} / ${r.records.length} 篇</small>${rows.map(({paper:p,model,finding,note,scope,reason,locator,i})=>`<article id="surveyPaper${i}" tabindex="-1">
      <div class="surveyIndex">${no(i)}</div><div class="studyBody"><div class="studyMeta">${tag(p.journal)} <small>${esc(p.date.slice(0,4))} · ${esc(label[scope]||'题录')}</small></div>
      <h3>${paperLink(p)}</h3><small>${esc(author(p))}</small>
      ${model?`<p><b>模型与方法</b>${esc(model)}</p>`:''}
      ${finding?`<p><b>主要发现</b>${esc(finding)}</p>`:''}
      ${!model&&!finding?`<p>${esc(reason||'仅作线索，需核对原文。')}</p>`:''}
      ${note?`<details><summary>查看${scope==='abstract'?'摘要':'笔记'}依据</summary><small>${esc(locator)}</small><p>${esc(note)}</p></details>`:''}
      </div></article>`).join('')}`
  }
  function evidence(r){
    return `<details id="surveyEvidence" class="surveySheet" ${!r.ideas.length?'open':''}>
      <summary>已有研究用了什么模型，得到什么结果？ <small>逐篇对照 · ${r.records.length} 篇</small></summary>
      <div class="studyFilters">
        <select id="studyJournal" aria-label="筛选期刊"><option value="">全部期刊</option>${venues.map(k=>`<option>${k}</option>`).join('')}</select>
        <select id="studyScope" aria-label="筛选依据"><option value="">全部依据</option><option value="notes">有摘要或笔记</option><option value="title">仅题名</option></select>
        <input id="studyText" type="search" placeholder="查找模型、作者、题名或 DOI" aria-label="查找通读结果">
        ${button('backToIdeas','回到创新点 ↑')}
      </div><div id="surveyRows">${sources(r)}</div></details>`
  }
  function cite(r,x){
    return x.dois.map(id=>r.records.findIndex(v=>v.paper.doi===id)).filter(i=>i>=0).map(i=>{
      const p=r.records[i].paper
      return `<button type="button" class="surveyCite" data-journey="cite:${i}" title="${esc(p.title)}">${no(i)} · ${esc(p.journal)}</button>`
    }).join('')
  }
  function comparison(s){
    const r=s.report
    const used=material(r).length
    const intro=s.sample?'养老金示例 · 复用已有比较':s.legacy?'来自已有选题记录':'四刊通读结果'
    return `<div class="line studyHead"><div><small>${intro}</small><h2>${esc(s.topic)}</h2></div>
        <div class="actions">${button('adjust','修改方向') }${button('download',icon('download',15)+' 导出比较','btn sm')}</div></div>
      <section class="studySynopsis">
        <div class="studyNumbers">${venues.map(k=>{
          const rows=r.records.filter(x=>x.paper.journal===k)
          return `<button type="button" data-journey="venue:${k}">${tag(k)} <span><b>${fmt(rows.length)}</b> 篇 · 可读 ${fmt(rows.filter(known).length)}</span></button>`
        }).join('')}</div>
        <p>${esc(r.summary)}</p>
        <div class="line"><small>${used} 篇有摘要或笔记　·　${r.records.length-used} 篇仅题名　·　创新点有待进一步查证</small>${button('venue:','逐篇查看模型与成果 ↓')}</div>
        <details><summary>检索范围与限制${r.warnings?.length?' · '+r.warnings.length+' 条说明':''}</summary>
        ${s.sample||s.legacy?'':`<small>${r.complete?'已检索':'当前可检索'} ${fmt(r.scanned||0)} 条 · 关键词命中 ${fmt(r.candidates||0)} 条 · 完成内容梳理 ${fmt(r.analysed??used)} 篇</small>`}
        <p>${esc((r.terms||[]).join(' / '))}</p>${(r.warnings||[]).map(w=>`<p>${esc(w)}</p>`).join('')}
        ${s.sample?'<a class="textLink" href="#ideas/pension">查看逐页精读版原始记录 ↗</a>':''}</details>
      </section>
      <div class="line" id="compareIdeas" tabindex="-1"><h2>${r.ideas.length?'选择一个创新点':'暂时缺少可对照的依据'}</h2><small>${r.ideas.length?'下一步可修改问题，确认后才写作。':'可修改关键词或补充参考论文后再查。'}</small></div>
      <div class="innovationGrid">${r.ideas.map((x,i)=>`<article class="innovationCard">
        <div class="ideaTitle"><i>${no(i)}</i><h3>${esc(x.title)}</h3></div>
        <p>${esc(x.question)}</p>
        <div><b>已有成果</b><p>${esc(x.baseline)}</p></div>
        <div class="ideaChange"><b>拟创新之处</b><p>${esc(x.delta)}</p></div>
        <details><summary>方法、验证与风险</summary>${fields.slice(3).map(([key,l])=>`<b>${l}</b><p>${esc(x[key])}</p>`).join('')}</details>
        <footer><div class="citeLine">${cite(r,x)||'<small>探索性设想 · 缺少直接对照</small>'}</div>
        ${button('pick:'+i,'选择此方向 '+arrow,'btn')}</footer>
      </article>`).join('')}</div>
      ${evidence(r)}`
  }
  function selected(s){
    const x=s.report.ideas[s.picked]
    return `<div class="line studyHead"><div><small>已选创新点　/　${no(s.picked)}</small><h2>${esc(x.title)}</h2></div>
      ${button('compare','重新选择','btn sm')}</div>
      <section class="writingGrid"><div>
        <h3><label for="surveyBrief">给作者的研究问题</label></h3>
        <textarea id="surveyBrief" maxlength="1800" rows="6">${esc(s.edits[s.picked]??question(x))}</textarea>
        <label class="targetJournal" for="surveyJournal">目标期刊 <select id="surveyJournal">${venues.map(k=>`<option value="${k}" ${k===s.journal?'selected':''}>${k} · ${esc(journals[k].name)}</option>`).join('')}</select></label>
        <p class="hint">按选定的创新点写英文研究初稿，含模型、理论推导和参考文献。使用本机 ChatGPT 额度分节生成，可以暂停。尚未核实的命题、证明和文献需继续检查。</p>
        <div class="actions">${button('write',(local?'确认并撰写英文论文':'带到本机写作')+arrow,'btn primary')}</div>
        <small>生成后可先预览。由你保存并决定何时送审。</small>
      </div><aside><b>拟创新之处</b><p>${esc(x.delta)}</p>
        <b>已有研究</b><p>${esc(x.baseline)}</p><b>验证思路</b><p>${esc(x.test)}</p>
        <div class="citeLine">${cite(s.report,x)}</div></aside></section>
      ${evidence(s.report)}`
  }
  function draftView(s){
    const d=s.draft
    const body=d.body.split('\n').map(line=>{
      const match=line.match(/^(#{1,4}) +(.*)$/)
      if(!match)return line?`<p>${esc(line)}</p>`:''
      const n=Math.min(match[1].length+1,4)
      return `<h${n}>${esc(match[2])}</h${n}>`
    }).join('')
    return `<div class="line studyHead"><div><small>英文初稿 · ${esc(s.journal)} · ${fmt(d.words||0)} 词 · ${d.refs.length} 篇引用</small>
      <h2>检查初稿并保存</h2></div>
      <div class="actions">${button('md',icon('download',16)+' 下载 Markdown','btn')}${button('save',icon('save',16)+' 保存到我的工作','btn primary')}</div></div>
      <p>保存后可以编辑、导出 PDF 或 LaTeX，也可以稍后单独送审。当前只保留了本机任务进度。</p>
      ${(d.warnings||[]).map(w=>`<p class="hint">${esc(w)}</p>`).join('')}
      <article id="surveyManuscript" class="prose">${body}</article><div class="actions">
      ${button('save',icon('save',16)+' 保存到我的工作','btn primary')}${button('compare','保留本稿，另选方向')}</div>`
  }
  function savedView(s){
    const d=ui.getDoc(s.docId)
    if(!d)return `<p>当前浏览器中已没有保存的稿件。</p>${button('compare','返回选题比较')}`
    return `<section class="surveySheet savedStudy"><div>${icon('circle-check',26)}</div>
      <small>已保存到「我的工作」　·　${ui.stamp(d.time)}</small><h2>${esc(d.title)}</h2>
      <p>你可以现在进入模拟审稿，或以后从「我的工作」送审。选择审稿席位并确认后才会调用模型。</p>
      <div class="actions">
        <a class="btn primary" href="#review/from=${esc(d.id)}">${icon('file-search',17)} 进入 AI 模拟审稿</a>
        <a class="btn" href="#edit/${esc(d.id)}">打开稿件</a>
        ${local?`<button type="button" class="btn" data-do="quickPDF:${esc(d.id)}">下载 PDF</button>`:''}
        <button type="button" class="btn" data-do="quickTex:${esc(d.id)}">下载 LaTeX</button>
      </div>${button('compare','返回创新点，另选方向')}</section>`
  }
  function status(s){
    const drafting=s.picked!=null
    const part=s.partial
    const usage=s.usage
    return `<section class="surveySheet scanStatus">
      <small>${drafting?'英文论文 · '+esc(s.report.ideas[s.picked].title):'通读四刊 · '+esc(s.topic)}</small>
      <h2 role="status" class="flowMessage ${run?'inProgress':''}">${esc(run?.message||statusLabel[s.status])}</h2>
      ${run?`<progress aria-label="${drafting?'写作':'通读'}进度" ${run.total?'max="'+run.total+'" value="'+run.done+'"':''}></progress>`:''}
      <p>${drafting?'已保留 '+(part?.done||0)+' 节。':'已经梳理 '+(s.report?.analysed||0)+' 篇。'}${usage.calls} 次模型返回 · ${fmt(usage.tokens)} tokens${usage.unknown?'（部分用量未知）':''}</p>
      <div class="actions">${run?button('pause','暂停','btn'):button('resume',drafting?'继续写作':'继续通读','btn primary')+(drafting?button('compare','保留进度，改选题目'):button('adjust','修改方向'))}</div>
      <small>进度保存在当前浏览器。暂停后已发起的请求仍可能计入用量。${run?'运行时请保持此页开启。':''}</small>
    </section>`
  }
  function body(){
    const s=state
    filter=scope=from=''
    const paused=s&&['readPause','writePause','reading','writing'].includes(s.status)
    const content=!s?seed():run||paused?status(s):s.status==='saved'?savedView(s):s.draft?draftView(s):s.picked!=null?selected(s):comparison(s)
    return `<div class="line pageHead"><div><h1>选题与写作</h1>${s?'':'<p>先了解四刊怎么做，再选择你想研究的创新点。</p>'}</div>${ui.badge()}</div>
       ${steps(staging(s))}${alert?`<p class="surveyAlert" role="alert">${esc(alert)}</p>`:''}
       ${s?.id&&held.has(s.id)?'<p class="surveyAlert">浏览器没能保存进度。请先导出，本页关闭后可能丢失。</p>':''}
       ${content}
       ${s&&!run?`<div class="journeyFoot">${button('new','新建研究方向')}<a class="textLink" href="#docs">我的工作 ${arrow}</a></div>`:''}`
  }

  function paint(top=false){
    const target=$('#journey')
    if(!target)return
    target.innerHTML=body()
    if(top){target.focus({preventScroll:true});target.scrollIntoView({block:'start'})}
    if($('#surveyManuscript'))typeset($('#surveyManuscript')).catch(()=>{})
  }
  function url(value){
    if(typeof history!=='undefined')history.replaceState(null,'',value)
  }
  function rememberDemo(s){
    if(!s.sample||s.id||typeof history==='undefined')return
    const demo=s.picked==null?null:{picked:s.picked,journal:s.journal,brief:s.edits[s.picked]}
    history.replaceState({demo},'','#ideas/demo')
  }
  const preserve=async s=>{
    if(!s.id){rememberDemo(s);return true}
    const saved=await projects.save(structuredClone(s))
    if(saved)held.delete(s.id);else held.add(s.id)
    return saved
  }
  const visible=job=>job===run&&job.state===state&&$('#journey')
  function openRecord(s){
    state=s;alert=''
    if(s.id)url(path(s.id))
    paint(true)
  }
  async function execute(s,drafting){
    if(run||ui.busy())return toast('上次任务尚未结束。')
    if(!local)return transfer(drafting?s:null)
    if(!ui.ready())return ui.info()
    if(s.id&&!held.has(s.id)&&!await projects.isCurrent(s.id))throw Error('其他页面可能已修改记录，请刷新后继续。')
    if(run||ui.busy())return
    const task={state:s,message:drafting?'准备分节写作…':'查找四刊资料…',done:0,total:0}
    run=task
    s.id||=crypto.randomUUID()
    s.status=drafting?'writing':'reading'
    openRecord(s)
    const progress=(message,done,total)=>{
      if(!visible(task))return
      Object.assign(task,{message,done:done||0,total:total||0})
      paint()
    }
    try{
      await preserve(s)
      if(task.cancelled||!visible(task))throw new DOMException('任务已暂停。','AbortError')
      const result=await ui.process(task.message,async(ask,signal,check)=>{
        const guard=()=>{
          check()
          if(task.cancelled||!visible(task))throw new DOMException('任务已暂停。','AbortError')
        }
        const checkpoint=async part=>{
          guard()
          if(drafting)s.partial=part
          else s.report=part
          await preserve(s)
          guard()
        }
        const io={ask,signal,check:guard,checkpoint,progress}
        return drafting?
          write({...io,report:s.report,idea:s.report.ideas[s.picked],brief:s.edits[s.picked],journal:s.journal,prior:s.partial}):
          survey({...io,topic:s.topic,refs:s.refs,excerpt:s.excerpt,papers,lookup,shelf:ui.shelf,survey:ui.survey,prior:s.report})
      },true,usage=>{
        s.usage.calls++
        if(usage)s.usage.tokens+=usage.input_tokens+usage.output_tokens
        else s.usage.unknown++
      })
      if(drafting){
        if(!result?.body?.trim())throw Error('没有返回完整稿件。')
        s.draft=result;s.status='draft';delete s.partial
      }else{
        s.report=result;s.status='compare'
      }
    }catch(err){
      s.status=drafting?'writePause':'readPause'
      if(visible(task))alert=err.name==='AbortError'?'已暂停，可以从保留的进度继续。':err.message
    }finally{
      try{await preserve(s)}finally{
        if(run===task){run=null;if(state===s)paint(true)}
      }
    }
  }
  function transfer(s=null){
    const params=new URLSearchParams()
    let link='ideas/'
    if(s?.sample){
      params.set('demo',s.picked)
      params.set('journal',s.journal)
      params.set('brief',s.edits[s.picked])
    }else{
      params.set('topic',s?.topic||form.topic.trim())
      for(const d of s?.refs||form.refs)params.append('ref',d)
    }
    link+=encodeURIComponent(params.toString())
    const href=ui.localURL+'/#'+link
    ui.pop('在本机使用 ChatGPT',`<p>双击项目中的 ActuarialLab.command 后打开本机页面。${s?.sample?'会带入你选择的创新点和问题。':'带入方向和四刊参照。'}${!s&&form.excerpt.trim()?'补充材料请在本机重新粘贴。':''}在本机确认后才会使用账号额度。</p><a class="btn primary" href="${esc(href)}" target="_blank" rel="noopener noreferrer">打开本机工作台 ${arrow}</a>`)
  }
  async function saveDraft(){
    if(saving||!state?.draft||state.status!=='draft')return
    const s=state
    saving=true
    try{
      if(!held.has(s.id)&&!await projects.isCurrent(s.id))throw Error('其他窗口已更新进度，请先核对记录。')
      if(state!==s||!$('#journey'))return
      const id=ui.saveSurvey({id:s.id,topic:s.topic,idea:s.report.ideas[s.picked],journal:s.journal,work:s.draft})
      if(!id)throw Error('稿件未保存，可先下载 Markdown。')
      s.docId=id;s.status='saved';delete s.draft
      await preserve(s)
      if(state===s){alert='';paint(true)}
    }finally{saving=false}
  }
  function match(){
    const raw=$('#journeyRef').value.trim()
    const list=$('#journeyHits')
    if(!raw){list.innerHTML='';return}
    const rows=search(papers,raw).slice(0,6)
    list.innerHTML=rows.length?rows.map(p=>button('pin:'+p.doi,tag(p.journal)+esc(p.title),'refHit')).join(''):'<small>没有匹配，可试英文题名或四刊 DOI。</small>'
  }
  function reset(s){
    Object.assign(form,{topic:s?.topic||'',refs:(s?.refs||[]).filter(d=>lookup.has(d)),excerpt:s?.excerpt||''})
    state=null;alert='';url('#ideas');paint(true)
  }
  function browse(k,id){
    const panel=$('#surveyEvidence')
    if(!panel)return
    panel.open=true;filter=k;scope=from=''
    $('#studyJournal').value=k;$('#studyScope').value='';$('#studyText').value=''
    $('#surveyRows').innerHTML=sources(state.report)
    const node=id!=null?$('#surveyPaper'+id):panel
    node?.scrollIntoView({block:'start'});node?.focus({preventScroll:true})
  }
  function choose(i){
    if(!state?.report.ideas[i])return
    state.picked=i;state.status='picked'
    state.edits[i]??=question(state.report.ideas[i])
  }
  function fork(s){
    // Never replace a manuscript, a paused draft or an already saved choice
    // with a second direction taken from the same set of notes.
    return {...newEntry(s.topic,s.refs,s.excerpt),sample:s.sample,legacy:s.legacy,
      report:s.report,edits:{...s.edits},status:'compare'}
  }
  async function handle(action,value){
    const i=Number(value)
    if(action==='pause'){if(run)run.cancelled=true;ui.stop();return}
    if(run||saving)return
    if(action==='remove'){
      const record=projects.get(value)
      if(record)ui.pop('删除通读与写作记录？',`<p>将删除「${esc(record.topic)}」的文献梳理、选题及未单独保存的初稿。已保存的稿件和审稿报告仍然保留。</p><div class="actions">${button('cancelRemove','保留','btn')}${button('confirmRemove:'+value,'确认删除','btn danger')}</div>`)
      return
    }
    if(action==='cancelRemove')return $('#modal').close()
    if(action==='confirmRemove'){
      await projects.remove(value);$('#modal').close();ui.refresh();return
    }
    alert=''
    switch(action){
      case 'try':form.topic=$('#journeyTopic').value=subjects[i][1];$('#journeyTopic').focus();$('#titlePreview').innerHTML='';break
      case 'pin':
        if(!lookup.has(value)||form.refs.includes(value))return
        if(form.refs.length>=3)return toast('最多添加三篇参照。检索时仍会对照其他研究。')
        form.refs.push(value);$('#journeyRef').value='';$('#journeyHits').innerHTML=''
        $('#journeyRefs').innerHTML=references();$('.seedMore').open=true
        $('#journeyRefs').scrollIntoView({block:'nearest'});break
      case 'unpin':form.refs.splice(i,1);$('#journeyRefs').innerHTML=references();break
      case 'titles':headings();break
      case 'hide':$('#titlePreview').innerHTML='';break
      case 'read':
        if(!query())return toast('请填写研究方向或挑选参照论文。')
        if(!local&&form.excerpt.trim()&&!form.topic.trim()&&!form.refs.length)return ui.pop('本机通读',`<p>研究节选不会放进网址，请在本机粘贴。</p><a class="btn primary" href="${ui.localURL}/#ideas" target="_blank" rel="noopener noreferrer">打开本机工作台</a>`)
        return execute(newEntry(query(),[...form.refs],form.excerpt.trim()),false)
      case 'pick':choose(i);await preserve(state);paint(true);break
      case 'write':
        if(!trim(state.edits[state.picked]))return toast('请填写研究问题。')
        return execute(state,true)
      case 'resume':return execute(state,state.picked!=null)
      case 'compare':
        if(state.status==='picked'){
          state.picked=null;state.status='compare'
          await preserve(state)
          paint(true)
        }else{
          const copy=fork(state)
          if(!copy.sample){copy.id=crypto.randomUUID();await preserve(copy)}
          else url('#ideas/demo')
          openRecord(copy)
        }
        break
      case 'venue':browse(value);break
      case 'cite':browse('',i);break
      case 'backToIdeas':($('#compareIdeas')||$('#surveyBrief'))?.scrollIntoView({block:'start'});break
      case 'new':reset();break
      case 'adjust':reset(state);break
      case 'save':await saveDraft();break
      case 'md':ui.download(state.draft.title+'.md',state.draft.body);break
      case 'download':ui.download(state.topic+'-通读与创新点.md',surveyText(state.report));break
    }
  }
  document.addEventListener('click',event=>{
    const key=event.target.closest('[data-journey]')?.dataset.journey
    if(!key)return
    const [name,...rest]=key.split(':')
    handle(name,rest.join(':')).catch(err=>{toast(err.message);if(state){alert=err.message;paint()}})
  })
  function change({target:t}){
    if(t.id==='journeyTopic'){form.topic=t.value;$('#titlePreview').innerHTML=''}
    if(t.id==='journeyNote')form.excerpt=t.value
    if(t.id==='journeyRef')match()
    if(!state||run)return
    if(t.id==='surveyBrief')state.edits[state.picked]=t.value
    if(t.id==='surveyJournal')state.journal=t.value
    if(t.id==='studyText'||t.id==='studyScope'||t.id==='studyJournal'){
      filter=$('#studyJournal').value;scope=$('#studyScope').value;from=$('#studyText').value.trim().toLowerCase()
      $('#surveyRows').innerHTML=sources(state.report)
    }
  }
  document.addEventListener('input',change)
  document.addEventListener('change',event=>{
    const t=event.target
    if(t.tagName==='SELECT')change(event)
    if(state&&!run&&['surveyBrief','surveyJournal'].includes(t.id))preserve(state).catch(err=>toast(err.message))
  })
  async function openChoice(report,topic,idea,brief){
    const result=comparisonSurvey(report,topic,[idea])
    const s={...newEntry(topic),legacy:true,id:crypto.randomUUID(),status:'picked',picked:0,report:result,edits:{0:brief}}
    await preserve(s)
    ui.navigate('ideas','study='+s.id)
  }
  function render(arg=''){
    alert='';state=null
    if(run)run=null
    const p=new URLSearchParams(arg)
    if(p.has('study')){
      const saved=projects.get(p.get('study'))
      if(!saved)return '<div class="wrap inner"><h2>当前浏览器没有这条记录</h2><a class="btn" href="#ideas">开始新的选题</a></div>'
      state=structuredClone(saved)
      if(state.status==='reading')state.status='readPause'
      if(state.status==='writing')state.status='writePause'
    }else if(p.has('demo')){
      const report=pensionSurvey()
      state={...newEntry(report.topic),status:'compare',sample:true,report}
      const stored=typeof history==='undefined'?null:history.state?.demo
      if(!p.get('demo')&&Number.isInteger(stored?.picked)){
        p.set('demo',stored.picked)
        p.set('journal',stored.journal)
        p.set('brief',stored.brief)
      }
      if(/^[0-3]$/.test(p.get('demo'))){
        choose(Number(p.get('demo')))
        if(p.get('brief'))state.edits[state.picked]=p.get('brief').slice(0,1800)
        if(venues.includes(p.get('journal')))state.journal=p.get('journal')
        rememberDemo(state)
      }
    }else if(arg){
      if(p.has('topic')||!p.has('ref'))Object.assign(form,{topic:(p.get('topic')??arg).slice(0,1500),refs:[],excerpt:''})
      for(const d of p.getAll('ref'))if(valid(lookup.get(d))&&!form.refs.includes(d)&&form.refs.length<3)form.refs.push(d)
      url('#ideas')
    }
    if(state?.draft)queueMicrotask(()=>{if($('#surveyManuscript'))typeset($('#surveyManuscript')).catch(()=>{})})
    return `<div class="wrap inner journey" id="journey" tabindex="-1">${body()}</div>`
  }
  return {render,list,openChoice}
}
