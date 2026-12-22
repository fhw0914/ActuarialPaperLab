// Research stops at an evidence report by default. Checkpoints retain DOI
// identifiers and short locators. Manuscripts live in the versioned store.
import {challenge,nextQuestion,rollForward,innovationReport} from './evolution.js'
import {anchorDois,broaden,register,adjust} from './frontier.js'
import {scrutinize} from './theorem.js'
import {planExperiment} from './numerical.js'
import {discover} from './discovery.js'
import {prepareLiterature,labelReferences} from './journal.js'
import {assess, manuscript, writePaper, readPaper} from './research.js'

export const phases=['扩展检索','全文精读','理论评估','理论推导','算例与写作','逐轮评改','导出稿件']
// The original objections follow a manual adjustment only with explicit
// selection. A new search never inherits a verdict, source IDs or a draft.
export function priorObjection(project){
  if(!project||project.status!=='hold')return null
  const challenge=[project.critique?.reason,project.critique?.counterexample,project.assessment?.challenge]
    .filter(x=>typeof x==='string'&&x.trim()).join('\n').slice(0,750)
  if(!challenge)return null
  return {id:project.id,topic:project.direction||project.topic,challenge}
}
function selection({anchors,ideaTitle}){
  const ids=anchorDois(anchors)
  return {...(ids.length?{anchors:ids}:{}),
    ...(typeof ideaTitle==='string'&&ideaTitle.trim()?{ideaTitle:ideaTitle.trim()}:{})}
}
export function createJob(topic,limit=3,rounds=0,journal='',cycles=0,{stopAfterAssessment=true,numerical=false,anchors,ideaTitle}={}){
  topic=topic.trim()
  if(!topic||topic.length>600)throw new Error('请输入研究方向，最多 600 字。')
  if(![0,3,5,10].includes(cycles)||![2,3,4,5,6].includes(limit)||![0,1,2,3].includes(rounds)||!['','ASTIN','IME','NAAJ','SAJ'].includes(journal)||
    typeof stopAfterAssessment!=='boolean'||typeof numerical!=='boolean')
    throw new Error('请检查研究设置。')
  return {id:crypto.randomUUID(),topic,limit,rounds,journal,...selection({anchors,ideaTitle}),when:Date.now(),step:0,status:'running',
    version:7,stopAfterAssessment,numerical,cycles,history:[],direction:topic,external:[],terms:[],matches:[],candidates:[],read:[],skipped:[],calls:0,tokens:0,completed:0}
}
export function continueToDraft(job){
  if(job?.version!==7||job.status!=='assessed'||!job.innovation?.canDraft||job.docId)
    throw new Error('当前报告尚不能进入写作，请先核对理论评估与全文依据。')
  job.stopAfterAssessment=false
  job.status='running'
  return job
}
const defaults={challenge,discover,scrutinize,assess,manuscript,writePaper,readPaper}
const titleOf=body=>body.split('\n')[0].replace(/^#+\s*/,'').slice(0,140)
const metadata=({title,journal,authors,date,doi,venue})=>({title,journal,authors,date,doi,venue})
const asSource=(item,p)=>({reading:item.reading,pages:item.pages,paper:{...metadata(p),version:item.origin}})
export function validSource(item,p){
  const r=item?.reading
  return r?.doi===p.doi&&Array.isArray(item.pages)&&r.pageCount===item.pages.length&&
    Array.isArray(r.evidence)&&r.evidence.length>0&&
    new Set(r.evidence.map(e=>e?.page)).size===r.pageCount&&
    r.evidence.every(e=>Number.isInteger(e?.page)&&e.page>=1&&e.page<=r.pageCount&&
      typeof item.pages[e.page-1]==='string'&&
      typeof e.quote==='string'&&e.quote.trim()&&Number.isInteger(e.start)&&e.start>=0&&
      Number.isInteger(e.end)&&e.end>e.start&&e.end<=item.pages[e.page-1].length&&
      item.pages[e.page-1].slice(e.start,e.end)===e.quote)
}
export async function runPipeline(job,io,engine=defaults){
  const {papers,oa,shelf,ask,check,save}=io
  const index=new Map(papers.map(p=>[p.doi,p]))
  const step=(n,message)=>{
    check();job.step=n;job.message=message;save(job)
  }
  const hold=reason=>{job.status='hold';step(job.step,reason);return job}
  const call=stage=>async prompt=>{
    check()
    const result=await ask(stage)(prompt)
    check()
    return result
  }
  if(['done','hold','assessed'].includes(job.status))return job
  job.status='running'
  if(job.anchors!==undefined)job.anchors=anchorDois(job.anchors)
  const initial=new Set(job.history?.length?[]:job.anchors)
  // Preserve selected metadata in the bounded comparison window even if a
  // model omitted it from ranking. Only verified() can supply a full text.
  const nearbyIds=()=>[...new Set([...initial,...job.matches])]
    .filter(d=>index.has(d)&&!job.read.some(r=>r.doi===d)).slice(0,15)
  const {limit,rounds}=job
  const v7=job.version===7
  const v5=v7||job.version===5
  const v4=v5||job.version===4&&!!io.expand
  if(job.version===5&&!io.expand)throw new Error('请使用 V5 本机工作台继续查新。')
  if(v4){
    register(job.external,index,oa)
    io.register?.(job.external)
  }
  let topic=job.direction||job.topic
  const unchanged=()=>{
    check()
    if(job.docId&&(!job.doc||job.doc.time!==job.savedAt||job.doc.body!==job.doc.versions.at(-1)?.body))
    throw new Error('稿件已修改或删除，自动续跑已停止。请在编辑器用当前版本继续评改。')
  }
  unchanged()
  if(!job.searched&&v4){
    await broaden({job,index,io,step,check,ask:call('search'),discover:engine.discover})
  }else if(!job.searched){
    step(0,'扩展中英文术语，按相关性筛选四刊论文…')
    const result=await engine.discover(topic,papers,oa,async prompt=>{
      const raw=await call('search')(prompt)
      try{return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}
      catch{throw new Error('检索结果格式不完整，请继续上次任务。')}
    },[...shelf.keys()])
    const ids=rows=>[...new Set(rows.map(p=>p.doi).filter(doi=>index.has(doi)))]
    job.terms=result.terms
    job.matches=ids(result.matches)
    job.candidates=ids(result.candidates).slice(0,limit+10)
    job.searched=true
    step(0,'已筛选 '+job.matches.length+' 条相关题录。')
  }
  if(job.candidates.length<2&&!v4)return hold('可供精读的相关论文少于两篇。请扩大方向，或在手动研究中补充已获授权的 PDF 后重新检索。')
  const verified=()=>job.read.map(({doi,key})=>{
    const p=index.get(doi),item=shelf.get(doi)
    if(!p||!validSource(item,p)||key!==item.reading.key)
      throw new Error('精读文件或证据已变化，为避免引用错位，请重新开始研究。')
    return asSource(item,p)
  })
  verified()
  if(!job.assessment && job.candidates.length>=(v7?1:2)){
    for(const doi of job.candidates){
      if(job.read.length>=limit)break
      if(job.read.some(r=>r.doi===doi)||job.skipped.some(s=>s.doi===doi))continue
      const p=index.get(doi)
      const update=text=>step(1,'第 '+(job.read.length+1)+' / '+limit+' 篇 · '+text+' · '+p.title)
      if(!shelf.has(doi)){
        update('获取公开 PDF')
        try{await io.retrieve(doi)}
        catch(e){
          check()
          if(/服务|登录|解析器|账号/.test(e.message))throw e
          job.skipped.push({doi,reason:e.message})
          continue
        }
      }
      check()
      const item=shelf.get(doi)
      if(!validSource(item,p)){
        let failedCall=false
        try{
          const reading=await engine.readPaper(metadata(p),item.pages,async prompt=>{
            try{return await call('read')(prompt)}catch(e){failedCall=true;throw e}
          },(n,total)=>update(item.pages.length+' 页，已核验 '+n+' / '+total+' 段'),{
            retries:1,checkpoint:item.readingCheckpoint,
            async onPart(readingCheckpoint){
              check()
              if(shelf.get(doi)?.pages!==item.pages)throw new Error('阅读中原文已被替换，已停止保存。')
              await io.update(doi,{...item,readingCheckpoint})
            }
          })
          check()
          if(!validSource({...item,reading},p))throw new Error('证据未覆盖每一页')
          const {readingCheckpoint,...clean}=item
          await io.update(doi,{...clean,reading:{...reading,key:crypto.randomUUID()}})
        }catch(e){
          check()
          if(failedCall)throw e
          job.skipped.push({doi,reason:e.message,verification:true})
          // Bad optional uploads must not consume all three fallback attempts
          // for papers identified by discovery. Service errors still propagate.
          if(job.skipped.filter(s=>s.verification&&!initial.has(s.doi)).length>=3)break
          continue
        }
      }
      const {reading,origin}=shelf.get(doi)
      job.read.push({doi,key:reading.key,origin,pages:reading.pageCount,count:reading.evidence.length})
      step(1,'已核对 '+job.read.length+' 篇全文。')
    }
    if(job.read.length<2&&!v4)return hold('核对通过的全文少于两篇，本次不判断创新性。请查看未读原因，补充 PDF 或调整方向后重试。')
    step(2,'定位编号命题与证明，对照假设和推导，查找特例、等价结论或反例…')
    const nearby=nearbyIds().map(d=>metadata(index.get(d)))
    const previous=job.history.at(-1)
    const prior=v5&&previous?{...previous.assessment,topic:previous.topic,
      challenge:[previous.critique?.reason,previous.critique?.counterexample,previous.assessment.challenge].filter(Boolean).join('\n')}:previous?.assessment||job.prior
    job.assessment=v4?
      await engine.scrutinize(topic,verified(),nearby,call('propose'),prior):
      await engine.assess(topic,verified(),nearby,call('propose'))
    check()
  }
  if(v4&&!job.assessment)job.assessment={verdict:'hold',title:topic,comparison:'可精读的近邻文献少于两篇。',
    challenge:'无法核查两篇独立的定理和证明。',gap:'请扩大查找与本问题具有相同约束或证明方法的研究。',
    plan:'补充相关全文及证明附录，先核对基准命题的条件与边界，再决定是否写作。',rows:[]}
  if(v5){
    const turn=job.history.length+1
    const viable=['advance','conditional'].includes(job.assessment.verdict)
    if(v7&&job.step<2)step(2,'根据已读全文与未完成的检索整理核查范围…')
    if(viable&&!job.critique){
      step(2,'第 '+turn+' 轮 · 独立复核理论增量、关键证明与最强反例…')
      job.critique=await (engine.challenge||challenge)(job,verified(),call('propose'),index)
      check()
    }
    if(v7){
      job.innovation=innovationReport(job,verified())
      if(job.innovation.canDraft&&job.stopAfterAssessment){
        job.status='assessed'
        step(2,'理论评估已完成。请核对原文、证明思路与适用边界后决定是否撰写英文稿。')
        return job
      }
      if(!job.innovation.canDraft&&!job.cycles)return hold(job.innovation.summary)
    }
    const approved=v7?job.innovation.canDraft:viable&&job.critique.verdict==='pass'
    if(!approved){
      step(2,'第 '+turn+' 轮未通过，保留异议并调整研究问题…')
      const next=await nextQuestion(job,call('propose'))
      check()
      const pause=rollForward(job,next)
      if(pause)job.status='paused'
      step(0,pause||'第 '+(turn+1)+' 轮 · 已调整研究问题，重新查找近邻与反例。')
      if(pause)return job
      return runPipeline(job,io,engine)
    }
  }
  if(!v5&&v4 && job.assessment.verdict==='hold' && job.history.length===0){
    step(2,'首次审查未通过。调整理论条件，重新生成检索词…')
    const next=await adjust(topic,job.assessment,call('propose'))
    check()
    job.history.push({topic,assessment:job.assessment,read:job.read,terms:job.terms,skipped:job.skipped,searchLog:job.searchLog})
    Object.assign(job,{direction:next.direction,hints:next.terms,searched:false,terms:[],matches:[],read:[],candidates:[],skipped:[]})
    delete job.assessment
    delete job.searchLog
    step(0,'已调整选题，即将重新检索新方向。')
    return runPipeline(job,io,engine)
  }
  if(!v4&&job.assessment.verdict==='hold'&&job.assessment.recheck){
    step(2,'复核最强反例与相近命题，判断能否给出范围更明确的理论结果…')
    const nearby=job.matches.filter(d=>!job.read.some(r=>r.doi===d)).slice(0,15).map(d=>metadata(index.get(d)))
    const retry=await engine.assess(topic,verified(),nearby,call('propose'),job.assessment)
    check()
    job.firstAssessment=job.assessment
    job.assessment=retry
  }
  if(!['advance','conditional'].includes(job.assessment.verdict))return hold('现有证据未通过创新性审查，已保留逐篇比较和进一步核查建议。')
  const sources=verified()
  const journal=job.journal||sources.find(s=>s.paper.journal!=='EXT')?.paper.journal||'IME'
  const params={topic,journal,sources,assessment:job.assessment,critique:job.critique}
  if(!job.doc){
    step(3,'组织英文论文与数学论证…')
    job.sections??={}
    const experiment=async core=>{
      if(job.sections.rebuildExperiment){
        delete job.experiment
        delete job.numericalNote
        delete job.sections.rebuildExperiment
      }
      if(job.numericalNote)return null
      if(!job.experiment){
        step(4,'根据模型与命题设计实验，调用本机 Python 运行 Monte Carlo 模拟…')
        const catalog=await io.scenarios?.()
        check()
        try{
          if(v7&&(!catalog||!Object.keys(catalog).length||!io.simulate))throw new Error('未配置适用的模拟引擎。')
          job.experiment=await planExperiment({...params,core,catalog},call('design'),io.simulate)
        }catch(e){
          check()
          if(!v7||!/^模拟方案未匹配正文|^模拟未能通过参数核验|^未配置适用的模拟引擎/.test(e.message))throw e
          job.numericalNote='未执行模拟，改用解析推导与假设算例。'+e.message.replace('已保留原有进度。','')
          step(4,job.numericalNote)
          return null
        }
        check()
        step(4,'模拟已完成。正在对照数值结果与理论基准…')
      }
      return job.experiment
    }
    const literature=job.journalLength?await prepareLiterature(job,sources,io,call('search'),step):null
    const body=await engine.manuscript({...params,sections:job.sections,literature,authorNotes:job.authorNotes,experiment:v4&&(!v7||job.numerical)?experiment:null},
      call('draft'),line=>step(job.experiment||v7&&(job.sections.core||job.sections.longform?.parts?.core)?4:3,line))
    check()
    const refs=job.read.map(r=>r.doi)
    if(literature)job.cited=labelReferences(literature.filter(r=>body.includes('https://doi.org/'+r.doi+'\n')||body.endsWith('https://doi.org/'+r.doi)))
      .map(({id,doi,scope,title,locator,label,provider,authors,journal,year,volume,issue,pages})=>({id,doi,scope,title,locator,label,provider,authors,journal,year,volume,issue,pages}))
    delete job.sections
    job.docId=job.id
    job.doc={id:job.id,time:Date.now(),body,title:titleOf(body),journal,lang:'en',topic,
      versions:[{time:Date.now(),body,label:'英文初稿'}],selected:[],round:0,deep:true,refs,requiredRefs:[...refs],
      study:{...selection(job),authorNotes:job.authorNotes,cited:job.cited,literatureWarnings:job.literatureWarnings,assessment:job.assessment,critique:job.critique,innovation:job.innovation,numericalNote:job.numericalNote,history:job.history,external:job.external,searchLog:job.searchLog,
        originalTopic:job.topic,direction:topic,skipped:job.skipped,experiment:job.experiment,firstAssessment:job.firstAssessment,terms:job.terms,read:job.read,nearby:nearbyIds()}}
    job.savedAt=job.doc.time
    save(job,true)
  }
  const d=job.doc
  const checkpoint=()=>{
    d.time=Date.now()
    job.savedAt=d.time
    save(job,true)
  }
  while(job.completed<rounds){
    const n=job.completed+1
    const prefix='第 '+n+' / '+rounds+' 轮 · '
    const focus=n===1?'Check the proof and contribution against the closest results. Seek counterexamples.':
      'Independently check the latest revision. Recheck the mathematics, claims, citations, notation, and consistency across sections.'
    const reviewFocus=v5?'\nCheck the strongest incremental claim against the independent objection, verify the limiting coefficients, units, conditioning, equality cases and numerical error. Avoid side issues that require inventing evidence. '+job.critique.counterexample:''
    const context={...params,text:d.body,topic:topic+'\n'+job.assessment.title+'\n'+focus+reviewFocus}
    if(!job.pending){
      step(5,prefix+'以最新稿件为准，审查论证、引用与行文…')
      const issues=await engine.writePaper({...context,mode:'review'},call('review'))
      unchanged()
      d.report=issues;d.round=n;d.selected=[];d.inspected=d.versions.length-1;d.reportMode='ChatGPT 评阅'
      Object.assign(d.versions.at(-1),{report:issues,round:n,mode:d.reportMode})
      job.pending=true
      checkpoint()
    }
    const valid=d.report.filter(item=>!item.unverified)
    if(!valid.length){job.pending=false;break}
    step(5,prefix+'核对 '+valid.length+' 条意见，修订全文…')
    const body=await engine.writePaper({...context,mode:'revise',selected:valid},call('revise'))
    unchanged()
    if(body===d.body||body.length<d.body.length*.65)throw new Error('修订稿未变化或篇幅大幅缩减，已保留原稿及本轮评阅。')
    d.versions.push({body,time:Date.now(),label:'第 '+n+' 轮修订'})
    d.body=body;d.title=titleOf(body);job.completed=n;job.pending=false
    checkpoint()
  }
  job.status='done'
  step(6,rounds===0?'英文初稿已生成，未自动评阅或修订。请核查证明与引用后再使用。':
    '已完成 '+d.round+' 轮评阅、'+job.completed+' 轮修订。'+(job.completed<rounds?'本轮没有可自动采纳的新意见，提前结束。':'')+'请核查证明与引用后再使用。')
  return job
}
