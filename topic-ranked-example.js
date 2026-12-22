// Public metadata and editorial assessments. Full pages and verbatim excerpts stay on the local workbench.
export const rankedExample={
  "sample": true,
  "terms": [
    "telematics bonus-malus scores",
    "weekly dynamic motor insurance ratemaking",
    "delayed claims and no-claims discounts",
    "motor insurance renewal pricing",
    "dynamic telematics insurance pricing"
  ],
  "summary": "已对照 3 篇全文的原文摘录，3 个选题具备评分依据。综合得分最高的是《续保时零报案应获多少优待》。建议推进，以排序分离条件和评分的样本外增益为核心，并明确哪些赔案影响优待。",
  "fullText": {
    "limit": 3,
    "skipped": [],
    "read": [
      {
        "doi": "10.1017/asb.2024.30",
        "origin": "Cambridge Core · 期刊出版版",
        "pages": 28,
        "count": 55
      },
      {
        "doi": "10.1017/asb.2025.10056",
        "origin": "Cambridge Core · 期刊出版版",
        "pages": 29,
        "count": 57
      },
      {
        "doi": "10.1017/asb.2025.10059",
        "origin": "Corvinus · 仓储稿（版次待核）",
        "pages": 12,
        "count": 22
      }
    ]
  },
  "warnings": [
    "初筛有一项 Crossref 查询未完成。新增一篇奖惩等级转移研究后，共核对三篇 ASTIN Bulletin 全文。其他文献仅作检索线索。",
    "评分仅针对已核对的材料。发表潜力衡量研究价值与期刊适配度，不代表录用概率。"
  ],
  "records": [
    {
      "paper": {
        "doi": "10.1017/asb.2024.30",
        "title": "Weekly dynamic motor insurance ratemaking with a telematics signals bonus-malus score",
        "authors": [
          "Juan Sebastian Yanez",
          "Montserrat Guillén",
          "Jens Perch Nielsen"
        ],
        "journal": "ASTIN",
        "date": "2024-11-11"
      },
      "scope": "full",
      "reason": "直接涉及每周驾驶信号、奖惩评分和赔案频率预测。须核对评分更新时可见的赔案信息，以及周度保费调整与年度无赔款优待的关系。"
    },
    {
      "paper": {
        "doi": "10.1017/asb.2025.10056",
        "title": "Marked Cox models for IBNR claims count: continuous and discretized approaches with Dirichlet-driven reporting delays",
        "authors": [
          "Hassan Abdelrahman",
          "Andrei L. Badescu",
          "Radu V. Craiu",
          "X. Sheldon Lin"
        ],
        "journal": "ASTIN",
        "date": "2025-07-11"
      },
      "scope": "full",
      "reason": "涉及车险已发生未报赔案计数、时间依赖和报案延迟的右截断。须核对能否按单张保单估计续保时仍有未报赔案的概率。"
    },
    {
      "paper": {
        "doi": "10.1017/asb.2021.24",
        "title": "JOINT MODELING OF CLAIM FREQUENCIES AND BEHAVIORAL SIGNALS IN MOTOR INSURANCE",
        "authors": [
          "Alexandre Corradin",
          "Michel Denuit",
          "Marcin Detyniecki",
          "Vincent Grari",
          "Matteo Sammarco",
          "Julien Trufin"
        ],
        "journal": "ASTIN",
        "date": "2021-10-07"
      },
      "scope": "abstract",
      "reason": "联合建模驾驶信号与赔案频率，可作为判断周评分能否补充报案信息的基准。须核对赔案计数采用事故日还是报案日。"
    },
    {
      "paper": {
        "doi": "10.1017/asb.2020.27",
        "title": "JOINT OPTIMIZATION OF TRANSITION RULES AND THE PREMIUM SCALE IN A BONUS-MALUS SYSTEM",
        "authors": [
          "Kolos Csaba Ágoston",
          "Márton Gyetvai"
        ],
        "journal": "ASTIN",
        "date": "2020-09-01"
      },
      "scope": "abstract",
      "reason": "涉及奖惩等级转移规则和保费表的联合优化。须核对优化目标、可用历史信息及跨期修正约束。"
    },
    {
      "paper": {
        "doi": "10.2143/ast.31.2.1009",
        "title": "Allowance for the Age of Claims in Bonus-Malus Systems",
        "authors": [
          "Jean Pinquet",
          "Montserrat Guillén",
          "Catalina Bolancé"
        ],
        "journal": "EXT",
        "venue": "ASTIN Bulletin",
        "date": "2001"
      },
      "scope": "abstract",
      "reason": "以事故发生期距预测期的长短衡量赔案的预测价值，有助于区分旧事故与新报案。须核对迟报赔案进入预测的时点。"
    },
    {
      "paper": {
        "doi": "10.2143/ast.31.1.1000",
        "title": "Optimal Loss Financing Under Bonus-Malus Contracts",
        "authors": [
          "Jon Holtan"
        ],
        "journal": "EXT",
        "venue": "ASTIN Bulletin",
        "date": "2001"
      },
      "scope": "abstract",
      "reason": "分析投保人在自行承担损失与索赔之间的选择，可作为研究保留优待动机的基准。须核对报案时点是否可选。"
    },
    {
      "paper": {
        "doi": "10.1017/s1748499522000100",
        "title": "Bonus-Malus Scale models: creating artificial past claims history",
        "authors": [
          "Jean-Philippe Boucher"
        ],
        "journal": "EXT",
        "venue": "Annals of Actuarial Science",
        "date": "2023"
      },
      "scope": "abstract",
      "reason": "说明奖惩评分与纳入历史赔案的计数回归之间的联系，可检验延迟修正能否由较简单的历史变量替代。须核对历史记录的构造时点。"
    },
    {
      "paper": {
        "doi": "10.46991/pysu:a/2017.51.2.146",
        "title": "“BONUS HUNGER” BEHAVIOR IN THE ALTERNATIVE BONUS–MALUS SYSTEM",
        "authors": [
          "A.G. Gulyan"
        ],
        "journal": "EXT",
        "venue": "Proceedings of the YSU A: Physical and Mathematical Sciences",
        "date": "2017"
      },
      "scope": "abstract",
      "reason": "将未来保费折扣的现值与索赔金额相比较，是研究主动迟报的重要竞争模型。须核对其索赔选择期限和续保条件。"
    },
    {
      "paper": {
        "doi": "10.1017/asb.2025.10059",
        "title": "Stationary probabilities and the monotone likelihood ratio in bonus-malus systems",
        "authors": [
          "Kolos Csaba Ágoston",
          "Dávid Papp"
        ],
        "journal": "ASTIN",
        "date": "2025-09-04"
      },
      "scope": "full",
      "reason": "补充对照无赔款优待的等级转移和稳态分布。"
    }
  ],
  "ideas": [
    {
      "originalIndex": 0,
      "title": "续保时零报案应获多少优待",
      "question": "在截至报价日零报案的保单中，周驾驶评分和各周已过去的报案等待时间，能否改善无赔款资格判断及下一保险年度的保费预测？",
      "baseline": "已有模型递推预测周驾驶信号，准似然模型本身不给出完整分布。迟报模型中，给定隐状态的已报件数服从泊松分布，均值为暴露、出险强度和已报概率之积，并可联合估计频率与延迟。每期至多一赔、无赔升一级有赔降固定级数时的稳态单调似然比结论，不能直接确定零报案者的续保排序。",
      "delta": "在报价日零报案条件下，分别估计本年度最终无影响优待赔案的概率和下一年度预期赔案频率。推导按误授优待风险与按预期赔款定价产生相反排序的条件，检验周评分能否改善两项决策。",
      "method": "先设年末报价，给定周评分及持续风险因子Z，影响优待的周赔案独立服从均值为Za的泊松分布，按等待时间以概率p独立报出。设Z服从形状α、率β的伽马分布，R与U分别为各周ap及a(1−p)之和，下一年条件期望件数为ZF。拟推导资格概率为[(β+R)/(β+R+U)]^α，下一年频率为αF/(β+R)。联合估计频率与截断延迟，按报价日滚动回测，固定案均赔款和费用。",
      "test": "全部当周报出时，零报案者资格概率应为1。若各周已报概率相同且F与本年基础强度之和成正比，两种风险排序不应反转。再以成熟赔案检验加入周评分后误授率及下一年频率校准能否同时改善。",
      "risk": "给定风险状态后，资格概率可由未报件数的零点概率直接得到。若两种排序仅由同一风险因子决定，贡献接近既有迟报模型的直接应用。缺少事故日、首次报案日及跨年追踪还会混淆低频率与慢报案。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.1017/asb.2025.10056",
        "10.1017/asb.2025.10059",
        "10.1017/asb.2021.24",
        "10.1017/s1748499522000100"
      ],
      "evaluation": {
        "recommendation": "建议推进，以排序分离条件和评分的样本外增益为核心，并明确哪些赔案影响优待。",
        "nextStep": "取α=β=1，两周已报概率分别为1和0.5，两份保单的周基础强度分别为(0.09,0.01)与(0.01,0.06)，令F等于各自强度之和，核验误授风险与下一年频率是否反向排序。",
        "evidence": [
          {
            "doi": "10.1017/asb.2024.30",
            "page": 12,
            "reason": "明确支持递推预测尚未观测那一周的信号次数，不能据此认定已预测年度优待资格。"
          },
          {
            "doi": "10.1017/asb.2024.30",
            "page": 21,
            "reason": "明确指出准似然模型没有内生分布，计算最终零赔案概率需要另加分布假设。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 11,
            "reason": "给出了状态条件下已报件数的泊松分布及其乘积均值，是零报案似然的直接基准。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 18,
            "reason": "明确允许同时拟合延迟和频率，削弱将联合估计本身作为创新的主张。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 2,
            "reason": "限定每期至多一次索赔及升一降固定级数的转级规则，与逐周潜在多赔案设定不同。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 6,
            "reason": "给出降级幅度至少为二时的稳态单调似然比结论，结论对象与报价日条件下的双重排序不同。"
          }
        ],
        "innovation": {
          "score": 3,
          "reason": "可检验的增量是未报风险与未来风险排序分离的条件。联合拟合频率和延迟已有直接先例。"
        },
        "difficulty": {
          "score": 4,
          "reason": "简单混合模型可解析处理，但须识别评分对出险、报案速度及跨年风险持续性的不同作用，并避免使用报价后信息。"
        },
        "potential": {
          "score": 4,
          "reason": "直接关系优待误授和续保保费校准，两个目标均可用成熟记录核验，排序反转具有明确的合同设计意义。"
        },
        "total": 3.1,
        "rank": 1
      }
    },
    {
      "originalIndex": 1,
      "title": "跨年迟报应在哪次续保扣级",
      "question": "已生效保费不得追改时，迟报赔案在下一次续保按报案年扣级，还是按事故年重算并只调整未来等级，哪种规则更接近及时报案时的保费路径？",
      "baseline": "已有转级研究在每期至多一次索赔、无赔升一级有赔降固定级数的规则下给出稳态单调似然比结论。迟报模型区分事故时间和报告延迟，并在有限延迟假设下确定记录成熟时间。周定价方案包含上周纠偏，不能直接作为已收保费锁定的年度合同规则。",
      "delta": "锁定既往保费，固定周评分路径及费率表。刻画把迟报件数从事故年移至报案年后，未来等级保持一致的充要条件，并比较两种归属规则相对及时报案路径的累计保费偏差、最大涨幅及优待恢复时间。",
      "method": "令T_n表示记入n件赔案的年度状态转移，状态包括等级和连续无赔年数。对所有可达状态及n≥1、m≥0，检验T_m∘T_n与T_{m+1}∘T_{n−1}是否相同。用相邻年度逐次移账考察全路径等价性。事故年重算仅更新未来状态，逐次续保按当时可见记录计算两条保费路径。",
      "test": "无边界且T_n(k)=k+b−cn时，全部迟报入账后等级应相同。若最高等级为K且K≥3，无赔升一、有赔降二，从K出发首年一赔次年才报，事故年重算后应为K−1，报案年扣级后应为K−2。",
      "risk": "全部赔案已知后，完整重算按定义复现及时报案状态，单凭这一点比较优劣没有增量。仍有未报赔案时，跨年扣级可能抵消此前偏差。按报案年约定资格的合同还需把重算视为备选设计。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.1017/asb.2025.10056",
        "10.1017/asb.2025.10059",
        "10.1017/asb.2020.27",
        "10.2143/ast.31.2.1009"
      ],
      "evaluation": {
        "recommendation": "建议有条件推进，重点研究可达状态上的等价条件和记录尚未成熟时的保费偏差，避免把全部入账后的重算优势当作主要结果。",
        "nextStep": "从最高等级K≥5出发，前两年各一赔且均迟报一年，采用升一降二及严格递减的费率表，检验第二次续保时报案年扣级是否反而更接近及时报案保费。",
        "evidence": [
          {
            "doi": "10.1017/asb.2024.30",
            "page": 5,
            "reason": "有界奖惩评分作为协变量进入模型，不能据此把该评分等同于按年度赔案转移的优待等级。"
          },
          {
            "doi": "10.1017/asb.2024.30",
            "page": 23,
            "reason": "计费包含当周预期成本和上周纠偏，说明锁定既往保费需要另行规定。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 4,
            "reason": "分别定义事故发生时间和报案延迟，为同一赔案按两个年度归属提供时间依据。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 13,
            "reason": "最大延迟为D期时，足够早的事故均已报告，可据此区分部分入账与全部入账的比较。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 2,
            "reason": "明确给出每期至多一次索赔及升一降固定级数的基准，迟报合并到同一年时须补充多赔案规则。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 6,
            "reason": "结论针对稳态等级概率的单调似然比，不能推出变更赔案归属后逐期等级相同。"
          }
        ],
        "innovation": {
          "score": 3,
          "reason": "逐次移账是否保持状态提供了可证伪的转级限制，稳态等级排序无法直接回答有限期归属问题。"
        },
        "difficulty": {
          "score": 3,
          "reason": "无界加性规则容易处理，难点是给出含边界、连续奖励及多件迟报时的必要条件，并区分状态相同与保费相同。"
        },
        "potential": {
          "score": 3,
          "reason": "可直接检验合同扣级规则及涨幅影响，无须先取得大样本。若只展示封顶反例，理论意义有限。"
        },
        "total": 3,
        "rank": 2
      }
    },
    {
      "originalIndex": 2,
      "title": "无赔款优待是否诱发跨期报案",
      "question": "当周驾驶评分已影响续保报价时，保住本次无赔款优待的收益是否仍会促使投保人把小额事故推迟到报价锁定后申报？",
      "baseline": "周定价方案将当前预期成本与上周纠偏合并。既有转级规则以每期至多一次索赔决定升降，给定隐状态的已报件数模型则以出险强度和已报概率共同决定均值。所给原文支持这些定价与观测机制，不能核实原计划所称投保人已在立即索赔和自行承担之间优化。",
      "delta": "把首次报案周设为投保人的选择，允许立即报案、期限内等待或放弃。刻画锁价、后续补扣和周评分共同决定的等待区间，区分评分改变基础保费与改变保住优待的边际收益。",
      "method": "建立有限期动态规划。先设净赔付为x，立即和锁价后报案的未来增费现值分别为L₀、L₁，等待折现因子为δ且0<δ<1，额外等待成本为c。比较x−L₀、δx−L₁−c与0，再扩展到逐周选择。以独立事故记录构造尚未报案的风险集，匹配事故日、损失额及评分，比较不同优待损失组锁价前后的首次报案概率和最终索赔率。",
      "test": "两时点模型中，严格偏好等待的损失区间非空应要求δL₀>L₁+c。若评分只加上各行动共有的保费项，其影响应抵消。若零优待损失组也出现同幅度的锁价后集中报案，则削弱优待激励解释。",
      "risk": "普通延迟分布也能拟合锁价后报案集中。仅有已报案件无法观察放弃索赔者，办理周期、损失确认时间及报案期限也可能与锁价重合。若补扣消除全部时点收益，等待机制可能消失。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.1017/asb.2025.10056",
        "10.1017/asb.2025.10059",
        "10.2143/ast.31.1.1000",
        "10.46991/pysu:a/2017.51.2.146"
      ],
      "evaluation": {
        "recommendation": "建议先做理论分析并核实合同激励。取得独立事故记录及可比较的优待损失组后，再推进因果识别。",
        "nextStep": "选取一份实际费率表及补扣条款，固定周评分路径，对同一事故分别模拟锁价前后首次报案，检验是否存在满足δL₀>L₁+c的可行状态。",
        "evidence": [
          {
            "doi": "10.1017/asb.2024.30",
            "page": 23,
            "reason": "支持周保费包含前期纠偏，因而需要单独核实锁价后是否仍会补扣。"
          },
          {
            "doi": "10.1017/asb.2024.30",
            "page": 25,
            "reason": "明确缺少历史赔款严重度，不能用该段所述资料验证小额损失的等待门槛。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 2,
            "reason": "指出已报件数增加可由频率上升或报告加快引起，直接支持不能从报案集中单独识别行为动机的判断。"
          },
          {
            "doi": "10.1017/asb.2025.10056",
            "page": 11,
            "reason": "给出已报概率进入条件泊松均值的方式，可作为将报案概率内生化之前的统计基准。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 2,
            "reason": "索赔会改变转级方向，提供优待损失的合同机制，但该规则本身未给出投保人的报案时点选择。"
          },
          {
            "doi": "10.1017/asb.2025.10059",
            "page": 10,
            "reason": "最优保费随等级非增的结论允许相邻等级同价，因此扣级未必带来严格为正的保费损失。"
          }
        ],
        "innovation": {
          "score": 3,
          "reason": "把给定报案概率改为受合同激励影响的选择，可导出等待区间和评分作用抵消的限制。简单两时点门槛本身较容易得到。"
        },
        "difficulty": {
          "score": 5,
          "reason": "识别主动等待需要覆盖未索赔事故的独立记录、可核实的锁价和补扣规则，以及与正常办理延迟可区分的激励变化。"
        },
        "potential": {
          "score": 3,
          "reason": "能解释优待设计如何改变报案数据及续保定价，但缺少独立事故记录时，行为机制难以验证，理论价值取决于逐周模型能否产生额外限制。"
        },
        "total": 2.6,
        "rank": 3
      }
    }
  ]
}
