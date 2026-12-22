// Offline exercise of the public workspace API. In-memory stores only.
import assert from 'node:assert/strict'
import {openWorkspace,innovationReport,accountForCall,usageRows,downloadName} from '../workspace.js'
for(const suffix of ['-模拟审稿.md','-送审稿.md','-replication.zip','.pdf']){
  const name=downloadName('Long/Title: '+'年'.repeat(180)+suffix)
  assert.ok(name.endsWith(suffix)&&Buffer.byteLength(name)<=230&&!name.includes('/')&&!name.includes(':'))
}
assert.equal(downloadName('A.B.tex'),'A.B.tex')

// The browser completes a write on the transaction, after cloning its input.
// Keep state across reopens and allow read, write and delete failures separately.
const original = ['localStorage','indexedDB'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)])
function install(key,value){
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
}
function browser(){
  const files=new Map(),tables=new Map(),errors=[]
  const fail=new Set()
  const backup={
    getItem:key=>files.get(key)??null,
    setItem(key,value){
      if(fail.has('quota'))throw new Error('quota')
      files.set(key,String(value))
    },
    removeItem:key=>files.delete(key)
  }
  function request(action){
    const req={}
    queueMicrotask(()=>{
      try{req.result=action()}
      catch(error){req.error=error;req.onerror();return}
      req.onsuccess()
    })
    return req
  }
  const db={
    objectStoreNames:{contains:name=>tables.has(name)},
    createObjectStore(name){tables.set(name,new Map())},
    transaction(name){
      const table=tables.get(name)
      const tx={objectStore:()=>({
        getAll:()=>request(()=>{
          if(fail.has('read'))throw new Error('read')
          return structuredClone([...table.values()])
        }),
        put(item){
          const copy=structuredClone(item)
          write('put',()=>table.set(copy.id,copy))
        },
        delete(id){write('delete',()=>table.delete(id))}
      })}
      function write(action,commit){
        queueMicrotask(()=>{
          if(fail.has(action)){
            tx.error=new Error(action)
            tx.onabort()
          }else{
            commit()
            tx.oncomplete()
          }
        })
      }
      return tx
    }
  }
  install('localStorage',backup)
  install('indexedDB',{open(){
    if(fail.has('open'))throw new Error('open')
    const req={result:db}
    queueMicrotask(()=>{
      if(!tables.size)req.onupgradeneeded()
      req.onsuccess()
    })
    return req
  }})
  return {files,tables,fail,errors,open:()=>openWorkspace(message=>errors.push(message))}
}

