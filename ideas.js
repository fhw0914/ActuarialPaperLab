import {journals,search} from './library.js'
import {starter} from './starter.js'

// These are proposed research designs, never findings attributed to the
// neighbouring papers. The last field ranks title cues within each subject.
const fields = [
  ['保险欺诈','fraud',[
    ['理赔抽查与选择偏差','只复核高分赔案时，怎样估计全组合的欺诈比例？','把已调查案件当作随机样本。','从低分组抽取少量随机复核样本。','用逆抽样概率加权估计组合欺诈率，推导给定调查成本下的分层抽样比例。','改变随机复核占比，记录偏差、方差和漏检金额。','从未接受抽查的群体无法靠加权恢复。',/detect|data|fraud/i],
    ['调查预算与大额漏赔','在固定调查人数下，应按欺诈概率还是预期追回金额选择案件？','按欺诈概率从高到低调查。','纳入可追回比例、赔款额和调查费用。','比较两种排序的交换条件，在异质成本下构造预算约束选择问题。','冻结同一批案件，比较净追回额和误查人数。','获赔金额不等于可追回金额。',/cost|claim|algorithm/i],
    ['重复投保与欺诈检测偏差','同一投保人多次出险会使逐案验证高估多少识别能力？','随机切分赔案训练和验证。','按投保人分组并留出未来期间。','用个体随机效应分解训练样本与验证样本的关联。','分别固定投保人与时间划分，比较固定误报率下的召回率。','调查口径变化也会改变已标注欺诈率。',/machine|learning|bayesian/i]
  ]],
  ['互助养老','tontine',[
    ['生存给付上限与事前公平','死亡率不同的成员同额出资时，什么上限还能保证相同的期望给付？','每个非空状态按固定份额分配全部资金。','允许份额随生存者身份变化，并限制管理人留存。','把状态预算与个人目标写成容量网络，推导成员组的必要界并检验充分性。','枚举三至五人组合，寻找个人界都成立但组界失效的情形。','须区分总给付上限和仅对死亡红利的限制。',/fair|equit|heterogen|cohort/i],
    ['共同死亡冲击与资金池规模','扩大资金池何时仍无法降低生存者给付的下行风险？','同龄成员独立生存，非空时等分余额。','匹配每人边际生存率，引入所有成员共同经历的冲击。','在指定成员生存条件下分解池规模与共同因子贡献的方差。','固定边际概率，逐步放大池规模并与无共同冲击情形比较。','随机抽取一位生存者与指定成员生存对应不同的条件分布。',/dependen|stochastic|longevity|mortality/i],
    ['提前终止对不同年龄组的补贴','余额触发提前清算时，哪些年龄组的预期净收益会变号？','按原到期日结算，期限内不退出。','设置最低存续人数，首次低于门槛时按账户余额清算。','递推存续人数和各组余额，反解保持各组现值不变的补偿额。','比较两年龄组在立即清算、从不清算与中间门槛下的现值。','若补偿之和不为零，需明确额外资金来源。',/terminat|bequest|participat|retirement/i]
  ]],
  ['赔款准备金','reserving|chain ladder|ibnr|rbns|reporting delay',[
    ['大额赔案迟报的准备金偏差','大额赔案越晚报案时，常规发展因子会低估多少未报赔款？','同一事故年的报案时滞与赔款金额独立。','允许大额与小额案件具有不同的时滞分布。','按赔款分层分解截断期望，推导偏差符号与可识别区间。','用已成熟事故年重建历次估值日，比较未报件数和未报金额。','未成熟年份无法单独识别尾部时滞与严重度。',/delay|ibnr|severity|amount/i],
    ['日历年通胀与链梯外推','通胀突然改变时，历史发展因子能否跨事故年使用？','链梯法按发展期共用赔款增长因子。','把日历年价格指数与赔付进度分开估计。','利用三角形的对角线结构推导参数可识别条件，再比较预测偏差。','滚动遮去末两条对角线，在平稳期和突变期分别计分。','事故年、日历年和发展期线性相关，须预设识别约束。',/chain|calendar|inflation|triangle/i],
    ['重开案件与准备金区间覆盖','已结案件可以重开时，一年期准备金区间会在哪些账龄失准？','结案后余额固定为零。','引入结案、重开和再次赔付的状态转移。','递推条件二阶矩，比较过程波动与参数估计误差。','按结案时长分组，在未来一年赔付上核对区间覆盖率。','若只有汇总三角形，重开和迟报通常无法分离。',/individual|micro|uncertaint|granular|settle/i]
  ]],
  ['车险与经验费率','motor|bonus malus|telematics|credibility|claim frequency|reporting delay',[
    ['迟报与动态信度权重','混合多个事故年的报案件数何时会让较早记录获得更高预测权重？','按事故年完整观察赔案件数，潜在强度相关性随间隔衰减。','仅观察报告年合计，并允许一部分赔案带有事故年标签。','推导报告序列的协方差，比较无约束和非负线性预测的权重次序。','枚举短历史，复核即时报告与全部标记两端的权重和预测误差。','权重反转可能来自暴露量差异，需要先固定暴露。',/credib|ordering|delay|lag|poisson/i],
    ['驾驶数据缺失与续保费率','高风险车主更易停传驾驶数据时，按里程计算的续保费率会偏向哪类人？','给定暴露里程后，设备失联与事故风险独立。','用共享随机效应连接停传和报案两个过程。','从观测纪录的选择概率推导费率偏差，给出敏感性界。','保持真实出险率不变，改变停传机制并按驾驶人留出验证。','没有独立里程记录时，少开车和停传很难区分。',/telematic|driv|behavio|usage|exposure/i],
    ['奖惩等级与小额赔案隐瞒','未来加费从哪个幅度起会抵消投保人提交小额赔案的收益？','所有超过免赔额的损失均报案，等级只由已报件数更新。','让投保人比较理赔净额与未来保费增量。','联立有限期递推与等级转移概率，求各等级报案阈值。','从零加费开始提高惩罚幅度，比较真实频率、报案频率和保费收入。','漏报与真实出险减少可产生相同的报案分布。',/bonus|malus|ratemaking|experience|claim frequenc/i]
  ]],
  ['再保险与赔偿合同','reinsurance|non-proportional reinsurance|proportional reinsurance|stop loss|insurance contract|marginal indemnity|convex premium|premium budget|policy limit|retention',[
    ['保费预算下的最优分保层','同时限制保费和最高赔付时，单一止损层何时仍使自留损失方差最小？','按期望赔款加成收费，赔偿和自留均随损失非降。','在同一预算下加入赔付限额和凸保费项。','对边际赔付写出变分条件，判断最优斜率在哪些损失区间切换。','用有限支撑损失直接优化，对照无上限和零凸费率两个特例。','一阶条件的充分性取决于可行集与收费函数的凸性。',/convex|budget|marginal|limit|stop.loss|indemni/i],
    ['重尾赔款与有限层保障缺口','损失分布尾部越厚，有限赔付层对极端自留损失的改善是否越小？','给定相同预期分保费，采用无上限止损合同。','固定保费并联动调整起赔点与层宽。','将自留损失的尾部期望写成生存函数积分，比较层宽增长与分位点增长。','在 Pareto 与对数正态损失下检验高置信水平近似误差。','尾均值不一定有限，分布参数须满足相应矩条件。',/heavy|tail|distort|excess|loss/i],
    ['灾损与再保险人同步违约','灾损与再保险人违约相关时，分散分保能否降低尾部自留损失？','单一再保险人按约足额偿付。','将同一分保层拆给两家存在共同违约冲击的对手方。','固定违约边际概率与总成本，推导不同回收率下的净损失界。','对照独立违约、完全同步违约与足额抵押三种状态。','若拆分改变报价，必须单列成本差额。',/default|counterparty|dependen|catastroph|insurer/i]
  ]],
  ['风险分担','linear risk sharing|risk sharing|community based insurance',[
    ['线性分担的公平约束','限制成员间的转移额度后，线性分担能否同时保持预算平衡和个体精算公平？','成员按固定比例承担总损失，允许常数补偿。','逐状态限制净转移，要求每人期望净转移为零。','对有限损失状态列出线性约束，用对偶证书识别阻碍公平的成员组。','从两人扩至三人，比较线性分担与逐状态自由分担的可行域。','须说明额度约束施加在净转移还是总承担额上。',/linear|fair|axiom|allocat/i],
    ['相依损失与成员退出激励','共同损失冲击逐步增强时，哪类成员会先拒绝按条件均值分担？','按总损失条件下的个人期望损失分摊。','设置按成员收取的费用与各自的外部投保选择。','用各成员无差异保费求可接受费用上界，分离相关性与风险厌恶。','固定边际损失，从独立到共同冲击比较参与约束。','无费用且偏好满足凸序比较时，需先核对已知的风险改善结论。',/dependen|conditional|optimal|heterogen/i],
    ['互助池储备与破产概率','跨期保留多少互助资金，才能在不提高缴费的条件下降低短期破产概率？','每期清算，亏损按固定比例分担。','允许池内结余滚存并设置最大储备。','对离散储备状态作有限期递推，求满足目标破产概率的最小上限。','比较零储备、足额储备和集中大额损失情形，并计入期末返还。','推迟分配具有时间成本，需比较贴现后的净负担。',/ruin|pool|community|mutual|pension/i]
  ]],
  ['网络保险','cyber',[
    ['共同服务商故障与累积赔款','多家客户共用服务商时，承保集中度何时使单次事故限额成为主要约束？','各客户分别出现独立的中断损失。','固定个体中断概率，引入服务商层面的共同故障。','按服务商条件化求总赔款的概率生成函数，再计算超限概率。','保持客户规模相同，比较集中和分散采购。','共同故障与同行业暴露可能混杂。',/contagion|dependen|accumul|portfolio/i],
    ['数据泄露迟报与续保费率','披露期限缩短时，如何辨别报案增加究竟来自风险上升还是报告加快？','泄露发生和报告时滞机制跨期稳定。','允许披露规则在给定日期发生变化。','构建按发生日和披露日划分的截断似然，检查强度与时滞能否分离。','模拟只改变时滞的制度切换，比较续保费率偏差。','未披露事件总量需由外部信息约束。',/breach|data|incident|frequency/i],
    ['网络险免赔期与中断保障','固定预期赔款时，等待期和金额免赔额如何影响长时间中断的未保损失？','按固定小时损失计费，损失与中断时长成正比。','引入恢复阶段不同的小时损失率。','比较两类赔偿函数的交点与尾部积分，求排序反转条件。','先验证恒定损失率下的等价性，再对恢复速度作压力测试。','中断时长精度不足会掩盖等待期附近的差别。',/loss|insurance|model|sever/i]
  ]],
  ['巨灾与指数保险','index insurance|crop insurance|flood|earthquake|catastrophe|climate',[
    ['指数触发点与基差风险','固定预期赔付后，单一触发点能否同时控制不同地区的漏赔风险？','各地区共用一个灾害指数和触发点。','允许地区损失对指数的响应与尾部相关性不同。','最小化各地区中最大的条件漏赔率，比较统一和分区触发点。','留出整次灾害事件，按地区检验大额损失未获赔的比例。','灾害次数少时，逐户随机拆分会高估精度。',/index|basis|crop|weather|trigger/i],
    ['空间累积与巨灾分保','忽略跨区共同冲击会令超赔层的期望赔款低估多少？','各地区损失边际已知，跨区独立。','加入共同事件并固定地区边际损失分布。','用止损变换比较总损失的有限层赔付，识别上限截断造成的反向效应。','比较独立、完全同步和局部聚集三种情形。','有限层赔付不全局凸，相关性增加未必提高保费。',/dependen|flood|earthquake|catastroph|spatial/i],
    ['非平稳灾害频率与续期定价','气候趋势改变后，历史经验应保留多少年才使续期纯保费误差最小？','用固定窗口内的平均事件频率定价。','令频率缓慢漂移或在未知年份跳变。','分解窗口长度对应的估计方差与漂移偏差，求两者的平衡点。','按年份滚动比较长窗口、短窗口与指数加权。','暴露增长和物价上涨应先从灾损趋势中剔除。',/climate|chang|frequency|trend/i]
  ]],
  ['死亡率与长寿','mortality|longevity|mortality improvement|lee carter|cairns blake dowd|multi population',[
    ['高龄死亡率的跨群体借力','小样本人群应在多大程度上沿用大样本人群的死亡率改善趋势？','各群体独立拟合年龄与时期效应。','共享长期趋势，保留各群体短期偏离。','在识别约束下分解合并估计的方差收益与趋势偏差。','按群体缩减暴露人数，逐年留出并比较死亡数偏差与区间覆盖。','共同年龄结构可能掩盖真实的群体差异。',/multi|population|age|lee.carter/i],
    ['短期死亡冲击与长期年金负债','死亡率冲击若会部分回落，永久更新趋势会使年金现值偏离多少？','按历史趋势外推年龄别死亡率。','把冲击分解为暂时偏离和永久趋势变化。','递推生存概率并计算年金因子对冲击持续期的敏感度。','留出冲击后年份，对比完全回落与永久持续两个边界。','短期数据可能无法区分缓慢恢复和永久改变。',/shock|pandemic|forecast|improvement|covid/i],
    ['长寿对冲的群体基差','参照人口与承保人口的死亡率趋势分离时，何时应减少长寿指数对冲？','按单一人口估计固定对冲比例。','令两群体共享趋势但存在独立的队列偏移。','由负债与对冲工具现值的条件协方差推导最小方差比例。','逐到期年比较未对冲、完全对冲与估计比例的残余方差。','利率波动会污染死亡率基差的测量。',/hedg|basis|longevity|swap/i]
  ]],
  ['年金与养老金','variable annuity|annuity|pension',[
    ['年金领取时点与选择效应','健康状况可影响领取时点时，统一转换因子会在群体间产生多大转移？','按组合生命表确定统一年金转换因子。','允许个体依据私有生存信息推迟领取。','联立领取阈值与参与人群的生存分布，检查收支平衡解。','比较随机领取和自主领取下各组的预期净现值。','领取差异也可能源自流动性需求。',/annuiti|fair|heterogen|selection/i],
    ['退休收入保底与顺序风险','资产终值相同时，回报先后次序如何改变保底给付成本？','按固定比例定期提取且没有保底。','加入最低提取额和账户耗尽后的保险给付。','用账户余额递推比较相邻回报交换前后的担保现值。','重排相同回报序列，对照零保底和高保底。','固定回报终值不等于固定含提取现金流的账户终值。',/guarantee|variable|withdraw|investment/i],
    ['养老金平滑与代际转移','缓慢调整待遇会把多大的资金缺口留给下一代？','按每期资金状况即时调整给付。','约束年度待遇降幅并允许缺口结转。','为相邻两代建立资产负债递推，计算满足终期偿付约束的调整区间。','对同一利率冲击比较不同平滑长度的分代净缴费。','截断末期会把未清偿缺口隐含留给模型外世代。',/pension|benefit|generation|retirement/i]
  ]],
  ['破产与股利','ruin|dividend|cramer lundberg',[
    ['股利支付与破产约束','给定有限期破产概率上限，单一股利屏障能否达到最优？','盈余超过固定屏障即支付差额。','允许屏障随剩余期数变化。','以剩余风险预算为状态做有限期递推，将结果与所有常数屏障比较。','枚举小型离散赔款模型，检验约束松弛与紧绑定时的收益差。','单纯调节惩罚系数可能遗漏非凸可行边界。',/dividend|barrier|control/i],
    ['赔款聚集与首次破产时点','长期平均赔款不变时，损失聚集会在多短的期限内改变破产风险排序？','赔案按齐次泊松过程到达。','改为在高低强度间切换的到达过程。','按初始环境分解首次越界概率并递推，比较短期展开式。','核对相同强度极限与极慢环境切换情形。','初始状态分布不同也会改变短期排序。',/renewal|markov|poisson|time/i],
    ['偿付宽限期与资本需求','允许短期负盈余后，宽限天数能替代多少初始资本？','盈余首次低于零即判为破产。','负盈余连续超过宽限期才触发清算。','增加已连续亏损时间作为状态，反解目标破产概率对应的初始资本。','对比零宽限、延迟清算和期间可注资三种规则。','连续亏损天数与累计亏损天数对应不同的破产事件。',/parisian|delay|capital|insolvency/i]
  ]],
  ['健康与护理保险','long term care|health insurance|disability',[
    ['失能持续期与护理准备金','康复率随失能时长下降时，忽略持续期会低估哪些年龄段的准备金？','转移强度只依赖年龄和当前状态。','加入本次失能持续期。','比较多状态递推与半马尔可夫递推的预期给付现值。','按失能起始时间分组回测支付天数，并核对恒定康复率极限。','左截断会让现存病例中过度代表长病程。',/care|disability|state|transition/i],
    ['医疗免赔额与重复就诊','年度累计免赔额与逐次免赔额对慢病人群的保障差异有多大？','每次就诊独立扣除免赔额。','给定相同预期赔付，改为全年合并扣减。','在共享健康因子下求就诊次数与费用的复合分布，比较自付额分位数。','固定年总费用，改变就诊次数和单次费用集中程度。','合同本身可能影响就诊次数。',/medical|health|cost|insurance/i],
    ['风险调整与高费用人群','加入诊断史后，高费用人群的预期承保亏损是否仍然集中？','用年龄和性别确定风险调整支付。','在预算中性下加入带误差的诊断信息。','推导诊断误分类率对组间净转移的影响。','按参保人留出，分层比较实际费用与调整支付的差额。','编码习惯的机构差异可能被误认作风险差异。',/adjust|health|expenditure|risk/i]
  ]],
  ['寿险与退保','lapse|life insurance',[
    ['利差冲击与集中退保','市场利率上升时，哪些保证利率档位最容易出现集中退保？','各保单按固定概率独立退保。','将共同利差因子与个体现金需求分开。','分解组合退保金额的条件方差并估计流动性分位数。','用相同平均退保率比较独立与共同冲击情形。','观察到的利差效应可能来自保单期限结构变化。',/lapse|surrender|interest/i],
    ['死亡与退保的竞争风险','低死亡风险客户更易退保时，剩余保单的死亡给付现值会改变多少？','退保与死亡给定年龄后相互独立。','让两类退出共享未观察到的个体特征。','给定观测退出强度，改变潜在相关关系并计算继续承保价值的敏感性。','比较随机留存和选择性留存后的在保死亡率。','仅凭首个退出原因难以识别潜在相关性。',/mortal|risk|lapse|duration/i],
    ['现金价值保证与寿险资本','退保现金价值下限何时使寿险负债对利率下降更加敏感？','按合同给付现金流贴现，不考虑提前退出。','加入可选择行使的现金价值保证。','在利率树上递推继续持有与退保价值，识别行权边界。','比较零保证、固定退保行为与最优行权三种久期。','实际投保人可能受流动性和交易摩擦限制。',/guarantee|valuation|contract|capital/i]
  ]],
  ['尾部风险与资本','tail dependence|copula|heavy tailed|extreme value|tail risk|risk measure|risk aggregation|capital allocation|risk capital|solvency|value at risk|expected shortfall|distortion|systemic risk',[
    ['尾部相依与分散化收益','边际损失和秩相关相同的组合会有多大的尾部资本差异？','按单一相依模型计算组合尾部均值。','选择具有相同秩相关但不同上尾相依的联结函数。','比较联合超阈概率与总损失尾部积分，寻找资本排序改变的阈值。','统一边际和秩相关，按置信水平报告估计误差与分散化收益。','有限阈值相关性不能直接替代渐近尾部相依。',/copula|dependen|diversif|aggregat/i],
    ['离散赔款下的资本分摊','损失在高分位点存在原子时，如何分配尾部风险资本并保持总额一致？','连续损失下按超过分位点的条件均值分配资本。','允许免赔额和赔付上限形成概率质量点。','把严格超过和恰好等于阈值的损失分开，用次梯度刻画可行分摊。','枚举两条业务线的联合分布，核对加总性及微小扰动下的稳定性。','若仅恢复既有的分位点随机化公式，增量有限。',/allocat|capital|shortfall|value.at.risk|solvency/i],
    ['极端损失截断与风险度量排序','大额损失只记录到限额时，两个组合的风险排序何时仍可识别？','损失可完整观察并采用固定扭曲函数。','只知超限概率及尾部矩上界。','在所有兼容尾部分布上求扭曲风险度量界，比较两组合区间。','构造观测分布相同但尾部不同的损失，寻找排序反例。','缺少矩约束时上界可能无穷。',/distort|extreme|tail|measure/i]
  ]],
  ['保险资产负债管理','asset liability|portfolio selection|interest rate',[
    ['负债久期与退保冲击','保单可提前退出时，按合同久期匹配资产会造成多大再投资缺口？','固定负债现金流，对齐资产和负债久期。','允许退保概率响应利率变化。','分解负债现值对利率的直接敏感度与退出行为的间接效应。','比较平行移位、曲线扭转与零退保弹性。','仅依靠利率历史无法识别退保弹性。',/liability|interest|duration/i],
    ['承保损失与投资尾部共振','赔付高峰与资产下跌重合时，最低流动性储备如何变化？','按独立的资产回报与赔付需求计算储备。','在边际分布固定时改变联合尾部。','推导变现后净盈余低于目标的概率界，反解现金持有量。','固定资产组合，对比独立与共同冲击下的资金缺口。','账面资本与实际可变现资产应分开。',/asset|invest|capital/i],
    ['调仓费用与保险组合再平衡','加入交易费用后，什么范围的资产配置偏离可以暂不调仓？','每期恢复到固定目标权重。','将按比例交易费用与负债现金支出放在同一期。','对有限期盈余目标作动态规划，比较调整和保持两种价值函数。','检查零费用极限，比较不同赔付高峰下的换手率与终期盈余。','模型须排除借款无限或卖空无限的策略。',/portfolio|strateg|allocation/i]
  ]],
  ['非寿险定价','non-life|pricing|claim severity|tweedie|fairness',[
    ['频率与案均损失的联合定价','同一风险因子同时影响频率与案均损失时，两部定价会在哪些保单上失准？','给定费率因子后，赔案件数与单次损失独立。','用共同随机效应连接两个过程。','分解条件纯保费中的协方差项，求忽略该项的偏差。','按暴露量分组，在下一保单年度比较预期和实际赔付。','按赔案抽样会改变高频保单的权重。',/frequency|sever|tweedie|glm/i],
    ['费率公平与组合收支平衡','去除受保护变量后，代理特征仍会在多大程度上造成组间费率差异？','在全组合校准纯保费。','同时要求预算平衡并限制可比风险组之间的费率差。','把费率修正写成带线性约束的加权投影，判断可行性并求误差代价。','固定比较组和容许差额，报告分组偏差及全组合收入。','不同公平口径可能互斥，需预先明确比较对象。',/fair|discrimin|bias|calibrat/i],
    ['费率更新上限与客户流失','限制续保涨幅会在多少个保单年度内造成持续的承保缺口？','每年立即更新到估计纯保费。','加入年度调价限幅和对涨幅敏感的续保概率。','递推各风险组的保单存量，分解限幅与客户选择造成的收入缺口。','比较无流失、随机流失和风险相关流失的累计差额。','保费变化与续保倾向的相关性不能直接解释为因果效应。',/pricing|premium|ratemaking|tariff/i]
  ]]
]

