# ActuarialLab · 精算论文工作台

[网站首页](https://fhw0914.github.io/ActuarialPaperLab/) · [研究写作](https://fhw0914.github.io/ActuarialPaperLab/#research) · [模拟审稿](https://fhw0914.github.io/ActuarialPaperLab/#review) · [四刊文库](https://fhw0914.github.io/ActuarialPaperLab/#library)

## V7.0 研究写作与独立模拟审稿

公开版可以免费预检四刊题录、筛选文献、载入手稿和检查结构。全文研究、英文写作、数值实验及独立模拟审稿使用本机工作台。每个课题和每次送审都单独建档。历史案例收在研究页下方，打开新研究时题目为空。

### 启动本机工作台

在 Mac 上下载仓库并解压，使用 ChatGPT 登录 Codex。双击项目里的 `ActuarialLab.command`，或在项目目录运行 `python3 scripts/lab.py --open`。打开[本机首页](http://127.0.0.1:8773/)，确认显示“ChatGPT 已连接”。如果还在运行旧版，先在旧终端按 Ctrl+C，再启动新版。

启动网站、题录预检和结构检查不消耗模型额度。从公开版转到本机后仍需点击开始，才会向 OpenAI 发送研究方向、相关文献内容或送审稿及关注点，通过本机登录的账号使用模型额度。扩展文献检索会向文献服务发送检索词和 DOI。仅处理有权使用和分享的材料。运行中请保留当前页面和本机服务，切换页面可能暂停任务。

### 从研究问题到英文稿

1. 在[研究写作](http://127.0.0.1:8773/#research)输入中文或英文问题。四刊预检使用双语术语和题名，显示命中依据、期刊分布及 DOI。题名相似不能证明已有研究覆盖了你的问题。
2. 选择“开始研究”。默认保留原题，每轮目标精读 3 篇，允许设置 2 至 6 篇。优先检索四刊，再扩查相关文献。有可读版本时逐页提取证据，受限全文可在[手动研究](http://127.0.0.1:8773/#research/manual)中补充。可选自动调整问题，每 3、5 或 10 轮暂停。
3. 评估报告分为“已有结论覆盖”“证据不足”“理论增量待核实”“有限理论增量”“实质理论增量”。报告展示全文范围、命题与证明差异、反例与边界、精算决策影响和下一步计划。至少两篇独立全文的对照与单独的反驳检查通过后，才允许写作。结论只涵盖已核对的材料，不能证明全球首创或数学正确性。
4. 默认通过核验后撰写英文工作论文。选择“先看理论创新报告”可先停在报告页，随后再决定是否写作。默认纯理论研究，可选“理论与模拟”。模拟模型不匹配时会明确说明，未运行的模拟不会写成实测结果。
5. 成稿后可导出 PDF、LaTeX 源文件和查新报告，也可以从稿件打开独立模拟审稿。新课题不默认启动连续评改。

### 对已有手稿获取独立审稿意见

1. 进入[模拟审稿](http://127.0.0.1:8773/#review)，上传带文字层的 PDF、Markdown、LaTeX 或 TXT，也可粘贴正文或选择已有稿件。单文件至多 15 MB。先核对 PDF 的缺页提示、公式和分栏。每次完整模型请求包含原稿和指令，最多 250,000 字符。
2. 选择 1 至 4 个期刊视角，按需填写审稿重点。点“生成模拟审稿报告”后，各席位在独立会话中审阅同一份送审副本。原稿保持不变。结构检查只在浏览器运行，不能给出模型审稿意见。
3. 查看贡献、主要优点、主要与次要问题、修改建议、核验范围和模拟决定。已匹配的引文可定位回原稿，未匹配的引文须手动核实。可停止、恢复剩余席位或导出 Markdown 报告。各席位来自同一模型服务，期刊没有参与评阅。
4. 在[我的工作](http://127.0.0.1:8773/#docs)分别打开课题、报告和稿件。删除稿件不会清除独立的送审副本，需按需另行删除。记录仅保存在当前浏览器的对应站点，公开版和本机版不共享存储。审稿副本及研究记录使用 IndexedDB，写入失败时尝试本地备份，请及时导出重要内容。

## V6.0 四刊模拟会审

在稿件编辑器中点击“四刊会审”。可导入自己的手稿，也可接续已完成的深度研究。仅在本机启用 ChatGPT 后才可开始模型评阅。每轮按以下四个侧重点，用独立会话阅读同一份正文和已关联证据。

| 模拟视角 | 重点 |
| --- | --- |
| ASTIN Bulletin | 精算动机、合同机制和贡献 |
| Insurance: Mathematics and Economics | 推导、证明和最优性 |
| Scandinavian Actuarial Journal | 正则性、极端情形和反例 |
| North American Actuarial Journal | 数值复现与实务解释 |

四次请求依次执行，每份结果单独保存。中断后可从相同稿件与证据继续，正文或证据改动后改用新一轮。可将与原稿逐字匹配的意见带入修订清单，编辑后再评，或导出各轮记录。会话由同一模型服务模拟，不代表期刊，也无法证明首创或保证录用。每次评阅都会向 OpenAI 发送正文和关联的证据摘要，消耗本机 Codex 登录账号的额度。

研究案例仅在生成它的设备上可用。已存有 V6 案例时，打开本机研究写作页，展开“查看历史案例”，选择“V6 四刊会审与定稿”即可查看各轮稿件、近邻核查和会审意见。公开仓库不包含私人论文、审稿记录、授权数据或第三方全文。

## 文献检索、推导与导出细节

1. **扩展检索**　从四刊题录出发，用短语、同义词和最多 4 个种子 DOI 向 OpenAlex 和 Crossref 查找其他期刊、预印本、引用它的论文及其参考文献。后续轮次轮换种子和检索词，保留相关的已读论文和未决疑点。若有新的可读近邻，优先留出一个精读位置。每轮最多补充 45 条题录或全文线索，再按研究问题、保险合同、假设和方法初排，显示最多 18 个近邻及理由。题名接近程度只是筛选线索。来源限流、超时或无全文时查看提示，不能据此断言文献不存在。
2. **全文精读**　按排名读取本机文献或可获取的公开 PDF，下载失败时尝试后续候选。逐页匹配摘录，已核验的全文可以复用。点击题名可手动导入已获准使用的版本。预印本页码、结论和刊出版可能不同。
3. **定理与证明**　定位编号命题和同文证明，包括明确标注对应命题的附录。每轮展示最多 6 组对照，分别讨论假设、结论、关键推导和所需改变。点击页码核对原文。两篇独立全文中均须有能逐字回查的命题、证明和精读证据，才可能进入写作。没有定位到证明、相近结果存在未解疑点、仅有等价变形或特例时，默认保留判断并暂缓写作。开启自动调题时会再检索、精读和审查。初评认为具有实质差异后，另开一次模型请求，提供命题和证明原文片段，不提供本轮初评的通过标签。要求从至少两篇论文出发尝试归约或构造反例，明确指出哪些推导和决策结论经得起质疑。只有初评和反方核验均通过才能写作。两次审查使用同一账号的模型，仍可能有共同盲点，不能确认全球首创或代替人工证明检查。
4. **理论推导**　先写英文基准模型、条件和证明，再用已写出的理论部分设计实验。模型只能选择受支持的实验、参数或受限的数学表达式。未选择模拟或无法匹配时，可用理论分析与假设算例。
5. **模拟与写作**　本机 Python 运行 Monte Carlo，输出每个参数点的估计值、基准、标准误和图表。写作使用实际输出完成算例、局限、结论、摘要和引言，程序把表和误差图插入第 4 节末尾。模拟基于假设参数，不代表真实保单数据。标准误只衡量抽样误差。
6. **评改与恢复**　在编辑器主动开启评改时保留各版及意见。自动修订触及固定模拟块时停止替换。若理论、参数或合同发生变化，请重新运行研究。中断后在原浏览器继续相应课题，未核验完的文章或请求可能重跑。运行期间请勿在其他页面同时编辑。
7. **导出**　下载 PDF 或可单独编译的 LaTeX 源文件，表和矢量图均内嵌。稿件编辑器的“导出”还能下载 SVG、查新报告和模拟复现包。生成 ZIP 前本机重算并核对每行结果。图表显示经过舍入，JSON 与 CSV 保留原始数值。

### 连续查新与停止条件

“查新范围”控制写作前的循环。每轮记录研究问题、检索范围、入围论文、未读原因、证据位置和异议。可在课题页逐轮查看或下载报告。网络或模型错误不会被视为通过。未完成的请求可能已经计入账号用量。V5 存量任务仍沿用原来的查新及评改设置，使用 V7 默认设置请新建研究。

### 模拟复现

内置再保险、平滑赔付、含集中赔款的限额合同、含执行费的限额合同、破产、年金、准备金、定价和四人互助池算例。还支持用相同的随机样本计算两项保险给付，报告配对差额的标准误。内置实验最多 200 万次抽样，配对实验最多 30 万次。对罕见事件、尾部假设和有限方差条件需另行检查。程序只运行仓库内固定的 Python 代码。

其中限额再保险实验支持调节最大损失和集中赔款的概率。含执行费的实验以对称损失为例，对极限轮廓进行平移，使执行费和纯保费合计恰好用完预算。用随机积分和分段高斯求积双算可行合同与无费基准的风险差。计算的有限斜率结果只提供最优代价的上界。复现包的 CSV 还列出极限、临界值、平台长度、执行费和纯保费。

解压下载的 ZIP，在目录内用与原实验相同版本的 Python 运行下列命令，对比 `rerun.json` 和 `results.json` 中的 `rows`。只需要 Python 标准库。

```sh
python3 experiment.py plan.json > rerun.json
```

### 检索与用量

外部检索服务收到英文检索词或 DOI，获取开放全文时来源网站会收到相应下载请求。研究方向、相应的原文、评审内容、实验结果和稿件通过本机登录的 Codex 发给 OpenAI。自动改题会增加调用。页面记录本次成功返回的 token 数，套餐使用情况以 [Codex 账号页](https://chatgpt.com/codex/settings/usage) 为准。实测案例仅在有本地文件的电脑上显示，打开案例不调用模型。

### PDF 排版环境

本机直接生成 PDF 需要 Node.js 22.12+ 和 Tectonic。服务会查找 PATH 及本机应用提供的运行环境。后端从 Markdown 重新生成排版文件，用独立临时目录和 `tectonic --untrusted -C` 离线编译。首次在新设备安装后，如缺少宏包缓存，可以先用空白、无个人内容的模板预热依赖。运行下列命令需要联网获取 TeX 资源。

```sh
workdir="$(mktemp -d)"
node --input-type=module -e "import {toLatex} from './latex.js'; console.log(toLatex('# Test'))" > "$workdir/test.tex"
tectonic --untrusted --outdir "$workdir" "$workdir/test.tex"
```

不具备编译环境时，可直接下载 LaTeX 或用浏览器打印并存储为 PDF。GitHub Pages 不连接本机账号，不在网站服务器编译稿件。

### 复现检查

下列检查不调用模型。离线编译检查另需本地 TeX 缓存。

```sh
node scripts/check.mjs
node scripts/starter-test.mjs
node scripts/innovation-test.mjs
node scripts/workspace-test.mjs
node scripts/discovery-test.mjs
node scripts/research-test.mjs
node scripts/theorem-test.mjs
node scripts/numerical-test.mjs
node scripts/frontier-test.mjs
node scripts/evolution-test.mjs
node scripts/panel-test.mjs
node scripts/pipeline-test.mjs
node scripts/latex-test.mjs --compile
python3 scripts/check_lab.py
python3 scripts/expand_test.py
python3 scripts/simulate_test.py
python3 scripts/experiment_test.py
```


## V2.0 手动深度研究

[打开公开版](https://fhw0914.github.io/ActuarialPaperLab/#research/manual) · [本机工作台](http://127.0.0.1:8773/#research/manual) · [OpenAI 账号用量说明](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)

**Mac 上启动**　使用 ChatGPT 登录本机 Codex，双击项目目录里的 `ActuarialLab.command`。如果是从 GitHub 下载的项目，也可在项目目录运行 `python3 scripts/lab.py --open`。保持服务运行，在需要时用 Ctrl+C 停止。需要 Python 3.9 或更新版本，已测试 Codex CLI 0.179.0。公开版提供文献检索和开放版本链接，本机版提供完整的研究流程。两者数据分别保存在各自的浏览器来源里。

1. **选择文献**　用中英文关键词、作者或 DOI 查找并选择 1–6 篇论文。首批依据 [OpenAlex](https://openalex.org/) 匹配了 729 条开放 PDF 线索。IME 332 条、ASTIN 191 条、SAJ 145 条、NAAJ 61 条。有效性随来源变化。预印本、作者稿的内容和页码可能与刊发版有差异。未列出或无法下载时可使用自己有权处理的 PDF。
2. **精读**　把各页可提取的文字按顺序分段处理，每一页或每段至少要有一条能逐字回查的摘录。空页、扫描件、提取不完整及引文无法匹配时请核对原件。逐页校验不能确认模型对数学、图表和语境的理解。导入限制为 15 MB 和 30 万字符，纯文本以换页符分页。
3. **选题与英文写作**　在研究方向中写下关心的精算问题。对照假设和边界条件，得到待核实的研究方案。按目标期刊生成英文稿。后续写作使用可容纳的摘要和已核对出处的证据，超长材料按来源交替选取。文中 S1 等对应所选文献次序，页码按实际读取的版本标注。请扩大检索，独立检查新颖性、引用与证明。
4. **逐轮修改**　可复核每条意见，勾选后修订。也可以选择连续 1–3 轮，每一轮都以当前稿件为基础评阅并按当轮意见修改，存储中间版本。遇到错误或无意见时停止。每轮可能触发多次请求。点击“版本记录”对照与恢复。预览支持 KaTeX 公式，打印时可存储为 PDF。

### 账号和隐私

本机服务只监听 127.0.0.1:8773，请勿映射公网或部署到共享主机。通过 [codex exec](https://developers.openai.com/codex/noninteractive/) 复用本机 ChatGPT 登录，在临时目录运行只读、非交互、无联网检索的任务，不读取登录文件或 API Key。**推理需要联网**。精读会将全文文字分段发送给 OpenAI，写作和评改也会发送相应证据、研究方向及稿件。只使用获准提供给模型的材料。使用量按账号套餐计量，模型未授权或超额时不会自动切换计费渠道。回执的输入数已包含缓存输入，输出数已包括推理输出。页面汇总浏览器收到的成功调用，无法代表套餐余额。

全文及摘录保存于当前浏览器的 IndexedDB，稿件、修订记录及其他设置使用 localStorage。关闭服务不会清空记录。工具不向 GitHub 上传使用数据。不建议在多人共用的设备处理机密稿件。浏览器本地存储有限，应定期导出。若本机存在私有实测案例，其文件保留在 Git 忽略的 `.local/` 内，不随仓库发布。

### 维护

用 `python3 scripts/catalog.py` 和 `python3 scripts/find_oa.py` 依次刷新题录和开放线索。发布前运行 `node scripts/check.mjs
node scripts/starter-test.mjs
node scripts/innovation-test.mjs
node scripts/workspace-test.mjs`、`node scripts/research-test.mjs` 和 `python3 scripts/check_lab.py`。这些检查不消耗模型用量。公式排版按需使用 [KaTeX](https://katex.org/)，脚本及样式启用资源完整性校验。


## V1.0 基础功能（公开版）

[选题探索](https://fhw0914.github.io/ActuarialPaperLab/#ideas)可从“再保险”开始。选择一个问题，查看相关题录，用“以此写作”生成示范稿。也可以直接在“模拟审稿”里载入示例稿，或导入 PDF、TXT、Markdown、TeX。编辑器支持按意见手动修订，保存版本后可以查看段落差异和再次评阅。

- 在文库中用作者、题名、常用中文主题词或 DOI 检索。收藏和 BibTeX 导出支持按刊、年份筛选。
- 选题和起草包含 8 类精算范例、24 个候选问题及中英文研究示范稿。每份示范稿均分开列出基准推导、待证扩展及尚未实施的验证设计。
- 本地初筛从研究问题、精算口径、假设、数学论证、反例、验证、误差、引文和学术表达等 11 个方面识别文本线索。线索供作者核查，不能验证证明、研究优先性或录用可能性。
- 每份稿件可关联最多 6 篇文献，逐篇记录原文命题编号、修改的假设和待验证步骤。题名相似度只用于排序。文章详情经 DOI 跳转出版社，需自行满足访问条件。
- 版本对照高亮只在一侧出现的段落。可以导出 Markdown、修订清单、评阅报告和对照笔记，或通过浏览器打印为 PDF。预览支持基础标题和段落，TeX 以源码显示。PDF 导入需要文本层，表格、公式和多栏排版请手工核对。

## 四刊与数据

期刊范围依据[清华经管学院介绍](https://www.sem.tsinghua.edu.cn/info/1022/35213.htm)与[南方科技大学理学院介绍](https://science.sustech.edu.cn/portal/article/index/id/1164)。初始目录由 [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) 于 2026-12-22 抓取。按 published 时间过滤自 2015 年起的 journal-article，尽可能排除勘误、社论等，按 DOI 去重。首版共 2,545 篇题录，未收录文章全文。登记日期与纸本卷期可能不同。

| 刊名 | ISSN | 初始篇数 |
| --- | --- | ---: |
| [Insurance: Mathematics and Economics](https://www.sciencedirect.com/science/journal/01676687) | 0167-6687 | 1,243 |
| [ASTIN Bulletin](https://www.cambridge.org/core/journals/astin-bulletin-journal-of-the-iaa) | 0515-0361 | 389 |
| [Scandinavian Actuarial Journal](https://www.tandfonline.com/journals/sact20) | 0346-1238 | 472 |
| [North American Actuarial Journal](https://www.tandfonline.com/journals/uaaj20) | 1092-0277 | 441 |

## 公开版的数据保存与可选第三方模型

稿件、版本、笔记和收藏存入当前浏览器的 localStorage，未加密，不跨设备同步。相同来源的其他页面也可能访问浏览器存储。清理浏览器数据可能丢失内容，请保留原始文件和定期导出。处理敏感内容时请使用独立的本地环境。

默认在浏览器本地处理，导入 PDF 时从 jsDelivr 加载固定版本的 PDF.js。在传统[手动写作](https://fhw0914.github.io/ActuarialPaperLab/#write)及编辑器中，可在设置中启用 [OpenRouter](https://openrouter.ai/)。密钥只在本页面内存中使用。模型调用会向 OpenRouter 及所选模型供应商发送相应的研究课题、稿件、题录或意见，可能产生费用。请使用有权处理的内容，逐项检查输出中的引用、假设、证明与数据。模型评阅需要支持结构化输出的模型。

## 仅调试静态公开版

静态模块项目，GitHub Pages 使用 main 分支根目录，无需构建。开发环境可用 Python 3 启动。不要直接通过 file 协议打开。

```sh
python3 -m http.server 8772 --bind 127.0.0.1
```

访问 http://127.0.0.1:8772/ 。维护时使用下列命令更新目录和执行离线检查。检查需要 Node.js 22.12 或更新版本。更新后核对篇数、日期和页面说明，将改动提交至 main。模型测试使用模拟响应，不发生付费请求。

```sh
python3 scripts/catalog.py
node scripts/check.mjs
node scripts/starter-test.mjs
node scripts/innovation-test.mjs
node scripts/workspace-test.mjs
```

流程参考 [StatsPaperEvo](https://wanzhengyan.github.io/StatsPaperEvo/)。图标使用 [Lucide](https://lucide.dev/) 并保留[许可说明](assets/LUCIDE-LICENSE.txt)。首页曲面和期刊封面为站内程序绘制的示意图。
