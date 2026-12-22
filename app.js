import {manuscriptStats,bibFile} from './journal.js'
import {openWorkspace,innovationReport,downloadName} from './workspace.js'
import {refereeDesk} from './referee.js'
import {previewBlock,experimentPattern,simulationBlock,chartSVG} from './numerical.js'
import {toLatex} from './latex.js'
import {roundDisplay} from './rounds.js'
import {reviewRound,MAX_FOCUS,responseChecklist,panelSummary,lenses,verdicts,pendingRound,panelMarkdown} from './panel.js'
import {studio} from './studio.js'
import {typeset} from './typeset.js'
import icons from './icons.js'
import {engraving} from './graphic.js'
import {rubricList,matrix,revisionSource} from './guide.js'
import {examplePage,mountExample,exampleText} from './example.js'
import {journals,indexPapers,search,fmt,doiLink,bibtex} from './library.js'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(name,w=18)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" class="ico" aria-hidden="true">${icons[name]}</svg>`
const keys=Object.keys(journals), main=$('#main'), modal=$('#modal')
const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ${icon('arrow-up-right',16)}</a>`
const btn=(action,label,cls='btn',title='')=>`<button type="button" class="${cls}" data-do="${esc(action)}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${label}</button>`
const closeBtn=btn('close',icon('x',20),'round','关闭')
const journalTag=k=>`<span class="tag ${k}">${k}</span>`
const opt=(value,label,sel)=>`<option value="${esc(value)}" ${sel===value?'selected':''}>${esc(label)}</option>`
const journalOpts=sel=>keys.map(k=>opt(k,k+' · '+journals[k].name,sel)).join('')
const toHash=(page,arg='')=>'#'+page+(arg?'/'+encodeURIComponent(arg):'')
const getRoute=()=>{const [p,v]=location.hash.slice(1).split('/');let arg='';try{arg=decodeURIComponent(v||'')}catch{}return [p||'home',arg]}
const go=(page,arg)=>{const hash=toHash(page,arg);if(location.hash===hash)render();else location.hash=hash}
let toastTimer
function toast(msg){const n=$('#notice');n.textContent=msg;n.classList.add('shown');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('shown'),3200)}
function pop(title,html,wide=false){modal.className=wide?'wide':'';modal.innerHTML=`<div class="line modalHead"><h2>${title}</h2>${closeBtn}</div>${html}`;if(!modal.open)modal.showModal();modal.scrollTop=0}
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}})
const get=(name,d)=>{try{return JSON.parse(localStorage.getItem('apl-v1-'+name))??d}catch{return d}}
function put(name,value){try{localStorage.setItem('apl-v1-'+name,JSON.stringify(value));return true}catch{toast('浏览器存储不可用或空间不足，请先导出本次内容。');return false}}
let data=[],lookup=new Map(),page,arg,bookmarks=new Set(get('saved',[])),docs=get('docs',[]),key='',model='openai/gpt-4.1-mini'
let desk,work
function navigate(page,arg='',replace=false){
  window.history[replace?'replaceState':'pushState'](null,'',toHash(page,arg))
  render()
}
const labels={home:'首页',research:'研究写作',review:'模拟审稿',library:'四刊文库',ideas:'选题探索',write:'论文写作',docs:'我的工作',edit:'稿件编辑',example:'改稿示例'}
function shell(){
  const current=['edit','ideas','write'].includes(page)?'research':page
  $('#header').innerHTML=`<div class="wrap topbar">
    <a class="brand" href="#home"><img src="assets/mark.svg" alt="" width="39" height="39"><span>Actuarial<em>Lab</em></span></a>
    <nav id="nav">${['home','research','review','example','library'].map(k=>`<a href="#${k}" ${current===k?'aria-current="page"':''}>${labels[k]}</a>`).join('')}</nav>
    <div class="tools">${btn('settings',icon('settings',20),'round','模型设置')}<span class="divider"></span>
    <a class="mydocs ${page==='docs'?'on':''}" href="#docs">${icon('folder-closed',18)} 我的工作</a>${btn('menu',icon('menu',23),'round mobileMenu','导航菜单')}</div></div>`
  $('#footer').innerHTML=`<div class="wrap line foot"><span>ActuarialLab <small>v11.0</small></span><div>${btn('about','数据与使用说明','plain')}${link('https://github.com/fhw0914/ActuarialPaperLab','GitHub')}</div></div>`
  document.title=labels[page]+' · ActuarialLab 精算论文工作台'
}
function card(k,i){
  const j=journals[k]
  return `<a href="#library/${k}" class="journal ${k}" style="--ink:${j.color}">
    <div class="cover" aria-hidden="true"><strong>${j.cover}</strong>${engraving(i)}<i></i></div>
    <div class="jBody"><h3>${k}</h3><span>${j.name}</span><small>${fmt(data.filter(p=>p.journal===k).length)} 篇</small></div>
    ${icon('arrow-up-right',17)}</a>`
}
function home(){return `<div class="wrap launchHome evolutionHome">
  <section class="entrySpread" aria-label="精算研究入口">
    <div class="entryCopy">
      <div class="entryLabel">ACTUARIAL RESEARCH</div>
      <h1>精算论文工作台</h1>
      <p>输入研究问题，检索精算四刊，核对理论贡献，撰写英文论文。已有手稿可直接送审，按意见逐轮修改。</p>
      <div class="entryActions"><a href="#research" class="btn primary">研究写作 ${icon('arrow-right',17)}</a>
        <a href="#review" class="btn">${icon('file-search',17)} 模拟审稿</a>
        <a href="#example" class="textLink">改稿示例 ${icon('arrow-up-right',15)}</a></div>
      <div class="entryNote">${studio.badge()}${studio.local?'':btn('usagePanel','本机连接说明','textLink')}</div>
      <p class="entryCost">预检、自查和示例免费。深度任务使用本机 ChatGPT 额度。</p>
    </div>
    <aside class="rubricCover">
      <div class="line"><h2>四刊共用评审标准</h2><span>6 项标准 · 18 个问题</span></div>
      <p>每席都核对全部六项，再按期刊视角补充追问。</p>
      ${rubricList()}
      <div class="sheetFoot"><span>工作台模拟标准</span><a href="#review">用我的稿件自查 ${icon('arrow-right',15)}</a></div>
    </aside>
  </section>
  <section class="exampleStrip">
    <div class="stripCopy"><div class="entryLabel">改稿示例　/　信度定价</div>
    <h2>五个车年没有赔案，纯保费就该是零吗？</h2>
    <p>对读初稿、评语和修订稿，调整暴露量，看看结论如何变化。</p>
    <a class="textLink" href="#example">打开交互示例 ${icon('arrow-right',16)}</a></div>
    <div class="stripPlot" aria-label="示例基准下的纯保费估计">
      <div><small>初稿 · 经验费率</small><strong>¥ 0</strong></div>
      <svg viewBox="0 0 96 44" fill="none" aria-hidden="true"><path d="M2 26 Q47 -1 92 24m-12-15 12 15-21 2" stroke="currentColor" stroke-width="1.5"/></svg>
      <div><small>修订稿 · 信度估计</small><strong>¥ 66.67</strong></div>
    </div>
  </section>
  <section class="howTo"><div class="line"><h2>如何完成一轮写作与评审</h2><a href="#write" class="textLink">导入已有手稿 ${icon('file-up',16)}</a></div>
    <ol>${[
      ['查找最近研究','先用题名缩小范围，再核对全文中的模型、定理与证明，记录已有工作留下的问题。','research','查新与写作'],
      ['写出可核对的结论','先写模型和证明，再补算例、限制和引言。对照每节的写作指引，检查假设与证据。','research/outline','查看八节指引'],
      ['先自查，再送审','免费查看 18 个问题对应的原文线索。可指定重点，让选中的期刊席位各自给出意见。','review','设置审稿'],
      ['选择修改，保留版本','从报告中勾选有原文依据的意见，创建修订副本。逐条处理，比较版本，再决定是否复审。','docs','打开我的工作']
    ].map(([h,p,url,title],i)=>`<li><span>0${i+1}</span><h3>${h}</h3><p>${p}</p><a href="#${url}" class="textLink">${title} ${icon('arrow-right',15)}</a></li>`).join('')}</ol>
  </section>
  <section class="journalShelf"><div class="line sectionTitle"><div class="titleGroup"><h2>精算四大刊</h2><span>共 ${fmt(data.length)} 篇题录</span></div>
    <a href="#library" class="textLink">进入文库 ${icon('arrow-right',17)}</a></div>
    <div class="journalGrid">${keys.map(card).join('')}</div></section>
  ${feed(true)}
  <p class="inspired">评审维度、改稿示例与版本对照的设计参考 ${link('https://wanzhengyan.github.io/StatsPaperEvo/','StatsPaperEvo')}。六项评审标准由本工作台为精算研究整理，各刊未参与制定。</p>
  </div>`}

