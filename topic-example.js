// Public demonstration using only bibliographic metadata and generated comparisons.
export const example={
  "summary": "核心决策是续保报价时，如何结合每周驾驶评分和当时可见的报案记录，确定无赔款优待等级与保费。建议优先研究未报赔案造成的优待误授，再比较跨年迟报的等级修正规则。若能取得独立事故记录和报价时间，还可研究投保人是否因优待而推迟报案。现有摘要不足以确认周评分如何衔接年度优待、迟报如何归属，以及能否区分迟报与放弃索赔。",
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
        "date": "2024-11-11",
        "journal": "ASTIN"
      },
      "reason": "直接涉及每周驾驶信号、奖惩评分和赔案频率预测。须核对评分更新时可见的赔案信息，以及周度保费调整与年度无赔款优待的关系。",
      "scope": "abstract"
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
        "date": "2025-07-11",
        "journal": "ASTIN"
      },
      "reason": "涉及车险已发生未报赔案计数、时间依赖和报案延迟的右截断。须核对能否按单张保单估计续保时仍有未报赔案的概率。",
      "scope": "abstract"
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
        "date": "2021-10-07",
        "journal": "ASTIN"
      },
      "reason": "联合建模驾驶信号与赔案频率，可作为判断周评分能否补充报案信息的基准。须核对赔案计数采用事故日还是报案日。",
      "scope": "abstract"
    },
    {
      "paper": {
        "doi": "10.1017/asb.2020.27",
        "title": "JOINT OPTIMIZATION OF TRANSITION RULES AND THE PREMIUM SCALE IN A BONUS-MALUS SYSTEM",
        "authors": [
          "Kolos Csaba Ágoston",
          "Márton Gyetvai"
        ],
        "date": "2020-09-01",
        "journal": "ASTIN"
      },
      "reason": "涉及奖惩等级转移规则和保费表的联合优化。须核对优化目标、可用历史信息及跨期修正约束。",
      "scope": "abstract"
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
        "date": "2001",
        "journal": "EXT",
        "venue": "ASTIN Bulletin"
      },
      "reason": "以事故发生期距预测期的长短衡量赔案的预测价值，有助于区分旧事故与新报案。须核对迟报赔案进入预测的时点。",
      "scope": "abstract"
    },
    {
      "paper": {
        "doi": "10.2143/ast.31.1.1000",
        "title": "Optimal Loss Financing Under Bonus-Malus Contracts",
        "authors": [
          "Jon Holtan"
        ],
        "date": "2001",
        "journal": "EXT",
        "venue": "ASTIN Bulletin"
      },
      "reason": "分析投保人在自行承担损失与索赔之间的选择，可作为研究保留优待动机的基准。须核对报案时点是否可选。",
      "scope": "abstract"
    },
    {
      "paper": {
        "doi": "10.1017/s1748499522000100",
        "title": "Bonus-Malus Scale models: creating artificial past claims history",
        "authors": [
          "Jean-Philippe Boucher"
        ],
        "date": "2023",
        "journal": "EXT",
        "venue": "Annals of Actuarial Science"
      },
      "reason": "说明奖惩评分与纳入历史赔案的计数回归之间的联系，可检验延迟修正能否由较简单的历史变量替代。须核对历史记录的构造时点。",
      "scope": "abstract"
    },
    {
      "paper": {
        "doi": "10.46991/pysu:a/2017.51.2.146",
        "title": "“BONUS HUNGER” BEHAVIOR IN THE ALTERNATIVE BONUS–MALUS SYSTEM",
        "authors": [
          "A.G. Gulyan"
        ],
        "date": "2017",
        "journal": "EXT",
        "venue": "Proceedings of the YSU A: Physical and Mathematical Sciences"
      },
      "reason": "将未来保费折扣的现值与索赔金额相比较，是研究主动迟报的重要竞争模型。须核对其索赔选择期限和续保条件。",
      "scope": "abstract"
    }
  ],
  "ideas": [
    {
      "title": "续保时零报案应获多少优待",
      "question": "在截至报价日零报案的保单中，周驾驶评分和各周已过去的报案等待时间，能否改善无赔款资格判断及下一保险年度的保费预测？",
      "baseline": "以周驾驶评分预测赔案频率，按报价日已报件数确定年度优待，并与纳入历史赔案的计数回归比较。摘要支持这些建模要素，具体衔接规则仍须核对。",
      "delta": "把本年度最终会报案且影响优待的赔案数视为部分可观测变量。能否分别推导无赔款资格的后验概率和下一年度预期赔案频率，并判断两者何时给出不同的保费排序？",
      "method": "按事故周建立驾驶信号与赔案频率的联合模型，另估计报案延迟分布并处理右截断。逐周重建报价日可见信息，以后续充分发展的赔案记录核验优待误授率及下一年度频率校准。固定平均赔款和费用口径比较保费。",
      "test": "若所有赔案当周报出，周末报价时的资格判断应与已报件数规则一致。若在存在迟报的样本中，加入周评分仍不能改善仅按等待时间修正的样本外校准，则不支持评分具有额外价值。",
      "risk": "联合频率模型与未报赔案模型可能已能直接实现该修正。若缺少事故日、首次报案日或足够长的追踪期，也难以区分低事故频率与长报案延迟。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.1017/asb.2025.10056",
        "10.1017/asb.2021.24",
        "10.1017/s1748499522000100"
      ]
    },
    {
      "title": "跨年迟报应在哪次续保扣级",
      "question": "已生效保费不得追改时，迟报赔案在下一次续保按报案年扣级，还是按事故年重算并只调整未来等级，哪种规则更接近及时报案时的保费路径？",
      "baseline": "固定周评分路径、年度等级表和保费表，按每年已报件数转级。现有摘要涉及转级优化和事故距预测期的时长，须核对能否回溯重算等级及其信息要求。",
      "delta": "允许迟报后重算历史等级，但锁定已收保费。在哪些转级规则下，两种归属方式会产生相同的未来等级？等级上下限和连续无赔款奖励何时会使两者分离？",
      "method": "以当前等级、周评分及可回溯的事故年度记录为状态，递推两种规则。对同一事故路径构造及时报案的参照，比较未来各期保费偏差、单次涨幅及恢复原有优待所需时间。",
      "test": "若每年等级变化为固定奖励减去逐件固定扣分，且无等级边界，全部迟报入账后两种规则应得到相同等级。再用已达最高优待且有一件跨年迟报的保单检验这一等价性是否失效。",
      "risk": "一般转级优化可能已涵盖这些规则。若合同按报案年直接界定优待资格，按事故年重算只能作为备选合同设计，不能据此认定现行扣级有误。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.1017/asb.2020.27",
        "10.2143/ast.31.2.1009",
        "10.1017/asb.2025.10056"
      ]
    },
    {
      "title": "无赔款优待是否诱发跨期报案",
      "question": "当周驾驶评分已影响续保报价时，保住本次无赔款优待的收益是否仍会促使投保人把小额事故推迟到报价锁定后申报？",
      "baseline": "以投保人比较索赔收益与未来优待损失、选择立即报案或自行承担为基准。相关摘要支持索赔取舍，仍须核对能否选择报案日期及锁价后是否补扣。",
      "delta": "把报案时间设为投保人的选择，允许立即申报、在合同期限内等待或放弃索赔。周评分影响的保费与无赔款折扣如何共同决定等待的收益及损失金额门槛？",
      "method": "建立按周决策的有限期模型，纳入赔付等待成本、报案期限和后续扣级。若有独立事故记录，按事故发生日和损失金额匹配保单，比较不同优待损失组在锁价日前后的首次报案概率，并跟踪最终索赔比例。",
      "test": "若报案时间不改变任何一期保费或赔付资格，且等待有成本，模型不应产生为保留优待而迟报的动机。若无优待损失组也出现同等幅度的锁价后报案集中，则削弱这一解释。",
      "risk": "已有保留优待的索赔选择模型可能涵盖等待行为。仅有已报赔案时，无法可靠区分主动迟报、正常办理延迟与放弃索赔，宜限于理论分析。",
      "dois": [
        "10.1017/asb.2024.30",
        "10.2143/ast.31.1.1000",
        "10.46991/pysu:a/2017.51.2.146"
      ]
    }
  ],
  "terms": [
    "telematics bonus-malus scores",
    "weekly dynamic motor insurance ratemaking",
    "delayed claims and no-claims discounts",
    "motor insurance renewal pricing",
    "dynamic telematics insurance pricing"
  ],
  "total": 91,
  "warnings": [
    "本次有一项 Crossref 查询未完成。8 篇入选论文按摘要比较，尚未逐条核对全文。"
  ]
}
