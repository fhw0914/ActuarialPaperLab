import {lenses,verdicts,reviewRound,reviewPrompt,panelMarkdown,responseChecklist,roundJournals,panelSummary,overlapNote,usageNote,studyExcerpts,frozenExcerpts,scopeNote,MAX_FOCUS,MAX_PROMPT} from './panel.js'
import {journals,fmt} from './library.js'
import {localURL,studio} from './studio.js'
import {criteria} from './criteria.js'
import {rubricList,matrix,selfCheck,checklistText,revisionIssues} from './guide.js'

const $=s=>document.querySelector(s)
const names=Object.keys(lenses)
const fresh=()=>({body:'',source:'',focus:'',journals:[...names],warning:'',offered:[],attach:false})
const missingPagesWarning=pages=>pages.length?'原 PDF 第 '+pages.join('、')+' 页未提取到文字。请检查是否缺失内容，必要时先做 OCR。未提供的内容无法评阅。':''
const max=300000
export function refereeDesk({esc:e,icon,journalTag,docs,toast,download,pop,archive,navigate,sample,stamp,createCopy,exampleText}){
  const b=(act,label,cls='btn sm')=>`<button type="button" class="${cls}" data-referee="${e(act)}">${label}</button>`
  let form=fresh(),reading=false,running='',selected='',activeRecord=null,cancelled=false
  let overview=null,reviewing=''
  let generation=0,cancelTransfer=()=>{},ownsTask=false
  const volatile=new Set(),removing=new Set()
  const exclusive=(id,run)=>{
    if(!globalThis.navigator?.locks)return run()
    return navigator.locks.request('apl-review-'+id,{ifAvailable:true},lock=>{
      if(!lock)throw new Error('另一窗口正在处理这份审稿。请在该窗口查看进度。')
      return run()
    })
  }
  const extras=r=>[...(r.warning?[{extractionWarning:r.warning}]:[]),...frozenExcerpts(r)]
  const complete=r=>r.panel[0].reviews.length===roundJournals(r.panel[0]).length
  const reportLink=r=>'#review/'+encodeURIComponent(r.id)
  const buttonName=()=>studio.local?'生成模拟审稿报告':'带到本机模拟审稿'
  const countNotice=()=>`${form.journals.length} 个席位 · 每席核对 6 个维度 · 共 ${form.journals.length} 次请求${form.attach?' · 每席附 '+form.offered.length+' 组摘录':''}`
  const reviewInfo=(r)=>`${r.panel[0].reviews.length} / ${roundJournals(r.panel[0]).length} 份意见 · ${stamp(r.updated)}`
  function list(all=false){
    const records=archive.list()
    if(!records.length)return all?'<section class="caseList"><div class="line"><h2>模拟审稿记录</h2></div><p class="muted">尚无审稿记录。开始模拟审稿后，可在这里查看送审副本与意见。</p></section>':''
    return `<section class="caseList"><div class="line"><h2>${all?'模拟审稿记录':'最近的审稿报告'}</h2>
      ${all?'':`<a href="#docs" class="textLink">查看全部 ${icon('arrow-right',15)}</a>`}</div>
      ${records.slice(0,all?records.length:3).map(r=>`<div class="line jobLine"><a href="${reportLink(r)}"><h3>${e(r.title)}</h3>
        <small>${reviewInfo(r)} · ${r.id===running?'审稿中':complete(r)?'已完成':'可继续'}${volatile.has(r.id)?' · 尚未持久保存':''}</small></a>
        ${r.id===running?'':b('remove:'+r.id,icon('trash-2',16)+'<span>删除</span>','plain rmJob')}</div>`).join('')}</section>`
  }
  function applyDoc(id){
    const d=docs().find(x=>x.id===id)
    if(!d){form=fresh();toast('本机没有这份稿件，请直接上传原文。');return}
    form={...fresh(),body:d.body,source:d.title,docId:id,offered:studio.local?studyExcerpts(d.study):[]}
  }
  function evidenceDetails(pairs,saved=false){
    return `<details id="reviewEvidence" class="reviewDetails">
      <summary>${saved?'送审时保存的只读摘录':'预览将附上的原文'} · ${pairs.length} 组</summary>
      ${pairs.map(p=>`<article>
        <h4>S${p.source} · DOI ${e(p.doi)}</h4>
        ${[['定理',p.statement],['证明',p.argument]].map(([label,a])=>
          `<small>${label} · 第 ${a.page} 页</small><blockquote>${e(a.quote)}</blockquote>`).join('')}
      </article>`).join('')}
    </details>`
  }
  function offer(){
    if(!studio.local||!form.offered.length)return ''
    return `<section class="reviewEvidenceBox">
      <label><input type="checkbox" autocomplete="off" id="attachEvidence">附上研究时核验的定理与证明摘录</label>
      <p>勾选后，每席及补评都会收到这些只读短摘录，随报告保存。不含模型评估、他人意见或文献全文。修改正文后须重新选稿。</p>
      <p><strong>${e(scopeNote(form.body,form.offered))}</strong></p>
      ${evidenceDetails(form.offered)}
    </section>`
  }
  function resetOffer(d){
    form.attach=false
    form.offered=studio.local?studyExcerpts(d?.study):[]
    if($('#reviewOffer'))$('#reviewOffer').innerHTML=offer()
  }
  function savedOffer(r){
    if(!r.theoremExcerpts)return ''
    try{
      return `<section class="reviewEvidenceBox">
        ${evidenceDetails(frozenExcerpts(r),true)}
        <p><strong>${e(scopeNote(r.versions[0].body,frozenExcerpts(r)))}</strong></p>
        <p>每席及补评使用同一份定理和证明短摘录，不含模型评估、他人意见或文献全文。</p>
      </section>`
    }catch(error){return '<p class="tip">'+e(error.message)+'</p>'}
  }
  function forDoc(d){
    const records=archive.list().filter(r=>r.docId===d.id)
    if(!records.length)return ''
    return `<details class="linkedReports"><summary>关联模拟审稿 · ${records.length} 份</summary>
    ${records.map(r=>`<a href="${reportLink(r)}">${e(reviewInfo(r))} · ${r.panel[0].journals.join(' / ')} ${icon('arrow-right',14)}</a>`).join('')}</details>`
  }
  function input(){
    form.attach=false
    const choices=docs().filter(d=>d.body?.trim()).sort((a,b)=>b.time-a.time)
    return `<div class="wrap inner taskPage reviewPage">
      <div class="line pageHead"><div><h1>模拟审稿</h1><p>用同一套标准读稿，再对照各刊的补充意见。送审原文单独保存。</p></div>${studio.badge()}</div>
      <div class="readLayout">
        <section class="panel manuscriptBox">
          <div class="line"><h2><span class="sectionIndex">01</span>论文原稿</h2><div class="actions">${b('sample','载入示例','textLink')}${b('clear','清空','plain')}</div></div>
          <input type="file" id="reviewFile" accept=".pdf,.md,.txt,.tex" hidden>
          <button id="dropReview" data-referee="upload" class="dropReview" type="button">
            ${icon('file-up',26)}<span><strong>选择文件或拖到这里</strong><small>PDF、LaTeX、Markdown 或 TXT · 最大 15 MB</small></span>
          </button>
          ${choices.length?`<select id="reviewChoice" aria-label="从我的稿件选择"><option value="">从我的稿件选择…</option>${choices.map(d=>`<option value="${e(d.id)}">${e(d.title)}</option>`).join('')}</select>`:''}
          <div class="selfStart"><div><strong>投稿前自查</strong><p class="muted">按 18 个问题查找原文线索。仅在浏览器运行，免费。</p></div>
            ${b('scan',icon('file-search',17)+' 检查稿件','btn sm')}</div>
          <div class="line bodyCount"><label for="reviewBody" id="reviewSource">${e(form.source||'或直接粘贴正文')}</label><span id="reviewSize">${fmt(form.body.length)} 字符</span></div>
          <textarea id="reviewBody" spellcheck="false" placeholder="在此粘贴手稿。导入 PDF 后，请先核对公式、表格和分栏顺序。">${e(form.body)}</textarea>
          <p class="muted" id="loadNotice" role="status">${e(form.warning)}</p>
        </section>
        <aside class="panel reviewSettings">
          <h2><span class="sectionIndex">02</span>共用评审标准</h2>
          <p class="muted">每席都要给出六项判断及依据。展开问题，可加入全体评审的关注重点。</p>
          ${rubricList(true)}
          <div class="line journalPicker"><h2><span class="sectionIndex">03</span>独立审稿席位</h2>${b('all','全选四刊','textLink')}</div>
          <p class="muted">每席独立读同一份稿件。下列方向用于补充追问，均为工作台模拟。</p>
          <div class="seatSelect">${names.map(k=>`<label title="${e(journals[k].name)}"><input type="checkbox" data-seat="${k}" ${form.journals.includes(k)?'checked':''}>${journalTag(k)} <span>${lenses[k]}</span></label>`).join('')}</div>
          <label for="reviewFocus">特别关注 <small>选填</small></label>
          <textarea id="reviewFocus" rows="3" maxlength="${MAX_FOCUS}" placeholder="例如，检验定理 2 的条件是否充分，给出可能的反例。">${e(form.focus)}</textarea>
          <div id="reviewOffer">${offer()}</div>
          <div class="readSummary" id="reviewCount">${countNotice()}</div>
          ${b('run',buttonName()+' '+icon('arrow-right',17),'btn primary runReview')}
          <p class="muted">每份完整请求最多 ${fmt(MAX_PROMPT)} 字符，包含指令及全部送审材料。${studio.local?'点击生成后，送审原稿、审稿重点及勾选的附件会发给 OpenAI，使用本机 ChatGPT 额度。送审副本和意见独立保存在此浏览器。删除原稿不会清除报告。':'启动 ActuarialLab.command 后，可把手稿送到本机窗口，核对内容后再启动 ChatGPT 审稿。结构检查无需模型。'}</p>
        </aside>
      </div>
      <section id="reviewScan"></section>
      ${list()}</div>`
  }
  const bullets=xs=>xs?.length?'<ul>'+xs.map(t=>'<li>'+e(t)+'</li>').join('')+'</ul>':''
  function seatCard(j){
    const issues=severity=>j.issues.filter(x=>x.severity===severity).map((i,n)=>`<article class="readerIssue" id="reviewIssue-${j.issues.indexOf(i)}" tabindex="-1">
      <h4>${n+1}. ${e(i.section)}</h4><p>${e(i.problem)}</p>
      <blockquote>${e(i.quote)}</blockquote>
      ${i.verified?b('locate:'+j.journal+':'+j.issues.indexOf(i),icon('search',14)+' 查看原文 '+e(i.location),'textLink'):'<small>'+e(i.location)+'</small>'}
      <p><strong>修改建议　</strong>${e(i.fix)}</p></article>`).join('')
    const major=issues('major'),minor=issues('minor')
    return `<div class="line seatHead"><h2>${e(journals[j.journal].name)}</h2><span class="decision ${j.decision==='ready'?'pass':''}">${e(verdicts[j.decision])}</span></div>
      <h3>贡献概述</h3><p>${e(j.summary)}</p>${j.rationale?'<h3>判断依据</h3><p>'+e(j.rationale)+'</p>':''}
      ${j.strengths?.length?'<h3>主要优点</h3>'+bullets(j.strengths):''}
      <h3>主要问题</h3>${major||'<p>本席未列出需要大修的问题。</p>'}
      ${minor?'<h3>次要问题</h3>'+minor:''}
      ${j.suggestions?.length?'<h3>进一步建议</h3>'+bullets(j.suggestions):''}
      ${j.limitations?'<h3>核验边界</h3><p>'+e(j.limitations)+'</p>':''}
      <div class="backToPanel">${b('overview','返回审稿总览','textLink')}</div>`
  }
  function comparison(busy){
    const {seats,shared,verified,total}=overview
    const row=s=>{
      const {journal:k,report:j}=s
      const active=busy&&reviewing===k
      const link=(action,label,content)=>`<button type="button" class="textLink reviewNumber" data-referee="${action}:${k}" aria-label="${k} ${label}">${content}</button>`
      const count=(type,label)=>s[type]?link(type,'查看'+label+'问题 '+s[type]+' 项',s[type]):s[type]??'—'
      const decision=j?`<span class="decision ${e(j.decision)} ${j.decision==='ready'?'pass':''}">${e(s.state)}</span>`:
        `<span class="${active?'nowReviewing':s.attempts.length?'needReview':'muted'}">${active?'审阅中':e(s.state)}</span>`
      return `<tr>
        <th scope="row">${journalTag(k)}<span>${lenses[k]}</span></th>
        <td class="reviewDecision">${decision}</td>
        <td data-label="主要">${count('major','主要')}</td>
        <td data-label="次要">${count('minor','次要')}</td>
        <td data-label="原文定位">${s.verified?link('locate','逐处核对原文',s.verified+' / '+s.total):j?'0 / '+s.total:'—'}</td>
        <td data-label="耗时">${e(s.elapsed)}</td>
        <td data-label="tokens">${e(s.tokens)}</td>
        <td class="reviewJump">${j?b('seat:'+k,'读意见','textLink'):busy?'':b('retry:'+k,s.attempts.length?'补评此席':'仅评此席','textLink')}</td>
      </tr>`
    }
    const passage=(g,i)=>`<article class="citedPassage">
      <div class="line"><strong>${e(g.location)}</strong>${b('shared:'+i,icon('search',14)+' 在原稿中查看','textLink')}</div>
      <blockquote>${e(g.quote)}</blockquote>
      <div class="actions">${g.refs.map(x=>b('issue:'+x.journal+':'+x.index,journalTag(x.journal)+' '+e(x.label)+(x.adjacent?' · 邻句':''),'btn sm')).join('')}</div>
    </article>`
    const hasAttempts=seats.some(s=>s.attempts.length)
    return `<section id="panelOverview" class="panel reviewOverview" tabindex="-1" aria-labelledby="overviewTitle">
      <div class="line overviewTitle"><h2 id="overviewTitle">审稿总览</h2><span>原文已定位 <b>${verified} / ${total}</b> 项意见</span></div>
      <table aria-label="各席模拟审稿决定及问题数量">
        <thead><tr><th scope="col">期刊视角</th><th scope="col">模拟决定</th><th scope="col">主要</th><th scope="col">次要</th><th scope="col">原文定位</th><th scope="col">耗时</th><th scope="col">tokens</th><th scope="col">查看</th></tr></thead>
        <tbody>${seats.map(row).join('')}</tbody>
      </table>
      <p class="muted">点击问题数量查看意见，点击定位数量逐处核对原文。各席使用同一模型服务，判断不代表期刊决定。${!hasAttempts&&seats.some(s=>s.report)?'这份历史报告未记录各席的耗时和用量。':''}</p>
      ${matrix(overview.dimensions)}
      ${hasAttempts?`<details id="reviewMeter" class="reviewDetails">
        <summary>各席请求记录 · 含补评</summary>
        <p class="muted">${usageNote} 报告无效表示返回的结构或决定未通过检查。</p>
        <ul>${seats.flatMap(s=>s.attempts.map((a,n)=>`<li>${journalTag(s.journal)} 第 ${n+1} 次 · ${e(a)}</li>`)).join('')}</ul>
      </details>`:''}
      ${seats.length>1?`<div class="sharedPassages"><h3>多席引用的原文 <span>${shared.length} 处</span></h3>
        <p class="muted">${overlapNote}</p>
        ${shared.slice(0,2).map(passage).join('')}
        ${shared.length>2?`<details id="reviewShared" class="reviewDetails"><summary>其余 ${shared.length-2} 处引用</summary>${shared.slice(2).map((g,i)=>passage(g,i+2)).join('')}</details>`:''}
      </div>`:''}
    </section>`
  }
  const verifiedCount=r=>revisionIssues(r).length
  function results(r){
    const round=r.panel[0]
    overview=panelSummary(round,r.versions[round.version].body)
    const {seats}=overview
    const current=seats.find(s=>s.journal===selected)?.report||seats.find(s=>s.report)?.report
    selected=current?.journal||''
    const done=complete(r),busy=running===r.id
    const message=!busy&&r.status==='running'?(done?'':'上次审稿未完成，请确认没有其他窗口正在审稿后继续。'):r.message
    return `<div class="line readActions">
      <span>${round.reviews.length} / ${seats.length} 份意见 · 已记录 ${fmt(r.tokens||0)} tokens</span>
      <div class="actions">${busy?b('stop','停止审稿'):done?'':b('resume','继续剩余 '+(seats.length-round.reviews.length)+' 席','btn primary sm')}
      ${round.reviews.length||round.attempts?.length?b('export',icon('download',16)+' 导出审稿报告'):''}${b('original','查看送审原文')}${b('copy','下载送审副本')}</div></div>
      ${r.warning?`<p class="tip">${e(r.warning)}</p>`:''}
      ${savedOffer(r)}
      ${volatile.has(r.id)?'<p class="tip">未能持久保存，请在关闭本页前导出报告。</p>':''}
      ${message?`<p class="flowMessage ${busy?'inProgress':''}" role="status">${e(message)}</p>`:''}
      ${comparison(busy)}
      ${!busy&&overview.total?`<div class="line panel responseDownload"><div><strong>逐条回复清单 · ${overview.total} 项</strong>
        <p class="muted">先列主要问题，再按原稿位置排列。可在下载文件中填写处理决定、修改位置和作者回复。</p></div>
        <div class="actions">${b('checklist',icon('download',16)+' 下载回复清单','btn sm')}
        ${verifiedCount(r)&&createCopy?b('prepareCopy','选择意见并改稿 '+icon('arrow-right',15),'btn primary sm'):''}</div></div>`:''}
      ${!current?'':`<div class="readLayout readResults"><aside class="readerList">
        ${seats.map(({journal:k,report:j,state})=>{
          return `<button data-referee="seat:${k}" aria-pressed="${k===selected}" ${j?'':'disabled'}>
            ${journalTag(k)} <span>${lenses[k]}</span><small>${j?verdicts[j.decision]+' · '+j.issues.length+' 项意见':busy&&reviewing===k?'审阅中':e(state)}</small></button>`
        }).join('')}
        ${b('overview','返回审稿总览','backToOverview')}
      </aside><section class="panel readerCard" id="reviewDetail" tabindex="-1">${seatCard(current)}</section></div>`}`
  }
  function render(id){
    if(exampleText&&['example=draft','example=revision'].includes(id)){
      const kind=id.slice(8)
      form={...fresh(),body:exampleText(kind),source:'信度定价示例 · '+(kind==='draft'?'初稿':'修订稿')}
      id=''
    }
    if(id?.startsWith('from=')){applyDoc(id.slice(5));id=''}
    activeRecord=id&&archive.get(id)
    selected='';overview=null
    if(!id)return input()
    if(!activeRecord)return `<div class="wrap inner"><h2>当前浏览器没有这份报告</h2><p>请在创建报告的浏览器中打开。</p><a href="#review" class="btn">新建审稿</a></div>`
    const r=activeRecord
    const d=r.docId&&docs().find(x=>x.id===r.docId)
    return `<div class="wrap inner taskPage reviewPage">
      <div class="line"><a href="#review" class="textLink">${icon('arrow-left',15)} 新建审稿</a>${studio.badge()}</div>
      <div class="readingTitle"><small>模拟审稿报告　/　${stamp(r.time)}</small><h1>${e(r.title)}</h1>
      ${d?`<div class="sourceBack"><a href="#edit/${e(d.id)}" class="textLink">打开关联稿件 ${icon('arrow-right',14)}</a>
      <small>${d.body===r.versions[0].body?'送审副本与当前正文一致':'当前正文与送审副本不同，以下意见仅针对送审时的版本。'}</small></div>`:''}
      ${r.panel[0].focus?'<p>审稿重点　'+e(r.panel[0].focus)+'</p>':''}</div>
      <section id="readResults">${results(r)}</section></div>`
  }
  function paint(r){
    if(activeRecord?.id===r.id&&$('#readResults')){
      activeRecord=r
      const open=['#reviewShared','#reviewMeter','#reviewEvidence'].filter(id=>$(id)?.open)
      // The overview can grow when another seat finishes. Keep the current
      // opinion in view while a reader is already below the overview.
      const top=$('#reviewDetail')?.getBoundingClientRect().top
      $('#readResults').innerHTML=results(r)
      for(const id of open)if($(id))$(id).open=true
      if(top<0&&$('#reviewDetail'))window.scrollBy(0,$('#reviewDetail').getBoundingClientRect().top-top)
    }
  }
  function update(clearScan=true){
    if(!$('#reviewSize'))return
    $('#reviewSize').textContent=fmt(form.body.length)+' 字符'
    $('#reviewSource').textContent=form.source||'或直接粘贴正文'
    $('#reviewCount').textContent=countNotice()
    if(clearScan)$('#reviewScan').innerHTML=''
    for(const x of document.querySelectorAll('[data-seat]'))x.checked=form.journals.includes(x.dataset.seat)
    if($('.runReview'))$('.runReview').disabled=reading||!form.journals.length
  }
  function load(value,source,warning='',docId=null){
    generation++;reading=false;cancelTransfer()
    form.body=value;form.source=source;form.warning=warning;form.docId=docId
    resetOffer(docId?docs().find(d=>d.id===docId):null)
    $('#reviewBody').value=value
    $('#loadNotice').textContent=warning
    if($('#reviewChoice'))$('#reviewChoice').value=''
    update()
  }
  async function upload(file){
    if(!file||reading)return
    cancelTransfer()
    const ticket=++generation
    const status=$('#loadNotice')
    reading=true;update()
    status.textContent='正在提取正文…'
    try{
      const {readPages}=await import('./import.js')
      const pages=await readPages(file)
      if(ticket!==generation||!status.isConnected)return
      const pdf=/\.pdf$/i.test(file.name)
      const missing=pdf?pages.flatMap((t,i)=>t.trim()?[]:[i+1]):[]
      const warning=missingPagesWarning(missing)
      load(pages.join(pdf?'\n\n':'\f'),file.name,warning)
      status.textContent=warning||'正文已载入，请核对文字与公式后再送审。'
    }catch(error){if(ticket===generation)status.textContent=error.message}
    finally{if(ticket===generation){reading=false;update()}}
  }
  function quickScan(){
    const box=$('#reviewScan')
    box.innerHTML=selfCheck(form.body)
    box.scrollIntoView({block:'start'})
  }
  function proposeCopy(r){
    const rows=revisionIssues(r)
    if(!rows.length)return toast('尚无能定位到原文的意见。')
    pop('选择修订意见',`<p>只列出已定位到送审原文的意见。勾选后创建可编辑副本，不改原稿，也不会立即调用模型。</p>
      <div class="copyChoices">${rows.map((issue,i)=>`<label>
        <input type="checkbox" data-suggestion="${i}"><span><strong>${e(issue.title)}</strong>
        <blockquote>${e(issue.quote)}</blockquote>${e(issue.detail)}</span></label>`).join('')}</div>
      <div class="actions">${b('copyDraft','创建修订副本','btn primary')}${b('dismiss','返回报告')}</div>`,true)
  }
  async function execute(r,initial,only){
    if(running||studio.busy)return toast('另一个任务正在执行。')
    if(!studio.online)return studio.info()
    if(!r||complete(r)||removing.has(r.id)||r.panel[0].reviews.some(j=>j.journal===only))return
    running=r.id;cancelled=false;paint(r)
    try{
      if(initial&&await initial===false)volatile.add(r.id)
      await exclusive(r.id,async()=>{
        if(!initial&&!volatile.has(r.id)&&archive.isCurrent&&!await archive.isCurrent(r.id))
          throw new Error('其他窗口已更新或删除这份审稿。请刷新页面后核对。')
        await runReview(r,only)
      })
    }finally{
      running='';reviewing='';cancelled=false;paint(r)
    }
  }
  async function runReview(r,only){
    const round=r.panel[0]
    const doc={...r,body:r.versions[round.version].body}
    let seatUsage=null
    const save=async()=>{
      if(!archive.get(r.id))throw new Error('记录已删除，已停止审稿。')
      if(await archive.save(r)===false)volatile.add(r.id)
      else volatile.delete(r.id)
      paint(r)
    }
    const check=()=>{
      if(cancelled||!archive.get(r.id))throw new DOMException('已停止审稿。','AbortError')
    }
    try{
      r.message='准备独立会话…';r.status='running';paint(r)
      check()
      await save()
      check()
      await studio.referee(async ask=>{
        ownsTask=true
        const askSeat=async prompt=>{
          seatUsage=null
          check()
          try{return await ask(prompt)}
          finally{check()}
        }
        try{
          await reviewRound(doc,round,extras(r),askSeat,save,(k,i,n)=>{
            check()
            reviewing=k
            r.message=`第 ${i+1} / ${n} 席 · ${k} · ${lenses[k]}`;paint(r)
          },{independent:true,only,usage:()=>seatUsage})
        }finally{ownsTask=false}
      },u=>{
        seatUsage=u
        if(u)r.tokens=(r.tokens||0)+(u.input_tokens||0)+(u.output_tokens||0)
      })
      const remaining=roundJournals(round).filter(k=>!round.reviews.some(j=>j.journal===k))
      r.status=remaining.length?'paused':'done'
      r.message=remaining.length?remaining.join('、')+' 尚未完成。请核对本机连接和额度后单独补评，或继续所有剩余席位。已完成的席位不会重复请求。':''
    }catch(err){
      r.status='paused';r.message=cancelled||err.name==='AbortError'?'已停止。可稍后继续。':err.message
    }finally{if(archive.get(r.id))await save()}
  }
  function jump(id){
    const block=$(id)
    block?.focus({preventScroll:true})
    block?.scrollIntoView({block:'start'})
  }
  function original(issue,control=''){
    const body=activeRecord.versions[activeRecord.panel[0].version].body
    const at=issue?.verified&&body.slice(issue.start,issue.end)===issue.quote?issue.start:-1
    const content=at<0?e(body):e(body.slice(0,at))+'<mark>'+e(issue.quote)+'</mark>'+e(body.slice(at+issue.quote.length))
    pop('送审原文',control+`<pre class="frozenText">${content}</pre>`,true)
    if(at>=0)$('#modal mark')?.scrollIntoView({block:'center'})
  }
  function locate(journal,index){
    const shared=journal==='shared'
    const all=shared?overview.shared:overview.seats.find(s=>s.journal===journal)?.report?.issues||[]
    const verified=all.filter(i=>i.verified).sort((a,b)=>a.start-b.start)
    const item=index===undefined?verified[0]:all[+index]
    if(!item?.verified)return
    const at=verified.indexOf(item)
    const control=(offset,label)=>{
      const next=verified[at+offset]
      if(!next)return ''
      const action=shared?'shared:':'locate:'+journal+':'
      return b(action+all.indexOf(next),label,'btn sm')
    }
    original(item,`<div class="line anchorNav">
      <span>${shared?'多席引用':journal} · ${at+1} / ${verified.length} · ${e(item.location)}</span>
      <div class="actions">${control(-1,'上一处')}${control(1,'下一处')}${b('dismiss','关闭','plain')}</div>
    </div>`)
  }
  function sendLocal(){
    cancelTransfer()
    const nonce=crypto.randomUUID()
    const destination=window.open(localURL+'/#review/receive='+nonce,'_blank')
    if(!destination)return toast('请允许打开本机窗口，或直接在本机上传。')
    // Transfer text only in a direct origin-checked message. Do not include
    // filenames, document ids or a manuscript in URL parameters or history.
    const {body,focus,journals,warning}=form
    const payload={body,focus,journals:[...journals],missing:warning.match(/\d+/g)?.map(Number)||[]}
    let sent=false
    const receive=event=>{
      if(event.source!==destination||event.origin!==localURL||event.data?.token!==nonce)return
      if(event.data.type==='reader-ready'&&!sent&&$('#reviewBody')){
        sent=true
        destination.postMessage({type:'reader-import',token:nonce,payload},localURL)
      }
      if(event.data.type==='reader-saved'&&sent){stop();toast('正文已带到本机窗口，请在本机核对后启动审稿。')}
    }
    const stop=()=>{window.removeEventListener('message',receive);clearTimeout(timer);cancelTransfer=()=>{}}
    cancelTransfer=stop
    const timer=setTimeout(()=>{stop();toast('尚未连上本机窗口。请先启动 ActuarialLab.command，再重试。')},20000)
    window.addEventListener('message',receive)
  }
  function receiveLocal(token){
    if(!studio.local||!window.opener||!/^[a-f0-9-]{36}$/.test(token))return
    const origin='https://fhw0914.github.io'
    const sender=window.opener
    const receive=event=>{
      if(event.source!==sender||event.origin!==origin||event.data?.type!=='reader-import'||event.data.token!==token)return
      stop()
      const v=event.data.payload
      const missing=v?.missing??[]
      if(!$('#reviewBody')||!v||typeof v.body!=='string'||!v.body.trim()||v.body.length>max||
        typeof v.focus!=='string'||v.focus.length>MAX_FOCUS||!Array.isArray(v.journals)||!v.journals.length||
        v.journals.length>names.length||new Set(v.journals).size!==v.journals.length||
        !v.journals.every(k=>names.includes(k))||!Array.isArray(missing)||missing.length>max||
        !missing.every(n=>Number.isSafeInteger(n)&&n>0))return
      form={...fresh(),body:v.body,source:'从公开版接收的手稿',focus:v.focus,journals:v.journals,warning:missingPagesWarning(missing)}
      sender.postMessage({type:'reader-saved',token},origin)
      window.opener=null
      navigate('review','',true)
      toast('已接收正文。核对内容后点击生成，才会使用模型。')
    }
    const stop=()=>{window.removeEventListener('message',receive);clearTimeout(timer);cancelTransfer=()=>{}}
    const timer=setTimeout(stop,20000)
    cancelTransfer=stop
    window.addEventListener('message',receive)
    sender.postMessage({type:'reader-ready',token},origin)
  }
  async function handle(action,value,index){
    const r=activeRecord?.id&&archive.get(activeRecord.id)
    if(action==='confirm'||action==='remove'){
      if(value===running)return toast('请先停止这份审稿，待保存完成后再删除。')
      if(removing.has(value))return
    }
    if(action==='remove'){
      const x=archive.get(value)
      if(x)pop('删除这份审稿记录？',`<p>将删除《${e(x.title)}》的送审副本及所有模拟意见，原有稿件不受影响。</p><div class="actions">${b('confirm:'+value,'确认删除')+b('cancel','取消')}</div>`)
      return
    }
    if(action==='cancel')return $('#modal').close()
    if(action==='confirm'){
      const hash=location.hash
      removing.add(value)
      $('#modal').close()
      try{
        await exclusive(value,()=>archive.remove(value))
        volatile.delete(value)
        if(activeRecord?.id===value)activeRecord=null
        if(location.hash===hash)navigate(hash==='#docs'?'docs':'review','',true)
      }finally{removing.delete(value)}
      return
    }
    if(action==='prepareCopy'&&r&&createCopy&&running!==r.id)return proposeCopy(r)
    if(action==='copyDraft'&&r&&createCopy&&running!==r.id){
      const rows=revisionIssues(r)
      const choices=[...document.querySelectorAll('#modal [data-suggestion]:checked')].map(x=>rows[+x.dataset.suggestion]).filter(Boolean)
      if(!choices.length)return toast('请勾选至少一条意见。')
      return createCopy(r,choices)
    }
    if(action==='toReview')return jump('#reviewFocus')
    if(action==='saveScan'&&form.body.trim())return download('投稿前自查.md',checklistText(form.body))
    if(action==='addFocus'){
      const question=criteria[+value]?.items[+index]?.question
      if(!question)return
      if(form.focus.includes(question))return toast('已在审稿重点中。')
      const next=[form.focus.trim(),question].filter(Boolean).join('\n')
      if(next.length>MAX_FOCUS)return toast('已达到重点字数上限，请先精简。')
      cancelTransfer()
      $('#reviewFocus').value=form.focus=next
      return toast('已加入审稿重点，所有席位都会看到。')
    }
    if(action==='upload')return $('#reviewFile').click()
    if(action==='sample')return load(sample,'示例手稿')
    if(action==='clear'){load('','');$('#loadNotice').textContent='';$('#reviewBody').focus();return}
    if(action==='all'){cancelTransfer();form.journals=[...names];return update(false)}
    if(action==='stop'&&r?.id===running){
      cancelled=true
      if(ownsTask&&studio.busy)studio.interrupt()
      return
    }
    if(action==='resume')return execute(r)
    if(action==='retry')return execute(r,null,value)
    if(action==='overview')return jump('#panelOverview')
    if(['seat','issue','major','minor'].includes(action)){
      const review=overview.seats.find(s=>s.journal===value)?.report
      if(!review)return
      selected=value
      const target=action==='issue'?+index:review.issues.findIndex(i=>i.severity===action)
      paint(activeRecord)
      return jump(target<0?'#reviewDetail':'#reviewIssue-'+target)
    }
    if(action==='export')return download(r.title+'-模拟审稿.md',panelMarkdown(r)+(r.warning?'\n\n## 原稿提取限制\n\n'+r.warning:''))
    if(action==='original')return original()
    if(action==='copy')return download(r.title+'-送审稿.md',r.versions[0].body)
    if(action==='checklist')return download(r.title+'-逐条回复.md',responseChecklist(r))
    if(action==='dismiss')return $('#modal').close()
    if(action==='locate')return locate(value,index)
    if(action==='shared')return locate('shared',value)
    if(reading)return toast('正在提取正文，请稍候。')
    if(!form.body.trim()){$('#reviewBody').focus();return toast('请先上传或粘贴论文正文。')}
    if(form.body.length>max)return toast('正文超过 30 万字符，请分部分送审。')
    if(action==='scan')return quickScan()
    if(action!=='run'||!form.journals.length)return
    if(running||studio.busy)return toast('另一个任务正在执行。')
    // A document can fit in the import field yet exceed one journal's
    // full prompt budget. Keep the form intact if any seat cannot start.
    const attachments={}
    if(form.attach){
      const d=studio.local&&docs().find(x=>x.id===form.docId)
      if(!d||d.body!==form.body||!form.offered.length||JSON.stringify(studyExcerpts(d.study))!==JSON.stringify(form.offered)){
        resetOffer();update()
        return toast('原稿或研究摘录已变化。请重新选稿并核对附件。')
      }
      attachments.theoremExcerpts=structuredClone(form.offered)
    }
    const material=extras({warning:form.warning,...attachments})
    for(const journal of roundJournals(form))reviewPrompt(journal,form.body,material,form.focus,1)
    if(!studio.local)return sendLocal()
    if(!studio.online)return studio.info()
    const body=form.body
    const title=body.trim().split(/\n/).find(x=>x.trim()).replace(/^#+\s*/,'').slice(0,135)||form.source
    const record={id:crypto.randomUUID(),docId:form.docId||null,title,time:Date.now(),tokens:0,status:'pending',warning:form.warning,...attachments,
      versions:[{body,label:'送审原文'}],panel:[{version:0,rubricVersion:1,journals:[...form.journals],focus:form.focus.trim(),reviews:[]}]}
    cancelTransfer()
    const initial=archive.save(record)
    form=fresh()
    navigate('review',record.id)
    return execute(record,initial)
  }
  document.addEventListener('click',event=>{
    const key=event.target.closest('[data-referee]')?.dataset.referee
    if(key)handle(...key.split(':')).catch(error=>toast(error.message))
  })
  document.addEventListener('input',({target:t})=>{
    if(t.id==='reviewBody'||t.id==='reviewFocus'||t.dataset.seat)cancelTransfer()
    if(t.id==='reviewBody'){
      if(reading){generation++;reading=false;$('#loadNotice').textContent=form.warning}
      if(form.offered.length)resetOffer()
      form.body=t.value;update()
    }
    if(t.id==='reviewFocus'){form.focus=t.value}
    if(t.dataset.seat){
      form.journals=names.filter(k=>$('[data-seat="'+k+'"]').checked);update(false)
    }
  })
  document.addEventListener('change',({target:t})=>{
    if(t.id==='attachEvidence'&&studio.local&&form.offered.length){
      form.attach=t.checked
      $('#reviewCount').textContent=countNotice()
    }
    if(t.id==='reviewFile'){upload(t.files[0]);t.value=''}
    if(t.id==='reviewChoice'&&t.value){
      const x=docs().find(d=>d.id===t.value)
      if(x)load(x.body,x.title,'',x.id)
    }
  })
  for(const type of ['dragover','dragleave','drop'])document.addEventListener(type,event=>{
    if(!$('#dropReview'))return
    event.preventDefault()
    const inside=event.target.closest('#dropReview')
    $('#dropReview').classList.toggle('over',!!inside&&type==='dragover')
    if(inside&&type==='drop')upload(event.dataTransfer.files[0])
  })
  return {list,forDoc,render:id=>{
    generation++;reading=false;cancelTransfer()
    if(id?.startsWith('receive=')){receiveLocal(id.slice(8));return input()}
    return render(id)
  }}
}
