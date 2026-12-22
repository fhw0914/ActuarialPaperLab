import {lenses,verdicts,reviewRound,reviewPrompt,panelMarkdown,roundJournals,MAX_FOCUS,MAX_PROMPT} from './panel.js'
import {journals,fmt} from './library.js'
import {localURL,studio} from './studio.js'
import {review as scan} from './engine.js'

const $=s=>document.querySelector(s)
const names=Object.keys(lenses)
const fresh=()=>({body:'',source:'',focus:'',journals:[...names],warning:''})
const missingPagesWarning=pages=>pages.length?'原 PDF 第 '+pages.join('、')+' 页未提取到文字。请检查是否缺失内容，必要时先做 OCR。未提供的内容无法评阅。':''
const max=300000
export function refereeDesk({esc:e,icon,journalTag,docs,toast,download,pop,archive,navigate,sample,stamp}){
  const b=(act,label,cls='btn sm')=>`<button type="button" class="${cls}" data-referee="${e(act)}">${label}</button>`
  let form=fresh(),reading=false,running='',selected='',activeRecord=null,cancelled=false
  let generation=0,cancelTransfer=()=>{},ownsTask=false
  const volatile=new Set(),removing=new Set()
  const exclusive=(id,run)=>{
    if(!globalThis.navigator?.locks)return run()
    return navigator.locks.request('apl-review-'+id,{ifAvailable:true},lock=>{
      if(!lock)throw new Error('另一窗口正在处理这份审稿。请在该窗口查看进度。')
      return run()
    })
  }
  const extras=r=>r.warning?[{extractionWarning:r.warning}]:[]
  const complete=r=>r.panel[0].reviews.length===roundJournals(r.panel[0]).length
  const reportLink=r=>'#review/'+encodeURIComponent(r.id)
  const buttonName=()=>studio.local?'生成模拟审稿报告':'带到本机模拟审稿'
  const countNotice=()=>`已选 ${form.journals.length} 个视角 · ${form.journals.length} 次独立请求`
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
    if(!d)return
    form={...fresh(),body:d.body,source:d.title}
  }
  function input(){
    const choices=docs().filter(d=>d.body?.trim()).sort((a,b)=>b.time-a.time)
    return `<div class="wrap inner taskPage reviewPage">
      <div class="line pageHead"><div><h1>模拟审稿</h1><p>提供一篇已有手稿，选择期刊视角，获取可逐条核对的中文意见。原文保持不变。</p></div>${studio.badge()}</div>
      <div class="readLayout">
        <section class="panel manuscriptBox">
          <div class="line"><h2>论文原稿</h2><div class="actions">${b('sample','载入示例','textLink')}${b('clear','清空','plain')}</div></div>
          <input type="file" id="reviewFile" accept=".pdf,.md,.txt,.tex" hidden>
          <button id="dropReview" data-referee="upload" class="dropReview" type="button">
            ${icon('file-up',26)}<span><strong>选择文件或拖到这里</strong><small>PDF、LaTeX、Markdown 或 TXT · 最大 15 MB</small></span>
          </button>
          ${choices.length?`<select id="reviewChoice" aria-label="从我的稿件选择"><option value="">从我的稿件选择…</option>${choices.map(d=>`<option value="${e(d.id)}">${e(d.title)}</option>`).join('')}</select>`:''}
          <div class="line bodyCount"><label for="reviewBody" id="reviewSource">${e(form.source||'或直接粘贴正文')}</label><span id="reviewSize">${fmt(form.body.length)} 字符</span></div>
          <textarea id="reviewBody" spellcheck="false" placeholder="在此粘贴手稿。导入 PDF 后，请先核对公式、表格和分栏顺序。">${e(form.body)}</textarea>
          <p class="muted" id="loadNotice" role="status">${e(form.warning)}</p>
        </section>
        <aside class="panel reviewSettings"><div class="line"><h2>审稿视角</h2>${b('all','全选四刊','textLink')}</div>
          <p class="muted">可选一个或多个期刊。各会话独立阅读同一份原稿。</p>
          <div class="seatSelect">${names.map(k=>`<label title="${e(journals[k].name)}"><input type="checkbox" data-seat="${k}" ${form.journals.includes(k)?'checked':''}>${journalTag(k)} <span>${lenses[k]}</span></label>`).join('')}</div>
          <label for="reviewFocus">特别关注 <small>选填</small></label>
          <textarea id="reviewFocus" rows="3" maxlength="${MAX_FOCUS}" placeholder="例如，检验定理 2 的条件是否充分，给出可能的反例。">${e(form.focus)}</textarea>
          <div class="readSummary" id="reviewCount">${countNotice()}</div>
          ${b('run',buttonName()+' '+icon('arrow-right',17),'btn primary runReview')}
          ${b('scan','仅做本地结构检查','plain quickScan')}
          <p class="muted">每份完整请求含正文、重点和指令，最多 ${fmt(MAX_PROMPT)} 字符。${studio.local?'点击生成后，原稿与审稿重点会发给 OpenAI，使用本机 ChatGPT 额度。送审副本和意见独立保存在此浏览器。删除原稿不会清除报告。':'启动 ActuarialLab.command 后，可把手稿送到本机窗口，核对内容后再启动 ChatGPT 审稿。结构检查无需模型。'}</p>
        </aside>
      </div>
      <section id="reviewScan"></section>
      ${list()}</div>`
  }
  const bullets=xs=>xs?.length?'<ul>'+xs.map(t=>'<li>'+e(t)+'</li>').join('')+'</ul>':''
  function seatCard(j){
    const issues=severity=>j.issues.filter(x=>x.severity===severity).map((i,n)=>`<article class="readerIssue">
      <h4>${n+1}. ${e(i.section)}</h4><p>${e(i.problem)}</p>
      <blockquote>${e(i.quote)}</blockquote>
      ${i.verified?b('locate:'+j.issues.indexOf(i),icon('search',14)+' 查看原文 '+e(i.location||''),'textLink'):'<small>原稿中未精确匹配这段引文，请人工核实。</small>'}
      <p><strong>修改建议　</strong>${e(i.fix)}</p></article>`).join('')
    const major=issues('major'),minor=issues('minor')
    return `<div class="line seatHead"><h2>${e(journals[j.journal].name)}</h2><span class="decision ${j.decision==='ready'?'pass':''}">${e(verdicts[j.decision])}</span></div>
      <h3>贡献概述</h3><p>${e(j.summary)}</p>${j.rationale?'<h3>判断依据</h3><p>'+e(j.rationale)+'</p>':''}
      ${j.strengths?.length?'<h3>主要优点</h3>'+bullets(j.strengths):''}
      <h3>主要问题</h3>${major||'<p>本席未列出需要大修的问题。</p>'}
      ${minor?'<h3>次要问题</h3>'+minor:''}
      ${j.suggestions?.length?'<h3>进一步建议</h3>'+bullets(j.suggestions):''}
      ${j.limitations?'<h3>核验边界</h3><p>'+e(j.limitations)+'</p>':''}`
  }
  function results(r){
    const round=r.panel[0],seats=roundJournals(round)
    const current=round.reviews.find(j=>j.journal===selected)||round.reviews[0]
    selected=current?.journal||''
    const done=complete(r),busy=running===r.id
    const message=!busy&&r.status==='running'?(done?'':'上次审稿未完成，请确认没有其他窗口正在审稿后继续。'):r.message
    return `<div class="line readActions">
      <span>${round.reviews.length} / ${seats.length} 份意见 · ${fmt(r.tokens)} tokens</span>
      <div class="actions">${running===r.id?b('stop','停止审稿'):done?'':b('resume','继续剩余席位','btn primary sm')}
      ${round.reviews.length?b('export',icon('download',16)+' 导出审稿报告'):''}${b('original','查看送审原文')}</div></div>
      ${r.warning?`<p class="tip">${e(r.warning)}</p>`:''}
      ${volatile.has(r.id)?'<p class="tip">未能持久保存，请在关闭本页前导出报告。</p>':''}
      ${message?`<p class="flowMessage ${busy?'inProgress':''}" role="status">${e(message)}</p>`:''}
      <div class="readLayout readResults"><aside class="readerList">
        ${seats.map(k=>{
          const j=round.reviews.find(x=>x.journal===k)
          return `<button data-referee="seat:${k}" aria-pressed="${k===selected}" ${j?'':'disabled'}>
            ${journalTag(k)} <span>${lenses[k]}</span><small>${j?verdicts[j.decision]+' · '+j.issues.length+' 项意见':'等待审阅'}</small></button>`
        }).join('')}
        <p class="muted">来自同一模型服务的模拟意见。各期刊没有参与本次评阅。</p>
      </aside><section class="panel readerCard">${current?seatCard(current):'<h3>等待第一份意见</h3><p>每个席位返回后都会独立保存。可随时停止，之后继续。</p>'}</section></div>`
  }
  function render(id){
    if(id?.startsWith('from=')){applyDoc(id.slice(5));id=''}
    activeRecord=id&&archive.get(id)
    selected=''
    if(!id)return input()
    if(!activeRecord)return `<div class="wrap inner"><h2>当前浏览器没有这份报告</h2><p>请在创建报告的浏览器中打开。</p><a href="#review" class="btn">新建审稿</a></div>`
    const r=activeRecord
    return `<div class="wrap inner taskPage reviewPage">
      <div class="line"><a href="#review" class="textLink">${icon('arrow-left',15)} 新建审稿</a>${studio.badge()}</div>
      <div class="readingTitle"><small>模拟审稿报告　/　${stamp(r.time)}</small><h1>${e(r.title)}</h1>
      ${r.panel[0].focus?'<p>审稿重点　'+e(r.panel[0].focus)+'</p>':''}</div>
      <section id="readResults">${results(r)}</section></div>`
  }
  function paint(r){
    if(activeRecord?.id===r.id&&$('#readResults')){
      activeRecord=r
      $('#readResults').innerHTML=results(r)
    }
  }
  function update(){
    if(!$('#reviewSize'))return
    $('#reviewSize').textContent=fmt(form.body.length)+' 字符'
    $('#reviewSource').textContent=form.source||'或直接粘贴正文'
    $('#reviewCount').textContent=countNotice()
    $('#reviewScan').innerHTML=''
    for(const x of document.querySelectorAll('[data-seat]'))x.checked=form.journals.includes(x.dataset.seat)
    $('.runReview').disabled=reading||!form.journals.length
  }
  function load(value,source,warning=''){
    generation++;reading=false;cancelTransfer()
    form.body=value;form.source=source;form.warning=warning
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
    const rows=scan(form.body,form.journals[0]||'IME')
    const box=$('#reviewScan')
    box.innerHTML=`<div class="panel"><h2>本地结构检查</h2><p class="muted">仅按文本特征查找论文要素，不判断数学正确性或给出期刊决定。</p>
      ${rows.map(x=>`<details><summary>${x.found?'找到线索':'请核实'} · ${e(x.title)}</summary><p>${e(x.detail)}</p>${x.quote?'<blockquote>'+e(x.quote)+'</blockquote>':''}</details>`).join('')}</div>`
    box.scrollIntoView({block:'start'})
  }
  async function execute(r,initial){
    if(running||studio.busy)return toast('另一个任务正在执行。')
    if(!studio.online)return studio.info()
    if(!r||complete(r)||removing.has(r.id))return
    running=r.id;cancelled=false;paint(r)
    try{
      if(initial&&await initial===false)volatile.add(r.id)
      await exclusive(r.id,async()=>{
        if(!initial&&!volatile.has(r.id)&&archive.isCurrent&&!await archive.isCurrent(r.id))
          throw new Error('其他窗口已更新或删除这份审稿。请刷新页面后核对。')
        await runReview(r)
      })
    }finally{
      running='';cancelled=false;paint(r)
    }
  }
  async function runReview(r){
    const round=r.panel[0]
    const doc={...r,body:r.versions[0].body}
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
          check()
          const response=await ask(prompt)
          check()
          return response
        }
        try{
          await reviewRound(doc,round,extras(r),askSeat,save,(k,i,n)=>{
            check()
            r.message=`第 ${i+1} / ${n} 席 · ${k} · ${lenses[k]}`;paint(r)
          })
        }finally{ownsTask=false}
      },u=>{if(u)r.tokens+=(u.input_tokens||0)+(u.output_tokens||0)})
      r.message='';r.status='done'
    }catch(err){
      r.status='paused';r.message=cancelled||err.name==='AbortError'?'已停止。可稍后继续。':err.message
    }finally{if(archive.get(r.id))await save()}
  }
  function original(issue){
    const body=activeRecord.versions[0].body
    const at=issue?.verified?body.indexOf(issue.quote):-1
    const content=at<0?e(body):e(body.slice(0,at))+'<mark>'+e(issue.quote)+'</mark>'+e(body.slice(at+issue.quote.length))
    pop('送审原文',`<pre class="frozenText">${content}</pre>`,true)
    if(at>=0)$('#modal mark')?.scrollIntoView({block:'center'})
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
      form={body:v.body,source:'从公开版接收的手稿',focus:v.focus,journals:v.journals,warning:missingPagesWarning(missing)}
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
  async function handle(action,value){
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
    if(action==='upload')return $('#reviewFile').click()
    if(action==='sample')return load(sample,'示例手稿')
    if(action==='clear'){load('','');$('#loadNotice').textContent='';$('#reviewBody').focus();return}
    if(action==='all'){cancelTransfer();form.journals=[...names];return update()}
    if(action==='stop'&&r?.id===running){
      cancelled=true
      if(ownsTask&&studio.busy)studio.interrupt()
      return
    }
    if(action==='resume')return execute(r)
    if(action==='seat'){selected=value;return paint(activeRecord)}
    if(action==='export')return download(r.title+'-模拟审稿.md',panelMarkdown(r)+(r.warning?'\n\n## 原稿提取限制\n\n'+r.warning:''))
    if(action==='original')return original()
    if(action==='locate')return original(r.panel[0].reviews.find(x=>x.journal===selected)?.issues[+value])
    if(reading)return toast('正在提取正文，请稍候。')
    if(!form.body.trim()){$('#reviewBody').focus();return toast('请先上传或粘贴论文正文。')}
    if(form.body.length>max)return toast('正文超过 30 万字符，请分部分送审。')
    if(action==='scan')return quickScan()
    if(action!=='run'||!form.journals.length)return
    if(running||studio.busy)return toast('另一个任务正在执行。')
    // A document can fit in the import field yet exceed one journal's
    // full prompt budget. Keep the form intact if any seat cannot start.
    for(const journal of roundJournals(form))reviewPrompt(journal,form.body,extras(form),form.focus)
    if(!studio.local)return sendLocal()
    if(!studio.online)return studio.info()
    const body=form.body
    const title=body.trim().split(/\n/).find(x=>x.trim()).replace(/^#+\s*/,'').slice(0,135)||form.source
    const record={id:crypto.randomUUID(),title,time:Date.now(),tokens:0,status:'pending',warning:form.warning,
      versions:[{body,label:'送审原文'}],panel:[{version:0,journals:[...form.journals],focus:form.focus.trim(),reviews:[]}]}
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
      form.body=t.value;update()
    }
    if(t.id==='reviewFocus'){form.focus=t.value}
    if(t.dataset.seat){
      form.journals=names.filter(k=>$('[data-seat="'+k+'"]').checked);update()
    }
  })
  document.addEventListener('change',({target:t})=>{
    if(t.id==='reviewFile'){upload(t.files[0]);t.value=''}
    if(t.id==='reviewChoice'&&t.value){
      const x=docs().find(d=>d.id===t.value)
      if(x)load(x.body,x.title)
    }
  })
  for(const type of ['dragover','dragleave','drop'])document.addEventListener(type,event=>{
    if(!$('#dropReview'))return
    event.preventDefault()
    const inside=event.target.closest('#dropReview')
    $('#dropReview').classList.toggle('over',!!inside&&type==='dragover')
    if(inside&&type==='drop')upload(event.dataTransfer.files[0])
  })
  return {list,render:id=>{
    generation++;reading=false;cancelTransfer()
    if(id?.startsWith('receive=')){receiveLocal(id.slice(8));return input()}
    return render(id)
  }}
}