// Prefer product or decision terms to generic techniques in mixed titles.
// One strong match is required before method matches can affect ranking.
const topics = fields.map(([name,keys,plans])=>({name,keys:keys.split('|'),plans}))
const byKey = new Map(topics.flatMap(t=>t.keys.map(k=>[k,t])))
const broad = new Set(['pricing','fairness','claim','forecasting','robust','dependence','bayesian','markov','poisson','hedging','game'])
const aliases = [
  ['tontine',/生存(?:者)?基金|生存(?:者)?红利|互助年金|死亡红利|\bsurvivor (?:fund|credit)s?\b|\bmortality (?:pooling|credits?)\b/i],
  ['reserving',/损失准备|未报告赔案|\b(?:loss development|claims? development|loss reserving)\b/i],
  ['bonus malus',/经验定费|无赔款折扣|奖惩制/],
  ['reporting delay',/滞后报案|报案时滞|报案滞后/],
  ['risk sharing',/风险互助|风险分摊/],
  ['pricing',/保险费率|厘定费率|纯保费|保费定价/],
  ['linear risk sharing',/线性分摊/],
  ['health insurance',/医疗费用|门诊费用|\boutpatient costs?\b/i]
]
const unique = arr=>[...new Set(arr)]
const id = p=>p.doi.toLowerCase()
const valid = p=>p?.doi && p.title && Object.hasOwn(journals,p.journal)
const product = /\b(?:rate[- ]?making|(?:insurance|claims?|motor|p[& ]c|actuarial) pricing|pricing (?:of )?(?:insurance|claims?)|tariffs?|non[- ]?life|insurance premiums?)\b/i
function describe(text){
  const {terms}=starter(text,[],0)
  const extra=aliases.filter(([,re])=>re.test(text)).map(([k])=>k)
  const keys=unique([...extra,...terms])
  const anchors=keys.filter(k=>byKey.has(k)&&!broad.has(k))
  if(!anchors.length && keys.includes('pricing') &&
     (/保险定价|费率|纯保费|保费厘定|保费定价|定价公平|公平定价/.test(text)||product.test(text)))anchors.push('pricing')
  if(anchors.includes('pricing')&&keys.includes('fairness'))anchors.push('fairness')
  if(!anchors.length&&keys.includes('fairness')&&/fair pricing|保险公平/i.test(text))anchors.push('fairness')
  // A reporting lag belongs with reserving if no experience-rating context is present.
  const explicitMotor=anchors.some(k=>['motor','telematics','bonus malus','credibility'].includes(k))
  const area=anchors.includes('lapse')?byKey.get('lapse'):topics.find(t=>anchors.some(k=>t.keys.includes(k) &&
    !(k==='reporting delay'&&explicitMotor&&!t.keys.includes('motor'))))
  return {keys,anchors,area}
}

