import {register} from './frontier.js'
import {topicDesk} from './topics.js'
import {journeyDesk} from './journey.js'
import {autopilot} from './autopilot.js'
import {readPages} from './import.js'
import {readPaper,propose,writePaper} from './research.js'
import {search,fmt,doiLink,journals,indexPapers} from './library.js'
export const localURL='http://127.0.0.1:8773'
const isMacLab=location.origin===localURL
const usageURL='https://chatgpt.com/codex/settings/usage'
const authHelp='https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan'
let session='',ready=false,example=false,caseReady=false,case4=false,case5=false,case6=false,case11=false,oa={},shelf=new Map(),papers=[],catalog,ui,db
let query='',journal='',onlyOA=true,shown=7,chosen=[],seed='',proposals=[],paperSet=[],view='catalog',selection=''
let stats={calls:0,inputs:0,outputs:0,cached:0,unknown:0}
let active=null,flow,topics,journey
const $=s=>document.querySelector(s)
const txt=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const b=(act,label,cls='btn sm')=>`<button type="button" data-lab="${txt(act)}" class="${cls}">${label}</button>`
const external=(href,label,cls='textLink')=>`<a class="${cls}" href="${txt(href)}" target="_blank" rel="noopener noreferrer">${txt(label)} ${ui.icon('arrow-up-right',15)}</a>`
const name=doi=>catalog.get(doi)?.title||doi
const plainPaper=p=>({title:p.title,doi:p.doi,journal:p.journal,date:p.date,authors:p.authors,venue:p.venue})
const count=()=>fmt(stats.inputs+stats.outputs)
const stateText=()=>ready?'ChatGPT 已连接':isMacLab?'未连接 ChatGPT':'公开版'
const linkToLab=(doi='')=>localURL+'/#research'+(doi?'/'+encodeURIComponent(doi):'')
const launch=doi=>external(doi?linkToLab(doi):localURL+'/','打开本机工作台','btn primary')
const sourceInfo=doi=>oa[doi]?txt(oa[doi].source)+' · '+txt(oa[doi].version):'请导入已获取的 PDF'
const evidenceSources=dois=>dois.filter(doi=>shelf.get(doi)?.reading).map(doi=>({paper:{...plainPaper(catalog.get(doi)),version:shelf.get(doi).origin},reading:shelf.get(doi).reading}))
function persist(){
  try{localStorage.setItem('apl-research-state',JSON.stringify({chosen,stats,seed,proposals,paperSet,selection}))}catch{ui.toast('本机存储空间不足，请导出稿件后清理旧版本。')}
}
function openShelf(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('ActuarialLabFullTexts',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'doi'})
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      db=req.result
      const all=db.transaction('papers').objectStore('papers').getAll()
      all.onsuccess=()=>{
        for(const item of all.result){
          if(item.paper)register([item.paper],catalog,oa)
          if(catalog.has(item.doi))shelf.set(item.doi,item)
        }
        resolve()
      }
      all.onerror=()=>reject(all.error)
    }
  })
}
async function update(doi,item){
  if(item)shelf.set(doi,item);else shelf.delete(doi)
  if(!db)return ui.toast('全文仅临时保存在本页，刷新后会丢失。')
  try{
    await new Promise((resolve,reject)=>{
      const tr=db.transaction('papers','readwrite')
      const store=tr.objectStore('papers')
      if(item)store.put(item);else store.delete(doi)
      tr.oncomplete=resolve;tr.onabort=()=>reject(tr.error)
    })
  }catch{ui.toast('空间不足，当前全文未持久保存。')}
}
async function connect(){
  if(!isMacLab)return
  ready=false
  try{
    const r=await fetch('/lab/status',{headers:{'X-Lab-Client':'studio'},cache:'no-store'})
    const status=await r.json()
    if(status.app!=='ActuarialLab')return
    session=status.session;ready=status.ready;example=!!status.example;caseReady=!!status.case;case4=!!status.case4;case5=!!status.case5;case6=!!status.case6;case11=!!status.case11
  }catch{}
}
async function loadSurveyIndex(){
  if(!isMacLab||!session)return
  // Bibliographic metadata only. Loading a page never starts an online
  // refresh, an abstract scan or a model call.
  const {papers:rows}=await post('survey-index',{})
  const ids=new Map(papers.map(p=>[p.doi,p]))
  for(const p of indexPapers(rows)){
    if(!Object.hasOwn(journals,p.journal)||!p.doi||!/^\d{4}-\d{2}/.test(p.date))continue
    const old=ids.get(p.doi)
    if(old)old.hasAbstract=!!p.hasAbstract
    else{
      ids.set(p.doi,p)
      papers.push(p)
      catalog.set(p.doi,p)
    }
  }
  papers.sort((a,b)=>b.date.localeCompare(a.date))
}
async function post(route,body,signal){
  const res=await fetch('/lab/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Lab-Session':session},redirect:'error',body:JSON.stringify(body),signal}).catch(e=>{throw new Error(e.name==='AbortError'?'已停止当前任务。':'本机服务中断，请重启 ActuarialLab.command。')})
  if(!res.ok){
    const error=await res.json().catch(()=>({}))
    throw new Error(error.error||(res.status===403?'本机服务已重启，请刷新后继续。':'请求失败，请重试。'))
  }
  return ['pdf','typeset','reproduce','edition'].includes(route)?res.blob():res.json()
}
function stop(){
  if(active){
    if(active.id)post('stop',{id:active.id}).catch(()=>{})
    active.abort.abort()
  }
}
function notify(line){if($('#labProgress'))$('#labProgress').textContent=line}
function use(usage){
  stats.calls++
  if(usage){stats.inputs+=usage.input_tokens;stats.outputs+=usage.output_tokens;stats.cached+=usage.cached_input_tokens||0}
  else stats.unknown++
  persist()
  document.querySelectorAll('.labCount').forEach(el=>el.textContent=count())
}
async function processTask(title,fn,inline=false,meter=()=>{}){
  if(active)throw new Error('上次任务尚未结束。')
  if(!isMacLab||!session)throw new Error('请先启动本机工作台。')
  const task={inline,abort:new AbortController(),id:null}
  active=task
  if(!inline)ui.pop(title,`<div class="labRun"><span></span><p id="labProgress">正在开始…</p></div>
    <p>已完成的步骤会保留。处理期间请保持此页开启。</p><div class="line"><small>累计 <span class="labCount">${count()}</span> tokens</small>${b('stop','停止任务')}</div>`)
  const check=()=>{if(task.abort.signal.aborted)throw new Error('已停止后续步骤。')}
  const ask=stage=>async prompt=>{
    check()
    if(!ready)throw new Error('请先在本机 Codex 中使用 ChatGPT 登录。')
    task.id=crypto.randomUUID()
    const started=Date.now()
    // Show elapsed time for the current request only. Keep the live region
    // quiet and do not infer model progress from elapsed time.
    const tick=()=>{
      const node=inline?$('.flowMessage.inProgress'):$('#labProgress')
      if(!node||active!==task||task.abort.signal.aborted)return
      const s=Math.max(0,Math.floor((Date.now()-started)/1000))
      node.dataset.waiting='本次请求已等待 '+Math.floor(s/60)+' 分 '+String(s%60).padStart(2,'0')+' 秒'
    }
    const clock=setInterval(tick,1000)
    let reply
    try{reply=await post('run',{prompt,stage,id:task.id},task.abort.signal)}
    finally{
      clearInterval(clock)
      task.id=null
      if(active===task)document.querySelectorAll('[data-waiting]').forEach(node=>node.removeAttribute('data-waiting'))
    }
    use(reply.usage);meter(reply.usage,stage,Math.max(0,Date.now()-started))
    check();return reply.result
  }
  try{return await fn(ask,task.abort.signal,check)}
  finally{
    if(active===task)active=null
    if(!inline&&$('#labProgress'))$('#modal').close()
  }
}
function info(){
  ui.pop('ChatGPT 与本机用量',`<p class="connected">${stateText()}</p>
  ${isMacLab?`<p>${ready?'深度任务使用这台 Mac 上 Codex 已登录的 ChatGPT 账号。':'请启动 Codex 并使用 ChatGPT 登录，再点重新检测。'}全文、相关证据及稿件会按任务发送至 OpenAI。请仅处理允许使用的内容。不会自动改用 API Key。</p>
  <div class="labStats"><div>输入<b>${fmt(stats.inputs)}</b></div><div>输出<b>${fmt(stats.outputs)}</b></div><div>合计 tokens<b>${count()}</b></div></div>
  <p>此浏览器已记录 ${stats.calls} 次返回，输入中含 ${fmt(stats.cached)} 个缓存 token。${stats.unknown?'另有 '+stats.unknown+' 次无统计。':''}取消、失败与其他设备的用量可能未计入。额度扣减按账号套餐计算。</p>
  <div class="actions">${b('check','重新检测')}${external(usageURL,'查看账号用量')}${external(authHelp,'官方说明')}</div>`:localIntro('')}`)
}
function localIntro(doi){
  return `<p>深度任务由你的 Mac 通过已登录的 Codex 调用 ChatGPT。先在项目文件夹双击 <b>ActuarialLab.command</b>，保持终端窗口开启。</p>
    <p>本机与公开版分别保存数据。全文、稿件和登录信息不会上传到 GitHub。执行模型任务时，相应内容会发送至 OpenAI 并使用账号额度。</p>
    <div class="actions">${launch(doi)}${external('https://github.com/fhw0914/ActuarialPaperLab#readme','启动说明')}</div>`
}
function badge(){
  return b('usage',`<i class="lamp ${ready?'lit':''}"></i>${stateText()}${isMacLab?' · <span class="labCount">'+count()+'</span> tokens':''}`,'labBadge')
}
function render(arg){
  if(!arg)return journey.render()
  if(arg==='advanced')return flow.render('')
  if(arg==='outline'||arg.startsWith('topic=')||arg.startsWith('project='))return flow.render(arg)
  if(arg&&catalog.has(arg)){
    query=arg;onlyOA=false;view='catalog';journal=''
    if(isMacLab&&!chosen.includes(arg)&&chosen.length<6){chosen.push(arg);persist()}
  }
  return `<div class="wrap inner studio"><div class="line pageHead"><div><h1>手动研究</h1><p>自行选择论文，精读全文，依据逐页证据提出问题，撰写英文稿。</p></div>${badge()}</div>
  <div class="flowTabs"><a href="#ideas">通读选题</a><a href="#research/advanced">自动精读</a><b>手动研究</b></div>
  ${!isMacLab?`<section class="localIntro"><div><h3>使用你的 ChatGPT 账号</h3>${localIntro(arg)}</div></section>`:!ready?`<div class="tip">未检测到 ChatGPT 登录。请在本机 Codex 登录后 ${b('check','重新检测','textLink')}。</div>`:''}
  <div class="labSteps">${['收集全文','逐页精读','理论选题','写作与评改'].map((s,i)=>`<span><b>0${i+1}</b> ${s}</span>`).join('')}</div>
  <div class="columns"><div class="panel researchList">
    <div class="tabs">${b('catalog','文献检索','tab') }${isMacLab?b('shelf','我的全文','tab'):''}</div>
    <div class="line researchSearch"><div class="search">${ui.icon('search',17)}<input type="search" id="labQuery" value="${txt(query)}" placeholder="题名、作者、主题或 DOI" aria-label="全文检索范围"></div>
    <select id="labJournal" aria-label="筛选来源期刊"><option value="">全部期刊</option>${Object.keys(journals).map(k=>`<option ${journal===k?'selected':''}>${k}</option>`).join('')}</select></div>
    <label class="checkline" id="oaOnly"><input type="checkbox" id="labOA" ${onlyOA?'checked':''}> 仅看有公开 PDF 线索的论文（${fmt(Object.keys(oa).length)}）</label>
    <div id="labList"></div></div>
  <aside class="panel" id="labTray"></aside></div>
  <div id="labPlans"></div>
  <input type="file" id="labFile" accept=".pdf,.txt,.md,.tex" hidden></div>`
}
function showList(){
  if(!$('#labList'))return
  const saved=view==='shelf'
  $('#oaOnly').hidden=saved
  for(const k of ['shelf','catalog'])$('[data-lab="'+k+'"]')?.classList.toggle('active',k===view)
  const filtered=[...catalog.values()].filter(p=>(!journal||p.journal===journal)&&(saved?shelf.has(p.doi):!onlyOA||oa[p.doi]))
  const list=search(filtered,query)
  $('#labList').innerHTML=`<small>${fmt(list.length)} 篇 · 预印本及作者稿与正式版本可能有差异</small>`+
  (list.length?list.slice(0,shown).map(p=>{
    const picked=chosen.includes(p.doi)
    return `<div class="labRow"><div class="meta">${ui.journalTag(p.journal)} ${p.date.slice(0,4)} · ${shelf.get(p.doi)?.reading?'已精读':shelf.has(p.doi)?'已导入':sourceInfo(p.doi)}</div>
    <div class="line"><button class="paperTitle" data-do="open:${txt(p.doi)}">${txt(p.title)}</button>${isMacLab?b('add:'+p.doi,picked?'已选择':'+ 选择','btn sm '+(picked?'taken':'')):oa[p.doi]?external(oa[p.doi].url,'PDF','btn sm'):external(doiLink(p),'原文','btn sm')}</div></div>`
  }).join(''):'<p class="tip">未找到记录。试试英文关键词，或切换到全部题录后手动导入 PDF。</p>')+
  (list.length>shown?b('more','加载更多','textLink more'):'')
}
function tray(){
  if(!$('#labTray'))return
  if(!isMacLab){
    $('#labTray').innerHTML=`<h3>全文来源</h3><p class="muted">下表为已匹配的开放版本线索数。完成下载、文本提取和逐页核对后，才会记为已精读。</p>
    ${Object.keys(journals).map(j=>`<div class="line labRow">${ui.journalTag(j)} <strong>${papers.filter(p=>p.journal===j&&oa[p.doi]).length} 篇</strong></div>`).join('')}
    <p class="tip">若出版社要求订阅，可在本机选择相应题录后，导入你有权使用的 PDF。</p>`
    return
  }
  const read=chosen.filter(d=>shelf.get(d)?.reading)
  $('#labTray').innerHTML=`<div class="line"><h3>本次研究</h3><small>${read.length} / ${chosen.length} 已精读</small></div>
    ${!chosen.length?`<p class="tip">在文献检索中选择 1–6 篇论文。可先获取公开版本，也可以导入手头的 PDF。</p>`:''}
    ${chosen.map(doi=>{
      const item=shelf.get(doi)
      return `<div class="labRow"><div class="line"><div class="meta">${ui.journalTag(catalog.get(doi).journal)} ${item?item.pages.length+' 页 · '+txt(item.origin):sourceInfo(doi)}</div>${b('add:'+doi,'移除','plain')}</div><h4>S${chosen.indexOf(doi)+1} · ${txt(name(doi))}</h4>
      <div class="actions">${item?b('evidence:'+doi,item.reading?'核对逐页证据':'查看提取文本','textLink'):oa[doi]?b('fetch:'+doi,'获取公开全文','textLink'):''}
      ${b('upload:'+doi,item?'更换文件':'导入 PDF','plain')}${oa[doi]?external(oa[doi].url,'来源'):external(doiLink(catalog.get(doi)),'原文')}</div></div>`
    }).join('')}
    ${chosen.length>read.length?`<button data-lab="read" class="btn primary fill" ${ready?'':'disabled'}>${ui.icon('book-open',17)} 获取并精读未读全文</button>`:''}
    <label for="labSeed">研究方向</label><textarea id="labSeed" maxlength="1000" placeholder="例如，分散化在什么依赖结构下失效？">${txt(seed)}</textarea>
    <button class="btn fill ${read.length&&read.length===chosen.length?'primary':''}" data-lab="propose" ${read.length===chosen.length&&read.length&&ready?'':'disabled'}>基于全文提出选题 ${ui.icon('arrow-right',16)}</button>
    <p class="muted">每项深度操作会向 OpenAI 发送相应材料并使用当前 ChatGPT 账号的 Codex 额度。长文将分段处理。</p>
    ${example?`<div class="demoLaunch"><b>风险分担 · 实测案例</b><small>10 页论文，19 条证据，3 个选题，1 轮评改。查看已有结果不消耗额度。</small>${b('example','查看修订稿与证据 '+ui.icon('arrow-right',16),'textLink')}</div>`:''}`
}
function plans(){
  if(!$('#labPlans'))return
  const exact=paperSet.length===chosen.length&&paperSet.every((d,i)=>chosen[i]===d&&shelf.get(d)?.reading)
  $('#labPlans').innerHTML=!exact||!proposals.length?'':`<div class="panel"><div class="line"><h2>理论选题</h2><label>目标期刊 <select id="labTarget">${Object.keys(journals).map(k=>`<option ${k===selection?'selected':''}>${k}</option>`).join('')}</select></label></div>
  <p class="muted">以下问题由本次阅读提出。首创性仍需扩大检索，并核查原文和证明。</p>
  ${proposals.map((p,i)=>`<div class="sectionBlock idea"><span>0${i+1}</span><div><h3>${txt(p.title)}</h3><p>${txt(p.detail)}</p><p>${txt(p.plan)}</p>
  ${b('draft:'+i,ui.icon('feather',17)+' 生成英文初稿','btn primary')}</div></div>`).join('')}</div>`
}
function refresh(){showList();tray();plans()}
async function attach(doi,file,origin){
  const pages=(await readPages(file)).map(p=>p.replace(/\s+/g,' ').trim())
  const text=pages.join(' ')
  if(text.length<1200)throw new Error('文字过少，不能确认是论文全文。请检查 PDF 文本层或先做 OCR。')
  const fold=s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'')
  const start=fold(text.slice(0,15000))
  const words=name(doi).split(/[^a-zA-Z0-9]+/).filter(w=>w.length>3)
  if(!start.includes(fold(doi))&&words.filter(w=>start.includes(fold(w))).length<words.length*.55)
    throw new Error('文件内容与所选论文的题名或 DOI 未能对应，请核对后重新导入。')
  const paper=catalog.get(doi)
  await update(doi,{doi,pages,origin,paper:paper?.journal==='EXT'?paper:undefined})
  if(paperSet.includes(doi)){paperSet=[];proposals=[]}
  persist()
}
async function retrieve(doi,signal){
  if(!oa[doi])throw new Error('这篇没有已知公开 PDF，请手动导入有权使用的全文。')
  const blob=await post('pdf',{doi},signal)
  await attach(doi,new File([blob],'paper.pdf'),oa[doi].source+' · '+oa[doi].version)
}
function showEvidence(doi,num=1,focus=null){
  const item=shelf.get(doi)
  if(!item)return ui.toast('尚未导入此篇全文。')
  const {reading,pages}=item
  if(num<1||num>pages.length)return ui.toast('无法定位到此页，请核对全文版本。')
  const page=pages[num-1]
  const marks=focus?[focus]:(reading?.evidence||[]).filter(e=>e.page===num).sort((a,b)=>a.start-b.start)
  let pos=0,source=''
  for(const m of marks){
    if(m.start<pos)continue
    source+=txt(page.slice(pos,m.start))+'<mark>'+txt(page.slice(m.start,m.end))+'</mark>'
    pos=m.end
  }
  source+=txt(page.slice(pos))
  ui.pop(reading?'核对全文证据':'查看提取文本',`<h3 class="sourceHeading">${txt(name(doi))}</h3>
    <div class="meta">${txt(item.origin)} · ${pages.length} 页 ${external(doiLink(catalog.get(doi)),'出版信息')}</div>
    ${reading?`<details class="tip"><summary>阅读摘要 · ${reading.segmentCount} 段，${reading.evidence.length} 条证据</summary><p>${txt(reading.summary)}</p></details>`:''}
    <div class="line pagePick">${num>1?b('page:'+(num-1),'上一页'):'<span></span>'}
    <select id="labPage" data-doi="${txt(doi)}" aria-label="选择原文页码">${pages.map((_,i)=>`<option value="${i+1}" ${num===i+1?'selected':''}>第 ${i+1} 页 / ${pages.length}</option>`).join('')}</select>
    ${num<pages.length?b('page:'+(num+1),'下一页'):'<span></span>'}</div>
    ${focus?'':marks.map(m=>`<div class="evNote"><b>${txt(m.kind)}</b> ${txt(m.note)}</div>`).join('')}
    <div class="extracted">${source||'此页未提取到文字，请先做 OCR。'}</div>
    <div class="line"><small>按导入文件页序定位，数学符号及插图请核对原件。</small>${b('forget:'+doi,'删除全文','plain')}</div>`,true)
  if(focus)$('#modal .extracted mark')?.scrollIntoView({block:'center'})
}