let filter
function feed(short){
  filter={q:'',journal:!short&&keys.includes(arg)?arg:'',year:'',only:false,order:'new',n:1,short}
  if(!short&&arg&&!keys.includes(arg)){if(arg==='saved')filter.only=true;else filter.q=arg}
  return `<section class="feed ${short?'short':''}"><div class="line feedBar"><div class="tabs">
    ${btn('all',short?'最新收录':'全部文献','tab') }${btn('saved','我的收藏','tab')}</div>
    <div class="filters"><div class="search">${icon('search',17)}<input id="q" type="search" placeholder="搜索标题、作者或 DOI" aria-label="检索文献" value="${esc(filter.q)}"></div>
    ${short?'':`<select id="journal" aria-label="期刊"><option value="">全部期刊</option>${keys.map(k=>opt(k,k,filter.journal)).join('')}</select>`}
    <select id="year" aria-label="年份"><option value="">全部年份</option>${[...new Set(data.map(p=>p.date.slice(0,4)))].map(y=>opt(y,y)).join('')}</select>
    ${short?'':`<select id="order" aria-label="排序">${opt('new','最新优先')}${opt('old','最早优先')}${opt('score','相关度')}</select>`}</div></div>
    <div id="results"></div></section>`
}
function saveBtn(doi){const on=bookmarks.has(doi);return btn('star:'+doi,icon('bookmark',19),'round star '+(on?'marked':''),on?'取消收藏':'收藏文献')}
function row(p){
  return `<article class="paper"><div class="paperTag">${journalTag(p.journal)}</div>
  <div class="paperText">${btn('open:'+p.doi,esc(p.title),'paperTitle')}<div class="authors">${esc(p.authors.join(', '))}</div></div>
  <time>${p.date.slice(0,7).replace('-','.')}</time>${saveBtn(p.doi)}</article>`
}
function empty(title,detail,action='',symbol='inbox'){return `<div class="empty">${icon(symbol,32)}<h3>${title}</h3><p>${detail}</p>${action}</div>`}
function results(){
  if(!$('#results'))return
  const {q,journal,year,only,order,n,short}=filter
  for(const key of ['all','saved'])$(`[data-do="${key}"]`).classList.toggle('active',only===(key==='saved'))
  let list=data.filter(p=>(!journal||p.journal===journal)&&(!year||p.date.startsWith(year))&&(!only||bookmarks.has(p.doi)))
  if(q.trim())list=search(list,q)
  if(order!=='score')list.sort((a,b)=>a.date.localeCompare(b.date)*(order==='old'?1:-1))
  const size=short?6:12,pages=Math.ceil(list.length/size)
  if(n>pages&&n>1){filter.n=Math.max(1,pages);return results()}
  let info=short?'':`<div class="resultSummary">找到 ${fmt(list.length)} 篇文献 ${journal?link(journals[journal].url,journals[journal].zh+' · 期刊主页'):''} ${only&&list.length?btn('bib',icon('download',15)+' 导出 BibTeX','textLink'):''}</div>`
  const pager=pages>1?`<div class="pager">${n>1?btn('prev',icon('chevron-left',16)+' 上一页','btn sm'):''}<small>${n} / ${pages}</small>${n<pages?btn('next','下一页 '+icon('chevron-right',16),'btn sm'):''}</div>`:''
  $('#results').innerHTML=info+(list.length?list.slice((n-1)*size,n*size).map(row).join('')+pager:empty(only&&!bookmarks.size?'还没有收藏':'没有找到匹配的文献',only&&!bookmarks.size?'点击文献旁的书签，稍后可在这里找到它。':'试试英文关键词、缩短检索词或清除筛选条件。',btn('reset','查看全部文献','btn sm')))
  filter.list=list
}
function paperDetail(doi){
  const p=lookup.get(doi), j=journals[p.journal]
  pop('文献详情',`<div class="meta">${journalTag(p.journal)} ${esc(j?.name||p.venue)} · ${p.date.slice(0,7)}</div>
    <h3 class="paperHeading">${esc(p.title)}</h3><p>${esc(p.authors.join(', '))}</p>
    ${studio.oa(doi)?`<p>${link(studio.oa(doi).url,'公开 PDF · '+esc(studio.oa(doi).source))} · ${esc(studio.oa(doi).version)}</p>`:'<p>未匹配到开放版本，可在本机导入已获取的 PDF。</p>'}<div class="doi">DOI &nbsp; ${link(doiLink(p),esc(p.doi))}</div>
    <div class="actions"><a class="btn primary" href="${toHash('research',new URLSearchParams({topic:p.title,stage:'assess'}).toString())}">从这篇出发研究</a>${studio.entry(doi)}${j?btn('explore:'+doi,icon('lightbulb')+' 探索选题','btn primary'):''}${btn('cite:'+doi,icon('copy')+' 复制 BibTeX')}${j?saveBtn(doi):''}</div>
    <div class="sectionBlock"><h3>题名相关文献</h3>${references(search(data,p.title,true).filter(x=>x.doi!==p.doi).slice(0,3))}</div>`)
}
function references(ps){return ps.map(p=>`<div class="reference"><div>${journalTag(p.journal)}<small>${p.date.slice(0,4)}</small></div>${btn('open:'+p.doi,esc(p.title),'paperTitle')}</div>`).join('')||'<p class="muted">尚未匹配到相关题名，请尝试更具体的精算术语。</p>'}
function head(title,desc,extra=''){return `<div class="line pageHead"><div><h1>${title}</h1><p>${desc}</p></div>${extra}</div>`}
const library=()=>`<div class="wrap inner">${head('四刊文库','检索 '+fmt(data.length)+' 篇精算论文，支持英文题名、常用中文主题词、作者及 DOI。',btn('about',icon('info',16)+' 收录说明','textLink'))}${feed(false)}</div>`

