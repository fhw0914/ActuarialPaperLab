import {journals} from './library.js'

// One vote per concept. A longer expression consumes its words before a
// broader one can claim them (e.g. non-life insurance, tail dependence).
// The first Chinese and English aliases are also the labels for the UI.
const subjects = [
  ['再保险|再保|分保','reinsurance|re-insurance|reinsurer|quota share|excess of loss'],
  ['非比例再保险|非比例分保','non-proportional reinsurance|nonproportional reinsurance|excess of loss'],
  ['比例再保险|比例分保|成数再保险','proportional reinsurance|quota share'],
  ['赔款准备金|未决赔款|未决准备金|准备金|赔款准备|赔款三角','reserving|loss reserve|claim reserve|run off triangle|loss triangle|claim triangle|ibnr|rbns'],
  ['死亡率|死亡力|死亡强度|死亡预测|预期寿命|预期余寿|生命表','mortality|life expectancy|life table|death rate|cause of death'],
  ['长寿风险|长寿','longevity'],
  ['养老金|退休金|养老保险|退休|养老年金','pension|retirement|decumulation|superannuation'],
  ['年金|年金化','annuity|annuitization|annuitisation'],
  ['互助养老|通提|汤提','tontine'],
  ['长期护理|长护险','long term care|ltc insurance'],
  ['非寿险|非人寿|非寿|财险|财产保险|财产险','non-life|nonlife|non-life insurance|non-life insurer|non-life assurance|general insurance|property insurance|casualty insurance'],
  ['寿险|人寿保险|人寿险','life insurance|life insurer|life assurance'],
  ['健康险|健康保险|医疗险|医疗保险|医保','health insurance|health care|healthcare|medical insurance|medical expenditure|morbidity'],
  ['失能保险|伤残险|失能险','disability'],
  ['车险|汽车保险|机动车|车辆保险','motor|auto insurance|automobile|car insurance|vehicle insurance|auto claim|telematics'],
  ['农业保险|农险|作物保险','crop insurance|agricultural insurance|weather index insurance'],
  ['网络保险|网络险|网络风险|网络安全|数据泄露','cyber|cybersecurity|cyberattack|cyberinsurance|data breach|network insurance'],
  ['巨灾|灾害保险|自然灾害','catastrophe|catastrophic|cat bond|natural disaster|disaster insurance'],
  ['气候|气象','climate|weather'],
  ['洪水|洪灾|洪涝','flood|flooding'],
  ['地震','earthquake|seismic'],
  ['退保|保单失效','lapse|surrender'],
  ['破产|毁灭概率','ruin|insolvency|bankruptcy|gerber shiu'],
  ['风险分担|风险分摊|风险共享|风险共担|风险共保|风险分配','risk sharing|risk pooling|risk exchange|residual risk sharing'],
  ['风险转移|风险转让','risk transfer'],
  ['违约风险|对手方风险|交易对手风险','default risk|counterparty risk'],
  ['社区保险|社区互助|相互保险|互助保险','community based insurance|mutual insurance|peer to peer insurance'],
  ['风险聚合|风险加总|风险集聚','risk aggregation|aggregate risk|aggregate loss|aggregate claim'],
  ['偿付能力|偿二代','solvency|capital requirement'],
  ['资本配置|资本分配','capital allocation|allocation of capital'],
  ['风险资本|资本要求|经济资本','risk capital|capital requirement|economic capital'],
  ['股利|分红|分息','dividend'],
  ['资产负债管理|资产负债匹配','asset liability|alm'],
  ['投资组合|资产配置|最优投资','portfolio selection|asset allocation|optimal investment|optimal portfolio'],
  ['保险欺诈|理赔欺诈|骗保','fraud|fraudulent'],
  ['保险合同|保险合约|最优保险','insurance contract|insurance design|optimal insurance|indemnity function|indemnification function'],
  ['指数保险|参数保险','index insurance|parametric insurance'],
  ['逆向选择','adverse selection'],
  ['道德风险','moral hazard|no sabotage'],
  ['系统性风险','systemic risk|systemic importance']
]
const aspects = [
  ['死亡率改善|死亡改善','mortality improvement|mortality decline'],
  ['多群体|多人口|多种群','multi population|multi country|multiple population'],
  ['凸保费|凸保费原理|凸保费原则','convex premium'],
  ['已发生未报告赔款|已发生未报告|已发生未报案','ibnr|incurred but not reported'],
  ['已报告未决赔款|已报案未决','rbns|reported but not settled'],
  ['保费预算|保费约束|保费上限|预算','premium budget|premium constraint|budget constrained|budget constraint'],
  ['边际赔付|边际赔偿','marginal indemnity|marginal indemnification|marginal ceded loss'],
  ['自留额|免赔额|自留水平','retention|deductible'],
  ['止损|超赔层','stop loss|excess of loss'],
  ['赔付限额|赔偿限额|赔付上限|限额合同','policy limit|limited stop loss|coverage limit|upper limit'],
  ['索赔频率|赔款频率|出险频率|出险次数|索赔次数|赔付频率|索赔频数|赔款次数|索赔件数','claim frequency|claim count|frequency severity|number of claims'],
  ['赔款金额|索赔强度|损失程度|赔款强度|案均赔款','claim severity|claim size|severity|loss size'],
  ['保费定价|保费厘定|费率厘定|费率制定|保险定价|定价|保费','pricing|ratemaking|rate making|premium|tariff|insurance price'],
  ['经验费率|经验定价|经验厘价|奖惩系统|无赔款优待','bonus malus|experience rating|experience ratemaking|no claims bonus'],
  ['延迟报案|迟报|报案延迟|报告延迟|延迟报告','reporting delay|reporting lag|delayed reporting|information delay|ibnr'],
  ['公平性|公平|歧视|偏见','fairness|fair pricing|discrimination|discriminatory|disparate impact'],
  ['可变年金|变额年金|变动年金','variable annuity'],
  ['风险度量|风险测度','risk measure|risk measurement|value at risk|expected shortfall'],
  ['分散化|分散效应|分散风险','diversification'],
  ['尾部风险|尾部损失','tail risk|tail loss|tail event'],
  ['对冲|套期保值','hedging|hedge|hedgeability'],
  ['利率','interest rate|yield curve|term structure'],
  ['通货膨胀|通胀','inflation'],
  ['预测','forecasting|forecast|prediction|predicting|predictive|projection|projecting'],
  ['线性风险分担|线性风险共享|线性风险共担|线性风险分摊','linear risk sharing|linear residual risk sharing|linear sharing'],
  ['理赔|索赔|赔款|赔付','claim|indemnity']
]
const techniques = [
  ['链梯法|链梯|链梯模型|链梯算法','chain ladder|chainladder|mack model'],
  ['Lee–Carter|李卡特|李卡特模型','lee carter'],
  ['Cairns–Blake–Dowd','cairns blake dowd|cbd model'],
  ['车联网|驾驶行为|驾驶数据','telematics|driving behavior|driving behaviour|usage based insurance|pay how you drive'],
  ['尾部相依|尾相依|尾部依赖|极值相依','tail dependence|tail dependency|tail copula|extremal dependence|asymptotic dependence'],
  ['重尾|厚尾|尾部加厚|尾部变厚','heavy tailed|heavy tail|fat tail|fat tailed|regular variation|regularly varying|extreme value'],
  ['极值理论|极值','extreme value|extremes|evt'],
  ['联结函数|连接函数','copula'],
  ['相依结构|依赖结构|相依|依存结构','dependence|dependent|dependency|copula'],
  ['扭曲风险度量|扭曲风险测度|扭曲风险|扭曲测度|扭曲保费|扭曲函数|失真风险','distortion|distortion risk measure|distorted risk measure|distorted'],
  ['在险价值|风险价值','value at risk|var'],
  ['预期短缺|期望短缺|条件尾部期望','expected shortfall|conditional tail expectation|tvar|cvar|tail value at risk|conditional value at risk'],
  ['可信度|信度|信赖度','credibility|credibilities|buhlmann'],
  ['广义线性模型|广义线性','generalized linear model|generalised linear model|glm'],
  ['广义加性模型|广义可加模型','generalized additive model|generalised additive model|gam'],
  ['机器学习','machine learning|deep learning|neural network|neural net|boosting|random forest|transformer|gradient boosted|xgboost'],
  ['深度学习|神经网络|深度神经网络','deep learning|neural network|neural net|transformer|lstm'],
  ['随机森林','random forest'],
  ['梯度提升','gradient boosting|gradient boosted|xgboost'],
  ['可解释性|可解释','interpretable|interpretability|explainable|explainability'],
  ['贝叶斯|贝氏','bayesian|bayes'],
  ['马尔可夫|马尔科夫','markov|markovian'],
  ['泊松|普瓦松','poisson'],
  ['Cramér–Lundberg','cramer lundberg'],
  ['Hawkes|自激过程','hawkes'],
  ['Wasserstein|瓦瑟斯坦','wasserstein'],
  ['Tweedie|特威迪','tweedie'],
  ['分位数回归','quantile regression'],
  ['蒙特卡洛','monte carlo'],
  ['生存分析','survival analysis|survival model'],
  ['随机控制|最优控制','stochastic control|optimal control'],
  ['最优传输|最优运输','optimal transport|martingale transport'],
  ['均值方差','mean variance'],
  ['博弈','game|game theoretic'],
  ['稳健性|稳健|鲁棒|分布鲁棒|模型不确定性|模糊厌恶','robust|robustness|robustly|ambiguity|model uncertainty|distributional uncertainty'],
  ['随机序|随机占优','stochastic order|stochastic dominance']
]