function neighbours(papers){
  const cache=new Map()
  return key=>{
    if(cache.has(key))return cache.get(key)
    const hits=new Map()
    for(const {paper,matched} of starter(key,papers,Infinity).entries){
      if(!matched.length || (key==='retention' && /customer retention|policyholder retention/i.test(paper.title)))continue
      hits.set(id(paper),matched[0])
    }
    for(const [term,re] of aliases)if(term===key)
      for(const p of papers){
        const match=re.exec(p.heading||p.title)
        if(match)hits.set(id(p),match[0])
      }
    cache.set(key,hits)
    return hits
  }
}

const context = [
  ['machine learning|deep learning|gradient boosting|random forest','将机器学习估计与相同信息集下的传统估计作样本外比较。'],
  ['heavy tailed|extreme value','在矩条件允许的范围内改变尾指数，检验结论的边界。'],
  ['distortion','比较两种扭曲函数下的风险排序。'],
  ['lee carter','以 Lee–Carter 模型作为死亡率预测的对照。'],
  ['chain ladder','以相同估值日的链梯估计为对照。'],
  ['robust|wasserstein','另给出分布扰动下的最坏情形界。'],
  ['bayesian','用不同先验下的后验预测检验结论的敏感性。']
].map(([keys,note])=>[keys.split('|'),note])

