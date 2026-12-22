// One self-contained teaching example. The adjustable calculation is separate
// from the two fixed submissions, so a downloaded paper matches the review copy.
const manuscripts={
  draft:{
    title:'Zero Claims and the Experience Rate',
    sections:[
      {heading:'Abstract',mark:1,paragraphs:[
        'A fleet has recorded no claims over five vehicle-years. We consider a pure premium for one further vehicle-year when each claim costs CNY 1,000. We use the historical claim count per vehicle-year as the rate for the coming year.',
        'Five claim-free vehicle-years establish that the claim intensity is zero. We therefore assign a zero pure premium to this fleet.',
        'Keywords · experience rating, claim frequency, pure premium'
      ]},
      {heading:'Model and pricing rule',mark:3,paragraphs:[
        'Let Λ denote the annual claim intensity of a fleet. Conditional on Λ, the count N for n vehicle-years has a Poisson distribution with mean nΛ. The claim count in a further vehicle-year is independent of the observed count given Λ and has conditional mean Λ.',
        'Write c = 1,000 for the fixed cost of a claim. The target pure premium is cΛ. The portfolio mean intensity is 0.10 and its variance is 0.01. Our estimate uses only the observed rate.',
        'P = cN/n,     E[P | Λ] = cΛ.',
        'Conditional unbiasedness makes P optimal under squared error among all affine functions of the count.'
      ],formula:2},
      {heading:'Implications for pricing',mark:1,paragraphs:[
        'For the fleet at hand, N = 0 and n = 5. The experience rate yields CNY 0, whereas the portfolio mean would give CNY 100. Any positive allowance for portfolio experience raises the estimate.',
        'Moving the experience rate toward the portfolio mean increases expected squared error for every fleet.',
        'The calculation concerns claim costs alone. Expenses and capital charges are excluded.'
      ]}
    ]
  },
  revision:{
    title:'A Credibility Premium after a Claim-Free History',
    sections:[
      {heading:'Abstract',mark:1,paragraphs:[
        'A fleet has recorded no claims over five vehicle-years. We estimate its expected claim cost for one further vehicle-year. Claims cost CNY 1,000 each. In a heterogeneous portfolio, a zero count can occur even when the fleet has positive claim intensity.',
        'Among affine functions of the observed count, the premium minimizing portfolio mean squared error is CNY 66.67 for this history. The pure experience estimate is zero.',
        'The result uses known portfolio moments. A two-point example distinguishes the affine estimate from the conditional mean given the count.',
        'Keywords · linear credibility, experience rating, pure premium'
      ]},
      {heading:'Model and linear credibility',mark:4,formula:3,paragraphs:[
        'Let Λ be a nonnegative annual claim intensity with mean μ = 0.10 and variance v = 0.01 across fleets. Exposure n > 0 is fixed. Given Λ, the historical count N has law Poisson(nΛ). A further vehicle-year has conditional mean count Λ and is independent of the history given Λ. For a fixed claim cost c = 1,000, the target is cΛ.',
        'Set X = N/n. For a fixed slope cz, the intercept minimizing expected squared error is E[cΛ − czX] = c(1 − z)μ. Hence it suffices to consider P(z) = c[(1 − z)μ + zX].',
        'The residual X − Λ has conditional mean zero and conditional variance Λ/n. It is therefore uncorrelated with Λ − μ. Expanding the square and averaging over both the fleet and its history gives',
        'R(z) = E[(P(z) − cΛ)²] = c²[(1 − z)²v + z²μ/n].',
        'The quadratic coefficient is positive. The unique minimizer is z* = nv/(nv + μ) = n/(n + 10), giving P(z*) = 1,000(N + 1)/(n + 10).',
        'At n = 5, the experience weight is one third. With N = 0 the premium is CNY 66.67. At this exposure R(z*) is one third of R(1), a comparison averaged over all possible histories.'
      ]},
      {heading:'Counterexample and scope',mark:1,formula:3,paragraphs:[
        'Consider a portfolio in which half the fleets have Λ = 0 and half have Λ = 0.20. These intensities give exactly the two moments used above.',
        'For fleets with Λ = 0 the count is always zero. The experience estimate has zero conditional error, while the credibility estimate is positive for every finite n. A lower portfolio risk need not mean a lower risk for each fleet.',
        'For five claim-free vehicle-years the likelihoods of the observed history in the two classes are 1 and exp(−1). With equal prior probabilities the conditional mean claim cost is',
        'E[cΛ | N = 0, n = 5] = 200/(1 + exp(1)) ≈ CNY 53.79.',
        'The conditional mean depends on the mixing law. The affine premium uses only its first two moments. We have not accounted for estimation of those moments, changes in fleet composition or variation in claim severity.'
      ]}
    ]
  }
}