const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const inflections = {annuity:'annuit(?:y|ies)',frequency:'frequenc(?:y|ies)',indemnity:'indemnit(?:y|ies)',loss:'loss(?:es)?',claim:'claims?',policy:'polic(?:y|ies)'}
function pattern(phrase) {
  const words = phrase.split(/[ -]+/)
  return words.map((word,i) => inflections[word] || word + (i === words.length-1 && !word.endsWith('s') ? 's?' : '')).join('[^a-z0-9]+')
}
const groups = [subjects,aspects,techniques].flatMap((items,kind) => items.map(([cn,en]) => {
  const cnWords = cn.split('|').filter(s => /[\u4e00-\u9fff]/.test(s))
  const aliases = en.split('|')
  const prefix = ['life insurance','proportional reinsurance'].includes(aliases[0]) ? '(?<!\\bnon[- ])' : ''
  return {kind,label:cn.split('|')[0],term:aliases[0],cn:cnWords,en:aliases,
    test:new RegExp(prefix+'\\b(?:'+aliases.map(pattern).join('|')+')\\b')}
}))

// Prefer the literal query over a broad proxy (copula vs dependence,
// neural networks vs machine learning). Match aliases only on the title.
const byLength = words => words.sort((a,b) => b.word.length-a.word.length || (a.priority||0)-(b.priority||0))
const chinese = byLength(groups.flatMap(group => group.cn.map(word=>({group,word}))))
const english = byLength(groups.flatMap(group => group.en.map((word,priority)=>({group,word,priority,
  test:new RegExp('\\b'+pattern(word)+'\\b','g')}))))