const key='apl-work-projects'
const title='Delayed claim reporting'
const submission={id:'shared',title,versions:[{text:'Frozen submission'}],panel:[{opinions:[{summary:'First reading'}]}]}
try{
  {
    const env=browser()
    const {projects,reports}=await env.open()
    assert.deepEqual(projects.list(),[])
    assert.deepEqual(reports.list(),[])
    assert.throws(()=>projects.save({title}),/编号/)
    const write=projects.save({id:'shared',topic:title})
    const project=projects.get('shared')
    assert.equal(project.topic,title,'saved state must be visible before IndexedDB commits')
    assert.equal(await write,true)
    const draft=structuredClone(submission)
    assert.equal(await reports.save(draft),true)
    draft.versions[0].text='Manual changes'
    draft.panel[0].opinions.length=0
    assert.deepEqual(reports.get('shared').versions,submission.versions)
    assert.deepEqual(reports.get('shared').panel,submission.panel)
    assert.equal(projects.get('shared').topic,title)
    assert.equal(env.files.size,0)
    await projects.save({id:'second',topic:'Other question'})
    await projects.save({...project,topic:'Revised question'})
    assert.ok(projects.get('shared').updated>project.updated)
    assert.deepEqual(projects.list().map(p=>p.id),['shared','second'])
    const reopened=await env.open()
    assert.equal(reopened.projects.get('shared').topic,'Revised question')
    assert.equal(reopened.reports.get('shared').versions[0].text,'Frozen submission')
    await reopened.projects.remove('shared')
    await reopened.projects.remove('shared')
    assert.equal(reopened.projects.get('shared'),undefined)
    assert.throws(()=>reopened.projects.save(project),/删除/)
    const saved=await env.open()
    assert.equal(saved.projects.get('shared'),undefined)
    assert.equal(saved.reports.list().length,1)
    await saved.reports.remove('shared')
    const final=await env.open()
    assert.equal(final.reports.list().length,0)
    assert.equal(final.projects.get('second').topic,'Other question')
    assert.deepEqual(env.errors,[])
  }
  {
    const env=browser()
    const {projects}=await env.open()
    const p={id:'pending',topic:title}
    const saving=projects.save(p)
    const deleting=projects.remove(p.id)
    assert.throws(()=>projects.save(p),/删除/)
    await assert.rejects(projects.remove(p.id),/删除/)
    await Promise.all([saving,deleting])
    assert.equal((await env.open()).projects.get(p.id),undefined)
  }
  {
    const env=browser()
    const {projects}=await env.open()
    await projects.save({id:'one',topic:'Earlier checkpoint'})
    await projects.save({id:'other',topic:'Unrelated record'})
    env.fail.add('put')
    assert.equal(await projects.save({id:'one',topic:'Recoverable checkpoint'}),true)
    assert.deepEqual(JSON.parse(env.files.get(key)).map(p=>p.topic),['Recoverable checkpoint'])
    const retry=await env.open()
    assert.equal(retry.projects.get('one').topic,'Recoverable checkpoint')
    env.fail.delete('put')
    await retry.projects.save({id:'one',topic:'Current checkpoint'})
    assert.equal(env.files.has(key),false)
    env.fail.add('delete')
    await assert.rejects(retry.projects.remove('one'),/删除/)
    assert.equal(retry.projects.get('one').topic,'Current checkpoint')
    assert.equal((await env.open()).projects.get('one').topic,'Current checkpoint')
    env.fail.delete('delete')
    await retry.projects.remove('one')
    assert.equal((await env.open()).projects.get('one'),undefined)
  }
  {
    const env=browser()
    const {projects}=await env.open()
    await projects.save({id:'private',topic:'Private text'})
    env.fail.add('open')
    const offline=await env.open()
    await offline.projects.save({id:'private',topic:'Private updated text'})
    await offline.reports.save(submission)
    const reload=await env.open()
    assert.equal(reload.projects.get('private').topic,'Private updated text')
    assert.equal(reload.reports.get('shared').title,title)
    await reload.projects.remove('private')
    assert.deepEqual(JSON.parse(env.files.get(key)),[{id:'private',deleted:true}])
    assert.equal((await env.open()).projects.get('private'),undefined)
    env.fail.delete('open')
    env.fail.add('delete')
    const waiting=await env.open()
    assert.equal(waiting.projects.get('private'),undefined,'an old copy stays hidden if delete fails')
    assert.ok(env.files.has(key),'retain pending deletion for a retry')
    env.fail.delete('delete')
    const recovered=await env.open()
    assert.equal(recovered.projects.get('private'),undefined)
    assert.equal(env.tables.get('projects').has('private'),false)
    assert.equal(recovered.reports.get('shared').title,title)
    assert.equal(env.files.has(key),false)
  }
  {
    const env=browser()
    const {projects}=await env.open()
    env.fail.add('put')
    env.fail.add('quota')
    const saved=await projects.save({id:'memory',topic:title})
    assert.equal(saved,false)
    assert.equal(projects.get('memory').topic,title)
    assert.ok(env.errors.some(e=>/未保存|尚未保存|存储空间/.test(e)))
    assert.equal((await env.open()).projects.get('memory'),undefined)
  }
  {
    const env=browser()
    const {projects}=await env.open()
    // A concurrent tab falls back to localStorage after this tab starts
    // saving. The older successful write must not clear the newer backup.
    const pending=projects.save({id:'racing',topic:'Older'})
    const newer={...projects.get('racing'),topic:'Newer',updated:projects.get('racing').updated+1}
    env.files.set(key,JSON.stringify([newer]))
    await pending
    assert.equal((await env.open()).projects.get('racing').topic,'Newer')
  }
  {
    const env=browser()
    const {projects}=await env.open()
    await projects.save({id:'new',topic:'Newest'})
    env.files.set(key,JSON.stringify([
      {id:'new',topic:'Out of date',updated:1},
      {id:'legacy',version:4,topic:'Earlier research',read:[],updated:2}
    ]))
    const reopened=await env.open()
    assert.equal(reopened.projects.get('new').topic,'Newest')
    assert.equal(reopened.projects.get('legacy').version,4)
    assert.deepEqual(reopened.reports.list(),[])
    env.fail.add('read')
    const degraded=await env.open()
    assert.equal(degraded.projects.get('legacy').topic,'Earlier research')
    assert.ok(env.errors.some(e=>/读取/.test(e)))
  }
}finally{
  for(const [key,descriptor] of original){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor)
    else delete globalThis[key]
  }
}

