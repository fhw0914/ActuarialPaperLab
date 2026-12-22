import {deepenIdeas,ideasFromReadings} from './ideation.js'
import {findTopicSources} from './topic-sources.js'
import {readTopics,isCurrentReading} from './topic-reading.js'
import {assessTopics} from './topic-ranking.js'

const unique=rows=>[...new Set(rows.filter(Boolean))]
export function outdated(report,shelf){
  return !!report?.fullText&&!report.sample&&report.fullText.read.some(r=>!isCurrentReading(shelf,r.doi,r.key))
}
export function asUnverified(report){
  return {...report,summary:'精读文件已删除或替换。请重新核对全文后再比较分数。',warnings:[],stale:true,
    records:report.records.map(r=>r.scope==='full'?{paper:r.paper,reason:'原文版本待重新核实',scope:'title'}:r),
    ideas:report.ideas.map(x=>({...x,evaluation:null,pendingReason:'原文版本已变化。'})).sort((a,b)=>a.originalIndex-b.originalIndex)}
}

// Keep the bibliography, verified readings and each rating separate. An
// interrupted run can continue from the last usable shortlist and PDF batches.
export async function fullExploration(input,engine={}) {
  const {topic='',excerpt='',refs=[],limit=3,initial,preview,ask,signal,check=()=>{},progress=()=>{},
    checkpoint=()=>{},shelf,register,literature}=input
  if(!Number.isInteger(limit)||limit<2||limit>12)throw new Error('请选择精读 2–12 篇全文。')
  const step=(stage,message)=>{check();progress(message,stage)}
  const propose=engine.propose||deepenIdeas
  const expand=engine.expand||findTopicSources
  const read=engine.read||readTopics
  const rank=engine.rank||assessTopics
  step(1,'分析研究问题，检索相关文献…')
  const draft=initial||await propose({...input,initial:preview,literature:(terms,dois)=>literature(terms,dois,signal),
    progress:text=>step(1,text)})
  check()
  register(draft.records.map(r=>r.paper).filter(p=>p.journal==='EXT'))
  checkpoint(draft)
  step(2,'在相关文献中查找公开全文和本机副本…')
  let deferred=false
  let pool=await expand({...input,initial:draft,onDeferred:()=>{deferred=true},progress:text=>step(2,text)})
  check()
  checkpoint(pool)
  step(3,'逐篇精读并核对每一页的原文证据…')
  // A listed OA link may no longer deliver a usable PDF. Once, only when
  // the first pass found enough links without expansion, seek replacements.
  const refill=deferred?async failed=>{
    step(3,'部分全文未通过核验，正在查找可替代的相关论文…')
    pool=await expand({...input,initial:pool,failed,progress:text=>step(3,text)})
    check()
    checkpoint(pool)
    return pool.records
  }:null
  const {sources,skipped,warnings}=await read({...input,initial:pool,refill,progress:text=>step(3,text)})
  check()
  const assertCurrent=()=>{
    check()
    if(sources.some(({paper,reading})=>!isCurrentReading(shelf,paper.doi,reading.key)))
      throw new Error('原文或精读证据已变化，请重新精读。')
  }
  assertCurrent()
  const fullText={limit,skipped,read:sources.map(({paper,reading,origin,reused})=>({
    doi:paper.doi,key:reading.key,origin,reused:!!reused,pages:reading.pageCount,count:reading.evidence.length
  }))}
  const byId=new Map(sources.map(s=>[s.paper.doi,s]))
  const records=pool.records.map(r=>byId.has(r.paper.doi)?
    {...r,scope:'full',note:byId.get(r.paper.doi).reading.summary}:r)
  for(const {paper,reading} of sources)if(!records.some(r=>r.paper.doi===paper.doi))
    records.push({paper,scope:'full',note:reading.summary,reason:'补充核对的全文'})
  let ideas=pool.ideas
  let summary=pool.summary
  const notices=[...(pool.warnings||[]).map(s=>'初筛 · '+s),...(warnings||[])]
  if(sources.length>=2&&!ideas.length){
    step(4,'初筛未形成具体方向，正在从已核验的全文中重新提炼研究问题…')
    const proposed=await (engine.reconsider||ideasFromReadings)({topic,excerpt,sources,ask})
    assertCurrent()
    ideas=proposed.ideas
    summary=proposed.summary
  }
  const pending=reason=>ideas.map((idea,originalIndex)=>({...idea,originalIndex,evaluation:null,pendingReason:reason}))
  const make=(extra={})=>({...pool,records,fullText,summary,ideas:pending('尚未完成评估。'),warnings:unique(notices),...extra})
  if(sources.length<2){
    const reason='已核实 '+sources.length+' 篇全文。至少需要两篇直接相关的全文才能评分，请补充 PDF 或调整检索范围。'
    return make({summary:reason,ideas:pending(reason)})
  }
  if(!ideas.length)return make({summary:summary||'现有全文还不足以提出可验证的选题。请补充研究假设或参照论文。'})
  checkpoint(make())
  step(4,'对照原文，评估理论创新、研究难度与发表潜力…')
  const assessed=await rank({topic,initial:{...pool,ideas,records,summary},sources:sources.map(s=>({...s,pages:shelf.get(s.paper.doi).pages})),
    ask,check:assertCurrent,progress:text=>step(4,text)})
  assertCurrent()
  notices.push(...(assessed.warnings||[]))
  if(sources.length<limit)notices.push('精读目标 '+limit+' 篇，实际核验 '+sources.length+' 篇。以下判断限于已核实全文。')
  return make({summary:assessed.summary,ideas:assessed.ideas})
}
