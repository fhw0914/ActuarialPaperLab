# ActuarialLab · 精算论文工作台

[打开网站](https://fhw0914.github.io/ActuarialPaperLab/) · [四刊文库](https://fhw0914.github.io/ActuarialPaperLab/#library) · [选题探索](https://fhw0914.github.io/ActuarialPaperLab/#ideas) · [论文写作](https://fhw0914.github.io/ActuarialPaperLab/#write) · [论文评阅](https://fhw0914.github.io/ActuarialPaperLab/#review)

## V1.0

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

## 数据保存与模型

稿件、版本、笔记和收藏存入当前浏览器的 localStorage，未加密，不跨设备同步。相同来源的其他页面也可能访问浏览器存储。清理浏览器数据可能丢失内容，请保留原始文件和定期导出。处理敏感内容时请使用独立的本地环境。

默认在浏览器本地处理，导入 PDF 时从 jsDelivr 加载固定版本的 PDF.js。需要按特定课题完整起草、评阅或按选定意见自动修订时，可在设置中启用 [OpenRouter](https://openrouter.ai/)。密钥只在本页面内存中使用。模型调用会向 OpenRouter 及所选模型供应商发送相应的研究课题、稿件、题录或意见，可能产生费用。请使用有权处理的内容，逐项检查输出中的引用、假设、证明与数据。模型评阅需要支持结构化输出的模型。

## 运行与维护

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
