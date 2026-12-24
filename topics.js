import {search,doiLink,fmt} from './library.js'
import {exploreIdeas} from './ideas.js'
import {deepenIdeas} from './ideation.js'
import {externalRecords,anchorDois} from './frontier.js'
import {readPages} from './import.js'
import {example} from './topic-example.js'
import {rankedExample} from './topic-ranked-example.js'
import {outdated,asUnverified} from './topic-flow.js'
import {exploreRounds} from './topic-cycle.js'
import {trailView,trailMarkdown} from './topic-trail.js'
import {pensionExample} from './topic-pension-example.js'
import {readControl,readingProgress,ratingOverview,ratingNotes,ratingMarkdown,itemMarkdown} from './topic-report.js'

const $=s=>document.querySelector(s)
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const number=i=>String(i+1).padStart(2,'0')
const button=(key,label,cls='textLink')=>`<button type="button" data-topic="${e(key)}" class="${cls}">${label}</button>`
const fields=[['question','研究问题'],['delta','可能的创新'],['baseline','对照基准'],['method','推导路线'],['test','如何验证'],['risk','主要难点']]
const scopeName={title:'题名线索',abstract:'摘要',reading:'已精读 · 摘要记录',excerpt:'原文节选',full:'逐页核验全文'}
const samples=[
  ['养老金领取',pensionExample?.exploration.topic||'集体养老金如何稳定给付，并在预期寿命不同的参保人之间公平分担风险？'],
  ['车险定价','车险采用每周更新的驾驶评分时，报案延迟会如何影响无赔款优待和续保定价？'],
  ['再保险','巨灾损失存在尾部相依时，如何设计有预算约束的最优再保险合同？'],
  ['长寿风险','不同收入群体的死亡率改善速度不同时，统一年金定价会带来怎样的交叉补贴？']
]
const sourceIDs=(r,item)=>item.dois.map(d=>r.records.findIndex(x=>x.paper.doi===d)).filter(i=>i>=0)
export function toResearch(idea,brief,refs,lookup){
  const topic=brief.trim()
  if(!topic||topic.length>600)throw new Error('请将研究问题控制在 1–600 字。')
  const q=new URLSearchParams({topic,stage:'assess',idea:idea.title.slice(0,180)})
  const cited=idea.evaluation?.evidence.map(x=>x.doi)||[]
  for(const id of anchorDois([...refs,...cited,...idea.dois].filter(d=>lookup.has(d))))q.append('ref',id)
  return q
}
export function comparisonText(r,topic,picked=-1,brief='',item=r.ideas[picked]){
  const out=['# 选题比较',topic,r.summary,...(r.warnings||[]),'以下为研究设想。尚未核实理论创新或证明。','检索词 · '+r.terms.join(' / ')]
  if(picked>=0&&item)out.push('## 已选方向 · '+item.title,brief)
  out.push(...ratingMarkdown(r),...trailMarkdown(r))
  r.ideas.forEach((item,i)=>out.push('## '+number(i)+'　'+item.title,...itemMarkdown(r,item),...fields.map(([key,name])=>name+'　'+item[key]),
    '相关文献　'+sourceIDs(r,item).map(number).join('、')))
  out.push('## 文献依据')
  for(const [i,{paper:p,scope,reason}] of r.records.entries())out.push(number(i)+'　'+p.authors.join(', ')+' ('+p.date.slice(0,4)+'). '+p.title+' · '+(p.venue||p.journal)+' · '+doiLink(p)+'　'+(scopeName[scope]||scopeName.title)+'　'+reason)
  return out.filter(Boolean).join('\n\n')+'\n'
}