import {draft,review,ideas} from './engine.js'
import {assist} from './model.js'
const sampleTopic='赔款尾部加厚时，最优再保险自留额如何变化？'
const topics=['再保险','死亡率','赔款准备金','风险度量','保费定价','养老金','破产概率']
const chips=(action)=>`<div class="chips">${topics.map(t=>btn(action+':'+t,t,'chip')).join('')}</div>`
const sampleText=`# Optimal retention under a change in claim severity

## Abstract

We study how a heavier claim tail affects the retention of a stop-loss treaty. The insurer pays the smaller of the claim and the retention. The reinsurer charges a loading on the expected ceded loss.

## Model

Let X denote the annual aggregate loss and d the retention, both in monetary units. The insurer minimises the expected total cost plus a penalty on the variance of its retained loss. We assume that X has a finite second moment and the loading is positive.

## Conjecture

A heavier tail should always lower the optimal retention. We propose to compare two loss distributions with the same mean. The choice of an order for comparing their tails remains open.`
let localOnly=false
const useGPT=()=>studio.online&&!localOnly
const modeNote=()=>useGPT()?studio.badge():`<div class="modeNote">${icon(key?'bot':'shield-check',16)} ${key?'使用 OpenRouter · '+esc(model)+'，请求将发送稿件并可能计费':'本地模式 · 稿件保存在当前浏览器'} ${btn('settings','设置','plain')}</div>`
let activeIdeas=[],matches=[]
function discover(){
  const topic=arg||'再保险'
  const ps=search(data,topic,true)
  activeIdeas=ideas(topic,ps.slice(0,4))
  return `<div class="wrap inner">${head('选题探索','从四刊题名寻找相近工作，再逐篇核对理论假设和已有结论。')}
    <form id="exploreForm" class="line"><div class="search">${icon('search',19)}<input id="seed" aria-label="研究方向" maxlength="500" required placeholder="输入精算方向或英文论文标题" value="${esc(topic)}"></div><button class="btn primary">探索选题 ${icon('arrow-right',17)}</button></form>
    ${chips('idea')}
    <div class="columns"><section class="panel"><h2>候选研究问题</h2><p class="muted">按主题匹配研究范例。是否有理论创新，仍需查阅原文并完成论证。</p>
    ${activeIdeas.map((idea,i)=>`<div class="sectionBlock idea"><span>0${i+1}</span><div><h3>${esc(idea.title)}</h3><p>${esc(idea.detail)}</p><div class="actions"><a class="textLink" href="${toHash('library',idea.query)}">检索相关论文 ${icon('search',15)}</a><a class="textLink" href="${toHash('research',new URLSearchParams({topic:idea.title+' '+idea.detail,stage:'assess'}).toString())}">评估理论创新</a>${btn('use:'+i,'以此写作 '+icon('arrow-right',16),'textLink')}</div></div></div>`).join('')}</section>
    <aside class="panel"><h3>相关文献</h3>${references(ps.slice(0,6))}<div class="sectionBlock">${btn('more','在四刊文库中检索 '+icon('arrow-right',16),'textLink')}</div></aside></div></div>`
}
let brief='', sourceText='', target='IME', language='en', inputRefs=[], setupTab='topic'
function setup(){
  const heading='论文写作'
  const hint='从研究问题起草，或导入已有稿件继续写作。'
  const entry=setupTab==='text'
  if(useGPT())language='en'
  const recent=[...docs].sort((a,b)=>b.time-a.time).slice(0,3)
  return `<div class="wrap inner">${head(heading,hint,modeNote())}
  <div class="writingInfo line"><span>${useGPT()?'英文起草与评改使用本机已登录的 ChatGPT 额度。要依据原文写作，请先精读文献。':'从已发表的原文推导理论选题，并使用本机 ChatGPT 账号撰写英文稿。'}</span><a class="textLink" href="#research">进入研究写作 ${icon('arrow-right',16)}</a></div>
  <div class="columns"><section class="panel setup">
  <div class="tabs">${btn('topicTab','研究问题','tab '+(!entry?'active':''))}${btn('textTab','已有手稿','tab '+(entry?'active':''))}</div>
  <div class="line label"><label for="source">${entry?'论文正文':'你想研究什么？'}</label>${btn('sample',entry?'载入示例稿':'填入示例','textLink')}</div>
  ${entry?`<input type="file" id="manuscript" accept=".pdf,.txt,.md,.tex" hidden>${btn('upload',icon('file-up')+' 导入 PDF、TXT、MD 或 TeX','upload')}`:''}
  <textarea id="source" class="${entry?'tall':''}" maxlength="${entry?300000:1200}" placeholder="${entry?'在此粘贴论文内容…':'例如，赔款尾部加厚时，最优再保险自留额如何变化？'}">${esc(entry?sourceText:brief)}</textarea>
  ${entry?'':chips('fill')}
  <div class="options"><label>目标期刊<select id="target">${journalOpts(target)}</select></label>
    <label>稿件语言<select id="language" ${useGPT()?'disabled':''}>${opt('en','英文',language)}${opt('zh','中文',language)}</select></label></div>
  <p class="muted">${useGPT()?'执行时将发送课题或稿件给 OpenAI。只有精读过的论文会带入原文证据，请核对数学推导及文献引用。':entry?'导入后可以编辑、评阅和保存版本。':key?'根据课题起草论文。请核查所有结论和来源。':'本地模式按主题匹配 8 类示范稿。自定义全文起草可在设置中启用模型。'}</p>
  <div class="actions">${btn('start',icon('feather')+(entry?' 进入编辑器':useGPT()?' 用 ChatGPT 起草':key?' 生成初稿':' 生成示范稿'),'btn primary')}${!entry?btn('empty','从空白稿开始','btn'):''}</div>
  </section><aside class="panel"><div class="line"><h3>参考文献</h3>${btn('pick',icon('plus',15)+' 从文库选择','textLink')}</div>
  <div id="suggestions"></div>${recent.length?`<div class="sectionBlock recent"><h3>最近稿件</h3>${recent.map(d=>`<a href="#edit/${d.id}">${icon('file-text',16)}<span>${esc(d.title)}</span></a>`).join('')}</div>`:''}</aside></div></div>`
}
function matched(s){return search(data,s.slice(0,650),true).slice(0,4)}
function suggestions(){
  const el=$('#suggestions')
  if(!el)return
  const auto=inputRefs.length===0
  const imported=auto&&setupTab==='text'?manuscriptStats($('#source').value).ids:[]
  matches=imported.length?imported.map(id=>lookup.get(id)).filter(Boolean).slice(0,6):auto?matched($('#source').value):inputRefs
  el.innerHTML=`<p class="muted">${imported.length?'书目含 '+imported.length+' 个 DOI，下列为本机文库中按 DOI 匹配的前 6 篇。':useGPT()?'已精读 '+matches.filter(p=>studio.has(p.doi)).length+' / '+matches.length+' 篇。未读题录不作为证据。':auto?'按输入内容匹配四刊题名，最多 4 篇。':'已选 '+matches.length+' 篇，点击移除可重新匹配。'}</p>`+
    (matches.length?references(matches):'<p class="tip">输入课题或手稿后显示相近文献。题录仅供核查，引用前请确认原文。</p>')+
    (!auto?btn('clearRefs','移除所选文献','plain'):'')
}
let picked=[],pickQuery='',pickSaved=false
function picker(){
  const source=pickSaved?data.filter(p=>bookmarks.has(p.doi)):data
  const items=search(source,pickQuery).slice(0,30)
  $('#pickResults').innerHTML=items.map(p=>`<label class="checkline"><input type="checkbox" data-pick="${p.doi}" ${picked.includes(p.doi)?'checked':''}><span>${journalTag(p.journal)} ${esc(p.title)} <small>${p.date.slice(0,4)}</small></span></label>`).join('')||'<p>未找到文献</p>'
  $('#pickTotal').textContent='已选 '+picked.length+' / 6'
}
const saveDocs=()=>put('docs',docs)
let current,controller,localTimer,lastTask=0
const titleOf=(body,fallback='未命名稿件')=>body.split('\n').map(l=>l.replace(/^#+\s*/,'').trim()).find(Boolean)?.slice(0,140)||fallback
const stamp=time=>new Date(time).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
function newDoc(body,topic,from){
  const id=crypto.randomUUID()
  const d={id,body,title:titleOf(body,topic||'未命名稿件'),time:Date.now(),topic,journal:target,lang:language,refs:matches.map(p=>p.doi),versions:[],selected:[]}
  record(d,from);return d
}
function record(d,label){
  const latest=d.versions.at(-1)
  if(!latest||latest.body!==d.body)d.versions.push({time:Date.now(),body:d.body,label})
  d.time=Date.now()
}
function updateDoc(d){
  d.time=Date.now()
  if(!docs.includes(d))docs.unshift(d)
  const ok=saveDocs()
  if($('#autosave'))$('#autosave').textContent=ok?'已保存在本机':'未能保存，请导出'
  return ok
}
function docRefs(d){return d.refs.map(doi=>lookup.get(doi)).filter(Boolean)}
async function task(mode,d,note=''){
  const params={mode,key,model,topic:d.topic,text:d.body,journal:d.journal,lang:d.lang,papers:docRefs(d),selected:d.report?.filter((_,i)=>d.selected.includes(i))||[]}
  if(useGPT()){
    if(d.study?.read.some(r=>!studio.matches(r)))throw new Error('稿件的原始精读版本已被移除或替换，请核对文献后重新研究。')
    if(d.deep&&d.requiredRefs?.some((doi,i)=>params.papers.filter(p=>studio.has(p.doi))[i]?.doi!==doi)){
      throw new Error('稿件原有的精读来源已缺失或顺序变化。请重新精读对应论文，核对证据编号后再评改。')
    }
    return studio.manuscript(params,note)
  }
  if(!key)return mode==='draft'?draft(d.topic,d.journal,params.papers,d.lang):review(d.body,d.journal,params.papers)
  const token=++lastTask
  controller=new AbortController()
  pop('正在处理',`<p>等待 OpenRouter 返回${({draft:'初稿',review:'评阅意见',revise:'修订稿'})[mode]}…</p>${btn('cancel','取消请求')}`)
  try{
    const result=await assist({...params,signal:controller.signal})
    if(lastTask!==token||controller.signal.aborted)throw new Error('已取消请求')
    return result
  }finally{if(token===lastTask){controller=null;modal.close()}}
}
async function begin(blank=false){
  const entry=setupTab==='text',v=$('#source').value.trim()
  if(!blank&&!v){$('#source').focus();return toast(entry?'请先输入论文内容':'请输入研究问题或填入示例')}
  suggestions()
  if(blank)matches=[]
  const d=newDoc(entry?v:'',entry?'':v,entry?'导入原稿':'空白稿')
  if(!blank&&!entry){
    d.body=await task('draft',d)
    if(useGPT()&&d.refs.some(doi=>studio.has(doi))){
      d.deep=true;d.requiredRefs=d.refs.filter(doi=>studio.has(doi));d.refs=[...d.requiredRefs,...d.refs.filter(doi=>!studio.has(doi))]
    }
    d.title=titleOf(d.body,d.title);d.versions=[];record(d,useGPT()?'ChatGPT 初稿':key?'模型初稿':'本地示范稿')
  }
  updateDoc(d);brief='';sourceText='';inputRefs=[];setupTab='topic'
  go('edit',d.id)
}
async function runReview(d,note=''){
  if(!d.body.trim())return toast('请先输入正文')
  const result=await task('review',d,note)
  if(d.versions.at(-1)?.report&&d.versions.at(-1).body===d.body)d.versions.push({time:Date.now(),body:d.body,label:'重新评阅'})
  record(d,'评阅前稿件')
  d.report=result;d.inspected=d.versions.length-1;d.selected=[];d.reportMode=useGPT()?'ChatGPT 评阅':key?'模型评阅':'本地检查'
  d.round=(d.round||0)+1
  Object.assign(d.versions[d.inspected],{report:result,mode:d.reportMode,round:d.round})
  updateDoc(d)
}
function myDocs(){
  return `<div class="wrap inner workPage">${head('我的工作','课题、审稿报告和可编辑稿件分别保存在当前浏览器。请定期导出备份。','<div class="actions"><a class="btn primary" href="#research">'+icon('plus')+' 新建研究</a><a class="btn" href="#review">模拟审稿</a></div>')}
    ${studio.projects(true)}${desk.list(true)}
    <div class="line fileHead"><h2>论文稿件</h2><a class="textLink" href="#write">${icon('file-pen-line',16)} 新建或导入稿件</a></div>
    <div class="panel">${docs.length?[...docs].sort((a,b)=>b.time-a.time).map(d=>`<div class="line docRow">
      <a href="#edit/${d.id}"><h3>${esc(d.title)}</h3><div class="meta">${journalTag(d.journal)} ${stamp(d.time)} · ${d.versions.length} 个版本 · ${d.round||0} 轮评阅</div></a>
      <a class="textLink" href="#review/from=${d.id}">模拟审稿</a>${btn('delete:'+d.id,icon('trash-2',18),'round','删除稿件')}</div>`).join(''):empty('暂无可编辑稿件','开始一项研究，或导入自己的论文。','<a class="btn" href="#write">打开写作工具</a>','file-text')}</div></div>`
}
function fitTitle(){
  const field=$('#title')
  if(!field)return
  field.style.height='auto'
  field.style.height=field.scrollHeight+'px'
}
window.addEventListener('resize',fitTitle)
function markup(text){
  if(text.match(experimentPattern))return text.split(/(<!-- actuarial-simulation -->[\s\S]*?<!-- \/actuarial-simulation -->)/g)
    .map((part,i)=>i%2?previewBlock(part):markup(part)).join('')
  const table=/^(\| [^\n]+\|\n\|[ :|-]*-{3}[ :|-]*\|(?:\n\| [^\n]+\|)+)$/m
  if(table.test(text))return text.split(table).map((part,i)=>i%2?previewBlock(part):markup(part)).join('')
  const read=current.requiredRefs||current.refs.filter(doi=>studio.has(doi))
  text=text.replace(/(\[S\d+, p\. \d+(?:, ¶\d+)?\])(?:[ \t]*\1)+/g,'$1')
  function point(label,source,page){
    const doi=read[Number(source)-1]
    const entry=current.study?.read[Number(source)-1]
    if(entry&&!studio.matches(entry))return label
    return doi&&studio.has(doi)?btn('refPage:'+page+':'+doi,label,'citation','核对文献第 '+page+' 页'):label
  }
  return text.split('\n').map(line=>{
    const m=line.match(/^(#{1,4}) +(.*)$/),a=esc(m?m[2]:line).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[S(\d+), p\. (\d+)(?:, ¶\d+)?\]/g,point)
    const entry=line.match(/^(.*\S)\s+(https:\/\/doi\.org\/10\.\d{4,9}\/[-a-z0-9._;()/:+]+)$/i)
    if(!m&&entry&&!line.startsWith('[S'))return `<p class="authorRef">${esc(entry[1])} <a href="${esc(entry[2])}" target="_blank" rel="noopener noreferrer">${esc(entry[2])}</a></p>`
    return m?`<h${m[1].length}>${a}</h${m[1].length}>`:a?`<p>${a}</p>`:''
  }).join('')
}
function manuscriptInfo(body){
  const {count,ids}=manuscriptStats(body)
  return [count>=100?'英文约 '+count.toLocaleString('en-US')+' 词':'',ids.length?'书目 '+ids.length+' 个 DOI':''].filter(Boolean).join(' · ')
}
function edit(){
  current=docs.find(d=>d.id===arg)
  if(!current)return empty('找不到这份稿件','稿件仅保存在创建它的浏览器中。','<a class="btn" href="#docs">返回我的工作</a>')
  const d=current
  return `<div class="wrap inner edit"><div class="line"><a class="textLink" href="#docs">${icon('arrow-left',16)} 我的工作</a>${modeNote()}</div>
    <textarea id="title" rows="1" aria-label="稿件名称" maxlength="160">${esc(d.title)}</textarea>
    <div class="line editBar"><div class="actions">${journalTag(d.journal)} <small id="manuscriptInfo">${manuscriptInfo(d.body)}</small> <small id="autosave">当前浏览器 · 自动保存</small></div>
    <div class="actions"><a class="btn sm" href="#review/from=${d.id}">模拟审稿</a>${btn('panel',icon('file-search',16)+' 四刊会审'+(d.panel?.length?' · '+d.panel.length+' 轮':''),'btn sm')}${d.study?btn('study',icon('microscope',16)+(d.dossier?' 前期查新':d.study.experiment?' 查新与模拟':' 创新性判断'),'btn sm'):''}${btn('snapshot',icon('save',16)+' 保存版本','btn sm')}${btn('versions',icon('history',16)+' 版本记录','btn sm')}${btn('export',icon('download',16)+' 导出','btn sm')}</div></div>

    ${useGPT()?`<div class="line writingInfo"><span>${d.study?.note?esc(d.study.note)+' · ':''}${d.demoUsage?btn('demoUsage','案例用量','textLink')+' · ':''}ChatGPT · ${d.refs.filter(doi=>studio.has(doi)).length} 篇全文证据。可逐条采纳，或设置连续评改。</span>${btn('rounds',icon('refresh-cw',16)+' 多轮评改','btn sm')}</div>`:''}
    ${d.fromReview&&work.reports.get(d.fromReview)?`<a class="textLink sourceReview" href="${toHash('review',d.fromReview)}">${icon('arrow-left',15)} 返回本次模拟审稿报告</a>`:''}
    ${desk.forDoc(d)}
    <div class="columns"><section class="panel editor"><div class="line"><div class="tabs">${btn('editing','编辑','tab active')}${btn('preview','预览','tab')}</div>${btn('inspect',icon('file-search',16)+(d.report?' 再次评阅':' 评阅此稿'),'btn primary sm')}</div>
      <textarea id="body" aria-label="论文编辑器" spellcheck="false">${esc(d.body)}</textarea><div id="preview" class="prose" hidden></div>
    </section><aside class="panel report" id="report"></aside></div></div>`
}
function report(){
  const d=current
  if(!d||!$('#report'))return
  if(d.report)$('[data-do="inspect"]').innerHTML=icon('file-search',16)+' 再次评阅'
  const readRefs=d.requiredRefs?.map(doi=>lookup.get(doi)).filter(Boolean)||docRefs(d).filter(p=>studio.has(p.doi))
  const last=d.panel?.at(-1)
  const panelInfo=last?`<div class="panelGlance"><div class="line"><h3>第 ${d.panel.length} 轮模拟会审</h3><small>V${last.version+1} · ${last.reviews.length}/4</small></div>
    ${last.reviews.map(x=>`<div class="line"><span>${journalTag(x.journal)} ${lenses[x.journal]}</span><small>${verdicts[x.decision]}</small></div>`).join('')}
    <p class="muted">模拟意见仅供作者核查。新一轮开始前请先保存修改。</p>
    ${btn('panel','查看会审记录与证据','btn primary sm')}</div>`:''
  $('#report').innerHTML=panelInfo+(d.report?`<div class="line"><h3>第 ${d.round} 轮评阅</h3><small>${d.reportMode}</small></div>
    <p class="muted">${d.reportMode==='本地检查'?'“有线索”表示检测到相关表述。请自行核实论证是否成立。':'请逐条核对模型意见，保留合适的建议。'}</p>
    <div id="oldReport" ${d.versions[d.inspected]?.body===d.body?'hidden':''} class="tip">正文已更改，以下意见对应第 ${d.inspected+1} 版。${btn('compare:'+d.inspected,'对照原稿','textLink')}</div>
    <div class="issues">${d.report.map((r,i)=>`<details ${i===d.report.findIndex(x=>!x.found)?'open':''}>
      <summary>${icon('chevron-right',14)}<strong>${esc(r.title)}</strong><span class="status ${r.found?'ok':''}">${r.found?'有线索':'待核查'}</span></summary>
      ${r.quote?btn('locate:'+i,esc(r.quote),'quote','定位至原文'):''}
      <p>${esc(r.detail)}</p><label class="checkline"><input type="checkbox" data-issue="${i}" ${d.selected.includes(i)?'checked':''}>加入修订清单</label></details>`).join('')||'<p>本轮未返回修改意见。</p>'}</div>
      <div id="changes"></div>`:`<h3>评阅意见</h3><p class="muted">点击“评阅此稿”做单次检查，或在“四刊会审”中对照四席按统一标准给出的意见。</p>`)+
    `<div class="sectionBlock"><div class="line"><h3>关联文献 · ${d.refs.length}</h3>${btn('pick',icon('plus',15)+' 选择文献','textLink')}</div>
    ${d.refs.length?btn('contrast',icon('git-compare-arrows',16)+' 逐篇对照理论差异','btn sm contrast')+readRefs.map((p,i)=>`<div>${btn('evidence:'+p.doi,'S'+(i+1)+' 核对证据 · '+esc(p.title.slice(0,28))+'…','textLink evLink')}</div>`).join('')+references(docRefs(d)):''}</div>`
  changes()
}
function changes(){
  if(!$('#changes'))return
  const d=current
  $('#changes').innerHTML=`<h4>修订清单 · ${d.selected.length} 项</h4>${d.selected.map(i=>`<p>· ${esc(d.report[i].title)}</p>`).join('')}<p class="muted">${useGPT()?'勾选需要处理的意见后，可用 ChatGPT 修订并保存新版本。':'可在左侧手动修订并保存新版本。自动修订需启用模型。'}</p><div class="actions">${d.selected.length?btn('todo','导出清单','btn sm')+btn((key||useGPT())?'revise':'settings',(key||useGPT())?'按清单修订':'设置模型','btn sm primary'):''}</div>`
}
async function togglePreview(on){
  $('#body').hidden=on;$('#preview').hidden=!on
  if(on)$('#preview').innerHTML=markup(current.body)
  $('[data-do="editing"]').classList.toggle('active',!on)
  $('[data-do="preview"]').classList.toggle('active',on)
  if(on)await typeset($('#preview'))
}
function history(){
  pop('版本记录',current.versions.map((v,i)=>`<div class="line docRow"><div><h3>V${i+1} · ${esc(v.label)}</h3><small>${stamp(v.time)} ${v.round?' · 第 '+v.round+' 轮评阅':''}</small></div>${btn('compare:'+i,'对照当前稿','btn sm')}</div>`).reverse().join(''))
}
function reportText(report){return report.map(r=>`## ${r.title}\n\n${r.quote?'> '+r.quote+'\n\n':''}${r.detail}`).join('\n\n')}
const noteFields=['原文的模型、假设与命题编号','本稿改变的条件及其影响','尚需证明的步骤或可能的反例']
function contrast(d){
  const ps=docRefs(d)
  d.notes??={}
  pop('理论差异对照',`<p>打开原文后，逐篇记录假设和结论。笔记自动保存在本机，可单独导出。以下只检查 DOI 是否出现在稿件中。</p>
    ${ps.map((p,i)=>`<details class="comparison" ${!i?'open':''}>
      <summary>${journalTag(p.journal)} ${esc(p.title)} ${icon('chevron-down',15)}</summary>
      <div class="line"><small>${d.body.toLowerCase().includes(p.doi)?'稿件已列 DOI，仍需核对引用':'稿件未列此 DOI'}</small>${link(doiLink(p),'打开原文')}</div>
      ${noteFields.map((title,n)=>`<label>${title}<textarea data-note="${i}-${n}" maxlength="2400">${esc(d.notes[p.doi]?.[n])}</textarea></label>`).join('')}
    </details>`).join('')}
    <div class="actions">${btn('notes',icon('download')+' 导出对照笔记','btn primary')}${btn('close','返回稿件')}</div>`)
}
function compare(i){
  const v=current.versions[i],a=v.body.split('\n'),b=current.body.split('\n')
  const diff=(arr,other)=>{const lines=new Set(other);return arr.map(s=>lines.has(s)?esc(s):'<mark>'+esc(s)+'</mark>').join('\n')}
  pop('V'+(i+1)+' 与当前稿',`<p>高亮显示仅在一侧出现的段落。</p><div class="compare"><div><h3>V${i+1}</h3><pre>${diff(a,b)}</pre></div><div><h3>当前稿</h3><pre>${diff(b,a)}</pre></div></div>
    ${v.report?`<details><summary>该版评阅意见</summary><pre>${esc(reportText(v.report))}</pre></details>`:''}
    <div class="actions">${btn('restore:'+i,'将 V'+(i+1)+' 恢复为新版本','btn primary')}${btn('versions','返回版本列表')}</div>`,true)
}

function download(filename,content){
  const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:'text/plain;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=downloadName(filename)
  a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function settings(){
  if(studio.local){
    pop('研究模式',`<p>${studio.online?'本机已连接 ChatGPT。深度阅读、选题、起草和评改按账号套餐计量。':'未连接 ChatGPT，请在本机 Codex 登录。'}本机版不使用第三方 API Key。</p>
    <p>${localOnly?'手动写作与编辑器快评已切换为本地范例和规则。':'可以为手动写作与编辑器快评开启本地示范。'}“研究写作”和“模拟审稿”的深度任务始终使用 ChatGPT 额度。</p>
    <div class="actions">${btn('switchGPT',localOnly?'启用 ChatGPT':'切换本地示范','btn primary')}${studio.badge()}</div>`)
    return
  }
  pop('模型设置',`<h3>使用 ChatGPT 账号</h3><p>研究写作和独立模拟审稿使用本机 Codex 的 ChatGPT 登录。请先双击 ActuarialLab.command，随后在本机开始任务。</p><a class="btn primary" href="http://127.0.0.1:8773/" target="_blank" rel="noopener noreferrer">打开本机工作台</a><div class="sectionBlock"><h3>手动写作与编辑器 · 可选模型</h3></div><p>本地模式可检索、生成示范稿和检查文本。启用 OpenRouter 后，起草、评阅和自动修订将把课题、稿件及所选题录发送至 OpenRouter 和模型提供商，可能产生费用。请勿提交机密或未经授权的稿件。</p>
  <label>模型 ID<input id="model" autocomplete="off" value="${esc(model)}"></label>
  <label>OpenRouter API Key<input id="api" type="password" autocomplete="off" placeholder="${key?'已启用，留空沿用本次密钥':'sk-or-…'}"></label>
  <p>密钥仅在本页内存中使用，刷新或关闭页面即清除。评阅需要支持结构化输出的模型。</p><div class="actions">${btn('connect','启用模型','btn primary')}${btn('local','使用本地模式')}</div>`)
}
function about(){
  pop('数据与使用说明',`<p>精算四大刊的范围参考${link('https://www.sem.tsinghua.edu.cn/info/1022/35213.htm','清华大学经济管理学院')}。本地目录按 DOI 去重，收录 2015 年起登记的 ${fmt(data.length)} 篇期刊文章题录，未收录付费全文。</p>
    <p>数据来自 ${link('https://www.crossref.org/','Crossref')}，快照日期为 2026 年 12 月 22 日。月份以登记的出版年月为准，部分在线优先出版日期与卷期不同。仅有年份的记录以 1 月显示。</p>
    ${keys.map(k=>`<p>${journalTag(k)} ${link(journals[k].url,journals[k].name)}</p>`).join('')}
    <p>检索按题名、作者和 DOI 匹配，支持常用中英精算词。深度研究收录 ${studio.sourceCount} 条开放全文线索。预印本不一定与正式发表版本相同。题录预检和本地结构检查不调用模型。深度研究和模拟审稿由本机登录的 ChatGPT 完成，意见不代表期刊，创新程度受可读文献范围限制。请核对原文、证明和实验后再使用。</p>
    <p>本地稿件保存在当前浏览器，清理网站数据可能造成丢失。导入 PDF 时按需加载 PDF.js，文件在浏览器中解析。工作流程参考 ${link('https://wanzhengyan.github.io/StatsPaperEvo/','StatsPaperEvo')}。</p>`)
}
function render(){
  if(controller)controller.abort()
  if(studio.busy)studio.interrupt()
  if(modal.open)modal.close()
  ;[page,arg]=getRoute()
  if(!Object.hasOwn(labels,page))page='home'
  shell()
  current=null
  main.innerHTML=({home,example:examplePage,library,research:()=>studio.render(arg),ideas:discover,write:setup,review:()=>desk.render(arg),edit,docs:myDocs})[page]()
  if(page==='example')mountExample()
  results();suggestions();report();studio.refresh();fitTitle()
  if(current?.example||current?.study||current&&manuscriptStats(current.body).ids.length>=20)togglePreview(true)
  if(page==='research'&&arg==='outline')$('.writingPlan')?.scrollIntoView({block:'start'})
  else window.scrollTo(0,0)
}
modal.addEventListener('cancel',()=>controller?.abort())
modal.addEventListener('close',()=>{if(!modal.open){controller?.abort();modal.innerHTML=''}})
function refreshMode(){
  if($('.modeNote'))$('.modeNote').outerHTML=modeNote()
  if(page==='write'||page==='edit')render()
}
function setSource(v){
  const el=$('#source')
  el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));suggestions()
}
document.addEventListener('input',e=>{
  const {id,value}=e.target
  if(e.target.dataset.answer&&current){
    const [round,seat,item]=e.target.dataset.answer.split('-').map(Number)
    const report=current.panel?.[round]?.reviews[seat]
    const target=item===undefined?report:report?.issues[item]
    if(target){
      if(item===undefined)target.suggestionReply=value
      else target.response=value
      const saved=updateDoc(current)
      e.target.nextElementSibling.textContent=saved?'已保存在本机':'未保存，请先导出记录'
    }
  }
  if(e.target.dataset.note){
    const [i,n]=e.target.dataset.note.split('-'),doi=docRefs(current)[i].doi
    current.notes[doi]??=[]
    current.notes[doi][n]=value;updateDoc(current)
  }
  if(id==='q'){filter.q=value;filter.n=1;results()}
  if(id==='findRef'){pickQuery=value;picker()}
  if(id==='source'){
    if(setupTab==='text')sourceText=value;else brief=value
    clearTimeout(localTimer);localTimer=setTimeout(suggestions,260)
  }
  if(id==='body'||id==='title'){
    if(id==='body'){
      current.body=value
      if($('#manuscriptInfo'))$('#manuscriptInfo').textContent=manuscriptInfo(value)
      if($('#oldReport'))$('#oldReport').hidden=current.versions[current.inspected].body===value
    }else {current.title=value.trim()||'未命名稿件';fitTitle()}
    updateDoc(current)
  }
})
document.addEventListener('change',async e=>{
  const t=e.target,{id,value}=t
  if(['journal','year','order'].includes(id)){filter[id]=value;filter.n=1;results()}
  if(id==='target')target=value
  if(id==='language')language=value
  if(id==='pickSaved'){pickSaved=t.checked;picker()}
  if(t.dataset.pick){
    const doi=t.dataset.pick
    if(t.checked&&picked.length>=6){t.checked=false;$('#pickTotal').textContent='最多可选 6 篇';return}
    picked=t.checked?[...picked,doi]:picked.filter(d=>d!==doi)
    $('#pickTotal').textContent='已选 '+picked.length+' / 6'
  }
  if(t.dataset.issue!==undefined){
    const i=Number(t.dataset.issue)
    current.selected=t.checked?[...current.selected,i]:current.selected.filter(n=>n!==i)
    updateDoc(current);changes()
  }
  if(id==='manuscript'&&t.files.length){
    const upload=$('[data-do="upload"]'),prior=upload.innerHTML
    upload.textContent='正在提取正文…';upload.disabled=true
    try{
      const {readFile}=await import('./import.js')
      const content=await readFile(t.files[0])
      if(t.isConnected){setSource(content);toast('已载入文本，请核对公式与版面顺序')}
    }catch(error){toast(error.message)}
    finally{t.value='';upload.innerHTML=prior;upload.disabled=false}
  }
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  if(e.target.id==='exploreForm'&&$('#seed').value.trim())go('ideas',$('#seed').value.trim())
})
function editionFiles(){
  return `<div class="sectionBlock"><h3>V6 案例原始定稿</h3><p class="muted">保留原始图表与证明，后续编辑请另行导出当前稿。</p>
    <div class="actions">${[['article.pdf','排版 PDF'],['article.tex','LaTeX'],['verification.pdf','核验附录'],['replication.zip','代码与数据']].map(([file,title])=>btn('edition:'+file,title,'btn sm')).join('')}</div></div>`
}
function registeredBibliography(doc){
  const ids=manuscriptStats(doc.body).ids
  const rows=doc.study?.cited
  if(!rows?.length||ids.length!==rows.length||!rows.every(r=>r.authors?.length&&ids.includes(r.doi)))return null
  return rows
}
function exportOptions(){
  pop('导出稿件',`<p>LaTeX 源文件包含正文、公式与现有书目，可用 XeLaTeX 或 Tectonic 编译。${studio.local?'PDF 由本机离线排版，英文稿效果最佳。':'选择打印后可存储为 PDF。'}</p>
    <div class="actions">${studio.local?btn('quickPDF',icon('download')+' 下载 PDF','btn primary'):''}
      ${btn('quickTex',icon('file-text')+' LaTeX 源文件 (.tex)') }${btn('print',icon('printer')+' 打印 / PDF')}</div>
    ${studio.local&&current.edition?editionFiles():''}
    <p>请核对复杂公式。超出支持范围的数学命令会显示为原文。</p>
    <div class="actions">${current.study?.experiment?btn('replicate','模拟代码与数据 (.zip)')+btn('figure','矢量图 (.svg)'):''}${registeredBibliography(current)?btn('bib','实引书目 (.bib)'):''}${btn('md','Markdown') }${current.report?btn('reportMD','评阅报告'):''}${current.study?btn('studyMD','创新性判断'):''}</div>`)
}
async function exportManuscript(doc,pdf){
  if(!doc?.body.trim())return toast('找不到可导出的正文。')
  if(!pdf){
    download(doc.title+'.tex',toLatex(doc.body))
    if(modal.open)modal.close()
    return
  }
  pop('导出 PDF','<p id="compiling">正在本机用 LaTeX 编译当前稿件…</p>')
  try{
    const blob=await studio.pdf(doc.body)
    download(doc.title+'.pdf',blob)
    if($('#compiling'))modal.close()
  }catch(error){
    if($('#compiling'))pop('导出 PDF',`<p>${esc(error.message)}</p><div class="actions">${btn('quickTex:'+doc.id,'下载 LaTeX 源文件')}${current?btn('print','打印 / PDF'):'<a class="btn" href="#edit/'+doc.id+'">打开稿件打印</a>'}</div>`)
  }
}
function showPanel(d,idx=d.panel?.length-1){
  const rounds=d.panel||[],r=rounds[idx]
  const same=r&&d.versions[r.version]?.body===d.body
  const rows=r?.reviews.flatMap(j=>j.issues)||[]
  const currentRound=pendingRound(d)
  const n=currentRound?.reviews.length||0
  const links=(d.dossier||[]).map(s=>`<details><summary>${esc(s.name)}</summary><p>${esc(s.where)}</p><p>${esc(s.check)}</p>${/^https:\/\//.test(s.url)?link(s.url,'查看来源'):''}</details>`).join('')
  const entry=(j,seat)=>`<article class="seat" data-seat-index="${seat}">
    <div class="line">${journalTag(j.journal)}<strong>${verdicts[j.decision]}</strong></div>
    <small>${lenses[j.journal]}</small><p>${esc(j.summary)}</p>
    ${j.strengths?.length?`<details><summary>具体优点</summary>${j.strengths.map(s=>`<p>${esc(s)}</p>`).join('')}</details>`:''}
    ${j.rationale?`<details><summary>决定依据与核验范围</summary><p>${esc(j.rationale)}</p><p>${esc(j.limitations)}</p></details>`:''}
    ${j.suggestions?.length?`<details><summary>后续建议 · ${j.suggestions.length} 项${j.suggestionReply?' · 已记录':''}</summary>
      <ol>${j.suggestions.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
      <label class="replyField">对后续建议的回复<textarea rows="3" maxlength="3000" data-answer="${idx}-${seat}" placeholder="记录采纳的建议、修改位置和暂缓事项">${esc(j.suggestionReply||'')}</textarea><small aria-live="polite"></small></label></details>`:''}
    ${j.issues.map((i,issue)=>`<details ${issue===0?'open':''}><summary>${verdicts[i.severity]} · ${esc(i.section)}${i.response?' · 已记录':''}</summary>
      <blockquote>${esc(i.quote)}</blockquote><small>${i.verified?'原稿定位已核':'原文位置待核'}</small>
      <p>${esc(i.problem)}</p><p>${esc(i.fix)}</p><label class="replyField">作者处理记录<textarea rows="2" maxlength="3000" data-answer="${idx}-${seat}-${issue}" placeholder="修改位置、核查结果或保留原文的理由">${esc(i.response||'')}</textarea><small aria-live="polite"></small></label></details>`).join('')}</article>`
  pop('四刊模拟会审',`<div class="referees"><p>新会审的四个独立会话都会先核对六个维度，再按各刊视角追问。同一模型服务模拟，结论仅供作者判断。</p>
    ${rounds.length?`<div class="actions">${rounds.map((x,k)=>btn('panel:'+k,'第 '+(k+1)+' 轮 · '+x.reviews.length+'/4','btn sm'+(k===idx?' primary':''))).join('')}</div>`:''}
    ${r?`<div class="line sectionBlock"><h3>V${r.version+1} · ${same?'当前稿件':'历史稿件'}</h3>${btn('compare:'+r.version,'核对送审原稿','textLink')}</div>
    ${roundDisplay(d,idx)}
    ${r.focus?`<p>本轮审稿重点　${esc(r.focus)}</p>`:''}
    ${matrix(panelSummary(r,d.versions[r.version].body).dimensions)}
    <div class="actions">${btn('panelReply:'+idx,'下载本轮逐条回复','btn sm')}${btn('panelText:'+idx,'下载本轮送审稿','btn sm')}</div>
    ${r.reviews.length?`<div class="seatSwitch" role="group" aria-label="选择会审意见">
      <button type="button" data-do="seatView:all" aria-pressed="true">全部意见</button>
      ${r.reviews.map((j,i)=>`<button type="button" data-do="seatView:${i}" aria-pressed="false">${esc(j.journal)} · ${j.issues.length}</button>`).join('')}
    </div>`:''}
    <div class="seats meetingSeats">${r.reviews.map(entry).join('')}</div>
    ${r.response?`<p class="tip">${esc(r.response)}</p>`:''}
    ${same&&rows.length?btn('panelIssues:'+idx,'将已定位意见带入评阅栏','btn sm'):''}`:
    `${rubricList()}<div class="seats">${Object.keys(lenses).map(k=>`<div class="seat">${journalTag(k)} ${lenses[k]}</div>`).join('')}</div>`}
    ${studio.local&&d.edition?editionFiles():''}
    ${links?`<details class="sectionBlock"><summary>近邻全文与核查边界 · ${d.dossier.length} 项</summary>${links}</details>`:''}
    ${useGPT()&&!currentRound?`<label class="replyField">下一轮特别关注 · 选填<textarea id="panelFocus" rows="2" maxlength="${MAX_FOCUS}" placeholder="例如，复核第 4 节的等号条件和第 6 节的计算。四席均会看到这项要求。"></textarea></label>`:''}
    <p class="muted">${useGPT()?`开始后将发送当前正文与关联的证据给 OpenAI，使用本机 ChatGPT 账号额度。还需 ${4-n} 次请求，每份意见单独保存。`:'需要在本机工作台启用 ChatGPT 后运行。'}</p>
    <div class="actions">${useGPT()?btn('panelRun',n?'继续未完成的会审':'用当前稿开始新一轮','btn primary'):btn('usagePanel','连接本机工作台')}
    ${rounds.length?btn('panelDownload','导出全部意见与核查记录'):''}</div></div>`,true)
}
async function startPanel(d){
  if(!useGPT()||!d.body.trim())return toast('请先启用本机 ChatGPT 并输入正文。')
  if(studio.busy)return toast('上次任务尚未结束。')
  const extracts=studio.extracts(d.refs)
  const evidence={extracts,comparisons:d.dossier||[]}
  const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),c=>c.toString(16).padStart(2,'0')).join('')
  const evidenceHash=await digest(JSON.stringify(evidence))
  let r=pendingRound(d)
  if(r&&r.evidenceHash!==evidenceHash){r=null;toast('关联证据已变动，本轮使用新证据，旧意见已保留。')}
  if(!r){
    record(d,'四刊会审原稿')
    d.panel??=[]
    r={rubricVersion:1,focus:$('#panelFocus')?.value.trim()||'',version:d.versions.length-1,reviews:[],sha:await digest(d.body),evidenceHash}
    d.panel.push(r)
  }
  const save=()=>{if(!updateDoc(d))throw new Error('保存空间不足，请导出会审记录。')}
  save()
  try{
    await studio.panel((ask,notify,usage)=>reviewRound(d,r,evidence,ask,save,(name,i)=>notify(`第 ${i+1} / 4 席 · ${name} · ${lenses[name]}`),{recordAttempts:true,usage}))
  }finally{if(current===d&&page==='edit')render()}
  if(current===d&&page==='edit')showPanel(d)
}

async function handle(action,v){
  const d=current
  switch(action){
    case 'close':case 'cancel': controller?.abort();modal.close();break
    case 'about':about();break
    case 'menu':$('#nav').classList.toggle('opened');break
    case 'settings':settings();break
    case 'switchGPT':localOnly=!localOnly;modal.close();refreshMode();break
    case 'demoUsage':{
      const stage={design:'模拟设计',search:'检索',read:'精读',propose:'选题',draft:'初稿',review:'评阅',revise:'修订'}
      const u=d.demoUsage
      const total=k=>u.reduce((n,r)=>n+r.usage[k],0)
      pop('案例用量',`<p>以下用量来自本机首次运行此案例的 Codex 回执，未重复计入页面统计。</p>
        ${u.map(({stage:k,usage:r})=>`<div class="line labRow">${stage[k]}<small>输入 ${fmt(r.input_tokens)} · 输出 ${fmt(r.output_tokens)}</small></div>`).join('')}
        <p>合计 ${fmt(total('input_tokens')+total('output_tokens'))} tokens，含 ${fmt(total('cached_input_tokens'))} 个缓存输入。实际额度扣减以账号记录为准。</p>`)
      break
    }
    case 'rounds':
      pop('多轮评改',`<p>每轮都从最新全文出发，先评阅，再按本轮全部有效意见修订。每个版本和评阅报告均会保存。没有意见或核验失败时停止。</p>
        <label>最多执行<select id="roundCount"><option value="1">1 轮</option><option value="2">2 轮</option><option value="3">3 轮</option></select></label>
        <p>每轮至少两次模型请求，长稿分段可能更多。处理会发送稿件与已核查证据，使用本机 ChatGPT 账号额度。</p>
        <div class="actions">${btn('auto','开始评改','btn primary')}${btn('close','返回手动评阅')}</div>`);break
    case 'auto':{
      const n=Number($('#roundCount').value);modal.close()
      if(!useGPT()||![1,2,3].includes(n)||!d.body.trim())return toast('请检查登录及正文')
      let done=0
      try{
        for(let i=0;i<n;i++){
          const prefix='第 '+(i+1)+' / '+n+' 轮 · '
          await runReview(d,prefix)
          if(!d.report.length)break
          d.selected=d.report.map((_,i)=>i)
          const next=await task('revise',d,prefix)
          d.body=next;d.title=titleOf(next,d.title);record(d,'第 '+d.round+' 轮修订')
          done++
          if(!updateDoc(d))throw new Error('存储空间不足，已停止，请及时导出当前稿件。')
        }
        toast('已完成 '+done+' 轮修订，版本记录可对照。')
      }finally{if(current===d)render()}
      break
    }
    case 'refPage':{
      const [page,...doi]=v.split(':')
      studio.evidence(doi.join(':'),Number(page));break
    }
    case 'evidence':{
      const origin=d?.study?.read.find(row=>row.doi===v)
      if(origin&&!studio.matches(origin))return toast('精读版本已变化，原始证据不可用。')
      studio.evidence(v);break
    }
    case 'connect':
      if(!($('#api').value.trim()||key)||!$('#model').value.trim()){const el=$('#api').value.trim()||key?$('#model'):$('#api');el.placeholder='此项不能为空';el.focus();break}
      key=$('#api').value.trim()||key;model=$('#model').value.trim();modal.close();refreshMode();toast('本页已启用 OpenRouter');break
    case 'local': key='';modal.close();refreshMode();toast('已使用本地模式');break
    case 'all':case 'saved':filter.only=action==='saved';filter.n=1;results();break
    case 'prev':case 'next':filter.n+=action==='next'?1:-1;results();$('.feed').scrollIntoView({block:'start'});break
    case 'reset':go(page);break
    case 'open':paperDetail(v);break
    case 'star':{
      if(bookmarks.has(v))bookmarks.delete(v);else bookmarks.add(v)
      put('saved',[...bookmarks]);results()
      if(modal.open&&modal.querySelector('.star'))modal.querySelector('.star').outerHTML=saveBtn(v)
      else toast(bookmarks.has(v)?'已添加到我的收藏':'已取消收藏')
      break
    }
    case 'cite':{
      const citation=bibtex(lookup.get(v))
      try{await navigator.clipboard.writeText(citation);modal.close();toast('BibTeX 已复制')}
      catch{pop('复制 BibTeX',`<textarea id="citation" readonly>${esc(citation)}</textarea>`);$('#citation').select()}
      break
    }
    case 'bib':download('ActuarialLab.bib',filter.list.map(bibtex).join('\n\n'));break
    case 'idea':go('ideas',v);break
    case 'explore':go('ideas',lookup.get(v).title);break
    case 'more':go('library',arg||'再保险');break
    case 'use':{
      const idea=activeIdeas[+v]
      brief=idea.title+'\n'+idea.detail;setupTab='topic';inputRefs=search(data,idea.query).slice(0,4);go('write');break
    }
    case 'fill':setSource(v);break
    case 'sample':setSource(setupTab==='text'?sampleText:sampleTopic);break
    case 'topicTab':case 'textTab':setupTab=action==='topicTab'?'topic':'text';inputRefs=[];render();break
    case 'upload':$('#manuscript').click();break
    case 'pick':
      picked=(d?docRefs(d):matches).map(p=>p.doi);pickSaved=false;pickQuery=''
      pop('选择参考文献',`<input type="search" id="findRef" placeholder="标题、作者、关键词或 DOI" aria-label="查找参考文献"><label class="checkline"><input type="checkbox" id="pickSaved"> 只看我的收藏</label><div id="pickResults"></div><div class="line"><small id="pickTotal"></small>${btn('acceptPick','使用所选文献','btn primary')}</div>`)
      picker();break
    case 'acceptPick':
      modal.close()
      if(d){
        if(d.deep&&d.refs.some((doi,i)=>doi!==picked[i])){
          return toast('为保留正文中的证据编号，请保留原文献和顺序，可在末尾添加新文献。')
        }
        d.refs=[...picked];updateDoc(d);report()
      }
      else {inputRefs=picked.map(x=>lookup.get(x));suggestions()}
      break
    case 'contrast':contrast(d);break
    case 'notes':
      download(d.title+'-理论差异.md',docRefs(d).map(p=>'## '+p.title+'\n\n'+doiLink(p)+'\n\n'+noteFields.map((title,i)=>'### '+title+'\n\n'+(d.notes[p.doi]?.[i]||'待核对')).join('\n\n')).join('\n\n'))
      break
    case 'clearRefs':inputRefs=[];suggestions();break
    case 'empty':case 'start':await begin(action==='empty');break
    case 'editing':case 'preview':togglePreview(action==='preview');break
    case 'panel':showPanel(d,!v?undefined:+v);break
    case 'seatView':
      for(const seat of $$('.meetingSeats [data-seat-index]'))seat.hidden=v!=='all'&&seat.dataset.seatIndex!==v
      for(const tab of $$('.seatSwitch button'))tab.setAttribute('aria-pressed',String(tab.dataset.do==='seatView:'+v))
      break
    case 'usagePanel':studio.info();break
    case 'panelRun':await startPanel(d);break
    case 'panelReply':download(d.title+'-第'+(+v+1)+'轮逐条回复.md',responseChecklist(d,+v));break
    case 'panelText':download(d.title+'-第'+(+v+1)+'轮送审稿.md',d.versions[d.panel[+v].version].body);break
    case 'panelDownload':download(d.title+'-四刊模拟会审.md',panelMarkdown(d));break
    case 'panelIssues':{
      const r=d.panel[+v]
      if(d.versions[r.version].body!==d.body)return toast('送审版本已变化，请重新会审。')
      const rows=panelSummary(r,d.body).seats.flatMap(({report:j})=>(j?.issues||[]).filter(i=>i.verified).map(i=>({
        title:j.journal+' · '+i.section+' · '+verdicts[i.severity],detail:i.problem+'\n'+i.fix,quote:i.quote,found:true,start:i.start
      })))
      if(!rows.length)return toast('没有匹配到正文的意见，请在会审记录中核实。')
      d.report=rows;d.reportMode='四刊模拟会审';d.inspected=r.version;d.round=+v+1;d.selected=[]
      updateDoc(d);modal.close();report();$('#report').scrollIntoView();break
    }
    case 'inspect':if(!d.body.trim())return toast('请先输入正文');await runReview(d);report();if(innerWidth<850)$('#report').scrollIntoView();else $('.issues')?.scrollTo(0,0);break
    case 'locate':{
      const item=d.report[+v],s=item.quote,i=Number.isInteger(item.start)&&d.body.slice(item.start,item.start+s.length)===s?item.start:d.body.indexOf(s)
      if(i<0)return toast('这段文字已变动，可重新评阅')
      togglePreview(false)
      const field=$('#body');field.focus();field.setSelectionRange(i,i+s.length)
      field.scrollTop=field.scrollHeight*i/d.body.length-field.clientHeight*.3
      break
    }
    case 'revise':{
      if((!key&&!useGPT())||!d.selected.length)break
      const next=await task('revise',d)
      record(d,'修订前');d.body=next;d.title=titleOf(d.body,d.title);record(d,useGPT()?'ChatGPT 修订':'模型修订');updateDoc(d);render();toast('已保留原稿，可在版本记录中对照');break
    }
    case 'snapshot':{
      const size=d.versions.length;record(d,'手动修订')
      if(updateDoc(d))toast(size===d.versions.length?'当前内容已保存':'已保存 V'+d.versions.length);break
    }
    case 'bib':{
      const refs=registeredBibliography(d)
      if(!refs)return toast('当前书目与成稿时的 DOI 不一致，请核实后导出。')
      download(d.title+'.bib',bibFile(refs));modal.close();break
    }
    case 'versions':history();break
    case 'compare':compare(+v);break
    case 'restore':{
      const version=d.versions[+v]
      record(d,'恢复前');d.body=version.body;record(d,'恢复 V'+(+v+1));updateDoc(d);render();toast('已恢复，其他版本仍保留');break
    }
    case 'delete':pop('删除本地稿件？',`<p>将删除《${esc(docs.find(x=>x.id===v).title)}》及其版本和评阅记录。此操作无法撤销。</p><div class="actions">${btn('close','保留稿件')}${btn('confirmDelete:'+v,'确认删除','btn danger')}</div>`);break
    case 'confirmDelete':studio.clearStudy(v);docs=docs.filter(x=>x.id!==v);saveDocs();render();break
    case 'study':pop(d.study.experiment?'查新与数值模拟':'创新性判断',studio.study(d.study),true);break
    case 'figure':case 'replicate':{
      const doc=v?docs.find(x=>x.id===v):d
      const result=doc?.study?.experiment
      if(!result)return toast('未保存实验方案。')
      if(!doc.body.includes(simulationBlock(result)))return toast('当前版本与已执行实验的表格或说明不同。请恢复含原始模拟的版本后再导出。')
      if(action==='figure'){
        download(doc.title+'-figure.svg',new Blob([chartSVG(simulationBlock(result))],{type:'image/svg+xml'}))
        modal.close()
        break
      }
      toast('正在本机复跑并核对数据…')
      download(doc.title+'-replication.zip',await studio.bundle(result))
      if(modal.open)modal.close()
      break
    }
    case 'studyMD':{
      if(d.study.innovation){download(d.title+'-理论创新评估.md',innovationReport(d.study,lookup));break}
      const {assessment:a,read}=d.study
      const out=['# '+a.title,a.verdict==='hold'?'现有证据不足或已有研究覆盖':a.verdict==='conditional'?'有条件的理论扩展，优先权待查':'有限证据下的候选理论扩展，优先权待查',a.comparison,a.gap,a.challenge,a.plan]
      if(d.study.originalTopic)out.push('## 起始方向',d.study.originalTopic)
      for(const [n,step] of [...(d.study.history||[]),d.study].entries()){
        out.push('## 第 '+(n+1)+' 轮查新',step.direction||step.topic||step.assessment.title,
          '检索词 · '+(step.terms||[]).join(' / '),step.assessment.challenge)
        const c=step.critique,l=step.searchLog
        if(c)out.push('### 独立复核 · '+(c.verdict==='pass'?'通过':'需调整'),c.reason,c.contribution,c.counterexample)
        if(l)out.push('### 近邻排序',l.total+' 条候选'+(l.freshCount!=null?' · 新入围 '+l.freshCount+' 篇':''),
          ...(l.warnings||[]),...l.ranking.map(({doi,reason},i)=>(i+1)+'. '+doi+' · '+reason))
        if(step.skipped?.length)out.push('### 未能核验的全文',...step.skipped.map(r=>r.doi+' · '+r.reason))
        out.push('### 本轮全文与证据位置',...step.read.map(({doi,pages,count},i)=>'S'+(i+1)+' · '+doi+' · '+pages+' 页 · '+count+' 条摘录'))
        for(const r of step.assessment.rows||[])out.push('### '+step.read[r.source-1].doi+' · '+r.name+' · '+r.relation,
          r.assumptions,r.claim+' (p. '+r.statement.page+')',r.proof+' (p. '+r.argument.page+')',r.delta)
      }
      const first=d.study.firstAssessment
      if(first)out.push('## 首次审查',first.title,first.comparison,first.gap,first.challenge,first.plan)
      out.push('## 精读文献',...read.map(({doi},i)=>'S'+(i+1)+' · '+doi))
      download(d.title+'-创新性判断.md',out.join('\n\n'));modal.close();break
    }
    case 'quickTex':case 'quickPDF':await exportManuscript(v?docs.find(x=>x.id===v):d,action==='quickPDF');break
    case 'edition':download(v,await studio.edition(v));break
    case 'export':exportOptions();break
    case 'md':download(d.title+'.md',d.body);modal.close();break
    case 'reportMD':download(d.title+'-评阅.md',reportText(d.report));modal.close();break
    case 'todo':download(d.title+'-修订清单.md',reportText(d.selected.map(i=>d.report[i])));break
    case 'print':modal.close();await togglePreview(true);window.print();break
  }
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-do]')
  if(e.target.closest('nav a'))$('#nav').classList.remove('opened')
  if(!t)return
  const [action,...parts]=t.dataset.do.split(':')
  try{await handle(action,parts.join(':'))}catch(error){if(useGPT())studio.problem(error);else toast(error.message||'操作失败，请重试')}
})
function newPaper(body,opts,issues,revision){
  if(opts.example){
    const prev=docs.find(x=>x.example===opts.papers[0].doi)
    if(prev){localOnly=false;return go('edit',prev.id)}
  }
  const d=newDoc(body,opts.topic,'ChatGPT 初稿')
  d.journal=opts.journal;d.lang='en';d.refs=opts.papers.map(p=>p.doi);d.deep=true;d.requiredRefs=[...d.refs]
  if(opts.example){d.example=opts.papers[0].doi;d.demoUsage=opts.usage}
  if(issues){
    d.report=issues;d.inspected=0;d.round=1;d.reportMode='ChatGPT 评阅'
    Object.assign(d.versions[0],{round:1,report:issues,mode:d.reportMode})
  }
  if(revision){d.body=revision;record(d,'第 1 轮修订')}
  localOnly=false;updateDoc(d);go('edit',d.id)
}
function createCopy(r,rows){
  const round=r.panel[0]
  const latest=get('docs',docs)
  const source=revisionSource(r,latest)
  const original=r.versions[round.version].body
  const d={id:crypto.randomUUID(),time:Date.now(),title:('修订副本 · '+r.title).slice(0,150),journal:round.journals[0],
    body:original,topic:'',lang:'en',refs:[],...source,versions:[],selected:rows.map((_,i)=>i),report:rows,inspected:0,
    reportMode:'作者选取的模拟意见',round:1,fromReview:r.id}
  record(d,'送审原文')
  Object.assign(d.versions[0],{report:rows,mode:d.reportMode,round:1})
  const next=[d,...latest]
  if(!put('docs',next))return
  docs=next
  modal.close()
  navigate('edit',d.id)
  toast('修订副本已创建，确认清单后可按意见修订。')
}
function getDoc(id){
  return get('docs',docs).find(x=>x.id===id)
}
function storeDoc(doc){
  const latest=get('docs',docs)
  const saved=structuredClone(doc)
  docs=[saved,...latest.filter(x=>x.id!==doc.id)]
  localOnly=false
  if(!saveDocs())throw new Error('存储空间不足，已停止。请先导出稿件。')
}
document.addEventListener('click',event=>{
  const kind=event.target.closest('[data-review-example]')?.dataset.reviewExample
  if(page==='example'&&['draft','revision'].includes(kind))navigate('review','example='+kind)
})
async function init(){
  try{
    const res=await fetch('./data/papers.json')
    if(!res.ok)throw new Error()
    data=indexPapers(await res.json());lookup=new Map(data.map(p=>[p.doi,p]))
  }catch{main.innerHTML=empty('未能打开文库','请检查网络连接，并通过网站地址访问。',btn('reload','重新加载'));$('[data-do="reload"]').onclick=()=>location.reload();return}
  work=await openWorkspace(toast)
  desk=refereeDesk({esc,icon,journalTag,docs:()=>docs,toast,download,pop,archive:work.reports,navigate,sample:sampleText,stamp,createCopy,exampleText})
  await studio.init({projects:work.projects,navigate,stamp,download,data,lookup,knownExternal:()=>docs.flatMap(d=>d.study?.external||[]),icon,journalTag,toast,pop,newPaper,getDoc,storeDoc,openDoc:id=>{localOnly=false;go('edit',id)},refresh:render})
  window.addEventListener('hashchange',render);render()
}
init()