const comments=[
  {tab:'摘要',issue:'零赔案能证明零风险吗？',
    review:'若年出险强度为 0.20，五个车年都无赔案的概率仍约为 36.8%。原稿把一次观察当成了对真实强度的证明。',
    change:'把结论限定为给定模型下的估计。写明比较对象、损失准则和估计值，读者就能核查 66.67 元从何而来。',
    check:'P(N = 0 | Λ = 0.20) = exp(−1)'},
  {tab:'模型与推导',issue:'无偏就能使均方误差最小吗？',
    review:'条件无偏只说明估计误差的条件均值为零。要比较两种估计，还需计算赔案随机性和车队间差异带来的误差。',
    change:'先对每个斜率求出最优截距，再证明交叉项为零。这样才能说明最优性覆盖所有关于赔案数的仿射估计。',
    check:'E[(X − Λ)(Λ − μ)] = 0'},
  {tab:'反例与局限',issue:'组合平均更优，单个车队也更优吗？',
    review:'设一半车队的真实强度为零，另一半为 0.20。前一类永远没有赔案，纯经验估计恰好正确，向组合均值收缩反而增加误差。',
    change:'用同一组均值和方差构造两点分布。算出五车年零赔案下的条件均值 53.79 元，说明最优线性估计仍有适用边界。',
    check:'200 / (1 + e) ≈ 53.79'}
]

