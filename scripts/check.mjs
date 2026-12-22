// Run with Node 22.12 or newer. Does not make network requests.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {draft, review, ideas} from '../engine.js'
import {journals, indexPapers, search, bibtex} from '../library.js'
import {assist} from '../model.js'
import {readFile as readManuscript} from '../import.js'
const entries=JSON.parse(await readFile(new URL('../data/papers.json', import.meta.url)))
const data=indexPapers(entries)
assert.equal(new Set(entries.map(p=>p.doi)).size,entries.length)
for(const p of entries){
  assert.ok(journals[p.journal] && p.title && p.authors.length)
  assert.match(p.doi,/^10\.\d{4,9}\/\S+$/)
  assert.match(p.date,/^\d{4}-\d{2}-\d{2}$/)
}
for(const j of Object.keys(journals))assert.ok(entries.some(p=>p.journal===j))
assert.ok(search(data,'再保险').some(p=>p.title.toLowerCase().includes('reinsurance')))
assert.equal(search(data,'https://doi.org/'+data[0].doi)[0],data[0])
assert.ok(bibtex(data[0]).includes(data[0].doi))
let n=0
for(const term of ['再保险','赔款准备金','死亡率','养老金','保费定价','风险度量','破产概率','精算']){
  const list=ideas(term,[])
  assert.equal(list.length,3)
  for(const item of list){
    const leads=search(data,item.query).slice(0,3)
    assert.ok(leads.length,item.query)
    for(const lang of ['en','zh'])for(const j of Object.keys(journals)){
      const text=draft(item.title,j,leads,lang)
      assert.ok(text.startsWith('# ') && text.includes(leads[0].doi))
      const report=review(text,j,leads)
      assert.equal(report.length,11)
      assert.ok(report.every(r=>r.detail&&text.includes(r.quote)))
      n++
    }
  }
}
assert.ok(review('This is groundbreaking.', 'IME',[]).some(r=>r.title==='学术表达'&&!r.found))
assert.equal(await readManuscript(new File(['A\r\nB'],'test.md')),'A\nB')
await assert.rejects(readManuscript(new File(['x'],'test.doc')))
const params={key:'example-test',model:'mock',text:'Assume X has a finite mean.',journal:'SAJ',mode:'review'}
globalThis.fetch=async (url,options)=>{
  assert.equal(url,'https://openrouter.ai/api/v1/chat/completions')
  assert.ok(!options.body.includes(params.key))
  return Response.json({choices:[{message:{content:JSON.stringify({issues:[{title:'待检查',detail:'检查条件',quote:'unseen'}]})}}]})
}
assert.equal((await assist(params))[0].quote,'')
globalThis.fetch=async()=>Response.json({choices:[{message:{content:'invalid doi 10.1111/unknown'}}]})
await assert.rejects(assist({...params,mode:'revise'}),/DOI/)
console.log(`Checked ${entries.length} records and ${n} drafts, review extracts, file imports and mocked model calls.`)
