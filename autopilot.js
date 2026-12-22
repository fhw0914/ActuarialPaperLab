import {previewBlock,simulationBlock} from './numerical.js'
import {phases,createJob,runPipeline} from './pipeline.js'
import {journals,fmt} from './library.js'

const key='apl-v3-latest'
const $=s=>document.querySelector(s)
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const examples=['重尾风险下的最优再保险','随机死亡率与长寿风险','相依赔款的准备金估计']
const button=(action,content,cls='btn sm')=>`<button type="button" class="${cls}" data-flow="${action}">${content}</button>`
const options=(values,current,suffix='')=>values.map(v=>`<option value="${v}" ${v===current?'selected':''}>${v}${suffix}</option>`).join('')
const batchSizes=[0,3,5,10]
const batchLabel=n=>n?'每 '+n+' 轮暂停':'连续查新'
const batchHint=n=>n
  ?'查新通过后开始写作。每批最多查新 '+n+' 轮，未通过时暂停，可继续下一批。'
  :'不设查新轮数上限。通过核验后开始写作，无法继续时停下。你可以随时停止。'
// Family of lognormal densities with a common median.
const curves=Array.from({length:27},(_,i)=>{
  const s=.31+i*.018
  const pts=Array.from({length:161},(_,j)=>{
    const x=(j+1)/42,y=Math.exp(-(Math.log(x)**2)/(2*s*s))/(x*s)
    return [(j*2.15+i*2).toFixed(1),(139-y*34-i*.85).toFixed(1)]
  })
  return `<path d="M${pts.join('L')}" stroke-opacity="${.8-i/52}"/>`
}).join('')
const sketch=`<svg viewBox="-5 0 405 157" aria-hidden="true" class="density"><g stroke="#3a8e74" stroke-width=".95" fill="none">${curves}</g></svg>`

