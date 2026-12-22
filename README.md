# ActuarialLab · 精算论文工作台

[打开网站](https://fhw0914.github.io/ActuarialPaperLab/) · [四刊文库](https://fhw0914.github.io/ActuarialPaperLab/#library) · [选题探索](https://fhw0914.github.io/ActuarialPaperLab/#ideas) · [论文写作](https://fhw0914.github.io/ActuarialPaperLab/#write) · [论文评阅](https://fhw0914.github.io/ActuarialPaperLab/#review)

## V2.0 深度研究

[打开公开版](https://fhw0914.github.io/ActuarialPaperLab/#research) · [本机工作台](http://127.0.0.1:8773/#research) · [OpenAI 账号用量说明](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)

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
