// Local, deterministic research notes. The English and Chinese formulations
// share the same hypotheses. No paper content is inferred from its title.
const cases = [
  {
    match: /再保|分保|自留额|超赔|止损|reinsur|retention|stop[ -]?loss|excess.of.loss|treaty/i,
    summary: ['For an uncapped treaty, the relevant statistic is the mean positive difference between the retention and the loss. A finite cap changes the derivative of the retained cost.', '在无限额合同中，决定自留额的是自留额与损失之差的正部期望，加入限额后自留成本的导数将发生变化。'],
    en: [
      'When does a loading determine a unique retention?',
      'A higher retention cuts the reinsurance bill but changes the volatility of retained claims. We ask whether a proportional loading alone pins down an interior choice when the insurer also prices variance.',
      'Let X denote one nonnegative loss with a continuous distribution, unbounded support and finite second moment. For d ≥ 0 set Y(d) = min(X,d). The premium is (1 + θ) E[(X − d)₊], θ > 0. Minimise J(d) = E[Y(d)] + (1 + θ) E[(X − d)₊] + c Var[Y(d)], where c > 0 is measured in inverse currency units.',
      'The minimiser solves E[(d − X)₊] = θ/(2c). Two portfolios with the same mean loss need not have the same optimal retention.',
      'Write S(d) = Pr(X > d). Differentiating the first two truncated moments gives S(d) and 2d S(d), respectively. Thus J′(d) = S(d){2c E[(d − X)₊] − θ}. The expectation is zero up to the lower endpoint, then increases strictly to infinity. Since S(d) > 0, the derivative changes sign exactly once.',
      'A treaty with a finite layer limit L pays min((X − d)₊,L). Does the single crossing survive under increasing failure rates? The retained loss now rises again above d + L, so the derivative above cannot settle this question.',
      'Fix the loss unit and loading. Compare the root with a grid minimum for exponential and lognormal losses of equal mean, then introduce the cap. Two separated strict local minima for a capped treaty with a Weibull shape above one would refute the single-crossing extension. Use the uncapped case as a numerical control.'
    ],
    zh: [
      '超赔再保险的最优自留额何时唯一？',
      '提高自留额能节省分保费，却会改变自留损失的波动。在保险人同时计入方差成本时，比例附加费率是否足以确定唯一的内部最优解？',
      '设单笔损失 X 非负，分布连续，支撑无上界且二阶矩有限。对 d ≥ 0，记 Y(d) = min(X,d)。分保费为 (1 + θ) E[(X − d)₊]，其中 θ > 0。最小化 J(d) = E[Y(d)] + (1 + θ) E[(X − d)₊] + c Var[Y(d)]，其中 c > 0 的单位是货币单位的倒数。',
      '最优自留额满足 E[(d − X)₊] = θ/(2c)。两个组合即便损失均值相同，最优自留额也可能不同。',
      '记 S(d) = Pr(X > d)。自留损失的一、二阶原点矩对 d 的导数分别为 S(d) 和 2d S(d)，故 J′(d) = S(d){2c E[(d − X)₊] − θ}。括号中的期望在分布下端点及以下为零，之后严格递增至无穷。由于 S(d) > 0，导数恰好变号一次。',
      '若合同赔款限于 min((X − d)₊,L)，当损失分布的失效率递增时，导数还会只变号一次吗？损失超过 d + L 后自留部分重新上升，原推导不能直接沿用。',
      '固定货币单位和附加费率，在同均值的指数分布和对数正态分布下比较方程根与网格最优解。再引入限额，并以无限额情形校验程序。若在形状参数大于一的威布尔损失分布下发现限额模型有两个分离的严格局部极小值，便可否定扩展猜想。'
    ],
    ideas: [
      ['限额会改变最优自留额的唯一性吗？','在费率不变时缩小赔偿层宽度，检查目标导数是否多次变号。','reinsurance retention'],
      ['尾部误设对分保决策的影响有多大？','固定期望损失，分别拟合对数正态和帕累托尾部，在同一留出期比较总成本。','reinsurance tail','How sensitive is the retention choice to a misspecified loss tail?','Fit lognormal and Pareto tails with the same overall mean. Compare the total costs of their implied retentions on a common test period. Include losses below the attachment point when evaluating the first-order condition.'],
      ['恢复保费会抵消分层保障吗？','把事件到达顺序纳入年度模拟，分离首次赔付与恢复保费的边际贡献。','reinsurance premium','Can reinstatement charges offset the benefit of a narrower layer?','Simulate the order of events over a treaty year and compare the same layers with and without reinstatement charges. A change in the sign of the cost difference would reverse the ranking.']
    ]
  },
  {
    match: /准备金|赔款发展|赔付发展|流量三角|赔付三角|reserving|\breserves?\b|chain[ -]?ladder|\bibnr\b|run[ -]?off|claims development|loss triang/i,
    summary: ['The local response of log reserves depends on two features of the payment schedule, its mean delay and its dispersion.', '支付期限的均值与离散程度分别决定准备金对数的一阶和二阶响应。'],
    en: [
      'Calendar-year inflation and the timing of reserve payments',
      'Two portfolios can carry equal reserves and respond differently to a common inflation shock. We quantify how much of the difference comes from the timing of future payments.',
      'At a fixed valuation date, let wₜ ≥ 0 be the present value of projected incremental claims payable t years ahead, t = 1,…,T. Assume a positive total R(0), fixed discount factors and no change in settlement timing. A permanent shift δ in annual log inflation gives R(δ) = Σₜ wₜ exp(tδ).',
      'The first derivative of log R at zero equals the payment-weighted mean delay. Its second derivative equals the payment-weighted variance of delay.',
      'Normalise wₜ to pₜ = wₜ/R(0). Differentiating twice gives R′(0)/R(0) = Σₜ t pₜ and R″(0)/R(0) = Σₜ t² pₜ. Subtracting the square of the first ratio gives the second derivative of log R. With all payments in one year the curvature vanishes.',
      'If higher inflation accelerates settlements, can a model based on fixed payment dates overstate the first-order sensitivity? The missing derivative is the response of the payment weights to the shock.',
      'Reconstruct payments using only triangles available at each valuation date. Compare fixed and responsive timing against later calendar diagonals. Report reserve error by development age. A larger estimated slope under responsive timing would contradict an overstatement claim in that portfolio.'
    ],
    zh: [
      '日历年通胀冲击与赔款准备金的支付期限',
      '两个组合的准备金相同，对同一通胀冲击的反应却可能不同。本文考察未来赔款支付时点能解释多少差异。',
      '固定评估日，令 wₜ ≥ 0 为未来第 t 年增量赔款的预测现值，t = 1,…,T。假设合计现值 R(0) 为正，贴现因子与结案时点不变。年对数通胀率永久上移 δ 后，R(δ) = Σₜ wₜ exp(tδ)。',
      'log R 在零点的一阶导数为按赔款现值加权的平均支付期限，二阶导数为支付期限的加权方差。',
      '令 pₜ = wₜ/R(0)。逐项求导得 R′(0)/R(0) = Σₜ t pₜ，R″(0)/R(0) = Σₜ t² pₜ。第二项减去第一项的平方即得 log R 的二阶导数。若赔款都在同一年支付，曲率为零。',
      '如果通胀加快结案，固定支付时点模型是否会高估一阶敏感度？需要单独推导赔款权重随冲击变化所产生的导数项。',
      '按评估日截断赔款三角形，用当时已知的信息估计固定时点与可变时点模型，再按后续日历年对角线回测。分发展期报告准备金误差。若可变时点模型估计的斜率更大，则该组合不支持高估假说。'
    ],
    ideas: [
      ['结案提速会抵消通胀冲击吗？','固定初始准备金，按评估日重建赔款三角形，比较固定与可变结案速度下的敏感度。','claims reserving'],
      ['尾因子估计是否掩盖长尾险的不确定性？','逐步截短观察窗，在最后几个发展期比较固定尾因子与随机尾因子的区间覆盖率。','tail factor','How much reserve uncertainty comes from estimating the tail factor?','Vary the final development age and recompute the outstanding payment weights. Compare the coverage of reserve intervals under fixed and estimated tail factors on the same future diagonals.'],
      ['逐案信息何时能改善链梯法预测？','在同一评估日封存数据，分离个案特征与新增发展期带来的预测增益。','chain ladder','When can individual claim information improve chain-ladder forecasts?','At each valuation date, fit models with identical development histories. Add claim characteristics to the second model alone. Compare the predicted cash flows and realised errors at each payment horizon.']
    ]
  },
  {
    match: /养老|退休|年金计划|养老金|pension|retirement|defined benefit|funding ratio|asset.liability/i,
    summary: ['Once value and duration match, the sign of the local surplus is determined by the difference in convexity whenever that difference is nonzero.', '现值与久期匹配后，只要凸性差非零，它就决定小幅冲击下盈余的符号。'],
    en: [
      'Residual funding risk after matching duration',
      'A pension plan can match the present value and duration of its liabilities while leaving a material exposure to the shape of benefit payments. We isolate the residual under parallel shifts.',
      'Let aₜ and bₜ denote deterministic asset and benefit cash flows at dates 1,…,T. At continuously compounded flat yield y the surplus is S(y) = Σₜ (aₜ − bₜ) exp(−yt). Assume S(y₀) = S′(y₀) = 0. No contributions or rebalancing occur during the stress.',
      'If K = Σₜ t² (aₜ − bₜ) exp(−y₀t) is negative, either sign of a sufficiently small nonzero yield shift produces a deficit.',
      'Taylor expansion gives S(y₀ + h) = h² K/2 + O(|h|³). The finite payment horizon bounds the third derivative near y₀. The quadratic term therefore fixes the sign when K ≠ 0. At K = 0 the expansion gives no sign restriction.',
      'Does a key-rate hedge still reduce the worst shortfall once annuitants select their retirement dates in response to rates? Rate-dependent benefit cash flows introduce additional first-order terms.',
      'Start with a duration-matched bond portfolio. Compare parallel shifts of both signs and a curve twist. Revalue with fixed and endogenous retirement dates. Reject a uniform improvement claim if the key-rate hedge has a larger worst deficit at equal initial cost.'
    ],
    zh: [
      '久期匹配后养老金计划的剩余缺口',
      '即使资产与负债的现值和久期都匹配，给付在时间上的分布仍可能产生缺口。本文考察平行利率冲击下的剩余风险。',
      '设 aₜ 和 bₜ 分别为第 t 期确定性资产现金流和养老金给付，t = 1,…,T。连续复利平坦收益率 y 下的盈余为 S(y) = Σₜ (aₜ − bₜ) exp(−yt)。假设 S(y₀) = S′(y₀) = 0，压力期内不追加缴费或再平衡。',
      '若 K = Σₜ t² (aₜ − bₜ) exp(−y₀t) 为负，足够小且非零的双向利率冲击都会造成缺口。',
      '泰勒展开给出 S(y₀ + h) = h² K/2 + O(|h|³)。支付期有限，故 y₀ 附近三阶导数有界。当 K ≠ 0 时二次项决定符号。若 K = 0，则无法据此判断方向。',
      '若领取人会依据利率改变退休时点，关键利率对冲还能缩小最坏情形的缺口吗？此时给付现金流的一阶响应必须重新纳入推导。',
      '从久期匹配的债券组合出发，分别设定双向平行冲击和曲线扭转情景。对固定和内生退休时点分别估值。若初始成本相同时关键利率对冲的最坏缺口更大，即可否定其一致改善的猜想。'
    ],
    ideas: [
      ['久期匹配后还有多大的养老金缺口？','固定初始成本，在曲线扭转和双向平移下比较久期与关键利率对冲。','pension'],
      ['领取人择时如何改变负债久期？','比较固定退休年龄与利率相关的退休决策，分离贴现与给付时点的影响。','pension retirement','How does retirement timing change pension liability duration?','Hold the discount shock fixed. Revalue benefits at fixed retirement dates and under rate-dependent retirement. Compare the resulting slopes with the fixed-cash-flow derivative.'],
      ['平滑缴费会把负担推向年轻队列吗？','保持给付规则相同，按出生队列比较不同平滑期下的净缴费现值。','pension sharing','Does smoothing contributions shift the burden to younger cohorts?','Hold the benefit schedule constant. Extend asset cash flows to include contributions. Compare the present value of net contributions by birth cohort across smoothing periods. A lower burden for younger cohorts would contradict a uniform transfer claim.']
    ]
  },
  {
    match: /死亡|长寿|(?<!非)寿险|寿命|生存|年金|生命表|mortality|longevity|annuit|survival|(?<!non[ -])life insurance|life table|lee.carter/i,
    summary: ['In a two-sign model, aligning annual shocks raises the value of payments exposed to more than one shock.', '在双符号模型中，对经历多次冲击的给付而言，各年冲击同向会提高其现值。'],
    en: [
      'Persistent mortality shocks and the value of a life annuity',
      'An annuity priced at the mean cumulative hazard need not equal its average price across scenarios. We ask how persistence alters this gap when the annual shock distributions are held fixed.',
      'For years t = 1,…,T let hₜ ≥ uₜ ≥ 0 be the baseline integrated hazard and shock amplitude. The realised hazard increment is hₜ + Zₜuₜ with equiprobable signs Zₜ = ±1. Benefits payable on survival have deterministic discounted amounts bₜ ≥ 0. Compare a common sign across years with independent signs.',
      'At every horizon the common-sign model gives at least as large an expected survival probability as the independent model. The annuity inequality is strict if a positive payment follows at least two nonzero shocks.',
      'With Hₜ = Σ(j=1,…,t) hⱼ, the two survival probabilities are exp(−Hₜ) cosh(Σ(j=1,…,t) uⱼ) and exp(−Hₜ) ∏(j=1,…,t) cosh(uⱼ). Apply cosh(a + b) = cosh(a) cosh(b) + sinh(a) sinh(b) for a,b ≥ 0 and sum with weights bₜ. With one shock the prices coincide.',
      'How far can the ordering be extended to serially dependent signs when discount factors also respond to mortality? A dependence restriction on the discount factor is needed before carrying the inequality into prices.',
      'Hold marginal shocks fixed. Enumerate sign paths for a short horizon, then vary persistence and the discount response independently. Compare the annuity values to a zero-persistence benchmark. A reversal at fixed marginal hazards rules out an unrestricted price ordering.'
    ],
    zh: [
      '死亡率冲击的持续性与寿险年金现值',
      '按平均累计死亡强度计价，所得年金现值可能偏离情景平均值。固定每年的冲击分布后，冲击持续性会怎样改变这一差额？',
      '在 t = 1,…,T 年，设基准年度累计死亡强度 hₜ 与冲击幅度 uₜ 满足 hₜ ≥ uₜ ≥ 0。实际年度增量为 hₜ + Zₜuₜ，符号 Zₜ 等概率取 ±1。生存给付的贴现额 bₜ ≥ 0 且确定。比较各年共用同一符号与各年符号独立两种情形。',
      '在每个给付时点，共同符号模型的平均生存概率不低于独立符号模型。若至少两个非零冲击之后存在正给付，年金现值的不等式严格成立。',
      '记 Hₜ = Σ(j=1,…,t) hⱼ。两种生存概率分别为 exp(−Hₜ) cosh(Σ(j=1,…,t) uⱼ) 和 exp(−Hₜ) ∏(j=1,…,t) cosh(uⱼ)。当 a,b ≥ 0 时，利用 cosh(a + b) = cosh(a) cosh(b) + sinh(a) sinh(b)，再按 bₜ 加权求和。只有一次冲击时，两种价格相同。',
      '若死亡率符号存在序列相关，且贴现因子也响应死亡率，价格排序还能成立吗？从生存概率推到价格前，需要明确贴现因子与死亡率的依赖条件。',
      '保持冲击边际分布不变，先枚举短期符号路径，再分别改变持续性与贴现响应。相对零持续性基准计算年金差价。若边际死亡强度不变却出现价格反转，就能否定无条件的价格排序。'
    ],
    ideas: [
      ['同样的年度死亡率冲击，持续性会抬高年金现值吗？','保持边际分布和给付不变，逐步提高冲击持续性，并检查相关贴现是否使价格排序反转。','mortality'],
      ['人口指数能对冲高龄被保险人的长寿风险吗？','按年龄和出生队列分组，在留出的高龄人群中比较对冲前后的负债尾部。','longevity hedge','Can a population index hedge longevity risk at advanced ages?','Split the common mortality shock into index and cohort components. Compare the tail of hedged and unhedged liabilities for older ages excluded from calibration, keeping the initial cost fixed.'],
      ['剔除异常死亡年份会低估预测区间吗？','固定预测跨度，滚动比较剔除、降权与保留异常年份时的分年龄覆盖率。','mortality forecast','Can excluding exceptional years narrow mortality intervals too far?','Using a fixed projection horizon, compare the empirical coverage of age-specific intervals when exceptional years are retained, excluded or downweighted. Check the implication for annuity cash flows.']
    ]
  },
  {
    match: /风险度量|风险测度|尾部|在险|资本配置|偿付能力|预期短缺|期望尾损|尾损|expected shortfall|value.at.risk|\b(?:tvar|cvar|var(?!\s*[([])|es|scr)\b|risk measures?|tail risk|distortion risk|solvency|capital allocation/i,
    summary: ['When exceedances exist, the size of the overstatement depends on the part of the quantile mass that belongs in the tail average.', '存在严格超额损失时，偏差取决于分位点上需要计入尾部平均值的那部分概率质量。'],
    en: [
      'Expected shortfall at a mass point in insured losses',
      'Limits and deductibles can put positive probability at the loss quantile. Averaging only the losses strictly above it may then overstate the cost assigned to the worst fraction of the portfolio.',
      'Let X ≥ 0 be integrable and let q = inf{x : F(x) ≥ α}, 0 < α < 1. Define ES as the average of the left quantile function from α to 1. Write p = Pr(X > q).',
      'ES = q + E[(X − q)₊]/(1 − α). If p > 0, the excess of E[X | X > q] over ES equals (F(q) − α){E[X | X > q] − q}/(1 − α).',
      'In the quantile integral, the interval from α to F(q) contributes q{F(q) − α}. The remainder contributes E[X 1{X > q}]. Dividing their sum by 1 − α gives both expressions. At p = 0 the strict conditional mean is undefined but ES equals q.',
      'Can a rounding correction recover latent tail loss when payments are recorded in bands? A contractual cap and reporting noise may generate the same observed atom. The two mechanisms must be identified separately.',
      'Start from known uncensored losses and impose rounding or a policy limit separately. Vary α across each jump. Compare strict exceedance, quantile integration and a proposed correction against the appropriate target. A correction that reduces rounding bias but raises error under a cap cannot be used for both mechanisms without qualification.'
    ],
    zh: [
      '保险损失分布存在概率质量点时的预期短缺',
      '免赔额与赔偿限额可能使分位点具有正概率。若只平均严格超过该点的损失，就可能高估最差一部分保单对应的平均损失。',
      '设非负损失 X 可积，q = inf{x : F(x) ≥ α}，0 < α < 1。将 ES 定义为左分位数函数在 α 至 1 之间的平均值，记 p = Pr(X > q)。',
      'ES = q + E[(X − q)₊]/(1 − α)。若 p > 0，严格超额条件均值 E[X | X > q] 与 ES 之差等于 (F(q) − α){E[X | X > q] − q}/(1 − α)。',
      '分位数积分中，α 至 F(q) 的贡献为 q{F(q) − α}，剩余部分为 E[X 1{X > q}]。相加并除以 1 − α 即得两式。若 p = 0，严格超额条件均值无定义，ES 仍等于 q。',
      '赔款按区间记录时，舍入修正能否恢复原始尾部风险？合同限额与记录误差可能生成相同的质量点，识别两种机制需要额外信息。',
      '从已知的完整损失出发，分别施加舍入和限额，令 α 横跨各跳点。根据各自目标，比较严格超额均值、分位数积分和候选修正。若修正仅减少舍入偏差，却增大限额情形下的误差，则不能将其无条件用于两类数据。'
    ],
    ideas: [
      ['分位点上的集中赔付会怎样改变尾部均值？','改变限额与分位水平，区分严格超额均值和分位数积分，并处理无严格超额样本的边界。','expected shortfall'],
      ['极端损失的依赖误设会改变资本分摊排序吗？','固定各险种的边际分布，仅替换尾部依赖结构，检查险种边际资本的排序。','capital allocation','Can tail dependence reverse the ordering of capital allocations?','Hold marginal losses fixed and change the dependence model. Recompute marginal expected shortfall contributions by line, explicitly allocating mass at the portfolio quantile. Check for a reversal in ranks.'],
      ['尾部样本稀少时，风险度量的排序可靠吗？','按年度分块重抽样，报告不同置信水平下的排序逆转频率。','risk measure','Are rankings of tail-risk estimates stable in small samples?','Resample calendar years in blocks. Report how often the ordering of estimated risks reverses at each confidence level. Repeat after removing the largest loss as a sensitivity check.']
    ]
  },
  {
    match: /定价|保费|费率|车险|公平|信度|可信度|赔款频率|索赔频率|保险欺诈|premium|pricing|ratemaking|tariff|credibility|fairness|telema|motor insurance|frequency|severity|\bglm\b/i,
    summary: ['Persistent correlation places an upper limit on the weight assigned to individual experience, even with a long claims history.', '当正相关持续存在时，即便拥有很长的赔付记录，个体经历的权重仍有低于一的上限。'],
    en: [
      'How correlated experience changes the credibility of a premium',
      'Repeated observations on a policyholder are less informative when residual claims move together. We quantify the effect of within-policy correlation on a linear estimate of the latent pure premium.',
      'Let M be a latent expected annual loss with mean μ and variance a > 0. Observe n ≥ 2 equal exposures Xᵢ = M + εᵢ. Conditional on M, residuals have zero mean, common variance v > 0 and common correlation ρ in [0,1). Treat the structural parameters as known.',
      'Among estimates z X̄ + (1 − z) μ the mean squared error for M is minimised at z = a/{a + v[ρ + (1 − ρ)/n]}. For ρ > 0, the limiting weight is strictly below one.',
      'Conditional centring makes the covariance of M and the mean residual zero. Summing the n variances and n(n − 1) off-diagonal covariances gives Var(ε̄) = v[ρ + (1 − ρ)/n]. The error is (1 − z)² a + z² Var(ε̄), a strictly convex quadratic. Its derivative yields the stated weight.',
      'With only one panel, policy heterogeneity and persistent residual variation may be confounded. Can a second observation regime identify the two components separately? Predicting another claim with a shared residual is a different target.',
      'Simulate panels with known M and matched marginal variances. Compare the independence weight and the correlation-adjusted weight using squared error for M. Repeat with estimated parameters and separate calibration samples. A reversal in the second comparison would limit the case for estimating an extra correlation parameter.'
    ],
    zh: [
      '相关赔付经历如何改变纯保费的信度权重？',
      '同一保单的赔款残差若同步变化，重复观测提供的信息就会减少。本文考察这种相关性对潜在纯保费线性估计的影响。',
      '令 M 为潜在年度期望损失，均值 μ、方差 a > 0。观测 n ≥ 2 个等暴露期的赔款 Xᵢ = M + εᵢ。给定 M，残差均值为零，共同方差为 v > 0，两两相关系数为 ρ ∈ [0,1)。先假设结构参数已知。',
      '在线性估计 z X̄ + (1 − z) μ 中，估计 M 的均方误差在 z = a/{a + v[ρ + (1 − ρ)/n]} 处最小。若 ρ > 0，即使观测期无限增长，极限权重也小于一。',
      '条件均值为零使 M 与平均残差不相关。合计 n 个方差和 n(n − 1) 个非对角协方差得 Var(ε̄) = v[ρ + (1 − ρ)/n]。均方误差为 (1 − z)² a + z² Var(ε̄)，它是严格凸二次函数，令导数为零即得权重。',
      '仅有一组面板时，保单异质性可能与持续的残差波动混淆。引入第二种观测机制，能否分别识别两项？若目标改为预测共享残差的下一笔赔款，最优权重需重新推导。',
      '在已知 M 的模拟面板中匹配边际方差，按估计 M 的均方误差比较独立权重和相关修正权重。再用独立校准样本估计参数并重复比较。若第二次排序逆转，就需限定额外估计相关系数的适用范围。'
    ],
    ideas: [
      ['连续多年无赔款，保费信度应趋近于一吗？','区分潜在纯保费与下一期实际赔款，比较残差相关下两类预测目标的最优权重。','credibility'],
      ['分组校准能否在续保时保持稳定？','按承保年留出样本，在风险组内比较预测赔款与实际赔款总额，单列退保选择效应。','insurance pricing','Does group calibration persist at renewal?','Compare aggregate predicted and observed claims within groups in a later underwriting year. Recalculate the calibration error for renewals and exits separately when follow-up data permit.'],
      ['低暴露保单是否主导模型排名？','分别采用按保单和按暴露量加权的误差，检查短期保单是否导致模型排名逆转。','ratemaking','Can low-exposure policies determine the ranking of pricing rules?','Relax equal exposure by introducing short contracts. Compare policy-weighted and exposure-weighted errors for the two pricing rules, then remove the shortest contracts and check whether the ranking survives.']
    ]
  },
  {
    match: /破产|盈余过程|风险过程|\bruin\b|lundberg|surplus process|risk process|dividend/i,
    summary: ['A uniform conditional bound on exponential moments controls the probability of first passage, even when the law of the next loss depends on past claims.', '即使下一期损失的分布受既往赔款影响，一致的条件指数矩约束仍能限制首次越界的概率。'],
    en: [
      'A finite-horizon ruin bound with dependent claim increments',
      'A capital buffer can be assessed over a fixed reporting horizon without treating net losses as independent. We ask which conditional restriction supports an exponential upper bound.',
      'For t = 1,…,T let Xₜ denote claims net of premiums observed by time t and Sₜ their running sum. Given the history through t − 1, assume E[exp(rXₜ) | history] ≤ 1 for a common r > 0. Initial capital u is positive.',
      'The probability that Sₜ reaches or exceeds u by T is at most exp(−ru). This convention counts exhaustion of the entire buffer as ruin.',
      'The process exp(rSₜ) is a nonnegative supermartingale starting at one. Stop at the first crossing or T, whichever comes first. Bounded stopping gives an expectation at most one, whereas each crossing contributes at least exp(ru). Dividing gives the bound.',
      'If r depends on a predictable regime, the weighted sum of increments need not cross the corresponding multiple of u. What additional control on regime changes restores a useful capital bound?',
      'Use a two-state finite loss model. Enumerate paths to compute crossing probabilities and verify the conditional moment restriction in each state. Then relax it while maintaining the unconditional restriction. Any breach would refute the unconditional extension.'
    ],
    zh: [
      '相依净损失下有限期破产概率的上界',
      '在固定报告期内评估资本缓冲，并不一定需要各期净损失相互独立。本文考察什么样的条件矩约束足以给出指数上界。',
      '设 t = 1,…,T，各期扣除保费后的净赔款为 Xₜ，累计值为 Sₜ。给定截至 t − 1 期的历史，假设存在共同的 r > 0 使 E[exp(rXₜ) | 历史] ≤ 1。初始资本 u 为正。',
      '在 T 期内 Sₜ 达到或超过 u 的概率至多为 exp(−ru)。这里把资本恰好耗尽也计为破产。',
      'exp(rSₜ) 是初值为一的非负上鞅。在首次越界时刻和 T 中取较小者停时。有界停时下期望至多为一，越界路径的贡献至少为 exp(ru)，两边相除即得上界。',
      '如果 r 随可预测的风险状态变化，即使累计损失越界，其加权和也未必达到相应阈值。需要对状态切换施加哪些额外约束？',
      '在双状态有限损失模型中枚举路径，计算越界概率并逐状态核查条件矩约束。随后仅保留无条件矩约束，若出现越界概率超过上界的情形，即可否定无条件扩展。'
    ],
    ideas: [
      ['净损失相依时，指数破产上界还成立吗？','固定边际损失分布，比较条件矩约束与无条件矩约束，寻找状态切换反例。','ruin probability'],
      ['年度检查会漏掉多少期中破产？','对同一批路径使用月末与年末监测，按赔款聚集程度分解漏报差。','ruin','How much ruin risk is missed by annual monitoring?','Evaluate the same surplus paths at monthly and annual intervals. Report missed first passages by degree of claim clustering. Verify that annual monitoring detects no more crossings than monthly monitoring.'],
      ['分红门槛如何影响注资尾部？','在相同预期分红下比较两种门槛规则，记录注资峰值及首次注资时点。','dividend','How do dividend barriers affect the tail of capital injections?','Extend the surplus recursion to include dividends and injections. Hold expected dividends constant and record the largest injection and time to first injection under two barrier rules.']
    ]
  },
  {
    summary: ['Increasing the number of policies within a year reduces only the policy-specific component of uncertainty.', '增加每年的保单数量只能降低保单特有的那部分不确定性。'],
    en: [
      'Comparing insurance decisions under common annual shocks',
      'A large number of policies need not imply a precise comparison of two insurance rules. We study the sampling error of the paired loss difference when policies share a calendar-year shock.',
      'Fix two rules before evaluation. For n policies in each of T years write Dᵢₜ = Aₜ + εᵢₜ for the difference in monetary loss between the candidate and baseline. Assume independent years, Var(Aₜ) = a, and mutually independent, centred residuals with variance v, independent of the year effects.',
      'The variance of the grand mean is a/T + v/(nT). Treating all policy years as independent understates it by a(n − 1)/(nT) when a > 0 and n > 1.',
      'Each annual mean contains the full year effect plus an average of n residuals. Its variance is a + v/n. Averaging T independent years divides this by T. The independence calculation instead gives (a + v)/(nT). Subtraction yields the difference. For a = 0 the difference vanishes.',
      'Can blocking by calendar year still give calibrated uncertainty when portfolios renew and loss dependence extends across years? The covariance between annual means then enters the variance.',
      'Define the two decisions and their common loss unit before splitting the data. Hold out whole years. Compare policy-level and year-level intervals under repeated panels with known average loss differences. Coverage below the nominal level under renewal dependence would challenge the year-block procedure.'
    ],
    zh: [
      '共同年度冲击下如何比较两种保险决策？',
      '大量保单未必足以精确比较两项保险规则。当同年保单共同承受冲击时，本文考察配对损失差的抽样误差。',
      '评估前固定两项规则。每年 n 张保单，共 T 年，候选规则相对基准的货币损失差为 Dᵢₜ = Aₜ + εᵢₜ。假设各年独立，Var(Aₜ) = a，残差相互独立，均值为零、方差为 v，且独立于年度效应。',
      '总平均值的方差为 a/T + v/(nT)。若 a > 0 且 n > 1，把所有保单年度视为独立会低估方差 a(n − 1)/(nT)。',
      '每个年度均值包含完整的年度效应和 n 项残差的平均值，故方差为 a + v/n。对 T 个独立年度取均值后方差再除以 T。逐保单独立计算得到 (a + v)/(nT)，两者相减即得差额。',
      '当保单续保导致损失跨年度相依时，按日历年分块还能得到校准的区间吗？此时须将年度均值间的协方差纳入推导。',
      '划分样本前明确两种保险决策与统一的损失计量单位。按年度留出样本，在已知平均损失差的重复面板中比较逐保单和逐年度区间。若续保相依下年度分块覆盖率低于名义水平，则需修正该方法。'
    ],
    ideas: [
      ['保单数量增加能消除共同冲击的影响吗？','固定观察年数，增加每年保单数，比较逐保单与按年度分块估计的区间覆盖率。','common shock'],
      ['更低的预测误差会带来更低的保险成本吗？','在同一留出期分别按预测误差和实际合同成本排序，定位两种排名的分歧。','insurance prediction','Do lower prediction errors lead to lower insurance costs?','Compare forecast error and realised contract cost on the same test years. Record any reversal in the ranking and quantify the year-level uncertainty of both paired differences.'],
      ['跨年续保会夸大样本外增益吗？','对比随机划分、按投保人划分和整年留出，分离重复保单与时间漂移。','renewal','Do renewals inflate apparent out-of-sample gains?','Compare random, policyholder-level and calendar-year splits using the same loss function. Separate the effects of repeated policyholders and temporal drift by tracking which policies cross each split.']
    ]
  }
]

const focus = {
  IME: {
    en: 'Express the change in the objective in the same units as its economic cost. Identify the threshold at which an insurer would choose a different action.',
    zh: '将目标函数的变化与经济成本换算到同一单位，写明保险人在哪个阈值会改变决策。',
    pattern: /cost|decision|price|premium|retention|threshold|成本|决策|价格|保费|自留额|阈值/i
  },
  ASTIN: {
    en: 'Specify the insurance contract and give a reproducible calculation for a limiting case. Report where deviations from the benchmark become material.',
    zh: '交代保险合同条款，给出一个可复算的极限情形，并说明何时相对基准的偏差会影响实际选择。',
    pattern: /contract|treaty|policy limit|payment|benefit|insurance loss|claim|合同|给付|赔款|限额|赔付|保险损失/i
  },
  SAJ: {
    en: 'Separate the population result from its estimated counterpart. State which quantities are identifiable in a finite sample and how estimation affects the conclusion.',
    zh: '区分总体命题与样本估计，解释有限样本中哪些参数可以识别，哪些结论受估计误差影响。',
    pattern: /estimat|identif|sample|consistency|asymptotic|估计|识别|样本|一致性|渐近/i
  },
  NAAJ: {
    en: 'Specify a valuation date, the information available to the actuary on that date and a decision trigger. Compare the recommendation with the existing practice.',
    zh: '列出评估日、当时精算师可用的信息及触发决策的条件，并与现行做法比较。',
    pattern: /valuation date|practice|implementation|decision|portfolio|plan sponsor|assumption setting|评估日|实务|实施|决策|组合|现行|计划发起人/i
  }
}

const compact = value => String(value ?? '').replace(/\s+/g, ' ').trim()

function selectCase(topic, papers) {
  // A selected suggestion can mention several fields. Preserve its original context.
  const selected = cases.find(c => c.ideas.some(([title]) => topic.includes(title))
    || topic.includes(c.en[0]) || topic.includes(c.zh[0]))
  const direct = selected || cases.find(c => c.match?.test(topic))
  if (direct) return direct
  if (topic && !/^(?:保险|精算|保险精算|insurance|actuarial science)$/i.test(topic)) return cases.at(-1)
  const ranked = cases.slice(0,-1).map(c => [c, papers.filter(p => c.match.test(p.title)).length])
  ranked.sort((a,b) => b[1] - a[1])
  return ranked[0][1] ? ranked[0][0] : cases.at(-1)
}

export function ideas(topic = '', papers = []) {
  return selectCase(compact(topic), papers).ideas.map(([title,detail,query]) => ({ title, detail, query }))
}

function bibliography(paper) {
  const date = compact(paper.date).slice(0,4)
  const authors = (paper.authors || []).map(compact).filter(Boolean).join(', ')
  return [authors, date && '(' + date + ')', compact(paper.title), compact(paper.journal),
    paper.doi && 'https://doi.org/' + compact(paper.doi)].filter(Boolean).join(' · ')
}

export function draft(topic = '', journal = 'IME', papers = [], lang = 'en') {
  const zh = lang === 'zh'
  const name = compact(topic)
  const source = selectCase(name, papers)
  const [title, abstract, model, statement, proof, extension, test] = zh ? source.zh : source.en
  const choice = source.ideas.find(([question]) => name.includes(question))
  const variant = !!choice?.[3]
  const question = variant ? choice[zh ? 0 : 3] : extension
  const design = variant ? choice[zh ? 1 : 4] : test
  const emphasis = focus[journal] || focus.IME
  const leads = papers.filter(p => p?.title).map(bibliography)
  const result = ['# ' + (variant ? question : title)]
  const summary = source.summary[zh ? 1 : 0]
  const section = (heading, body) => result.push('## ' + heading, body)
  if (name && !(variant && zh && name === question)) result.push((zh ? '> 研究主题 · ' : '> Research brief · ') + name)
  section(zh ? '摘要' : 'Abstract', abstract + (zh ? '' : ' ') + summary)
  section(zh ? '1. 模型与假设' : '1. Model and assumptions', model)
  section(zh ? '2. 基准命题' : '2. Benchmark proposition', statement)
  section(zh ? '推导' : 'Derivation', proof)
  section(zh ? '3. 可检验的扩展问题（待证明）' : '3. Open extension — unproved', question)
  section(zh ? '4. 验证设计（尚未实施）' : '4. Proposed validation — no results yet', design)
  section(zh ? '5. 适用范围' : '5. Scope', zh
    ? '上述推导只覆盖所列基准模型。扩展问题尚未解决，未报告任何实证结果。需对照既有研究核实问题是否仍然开放。'
    : 'The derivation covers only the specified benchmark. The extension remains unresolved here. No empirical findings or claims of priority are made.')
  section((zh ? '修订备忘 · ' : 'Revision note · ') + journal, zh ? emphasis.zh : emphasis.en)
  section(zh ? '文献核查' : 'Literature checks', zh
    ? '查阅最接近的论文，记录原文中假设与结论的位置，再比较本文放宽了哪条条件及其后果。题录仅供检索。'
    : 'Locate the assumptions and conclusion of the nearest published result. Record their exact location and identify which restriction the proposed extension changes. Bibliographic leads alone do not establish novelty.')
  if (leads.length) result.push([...new Set(leads)].map(x => '- ' + x).join('\n'))
  return result.join('\n\n')
}

// Show a literal substring so that a reader can find the passage in the editor.
function snippet(text, pattern) {
  const m = pattern.exec(text)
  if (!m) return ''
  const pos = m.index
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1
  const lineEnd = text.indexOf('\n', pos)
  const limit = lineEnd < 0 ? text.length : lineEnd
  let start = Math.max(lineStart, pos - 52)
  let end = Math.min(limit, pos + Math.min(m[0].length, 45) + 85)
  // Extend a clipped word to its nearest boundary while bounding long URLs.
  while (start > lineStart && pos - start < 76 && /[A-Za-z0-9]/.test(text[start - 1])) start--
  while (end < limit && end - pos < 150 && /[A-Za-z0-9]/.test(text[end])) end++
  return text.slice(start, end).trim()
}

const technical = [
  '给出自留额与赔偿层上下限，核对分保费和自留损失是否同时计入成本。检查限额处的单侧导数。',
  '指明评估日、事故年与发展期。重建每个预测时刻可见的三角形，排除未来对角线的信息。',
  '注明给付时点、缴费规则及贴现曲线，检验资产与负债是否使用相同的冲击口径。',
  '交代年龄、时期、出生队列与生存给付时点。区分年度死亡概率和累计死亡强度。',
  '明确损失正负方向、置信水平与分位数定义，单独说明损失在阈值处有正概率的情形。',
  '明确保单的暴露量与计价单位。区分估计潜在纯保费与预测下一期实际赔款这两个目标。',
  '区分首次越界与期末不足，列明初始资本、时间跨度和资本恰好为零时的处理。',
  '明确保险决策、观察单位和时间跨度，说明不同方案的损失如何换算到同一口径。'
]

export function review(text = '', journal = 'IME', papers = []) {
  const raw = String(text)
  // Exclude the automatically generated reading list and revision reminders
  // from checks of the argument. Match title/section headings only as markers.
  const body = raw.split(/^[ \t]*(?:#{1,6}[ \t]*)?(?:\d+[. \t]+)?(?:References|Bibliography|Literature checks|文献核查|参考文献|Revision note · .+|修订备忘 · .+)[ \t]*$/im)[0]
    .replace(/^(?:#{1,6}\s+|> (?:Research brief|研究主题)).*$/gim, '')
  const check = (title, pattern, missing, present) => {
    const quote = snippet(body, pattern)
    return {title, detail: quote ? present : missing, found: Boolean(quote), quote}
  }
  const subject = technical[cases.indexOf(selectCase(raw.slice(0,3000).split(/\n## (?:文献核查|Literature checks)/i)[0], papers))]
  const emphasis = focus[journal] || focus.IME
  const results = [
    check('研究问题', /\b(?:we (?:ask|study|examine|investigate|assess|compare|quantify)|whether|objective|aims? to|research question|this (?:paper|study) (?:asks|examines|investigates|studies))\b|[?？]|本文(?:研究|考察|探讨|分析|比较)|能否|是否/i,
      '用一句话写出谁面对哪项保险决策、可选方案和拟比较的量。', '把这处研究动机与摘要结尾对读，确认两者指向同一个可回答的问题。'),
    check('精算口径', /\b(?:policy|claims?|loss(?:es)?|mortality|annuity|benefit|survival|pension|premium|capital|retention|reserve|insur\w+|reinsur\w+)\b|保单|赔款|赔付|损失|死亡|年金|生存|给付|保费|资本|自留额|准备金|保险|养老金/i,
      subject, subject),
    check('基准与理论增量', /\b(?:benchmark|baseline|extension|generalise|generalize|relax\w*|unlike|relative to|compared? (?:to|with)|in contrast)\b|基准|放宽|扩展|相比|推广|对照|相较/i,
      '先写下现有模型在原假设下的结论，再明确只改变哪一项条件，预期哪一步证明会失效。', '这里有比较线索。请给出最接近的文献及命题编号，分清已有结论、直接推论和仍待证明的扩展。'),
    check('假设与可识别性', /\b(?:assum\w*|suppose|independen\w*|integrable|finite (?:mean|variance|second moment)|conditional on|given that|let [A-Z])\b|假设|设[定为有]|设[一-龥A-Za-z ]|独立|可积|条件于|有限二阶矩/i,
      '在首个公式前列出随机变量、支持集、依赖关系和所需矩条件，并说明哪些参数能由观测数据识别。', '逐条标出假设在推导中的使用位置，尤其要检查总体参数已知与需要样本估计的区别。'),
    check('数学论证', /\b(?:proof|theorem|lemma|proposition|by (?:conditioning|differentiating|induction)|differentiat\w+|taylor expansion|yields the|implies that|it follows|supermartingale|dividing gives|bounded stopping|twice gives)\b|命题|定理|引理|证明|求导|展开|即得|相加|两边|可得|故[ ，]|因此|[=≤≥].{0,40}[=≤≥]/i,
      '为核心结论给出可检查的推导。若只是猜想，写出还缺哪一步论证。', '核对相邻两步推导所需条件，尤其是换序、取极限和条件期望。出现公式并不能验证推导正确。'),
    check('边界与反例', /\b(?:counterexample|limiting|boundary|reversal|special case|fails?|vanish\w*|refute|coincide|undefined|zero|when .{1,24} = 0)\b|反例|极限|边界|退化|为零|无定义|反转|否定|失效|趋于|不再成立/i,
      '挑一个参数趋于零、相关性消失或保障上限收紧的情形，检查结论能否还原到已知结果。', '明确这里是模型的边界、推导的例外还是实际反例。在结论中保留会改变判断的例外。'),
    check('验证设计', /\b(?:simulation\w*|simulate|out[ -]of[ -]sample|hold[ -]out|validation|backtest\w*|experiment\w*|calibrat\w*|training|enumerate|grid minimum|revalue|coverage|sensitivity analysis|reconstruct payments|hold marginal|uncensored|compare the coverage)\b|从已知|模拟|留出|回测|实验|校准|训练|枚举|网格|重新估值|分别估值|覆盖率|敏感性分析/i,
      '给出可复制的检验，注明基准方法、样本切分或模拟参数、比较指标，以及什么结果会推翻主张。', '区分计划和已执行的检验。若声称已有结果，请补足参数、样本时段、数据来源及可复算步骤。'),
    check('误差与不确定性', /\b(?:confidence interval|prediction interval|coverage|standard errors?|bootstrap|monte carlo error|uncertainty|credible interval|sampling error|estimation error|sensitivity analysis)\b|置信区间|预测区间|覆盖率|标准误|自助法|抽样误差|估计误差|模拟误差|不确定性|敏感性分析/i,
      '若报告估计值或模拟结果，请配套给出误差范围。纯理论稿可改为说明常数和收敛条件。', '说明区间或误差针对哪个量，区分过程波动、参数估计误差与有限次模拟的误差。'),
    check('文献依据', /\b10\.\d{4,9}\/\S+|\\cite\w*\{[^}]+\}|\[\d+(?:[ ,–-]\d+)*\]|[（(](?:[A-Za-z\u00C0-\u024F .&,\-]{1,55})?(?:19|20)\d\d[a-z]?[)）]/i,
      '正文中未识别到常见引文标记。' + (papers[0]?.title ? '先核实《' + papers[0].title + '》原文是否支持具体论断，再决定是否引用。' : '在借用模型、假设或数据处补上已核对的原始出处。'),
      '请逐条回查原文的页码、公式或命题。引文标记只能定位线索，不能证明文献支持该句。'),
    check(journal + ' 写作侧重', emphasis.pattern, emphasis.zh, emphasis.zh)
  ]
  const stock = snippet(body, /in (?:today.s|the (?:rapidly|ever).{0,20})|it is (?:important|worth|crucial) to (?:note|mention)|groundbreaking|revolutionary|game.chang\w+|to the best of our knowledge|the first (?:study|paper|to)|开创性|填补了?空白|首次提出|具有重要意义|众所周知|随着.{0,12}不断发展|值得注意的是|综上所述/i)
  results.push(stock
    ? { title: '学术表达', detail: '此处有笼统或优先性表述。用比较对象、成立条件和差异方向替换评价语，首创性须有检索证据。', found: false, quote: stock }
    : check('学术表达', /\b(?:if|when|under|whereas|given|unless|provided that|conditional on)\b|假如|若|在.{1,15}下|当.{1,24}时|给定|限定|只有/i,
      '把最强的结论改写为带有适用条件和比较对象的陈述，避免无依据的程度副词。', '注意结论句中是否保留了这里的限制条件。用变量名与方向描述差异，避免空泛评价。'))
  return results
}