export function topicDesk(ui){
  const {local,lookup,papers,shelf,oa,icon,toast}=ui
  let topic='',excerpt='',query='',refs=[],result=null,picked=-1,edits=[],deep=false,editing=true
  let pending=null,error='',timer,uploading=false
  let limit=6,batch=0,shortlist=null,past=new Map()
  const selected=()=>result.ideas[picked]||past.get(picked)?.item
  let lastCard=null
  const abstracts=new Map()
  const cache='apl-topic-metadata'
  // Persist only public metadata needed by the research form across a reload.
  function register(records){
    const rows=externalRecords(records.filter(p=>p.journal==='EXT').map(({doi,title,venue,date,authors})=>({doi,title,venue,date,authors})))
    if(!rows.length)return
    ui.register(rows)
    try{sessionStorage.setItem(cache,JSON.stringify(rows))}catch{}
  }
  if(local)try{register(JSON.parse(sessionStorage.getItem(cache)||'[]'))}catch{}
  ui.register(example.records.map(r=>r.paper).filter(p=>p.journal==='EXT'))
  const catalog=()=>[...papers,...refs.map(d=>lookup.get(d)).filter(p=>p?.journal==='EXT')
    .map(p=>abstracts.has(p.doi)?{...p,abstract:abstracts.get(p.doi)}:p)]
  function invalidate(){
    result=null;picked=-1;edits=[];deep=false;editing=true;error='';shortlist=null;past.clear()
    $('#topicRestore')?.remove()
  }
  function add(id){
    if(!lookup.has(id))return toast('未找到这篇论文，请重新检索。')
    if(refs.includes(id))return
    if(refs.length>=3)return toast('已选三篇，请先移除一篇再添加。')
    invalidate();refs.push(id);query=''
  }
  const metadata=p=>[p.venue||p.journal,p.date.slice(0,4),p.authors.slice(0,2).join(', ')+(p.authors.length>2?' et al.':'')].filter(Boolean).join('　·　')
  function copyStatus(d){
    if(!local)return ''
    if(shelf.has(d))return `<small>${shelf.get(d).pages.length} 页 · 本机已有全文，评估时将核验原文</small>`
    return `<div class="copyStatus"><small>${oa[d]?.url?'可尝试获取公开 PDF':'缺少已知公开副本'}</small><label class="textLink">补充全文<input type="file" accept=".pdf" aria-label="补充全文 ${e(d)}" data-full-doi="${e(d)}"></label></div>`
  }
  function referenceRows(){
    return refs.map((d,i)=>`<li><div><small>${e(metadata(lookup.get(d)))}</small>${e(lookup.get(d).title)}${copyStatus(d)}</div><button type="button" data-topic="remove:${i}" aria-label="移除第 ${i+1} 篇">${icon('x',17)}</button></li>`).join('')
  }
  function matches(){
    const term=query.trim()
    if(!term)return ''
    const doi=term.toLowerCase().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/,'')
    const exact=lookup.get(doi)
    const rows=exact?[exact]:doi.startsWith('10.')?[]:search(papers,term).slice(0,5)
    if(!rows.length)return `<div class="topicNoHits">${local&&anchorDois([doi]).length?
      button('doi','从 Crossref 查询此 DOI '+icon('arrow-up-right',14)):'未匹配到四刊题录。可缩短题名、改用英文关键词，或直接提供摘要。'}</div>`
    return rows.map(p=>`<button type="button" data-topic="add:${e(p.doi)}" ${refs.includes(p.doi)?'disabled':''}><span><small>${e(metadata(p))}</small>${e(p.title)}</span>${icon(refs.includes(p.doi)?'check':'plus',17)}</button>`).join('')
  }
  const deepLabel=()=>local?'GPT 初筛':'去本机初筛'
  function editor(){
    return `<form id="topicForm">
      <div class="topicSplit">
        <section><label for="topicSeed">想研究什么问题？</label>
          <p>写下想法或想借鉴的模型、证明思路。也可以只选参考论文。</p>
          <textarea id="topicSeed" maxlength="1500" rows="4" placeholder="例如，集体养老金如何稳定给付，又能在预期寿命不同的人群之间公平分担长寿风险？">${e(topic)}</textarea>
          <div class="topicSamples">试试${samples.map(([s],i)=>button('sample:'+i,s,'topicSample')).join('')}</div>
        </section>
        <section><div class="line"><label for="topicLookup">想参考哪些论文？</label><small id="refCount">${refs.length} / 3</small></div>
          <p>按题名、作者或 DOI 搜索 ${fmt(papers.length)} 篇四刊论文。${local?'也可输入其他期刊的 DOI。':''}</p>
          <div class="topicLookup">${icon('search',18)}<input id="topicLookup" type="search" maxlength="450" autocomplete="off" placeholder="输入英文题名、关键词或 DOI" value="${e(query)}"></div>
          <div id="topicMatches" aria-live="polite">${matches()}</div><ul id="topicPicks">${referenceRows()}</ul>
          <details class="topicExcerpt" ${excerpt?'open':''}><summary>${icon('file-up',16)} 粘贴摘要或导入文章节选</summary>
            <small>可直接粘贴。导入文件时只截取开头 3,500 字，请核对或改为想参考的段落。</small>
            <input id="topicUpload" type="file" aria-label="导入文章节选" accept=".txt,.pdf,.md,.tex">
            <textarea id="topicExcerpt" rows="5" aria-label="参考节选" maxlength="3500" placeholder="粘贴原文、摘要，或说明希望借鉴的模型和方法。">${e(excerpt)}</textarea>
            <small>节选仅用作选题线索。${local?'深度探索会把节选交给 GPT，请使用有权分享的内容。':'转到本机时需重新粘贴节选。'}</small>
          </details>
        </section>
      </div>
      <div class="topicActions"><div><strong>精读全文，自动调整选题</strong>
        <small>用本机 ChatGPT 额度逐页精读。未达标就改题再查，证据不足时暂停。不限轮次可能消耗较多额度，可随时停止。</small>
        <details><summary>用量和材料说明</summary><small>GPT 会收到问题、节选、相关题录、摘要和所读论文的各页文本。请只使用获授权的材料。检索会向学术数据库发送检索词和 DOI。可复用本机已核验的精读记录。至少两篇相关全文支持才评分，分数不代表录用概率。</small><small>快速探索免费，按题名匹配预设思路。GPT 初筛最多两次请求，用题录、摘要及已有精读笔记提出问题，不新读全文或评分。</small></details></div>
        ${readControl(limit,local,undefined,batch)}
      </div>
      <div class="lighterRoutes">只想先看方向？<button class="textLink" type="submit">快速探索 · 免费</button>${button('deep',deepLabel())}</div>
    </form>
    <div class="topicTrail"><span>01　检索与精读</span>${icon('arrow-right',16)}<span>02　改题与反方核查</span>${icon('arrow-right',16)}<span>03　比较后自己选题</span></div>
    ${result?'<button id="topicRestore" class="textLink" data-topic="restore">返回上次比较</button>':''}
    <div class="topicDemo">
      <svg viewBox="0 0 130 68" aria-hidden="true"><g stroke="currentColor" fill="none">
      ${[10,34,58].map(y=>`<path d="M8 34 C61 34 65 ${y} 117 ${y}"/><circle cx="117" cy="${y}" r="3" fill="currentColor"/>`).join('')}
      <circle cx="8" cy="34" r="5" fill="currentColor"/></g></svg>
      <div><small>四刊实测　/　${pensionExample?.exploration.rounds.length} 轮 · ${pensionExample?.fullText.read.length} 篇全文 · 查看不消耗额度</small><h3>集体养老金能否兼顾给付稳定与公平？</h3></div>
      <a href="#ideas/pension" class="textLink">查看养老金选题 ${icon('arrow-right',15)}</a>
    </div><div class="legacyTopic"><a class="textLink" href="#ideas/ranking">往期示例 · 车险迟报</a></div>`
  }
  function choice(){
    if(picked<0)return ''
    const item=selected(),brief=edits[picked]
    const ids=toResearch(item,brief.trim()||item.question.slice(0,600),refs,lookup).getAll('ref')
    return `<section class="topicChoice" id="topicChoice" tabindex="-1">
      <div class="line"><h2>${past.get(picked)?.label||number(picked)}　${e(item.title)}</h2>${button('cancel','重新选择')}</div>
      <label for="topicBrief">准备带入研究写作的问题 · 可修改</label>
      <textarea id="topicBrief" rows="4" maxlength="600">${e(brief)}</textarea>
      ${ids.length?`<details><summary>优先对照 ${ids.length} 篇论文 · 可在下一步取消勾选</summary><ol>${ids.map(d=>`<li>${e(lookup.get(d).title)}</li>`).join('')}</ol></details>`:''}
      <div class="line"><small>由你决定何时写稿。可先导出比较表，保留本次选择。</small>
      <div class="actions">${button('continue','继续精读查新','btn')}
      ${local&&ui.openChoice&&!result.stale?button('direct','按此方向写作 '+icon('arrow-right',16),'btn primary'):''}</div></div></section>`
  }
  function card(item,i){
    const on=i===picked
    return `<article id="topicCard${i}" tabindex="-1" class="topicCard${on?' chosen':''}">
      <div class="topicIndex"><span>${item.evaluation?'#'+item.evaluation.rank:number(i)}</span>${on?icon('circle-check',20):''}</div>
      <h3>${e(item.title)}</h3><p>${e(item.question)}</p>
      ${ratingNotes(result,item,i)}
      <div class="topicDelta"><b>可能的创新</b><p>${e(item.delta)}</p></div>
      <details><summary>基准、方法与难点</summary>
        ${fields.slice(2).map(([key,name])=>`<b>${name}</b><p>${e(item[key])}</p>`).join('')}
      </details>
      <div class="topicCardFoot"><div>相关文献 ${sourceIDs(result,item).map(j=>`<button type="button" data-topic="source:${j}" title="${e(result.records[j].paper.title)}" aria-label="查看文献 ${number(j)}">${number(j)}</button>`).join('')}</div>
        ${button('choose:'+i,on?'已选中，编辑问题':'选择这个方向 '+icon('arrow-right',16),'btn'+(on?' primary':''))}
      </div></article>`
  }
  function source({paper:p,reason,scope,note},i){
    return `<li id="topicSource${i}" tabindex="-1"><span>${number(i)}</span><div>
      <small>${refs.includes(p.doi)?'我的参照　·　':''}${e(metadata(p))}</small>
      <a href="${e(doiLink(p))}" rel="noopener noreferrer" target="_blank">${e(p.title)} ${icon('arrow-up-right',14)}</a>
      <p><b>${scopeName[scope]||scopeName.title}</b>${e(reason)}</p>
      ${note?`<details><summary>${scope==='full'?'查看分段精读笔记':'查看比较所用的文本'}</summary><p>${e(note)}</p></details>`:''}
      ${result.sample?'':copyStatus(p.doi)}
      <div class="actions"><small>DOI　${e(p.doi)}</small>
      <button type="button" data-topic="return" class="topicReturn textLink">返回方向</button>
      ${!refs.includes(p.doi)&&refs.length<3&&lookup.has(p.doi)?button('use:'+p.doi,'设为参照再探索'):''}</div>
    </div></li>`
  }
  function board(){
    checkVersions()
    const {records,summary,terms,ideas,warnings=[]}=result
    const rated=!!result.fullText
    const resume=!!(local&&!result.stale&&!result.sample&&result.exploration)
    const headline=result.sample?'全文精读实测示例':rated?'全文探索':result===example?'GPT 初筛示例':deep?'GPT 深度探索 · 初筛':'快速探索 · 四刊题名匹配'
    const seed=topic||refs.map(d=>lookup.get(d).title).join(' · ')||'从参考节选出发'
    return `<div class="topicQuery">
      <div class="line"><div><small>${headline}${refs.length?'　/　参照 '+refs.length+' 篇':''}</small>
        <h2>${e(seed)}</h2></div><div class="actions">${button('edit','修改输入','btn sm')}${button('reset','新探索')}</div></div>
      <p>${e(summary)}</p>
      ${rated?`<details class="topicWarnings"><summary>检索范围与限制 · ${records.length} 篇候选文献</summary><small>${e(terms.slice(0,10).join('　/　'))}</small>${warnings.map(s=>`<p>${e(s)}</p>`).join('')}</details>`:
        `<small>检索词　${e(terms.slice(0,10).join('　/　'))}</small><div class="topicWarnings">${warnings.map(s=>`<p>${e(s)}</p>`).join('')}</div>`}
    </div>
    ${rated?ratingOverview(result,picked)+choice()+trailView(result):''}
    ${resume||!rated||!result.sample&&(result.stale||ideas.every(x=>!x.evaluation))?`<div class="topicUpgrade"><small>${resume?'从第 '+(result.exploration.rounds.length+1)+' 轮继续。':''}精读和复评使用本机 ChatGPT 额度，可随时停止。</small>${readControl(limit,local,resume?'接着扩检和复评':'开始多轮探索',batch,resume)}</div>`:''}
    <div class="line topicBoardHead"><div><h2>${ideas.length?'比较研究方向':'需要更多线索'}</h2><small>${rated?'点开评分理由查看原文页码。选择方向后仍可修改问题。':deep?'候选方案尚需核对全文、定理与证明。':'预设思路仅供初筛。'}</small></div>
      <div class="actions">${ideas.length?button('expand','展开全部','textLink'):''}${button('export','导出比较表','btn sm')}
      ${deep?'':button('deep',deepLabel(),'btn sm')}</div>
    </div>
    ${ideas.length?`<div class="topicCards" style="--cols:${ideas.length===3?3:Math.min(2,ideas.length)}">${ideas.map(card).join('')}</div>`:''}
    ${rated?'':choice()}
      ${records.length?`<section class="topicSources"><div class="line"><h2>相关文献 <small>${records.length} 篇</small></h2>${picked>=0?button('picked','回到已选方向'):''}</div>
      <ol>${records.map(source).join('')}</ol></section>`:''}`
  }
  function body(){
    const status=pending?`<div class="line topicWait"><p class="flowMessage inProgress" role="status">${e(pending.message)}</p>${button('stop','停止','btn sm')}</div>`:''
    const head=`<div class="line pageHead"><div><h1>全文精读与选题</h1><p>逐轮评估创新、难度与发表潜力。<a class="textLink" href="#ideas">只需通读摘要？去选题与写作</a></p></div>${ui.badge()}</div>`
    if(pending?.full)return head+readingProgress(pending)
    return head+`${status}${error?`<p class="topicError" role="alert">${e(error)}</p>`:''}
      <div ${pending?'inert':''}>${editing?editor():board()}</div>`
  }
  function checkVersions(){
    if(!result?.stale&&outdated(result,shelf)){
      result=asUnverified(result)
      picked=-1;edits=[];past.clear()
      return false
    }
    return true
  }
  function refresh(focus){
    const el=$('#topicDesk')
    if(!el)return
    el.innerHTML=body()
    if(focus)jump(focus)
  }
  function jump(sel){
    $(sel)?.focus({preventScroll:true})
    $(sel)?.scrollIntoView({block:'start'})
  }
  function historical(rounds,r,i){
    const item=rounds[r].ideas[i]
    if(r===rounds.length-1)return i
    // At most four candidates per round. Keep past edit slots stable when
    // the current round is replaced by a different number of questions.
    const key=4*(r+1)+i
    past.set(key,{item,label:'第 '+(r+1)+' 轮 · '+number(i)})
    return key
  }
  function apply(resultSet,mode){
    const next=resultSet.exploration?.rounds
    const old=result?.exploration?.rounds
    if(old&&next&&old.every((r,i)=>next[i]===r)){
      if(next.length>old.length)old.at(-1).ideas.forEach((item,i)=>{
        if(edits[i]===undefined)return
        const k=historical(next,old.length-1,i)
        edits[k]=edits[i];delete edits[i]
        if(picked===i)picked=k
      })
    }else{
      picked=-1;edits=[];past.clear()
    }
    result=resultSet;editing=false;deep=mode
    for(const {paper,scope,note} of result.records)if(paper.journal==='EXT'&&scope==='abstract'&&note)abstracts.set(paper.doi,note)
    register(result.records.map(r=>r.paper))
  }
  async function process(message,fn,full=false){
    if(!local||pending)return
    if(ui.busy())return toast('上个任务尚未结束，请稍后重试。')
    const run={message,full,stage:1,calls:0,tokens:0,unknown:0}
    pending=run;error='';refresh('#topicDesk')
    try{
      const finish=await ui.process(message,fn,true,usage=>{
        run.calls++
        if(usage)run.tokens+=usage.input_tokens+usage.output_tokens
        else run.unknown++
      })
      if(pending===run)finish()
    }catch(err){
      if(pending===run){
        error=err.name==='AbortError'?'本轮已停止。':err.message
        if(run.usage&&result?.fullText&&!result.sample){
          if(run.comparison===result)result={...result,usage:run.usage()}
          else error+=' 本次已返回 '+run.calls+' 次请求，共 '+fmt(run.tokens)+' tokens。'
        }
      }
    }finally{
      if(pending===run){pending=null;refresh('#topicDesk')}
    }
  }
  async function compare(useModel,full=false,resume=false){
    const prior=resume?result:null
    if(uploading)return toast('正在提取节选，请稍候。')
    if(useModel&&ui.busy())return toast('上个任务尚未结束，请稍后重试。')
    if(!topic.trim()&&!refs.length&&!excerpt.trim())return toast(query.trim()?'请先点选搜索结果中的论文。':'请填写想法、选一篇论文或提供节选。')
    if(useModel&&!local){
      if(excerpt.trim()&&!topic.trim()&&!refs.length) return ui.pop('在本机使用节选',`<p>节选不会放进网址。打开本机后，请重新粘贴或导入。</p><a class="btn primary" href="${ui.localURL}/#ideas" rel="noopener noreferrer" target="_blank">打开本机选题探索</a>`)
      const params=new URLSearchParams({topic:topic.trim()})
      refs.forEach(d=>params.append('ref',d))
      if(full){params.set('limit',limit);params.set('batch',batch)}
      return ui.pop('在本机选题探索',`<p>启动 ActuarialLab.command 后，带入研究想法和所选论文。${excerpt.trim()?'请在本机重新粘贴节选。':''}在本机点击${full?'开始多轮探索':'GPT 初筛'}才会使用 ChatGPT 额度。</p><a class="btn primary" href="${ui.localURL}/#ideas/${e(encodeURIComponent(params.toString()))}" rel="noopener noreferrer" target="_blank">打开本机选题探索</a>`)
    }
    const params={topic:topic.trim(),references:refs.map(d=>lookup.get(d)),papers:catalog(),shelf,oa}
    const ext=params.references.filter(p=>p.journal==='EXT')
    const initial=exploreIdeas({...params,topic:params.topic||excerpt.slice(0,900)||ext[0]?.title})
    if(ext.length)initial.records=[...ext.map(paper=>({paper,reason:'自选参照 · 四刊题录以外'})),...initial.records]
    error=''
    if(!useModel){shortlist=null;apply(initial,false);return refresh('#topicDesk')}
    if(!ui.ready())return ui.info()
    if(!result)apply(initial,false)
    editing=false
    if(full)return process('正在准备全文探索…',async(ask,signal,check)=>{
      const run=pending
      const progress=(message,stage,round)=>{
        if(pending!==run)return
        Object.assign(run,{message,stage,round})
        refresh()
      }
      const usage=()=>Object.fromEntries(['calls','tokens','unknown'].map(k=>[k,(prior?.usage?.[k]||0)+run[k]]))
      run.usage=usage;run.comparison=prior
      const output=await exploreRounds({...ui,...params,excerpt:excerpt.trim(),refs:[...refs],limit,batch,prior,
        initial:shortlist,preview:initial,ask,signal,check,progress,
        onRound:value=>{
          if(pending===run){apply({...value,usage:usage()},true);run.comparison=result}
        },
        checkpoint:value=>{
          if(pending!==run)return
          if(!value.fullText)shortlist=value
          if(!result?.fullText||result.stale)apply(value,true)
        }})
      check()
      return ()=>apply({...output,usage:usage()},true)
    },true)
    return process('正在整理研究想法…',async(ask,signal,check)=>{
      const resultSet=await deepenIdeas({...params,initial,excerpt:excerpt.trim(),ask,check,
        progress:message=>{if(pending)pending.message=message;const el=$('#topicDesk .flowMessage');if(el)el.textContent=message},
        literature:(t,d)=>ui.literature(t,d,signal)})
      check()
      return ()=>{shortlist=resultSet;apply(resultSet,true)}
    })
  }
  async function findDOI(){
    const [doi]=anchorDois([query.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,'')])
    if(!local||!doi)return
    return process('正在向 Crossref 查询这条 DOI…',async(_,signal,check)=>{
      const reply=await ui.literature([],[doi],signal)
      check()
      const row=reply.records.find(x=>x.doi===doi)
      if(!row)throw new Error('未获取到这条 DOI 的完整期刊题录。请检查 DOI 或提供文章节选。')
      return ()=>{
        if(row.scope==='abstract'&&row.note)abstracts.set(doi,row.note)
        register([{doi,title:row.title,venue:row.journal,date:String(row.year),journal:'EXT',
          authors:row.authors.map(a=>[a.given,a.family].filter(Boolean).join(' '))}])
        query=doi
      }
    })
  }
  function updatePicks(){
    $('#topicLookup').value=query
    $('#refCount').textContent=refs.length+' / 3'
    $('#topicPicks').innerHTML=referenceRows()
    $('#topicMatches').innerHTML=matches()
  }
  function evidenceAt(i,j){
    const rated=result?.ideas[i]?.evaluation?.evidence||[]
    if(j<rated.length)return rated[j]
    return result?.exploration?.rounds.at(-1)?.audit.find(a=>a.index===i)?.evidence[j-rated.length]
  }
  async function viewEvidence(pos){
    const [i,j]=pos.split(':').map(Number)
    const anchor=evidenceAt(i,j)
    if(!anchor)return
    const {doi,page,start,end,quote}=anchor
    const p=lookup.get(doi)
    if(!result.sample)return ui.evidence(doi,page,{start,end,quote})
    const link=oa[doi]?.url
    const href=link?.startsWith('https://')?link+'#page='+page:doiLink(p)
    let original=''
    if(local&&ui.examplePage){
      try{
        const copy=await ui.examplePage(i,j,!!result.exploration)
        if(copy.doi===doi&&copy.page===page&&copy.text.slice(copy.start,copy.end)===copy.quote&&copy.quote.trim()){
          original=`<div class="extracted">${e(copy.text.slice(0,copy.start))}<mark>${e(copy.quote)}</mark>${e(copy.text.slice(copy.end))}</div>`
        }
      }catch{}
    }
    if(!$('#topicDesk')||evidenceAt(i,j)!==anchor)return
    ui.pop('核对示例原文',`<h3>${e(p.title)}</h3><p>PDF 第 ${page} 页 · ${e(anchor.reason)}</p>
      <a href="${e(href)}" class="textLink" rel="noopener noreferrer" target="_blank">打开${link?'公开 PDF':'出版信息'} ${icon('arrow-up-right',15)}</a>${original}`,true)
    $('#modal .extracted mark')?.scrollIntoView({block:'center'})
  }
  document.addEventListener('submit',event=>{
    if(event.target.id!=='topicForm')return
    event.preventDefault()
    if(!pending)compare(false).catch(err=>toast(err.message))
  })
  document.addEventListener('keydown',event=>{
    if(event.target.id!=='topicLookup'||event.key!=='Enter'||event.isComposing)return
    event.preventDefault()
    $('#topicMatches button:not(:disabled)')?.focus()
  })
  document.addEventListener('input',({target:t})=>{
    if(t.id==='topicSeed'){topic=t.value;invalidate()}
    if(t.id==='topicExcerpt'){excerpt=t.value;invalidate()}
    if(t.id==='topicBrief'&&picked>=0)edits[picked]=t.value
    if(t.id==='topicLookup'){
      query=t.value
      clearTimeout(timer)
      $('#topicMatches').innerHTML=''
      timer=setTimeout(()=>{if(t.isConnected)$('#topicMatches').innerHTML=matches()},170)
    }
  })
  document.addEventListener('change',async({target:t})=>{
    if(t.id==='readTarget'&&[6,8,10,12].includes(+t.value)){limit=+t.value;return}
    if(t.id==='roundBatch'&&[0,1,3,5].includes(+t.value)){batch=+t.value;return}
    if(local&&t.dataset?.fullDoi&&t.files?.length){
      const doi=t.dataset.fullDoi
      if(uploading||pending||shelf.has(doi)||!lookup.has(doi))return
      if(!/\.pdf$/i.test(t.files[0].name))return toast('请提供有权使用的 PDF 全文。')
      const el=$('#topicDesk')
      uploading=true;t.disabled=true
      try{
        await ui.attach(doi,t.files[0],'用户导入 · 选题探索')
        if(el===$('#topicDesk')){
          if(editing)updatePicks()
          else refresh()
          toast('全文已存至本机。点击精读后才会交给 GPT。')
        }
      }catch(err){toast(err.message)}
      finally{uploading=false;t.value='';t.disabled=false}
      return
    }
    if(t.id!=='topicUpload'||!t.files?.length)return
    const box=$('#topicExcerpt')
    uploading=true;t.disabled=true;box.disabled=true
    try{
      const text=(await readPages(t.files[0])).join('\n').trim().slice(0,3500)
      if(t.isConnected&&text){
        invalidate();excerpt=box.value=text
        toast('已提取开头 '+text.length+' 字，请核对公式和段落。')
      }
    }catch(err){toast(err.message)}
    finally{uploading=false;t.value='';t.disabled=box.disabled=false}
  })
  document.addEventListener('click',async ev=>{
    const key=ev.target.closest('[data-topic]')?.dataset.topic
    if(!key)return
    const [cmd,...parts]=key.split(':'),value=parts.join(':'),index=Number(value)
    if(cmd==='stop')return ui.stop()
    if(pending||uploading)return
    if(!checkVersions()){refresh('#topicDesk');return}
    try{
      switch(cmd){
        case 'sample':invalidate();topic=$('#topicSeed').value=samples[index][1];$('#topicSeed').focus();break
        case 'add':add(value);updatePicks();break
        case 'remove':invalidate();refs.splice(index,1);updatePicks();break
        case 'use':add(value);refresh('#topicDesk');break
        case 'doi':await findDOI();break
        case 'deep':await compare(true);break
        case 'rank':await compare(true,true);break
        case 'resume':await compare(true,true,true);break
        case 'inspect':{
          const target=$('#topicCard'+index+' .rateReasons')
          if(target)target.open=true
          jump('#topicCard'+index);break
        }
        case 'proof':await viewEvidence(value);break
        case 'edit':case 'restore':editing=cmd==='edit';error='';refresh('#topicDesk');break
        case 'expand':{
          const all=[...document.querySelectorAll('.topicCard details')]
          const open=!all.every(el=>el.open)
          all.forEach(el=>{el.open=open})
          ev.target.closest('[data-topic]').textContent=open?'收起全部':'展开全部'
          break
        }
        case 'source':
          lastCard=ev.target.closest('article')?.id
          document.querySelectorAll('.topicSources .fromCard').forEach(el=>el.classList.remove('fromCard'))
          $('#topicSource'+index)?.classList.add('fromCard')
          jump('#topicSource'+index);break
        case 'return':if(lastCard)jump('#'+lastCard);break
        case 'picked':jump('#topicChoice');break
        case 'past':case 'choose':{
          let key=index
          if(cmd==='past'){
            const [r,i]=parts.map(Number),rounds=result.exploration.rounds
            key=historical(rounds,r,i)
          }
          const item=result.ideas[key]||past.get(key)?.item
          if(!item)return
          const lines=['可能的变化　'+item.delta,'方法　'+item.method,'验证　'+item.test]
          if(topic.trim())lines.push('原始想法　'+topic.trim())
          edits[key]??=lines.reduce((s,x)=>s.length+x.length<600?s+'\n'+x:s,item.question.slice(0,600))
          picked=key;refresh('#topicChoice');break
        }
        case 'cancel':picked=-1;refresh(result.fullText?'.rateBoard':'.topicBoardHead');break
        case 'direct':
          if(local&&ui.openChoice&&!result.stale)await ui.openChoice(result,topic,selected(),edits[picked]?.trim()||selected().question)
          break
        case 'continue':{
          const params=toResearch(selected(),edits[picked],refs,lookup)
          register(params.getAll('ref').map(d=>lookup.get(d)))
          ui.navigate('research',params.toString());break
        }
        case 'export':ui.download('ActuarialLab-选题比较.md',comparisonText(result,topic,picked,edits[picked],selected()));break
        case 'reset':topic=excerpt=query='';refs=[];invalidate();refresh('#topicDesk');break
      }
    }catch(err){toast(err.message)}
  })
  function render(arg=''){
    clearTimeout(timer)
    pending=null
    if(arg){
      if(arg==='pension'&&pensionExample){
        topic=samples[0][1];refs=[];excerpt=query=''
        invalidate();apply(pensionExample,true)
      }else if(arg==='ranking'){
        topic=samples[1][1];refs=[example.records[0].paper.doi];excerpt=query=''
        invalidate();apply(rankedExample,true)
      }else if(arg==='example'){
        topic=samples[1][1];refs=[example.records[0].paper.doi];excerpt=query=''
        invalidate();apply(example,true);shortlist=example
      }else{
        const fields=/^(?:topic|ref)=/.test(arg)?new URLSearchParams(arg):new URLSearchParams({topic:arg})
        if([6,8,10,12].includes(Number(fields.get('limit'))))limit=Number(fields.get('limit'))
        if(fields.has('batch')&&[0,1,3,5].includes(Number(fields.get('batch'))))batch=Number(fields.get('batch'))
        if(fields.has('topic')){
          const next=fields.get('topic').slice(0,1500)
          if(next!==topic||fields.has('ref')){topic=next;refs=[];query=excerpt='';invalidate()}
        }
        for(const d of anchorDois(fields.getAll('ref')))add(d)
        editing=true
      }
      // Consume the incoming hint once. Back from settings restores the comparison.
      if(typeof history!=='undefined')history.replaceState(null,'','#ideas')
    }
    return `<div class="wrap inner topicDesk" id="topicDesk" tabindex="-1">${body()}</div>`
  }
  return {render}
}
