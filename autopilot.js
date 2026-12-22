import {previewBlock,simulationBlock} from './numerical.js'
import {phases,createJob,runPipeline} from './pipeline.js'
import {journals,fmt} from './library.js'

const key='apl-v3-latest'
const $=s=>document.querySelector(s)
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const examples=['重尾风险下的最优再保险','随机死亡率与长寿风险','相依赔款的准备金估计']
const button=(action,content,cls='btn sm')=>`<button type="button" class="${cls}" data-flow="${action}">${content}</button>`
const options=(values,current,suffix='')=>values.map(v=>`<option value="${v}" ${v===current?'selected':''}>${v}${suffix}</option>`).join('')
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
  let state=null,running=false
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
    if($('#flowResult'))$('#flowResult').innerHTML=report()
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
      const settings=new URLSearchParams({topic,limit:$('#flowLimit').value,rounds:$('#flowRounds').value,journal:$('#flowJournal').value})
      window.location.href=localURL+'/#research/'+encodeURIComponent(settings.toString())
      return
    }
    if(!ready())return ui.info()
    if(ui.busy())return ui.toast('已有任务正在执行。')
    if(!resume){
      state=createJob(topic,Number($('#flowLimit').value),Number($('#flowRounds').value),$('#flowJournal').value)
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
      },true,usage=>{if(usage)state.tokens+=usage.input_tokens+usage.output_tokens})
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
  function ranking(log,read){
    const checked=new Set(read.map(r=>r.doi))
    return `<details class="rankBox"><summary>近邻论文 · ${log.ranking.length} 篇 / ${log.total} 条候选</summary>
      <p>${log.providers.map(e).join(' · ')||'本地四刊'} · 库外新增 ${log.added} 篇${log.supplemented?' · 补充库内全文线索 '+log.supplemented+' 条':''}</p>
      ${log.warnings.map(w=>`<p class="tip">${e(w)}</p>`).join('')}
      <ol>${log.ranking.map(({doi,reason})=>{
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
      if(!item?.reading||item.reading.key!==ref.key||item.pages[at.page-1]?.slice(at.start,at.end)!==at.quote)return e(tag)+'（版本已变化）'
      return `<button class="citation" data-lab="pin:${at.page}:${at.start}:${at.end}:${e(ref.key)}:${e(ref.doi)}">${tag}</button>`
    }
    return `<section class="proofList"><h4>逐条核对定理与证明</h4>${rows.map((r,i)=>`<details ${i===0?'open':''}>
      <summary>S${r.source}　${e(r.name)} · ${e(r.relation)}</summary>
      <small>${e(lookup.get(read[r.source-1]?.doi)?.title)}</small>
      <dl>${[['条件','assumptions'],['结论','claim'],['证明','proof'],['差异','delta']].map(([key,k])=>`<dt>${key}</dt><dd>${e(r[k])}</dd>`).join('')}</dl>
      <div class="actions">${pin(r,'statement','核对命题')}${pin(r,'argument','核对证明')}</div></details>`).join('')}</section>`
  }
  function study({assessment:a,firstAssessment:first,read,terms,nearby=[],searchLog,history=[],experiment,originalTopic,note,followup}){
    const cite=s=>e(s).replace(/\[S(\d+), p\. (\d+)(?:, ¶\d+)?\]/g,(label,id,page)=>{
      const source=read[+id-1]
      if(!source||!shelf.has(source.doi)||source.key!==shelf.get(source.doi).reading?.key)return label
      return `<button class="citation" data-do="refPage:${page}:${e(source.doi)}">${label}</button>`
    })
    return `<div class="flowStudy">
      ${note?`<p class="tip">${e(note)}</p>`:''}
      ${history.map(old=>`<details><summary>首轮未通过 · 查看原选题与改题依据</summary><p>${e(old.topic||originalTopic)}</p>${study(old)}</details>`).join('')}
      ${searchLog?ranking(searchLog,read):''}
      ${experiment?`<details class="mcResult"><summary>数值模拟 · ${experiment.rows.length} 个参数点 × ${fmt(experiment.draws)} 次 · 种子 ${experiment.seed}</summary>${previewBlock(simulationBlock(experiment))}</details>`:''}
      ${a?`<small>${a.verdict==='advance'?'有可检验的理论扩展 · 首创性待核实':a.verdict==='conditional'?'有条件的理论扩展 · 工作稿，优先权待查':'证据不足或已有研究覆盖'}</small><h3>${e(a.title)}</h3>
        ${a.rows?.length?contrasts(a.rows,read):''}
        ${[['逐篇对照','comparison'],['理论增量','gap'],['反证与查新边界','challenge'],['推导与检验方案','plan']].map(([title,k])=>`<h4>${title}</h4><p>${cite(k==='comparison'&&a.rows?.length?a[k]?.split(/\nS\d+ .+?（命题第/)[0]:a[k])}</p>`).join('')}`:''}
      ${a?.verdict==='hold'&&a.nextTopic&&!a.template?`<h4>建议调整的方向</h4><p>${e(a.nextTopic)}</p>`:''}
      ${followup?`<h4>改题后重新检索 · 待核对</h4>${ranking(followup,[])}`:''}
      ${first?`<details><summary>查看首次审查与未解决的异议</summary><h4>${e(first.title)}</h4><p>${cite(first.comparison)}</p><p>${cite(first.gap)}</p><p>${cite(first.challenge)}</p><p>${cite(first.plan)}</p></details>`:''}
      ${read.length?`<h4>已精读的全文</h4>${read.map(({doi,origin,pages,count,key},i)=>`<div class="labRow">
        <div class="meta">S${i+1} · ${e(origin)} · ${pages} 页 · ${count} 条摘录</div>
        ${shelf.has(doi)&&key===shelf.get(doi).reading?.key?`<button class="paperTitle" data-lab="evidence:${e(doi)}">${e(lookup.get(doi)?.title)}</button>`:e(lookup.get(doi)?.title)+'（原版已移除）'}</div>`).join('')}`:''}
      ${terms?.length?`<h4>检索词</h4><p>${terms.map(e).join(' · ')}</p>`:''}
      ${nearby.length&&!searchLog?`<details><summary>待核查题录 · 未作为全文证据</summary>${related(nearby)}</details>`:''}</div>`
  }
  const related=dois=>dois.map(doi=>lookup.get(doi)).filter(Boolean).map(p=>`<div class="labRow"><div class="meta">${journalTag(p.journal)} ${p.date.slice(0,4)}</div><button class="paperTitle" data-do="open:${e(p.doi)}">${e(p.title)}</button></div>`).join('')
  function report(){
    const j=state
    const line=`<ol class="progressTrack">${phases.map((t,i)=>`<li class="${!j?'':i<j.step||j.status==='done'?'complete':i===j.step?'present':''}"><span>${j&&(i<j.step||j.status==='done')?icon('check',14):'0'+(i+1)}</span>${t}</li>`).join('')}</ol>`
    const exampleLink=ui.case4?`<button data-lab="case4" class="textLink">查看 V4 实测稿、证明对照与模拟图表 ${icon('arrow-right',15)}</button>`:''
    if(!j)return `<section class="flowIdle"><h3>研究流程</h3>${line}
      <p>从四刊 ${fmt(ui.papers.length)} 篇题录出发，扩查其他期刊、预印本和引用文献。至少两篇全文通过定理与证明核对后才写作。创新不足时自动改题再查一次。</p>
      ${exampleLink||(ui.caseReady?'<button data-lab="case" class="textLink">查看 V3 互助池实测稿与评改记录 '+icon('arrow-right',15)+'</button>':ui.example?'<button data-lab="example" class="textLink">查看单篇精读案例 '+icon('arrow-right',15)+'</button>':'')}</section>`
    const d=j.docId&&ui.getDoc(j.docId)
    const count=j.read.reduce((n,s)=>n+s.pages,0)
    const unread=j.matches.filter(doi=>!j.read.some(r=>r.doi===doi))
    return `<section class="flowLog panel">
      <div class="line"><h3>${({running:'正在研究',paused:'任务已暂停',hold:'待补充证据',done:'研究稿已完成'})[j.status]}</h3>
      ${running?button('stop','停止任务'):j.status==='paused'?button('resume','继续上次任务','btn sm primary'):''}</div>
      <p class="flowTopic">${e(j.topic)}</p>${j.history?.length?`<p class="retopic"><b>第 2 轮 · 调整后的问题</b>${e(j.direction)}</p>`:''}${line}
      <div class="flowMessage ${running?'inProgress':''}" role="status">${e(j.message||'准备开始…')}</div>
      <div class="flowMetrics">${j.matches.length} 条相关题录　${j.read.length} 篇精读 · ${count} 页　${j.calls} 次模型返回 · ${fmt(j.tokens)} tokens</div>
      ${d?`<div class="flowDraft"><h3>${e(d.title)}</h3><div class="actions">
        <a class="btn sm primary" href="#edit/${d.id}">${icon('file-text',16)} 查看稿件与版本</a>
        <button class="btn sm" data-do="quickPDF:${d.id}">${icon('download',15)} PDF</button>
        <button class="btn sm" data-do="quickTex:${d.id}">${icon('download',15)} LaTeX 源文件</button>
        ${d.study?.experiment?`<button class="btn sm" data-do="replicate:${d.id}">模拟代码与数据</button>`:''}</div></div>`:''}
      ${j.searchLog||j.history?.length||j.read.length||j.assessment?study({...j,nearby:unread.slice(0,15)}):''}
      ${j.skipped.length?`<details><summary>跳过的全文 · ${j.skipped.length}</summary>${j.skipped.map(s=>`<div class="labRow">${e(lookup.get(s.doi)?.title)}<br><small>${e(s.reason)}</small></div>`).join('')}</details>`:''}
      ${!running?exampleLink:''}
      ${unread.length>15?`<details><summary>更多相关题录 · ${unread.length-15}</summary>${related(unread.slice(15))}</details>`:''}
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
    const journal=handoff?handoff.get('journal'):state?.journal
    return `<div class="wrap inner studio autoPage">
      <div class="line pageHead"><div><h1>深度研究</h1></div>${ui.badge()}</div>
      <div class="flowTabs"><b>自动研究</b><a href="#research/manual">手动研究</a></div>
      <section class="autoHero">${sketch}<div class="autoCopy">
        <div class="folio">ACTUARIAL LAB &nbsp; / &nbsp; 04</div>
        <h2>从一个研究方向开始</h2>
        <p>扩查近邻论文，逐条核对证明，运行模拟并评改英文稿。</p>
      </div>
      <fieldset class="flowForm" id="flowForm" ${running?'disabled':''}>
        <textarea aria-label="研究方向" placeholder="输入研究方向，例如，尾部相依如何改变最优再保险自留额？" id="direction" maxlength="600" rows="2">${e(preset)}</textarea>
        <div class="flowControls"><details class="runSettings">
          <summary>${icon('settings-2',16)} <span id="flowSummary">每轮精读 ${limit} 篇 · 评改 ${rounds} 轮</span> ${icon('chevron-down',14)}</summary>
          <div class="flowOptions"><label>精读目标<select id="flowLimit">${options([2,3,4,5,6],limit,' 篇')}</select></label>
          <label>最多评改<select id="flowRounds">${options([1,2,3],rounds,' 轮')}</select></label>
          <label>期刊风格<select id="flowJournal"><option value="">自动匹配</option>${options(Object.keys(journals),journal)}</select></label></div>
        </details>
        <button type="button" class="btn primary" id="flowStart" data-flow="start">${local?'开始自动研究':'转到本机研究'} ${icon('arrow-right',17)}</button></div>
      </fieldset>
      <div class="suggestionsRow">试试${examples.map((t,i)=>button('idea'+i,t,'tryIdea')).join('')}</div>
      </section>
      <div class="flowNotice">${icon('shield-check',17)}<div>${!local?`先双击 Mac 项目内的 ActuarialLab.command。转到本机后再启动任务，方向不会提交到 GitHub。<a class="textLink" href="https://github.com/fhw0914/ActuarialPaperLab#readme" target="_blank" rel="noopener noreferrer">启动说明</a>`:!ready()?'<button class="textLink" data-lab="check">请用 ChatGPT 登录 Codex 后重新检测</button>':'OpenAlex 和 Crossref 会收到检索词或 DOI。方向、所读原文与稿件发送至 OpenAI，使用本机 ChatGPT 额度。模拟在本机运行，请保持此页开启。'}</div></div>
      <div id="flowResult">${report()}</div></div>`
  }
  document.addEventListener('click',event=>{
    const command=event.target.closest('[data-flow]')?.dataset.flow
    if(!command)return
    if(command==='stop')return ui.stop()
    if(running)return
    if(command.startsWith('idea'))return editTopic(examples[Number(command.slice(4))])
    start(command==='resume').catch(err=>ui.toast(err.message))
  })
  document.addEventListener('change',ev=>{
    if(ev.target.closest('.flowOptions'))$('#flowSummary').textContent='每轮精读 '+$('#flowLimit').value+' 篇 · 评改 '+$('#flowRounds').value+' 轮'
  })
  return {render,study,forget:id=>{
    if(state?.docId===id){state=null;localStorage.removeItem(key)}
  }}
}
