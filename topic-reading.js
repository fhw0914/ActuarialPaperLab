// A comparison shortlist is not a reading. Only the registered DOI and pages
// on the local shelf can supply a source, never a title, summary or OA URL.
import {anchorDois} from './frontier.js'
import {journals} from './library.js'
import {validSource} from './pipeline.js'
import {readPaper} from './research.js'

const idOf=value=>anchorDois([value])[0]
const titleKey=s=>typeof s==='string'?s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\d]/gu,''):''
const samePages=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((s,i)=>s===b[i])
const identity=(item,doi)=>!!item&&(!item.doi||item.doi===doi)&&(!item.paper?.doi||item.paper.doi===doi)
const metadata=({title,doi,authors,date,journal,venue})=>({title,doi,authors,date,journal,venue})

export function isCurrentReading(shelf,doi,key){
  const item=shelf?.get(doi)
  return !!(doi&&typeof key==='string'&&key.trim()&&identity(item,doi)&&
    item.reading?.key===key&&validSource(item,{doi}))
}

// Explicit references are separate from model-selected challengers. Keep
// them even if the new search vocabulary misses their title, but a metadata
// match alone cannot override the relevance screen.
export function verifiedTopicReferences(refs,lookup,shelf,records,excluded){
  return anchorDois(refs).filter(d=>{
    const p=lookup.get(d),item=shelf.get(d)
    if(excluded?.has(d)||p?.doi!==d||!titleKey(p.title)||
       (records.has(d)&&titleKey(records.get(d).title)!==titleKey(p.title))||
       (item?.paper?.title&&titleKey(item.paper.title)!==titleKey(p.title)))return false
    return isCurrentReading(shelf,d,item?.reading?.key)
  })
}

// Preserve the comparison order within each tier. A failed download must not
// count towards coverage, so recompute which direction needs evidence next.
function choose(pending,preferred,groups,done){
  const selected=preferred.find(d=>pending.has(d))
  if(selected)return selected
  const counts=groups.map(group=>done.filter(d=>group.has(d)).length)
  let best,minimum=Infinity
  for(const doi of pending){
    best??=doi
    for(const [i,group] of groups.entries()){
      if(group.has(doi)&&counts[i]<minimum){best=doi;minimum=counts[i]}
    }
  }
  // A screened paper without a direct link is a fallback only. No arbitrary
  // paper from the wider catalogue or local shelf is brought into this task.
  return best
}

// Recompute coverage after each successful verification. No slot is
// reserved for a journal if its candidates failed or were screened out.
function chooseChallenge(pending,prior,records,sources){
  for(const d of prior)if(pending.has(d))return d
  const covered=new Set(sources.map(s=>s.paper.journal))
  for(const d of pending){
    const j=records.get(d)?.journal
    if(Object.hasOwn(journals,j)&&!covered.has(j))return d
  }
  return pending.values().next().value
}

const accountFailure=error=>error?.name==='AbortError'||
  /本机服务|解析器|账号|额度|登录|已停止|已取消|\b(?:quota|login|cancelled|aborted|rate limit)\b/i.test(error?.message||'')

