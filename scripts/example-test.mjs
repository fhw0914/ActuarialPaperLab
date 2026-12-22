// The calculator and manuscript switcher are exercised without a browser,
// model provider, storage, network access or the user's own documents.
import assert from 'node:assert/strict'
import {examplePage,exampleText,mountExample} from '../example.js'

const html=examplePage()
assert.match(html,/class="wrap inner actuarialExample"/)
assert.match(html,/零赔案，纯保费该归零吗/)
assert.ok(html.includes('https://wanzhengyan.github.io/StatsPaperEvo/demo/'))
assert.ok(!/<(?:script|link|img|iframe|object|embed)\b/i.test(html))
assert.equal(html.match(/https?:\/\//g)?.length,1)
assert.equal(html.match(/data-review-example=/g)?.length,2)
assert.equal(html.match(/type="range"/g)?.length,3)
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length)
for(const kind of ['draft','revision']){
  const link=html.match(new RegExp('download="credibility-'+kind+'[.]txt" href="data:text/plain;charset=utf-8,([^"]+)"'))
  assert.equal(decodeURIComponent(link[1]),exampleText(kind))
  assert.ok(html.includes('data-review-example="'+kind+'"'))
  assert.match(exampleText(kind),/Abstract\n\n.*[\s\S]+\n\n1\. Model[\s\S]+\n\n2\. /)
  assert.ok(!/[\u4e00-\u9fff]|https?:\/\/|<[^>]*>/.test(exampleText(kind)))
}
assert.throws(()=>exampleText('constructor'))
assert.match(exampleText('draft'),/establish that the claim intensity is zero/)
assert.match(exampleText('revision'),/affine functions/)
assert.match(exampleText('revision'),/R\(z\) = E/)
assert.match(exampleText('revision'),/CNY 66\.67/)
assert.ok(exampleText('revision').includes((200/(1+Math.E)).toFixed(2)))

// A tiny DOM stand-in exposing only the element methods used by the example.
function node(dataset={}){
  return {dataset,style:{setProperty(key,value){this[key]=value}},attr:{},listeners:{},
    addEventListener(k,fn){assert.ok(!this.listeners[k]);this.listeners[k]=fn},
    setAttribute(k,v){this.attr[k]=v},scrollIntoView(){this.scrolled=true},focus(){this.focused=true}}
}
const byId=new Map(ids.map(id=>['#'+id,node()]))
const el=id=>byId.get('#ex-'+id)
for(const [id,min,max] of [['n',1,40],['count',0,8],['z',0,100]])Object.assign(el(id),{min,max})
const kinds=['draft','revision'].map(exKind=>node({exKind}))
const parts=[0,1,2].map(exPart=>node({exPart:String(exPart)}))
const copies=['draft','revision'].map(copy=>node({copy}))
const root=Object.assign(node(),{
  contains:()=>true,querySelector:key=>byId.get(key),querySelectorAll:key=>({
    '[data-ex-kind]':kinds,'[data-ex-part]':parts,'[data-copy]':copies
  })[key]
})
const click=data=>root.listeners.click({target:{closest:()=>node(data)}})
const change=(id,value)=>{
  const x=el(id)
  x.value=value
  x.listeners.input({currentTarget:x})
}
const value=id=>Number(el(id).textContent.replace(/[,％%]/g,''))
const close=(x,y,eps=.00501)=>assert.ok(Math.abs(x-y)<eps,x+' != '+y)
const old=globalThis.document
try{
  globalThis.document={querySelector:s=>s==='[data-example-page]'?root:null}
  mountExample();mountExample()
  assert.equal(el('price').textContent,'66.67')
  assert.equal(el('raw').textContent,'0.00')
  assert.equal(el('best').textContent,'33.3%')
  assert.equal(el('drop').textContent,'66.7%')
  assert.equal(el('loss').textContent,'20,000.00')
  for(let n=1;n<=40;n++){
    change('n',n)
    const chart=el('chart').innerHTML
    const best=n/(n+10)
    close(value('best'),100*best,.051)
    close(value('drop'),100*(1-best),.051)
    for(const count of [0,1,8]){
      change('count',count)
      close(value('price'),best*1000*count/n+(1-best)*100)
      close(value('raw'),1000*count/n)
      assert.equal(el('chart').innerHTML,chart)
    }
    for(const z of [0,.33,.75,1]){
      change('z',100*z)
      // Average the conditional MSEs in the two-class counterexample.
      const mse=[0,.2].reduce((sum,rate)=>sum+((1-z)**2*(100-1000*rate)**2+1e6*z*z*rate/n)/2,0)
      close(value('loss'),mse)
      close(value('trial'),(1-z)*100+z*8000/n)
      assert.ok(!/NaN|Infinity|undefined/.test(el('chart').innerHTML))
    }
    click({exBest:''})
    close(value('loss'),100000/(n+10))
    assert.equal(value('price'),value('trial'))
    // A quadratic Bezier with a midpoint control on the axis must trace
    // exactly the risk curve, including when its minimum lies near an end.
    const curve=el('chart').innerHTML.match(/d="M([\d.]+),([\d.]+)Q([\d.]+),([\d.]+) ([\d.]+),([\d.]+)"/)
    const [,x0,y0,x1,y1,x2,y2]=curve.map(Number)
    close(x1,(x0+x2)/2)
    const y=(1-best)**2*y0+2*best*(1-best)*y1+best**2*y2
    close((174-y)/141*Math.max(10000,100000/n),value('loss'))
  }
  click({exReset:''})
  assert.equal(el('price').textContent,'66.67')
  assert.equal(el('z-value').textContent,'100.0%')
  assert.equal(el('count-value').textContent,'0 件')
  for(const part of ['0','1','2']){
    click({exPart:part})
    for(const kind of ['revision','draft']){
      click({exKind:kind})
      assert.equal(el('read').dataset.kind,kind)
      assert.ok(el('read').innerHTML.includes(exampleText(kind).split('\n')[0]))
      assert.ok(el('read').innerHTML.includes('0'+(+part+1)+' / 03'))
      assert.match(el('read').innerHTML,/<mark>.*<\/mark>/)
      assert.equal(parts[+part].attr['aria-pressed'],'true')
      assert.deepEqual(copies.filter(n=>!n.hidden).map(n=>n.dataset.copy),[kind])
    }
  }
  click({exToggle:''})
  assert.equal(el('read').dataset.kind,'revision')
  assert.ok(el('read').innerHTML.includes('53.79'))
  assert.ok(el('paper').focused)
  click({exJump:'proof'})
  assert.ok(el('proof').scrolled)
  click({exJump:'lab'})
  assert.ok(root.focused)
  assert.equal(examplePage(),html)
}finally{
  if(old===undefined)delete globalThis.document
  else globalThis.document=old
}
console.log('Offline example passed: both full texts, version and section controls, 40 exposures, conditional errors and SVG geometry.')
