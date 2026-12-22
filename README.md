# ActuarialLab · 精算论文工作台

[打开网站](https://fhw0914.github.io/ActuarialPaperLab/) · [四刊文库](https://fhw0914.github.io/ActuarialPaperLab/#library) · [选题探索](https://fhw0914.github.io/ActuarialPaperLab/#ideas) · [论文写作](https://fhw0914.github.io/ActuarialPaperLab/#write) · [论文评阅](https://fhw0914.github.io/ActuarialPaperLab/#review)

## V6.0 四刊模拟会审

在稿件编辑器中点击“四刊会审”。可导入自己的手稿，也可接续已完成的深度研究。仅在本机启用 ChatGPT 后才可开始模型评阅。每轮按以下四个侧重点，用独立会话阅读同一份正文和已关联证据。

| 模拟视角 | 重点 |
| --- | --- |
| ASTIN Bulletin | 精算动机、合同机制和贡献 |
| Insurance: Mathematics and Economics | 推导、证明和最优性 |
| Scandinavian Actuarial Journal | 正则性、极端情形和反例 |
| North American Actuarial Journal | 数值复现与实务解释 |

四次请求依次执行，每份结果单独保存。中断后可从相同稿件与证据继续，正文或证据改动后改用新一轮。可将与原稿逐字匹配的意见带入修订清单，编辑后再评，或导出各轮记录。会话由同一模型服务模拟，不代表期刊，也无法证明首创或保证录用。每次评阅都会向 OpenAI 发送正文和关联的证据摘要，消耗本机 Codex 登录账号的额度。

研究案例仅在生成它的设备上可用。已存有 V6 案例时，打开本机深度研究页，选择“V6 四刊会审与定稿”即可查看各轮稿件、近邻核查和会审意见。公开仓库不包含私人论文、审稿记录、授权数据或第三方全文。

## V5.0 多轮查新与完整论文

[打开本机研究页](http://127.0.0.1:8773/#research) · [在线入口](https://fhw0914.github.io/ActuarialPaperLab/#research) · [手动选文与上传](http://127.0.0.1:8773/#research/manual)

在 Mac 上用 ChatGPT 登录 Codex，双击 `ActuarialLab.command`。输入研究方向，例如“尾部相依如何影响最优再保险自留额”，点 **开始自动研究**，保持当前页和服务开启。在 GitHub Pages 输入方向后会转到本机，仍需手动启动。仅打开链接不会调用账号。

默认每轮精读目标 **3 篇**，可设为 2–6 篇。默认 **连续查新**，每次未通过都会根据异议调整问题并重新查找文献。也可设置每 3、5、10 轮暂停，点击“继续上次任务”接着查。写作后默认最多评改 **2 轮**，可选 1–3 轮。可指定四刊之一作为写作风格，默认参考首篇四刊全文，均为库外文献时采用 IME。

1. **扩展检索**　从四刊题录出发，用短语、同义词和最多 4 个种子 DOI 向 OpenAlex 和 Crossref 查找其他期刊、预印本、引用它的论文及其参考文献。后续轮次轮换种子和检索词，保留相关的已读论文和未决疑点。若有新的可读近邻，优先留出一个精读位置。每轮最多补充 45 条题录或全文线索，再按研究问题、保险合同、假设和方法初排，显示最多 18 个近邻及理由。题名接近程度只是筛选线索。来源限流、超时或无全文时查看提示，不能据此断言文献不存在。
2. **全文精读**　按排名读取本机文献或可获取的公开 PDF，下载失败时尝试后续候选。逐页匹配摘录，已核验的全文可以复用。点击题名可手动导入已获准使用的版本。预印本页码、结论和刊出版可能不同。
3. **定理与证明**　定位编号命题和同文证明，包括明确标注对应命题的附录。每轮展示最多 6 组对照，分别讨论假设、结论、关键推导和所需改变。点击页码核对原文。两篇独立全文中均须有能逐字回查的命题、证明和精读证据，才可能进入写作。没有定位到证明、相近结果存在未解疑点、仅有等价变形或特例时，保留首轮判断并调整问题，再检索、精读和审查。初评认为具有实质差异后，另开一次模型请求，提供命题和证明原文片段，不提供本轮初评的通过标签。要求从至少两篇论文出发尝试归约或构造反例，明确指出哪些推导和决策结论经得起质疑。只有初评和反方核验均通过才能写作。两次审查使用同一账号的模型，仍可能有共同盲点，不能确认全球首创或代替人工证明检查。
4. **理论推导**　先写英文基准模型、条件和证明，再用已写出的理论部分设计实验。模型只能选择受支持的实验、参数或受限的数学表达式。不能合理匹配时会暂停并保留已完成的步骤。
5. **模拟与写作**　本机 Python 运行 Monte Carlo，输出每个参数点的估计值、基准、标准误和图表。写作使用实际输出完成算例、局限、结论、摘要和引言，程序把表和误差图插入第 4 节末尾。模拟基于假设参数，不代表真实保单数据。标准误只衡量抽样误差。
6. **评改与恢复**　每轮根据最新稿件评阅和修订，保留各版及意见。自动修订触及固定模拟块时停止替换。若理论、参数或合同发生变化，请重新运行研究。中断后在原浏览器继续最近任务，未核验完的文章或请求可能重跑。新任务会替代上次进度，已保存的稿件和精读记录保留。运行期间请勿在其他页面同时编辑。
7. **导出**　下载 PDF 或可单独编译的 LaTeX 源文件，表和矢量图均内嵌。稿件编辑器的“导出”还能下载 SVG、查新报告和模拟复现包。生成 ZIP 前本机重算并核对每行结果。图表显示经过舍入，JSON 与 CSV 保留原始数值。

### 连续查新与停止条件

“查新轮数”控制写作前的循环。“最多评改”控制写作后的审稿次数。每轮都记录研究问题、扩查范围、新入围论文、未读原因、证据位置和异议。用“查新历史”逐轮回看，或在编辑器中导出查新报告。网络或模型错误不会被视为通过。

连续模式没有固定轮数上限。可随时停止，已完成的研究阶段会保留。连续两轮没有精读全文，或初次查新后连续两轮都没有新近邻时，程序暂停以免重复消耗。若新方向与旧问题完全相同、原文发生变化、模拟不可执行、登录失效、超额或存储不足，也会显示原因，不能绕过核验直接生成论文。继续会重试未完成步骤。未完成的请求可能已经计入账号用量。旧版未完成任务沿用原来的查新逻辑，选择新任务即可使用 V5。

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

用 `python3 scripts/catalog.py` 和 `python3 scripts/find_oa.py` 依次刷新题录和开放线索。发布前运行 `node scripts/check.mjs`、`node scripts/research-test.mjs` 和 `python3 scripts/check_lab.py`。这些检查不消耗模型用量。公式排版按需使用 [KaTeX](https://katex.org/)，脚本及样式启用资源完整性校验。


## V1.0 基础功能（公开版）

建议从“选题探索”中的“再保险”开始。选择一个问题，查看相关题录，用“以此写作”生成示范稿。也可以直接在“论文评阅”里载入示例稿，或导入 PDF、TXT、Markdown、TeX。编辑器支持按意见手动修订，保存版本后可以查看段落差异和再次评阅。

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

默认在浏览器本地处理，导入 PDF 时从 jsDelivr 加载固定版本的 PDF.js。需要按特定课题完整起草、评阅或按选定意见自动修订时，可在设置中启用 [OpenRouter](https://openrouter.ai/)。密钥只在本页面内存中使用。模型调用会向 OpenRouter 及所选模型供应商发送相应的研究课题、稿件、题录或意见，可能产生费用。请使用有权处理的内容，逐项检查输出中的引用、假设、证明与数据。模型评阅需要支持结构化输出的模型。

## 仅调试静态公开版

静态模块项目，GitHub Pages 使用 main 分支根目录，无需构建。开发环境可用 Python 3 启动。不要直接通过 file 协议打开。

```sh
python3 -m http.server 8772 --bind 127.0.0.1
```

访问 http://127.0.0.1:8772/ 。维护时使用下列命令更新目录和执行离线检查。检查需要 Node.js 22.12 或更新版本。更新后核对篇数、日期和页面说明，将改动提交至 main。模型测试使用模拟响应，不发生付费请求。

```sh
python3 scripts/catalog.py
node scripts/check.mjs
```

流程参考 [StatsPaperEvo](https://wanzhengyan.github.io/StatsPaperEvo/)。图标使用 [Lucide](https://lucide.dev/) 并保留[许可说明](assets/LUCIDE-LICENSE.txt)。首页曲面和期刊封面为站内程序绘制的示意图。
