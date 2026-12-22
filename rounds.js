// Cross-round comparisons use only frozen manuscript versions. A decision on
// an earlier draft must not be shown as a decision on later edits.
import {checkLabels,verdicts,roundJournals} from './panel.js'
import {criteria} from './criteria.js'
import {manuscriptStats} from './journal.js'
const escapeHtml=s=>String(s??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function roundAudit(doc,index){
  const r=doc.panel?.[index]
  const body=doc.versions?.[r?.version]?.body
  if(typeof body!=='string')return null
  const prior=doc.panel[index-1],prev=doc.versions[prior?.version]?.body
  const seats=roundJournals(r).map(journal=>{
    const cur=r.reviews.find(v=>v.journal===journal)
    const old=prior?.reviews.find(v=>v.journal===journal)
    const issues=cur?.issues||[]
    const major=issues.filter(i=>i.severity==='major').length
    const changes=[]
    if(cur&&old&&r.rubricVersion===1&&prior.rubricVersion===1){
      for(const {id,label} of criteria){
        const from=old.checks?.find(k=>k.id===id),to=cur.checks?.find(k=>k.id===id)
        if(from&&to&&from.status!==to.status)
          changes.push({label,previous:checkLabels[from.status],next:checkLabels[to.status],before:from.note,after:to.note})
      }
    }
    const attempts=r.attempts?.filter(a=>a.journal===journal)||[]
    const counts=attempts.filter(a=>Number.isSafeInteger(a.input)&&Number.isSafeInteger(a.output))
    const usage=counts.reduce((sum,a)=>sum+a.input+a.output,0)
    return {journal,changes,old:verdicts[old?.decision],decision:verdicts[cur?.decision],
      major,minor:issues.length-major,attempts:attempts.length,tokens:counts.length?usage.toLocaleString('en-US')+(counts.length===attempts.length?'':'*'):'—'}
  })
  const stat=manuscriptStats(body),earlier=typeof prev==='string'?manuscriptStats(prev):null
  const removed=earlier?earlier.ids.filter(doi=>!stat.ids.includes(doi)):[]
  const added=earlier?stat.ids.filter(doi=>!earlier.ids.includes(doi)):[]
  return {seats,stat,removed,added,same:doc.body===body,prior:prior?.version,
    repeated:body===prev,changedInputs:!!prior&&(prior.focus!==r.focus||prior.evidenceHash!==r.evidenceHash)}
}
export function roundDisplay(doc,index){
  const a=roundAudit(doc,index)
  if(!a)return ''
  const {seats,stat,added,removed,same,prior,repeated,changedInputs}=a
  const e=escapeHtml, changes=seats.flatMap(s=>s.changes.map(c=>({...c,journal:s.journal})))
  const earlier=Number.isInteger(prior)
  const missing=seats.filter(s=>!s.decision).map(s=>s.journal)
  return `<section class="roundAudit">
    <h3>本轮送审记录</h3>
    <p>约 ${stat.count.toLocaleString('en-US')} 个英文词 · 书目 ${stat.ids.length} 个 DOI${earlier?' · 对照上一轮 V'+(prior+1):''}</p>
    ${same?'':'<p class="roundFlag">当前正文与送审稿有差异。以下判断只适用于送审时保存的版本。</p>'}
    ${repeated?'<p>两轮原文相同，意见差异不能归因于改稿。</p>':''}
    ${changedInputs?'<p>两轮附加材料或审稿重点可能有变化。</p>':''}
    ${removed.length||added.length?`<details><summary>书目变动 · 新增 ${added.length} · 移除 ${removed.length}</summary>
      ${[...added.map(x=>'新增 '+x),...removed.map(x=>'移除 '+x)].map(x=>'<p>'+e(x)+'</p>').join('')}</details>`:''}
    <div class="roundScroll"><table aria-label="本轮模拟决定与意见数量"><thead><tr><th>期刊</th>${earlier?'<th>上轮</th>':''}<th>本轮</th><th>主要</th><th>次要</th><th>tokens</th></tr></thead><tbody>
    ${seats.map(s=>`<tr><th scope="row">${e(s.journal)}</th>${earlier?'<td>'+e(s.old||'—')+'</td>':''}<td>${e(s.decision||'待完成')}</td><td>${s.decision?s.major:'—'}</td><td>${s.decision?s.minor:'—'}</td><td>${s.tokens}</td></tr>`).join('')}
    </tbody></table></div>
    ${missing.length?'<p>待完成　'+missing.map(e).join('、')+'</p>':''}
    <small>用量含重试。横线表示没有记录，星号表示记录不全。</small>
    ${changes.length?`<details class="changeList"><summary>查看六项标准中发生变化的判断 · ${changes.length} 处</summary>
      <p>仅比较同一模拟席位的相邻两轮。判断变化仍需对照正文，不能据此认定问题已解决。</p>
      ${changes.map(c=>`<article><strong>${e(c.journal)} · ${e(c.label)}　${e(c.previous)} → ${e(c.next)}</strong><p>上轮　${e(c.before)}</p><p>本轮　${e(c.after)}</p></article>`).join('')}</details>`:''}
  </section>`
}
