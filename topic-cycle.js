import {fullExploration,outdated} from './topic-flow.js'
import {reviseTopics,challengeTopics} from './topic-innovation.js'
import {isCurrentReading} from './topic-reading.js'
import {journals} from './library.js'

const unique=a=>[...new Set(a.filter(Boolean))]
const merge=(a,b,key)=>[...new Map([...a,...b].map(v=>[v[key],v])).values()]
const bibliography=(a,b)=>[...new Map([...a,...b].map(v=>[v.paper.doi,v])).values()]
const thresholds=v=>v?.innovation?.score>=4&&v?.potential?.score>=4
const normalize=s=>String(s||'').toLowerCase().replace(/[^\p{L}\d]/gu,'')

function verifiedSources(report,io){
  const ids=report.fullText.read.map(r=>r.doi)
  if(unique(ids).length!==ids.length)throw Error('本轮全文存在重复或无效 DOI，请重新核对。')
  return report.fullText.read.map(({doi,key,origin})=>{
    const paper=io.lookup.get(doi)
    if(!paper||!isCurrentReading(io.shelf,doi,key))throw Error('原文或定位已经变化，请重新核对全文。')
    const {reading,pages}=io.shelf.get(doi)
    return {paper,origin,pages,reading}
  })
}
function grounded(items,sources){
  return Array.isArray(items)&&new Set(items.map(e=>e.doi)).size>=2&&items.every(e=>{
    const source=sources.find(s=>e.doi===s.paper.doi&&e.key===s.reading.key)
    return source&&source.reading.evidence.some(a=>a.page===e.page&&a.start===e.start&&a.end===e.end&&a.quote===e.quote)
  })
}
function eligible(report,sources,audit){
  const venues=new Set(sources.map(s=>s.paper.journal).filter(j=>Object.hasOwn(journals,j)))
  if(venues.size<2||sources.length<6)return []
  return report.ideas.flatMap(({evaluation:v},i)=>{
    const checks=audit.filter(a=>a.index===i)
    const a=checks[0]
    return thresholds(v)&&grounded(v.evidence,sources)&&checks.length===1&&a.verdict==='pass'&&
      a.claim?.trim()&&a.falsifier?.trim()&&grounded(a.evidence,sources)?[i]:[]
  })
}
function rescreen(report){
  const terms=unique([...(report.terms||[]).slice(2),...(report.terms||[]).slice(0,2)])
  return {summary:'保留候选问题，补充全文后独立复评。',records:report.records,terms,
    ideas:report.ideas.map(({title,question,delta,baseline,method,risk,test,dois})=>({title,question,delta,baseline,method,risk,test,dois})),
    warnings:[],total:report.records.length}
}
const titleOf=ideas=>ideas.map(s=>s.title).join('、')
const unionText=(old,next)=>{
  const read=merge(old?.read||[],next.read,'doi'),done=new Set(read.map(x=>x.doi))
  return {...next,read,skipped:merge(old?.skipped||[],next.skipped,'doi').filter(s=>!done.has(s.doi))}
}
function activeWindow(previous,all,refs){
  // Hold on to the strongest competitors and reserve two of the twelve
  // comparison slots for new editions. Historical reports keep their own keys.
  const linked=previous?.ideas.flatMap(item=>item.evaluation?.evidence?.map(e=>e.doi)||[])||[]
  return unique([...refs,...linked,...all.slice().reverse()]).filter(d=>all.includes(d)).slice(0,10)
}

