// Drive the actual delegated handlers. No network, login, timers, or disk persistence.
import assert from 'node:assert/strict'
import {setImmediate as tick} from 'node:timers/promises'
import {journeyDesk,pensionSurvey} from '../journey.js'
import {indexPapers} from '../library.js'

const example=pensionSurvey()
const papers=indexPapers(example.records.map(r=>r.paper))
const lookup=new Map(papers.map(p=>[p.doi,p]))
const ref=papers[0].doi
const work={body:'# Pension income\n\n## Abstract\n\nAn income pool.',title:'Pension income',
  words:6,refs:[ref],cited:[ref],warnings:['请核查原文']}
const topic='集体养老金 + 异质寿命 & 退出'
const brief='比较 2 & 3 组成员，加入储备上限 < 5%？'
const excerpt='Private note, omit from public link.'
const localURL='http://127.0.0.1:8773'
const escaped=brief.replace('&','&amp;').replace('<','&lt;')

function harness({local=true,pause=[],empty=false}={}){
  const jobs=new Map(),docs=new Map(),requests=[],stages=[],surveys=[],writes=[]
  const messages=[],dialogs=[],downloads=[],navigation=[]
  const pending=new Set(pause)
  const projects={
    get:id=>jobs.get(id),list:()=>[...jobs.values()],
    isCurrent:async id=>jobs.has(id),
    save:async s=>{jobs.set(s.id,structuredClone(s));return true},
    remove:async id=>jobs.delete(id)
  }
  let active,desk,events,nodes,hash,previous
  const ui={
    local,localURL,papers,lookup,projects,
    stamp:()=>'',badge:()=>'',icon:()=>'',ready:()=>true,busy:()=>!!active,
    pop:(_,msg)=>dialogs.push(msg),toast:msg=>messages.push(msg),
    download:(file,content)=>downloads.push({file,content}),
    navigate:(...args)=>navigation.push(args),
    getDoc:id=>docs.get(id),
    saveSurvey:data=>{
      const id='doc-'+(docs.size+1)
      docs.set(id,{...structuredClone(data),id,title:data.work.title})
      return id
    },
    stop:()=>active?.abort(),
    async process(title,fn,inline,meter){
      assert.equal(inline,true)
      assert.ok(!active)
      requests.push(title)
      active=new AbortController()
      const {signal}=active
      const ask=stage=>async()=>{
        stages.push(stage)
        meter({input_tokens:10,output_tokens:5},stage)
      }
      try{return await fn(ask,signal,()=>signal.throwIfAborted())}
      finally{active=null}
    }
  }
  const waitForStop=async(stage,signal)=>{
    if(!pending.delete(stage))return
    await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))
    signal.throwIfAborted()
  }
  const engine={
    async surveyIdeas({topic,refs,excerpt,prior,ask,checkpoint,progress,signal}){
      surveys.push(structuredClone({topic,refs,excerpt,prior}))
      await ask('search')()
      const report=structuredClone({...example,topic,refs,ideas:empty?[]:example.ideas})
      await checkpoint({...report,ideas:[],analysed:2,phase:'screen'})
      progress('已检索',2,5)
      await waitForStop('read',signal)
      return report
    },
    async writeSurveyPaper({idea,brief,journal,report,prior,ask,checkpoint,progress,signal}){
      writes.push(structuredClone({idea,brief,journal,report,prior}))
      await ask('draft')()
      await checkpoint({parts:{model:'Retirement income'},done:1,total:8})
      progress('模型已写完',1,8)
      await waitForStop('write',signal)
      return structuredClone(work)
    }
  }
  // Only resolve elements on the rendered screen. Each mount discards old
  // listeners and rebuilds the desk as a browser refresh would.
  function mount(arg=''){
    events={}
    hash='#ideas'+(arg?'/'+encodeURIComponent(arg):'')
    const root={innerHTML:'',focus(){},scrollIntoView(){}}
    nodes={'#journey':root}
    globalThis.document={
      querySelector:key=>{
        if(key==='#journey')return root
        const attr=key[0]==='#'?'id':'class'
        if(!root.innerHTML.includes(attr+'="'+key.slice(1)+'"'))return null
        return nodes[key]??={value:'',innerHTML:'',scrollIntoView(){},focus(){}}
      },
      addEventListener:(name,fn)=>{events[name]=fn}
    }
    globalThis.history={state:previous,replaceState(data,title,value){hash=value;this.state=previous=data}}
    desk=journeyDesk(ui,engine)
    root.innerHTML=desk.render(arg)
  }
  async function edit(id,value){
    const node=document.querySelector('#'+id)
    assert.ok(node,'Missing #'+id)
    Object.assign(node,{id,value,tagName:html().includes('<select id="'+id+'"')?'SELECT':'TEXTAREA'})
    events.input({target:node})
    events.change({target:node})
    await tick()
  }
  const html=()=>nodes['#journey'].innerHTML
  async function click(action){
    assert.ok(Object.values(nodes).some(n=>n.innerHTML.includes('data-journey="'+action+'"')),'Missing '+action)
    events.click({target:{closest:sel=>sel==='[data-journey]'?{dataset:{journey:action}}:null}})
    await tick()
  }
  const transfer=()=>{
    const url=new URL(dialogs.at(-1).match(/href="([^"]+)"/)[1])
    assert.equal(url.origin,localURL)
    assert.ok(url.hash.startsWith('#ideas/'))
    return decodeURIComponent(url.hash.split('/')[1])
  }
  mount()
  return {jobs,docs,requests,stages,surveys,writes,messages,navigation,downloads,html,
    hash:()=>hash,edit,click,mount,transfer,ui}
}

