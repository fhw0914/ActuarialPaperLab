// Preserve report types even when two downloads share a long paper title.
export function downloadName(name){
  const clean=String(name).replace(/[/\\:*?"<>|\x00-\x1f]/g,'-').trim()
  const suffix=clean.match(/(?:-(?:模拟审稿|逐条回复|送审稿|理论差异|四刊模拟会审|理论创新评估|创新性判断|评阅|修订清单|figure|replication))?\.[a-z0-9]{1,8}$/i)?.[0]||''
  const stem=clean.slice(0,clean.length-suffix.length)
  const encoder=new TextEncoder()
  let room=230-encoder.encode(suffix).length,out=''
  for(const char of stem){
    room-=encoder.encode(char).length
    if(room<0||out.length>=85)break
    out+=char
  }
  return (out.trim()||'ActuarialLab')+suffix
}

// A reader report contains its own frozen submission. Editing/deleting a draft
// does not modify the report. Only failed IndexedDB writes need a local backup.
export async function openWorkspace(onError=()=>{}){
  let db
  const names=['projects','reports']
  try{
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('ActuarialLabWork',1)
      req.onupgradeneeded=()=>names.forEach(n=>req.result.createObjectStore(n,{keyPath:'id'}))
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
  }catch{}
  const archive=async name=>{
    const rows=new Map(),pending=new Map(),deleting=new Set(),retired=new Set()
    const fallback='apl-work-'+name
    const copies=()=>{
      const data=JSON.parse(localStorage.getItem(fallback)||'[]')
      if(!Array.isArray(data))throw new Error('备份记录无法读取。')
      return data
    }
    function updateCopy(id,item=null,through=Infinity){
      const old=copies()
      if(old.some(x=>x.id===id&&(x.updated>through||x.deleted&&item&&!item.deleted)))return false
      const rest=old.filter(x=>x.id!==id)
      if(item)rest.push(item)
      else if(old.length===rest.length)return true
      if(rest.length)localStorage.setItem(fallback,JSON.stringify(rest))
      else localStorage.removeItem(fallback)
      return true
    }
    function commit(action,value){
      return new Promise((resolve,reject)=>{
        const tx=db.transaction(name,'readwrite')
        tx.onabort=()=>reject(tx.error)
        tx.oncomplete=()=>resolve()
        tx.objectStore(name)[action](value)
      })
    }
    if(db)try{
      const items=await new Promise((resolve,reject)=>{
        const req=db.transaction(name).objectStore(name).getAll()
        req.onsuccess=()=>resolve(req.result)
        req.onerror=()=>reject(req.error)
      })
      for(const item of items)rows.set(item.id,item)
    }catch{onError('无法读取历史记录，请检查浏览器存储。')}
    let localAvailable=true
    try{
      for(const item of copies()){
        if(!item?.id)continue
        if(item.deleted){
          // Only the id was retained when IndexedDB could not be opened.
          // Complete that deletion before allowing an old private copy to reappear.
          retired.add(item.id)
          rows.delete(item.id)
          if(db)try{
            await commit('delete',item.id)
            updateCopy(item.id)
          }catch{onError('部分旧记录仍待从浏览器存储中删除。')}
        }else if(!rows.has(item.id)||rows.get(item.id).updated<=item.updated)rows.set(item.id,item)
      }
    }catch{
      localAvailable=false
      if(!db)onError('浏览器存储不可用，记录仅在本页保留。')
    }
    async function persist(item){
      if(db)try{
        await commit('put',item)
        // An older transaction must never erase a newer fallback checkpoint.
        if(localAvailable)try{updateCopy(item.id,null,item.updated)}catch{
          onError('已保存记录，但未能清理旧备份。')
        }
        return true
      }catch{}
      try{
        if(!updateCopy(item.id,item,item.updated)){
          onError('其他窗口已更新或删除记录，本次更改尚未保存。')
          return false
        }
        localAvailable=true
        return true
      }catch{
        onError('存储空间不足，本页记录尚未保存，请先导出。')
        return false
      }
    }
    return {
      list:()=>[...rows.values()].sort((a,b)=>b.updated-a.updated),
      get:id=>rows.get(id),
      // A second tab may have completed or removed a paused review since
      // this page loaded. Check both durable stores before charging for it.
      async isCurrent(id){
        await pending.get(id)
        if(!rows.has(id)||deleting.has(id))return false
        let latest
        try{
          if(db)latest=await new Promise((resolve,reject)=>{
            const req=db.transaction(name).objectStore(name).get(id)
            req.onsuccess=()=>resolve(req.result)
            req.onerror=()=>reject(req.error)
          })
          if(localAvailable){
            const backup=copies().find(x=>x.id===id)
            if(backup?.deleted)return false
            if(backup&&(!latest||latest.updated<=backup.updated))latest=backup
          }
        }catch{throw new Error('无法核对最新记录，请检查浏览器存储后再试。')}
        return !!latest&&latest.updated===rows.get(id)?.updated
      },
      save(item){
        if(!item?.id)throw new Error('缺少记录编号。')
        const id=item.id
        if(deleting.has(id)||retired.has(id))throw new Error('记录已删除或正在删除，已停止保存。')
        const updated=Math.max(Date.now(),(rows.get(id)?.updated||0)+1)
        const saved={...(name==='reports'?structuredClone(item):item),updated}
        rows.set(id,saved)
        const write=persist(saved)
        pending.set(id,write)
        write.then(()=>{if(pending.get(id)===write)pending.delete(id)})
        return write
      },
      async remove(id){
        if(deleting.has(id))throw new Error('正在删除，请稍候。')
        if(!rows.has(id))return
        deleting.add(id)
        try{
          await pending.get(id)
          if(db)await commit('delete',id)
          // A failed IndexedDB deletion cannot be replaced by a successful
          // localStorage write. Keep the record accessible for a retry.
          if(localAvailable)updateCopy(id,db?null:{id,deleted:true})
          else if(db)onError('已清除主记录，但无法确认浏览器中是否存在旧备份。')
          rows.delete(id)
          retired.add(id)
          if(!db&&localAvailable)onError('已清除本地备份。主存储恢复时将清除可能存在的旧副本。')
        }catch{
          throw new Error('未能从浏览器中完整删除记录，请稍后重试。')
        }finally{deleting.delete(id)}
      }
    }
  }
  const [projects,reports]=await Promise.all(names.map(archive))
  return {projects,reports}
}

const stages={search:'文献检索',read:'全文精读',propose:'理论评估',design:'实验设计',draft:'英文写作',review:'评阅',revise:'修订'}
export function accountForCall(job,stage,usage,elapsed=0){
  if(!Object.hasOwn(stages,stage))stage='other'
  const ledger=job.ledger??={}
  const row=ledger[stage]??={calls:0,unmetered:0,input:0,output:0,cached:0,elapsed:0}
  row.calls++
  job.calls=(job.calls||0)+1
  row.elapsed+=Math.max(0,elapsed)
  if(!usage){row.unmetered++;return}
  row.input+=usage.input_tokens||0
  row.output+=usage.output_tokens||0
  row.cached+=usage.cached_input_tokens||0
  job.tokens=(job.tokens||0)+(usage.input_tokens||0)+(usage.output_tokens||0)
}
export function usageRows(job){
  return Object.entries(job.ledger||{}).map(([stage,r])=>({
    ...r,name:stages[stage]||'其他',seconds:Math.round(r.elapsed/1000),tokens:r.input+r.output
  }))
}
export function anchorStatus(job,lookup,shelf){
  const first=job.history?.[0]||job
  return (job.anchors||[]).map(doi=>{
    const n=first.read?.findIndex(r=>r.doi===doi)??-1
    const skipped=first.skipped?.find(s=>s.doi===doi)
    const current=shelf?.get(doi)?.reading
    const stale=shelf&&n>=0&&(!current||current.key!==first.read[n].key)
    const status=n>=0?'已精读 · S'+(n+1)+(stale?'（原版已移除或替换）':''):skipped?'未核实 · '+skipped.reason:
      first.searchLog?.unavailable?.includes(doi)?'未取得全文':'尚未核实'
    return {doi,title:lookup.get(doi)?.title||job.external?.find(p=>p.doi===doi)?.title||doi,status}
  })
}
export function innovationReport(job,lookup){
  const lines=['# 研究与理论创新评估',job.originalTopic||job.topic,'各项判断限于核对过的文献。未核得的全文及未证明的结论需另行确认。']
  if(job.ideaTitle)lines.push('选题探索 · '+job.ideaTitle)
  if(job.anchors?.length)lines.push('## 首轮优先对照',...anchorStatus(job,lookup).map(r=>r.title+' · '+r.status+' · https://doi.org/'+r.doi))
  if(job.prior)lines.push('## 调整前的问题与异议',job.prior.topic,job.prior.challenge)
  if(job.calls)lines.push('## 已记录的模型用量',job.calls+' 次返回，共 '+job.tokens+' tokens。输入包含缓存，取消或失败的请求可能不在统计内。')
  for(const r of usageRows(job))lines.push(r.name+' · '+r.calls+' 次 · 输入 '+r.input+'（缓存 '+r.cached+'），输出 '+r.output+' · '+r.seconds+' 秒'+(r.unmetered?' · '+r.unmetered+' 次无用量信息':''))
  for(const [index,step] of [...(job.history||[]),job].entries()){
    const {assessment:a,critique:c,innovation:k,read=[],searchLog:s}=step
    lines.push('## 第 '+(index+1)+' 轮',step.direction||step.topic||a?.title,
      k?'**'+k.label+'**　'+k.summary:null)
    for(const v of k?.dimensions||[])lines.push('### '+v.name+' · '+v.label,v.detail)
    if(a){
      lines.push('### 研究问题',a.title,'### 已有结论',a.comparison,'### 理论增量',a.gap,'### 反例与限制',a.challenge,'### 推导计划',a.plan)
      for(const x of a.rows||[])lines.push('### S'+x.source+' · '+x.name+' · '+x.relation,x.assumptions,
        x.claim+' (p. '+x.statement.page+')',x.proof+' (p. '+x.argument.page+')',x.delta)
    }
    if(c)lines.push('### 反方核验',c.reason,c.contribution,c.counterexample,c.nextTopic)
    if(step.terms?.length)lines.push('### 检索词',step.terms.join(' / '))
    if(read.length)lines.push('### 已读全文',...read.map(({doi,origin,pages},i)=>
      'S'+(i+1)+' · '+(lookup.get(doi)?.title||doi)+' · '+origin+' · '+pages+' 页　https://doi.org/'+doi))
    if(step.cited?.length){
      lines.push('### 正文实引文献与核对范围 · '+step.cited.length+' 篇',
        ...step.cited.map(r=>r.id+' · '+r.label+' · '+r.title+'　https://doi.org/'+r.doi+'　'+
          (r.scope==='full'?'全文核验':r.scope==='abstract'?'仅据摘要':'补充摘录')+(r.locator?' · '+r.locator:'')))
    }
    if(step.literatureWarnings?.length)lines.push('### 综述检索提示',...step.literatureWarnings)
    if(s?.ranking)lines.push('### 检索记录',(s.providers||[]).join('、'),...(s.warnings||[]),...s.ranking.map(p=>{
      const label=read.some(v=>v.doi===p.doi)?'已核验全文':'待核查'
      return label+' · '+(lookup.get(p.doi)?.title||'')+'　https://doi.org/'+p.doi+'　'+p.reason
    }))
    if(step.skipped?.length)lines.push('### 未完成全文核验',...step.skipped.map(x=>x.doi+'　'+x.reason))
  }
  return lines.filter(Boolean).join('\n\n')
}