export async function readTopics({initial,refs=[],limit=3,lookup,oa={},shelf,update,retrieve,refill,failed,
  ask,signal,check=()=>{},progress=()=>{},diversified=false,seen=[]}){
  const guard=()=>{
    if(signal?.aborted)throw new DOMException('已停止本次精读。','AbortError')
    check()
  }
  const report=line=>{guard();progress(line);guard()}
  guard()
  if(!Number.isInteger(limit)||limit<2||limit>12)throw new Error('每轮精读目标应为 2–12 篇。')
  if(!Array.isArray(initial?.records)||!Array.isArray(initial?.ideas))throw new Error('请先完成选题比较。')
  const preferred=anchorDois(refs)
  const records=new Map()
  for(const r of initial.records){
    const doi=idOf(r?.paper?.doi)
    if(doi&&!records.has(doi))records.set(doi,r.paper)
  }
  const prior=new Set(diversified?seen.map(idOf).filter(Boolean):[])
  const pinned=diversified?verifiedTopicReferences(preferred,lookup,shelf,records,failed):[]
  const priority=new Set([...prior,...pinned])
  // A fresh comparison need not repeat a past bibliography. Reuse only a
  // named, still-verified copy; never open an unrelated item on the shelf.
  for(const d of priority){
    const p=lookup.get(d)
    if(!records.has(d)&&p&&isCurrentReading(shelf,d,shelf.get(d)?.reading?.key))records.set(d,p)
  }
  const groups=initial.ideas.map(idea=>new Set((idea.dois||[]).map(idOf).filter(Boolean)))
  const current=Array.isArray(initial.sourceOrder)?initial.sourceOrder.map(idOf):[...preferred,...records.keys()]
  const pending=diversified?new Set([...priority,...current.filter(d=>records.has(d)&&!failed?.has(d))]):new Set([...preferred,...records.keys()])
  // The normal refill returns unranked catalogue rows. Each diversified
  // round has already queried both sources and excluded unselected leads.
  if(diversified)refill=null
  const sources=[],skipped=[],warnings=[]
  const maxRequests=8*limit,maxDownloads=limit+4
  let requests=0,downloads=0
  const skip=(doi,reason)=>skipped.push({doi,reason})
  const budgetNote='已达到本轮 '+maxRequests+' 次精读请求上限，已核验的分段会保留。'
  const downloadNote='已达到本轮 '+maxDownloads+' 次公开全文获取上限。'

  while((pending.size||refill)&&sources.length<limit){
    guard()
    if(!pending.size){
      if(downloads>=maxDownloads||requests>=maxRequests||!skipped.length)break
      const more=await refill(new Set(skipped.map(r=>r.doi)))
      guard()
      refill=null
      for(const {paper} of more){
        const id=idOf(paper?.doi)
        if(id&&!records.has(id)){records.set(id,paper);pending.add(id)}
      }
      if(!pending.size)break
    }
    const doi=diversified?chooseChallenge(pending,priority,records,sources):
      choose(pending,preferred,groups,sources.map(s=>s.paper.doi))
    pending.delete(doi)
    const record=records.get(doi),entry=lookup.get(doi)
    if(!record||!entry||entry.doi!==doi||!titleKey(entry.title)||titleKey(entry.title)!==titleKey(record.title)){
      skip(doi,'题录或 DOI 与本轮比较不一致，请重新选择。')
      continue
    }
    const paper=metadata(entry)
    if(priority.has(doi)&&!validSource(shelf.get(doi),paper)){
      skip(doi,'既往全文或证据已缺失，未作为本轮新增论文。')
      continue
    }
    if(sources.some(s=>titleKey(s.paper.title)===titleKey(paper.title))){
      skip(doi,'同名论文已有精读记录，请核对是否为另一版。')
      continue
    }
    const say=msg=>report('精读 '+(sources.length+1)+' / '+limit+' · '+msg+' · '+paper.title)
    if(!shelf.has(doi)){
      if(!oa[doi]?.url){skip(doi,'未取得全文，请在手动研究中导入有权使用的全文。');continue}
      if(downloads>=maxDownloads||requests>=maxRequests){
        const reason=requests>=maxRequests?budgetNote:downloadNote
        skip(doi,reason);warnings.push(reason);continue
      }
      say('获取公开全文')
      downloads++
      try{await retrieve(doi,signal)}
      catch(error){
        guard()
        if(accountFailure(error))throw error
        skip(doi,error.message||'未能取得公开全文。')
        continue
      }
      guard()
    }
    let item=shelf.get(doi)
    if(!identity(item,doi)||!Array.isArray(item.pages)||!item.pages.length||
       (item.paper?.title&&titleKey(item.paper.title)!==titleKey(paper.title))){
      skip(doi,'本机未找到对应题录的完整页面，请核对原件。')
      continue
    }
    const pages=item.pages.slice()
    if(sources.some(s=>samePages(shelf.get(s.paper.doi)?.pages,pages))){
      skip(doi,'全文与已读论文相同，未重复计入。')
      continue
    }
    // The task shares this shelf with manual reading and the writing pipeline.
    // Do not write a late result into a replacement file.
    function current(){
      guard()
      if(shelf.get(doi)!==item||!samePages(item.pages,pages))
        throw new Error('精读期间原文已被删除或替换，已停止。请重新核对全文。')
    }
    async function save(patch){
      current()
      const {reading,readingCheckpoint,...base}=item
      await update(doi,{...base,...patch})
      item=shelf.get(doi)
      guard()
      if(!identity(item,doi)||!samePages(item.pages,pages)||
         (patch.reading&&item.reading?.key!==patch.reading.key)||
         (patch.readingCheckpoint&&item.readingCheckpoint?.signature!==patch.readingCheckpoint.signature))
        throw new Error('本轮精读记录未能保存或已被替换，请检查本机全文。')
    }
    const before=requests
    if(validSource(item,paper)){
      if(!isCurrentReading(shelf,doi,item.reading.key))
        await save({reading:{...item.reading,key:crypto.randomUUID()}})
    }else{
      // Only errors from parsing or matching a returned answer are per-paper
      // failures. Transport, cancellation and checkpoint errors stop the run.
      let reading,fatal=false
      const request=async prompt=>{
        current()
        if(requests>=maxRequests)throw new Error(budgetNote)
        requests++
        try{
          const reply=await ask('read')(prompt)
          current()
          return reply
        }catch(error){fatal=true;throw error}
      }
      try{
        reading=await readPaper(paper,pages,request,(n,total)=>{
          current()
          say(pages.length+' 页，已核验 '+n+' / '+total+' 段')
        },{
          retries:1,checkpoint:item.readingCheckpoint,
          async onPart(readingCheckpoint){
            try{await save({readingCheckpoint})}
            catch(error){fatal=true;throw error}
          }
        })
        current()
        if(!validSource({pages,reading},paper))throw new Error('原文证据未覆盖全部页面。')
      }catch(error){
        current()
        if(fatal||accountFailure(error))throw error
        if(error.message===budgetNote)warnings.push(budgetNote)
        skip(doi,error.message||'全文证据核验未通过。')
        continue
      }
      await save({reading:{...reading,key:crypto.randomUUID()}})
    }
    current()
    const reused=requests===before
    // Keep the original version key and excerpts even if a subsequent
    // operation mutates a shelf entry while another article is being read.
    sources.push({paper,reading:structuredClone(item.reading),origin:item.origin||'本机全文',reused})
    report('已核验 '+sources.length+' / '+limit+' 篇全文'+(reused?' · 复用已读证据':''))
  }
  for(const doi of preferred)if(pending.has(doi))skip(doi,'本轮已达到精读目标，尚未核验此参照。')
  guard()
  if(sources.some(s=>!isCurrentReading(shelf,s.paper.doi,s.reading.key)))
    throw new Error('已精读的原文或证据发生变化，请重新核对。')
  const missing=groups.map((g,i)=>sources.some(s=>g.has(s.paper.doi))?null:i+1).filter(Boolean)
  if(missing.length)warnings.push('方向 '+missing.join('、')+' 暂无直接关联的已核验全文，请保留待核实标记。')
  if(sources.length<limit)warnings.push('本轮核验通过 '+sources.length+' 篇全文，未达到 '+limit+' 篇目标。题录和摘要不能替代全文证据。')
  const freshCount=sources.filter(s=>!prior.has(s.paper.doi)).length
  return {sources,skipped,warnings:[...new Set(warnings)],...(diversified?{freshCount}:{})}
}
