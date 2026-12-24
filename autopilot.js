import {writingPlan} from './guide.js'
import {previewBlock,simulationBlock} from './numerical.js'
import {starter} from './starter.js'
import {innovationReport as exportAssessment,accountForCall,usageRows,anchorStatus} from './workspace.js'
import {anchorDois,externalRecords} from './frontier.js'
import {phases,createJob,runPipeline,continueToDraft,priorObjection} from './pipeline.js'
import {addSupplements,labelReferences,literatureGap} from './journal.js'
import {journals,fmt} from './library.js'

const key='apl-v3-latest'
const $=s=>document.querySelector(s)
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const longDescription='目标 7,500–9,500 英文词。全文用于核验命题，摘要用于扩展综述。按作者与年份引用，逐节写作会增加用量。'
const briefDescription='集中讨论核心命题与算例，引用已精读的文献。'
const examples=['重尾风险下的最优再保险','随机死亡率与长寿风险','相依赔款的准备金估计']
const button=(action,content,cls='btn sm')=>`<button type="button" class="${cls}" data-flow="${action}">${content}</button>`
const options=(values,current,suffix='')=>values.map(v=>`<option value="${v}" ${v===current?'selected':''}>${v}${suffix}</option>`).join('')
const batchSizes=[0,3,5,10]
const batchLabel=n=>n?'每 '+n+' 轮暂停':'保留原题'
const batchHint=n=>n
  ?'如果理论增量不足，自动调整选题、扩大检索。每批最多 '+n+' 轮，你可以随时停止。'
  :'只评估你提出的问题。理论依据不足时提出改进建议，交由你决定是否换题。'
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
  let state=null,running=null,lastReport=null
  const deleting=new Set()
  // At most one visible historical round in the current job and one in a saved study.
  const archives={live:[],saved:[]}
  let previewTimer
  if(local)try{
    const legacy=JSON.parse(localStorage.getItem(key))
    if(legacy?.id&&!ui.projects.get(legacy.id))ui.projects.save(legacy)
  }catch{}
  function persist(job,create=false){
    if(deleting.has(job.id)||(!create&&!ui.projects.get(job.id)))return
    // A pipeline may finish an await after cancellation. Its mutable arrays
    // must not share references with the archived or reopened checkpoint.
    const {doc,...rest}=job
    ui.projects.save(structuredClone(rest))
  }
  function finish(run){
    if(running!==run)return
    running=null
    const {job}=run
    try{persist(job)}catch{ui.toast('存储不足，进度仅保留在此页。')}
    if(state!==job)return
    state=ui.projects.get(job.id)||null
    paint()
    if(state?.status==='done')ui.toast('英文稿已保存到我的工作。')
    if(state?.status==='assessed')ui.toast('创新报告已保存，可随时从这里继续写作。')
  }
  function pause(run){
    if(!run||running!==run)return
    if(run.job.status==='running'){
      run.job.status='paused'
      run.job.message='已暂停研究，可从已保存的步骤继续。'
    }
    finish(run)
  }
  function stopRun(){
    const run=running
    if(!run)return
    ui.stop()
    // AbortController normally fires synchronously, before the next render.
    // A provider may finish cancelling later, after a different job opens.
    pause(run)
  }
  async function removeProject(id){
    if(deleting.has(id))return
    if(running?.job.id===id)stopRun()
    const route=location.hash
    deleting.add(id)
    try{
      await ui.projects.remove(id)
      if(state?.id===id)state=null
      try{if(JSON.parse(localStorage.getItem(key))?.id===id)localStorage.removeItem(key)}catch{}
      if(route===location.hash&&!running&&!ui.busy())ui.refresh()
    }finally{deleting.delete(id)}
  }
  function paint(){
    const output=$('#flowResult')
    if(output){
      const current=$('#flowNow')
      const keepUsage=!!current?.querySelector('.labLedger[open]')
      const keepRanking=!!output.querySelector('.rankBox[open]')
      const signature=[state,state?.history?.length,state?.searchLog,state?.assessment,state?.critique,
        state?.read?.length,state?.skipped?.length,state?.experiment,state?.numericalNote,state?.doc?.time,state?.status,state?.innovation,running]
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
      if(keepUsage)output.querySelector('.labLedger')?.setAttribute('open','')
      if(keepRanking)output.querySelector('.rankBox')?.setAttribute('open','')
    }
    if($('#flowStart'))$('#flowStart').disabled=!!running
    if($('#direction'))$('#direction').disabled=!!running
    if($('#flowForm'))$('#flowForm').disabled=!!running
  }
  function editTopic(v){
    const field=$('#direction')
    if(!field)return
    field.value=v;field.focus();preview(v)
  }
  async function start(resume=false,draft=false){
    if(running)return
    const topic=$('#direction')?.value.trim()||''
    if(!resume&&!topic){editTopic('');return ui.toast('请先填写研究方向。')}
    const selection=$('#topicSelection')
    const anchors=resume?[]:anchorDois(Array.from(selection?.querySelectorAll('input:checked')||[],x=>x.value).filter(d=>lookup.has(d)))
    const ideaTitle=selection?.dataset.idea||''
    if(anchors.length>Number($('#flowLimit')?.value))return ui.toast('请提高每轮精读目标，或减少优先对照的论文。')
    if(!local){
      // Fragments stay in the browser. Opening a link never starts a paid task.
      const settings=new URLSearchParams({topic,limit:$('#flowLimit').value,stage:$('#goal').value,numerical:$('#flowNumerical').value,journal:$('#flowJournal').value,cycles:$('#flowCycles').value,format:$('#paperFormat').value})
      if(ideaTitle)settings.set('idea',ideaTitle)
      for(const doi of anchors)settings.append('ref',doi)
      window.location.href=localURL+'/#research/'+encodeURIComponent(settings.toString())
      return
    }
    if(!ready())return ui.info()
    if(ui.busy())return ui.toast('已有任务正在执行。')
    let job
    if(!resume){
      job=createJob(topic,Number($('#flowLimit').value),0,$('#flowJournal').value,Number($('#flowCycles').value),{
        numerical:$('#flowNumerical').value==='1',stopAfterAssessment:$('#goal').value==='assess',anchors,ideaTitle
      })
      job.external=externalRecords(anchors.map(d=>lookup.get(d)).filter(p=>p?.journal==='EXT'))
      job.journalLength=$('#paperFormat').value==='long'
      const box=$('#priorObjection')
      if(box?.checked){
        job.prior=priorObjection(ui.projects.get(box.value))
        if(!job.prior)return ui.toast('上次报告已变动。请重新选择要核对的异议。')
      }
    }else{
      const saved=state&&ui.projects.get(state.id)
      if(!saved||deleting.has(saved.id))return ui.toast('课题已删除或正在删除。')
      if(saved.status!==(draft?'assessed':'paused'))return ui.toast('课题状态已变化，请重新打开。')
      job=structuredClone(saved)
      const gap=literatureGap(job)
      if(gap)job.sections.longform.evidenceGap=gap
      if(job.docId)job.doc=ui.getDoc(job.docId)
      if(draft)continueToDraft(job)
      if($('#authorNotes')&&!job.sections?.longform)job.authorNotes=$('#authorNotes').value.trim()
      if($('#literatureFile')?.files?.length){
        const file=$('#literatureFile').files[0]
        if(file.size>600000)throw new Error('请上传小于 600 KB 的文献 JSON 文件。')
        let imported
        try{imported=JSON.parse(await file.text())}
        catch{throw new Error('无法读取文献表，请上传有效的 JSON 数组。')}
        if(running||ui.busy()||deleting.has(saved.id)||state?.id!==saved.id||
          ui.projects.get(saved.id)?.updated!==saved.updated||$('#literatureFile')?.files?.[0]!==file)
          return ui.toast('任务或所选文件已变化，请重新核对。')
        addSupplements(job,imported)
      }
    }
    const run={job}
    running=run
    state=job
    job.status='running'
    job.message=draft?'正在核对评估报告与原文…':resume?'正在恢复研究进度…':'准备查找相关全文…'
    try{
      persist(job,!resume)
      // navigate() synchronously renders the project route.
      if(!resume)ui.navigate('research','project='+job.id)
      if(running!==run)return
      paint()
      $('#flowResult')?.scrollIntoView({block:'nearest'})
      await ui.process('自动研究',async(ask,signal,check)=>{
        const abort=()=>pause(run)
        signal.addEventListener('abort',abort,{once:true})
        const current=()=>{
          check()
          if(running!==run||deleting.has(job.id)||!ui.projects.get(job.id))
            throw new Error('该研究已停止。')
        }
        const budget=stage=>async prompt=>{
          current()
          const result=await ask(stage)(prompt)
          current()
          return result
        }
        const verify=()=>{
          current()
          if(job.docId&&ui.getDoc(job.docId)?.time!==job.savedAt)throw new Error('稿件已在别处更新，请在编辑器继续评改。')
        }
        const save=(_,doc)=>{
          current()
          if(doc)ui.storeDoc(job.doc)
          persist(job)
          paint()
        }
        try{
          current()
          return await runPipeline(job,{...ui,ask:budget,check:verify,save,
            retrieve:doi=>ui.retrieve(doi,signal),expand:ui.expand&&((terms,seeds)=>ui.expand(terms,seeds,signal)),
            literature:ui.literature&&((terms,dois)=>ui.literature(terms,dois,signal)),
            scenarios:ui.scenarios&&(()=>ui.scenarios(signal)),simulate:ui.simulate&&(plan=>ui.simulate(plan,signal))})
        }finally{signal.removeEventListener('abort',abort)}
      },true,(usage,stage,ms)=>{
        if(running!==run)return
        accountForCall(job,stage,usage,ms)
        persist(job)
        paint()
      })
    }catch(err){
      if(running!==run)return
      job.status='paused'
      job.message=err.name==='QuotaExceededError'?'存储空间不足，请导出稿件并清理旧版本。':err.message||'当前步骤未完成。'
    }finally{
      finish(run)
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
      ${entry.ideaTitle?`<p>所选方向 · ${e(entry.ideaTitle)}</p>`:''}
      ${entry.anchors?.length?`<details class="topicChecks"><summary>首轮优先对照 · ${entry.anchors.length} 篇</summary>${anchorStatus(entry,lookup,shelf).map(x=>`<p>${e(x.title)}<small>${e(x.status)}</small></p>`).join('')}</details>`:''}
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
  function studyRound({authorNotes,innovation,assessment:a,firstAssessment:first,read=[],terms=[],nearby=[],searchLog,experiment,numericalNote,followup,critique,skipped=[]}){
    const cite=s=>e(s).replace(/\[S(\d+), p\. (\d+)(?:, ¶\d+)?\]/g,(label,id,page)=>{
      const source=read[+id-1]
      if(!source||!shelf.has(source.doi)||source.key!==shelf.get(source.doi).reading?.key)return label
      return `<button class="citation" data-do="refPage:${page}:${e(source.doi)}">${label}</button>`
    })
    const judgement=a?.verdict==='advance'?'有可检验的理论扩展 · 首创性待核实':a?.verdict==='conditional'?'有条件的理论扩展 · 工作稿，优先权待查':'证据不足或已有研究覆盖'
    return `${innovation?`<section class="novelty">
      <div class="line"><h3>理论创新程度</h3><strong>${e(innovation.label)}</strong></div>
      <p>${cite(innovation.summary)}</p>
      ${innovation.dimensions.map(x=>`<div class="criterion"><div><b>${e(x.name)}</b>　<small>${e(x.label)}</small></div><p>${cite(x.detail)}</p></div>`).join('')}
      <small>以上结论限于本轮已核验的全文，研究优先权仍须独立核实。</small></section>`:''}
      ${searchLog?ranking(searchLog,read):''}
      ${numericalNote?`<p class="tip">${e(numericalNote)}</p>`:''}
      ${experiment?`<details class="mcResult"><summary>数值模拟 · ${experiment.rows.length} 个参数点 × ${fmt(experiment.draws)} 次 · 种子 ${e(experiment.seed)}</summary>${previewBlock(simulationBlock(experiment))}${contractTable(experiment)}</details>`:''}
      ${authorNotes?`<details><summary>写作时使用的作者推导与算例</summary><p class="notesText">${e(authorNotes)}</p></details>`:''}
      ${a?`<div class="studyVerdict"><small>定理对照 · ${innovation?e(innovation.label):judgement}</small><h3>${e(a.title)}</h3></div>`:''}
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
    const steps=j&&j.version!==7?phases:['四刊与扩展检索','全文精读','理论评估','英文写作','保存与导出']
    const step=!j?0:j.version!==7?j.step:j.step>=6?4:Math.min(3,j.step)
    return `<ol aria-label="研究进度" class="progressTrack">${steps.map((t,i)=>{
      const done=j&&(i<step||j.status==='done')
      const current=j&&!done&&step===i
      return `<li class="${done?'complete':current?'present':''}" ${current?'aria-current="step"':''}>
        <span>${done?icon('check',14):String(i+1).padStart(2,'0')}</span>${e(t)}</li>`
    }).join('')}</ol>`
  }
  function examplesNav(){
    const cases=[
      [ui.case11,'case11','V11 长寿互助池 · 长稿与逐轮会审'],
      [ui.case6,'case6','V6 四刊会审与定稿'],
      [ui.case5,'case5','V5 查新与反方核验'],
      [ui.case4,'case4','V4 证明对照与模拟'],
      [ui.caseReady,'case','V3 互助池评改'],
      [ui.example,'example','单篇精读']
    ].filter(([show])=>show)
    if(!cases.length)return ''
    return `<details class="pastCases"><summary>查看历史案例</summary><div class="flowExamples"><span>${icon('book-open',16)} 实测案例</span>
      ${cases.map(([,action,title])=>`<button type="button" data-lab="${action}" class="textLink">${title} ${icon('arrow-right',14)}</button>`).join('')}</div></details>`
  }
  function progress(j){
    const {matches=[],read=[],history=[],cycles=0}=j
    const pages=read.reduce((n,s)=>n+(Number(s.pages)||0),0)
    const label=({running:'正在研究',assessed:'理论评估完成',paused:'任务已暂停',hold:'暂缓写作',done:'研究稿已完成'})[j.status]||'研究进度'
    const active=j.direction||j.topic
    const ledger=usageRows(j)
    const gaps=j.searchLog?.warnings?.length||0
    const fresh=j.searchLog?.freshCount
    const awaiting=j.status==='paused'&&history.length&&!j.searched&&!j.searchLog&&!read.length&&!j.assessment
    return `<div class="line flowHeading"><div><h3>${label}</h3>
        <span class="roundCount">${awaiting?'已查新 '+history.length+' 轮':'第 '+(history.length+1)+' 轮查新'}</span>
        ${j.version>=5||j.cycles!=null?`<small>${j.version!==7&&!cycles?'连续查新':batchLabel(cycles)}</small>`:''}</div>
        ${running?button('stop','停止任务'):j.status==='paused'?button('resume','继续上次任务','btn sm primary'):j.status==='assessed'?button('draft','依据报告撰写英文稿','btn primary'):''}</div>
      <p class="flowTopic">${awaiting?'下一轮方向 · ':''}${e(active)}</p>
      ${active!==j.topic?`<small class="originalDirection">初始方向 · ${e(j.topic)}</small>`:''}
      ${tracks(j)}
      <div class="flowMessage ${running?'inProgress':''}" role="status">${e(j.message||'准备开始…')}</div>
      <div class="flowMetrics">
        ${awaiting?'':`<span>本轮 ${matches.length} 条相关题录${Number.isInteger(fresh)?' · 新增 '+fresh+' 条':''}</span>
        <span>精读 ${read.length} 篇 · ${fmt(pages)} 页</span>`}
        <span>累计 ${j.calls||0} 次模型返回 · 已统计 ${fmt(j.tokens||0)} tokens</span>
      </div>
      ${ledger.length?`<details class="labLedger"><summary>各步骤用量与用时</summary>
        ${ledger.map(x=>`<div><b>${e(x.name)}</b><span>${x.calls} 次 · ${x.seconds} 秒</span>
          <span>输入 ${fmt(x.input)}　输出 ${fmt(x.output)}</span><strong>${fmt(x.tokens)} tokens</strong></div>`).join('')}
        <small>输入含缓存。仅统计新版收到的模型响应，未返回的请求可能仍会计费。</small>
      </details>`:''}
      ${gaps?`<div class="scopeAlert">${icon('info',15)}<span>${gaps} 项外部检索未完成。已保留其他来源的结果，请在近邻论文中核对范围。</span></div>`:''}`
  }
  function journalScope(j){
    const gap=literatureGap(j)
    const records=j.literature||[]
    const cited=Array.isArray(j.cited)?new Map(j.cited.filter(r=>typeof r?.doi==='string')
      .map(r=>[r.doi.toLowerCase(),r.label])):null
    if(cited&&[...cited.values()].some(v=>!v)){
      // Early V9 projects stored the DOI, but no final author-year label.
      try{
        const used=records.filter(r=>cited.has(r.doi.toLowerCase()))
        for(const r of labelReferences(used))if(!cited.get(r.doi))cited.set(r.doi,r.label)
      }catch{} // Keep older reports readable even with incomplete metadata.
    }
    const entry=r=>{
      const id=String(r.doi).toLowerCase()
      const status=cited?(cited.has(id)?'正文实引 · ':'未引用 · '):'候选 · '
      return `<p><b>${status}${r.scope==='full'?'精读全文':r.scope==='abstract'?'限摘要':'补充摘录'}</b>　${e(cited?.get(id)||r.label)} · ${e(r.title)}
         <a class="textLink" target="_blank" rel="noreferrer" href="https://doi.org/${e(r.doi)}">DOI</a></p>`
    }
    return `<div class="journalScope">
      <strong>期刊长稿 · 作者—年份制${cited?' · 实引 '+cited.size+' 篇':''}</strong>
      ${records.length?`<details><summary>${records.length} 篇候选文献 · ${cited?'查看引用情况和证据范围':'查看证据范围'}</summary>
        ${records.map(entry).join('')}</details>`:''}
      ${(j.literatureWarnings||[]).map(w=>`<small>${e(w)}</small>`).join('')}
      ${!running&&['assessed','paused'].includes(j.status)&&j.innovation?.canDraft&&!j.docId&&!j.sections?.longform?`<details>
        <summary>作者推导与算例 · 可选</summary>
        <p>写下关键证明、边界或可手算的对照例。模型会逐节复核，不能用来替代论文依据或声称运行了实验。最多 4,000 字符，开始写作后将随各节发送给模型并保存在本机。</p>
        <textarea id="authorNotes" aria-label="作者推导与算例" maxlength="4000" rows="6" placeholder="例如，限定条件、等号如何取得，以及应尝试的反例。">${e(j.authorNotes||'')}</textarea>
      </details>`:j.authorNotes?`<details><summary>查看本轮作者推导与算例</summary><p class="notesText">${e(j.authorNotes)}</p></details>`:''}
      ${!running&&['assessed','paused'].includes(j.status)&&!j.docId&&(!j.sections?.longform||gap)?`<details ${gap?'open':''}>
        <summary>${gap?'补充缺失的研究依据':'补充文献 · 可选'}</summary>
        ${gap?.reason&&!j.message?.includes(gap.reason)?'<p>待核对的内容　'+e(gap.reason)+'</p>':''}
        ${gap?`<p>${j.pendingLiterature?.length?'已暂存 '+j.pendingLiterature.length+' 篇待筛选资料，重新选择文件将替换这批待筛选资料。':'不选文件会用原有文献重试。'}选好文件后点击「继续上次任务」，将按缺证原因筛选并追加最多 8 篇新文献，从缺证章节继续。已通过的章节、原引用编号和已执行的模拟保留。</p>`:''}
        <p>上传 JSON 数组，每条含 doi、title、authors、year、journal 和至少 60 字符的 note。最多 80 条，文件不超过 600 KB。题名和内容说明将发送给模型筛选，补录仅用作摘录。</p>
        <input type="file" accept=".json" id="literatureFile" aria-label="补充文献 JSON">
      </details>`:''}
    </div>`
  }
  function report(){
    const j=state
    if(!j)return ''
    const d=j.docId&&ui.getDoc(j.docId)
    const read=new Set((j.read||[]).map(r=>r.doi))
    const unread=(j.matches||[]).filter(doi=>!read.has(doi))
    return `<section class="flowLog panel">
      <div id="flowNow">${progress(j)}</div>
      ${j.prior?`<details class="previousCheck"><summary>本次评估带入的上轮异议</summary>
        <p>${e(j.prior.challenge)}</p>
        ${ui.projects.get(j.prior.id)?`<a class="textLink" href="#research/project=${e(j.prior.id)}">查看上轮报告</a>`:''}</details>`:''}
      ${j.journalLength?journalScope(j):''}
      ${!running?`<div class="actions workNav">${button('download','导出研究报告')}
        ${button('adjust','以此为基础调整问题')}${button('new','新建其他课题')}</div>`:''}
      ${d?`<div class="flowDraft"><h3>${e(d.title)}</h3><div class="actions">
        <a class="btn sm primary" href="#edit/${e(d.id)}">${icon('file-text',16)} 查看稿件与版本</a>
        <a class="btn sm" href="#review/from=${e(d.id)}">${icon('file-search',16)} 模拟审稿</a>
        <button class="btn sm" data-do="quickPDF:${e(d.id)}">${icon('download',15)} PDF</button>
        <button class="btn sm" data-do="quickTex:${e(d.id)}">${icon('download',15)} LaTeX 源文件</button>
        ${d.study?.experiment?`<button class="btn sm" data-do="replicate:${e(d.id)}">模拟代码与数据</button>`:''}</div></div>`:''}
      ${j.ideaTitle||j.anchors?.length||j.searchLog||j.history?.length||read.size||j.skipped?.length||j.assessment||j.critique?study({...j,nearby:unread.slice(0,15)},'live'):''}
      ${unread.length>15&&!j.searchLog?`<details><summary>更多相关题录 · ${unread.length-15}</summary>${related(unread.slice(15))}</details>`:''}

    </section>`
  }
  function projects(all=false){
    const rows=ui.projects.list()
    if(!rows.length)return all?'<section class="caseList"><div class="line"><h2>研究课题</h2></div><p class="muted">尚无课题。启动本机研究后，可在这里查看进度与理论创新报告。</p></section>':''
    return `<section class="caseList"><div class="line"><h2>${all?'研究课题':'最近的研究课题'}</h2>
      ${all?'':'<a class="textLink" href="#docs">查看全部 '+icon('arrow-right',15)+'</a>'}</div>
      ${rows.slice(0,all?rows.length:3).map(r=>`<div class="line jobLine">
        <a href="#research/project=${e(r.id)}"><h3>${e(r.topic)}</h3><small>${e(r.innovation?.label||('已精读 '+r.read.length+' 篇'))} · ${r.status==='done'?'已成稿':r.status==='assessed'?'评估完成':r.status==='hold'?'暂缓写作':'可继续'} · ${ui.stamp(r.updated)}</small></a>
        ${button('remove:'+r.id,icon('trash-2',16)+'<span>删除</span>','plain rmJob')}</div>`).join('')}</section>`
  }
  function preview(topic,journal=''){
    const box=$('#topicPreview')
    if(!box)return
    const q=topic.trim()
    if(!q){box.innerHTML='';return}
    const s=starter(q,ui.papers,journal?ui.papers.length:6)
    const matches=s.entries.filter(x=>!journal||x.paper.journal===journal).slice(0,6)
    const chips=[...s.directions,...s.methods]
    box.innerHTML=`<div class="panel titlePreview"><div class="line"><div><h2>四刊题录预检</h2>
      <p class="muted">仅按题名筛选，尚未阅读全文。${s.relatedCount?'含 '+fmt(s.relatedCount)+' 条仅匹配部分专题的线索。':''}深度研究会另行检索和排序。</p></div><strong>${fmt(s.total)} 篇</strong></div>
      ${chips.length?'<div class="searchChips">'+chips.map(k=>'<span>'+e(k)+'</span>').join('')+'</div>':''}
      <div class="catalogTabs">${['',...Object.keys(journals)].map(k=>button('filter:'+k,(k||'全部')+' · '+fmt(k?s.counts[k]:s.total),'chip'+(k===journal?' active':''))).join('')}</div>
      ${matches.length?matches.map(({paper:p,reason})=>`<article class="topicRow">
        <div>${journalTag(p.journal)} <small>${e(p.date.slice(0,4))}</small></div>
        <div><button class="paperTitle" data-do="open:${e(p.doi)}">${e(p.title)}</button><p>${e(reason)}${ui.oa[p.doi]?' · 有公开全文线索':''}</p></div>
        <a href="https://doi.org/${e(p.doi)}" target="_blank" rel="noopener noreferrer" class="textLink">DOI ${icon('arrow-up-right',14)}</a>
      </article>`).join(''):'<p class="muted">此范围没有直接匹配的题名。可换用更常见的精算术语，或使用深度研究拓展检索。</p>'}
    </div>`
  }
  function render(arg){
    clearTimeout(previewTimer)
    const handoff=arg?.startsWith('topic=')?new URLSearchParams(arg):null
    const id=arg?.startsWith('project=')?arg.slice(8):null
    if(running&&running.job.id!==id)stopRun()
    lastReport=null
    state=running?.job||(id?ui.projects.get(id):null)
    if(state){
      ui.register(state.external||[])
      if(!running&&state.status==='running'){
        state={...state,status:'paused',message:'上次运行中断，可从已保存的步骤继续。'}
        persist(state)
      }
    }
    const top=`<div class="line pageHead"><div><h1>深度研究</h1><p>从精算问题出发，研读相关论文，核对理论增量，再撰写英文稿。</p></div>${ui.badge()}</div>`
    if(id&&!state)return `<div class="wrap inner taskPage">${top}<p>本浏览器中没有该课题。</p><a href="#research" class="btn">新建研究</a></div>`
    if(id)return `<div class="wrap inner taskPage studio autoPage">${top}
      <div class="line workNav"><a href="#research/advanced" class="textLink">${icon('arrow-left',16)} 新建深度研究</a>${button('surveyCurrent','用这个方向通读四刊，自选创新点','textLink')}<a href="#docs" class="textLink">全部记录</a></div>
      <div id="flowResult">${report()}</div></div>`
    const preset=handoff?handoff.get('topic').slice(0,600):''
    const prior=handoff?.get('prior')&&local?priorObjection(ui.projects.get(handoff.get('prior'))):null
    const number=(name,values,fallback)=>{
      const n=handoff?.has(name)?Number(handoff.get(name)):null
      return values.includes(n)?n:fallback
    }
    const ideaTitle=handoff?.get('idea')?.trim().slice(0,180)||''
    const anchors=anchorDois(handoff?.getAll('ref'))
    const limit=Math.max(anchors.length,number('limit',[2,3,4,5,6],3))
    const cycles=number('cycles',batchSizes,0)
    const journal=handoff?.get('journal')
    const stage=handoff?.get('stage')==='assess'?'assess':'draft'
    const numerical=handoff?.get('numerical')==='1'
    if(preset)queueMicrotask(()=>{if($('#direction')?.value===preset)preview(preset)})
    return `<div class="wrap inner studio taskPage autoPage">${top}
      <div class="topicBanner"><div>${icon('lightbulb',20)}<div>${ideaTitle?`<b>已选方向 · ${e(ideaTitle)}</b><small>可继续修改研究问题。选择「先看理论创新报告」会在写稿前暂停。</small>`:'<b>还在考虑选题？</b><small>用下方的问题或参考论文，先比较几条可行的研究方向。</small>'}</div></div>
        ${ideaTitle?'<a class="textLink" href="#ideas">返回比较方向</a>':button('brainstorm','选题探索 '+icon('arrow-right',16),'textLink')}</div>
      <section class="autoHero researchBox">${sketch}<div class="autoCopy">
        <label for="direction"><h2>你想研究什么问题？</h2></label>
        <p>可以只写一个方向，也可以补充模型、假设或想证明的结论。</p></div>
        <fieldset class="flowForm" id="flowForm">
          <textarea aria-label="研究方向" placeholder="例如，当死亡率改善存在群体差异时，统一的年金定价会怎样影响长寿风险分担？" id="direction" maxlength="600" rows="3">${e(preset)}</textarea>
          ${ideaTitle||anchors.length?`<div id="topicSelection" data-idea="${e(ideaTitle)}">${anchors.length?`<b>首轮优先对照</b><small>仅取得全文并核对证据后，才会用于理论比较。</small>
            ${anchors.map(d=>lookup.has(d)?`<label><input type="checkbox" value="${e(d)}" checked> ${e(lookup.get(d).title)}</label>`:`<small>未载入 ${e(d)}，请在选题探索中重新添加。</small>`).join('')}`:''}</div>`:''}
          ${prior?`<div class="previousCheck"><label><input type="checkbox" id="priorObjection" value="${e(prior.id)}" checked> 复核上轮异议</label>
            <details><summary>查看随本次评估提交的原题和异议</summary><p>${e(prior.topic)}</p><p>${e(prior.challenge)}</p></details>
            <small>新课题另存，重新检索、独立判断。取消勾选后仅提交新问题。</small></div>`:''}
          <div class="flowControls"><div class="flowOptions">
            <label>查新范围<select id="flowCycles"><option value="0">保留原题</option>${[3,5,10].map(n=>`<option value="${n}" ${cycles===n?'selected':''}>可调题 · 每 ${n} 轮暂停</option>`).join('')}</select></label>
            <label>每轮精读目标<select id="flowLimit">${options([2,3,4,5,6],limit,' 篇')}</select></label>
            <label>目标期刊<select id="flowJournal"><option value="">自动匹配</option>${options(Object.keys(journals),journal)}</select></label>
            <label>论文类型<select id="flowNumerical"><option value="0">理论研究</option><option value="1" ${numerical?'selected':''}>理论与模拟</option></select></label>
          </div></div>
          <div class="paperFormat"><label for="paperFormat">成稿规格</label>
            <select id="paperFormat"><option value="long">期刊长稿 · 20–30 篇参考文献</option><option value="brief" ${handoff?.get('format')==='brief'?'selected':''}>短篇研究稿</option></select>
            <small id="formatDescription">${handoff?.get('format')==='brief'?briefDescription:longDescription}</small>
          </div>
          <div class="cycleHint">${icon('info',15)}<span id="flowSummary" aria-live="polite">${batchHint(cycles)}</span></div>
        </fieldset>
        <div class="suggestionsRow">试试${examples.map((t,i)=>button('idea'+i,t,'tryIdea')).join('')}</div>
        <div class="launchRow"><label for="goal">研究目标<select id="goal"><option value="draft">通过核验后撰写英文稿</option><option value="assess" ${stage==='assess'?'selected':''}>先看理论创新报告</option></select></label>
        <div class="actions">${button('preview','预检四刊题录','btn')}
          <button type="button" class="btn primary" id="flowStart" data-flow="start">${local?'开始研究':'转到本机研究'} ${icon('arrow-right',17)}</button></div></div>
      </section>
      <div class="flowNotice">${icon('shield-check',17)}<div>${!local?`题录预检在浏览器完成，不消耗模型额度。深度研究需先启动 Mac 项目中的 ActuarialLab.command，转到本机后再开始。<a class="textLink" href="https://github.com/fhw0914/ActuarialPaperLab#readme" target="_blank" rel="noopener noreferrer">启动说明</a>`:!ready()?'<button class="textLink" data-lab="check">请用 ChatGPT 登录 Codex 后重新检测</button>':'预检免费。开始研究会使用 ChatGPT 额度，方向、原文与稿件会发送给 OpenAI，检索词与 DOI 会发送给文献服务。请保持此页开启。'}</div></div>
      <div id="topicPreview"></div>
      <section class="flowIdle"><div class="line"><h2>研究流程</h2><a href="#research/manual" class="textLink">手动补充全文 ${icon('arrow-right',15)}</a></div>
        ${tracks()}<p>优先检索精算四刊并扩查相关学科。在至少两篇全文中对比研究条件与证明，再判断是重复、有限扩展还是有实质增量的候选结论。证据不足时保留报告，暂缓写作。</p></section>
      ${writingPlan()}
      ${projects()}${examplesNav()}</div>`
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
    if(command==='stop')return stopRun()
    if(running)return ui.toast('研究正在停止，请稍后重试。')
    if(command==='surveyCurrent'&&state)return ui.navigate('ideas',new URLSearchParams({topic:state.direction||state.topic||''}).toString())
    if(command==='brainstorm'){
      const topic=$('#direction')?.value.trim()
      const query=new URLSearchParams({topic:topic||''})
      for(const el of $('#topicSelection')?.querySelectorAll('input:checked')||[])query.append('ref',el.value)
      return ui.navigate('ideas',topic||query.has('ref')?query.toString():'')
    }
    if(command.startsWith('remove:')){
      const r=ui.projects.get(command.slice(7))
      if(r)ui.pop('删除此研究记录？',`<p>将删除《${e(r.topic)}》的研究进度与查新记录，已成稿的论文仍保留在稿件列表中。</p><div class="actions">${button('confirm:'+r.id,'确认删除')+button('dismiss','取消')}</div>`)
      return
    }
    if(command==='dismiss')return $('#modal').close()
    if(command.startsWith('confirm:')){
      $('#modal')?.close()
      return removeProject(command.slice(8)).catch(err=>ui.toast(err.message))
    }
    if(command==='new')return ui.navigate('research','advanced')
    if(command==='adjust'){
      const suggestion=state.critique?.nextTopic||(!state.assessment?.template&&state.assessment?.nextTopic)
      return ui.navigate('research',new URLSearchParams({topic:suggestion||state.direction||state.topic,
        stage:'assess',journal:state.journal||'',limit:state.limit,cycles:state.cycles||0,
        numerical:state.numerical?'1':'0',prior:priorObjection(state)?.id||'',format:state.journalLength===false?'brief':'long'}).toString())
    }
    if(command==='draft')return start(true,true).catch(err=>ui.toast(err.message))
    if(command==='download')return ui.download('研究与理论创新评估.md',exportAssessment(state,lookup))
    if(command==='preview'||command.startsWith('filter:')){
      const q=$('#direction').value.trim()
      if(!q)return ui.toast('请先输入研究方向。')
      clearTimeout(previewTimer)
      preview(q,command.split(':')[1])
      if(command==='preview')$('#topicPreview').scrollIntoView({block:'start'})
      return
    }
    if(command.startsWith('idea'))return editTopic(examples[Number(command.slice(4))])
    if(command==='start'||command==='resume')start(command==='resume').catch(err=>ui.toast(err.message))
  })
  document.addEventListener('input',ev=>{
    if(ev.target.id!=='direction')return
    clearTimeout(previewTimer)
    previewTimer=setTimeout(()=>{if(ev.target.isConnected)preview(ev.target.value)},350)
  })
  document.addEventListener('change',ev=>{
    if(ev.target.id==='paperFormat')$('#formatDescription').textContent=ev.target.value==='long'?longDescription:briefDescription
    if(ev.target.id==='flowCycles')$('#flowSummary').textContent=batchHint(Number(ev.target.value))
    if(ev.target.matches('.cyclePager input'))showRound(ev.target.closest('[data-archive]'),Number(ev.target.value))
  })
  return {render,study,projects,forget:id=>{
    if(running?.job.docId===id)stopRun()
    for(const p of ui.projects.list())if(p.docId===id&&!deleting.has(p.id)){
      const {docId,savedAt,pending,...rest}=p
      ui.projects.save({...rest,status:'hold',message:'关联稿件已删除，保留原研究记录。'})
      if(state?.id===p.id){state=ui.projects.get(p.id);paint()}
    }
  }}
}