function parse(text) {
  let input = normalize(text)
  const selected = new Set()
  for (const {word,group} of chinese) {
    if (!input.includes(word)) continue
    selected.add(group)
    input = input.replaceAll(word,' ')
  }
  for (const {test,group} of english) {
    input = input.replace(test,() => {selected.add(group); return ' '})
  }
  // "Claims" in "claims reserving" describes the subject, not a separate
  // requirement. Keeping it would lose "loss reserving" and overstate weak
  // matches to questions about dependent claims or their tail behaviour.
  const specific = [...selected].some(g=>g.kind===0 || g.term.startsWith('claim '))
  const result = [...selected].filter(g=>g.term!=='claim' || !specific).sort((a,b)=>a.kind-b.kind)
  if (result.length===1 && result[0].term==='forecasting') return []
  return result
}

export function starter(topic,papers,limit=6) {
  const query = String(topic ?? '').trim().slice(0,1500)
  const counts = Object.fromEntries(Object.keys(journals).map(k=>[k,0]))
  const doi = query.match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i)?.[1]?.toLowerCase()
  const selected = doi ? [] : parse(query)
  const directions = selected.filter(g=>g.kind!==2).map(g=>g.label)
  const methods = selected.filter(g=>g.kind===2).map(g=>g.label)
  const terms = selected.map(g=>g.term)
  const found = []
  const seen = new Set()
  const hasSubject = selected.some(g=>g.kind===0)
  const literal = normalize(query)
  // A question can explicitly name an article from a different application.
  // Don't let generic words or adjacent concepts filter that article out.
  const words = s=>' '+s.replace(/[^a-z0-9]+/g,' ').trim()+' '
  const input = words(literal)
  const multi = selected.length>=3
  const anchor = new Set(['credibility','reporting delay','bonus malus','chain ladder','lee carter','tail dependence',
    'distortion','mean variance','stochastic dominance','stochastic order','cairns blake dowd','stop loss','ruin','risk sharing'])
  if (selected.length || doi || input.length>=20) {
    for (const paper of papers) {
      if (!Object.hasOwn(counts,paper.journal) || !paper.doi) continue
      const id = paper.doi.toLowerCase()
      if (seen.has(id)) continue
      seen.add(id)
      if (doi && id!==doi) continue
      const title = paper.heading || normalize(paper.title)
      const hits = []
      for (const g of selected) {
        const word = g.test.exec(title)?.[0]
        if (word) hits.push({g,word})
      }
      const name = words(title)
      const named = !doi && name.length>=20 && name.trim().split(' ').length>=3 && input.includes(name)
      const related = multi && hits.some(h=>anchor.has(h.g.term))
      if (!doi && !named && !hits.length) continue
      // Domain specificity matters more than cross-journal representation.
      const primary=(!hasSubject||hits.some(h=>h.g.kind===0)) &&
        (!directions.length||hits.some(h=>h.g.kind!==2)) &&
        (!methods.length||hits.some(h=>h.g.kind===2)) &&
        (selected.length<=1||hits.length>=2)
      if (!named && !primary && !related) continue
      counts[paper.journal]++
      const matched = [...new Set(hits.map(h=>h.word))]
      const nearby = hits.some(({g,word})=>g.term==='heavy tailed' && word.startsWith('extreme'))
      const qualifier = !primary ? '专题线索，' : hits.length<selected.length ? '部分匹配，' : nearby ? '相邻术语，' : ''
      const reason = doi ? 'DOI 完全匹配' : named ? '研究问题中直接提及此题名' : qualifier+'题名含 '+matched.map(t=>'“'+t+'”').join('、')
      const direct = hits.filter(({g,word})=>word.startsWith(g.term) || literal.includes(word)).length
      const score = (named||title===literal ? 1000 : 0) + matched.length*20 + direct*2 +
        (related ? 15*hits.filter(h=>anchor.has(h.g.term)).length : 0) +
        hits.reduce((n,h)=>n+[3,1,2][h.g.kind],0)
      found.push({paper,matched,reason,score,named,primary,facets:hits.map(h=>h.g.term)})
    }
  }
  found.sort((a,b)=>b.score-a.score || b.paper.date.localeCompare(a.paper.date) || a.paper.doi.localeCompare(b.paper.doi))
  const featured=found.filter(row=>row.named)
  if(multi){
    for(const term of terms.filter(t=>anchor.has(t))){
      if(featured.some(r=>r.facets.includes(term)))continue
      const first=found.find(r=>r.facets.includes(term)&&r.matched.some(w=>w.startsWith(term)))||
        found.find(r=>r.facets.includes(term))
      if(first)featured.push(first)
    }
  }
  const rows=[...new Set([...featured,...found])]
  const relatedCount=rows.filter(r=>!r.primary&&!r.named).length
  return {directions,methods,terms,counts,total:found.length,relatedCount,
    entries:rows.slice(0,Math.max(0,limit)).map(({paper,matched,reason})=>({paper,matched,reason}))}
}