const doi='10.1234/source',other='10.1234/other'
const lookup=new Map([[doi,{title:'A known article'}]])
const job={
  originalTopic:'Initial question',topic:'Updated question',direction:'Narrower question',
  history:[{topic:'Earlier direction',terms:['prior term'],assessment:{title:'Early finding',comparison:'No separation'},
            read:[{doi:other,origin:'Archive',pages:3}]}],
  terms:['delay','claims reserving'],
  innovation:{label:'有条件成立',summary:'An additional hypothesis is required.',
    dimensions:[{name:'假设',label:'已核对',detail:'A reporting lag changes the available information.'}]},
  assessment:{title:'Test problem',comparison:'Earlier theorem',gap:'Changed information set',
    challenge:'Zero delay',plan:'Prove the reduction',
    rows:[{source:1,name:'Theorem 4',relation:'实质差异',assumptions:'Bounded losses',
      claim:'Finite risk',statement:{page:3},proof:'Apply domination',argument:{page:8},delta:'Alter conditioning'}]},
  critique:{reason:'Check limiting case',contribution:'New estimator',counterexample:'Degenerate law',nextTopic:'Relax the bound'},
  read:[{doi,origin:'Author manuscript',pages:11}],
  searchLog:{warnings:['One source offline'],ranking:[{doi:other,reason:'Title overlaps'}]},
  skipped:[{doi:other,reason:'Full text unavailable'}]
}
const before=structuredClone(job)
const markdown=innovationReport(job,lookup)
assert.deepEqual(job,before)
assert.ok(markdown.indexOf('Earlier direction')<markdown.indexOf('Narrower question'))
for(const text of ['Initial question','Earlier direction','prior term','Early finding','Narrower question',
  '有条件成立',job.innovation.summary,job.innovation.dimensions[0].detail,'Test problem','Changed information set',
  'Zero delay','Prove the reduction','Theorem 4','Bounded losses','Finite risk','Apply domination',
  'Alter conditioning','Check limiting case','New estimator','Degenerate law','Relax the bound','claims reserving',
  'A known article','https://doi.org/'+doi,'https://doi.org/'+other,'Author manuscript',
  'One source offline','Title overlaps','Full text unavailable'])assert.ok(markdown.includes(text),text)
assert.match(markdown,/Finite risk.*3/)
assert.match(markdown,/Apply domination.*8/)
assert.doesNotMatch(markdown,/undefined|\[object Object\]/)
const old=innovationReport({topic:'Legacy topic',assessment:{title:'Legacy finding'}},lookup)
assert.match(old,/Legacy topic/)
assert.match(old,/Legacy finding/)
assert.doesNotMatch(old,/undefined|\[object Object\]/)
console.log('Workspace checks passed: isolated archives, checkpoints, fallback, deletion and Markdown evidence.')

const tracked={calls:3,tokens:240,topic:'先前的课题'}
accountForCall(tracked,'read',{input_tokens:91,cached_input_tokens:32,output_tokens:6},1040)
accountForCall(tracked,'read',null,3800)
accountForCall(tracked,'propose',{input_tokens:4,output_tokens:9},800)
assert.equal(tracked.tokens,350)
assert.equal(tracked.calls,6)
assert.deepEqual(usageRows(tracked).map(r=>[r.name,r.tokens,r.calls,r.cached,r.seconds,r.unmetered]),
  [['全文精读',97,2,32,5,1],['理论评估',13,1,0,1,0]])
assert.match(innovationReport(tracked,new Map()),/缓存 32/)
assert.match(innovationReport(tracked,new Map()),/1 次无用量信息/)