// For a paper outside the topic dictionary, use exact specialist title
// phrases only. The raw library search also matches substrings and authors.
const filler=/^(?:risk|risks|insurance|actuarial|with|under|model|models|modeling|modelling|pricing|analysis|based|methods?|optimal|general|theory|using|applications?|approach|estimation|financial|some|from|effects?|claims?|losses|life|study|data)$/
function phrases(text){
  const words=text.toLowerCase().split(/[^a-z]+/)
  const useful=w=>w?.length>=4&&!filler.test(w)
  return words.flatMap((w,i)=>useful(w)&&useful(words[i+1])?[w+' '+words[i+1]]:[]).slice(0,4)
}

// References are pinned. Only papers that share a relevant title concept
// can be suggested for a particular proposed question.
export function exploreIdeas({topic='',references=[],papers=[],oa={},shelf=new Map()}={}){
  const query=String(topic??'').trim().slice(0,1500)
  const library=new Map()
  for(const p of papers)if(valid(p)&&!library.has(id(p)))library.set(id(p),p)
  const pinned=new Map()
  for(const ref of references){
    if(!valid(ref)||pinned.has(id(ref)))continue
    pinned.set(id(ref),ref)
    library.set(id(ref),ref)
    if(pinned.size===3)break
  }
  const all=[...library.values()]
  const exact=query?starter(query,all,Infinity).entries.filter(r=>/DOI 完全匹配|直接提及/.test(r.reason)):[]
  const main=describe(query)
  const sources=[main,...[...pinned.values()].map(p=>describe(p.title))]
  if(!main.area)for(const {paper} of exact)sources.push(describe(paper.title))
  const terms=unique(sources.flatMap(s=>s.keys)).filter(k=>!['claim','forecasting'].includes(k))
  const active=sources.find(s=>s.area)
  const lookup=neighbours(all)
  const rows=new Map()
  const eligible=new Set()
  for(const [i,paper] of [...pinned.values()].entries()){
    rows.set(id(paper),{paper,score:3000-i,reason:'参照论文 '+(i+1)})
  }
  for(const {paper,reason} of exact)if(!rows.has(id(paper)))rows.set(id(paper),{paper,reason,score:2000})
  for(const [index,src] of sources.entries()){
    const {area,keys,anchors}=src
    if(!area)continue
    const primary=anchors.filter(k=>area.keys.includes(k))
    const secondary=keys.filter(k=>!primary.includes(k))
    const candidates=unique(primary.flatMap(k=>[...lookup(k).keys()]))
    for(const doi of candidates){
      const paper=library.get(doi)
      if(primary.every(k=>broad.has(k))&&!product.test(paper.title) &&
         !(lookup('fairness').has(doi)&&/premium/i.test(paper.title)))continue
      const relevant=primary.filter(k=>lookup(k).has(doi))
      const extra=secondary.filter(k=>lookup(k).has(doi))
      if(src===active)eligible.add(doi)
      const matched=unique([...relevant,...extra].map(k=>lookup(k).get(doi)))
      const reason=(index===0?'方向':index<=pinned.size?'参照 '+index:'指定题名')+
        (matched.length<keys.length?'部分匹配':'匹配')+'，题名含 '+matched.map(w=>'“'+w+'”').join('、')
      const exactTerms=relevant.filter(k=>lookup(k).get(doi).startsWith(k)).length
      const score=(index===0?80:40)+relevant.length*12+exactTerms+extra.reduce((s,k)=>s+(broad.has(k)?2:8),0)
      const row=rows.get(doi)
      if(!row)rows.set(doi,{paper,score,reason})
      else if(row.score<2000){
        if(score>row.score){row.reason=reason;row.score=score}
        row.score+=2
      }
    }
  }
  for(const [index,text] of [query,...[...pinned.values()].map(p=>p.title)].entries()){
    if(sources[index].area)continue
    for(const phrase of phrases(text)){
      const word=new RegExp('\\b'+phrase.replace(' ','[^a-z0-9]+')+'\\b')
      for(const paper of search(all.filter(p=>p.heading),phrase,true)){
        if(!word.test(paper.heading)||rows.has(id(paper)))continue
        if(!terms.includes(phrase))terms.push(phrase)
        rows.set(id(paper),{paper,score:30,reason:'题名含原词组“'+phrase+'”'})
      }
    }
  }
  const access=p=>shelf.has(id(p))?2:oa[id(p)]?.url?1:0
  const ranked=[...rows.values()].sort((a,b)=>b.score-a.score||access(b.paper)-access(a.paper)||
    b.paper.date.localeCompare(a.paper.date)||id(a.paper).localeCompare(id(b.paper)))
  // Preserve a title for each named decision when one prolific topic would
  // otherwise crowd out a rarer second concept, e.g. motor + reporting lag.
  const featured=ranked.filter(r=>r.score>=2000)
  for(const key of active?.anchors||[]){
    if(!active.area.keys.includes(key))continue
    const hit=ranked.find(r=>eligible.has(id(r.paper))&&lookup(key).has(id(r.paper)))
    if(hit)featured.push(hit)
  }
  const records=unique([...featured,...ranked]).slice(0,12).map(({paper,reason})=>({paper,reason}))
  const ideas=[]
  if(active){
    const pool=records.map(r=>r.paper).filter(p=>eligible.has(id(p)))
    const note=context.find(([keys])=>keys.some(k=>active.keys.includes(k)))?.[1]||''
    const focus=active.keys.join(' ')+' '+query+' '+[...pinned.values()].filter(p=>eligible.has(id(p))).map(p=>p.title).join(' ')
    const ordered=[...active.area.plans].sort((a,b)=>Number(b[7].test(focus))-Number(a[7].test(focus)))
    if(pool.length)for(const [title,question,baseline,delta,method,test,risk,cues] of ordered){
      const related=pool.filter(p=>cues.test(p.title))
      const anchor=pool.find(p=>pinned.has(id(p)))
      const dois=unique([...related.slice(0,2),...(anchor?[anchor]:[]),...related,...pool]).slice(0,3).map(p=>p.doi)
      ideas.push({title,question,baseline,delta,method,test:test+note,risk,dois})
    }
  }
  const total=ranked.length
  const summary=!total?'四刊题录中没有找到足够具体的线索。请补充险种、合同条款或选一篇参照论文。':
    '四刊共找到 '+total+' 条题录线索'+(pinned.size?'，含 '+pinned.size+' 篇参照论文':'')+'。'+
    (ideas.length?'围绕'+active.area.name+'提出三个待检验问题。基准是拟设条件，仅凭题名不能判定创新性，须核对原文。':
      '目前只有题名线索，还不能可靠判断研究方向。请补充具体保险问题。')
  return {summary,terms,records,ideas,total}
}
