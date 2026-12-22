export const journals = {
  IME: {name: 'Insurance: Mathematics and Economics', zh:'保险：数学与经济学',publisher:'Elsevier', url:'https://www.sciencedirect.com/science/journal/01676687', color:'#11614e',cover:'Insurance:<br>Mathematics<br>and Economics'},
  ASTIN:{name:'ASTIN Bulletin',zh:'国际精算师协会会刊',publisher:'Cambridge University Press',url:'https://www.cambridge.org/core/journals/astin-bulletin-journal-of-the-iaa',color:'#92442f',cover:'ASTIN<br>Bulletin'},
  SAJ:{name:'Scandinavian Actuarial Journal',zh:'斯堪的纳维亚精算杂志',publisher:'Taylor & Francis',url:'https://www.tandfonline.com/journals/sact20',color:'#294e75',cover:'Scandinavian<br>Actuarial<br>Journal'},
  NAAJ:{name:'North American Actuarial Journal',zh:'北美精算学刊',publisher:'Society of Actuaries · Taylor & Francis',url:'https://www.tandfonline.com/journals/uaaj20',color:'#754263',cover:'North American<br>Actuarial<br>Journal'}
}
const dictionary={
  '再保险':'reinsurance', '自留额':'retention','保险定价':'pricing ratemaking', '保费':'premium ratemaking', '定价':'pricing ratemaking','保单':'policyholder policy',
  '长寿':'longevity', '死亡率':'mortality', '死亡':'mortality','寿险':'life insurance','年金':'annuity annuities','健康险':'health', '人寿':'life',
  '非寿险':'non-life', '非寿':'non-life','财险':'property casualty','养老金':'pension retirement','养老':'pension retirement','退休':'retirement',
  '准备金':'reserving reserve ibnr','赔付':'claim loss','赔款':'claim','理赔':'claim','巨灾':'catastrophe catastrophic',
  '破产':'ruin insolvency','偿付能力':'solvency','风险度量':'risk measure','风险分担':'risk sharing','风险分摊':'risk sharing','尾部':'tail',
  '厚尾':'heavy-tailed','重尾':'heavy-tailed','风险':'risk','损失':'loss','车险':'motor automobile','相依':'dependence copula',
  '可信度':'credibility','信度':'credibility','退保':'lapse surrender','保费厘定':'ratemaking pricing','机器学习':'machine learning','深度学习':'deep learning',
  '神经网络':'neural network','气候':'climate','公平':'fairness discrimination','联结':'copula', '分红':'dividend','投资':'investment','保险':'insurance','精算':'actuarial'
}
const entries=Object.entries(dictionary).sort(([a],[b])=>b.length-a.length)
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[‐–—]/g,'-')
const stop=new Set('in is an of the and by with model modelling models a for to or on at under from are as using new case approach via this based'.split(' '))
function terms(q){
  let s=norm(q), groups=[]
  for(const [cn,en] of entries) if(s.includes(cn)){groups.push(en.split(' '));s=s.replaceAll(cn,' ')}
  const words=s.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g)||[]
  for(const w of new Set(words.filter(w=>!stop.has(w))))groups.push([w])
  return groups.length?groups:[[norm(q.trim())]]
}
export function indexPapers(data){
  return data.map(p=>({...p,search:norm([p.title,...p.authors,p.journal,p.doi].join(' ')),heading:norm(p.title)}))
}
export function search(data,q='',related=false){
  if(!q.trim())return related?[]:data
  const raw=norm(q.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,''))
  const keys=terms(q).slice(0,40)
  const weight=keys.map(g=>1+Math.log(1+data.length/(1+data.filter(p=>g.some(k=>p.heading.includes(k))).length)))
  const ranked=[]
  for(const p of data){
    const value=related?p.heading:p.search
    let c=0,score=0
    keys.forEach((g,i)=>{if(g.some(k=>value.includes(k))){score+=weight[i];c++}})
    if(value.includes(raw))score+=1000
    if(score>0&&(related||c===keys.length||score>=1000))ranked.push([score,p])
  }
  return ranked.sort((a,b)=>b[0]-a[0]).map(v=>v[1])
}
export const fmt=n=>n.toLocaleString('en-US')
export const doiLink=p=>'https://doi.org/'+encodeURI(p.doi).replaceAll('#','%23').replaceAll('?','%3F')
export function bibtex(p){
  const clean=s=>s.replace(/[{}]/g,'').replace(/[&%_$#]/g,c=>'\\'+c)
  return '@article{'+p.journal+p.date.slice(0,4)+'_'+p.doi.split(/[./]/).pop().replace(/\W/g,'')+',\n'+
    Object.entries({author:p.authors.join(' and '),title:'{'+clean(p.title)+'}',journal:journals[p.journal]?.name||clean(p.venue||''),year:p.date.slice(0,4),doi:p.doi}).map(([k,v])=>'  '+k+' = {'+(k==='author'?clean(v):v)+'}').join(',\n')+'\n}'
}