export function autopilot(ui){
  const {icon,journalTag,lookup,shelf,localURL,local,ready}=ui
  let state=null,running=false,lastReport=null
  // At most one visible historical round in the current job and one in a saved study.
  const archives={live:[],saved:[]}
  if(local)try{
    state=JSON.parse(localStorage.getItem(key))
    ui.register(state?.external||[])
    if(state?.status==='running'){state.status='paused';state.message='上次运行中断。可从已保存的步骤继续。'}
  }catch{}
  function persist(){
    const {doc,...rest}=state
    localStorage.setItem(key,JSON.stringify(rest))
  }
  function paint(){
    const output=$('#flowResult')
    if(output){
      const current=$('#flowNow')
      const signature=[state,state?.history?.length,state?.searchLog,state?.assessment,state?.critique,
        state?.read?.length,state?.skipped?.length,state?.experiment,state?.doc?.time,running]
      // Batch and page callbacks mostly change status text. Preserve the
      // reader's current history selection and expanded evidence panels.
      if(current&&signature.every((v,i)=>lastReport?.[i]===v)){
        current.innerHTML=progress(state)
      }else{
        const previous=output.querySelector('[data-archive="live"]')
        output.innerHTML=report()
        const fresh=output.querySelector('[data-archive="live"]')
        if(previous&&fresh&&lastReport?.[0]===state){
          if(previous.dataset.count===fresh.dataset.count)fresh.replaceWith(previous)
          else if(previous.open){
            fresh.open=true
            showRound(fresh,Number(previous.querySelector('input').value))
          }
        }
      }
      lastReport=signature
    }
    if($('#flowStart'))$('#flowStart').disabled=running
    if($('#direction'))$('#direction').disabled=running
    if($('#flowForm'))$('#flowForm').disabled=running
  }
  function editTopic(v){
    const field=$('#direction')
    if(!field)return
    field.value=v;field.focus()
  }
  function save(job,doc){
    if(doc)ui.storeDoc(job.doc)
    persist()
    paint()
  }
  async function start(resume=false){
    if(running)return
    const topic=$('#direction')?.value.trim()||''
    if(!resume&&!topic){editTopic('');return ui.toast('请先填写研究方向。')}
    if(!local){
      // Fragments stay in the browser. Opening a link never starts a paid task.
      const settings=new URLSearchParams({topic,limit:$('#flowLimit').value,rounds:$('#flowRounds').value,journal:$('#flowJournal').value,cycles:$('#flowCycles').value})
      window.location.href=localURL+'/#research/'+encodeURIComponent(settings.toString())
      return
    }
    if(!ready())return ui.info()
    if(ui.busy())return ui.toast('已有任务正在执行。')
    if(!resume){
      state=createJob(topic,Number($('#flowLimit').value),Number($('#flowRounds').value),$('#flowJournal').value,Number($('#flowCycles').value))
    }else if(state.docId)state.doc=ui.getDoc(state.docId)
    running=true;state.status='running'
    paint()
    $('#flowResult')?.scrollIntoView({block:'nearest'})
    try{
      await ui.process('自动研究',async(ask,signal,check)=>{
        const budget=stage=>async prompt=>{
          const result=await ask(stage)(prompt)
          state.calls++
          persist()
          return result
        }
        const verify=()=>{
          check()
          if(state.docId&&ui.getDoc(state.docId)?.time!==state.savedAt)throw new Error('稿件已在别处更新，请在编辑器继续评改。')
        }
        return runPipeline(state,{...ui,ask:budget,check:verify,save,
          retrieve:doi=>ui.retrieve(doi,signal),expand:(terms,seeds)=>ui.expand(terms,seeds,signal),
          scenarios:()=>ui.scenarios(signal),simulate:plan=>ui.simulate(plan,signal)})
      },true,usage=>{if(usage)state.tokens+=(usage.input_tokens||0)+(usage.output_tokens||0)})
    }catch(err){
      state.status='paused'
      state.message=err.name==='QuotaExceededError'?'存储空间不足，请导出稿件并清理旧版本。':err.message||'当前步骤未完成。'
    }finally{
      running=false
      try{persist()}catch{ui.toast('存储不足，进度仅保留在此页。')}
      paint()
      if(state.status==='done')ui.toast('英文稿与评改记录已保存至我的稿件。')
    }
  }

  function ranking(log,read=[]){
    const checked=new Set(read.map(r=>r.doi))
    const {ranking=[],providers=[],warnings=[],freshCount}=log
    const fresh=Number.isInteger(freshCount)?' · 本轮新增 '+freshCount+' 条':''
    return `<details class="rankBox"><summary>近邻论文 · ${ranking.length} 篇 / ${log.total??ranking.length} 条候选${fresh}</summary>
      <p>${providers.map(e).join(' · ')||'本地四刊'} · 四刊库外 ${log.added||0} 篇${log.supplemented?' · 补充库内全文线索 '+log.supplemented+' 条':''}</p>
      ${Number.isInteger(log.freshReadableCount)?`<p>新增入围论文中，有全文线索 ${log.freshReadableCount} 篇 · 本轮优先候选中可复用精读记录 ${log.reusedCount||0} 篇</p>`:''}
      ${log.exhaustion?`<p class="tip">${e(log.exhaustion)}</p>`:''}
      ${warnings.map(w=>`<p class="tip">${e(w)}</p>`).join('')}
      <ol>${ranking.map(({doi,reason})=>{
        const p=lookup.get(doi)
        const status=checked.has(doi)?'已精读':ui.oa[doi]?'有全文线索 · 未核对':'仅题录 · 待补全文'
        return `<li><small>${e(p?.venue||p?.journal)} ${e(p?.date?.slice(0,4))} · ${status}</small>
          ${p?`<button class="paperTitle" data-do="open:${e(doi)}">${e(p.title)}</button>`:e(doi)}
          <p>${e(reason)}</p></li>`
      }).join('')}</ol></details>`
  }
  function contrasts(rows,read){
    const pin=(r,point,label)=>{
      const ref=read[r.source-1],at=r[point]
      if(!ref||!at)return ''
      const tag=label+' · 第 '+at.page+' 页'
      const item=shelf.get(ref.doi)
      if(!item?.reading||item.reading.key!==ref.key||item.pages?.[at.page-1]?.slice(at.start,at.end)!==at.quote)return e(tag)+'（版本已变化）'
      return `<button class="citation" data-lab="pin:${at.page}:${at.start}:${at.end}:${e(ref.key)}:${e(ref.doi)}">${e(tag)}</button>`
    }
    return `<section class="proofList"><h4>逐条核对定理与证明</h4>${rows.map((r,i)=>`<details ${i===0?'open':''}>
      <summary>S${e(r.source)}　${e(r.name)} · ${e(r.relation)}</summary>
      <small>${e(lookup.get(read[r.source-1]?.doi)?.title)}</small>
      <dl>${[['条件','assumptions'],['结论','claim'],['证明','proof'],['差异','delta']].map(([key,k])=>`<dt>${key}</dt><dd>${e(r[k])}</dd>`).join('')}</dl>
      <div class="actions">${pin(r,'statement','核对命题')}${pin(r,'argument','核对证明')}</div></details>`).join('')}</section>`
  }
  function historyPanel(history,slot){
    archives[slot]=history
    if(!history.length)return ''
    // Navigation has constant size regardless of the number of completed rounds.
    return `<details class="flowHistory" data-archive="${slot}" data-count="${history.length}">
      <summary>${icon('history',17)}<span>查新历史</span><small>${history.length} 轮</small>${icon('chevron-down',15)}</summary>
      <div class="cyclePager">
        <button type="button" data-visit="-1">${icon('chevron-left',15)} 上一轮</button>
        <label>第 <input aria-label="查看第几轮查新" type="number" min="1" max="${history.length}" value="${history.length}"> / ${history.length} 轮</label>
        <button type="button" data-visit="1">下一轮 ${icon('chevron-right',15)}</button>
      </div>
      <div class="roundEvidence"></div>
    </details>`
  }
  function showRound(panel,number){
    const records=archives[panel.dataset.archive]
    if(!records?.length)return
    const n=Math.min(records.length,Math.max(1,Math.round(number)||1))
    const item=records[n-1]
    panel.querySelector('input').value=n
    panel.querySelector('[data-visit="-1"]').disabled=n===1
    panel.querySelector('[data-visit="1"]').disabled=n===records.length
    const box=panel.querySelector('.roundEvidence')
    if(box.dataset.round===String(n))return
    box.dataset.round=n
    box.innerHTML=`<div class="roundLabel"><span>第 ${n} 轮 · ${item.read?.length||0} 篇精读</span>
      <p>${e(item.topic||item.assessment?.title)}</p></div>${studyRound(item)}`
  }
  function critiqueBlock(critique,cite,read){
    if(!critique)return ''
    const pass=critique.verdict==='pass'
    const rows=[['判断依据',critique.reason],['理论贡献',critique.contribution],['反例与限制',critique.counterexample]]
    const compared=(critique.compared||[]).filter(n=>Number.isInteger(n)&&n>0&&n<=read.length)
    if(compared.length)rows.push(['对照全文',compared.map(n=>'S'+n+' · '+(lookup.get(read[n-1].doi)?.title||read[n-1].doi)).join('\n')])
    if(!pass&&critique.nextTopic)rows.push(['改题方向',critique.nextTopic])
    if(!pass&&critique.terms?.length)rows.push(['建议检索词',critique.terms.join(' · ')])
    return `<section class="counterReview ${pass?'passes':'revise'}">
      <header>${icon(pass?'circle-check':'git-compare-arrows',19)}<h4>独立反方核验</h4>
        <strong>${pass?'通过本轮核验':'需要调整'}</strong></header>
      <dl>${rows.filter(([,value])=>value).map(([title,value])=>`<dt>${title}</dt><dd>${cite(value)}</dd>`).join('')}</dl>
      <small>模型依据本轮可核对的原文作出判断，研究优先权仍需核实。</small>
    </section>`
  }
  function study(entry,slot='saved'){
    const {history=[],note,originalTopic,direction}=entry
    const compact=slot==='live'
    const current=direction||entry.topic
    return `<div class="flowStudy">
      ${note?`<p class="tip">${e(note)}</p>`:''}
      ${!compact&&(history.length||entry.critique)?`<div class="studyOrigin">
        <b>第 ${history.length+1} 轮查新</b>${current?`<p>${e(current)}</p>`:''}
        ${originalTopic&&originalTopic!==current?`<small>初始方向 · ${e(originalTopic)}</small>`:''}</div>`:''}
      ${historyPanel(history,slot)}
      ${studyRound(entry)}
    </div>`
  }
  function contractTable({plan,rows}){
    if(!['capped','adjustment'].includes(plan?.scenario)||!rows.length)return ''
    const charged=plan.scenario==='adjustment'
    const columns=charged?['x','purePremium','fee','budget','plateau','limit']:['x','cap','premium','peak','limit']
    const labels=charged?['ℓ','纯保费','执行费','预算','平台长度 × K','风险差极限¹']:['ℓ','限额','纯保费','边际率峰值','风险差极限¹']
    const number=x=>Number.isFinite(x)?String(+x.toPrecision(7)):'—'
    const note=charged?'执行费计入预算。极限轮廓在 ℓ 超过 '+number(rows[0].threshold)+' 时出现正长度的满赔平台。平移后合同满足有限 K 的预算约束，提供最优代价的上界。':'对称损失使两份合同的纯保费都等于限额的一半。'
    return '<h4>合同参数核对</h4><p>'+note+'</p><div class="mcScroll"><table><thead><tr>'+
      labels.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(r=>'<tr>'+columns.map(key=>'<td>'+number(r[key])+'</td>').join('')+'</tr>').join('')+
      '</tbody></table></div><small>¹ 指 K 趋于无穷时，留存风险差乘以 K² 的极限。上方模拟图使用有限 K。未舍入的结果见复现包。</small>'
  }
  function studyRound({assessment:a,firstAssessment:first,read=[],terms=[],nearby=[],searchLog,experiment,followup,critique,skipped=[]}){
    const cite=s=>e(s).replace(/\[S(\d+), p\. (\d+)(?:, ¶\d+)?\]/g,(label,id,page)=>{
      const source=read[+id-1]
      if(!source||!shelf.has(source.doi)||source.key!==shelf.get(source.doi).reading?.key)return label
      return `<button class="citation" data-do="refPage:${page}:${e(source.doi)}">${label}</button>`
    })
    const judgement=a?.verdict==='advance'?'有可检验的理论扩展 · 首创性待核实':a?.verdict==='conditional'?'有条件的理论扩展 · 工作稿，优先权待查':'证据不足或已有研究覆盖'
    return `${searchLog?ranking(searchLog,read):''}
      ${experiment?`<details class="mcResult"><summary>数值模拟 · ${experiment.rows.length} 个参数点 × ${fmt(experiment.draws)} 次 · 种子 ${e(experiment.seed)}</summary>${previewBlock(simulationBlock(experiment))}${contractTable(experiment)}</details>`:''}
      ${a?`<div class="studyVerdict"><small>定理对照 · ${judgement}</small><h3>${e(a.title)}</h3></div>`:''}
      ${critiqueBlock(critique,cite,read)}
      ${a?.rows?.length?contrasts(a.rows,read):''}
      ${a?[['逐篇对照','comparison'],['理论增量','gap'],['反证与查新边界','challenge'],['推导与检验方案','plan']].filter(([,k])=>a[k]).map(([title,k])=>`<h4>${title}</h4><p>${cite(k==='comparison'&&a.rows?.length?a[k].split(/\nS\d+ .+?（命题第/)[0]:a[k])}</p>`).join(''):''}
      ${a?.verdict==='hold'&&a.nextTopic&&!a.template&&!critique?.nextTopic?`<h4>建议调整的方向</h4><p>${e(a.nextTopic)}</p>`:''}
      ${followup?`<h4>改题后重新检索 · 待核对</h4>${ranking(followup,[])}`:''}
      ${first?`<details><summary>查看首次审查与未解决的异议</summary><h4>${e(first.title)}</h4><p>${cite(first.comparison)}</p><p>${cite(first.gap)}</p><p>${cite(first.challenge)}</p><p>${cite(first.plan)}</p></details>`:''}
      ${read.length?`<h4>已精读的全文</h4>${read.map(({doi,origin,pages,count,key},i)=>`<div class="labRow">
        <div class="meta">S${i+1} · ${e(origin)} · ${e(pages)} 页 · ${e(count)} 条摘录</div>
        ${shelf.has(doi)&&key===shelf.get(doi).reading?.key?`<button class="paperTitle" data-lab="evidence:${e(doi)}">${e(lookup.get(doi)?.title||doi)}</button>`:e(lookup.get(doi)?.title||doi)+'（原版已移除）'}</div>`).join('')}`:''}
      ${terms.length?`<h4>检索词</h4><p>${terms.map(e).join(' · ')}</p>`:''}
      ${skipped.length?`<details><summary>跳过的全文 · ${skipped.length}</summary>${skipped.map(s=>`<div class="labRow">${e(lookup.get(s.doi)?.title||s.doi)}<br><small>${e(s.reason)}</small></div>`).join('')}</details>`:''}
      ${nearby.length&&!searchLog?`<details><summary>待核查题录 · 未作为全文证据</summary>${related(nearby)}</details>`:''}`
  }
  const related=dois=>dois.map(doi=>lookup.get(doi)).filter(Boolean).map(p=>`<div class="labRow"><div class="meta">${journalTag(p.journal)} ${e(p.date?.slice(0,4))}</div><button class="paperTitle" data-do="open:${e(p.doi)}">${e(p.title)}</button></div>`).join('')
  function tracks(j){
    return `<ol aria-label="研究进度" class="progressTrack">${phases.map((t,i)=>{
      const done=j&&(i<j.step||j.status==='done')
      const current=j&&!done&&j.step===i
      return `<li class="${done?'complete':current?'present':''}" ${current?'aria-current="step"':''}>
        <span>${done?icon('check',14):String(i+1).padStart(2,'0')}</span>${e(t)}</li>`
    }).join('')}</ol>`
  }
  function examplesNav(){
    const cases=[
      [ui.case6,'case6','V6 四刊会审与定稿'],
      [ui.case5,'case5','V5 查新与反方核验'],
      [ui.case4,'case4','V4 证明对照与模拟'],
      [ui.caseReady,'case','V3 互助池评改'],
      [ui.example,'example','单篇精读']
    ].filter(([show])=>show)
    if(!cases.length)return ''
    return `<div class="flowExamples"><span>${icon('book-open',16)} 实测案例</span>
      ${cases.map(([,action,title])=>`<button type="button" data-lab="${action}" class="textLink">${title} ${icon('arrow-right',14)}</button>`).join('')}</div>`
  }
  function progress(j){
    const {matches=[],read=[],history=[],cycles=0}=j
    const pages=read.reduce((n,s)=>n+(Number(s.pages)||0),0)
    const label=({running:'正在研究',paused:'任务已暂停',hold:'暂缓写作',done:'研究稿已完成'})[j.status]||'研究进度'
    const active=j.direction||j.topic
    const fresh=j.searchLog?.freshCount
    const awaiting=j.status==='paused'&&history.length&&!j.searched&&!j.searchLog&&!read.length&&!j.assessment
    return `<div class="line flowHeading"><div><h3>${label}</h3>
        <span class="roundCount">${awaiting?'已查新 '+history.length+' 轮':'第 '+(history.length+1)+' 轮查新'}</span>
        ${j.version>=5||j.cycles!=null?`<small>${batchLabel(cycles)}</small>`:''}</div>
        ${running?button('stop','停止任务'):j.status==='paused'?button('resume','继续上次任务','btn sm primary'):''}</div>
      <p class="flowTopic">${awaiting?'下一轮方向 · ':''}${e(active)}</p>
      ${active!==j.topic?`<small class="originalDirection">初始方向 · ${e(j.topic)}</small>`:''}
      ${tracks(j)}
      <div class="flowMessage ${running?'inProgress':''}" role="status">${e(j.message||'准备开始…')}</div>
      <div class="flowMetrics">
        ${awaiting?'':`<span>本轮 ${matches.length} 条相关题录${Number.isInteger(fresh)?' · 新增 '+fresh+' 条':''}</span>
        <span>精读 ${read.length} 篇 · ${fmt(pages)} 页</span>`}
        <span>累计 ${j.calls||0} 次模型返回 · 已统计 ${fmt(j.tokens||0)} tokens</span>
      </div>`
  }
  function report(){
    const j=state
    if(!j)return `<section class="flowIdle"><h3>研究流程</h3>${tracks()}
      <p>从精算四刊的 ${fmt(ui.papers.length)} 篇题录出发，扩查其他期刊、预印本和引文。至少核对两篇全文中的定理与证明，再由模型独立寻找反例。若贡献不足，将调整问题后重新检索。</p>
      <p>查新通过仅表示当前证据支持写作。论文的首创性、证明和实务假设仍需核实。</p>${examplesNav()}</section>`
    const d=j.docId&&ui.getDoc(j.docId)
    const read=new Set((j.read||[]).map(r=>r.doi))
    const unread=(j.matches||[]).filter(doi=>!read.has(doi))
    return `<section class="flowLog panel">
      <div id="flowNow">${progress(j)}</div>
      ${d?`<div class="flowDraft"><h3>${e(d.title)}</h3><div class="actions">
        <a class="btn sm primary" href="#edit/${e(d.id)}">${icon('file-text',16)} 查看稿件与版本</a>
        <button class="btn sm" data-do="quickPDF:${e(d.id)}">${icon('download',15)} PDF</button>
        <button class="btn sm" data-do="quickTex:${e(d.id)}">${icon('download',15)} LaTeX 源文件</button>
        ${d.study?.experiment?`<button class="btn sm" data-do="replicate:${e(d.id)}">模拟代码与数据</button>`:''}</div></div>`:''}
      ${j.searchLog||j.history?.length||read.size||j.skipped?.length||j.assessment||j.critique?study({...j,nearby:unread.slice(0,15)},'live'):''}
      ${unread.length>15&&!j.searchLog?`<details><summary>更多相关题录 · ${unread.length-15}</summary>${related(unread.slice(15))}</details>`:''}
      ${!running?examplesNav():''}
    </section>`
  }
  function render(arg){
    const handoff=arg?.startsWith('topic=')?new URLSearchParams(arg):null
    const preset=handoff?handoff.get('topic').slice(0,600):state?.topic||''
    const number=(name,values,fallback)=>{
      const n=handoff?Number(handoff.get(name)):state?.[name]
      return values.includes(n)?n:fallback
    }
    const limit=number('limit',[2,3,4,5,6],3)
    const rounds=number('rounds',[1,2,3],2)
    const cycles=number('cycles',batchSizes,0)
    const journal=handoff?handoff.get('journal'):state?.journal
    return `<div class="wrap inner studio autoPage">
      <div class="line pageHead"><div><h1>深度研究</h1></div>${ui.badge()}</div>
      <div class="flowTabs"><b>自动研究</b><a href="#research/manual">手动研究</a></div>
      <section class="autoHero">${sketch}<div class="autoCopy">
        <div class="folio">ACTUARIAL LAB &nbsp; / &nbsp; 05</div>
        <h2>从一个研究方向开始</h2>
        <p>查找相近论文，逐条核对证明，再用反例检验研究问题。</p>
      </div>
      <fieldset class="flowForm" id="flowForm" ${running?'disabled':''}>
        <textarea aria-label="研究方向" placeholder="输入研究方向，例如，尾部相依如何改变最优再保险自留额？" id="direction" maxlength="600" rows="2">${e(preset)}</textarea>
        <div class="flowControls">
          <div class="flowOptions">
            <label class="cycleChoice">查新轮数<select id="flowCycles" aria-describedby="flowSummary">
              ${batchSizes.map(n=>`<option value="${n}" ${cycles===n?'selected':''}>${batchLabel(n)}</option>`).join('')}
            </select></label>
            <label>每轮精读目标<select id="flowLimit">${options([2,3,4,5,6],limit,' 篇')}</select></label>
            <label>最多评改<select id="flowRounds">${options([1,2,3],rounds,' 轮')}</select></label>
            <label>期刊风格<select id="flowJournal"><option value="">自动匹配</option>${options(Object.keys(journals),journal)}</select></label>
          </div>
          <button type="button" class="btn primary" id="flowStart" data-flow="start">${local?'开始自动研究':'转到本机研究'} ${icon('arrow-right',17)}</button>
        </div>
        <div class="cycleHint">${icon('info',15)}<span id="flowSummary" aria-live="polite">${batchHint(cycles)}</span></div>
      </fieldset>
      <div class="suggestionsRow">试试${examples.map((t,i)=>button('idea'+i,t,'tryIdea')).join('')}</div>
      </section>
      <div class="flowNotice">${icon('shield-check',17)}<div>${!local?`先双击 Mac 项目内的 ActuarialLab.command。转到本机后再启动任务，每轮会多次调用模型并消耗 ChatGPT 额度。研究方向不会提交到 GitHub。<a class="textLink" href="https://github.com/fhw0914/ActuarialPaperLab#readme" target="_blank" rel="noopener noreferrer">启动说明</a>`:!ready()?'<button class="textLink" data-lab="check">请用 ChatGPT 登录 Codex 后重新检测</button>':'每轮会多次调用模型并消耗 ChatGPT 额度。OpenAlex 和 Crossref 会收到检索词或 DOI，OpenAI 会收到方向、相关原文及稿件。模拟在本机运行，请保持此页开启。'}</div></div>
      <div id="flowResult">${report()}</div></div>`
  }
  document.addEventListener('toggle',event=>{
    const panel=event.target
    if(panel.open&&panel.matches?.('details[data-archive]'))showRound(panel,Number(panel.querySelector('input').value))
  },true)
  document.addEventListener('click',event=>{
    const nav=event.target.closest('[data-visit]')
    if(nav){
      const panel=nav.closest('[data-archive]')
      if(panel)showRound(panel,Number(panel.querySelector('input').value)+Number(nav.dataset.visit))
      return
    }
    const command=event.target.closest('[data-flow]')?.dataset.flow
    if(!command)return
    if(command==='stop')return ui.stop()
    if(running)return
    if(command.startsWith('idea'))return editTopic(examples[Number(command.slice(4))])
    if(command==='start'||command==='resume')start(command==='resume').catch(err=>ui.toast(err.message))
  })
  document.addEventListener('change',ev=>{
    if(ev.target.id==='flowCycles')$('#flowSummary').textContent=batchHint(Number(ev.target.value))
    if(ev.target.matches('.cyclePager input'))showRound(ev.target.closest('[data-archive]'),Number(ev.target.value))
  })
  return {render,study,forget:id=>{
    if(state?.docId===id){state=null;localStorage.removeItem(key)}
  }}
}