export async function exploreRounds(input,engine={}){
  const {topic='',refs=[],limit=6,batch=0,prior=null,check=()=>{},progress=()=>{},onRound=()=>{},
    checkpoint=()=>{},signal}=input
  if(![6,8,10,12].includes(limit)||![0,1,3,5].includes(batch))throw Error('多轮探索设置无效。')
  if(prior&&(prior.sample||prior.stale||!prior.exploration?.rounds?.length||outdated(prior,input.shelf)))throw Error('旧版精读依据不可用，请重新开始。')
  if(prior&&prior.exploration.topic!==topic)throw Error('研究问题已变化，请重新开始。')
  const run=engine.run||fullExploration,revise=engine.revise||reviseTopics,audit=engine.audit||challengeTopics
  let current=prior
  const guard=()=>{
    if(signal?.aborted)throw new DOMException('已停止探索。','AbortError')
    check()
  }
  const assertPrevious=()=>{
    guard()
    if(outdated(current,input.shelf))throw Error('之前核验的某篇论文已更换，请重新开始。')
  }
  const history=[...(prior?.exploration.rounds||[])]
  const start=history.length
  for(;;){
    assertPrevious()
    const n=history.length+1,last=history.at(-1)
    const step=(s,stage=1)=>{guard();progress('第 '+n+' 轮 · '+s,stage,n)}
    const all=current?.fullText.read.map(x=>x.doi)||[]
    const seen=activeWindow(last,all,refs)
    const target=Math.min(12,Math.max(limit,seen.length+(last?.qualified.length?4:2)))
    let initial=input.initial,mode='initial'
    if(last){
      const previous={...last,records:current.records}
      const sources=verifiedSources(previous,input)
      const keep=last.qualified||[]
      if(!last.ideas.length||sources.length<6||last.audit.some(a=>a.verdict==='pass')&&(n===2||keep.length===last.ideas.length)){
        mode='verify'
        initial=rescreen(previous)
      }else{
        mode='revise'
        step('依据上轮最接近的已有结果，寻找不同的机制、约束与可证命题…')
        const retry=previous.ideas.map((_,i)=>i).filter(i=>!keep.includes(i))
        const focus={...previous,ideas:retry.map(i=>previous.ideas[i]),
          audit:previous.audit.filter(a=>retry.includes(a.index)).map(a=>({...a,index:retry.indexOf(a.index)}))}
        initial=await revise({topic,report:focus,sources,history:history.slice(0,-1),ask:input.ask,check:guard,progress:step})
        assertPrevious()
        const past=new Set(history.flatMap(r=>r.ideas.map(x=>normalize(x.question))))
        const changed=initial.ideas.filter(x=>!past.has(normalize(x.question)))
        if(!changed.length){
          return {...current,exploration:{...current.exploration,status:'exhausted',reason:'改题未形成新的研究问题，已暂停。请补充限制条件或另一篇参照论文。'}}
        }
        const retained=rescreen(previous).ideas.filter((_,i)=>keep.includes(i)).slice(0,2)
        initial={...initial,ideas:[...retained,...changed].slice(0,4),summary:
          (retained.length?'保留 '+retained.length+' 个通过核查的问题，重新设计其余方向。':'')+initial.summary}
      }
      initial={...initial,records:current.records,warnings:initial.warnings||[]}
    }
    const focus=last?topic.slice(0,650)+'\n本轮核对 '+titleOf(initial.ideas).slice(0,430):topic
    const notes=last?[mode==='verify'?'保留原问题，扩大对照范围。':initial.summary]:[]
    const report=await run({...input,topic:focus,initial,seen,limit:target,diversified:true,
      failed:new Set(all.filter(d=>!seen.includes(d))),progress:step,check:guard,
      checkpoint:value=>{guard();if(!last)checkpoint(value)}})
    assertPrevious()
    const sources=verifiedSources(report,input)
    const added=sources.map(s=>s.paper.doi).filter(d=>!all.includes(d))
    const enough=sources.length>=6
    let checks=[]
    if(enough&&report.ideas.some(x=>thresholds(x.evaluation))){
      step('独立复核等价结论、证明障碍和反例…',4)
      checks=await audit({topic,report,sources,ask:input.ask,check:guard,progress:t=>step(t,4)})
      assertPrevious()
      verifiedSources(report,input)
    }
    // No score targeting. Require a separate expanded search, a genuinely new
    // comparison, and independent support for the same version of each paper.
    const qualified=n>1&&added.length?eligible(report,sources,checks):[]
    if(!enough)notes.push('本轮核验不足六篇，不能进入推荐名单。')
    else if(!report.ideas.some(x=>thresholds(x.evaluation)))notes.push('没有候选同时达到理论创新和发表潜力两项门槛。')
    else if(n===1&&checks.some(a=>a.verdict==='pass'))notes.push('初评较强，仍需扩展全文复核。')
    else if(!qualified.length)notes.push('独立复核或新增证据不足，不能仅凭分数推荐。')
    if(!added.length)notes.push('未核实新的全文，不把重复阅读计作扩检。')
    const round={round:n,mode,topic:last?titleOf(initial.ideas)||topic:topic,summary:report.summary,terms:report.terms,
      ideas:report.ideas,fullText:report.fullText,added,audit:checks,qualified,notes}
    const records=bibliography(current?.records||[],report.records)
    const fullText=unionText(current?.fullText,report.fullText)
    const noMore=!sources.length||(!added.length&&(!enough||!last?.added.length))||(!report.ideas.length&&!!last&&!last.ideas.length)
    const paused=batch>0&&n-start>=batch
    const status=qualified.length?'passed':noMore?'exhausted':'paused'
    const reason=qualified.length?'有 '+qualified.length+' 个方向达到本轮推荐标准，仍需正式证明与进一步查新。':
      noMore?'新证据不足，已暂停。可补充有权使用的 PDF 或调整研究范围。':
      '暂未达到推荐标准，可继续扩检和调整选题。'
    history.push(round)
    const summary=qualified.length?'优先考虑《'+round.ideas[qualified[0]].title+'》。'+round.ideas[qualified[0]].evaluation.recommendation:
      '当前没有通过全部核查的选题。'+notes.at(-1)
    current={...report,summary,records,fullText,total:records.length,
      exploration:{status,reason,rounds:history.slice(),limit,topic}}
    assertPrevious()
    await onRound(current)
    assertPrevious()
    if(qualified.length||noMore||paused)return current
  }
}