export function exampleText(kind){
  if(!Object.hasOwn(manuscripts,kind))throw new Error('请选择初稿或修订稿。')
  const {title,sections}=manuscripts[kind]
  return [title,...sections.flatMap((s,i)=>[(i?i+'. ':'')+s.heading,...s.paragraphs])].join('\n\n')
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const pct=x=>(x*100).toFixed(1)+'%'
const arrow='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>'
const base={n:5,count:0,z:1}
function estimate({n,count,z}){
  const best=n/(n+10)
  const risk=w=>10000*(1-w)**2+100000*w*w/n
  return {n,count,z,best,risk,raw:1000*count/n,premium:1000*(count+1)/(n+10),
    trial:100*(1-z)+z*1000*count/n,drop:1-risk(best)/risk(1)}
}

function graph({risk,best,z}){
  const upper=Math.max(risk(0),risk(1))
  const x=w=>57+365*w,y=w=>174-141*risk(w)/upper
  const curve='M'+x(0)+','+y(0)+'Q'+x(.5)+',174 '+x(1)+','+y(1)
  const guide=(w,selected)=>`<line x1="${x(w)}" x2="${x(w)}" y1="${y(w)}" y2="174" stroke="${selected?'#a95c2d':'#087358'}" stroke-width="1.2" stroke-dasharray="3 4"/>
    <circle cx="${x(w)}" cy="${y(w)}" r="${selected?5:5.7}" fill="${selected?'#b76832':'#087358'}" stroke="#fff" stroke-width="2"/>`
  const size=v=>Math.round(v).toLocaleString('en-US')
  return `<svg viewBox="0 0 445 213" role="img" aria-label="组合均方误差曲线。最优权重 ${pct(best)}，最小均方误差 ${money(risk(best))} 元平方。当前权重 ${pct(z)}，均方误差 ${money(risk(z))} 元平方。">
    <defs><linearGradient id="exCurveFill" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="#71aa8d" stop-opacity=".32"/><stop offset="1" stop-color="#71aa8d" stop-opacity=".03"/>
    </linearGradient></defs>
    <g fill="#62716a" font-family="Arial, sans-serif" font-size="12">
      <text x="57" y="15">均方误差（元²）</text>
      ${[0,.25,.5,.75,1].map(t=>`<path d="M57 ${174-141*t}H422" stroke="#dce5df" stroke-width="1" ${t?'stroke-dasharray="3 3"':''}/>
        <text x="48" y="${178-141*t}" text-anchor="end">${size(t*upper)}</text>
        <text x="${x(t)}" y="197" text-anchor="middle">${t*100}%</text>`).join('')}
    </g>
    <path d="${curve}V174H57Z" fill="url(#exCurveFill)"/>
    <path d="${curve}" stroke="#116a52" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${guide(best,false)}${Math.abs(z-best)<1e-8?
      `<circle cx="${x(z)}" cy="${y(z)}" r="8.5" stroke="#b76832" stroke-width="1.6" fill="none"/>`:guide(z,true)}
    </svg>`
}

function manuscript(kind,index){
  const m=manuscripts[kind],s=m.sections[index],c=comments[index]
  return `<article class="exSheet" lang="en">
    <div class="exFolio"><span>${kind==='draft'?'Initial draft':'Revised note'}</span><span>0${index+1} / 03</span></div>
    <h3>${esc(m.title)}</h3>
    <h4>${index?index+'. ':''}${esc(s.heading)}</h4>
    ${s.paragraphs.map((p,k)=>`<p${k===s.formula?' class="exEquation"':''}>${s.mark===k?'<mark>'+esc(p)+'</mark>':esc(p)}</p>`).join('')}
    </article>
    <aside class="exNotes" aria-label="模拟评语与改稿说明">
      <span class="exKicker">模拟评语 · 0${index+1}</span>
      <h3>${c.issue}</h3><p>${c.review}</p>
      <div class="exCheck" lang="en">${c.check}</div>
      <h4>为什么这样改</h4><p>${c.change}</p>
      <button type="button" class="textLink" data-ex-toggle>对照${kind==='draft'?'修订稿':'初稿'}同一节 ${arrow}</button>
    </aside>`
}

const slider=(name,title,min,max,value,display,step=1)=>`
  <div class="exControl">
    <label for="ex-${name}">${title}</label><output for="ex-${name}" id="ex-${name}-value">${display}</output>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" id="ex-${name}">
  </div>`
const handoff=(kind,label)=>`<div class="exHandoff" data-copy="${kind}" ${kind==='draft'?'':'hidden'}>
  <a download="credibility-${kind}.txt" href="data:text/plain;charset=utf-8,${encodeURIComponent(exampleText(kind))}">下载${label} TXT</a>
  <button class="btn primary sm" type="button" data-review-example="${kind}">带${label}去模拟审稿 ${arrow}</button></div>`

export function examplePage(){
  const a=estimate(base)
  return `<div class="wrap inner actuarialExample" data-example-page tabindex="-1">
    <section class="exIntro">
      <div><div class="exKicker">保险精算　/　改稿示例</div>
        <h1>零赔案，纯保费该归零吗？</h1>
        <p>一支车队累计观察 5 个车年，没有发生赔案。先试算下一车年的预期赔款，再对照英文初稿和修订稿。</p>
      </div>
      <div class="exIntroNav">
        <button class="btn primary" type="button" data-ex-jump="paper">对照两稿 ${arrow}</button>
        <button class="btn" type="button" data-ex-jump="proof">核对推导</button>
      </div>
    </section>
    <section aria-label="可调信度算例" class="exLab">
      <div class="exInputs">
        <div class="exTop"><h2>线性信度纯保费</h2><button type="button" class="textLink" data-ex-reset>重置算例</button></div>
        <div class="exPrice" aria-live="polite"><span>¥</span><strong id="ex-price">${money(a.premium)}</strong><small>/ 车年</small></div>
        <div class="exBlend" aria-live="polite">纯经验 <b id="ex-raw">${money(a.raw)}</b> 元，组合均值 <b>100.00</b> 元</div>
        <div class="exBar" aria-hidden="true"><div id="ex-weight" style="width:${pct(a.best)}"></div></div>
        <div class="exBarLabels"><span>自身经验 <b id="ex-best">${pct(a.best)}</b></span><span>组合均值 <b id="ex-pool">${pct(1-a.best)}</b></span></div>
        ${slider('n','累计暴露 n',1,40,base.n,'5 车年')}
        ${slider('count','历史赔案数 N',0,8,base.count,'0 件')}
        <p class="exSmall">每次赔款固定为 1,000 元。算例采用虚构组合，未计费用与风险附加。</p>
      </div>
      <div class="exRisk">
        <div class="exTop"><h2>怎样分配经验权重？</h2><button class="textLink" type="button" data-ex-best>取最优值</button></div>
        <div class="exLegend"><span>最优权重</span><span>试选权重</span></div>
        <div id="ex-chart">${graph(a)}</div>
        ${slider('z','试选经验权重 z',0,100,100,'100.0%','any')}
        <div class="exTrial" aria-live="polite">试选纯保费 <b id="ex-trial">${money(a.trial)}</b> 元，均方误差 <b id="ex-loss">${money(a.risk(a.z))}</b> 元²。</div>
        <p class="exSmall">相对纯经验估计，最优权重使组合均方误差降低 <strong id="ex-drop">${pct(a.drop)}</strong>。误差对所有可能的赔案数取平均，改变观测值 N 不会移动曲线。</p>
      </div>
    </section>
    <p class="exNotice">原创教学案例 · 试算、阅读和下载均在本页完成，不消耗模型额度。模拟评语已预先写好。</p>

    <section class="exChapter" id="ex-paper" tabindex="-1" aria-label="英文稿件对照">
      <div class="exKicker">01　/　逐节改稿</div>
      <div class="exHeading"><h2>同一份观察，两种结论</h2>
        <div class="exVersion" role="group" aria-label="手稿版本">
          <button type="button" data-ex-kind="draft" aria-pressed="true">初稿</button>
          <button type="button" data-ex-kind="revision" aria-pressed="false">修订稿</button>
        </div>
      </div>
      <p class="exIntroText">两稿均固定为 5 车年、0 件赔案。初稿故意保留推理错误，切换版本可在同一节核对标亮的句子。</p>
      <div class="exIndexes" role="group" aria-label="手稿章节">
        ${comments.map((c,i)=>`<button type="button" data-ex-part="${i}" aria-pressed="${i===0}"><span>0${i+1}</span>${c.tab}</button>`).join('')}
      </div>
      <div class="exRead" id="ex-read" data-kind="draft">${manuscript('draft',0)}</div>
      <div class="exBelow"><p>送审时会带入当前版本的完整英文稿，不含评语。确认生成报告后才使用模型。</p>
        ${handoff('draft','初稿')}${handoff('revision','修订稿')}
      </div>
    </section>

    <section class="exChapter" id="ex-proof" tabindex="-1" aria-label="核对线性信度推导">
      <div class="exKicker">02　/　逐步核对</div>
      <div class="exHeading"><h2>为什么给自身经验三分之一的权重？</h2>
        <button class="textLink" type="button" data-ex-jump="lab">回到试算 ${arrow}</button>
      </div>
      <p class="exIntroText">用五车年零赔案的基准案例推导。设车队年出险强度 Λ 的组合均值 μ = 0.10，方差 v = 0.01。给定 Λ，赔案数 N 服从均值为 nΛ 的泊松分布。</p>
      <div class="exProofGrid">
        <article><h3>先确定估计目标</h3>
          <p>每次赔款 c = 1,000 元，目标是下一车年的条件预期赔款 cΛ。令 X = N/n。固定斜率 cz 后，令平均误差为零得到最优截距 c(1 − z)μ。</p>
          <div class="exFormula">P(z) = c[(1 − z)μ + zX]</div></article>
        <article><h3>把两种误差分开</h3>
          <p>给定 Λ，X − Λ 的均值为零，方差为 Λ/n。因此它与 Λ − μ 不相关。将 P(z) − cΛ 平方后取组合平均，交叉项消失。</p>
          <div class="exFormula">R(z) = c²[(1 − z)²v + z²μ/n]</div></article>
        <article><h3>求出唯一最低点</h3>
          <p>令导数为零，得到 zv + zμ/n = v。二阶导数 2c²(v + μ/n) 为正。代入 n = 5，最优权重为 1/3，纯保费为 66.67 元。</p>
          <div class="exFormula">z* = n / (n + 10)</div></article>
      </div>
      <aside class="exBoundary">
        <h3>一个反例，两个限制</h3>
        <p>假设一半车队的年出险强度为 0，另一半为 0.20。该分布恰好具有上述均值与方差。对零风险的那一半，纯经验估计永远为零，收缩估计却会高估。</p>
        <p>同样观察到五车年零赔案，两类车队的似然分别为 1 和 exp(−1)。在这个特定分布下，条件预期赔款为 <b>200 / (1 + e) ≈ 53.79 元</b>。66.67 元的最优性限于线性信度规则和组合平均损失。</p>
      </aside>
    </section>
    <p class="exCredit">本页的版本对照与参数试算受 <a href="https://wanzhengyan.github.io/StatsPaperEvo/demo/" target="_blank" rel="noopener noreferrer">StatsPaperEvo 教学示例 ↗</a> 启发。本文、算例与评语为本站原创。</p>
  </div>`
}

export function mountExample(){
  const root=document.querySelector('[data-example-page]')
  if(!root||root.dataset.mounted)return
  root.dataset.mounted='yes'
  const get=id=>root.querySelector('#ex-'+id)
  const text=(id,value)=>{get(id).textContent=value}
  const state={...base}
  const paint=()=>{
    const a=estimate(state)
    text('n-value',a.n+' 车年')
    text('count-value',a.count+' 件')
    text('z-value',pct(a.z))
    text('price',money(a.premium))
    text('raw',money(a.raw))
    text('best',pct(a.best))
    text('pool',pct(1-a.best))
    text('trial',money(a.trial))
    text('loss',money(a.risk(a.z)))
    text('drop',pct(a.drop))
    get('weight').style.width=pct(a.best)
    get('chart').innerHTML=graph(a)
    for(const id of ['n','count','z']){
      const input=get(id)
      input.value=id==='z'?100*a.z:a[id]
      input.style.setProperty('--portion',pct((input.value-input.min)/(input.max-input.min)))
      input.setAttribute('aria-valuetext',get(id+'-value').textContent)
    }
  }
  for(const id of ['n','count','z'])get(id).addEventListener('input',ev=>{
    state[id]=Number(ev.currentTarget.value)/(id==='z'?100:1)
    paint()
  })
  let kind='draft',part=0
  const compare=()=>{
    get('read').dataset.kind=kind
    get('read').innerHTML=manuscript(kind,part)
    for(const b of root.querySelectorAll('[data-ex-kind]'))b.setAttribute('aria-pressed',String(b.dataset.exKind===kind))
    for(const b of root.querySelectorAll('[data-ex-part]'))b.setAttribute('aria-pressed',String(Number(b.dataset.exPart)===part))
    for(const box of root.querySelectorAll('[data-copy]'))box.hidden=box.dataset.copy!==kind
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('button')
    if(!b||!root.contains(b))return
    const d=b.dataset
    if(d.exJump){
      const target=d.exJump==='lab'?root:get(d.exJump)
      target.scrollIntoView({block:'start'})
      target.focus({preventScroll:true})
    }else if(d.exReset!==undefined){
      Object.assign(state,base);paint()
    }else if(d.exBest!==undefined){
      state.z=state.n/(state.n+10);paint()
    }else if(d.exKind||d.exPart!==undefined||d.exToggle!==undefined){
      if(d.exKind)kind=d.exKind
      if(d.exPart!==undefined)part=Number(d.exPart)
      if(d.exToggle!==undefined)kind=kind==='draft'?'revision':'draft'
      compare()
      if(d.exToggle!==undefined){
        get('paper').scrollIntoView({block:'start'})
        get('paper').focus({preventScroll:true})
      }
    }
  })
  paint()
}