function openUpload(doi){
  const file=$('#labFile')
  file.dataset.doi=doi;file.value='';file.click()
}
async function execute(action,value){
  if(active?.inline&&['read','fetch','check','erase','example','case11','case6','case5','case4','case','replace','draft','propose'].includes(action))
    return ui.toast('请先停止当前研究，再更改全文或开始新任务。')
  switch(action){
    case 'usage':info();return
    case 'check':await connect();$('#modal').close();ui.refresh();return
    case 'stop':stop();return
    case 'shelf':case 'catalog':view=action;shown=7;query='';$('#labQuery').value='';showList();return
    case 'more':shown+=10;showList();return
    case 'add':
      if(chosen.includes(value))chosen=chosen.filter(d=>d!==value)
      else if(chosen.length<6)chosen.push(value)
      else throw new Error('一次最多对照 6 篇论文。请先移除一篇。')
      persist();refresh();return
    case 'fetch':await processTask('获取公开全文',async(_,signal)=>{
      notify('正在提取 PDF 各页文本…');await retrieve(value,signal)
    });refresh();return
    case 'upload':
      if(shelf.has(value)){ui.pop('更换全文',`<p>换入成功后将清除这篇论文原有的精读证据。已有稿件将保留。</p>${b('replace:'+value,'选择新文件')}`);return}
      openUpload(value);return
    case 'replace':$('#modal').close();openUpload(value);return
    case 'forget':
      ui.pop('删除这篇全文？',`<p>仅删除本机的提取文本和阅读记录，稿件保持不变。</p>${b('erase:'+value,'确认删除','btn danger')}`);return
    case 'erase':
      await update(value,null)
      if(paperSet.includes(value)){paperSet=[];proposals=[]}
      persist();$('#modal').close();refresh();return
    case 'pin':{
      const [page,start,end,key,...rest]=value.split(':'),doi=rest.join(':')
      if(!shelf.get(doi)?.reading||(shelf.get(doi).reading.key??'')!==key)return ui.toast('精读版本已变化，请重新核对。')
      showEvidence(doi,+page,{start:+start,end:+end})
      return
    }
    case 'evidence':showEvidence(value);return
    case 'page':showEvidence($('#labPage').dataset.doi,+value);return
    case 'read':{
      const todo=chosen.filter(d=>!shelf.get(d)?.reading)
      await processTask('精读全文',async(ask,signal,check)=>{
        for(const doi of todo){
          if(!shelf.has(doi)){notify('正在获取 '+name(doi));await retrieve(doi,signal);check()}
        }
        for(const [i,doi] of todo.entries()){
          const item=shelf.get(doi)
          const paper=plainPaper(catalog.get(doi))
          const reading=await readPaper(paper,item.pages,ask('read'),(n,total)=>notify('论文 '+(i+1)+' / '+todo.length+' · 共 '+item.pages.length+' 页 · 已核对 '+n+' / '+total+' 段'),{
            retries:1,checkpoint:item.readingCheckpoint,
            async onPart(readingCheckpoint){check();await update(doi,{...item,readingCheckpoint})}
          })
          check()
          const {readingCheckpoint,...clean}=item
          await update(doi,{...clean,reading:{...reading,key:crypto.randomUUID()}})
        }
      })
      refresh();ui.toast('已完成全文精读，可核对逐页证据。');return
    }
    case 'propose':{
      const sources=evidenceSources(chosen)
      if(!sources.length||sources.length!==chosen.length)throw new Error('请先完成所选论文的全文精读。')
      proposals=await processTask('从文献提出研究问题',async ask=>{
        notify('比较模型假设，寻找反例和可检验的理论扩展…')
        return propose(seed,sources,ask('propose'))
      })
      paperSet=[...chosen];selection=sources.find(s=>journals[s.paper.journal])?.paper.journal||'IME';persist();plans()
      $('#labPlans').scrollIntoView();return
    }
    case 'draft':{
      const p=proposals[+value]
      const opts={mode:'draft',topic:[seed,p.title,p.detail,p.plan].join('\n'),journal:selection||'IME',papers:paperSet.map(doi=>catalog.get(doi))}
      const body=await manuscript(opts)
      ui.newPaper(body,opts);return
    }
    case 'case11':case 'case6':case 'case5':case 'case4':case 'case':{
      const {doc,articles}=await post(action,{})
      register(doc.study.external||[],catalog,oa)
      if(!ui.getDoc(doc.id)){
        for(const item of articles){
          const from=shelf.get(item.doi)
          if(from&&(item.pages.length!==from.pages.length||item.pages.some((p,k)=>p!==from.pages[k])))
            throw new Error('本机保存的 PDF 版次与案例有差异，已保留现有笔记。')
          if(!from?.reading)await update(item.doi,item)
          else for(const study of [doc.study,...(doc.study.history||[])]){
            const r=study.read.find(r=>r.doi===item.doi)
            if(r)r.key=from.reading.key
          }
        }
        ui.storeDoc(doc)
      }
      ui.openDoc(doc.id)
      return
    }
    case 'example':{
      const info=await post('example',{})
      const {paper,pages,reading,ideas,draft,review,revise}=info
      if(!shelf.get(paper.doi)?.reading)await update(paper.doi,{doi:paper.doi,origin:'Cambridge Core · 实测案例',pages,reading})
      if(!reading.evidence.every(e=>shelf.get(paper.doi).pages[e.page-1]?.slice(e.start,e.end)===e.quote)){
        throw new Error('本机已导入的论文版次与案例不同，为保护原有笔记，未覆盖现有记录。')
      }
      chosen=[paper.doi];proposals=ideas||[];paperSet=[...chosen];selection=paper.journal
      seed='风险分担中的依赖结构与分散化';persist();refresh()
      if(draft)ui.newPaper(draft,{journal:selection,topic:ideas[0].title,papers:[paper],example:true,usage:info.usage},review,revise)
      else showEvidence(paper.doi)
      return
    }
  }
}
function problem(error){
  refresh()
  if(error?.name==='AbortError'||error?.message?.includes('已停止'))return ui.toast('已停止后续任务。')
  ui.pop('当前步骤未完成',`<p>${txt(error.message||'请稍后重试。')}</p><p>之前的稿件和已完成的阅读记录仍在。模型已经接收的请求可能计入用量。</p>
    <div class="actions">${b('dismiss','返回','btn primary')}${external(usageURL,'查看账号用量')}</div>`)
}
export async function manuscript({mode,topic,journal,papers,text,selected},note=''){
  const names={draft:'生成英文初稿',review:'评阅论文',revise:'按意见修订英文稿'}
  const sources=evidenceSources(papers.map(p=>p.doi))
  return processTask(note+names[mode],async ask=>{
    let calls=0
    return writePaper({mode,topic,journal,sources,text,selected},async prompt=>{
      notify('已关联 '+sources.length+' 篇精读记录 · '+names[mode]+' · 请求 '+(++calls))
      return ask(mode)(prompt)
    })
  })
}
const examplePage=(i,j,pension=false)=>post(pension===true?'case14':'case13',{i,j})
export const studio={
  examplePage,
  projects:all=>journey.list(all)+flow.projects(all),
  referee:(fn,meter)=>processTask('模拟审稿',ask=>fn(ask('review')),true,meter),
  panel:fn=>{
    let last=null
    return processTask('四刊模拟会审',ask=>fn(prompt=>{
      last=null
      return ask('review')(prompt)
    },notify,()=>last),false,u=>{last=u})
  },
  extracts:dois=>evidenceSources(dois).map(({paper,reading})=>({doi:paper.doi,title:paper.title,
    extracts:reading.evidence.map(({quote,page})=>({quote,page}))})),
  get online(){return ready},
  ideas:arg=>['deep','ranking','pension','example'].includes(arg)||/(&|^)(limit|batch)=/.test(arg)
    ?topics.render(arg==='deep'?'':arg):journey.render(arg),
  study:x=>flow.study(x),
  clearStudy:id=>flow.forget(id),
  bundle:result=>post('reproduce',{result}),
  edition:file=>post('edition',{file}),
  pdf:body=>post('typeset',{body}),
  get local(){return isMacLab},
  get busy(){return !!active},
  get activeId(){return active?.id},
  interrupt:stop,badge,render,refresh,info,problem,manuscript,
  has:doi=>!!shelf.get(doi)?.reading,
  matches:ref=>!!shelf.get(ref.doi)?.reading&&ref.key===shelf.get(ref.doi).reading.key,
  oa:doi=>oa[doi],
  get sourceCount(){return Object.keys(oa).length},
  evidence:showEvidence,
  entry:doi=>isMacLab?`<a class="btn primary" href="#research/${encodeURIComponent(doi)}">${ui.icon('book-open',16)} 全文精读</a>`:external(linkToLab(doi),'本机精读','btn primary'),
  async init(options){
    ui=options;papers=ui.data;catalog=ui.lookup
    await Promise.all([
      fetch('./data/open_access.json').then(r=>r.json()).then(list=>{Object.assign(oa,list)}).catch(()=>{}),
      connect(),
      isMacLab?openShelf().catch(()=>{}):null
    ])
    await loadSurveyIndex().catch(()=>{})
    if(isMacLab)try{
      register(ui.knownExternal(),catalog,oa)
      const state=JSON.parse(localStorage.getItem('apl-research-state')||'{}')
      chosen=(state.chosen||[]).filter(d=>catalog.has(d));stats=state.stats||stats;seed=state.seed||''
      proposals=state.proposals||[];paperSet=state.paperSet||[];selection=state.selection||''
    }catch{}
    const shared={...ui,papers,oa,shelf,localURL,local:isMacLab,ready:()=>ready,
      expand:(terms,seeds,signal)=>post('expand',{terms,seeds},signal),
      literature:(terms,dois,signal)=>post('literature',{terms,dois},signal),
      scenarios:signal=>post('scenarios',{},signal),simulate:(plan,signal)=>post('simulate',{plan},signal),
      register:rows=>register(rows,catalog,oa),attach,evidence:showEvidence,
      examplePage,
      badge,info,example,caseReady,case4,case5,case6,case11,stop,update,retrieve,busy:()=>!!active,process:processTask}
    const archive=ui.projects
    // Keep existing workspaces intact. Each view can only reopen its own records.
    const subset=kind=>{
      const accepts=r=>!!r&&(r.kind==='survey')===kind
      return {...archive,list:()=>archive.list().filter(accepts),
        get:id=>{const r=archive.get(id);return accepts(r)?r:undefined}}
    }
    flow=autopilot({...shared,projects:subset(false)})
    journey=journeyDesk({...shared,projects:subset(true),survey:(terms,dois,signal)=>post('survey',{terms,dois},signal)})
    topics=topicDesk({...shared,openChoice:journey.openChoice})
    document.addEventListener('click',e=>{
      const target=e.target.closest('[data-lab]')
      if(!target)return
      const [action,...parts]=target.dataset.lab.split(':')
      if(action==='dismiss')return $('#modal').close()
      execute(action,parts.join(':')).catch(problem)
    })
    document.addEventListener('input',e=>{
      if(e.target.id==='labSeed'){seed=e.target.value;persist()}
      if(e.target.id==='labQuery'){query=e.target.value;shown=7;showList()}
    })
    document.addEventListener('change',async e=>{
      const t=e.target
      if(t.id==='labJournal'||t.id==='labOA'){
        journal=$('#labJournal').value;onlyOA=$('#labOA').checked;shown=7;showList()
      }
      if(t.id==='labTarget'){selection=t.value;persist()}
      if(t.id==='labPage')showEvidence(t.dataset.doi,+t.value)
      if(t.id==='labFile'&&t.files.length){
        try{
          const file=t.files[0]
          ui.toast('正在提取全文…')
          await attach(t.dataset.doi,file,'本机导入')
          refresh();showEvidence(t.dataset.doi)
        }catch(error){problem(error)}
      }
    })
    $('#modal').addEventListener('cancel',()=>{if(!active?.inline)stop()})
    $('#modal').addEventListener('close',()=>{if(active&&!active.inline&&!$('#modal').open)stop()})
    window.addEventListener('pagehide',stop)
  }
}