{
  const h=harness({pause:['read','write']})
  const {edit,click,html,mount,jobs,docs,surveys,writes,requests}=h
  await click('read')
  assert.match(h.messages.pop(),/请填写研究方向/)
  assert.equal(requests.length,0)
  await edit('journeyTopic',topic)
  await edit('journeyRef',ref)
  await click('pin:'+ref)
  await edit('journeyNote',excerpt)
  await click('read')
  assert.deepEqual(surveys[0],{topic,refs:[ref],excerpt,prior:undefined})
  const [id]=jobs.keys(),arg='study='+id
  assert.equal(h.hash(),'#ideas/'+arg)
  assert.match(html(),/已检索/)
  await click('pause')
  assert.equal(jobs.get(id).status,'readPause')
  mount(arg)
  assert.equal(requests.length,1)
  await click('resume')
  assert.equal(surveys[1].prior.phase,'screen')
  assert.match(html(),/选择一个创新点/)
  assert.ok(html().includes(example.ideas[1].title))
  assert.equal(writes.length,0)
  await click('download')
  assert.ok(h.downloads.at(-1).content.includes(ref))
  await click('pick:1')
  assert.equal(writes.length,0)
  await edit('surveyBrief',' ')
  await click('write')
  assert.equal(writes.length,0)
  assert.match(h.messages.pop(),/研究问题/)
  await edit('surveyBrief',brief)
  await edit('surveyJournal','SAJ')
  mount(arg)
  assert.ok(html().includes(escaped))
  assert.match(html(),/value="SAJ" selected/)
  assert.equal(requests.length,2)
  await click('write')
  assert.equal(writes[0].brief,brief)
  assert.equal(writes[0].journal,'SAJ')
  assert.deepEqual(writes[0].idea,example.ideas[1])
  assert.equal(writes[0].report.topic,topic)
  await click('pause')
  assert.equal(jobs.get(id).status,'writePause')
  mount(arg)
  assert.equal(writes.length,1)
  await click('resume')
  assert.equal(writes[1].prior.parts.model,'Retirement income')
  assert.deepEqual(writes[1].idea,example.ideas[1])
  assert.equal(jobs.get(id).status,'draft')
  assert.deepEqual(jobs.get(id).usage,{calls:4,tokens:60,unknown:0})
  mount(arg)
  assert.match(html(),/Pension income/)
  assert.match(html(),/请核查原文/)
  assert.doesNotMatch(html(),/#review\/from=/)
  await click('md')
  assert.equal(h.downloads.at(-1).content,work.body)
  assert.equal(docs.size,0)
  await Promise.all([click('save'),click('save')])
  assert.equal(docs.size,1)
  const doc=docs.get('doc-1')
  assert.deepEqual(doc.work,work)
  assert.equal(doc.journal,'SAJ')
  assert.deepEqual(doc.idea,example.ideas[1])
  assert.equal(jobs.get(id).status,'saved')
  assert.equal(jobs.get(id).docId,doc.id)
  mount(arg)
  assert.match(html(),/href="#review\/from=doc-1"/)
  assert.equal(decodeURIComponent(h.hash()),'#ideas/'+arg)
  await click('compare')
  assert.equal(jobs.size,2)
  assert.equal(jobs.get(id).docId,doc.id)
  assert.deepEqual(h.navigation,[])
  assert.deepEqual(h.stages,['search','search','draft','draft'])
  assert.deepEqual(h.messages,[])
}

{
  const h=harness({empty:true})
  await h.edit('journeyTopic',topic)
  await h.click('read')
  assert.match(h.html(),/暂时缺少可对照的依据/)
  assert.doesNotMatch(h.html(),/data-journey="(?:write|pick:)/)
  assert.equal(h.writes.length,0)
}

{
  // A stale tab must neither spend another call nor save a superseded draft.
  const h=harness()
  await h.edit('journeyTopic',topic)
  await h.click('read')
  await h.click('pick:0')
  h.ui.projects.isCurrent=async()=>false
  await h.click('write')
  assert.equal(h.requests.length,1)
  assert.match(h.messages.pop(),/刷新/)
  h.ui.projects.isCurrent=async()=>true
  await h.click('write')
  assert.equal(h.requests.length,2)
  h.ui.projects.isCurrent=async()=>false
  await h.click('save')
  assert.equal(h.docs.size,0)
  assert.match(h.messages.pop(),/记录/)
  h.ui.projects.isCurrent=async()=>true
  const save=h.ui.saveSurvey
  h.ui.saveSurvey=()=>{throw Error('空间不足')}
  await h.click('save')
  assert.match(h.messages.pop(),/空间不足/)
  assert.equal(h.docs.size,0)
  assert.match(h.html(),/Pension income/)
  h.ui.saveSurvey=save
  await h.click('save')
  assert.equal(h.docs.size,1)
  assert.equal(h.requests.length,2)
}

{
  const web=harness({local:false})
  await web.edit('journeyTopic',topic)
  await web.edit('journeyRef',ref)
  await web.click('pin:'+ref)
  await web.edit('journeyNote',excerpt)
  await web.click('read')
  const route=web.transfer()
  assert.deepEqual([...new URLSearchParams(route)],[['topic',topic],['ref',ref]])
  web.mount('demo')
  await web.click('pick:2')
  await web.edit('surveyBrief',brief)
  await web.edit('surveyJournal','NAAJ')
  await web.click('write')
  const selected=web.transfer()
  assert.deepEqual(web.requests,[])
  assert.equal(web.jobs.size,0)
  const local=harness()
  local.mount(route)
  assert.ok(local.html().includes(papers[0].title))
  assert.ok(local.html().includes(topic.replace('&','&amp;')))
  assert.doesNotMatch(local.html(),/Private note/)
  local.mount(selected)
  assert.ok(local.html().includes(example.ideas[2].title))
  assert.ok(local.html().includes(escaped))
  assert.match(local.html(),/value="NAAJ" selected/)
  assert.equal(local.hash(),'#ideas/demo')
  local.mount('demo')
  assert.ok(local.html().includes(escaped))
  assert.match(local.html(),/value="NAAJ" selected/)
  await local.click('compare')
  local.mount('demo')
  assert.match(local.html(),/选择一个创新点/)
  assert.deepEqual(local.requests,[])
}
{
  const h=harness()
  let release
  const save=h.ui.projects.save
  h.ui.projects.save=async job=>{
    h.ui.projects.save=save
    await new Promise(resolve=>{release=resolve})
    return save(job)
  }
  await h.edit('journeyTopic',topic)
  await h.click('read')
  await h.click('pause')
  release()
  await tick()
  assert.deepEqual(h.requests,[])
  assert.match(h.html(),/继续通读/)
}
console.log('Journey: choice, pause, refresh, draft, explicit save, review link and public handoff passed.')
