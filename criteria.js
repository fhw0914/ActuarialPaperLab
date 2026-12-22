// Shared with the long writer, standalone referee and editor.
// These questions are our actuarial checklist, not the journals' policies.
export const criteria=[
  {id:'contribution',label:'问题与贡献',items:[
    {title:'精算问题',question:'哪一项定价、准备金或风险管理决策需要这个结果？谁会改变做法？'},
    {title:'最近研究',question:'对照最接近的论文，哪些假设、结论或证明步骤已知，本文新增哪一步？'},
    {title:'贡献边界',question:'在共同条件下能否还原已有结果？去掉新增部分，主要结论会改变吗？'}
  ]},
  {id:'model',label:'模型与假设',items:[
    {title:'观测信息',question:'在作决定的时点可以看到哪些数据？是否用了未来才会知道的信息？'},
    {title:'定义与符号',question:'变量、单位、时点、参数范围和目标函数是否在首次使用前定义？'},
    {title:'假设依据',question:'哪些条件来自已有研究，哪些由作者引入？各条件在哪一步起作用？'}
  ]},
  {id:'proof',label:'推导与证明',items:[
    {title:'关键论证',question:'主张的量词和条件是否明确？复核关键不等式、极限交换或识别步骤。'},
    {title:'充分与必要',question:'证明覆盖了声明的方向吗？局部改进怎样推到全局，等号何时成立？'},
    {title:'附录与依赖',question:'从正文能否定位到证明和引理？是否有循环论证或未经说明的外部结果？'}
  ]},
  {id:'evidence',label:'证据与复现',items:[
    {title:'公平比较',question:'各方案是否使用相同暴露、预算、信息集与评价指标？基准是否有竞争力？'},
    {title:'数值与图表',question:'样本、参数、随机种子和误差如何报告？表头、坐标、单位和图注够用吗？'},
    {title:'实际影响',question:'报告绝对量级与不确定性了吗？能否分清解析算例、模拟生成和真实经验数据？'}
  ]},
  {id:'writing',label:'表达与引用',items:[
    {title:'标题与摘要',question:'标题能否点明研究对象？摘要是否说明问题、方法、最重要发现与适用范围？'},
    {title:'结构与文风',question:'引言路线与正文是否相符？能否用准确、简洁的表述替代套话和重复结论？'},
    {title:'来源核对',question:'具体论断有对应出处吗？引文与文末书目能否相互找到，证据支持到什么程度？'}
  ]},
  {id:'challenge',label:'反例与局限',items:[
    {title:'最强异议',question:'哪一种反例或替代解释最可能推翻核心主张？怎样检验它？'},
    {title:'边界情形',question:'当约束取等、参数趋于极限或分布退化时，结果是否仍然成立？'},
    {title:'不利结果',question:'无效、反向或很小的效果是否保留？结论是否交代外推限制和仍需补证的部分？'}
  ]}
]
export const reviewGuidance=criteria.map(c=>c.label+'（'+c.id+'）　'+c.items.map(i=>i.question).join('')).join('\n')
export const writingGuidance='从精算决策切入，明确与最近研究相比新增的条件和结论。先定义观测信息、变量、单位与假设，再推导并定位关键证明。比较采用相同预算和基准，报告不确定性、失效情形和不利结果。把来源放在所支持的论断旁，说明证据边界。核对摘要、引言路线、章节和附录，避免空泛的优先权声明。'
