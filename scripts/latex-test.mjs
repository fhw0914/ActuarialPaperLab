import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { toLatex } from '../latex.js'
import { simulationBlock } from '../numerical.js'

const article = String.raw`# Pricing $X_t$ under a 2% loading & finite limits

## Abstract
For Müller & García, a $100 payment and a $250 limit have different units from a 3% loading. [S1, p. 4, ¶2]

**Keywords** Loss distributions, insurance

## Motivation
A *risk* may have mean μ ≤ 5 with variance σ². Special characters #_{}^~ and a price of \$25.
The survival probability is \(S(x)=\Pr(X>x)\).

### Derivation
**Proposition.** For $a \geq 0$,
$$
\begin{aligned}
Y &= \min(X,a) \\
\mathbb{E}[Y] &= \int_0^a S(t)\,dt .
\end{aligned}
$$
\[ \frac{1}{2} \leq 1 \]

| Description | Estimate | Range |
|:---|---:|---|
| A & B | 25% | $[0,1]$ |
| Charged premium | $P_i$ | $P_i \geq 0$ |

## References
[S1] Müller & García (2026). A test record. https://doi.org/10.1234/abc_def
`
const bad = String.raw`# Control characters
\input{private} \write18{unexpected} $\includegraphics{remote}$
$\begin{document}x\end{document}$ $\def\x{a}$ $a^^5cb$
$\csname input\endcsname$ $\newcommand{\x}{a}$ $\end{document}$
$\frac{a}{b$ $\directlua{bad}$ $x%y$ $\unknown{a}$ $\frac{1}{2}$
`
const array=String.raw`\begin{array}{c|rr}K&1&2\\\hline p&0&1\end{array}`
assert.ok(toLatex('$$'+array+'$$').includes(array))
assert.ok(!toLatex('$$'+array.replace('c|rr','@{unsafe}rr')+'$$').includes('\\begin{array}'))
const tex = toLatex(article)
const longPaper='## Abstract\n\n'+'Contractual limits. '.repeat(3300)+'\n\n## 8. Conclusion\n\n## References\n'
assert.match(toLatex(longPaper),/margin=23mm/)
assert.match(toLatex(longPaper.replace('8.','6.')),/margin=26mm/)
assert.match(toLatex(longPaper),/11pt,a4paper/)
const manual=toLatex('# Paper\n## 2. Literature\n### Evidence\n#### Margins\n## 3. Model\n### Bounds')
assert.match(manual,/\\subsection\*\{Evidence\}/)
assert.match(manual,/\\subsubsection\*\{Margins\}/)
assert.match(manual,/\\subsection\*\{Bounds\}/)
assert.match(toLatex('# Paper\n## Model\n### Bounds'),/\\subsection\{Bounds\}/)
for (const expected of [
  '\\papertitle{Pricing \\(X_t\\) under a 2\\% loading \\& finite limits}',
  '\\begin{summary}', 'Müller \\& García', '\\$100 payment and a \\$250',
  '\\hyperlink{ref-S1}{[S1, p. 4, ¶2]}', '\\hypertarget{ref-S1}',
  '\\begin{aligned}', '\\end{aligned}', '\\frac{1}{2}',
  '\\textbf{Proposition.}', '\\begin{tabularx}', '25\\%',
  '\\url{https://doi.org/10.1234/abc_def}', '\\end{document}'
]) assert(tex.includes(expected), 'Missing ' + expected)
const escaped = toLatex(bad)
assert(!/\\(?:input|write|includegraphics|csname|def\\x|unknown|directlua)\b|\^\^/.test(escaped))
assert.equal(escaped.match(/\\end\{document\}/g).length,1)
assert.equal(escaped.match(/\\begin\{document\}/g).length,1)
assert.equal(toLatex(article.replace(/\n/g,'\r\n')),tex)
assert.equal(toLatex(article.replace('[S1, p. 4, ¶2]','$& $&')),tex)
assert.match(toLatex('A [S2, p. 1, ¶1] [S2, p. 1, ¶2]'),/¶1\] \[S2, p\. 1, ¶2\]/)

const simulation = simulationBlock({
  plan:{scenario:'paired'},title:'A & B at a 5% benchmark',link:'Two hypothetical contracts.',
  description:'Both estimates share the same samples.',runtime:'Python',seed:12,draws:20000,
  xLabel:'Exposure',yLabel:'Difference',
  rows:Array.from({length:21},(_,i)=>({
    x:1e-12 + i * 1e-23, estimate:(i-10)*1.234567e-12, baseline:1e-13, se:5e-14, pairedSE:1e-15
  }))
}).replace('Paired SE','PairedMonteCarloStandardError')
const plotted = toLatex('# Numerical comparison\n\n'+simulation+'\n\n## 5. Discussion\n\nEnd.')
assert.ok(!plotted.includes('actuarial-simulation'))
assert.ok(plotted.includes('\\subsection*{Monte Carlo experiment}'))
const boxes = [...plotted.matchAll(/\\begin\{minipage\}([\s\S]+?)\\end\{minipage\}/g)].map(m=>m[1])
assert.equal(boxes.length,2)
assert.equal(plotted.match(/\\end\{minipage\}/g).length,2)
assert.match(boxes[0],/Table 1\..*5\\% benchmark[\s\S]*\\begin\{tabularx\}[\s\S]*\\end\{tabularx\}/)
assert.match(boxes[0],/\\allowbreak\{\}/)
assert.ok(boxes[0].includes('1.00000000001e-12'))
assert.match(boxes[1],/\\begin\{picture\}[\s\S]*\\end\{picture\}[\s\S]*Figure 1\./)
assert.equal(boxes[1].match(/\\textbullet/g).length,21)
assert.ok(!/\\(?:includegraphics|input|write|circle)\b|Infinity|NaN/.test(plotted))
assert.ok(!toLatex(simulation.replace('1.00000000001e-12','NaN')).includes('\\begin{picture}'))
assert.ok(!toLatex(simulation.replaceAll(/<!--.*-->/g,'')).includes('\\begin{picture}'))
const unsafe = toLatex(simulation.replace('Figure 1.', 'Figure 1. \\end{minipage}\\input{bad}')
  .replace('PairedMonteCarloStandardError','\\write18{unsafe}').replace('A & B','\\end{document}'))
assert.ok(!/\\(?:input|write|includegraphics)\b/.test(unsafe))
assert.equal(unsafe.match(/\\end\{minipage\}/g).length,2)
assert.equal(unsafe.match(/\\end\{document\}/g).length,1)
const pool = simulationBlock({
  plan:{scenario:'pool'},title:'Gain',link:'Two states.',description:'Fixed contract.',
  runtime:'Python',seed:12,draws:10000,xLabel:'Weight',yLabel:'Gain',
  rows:[0,1].map(x=>({x,estimate:2.25,baseline:2.25,se:0}))
})
const constant = toLatex(pool)
assert.ok(constant.includes('{4}{R}'))
assert.equal(constant.match(/\\begin\{picture\}/g).length,1)
assert.equal(constant.match(/\\end\{picture\}/g).length,1)
assert.ok(!/Infinity|NaN/.test(constant))
assert.ok(!toLatex(pool.replace('| 0 | 2.25','| \\input{bad} | 2.25')).includes('\\begin{picture}'))

if (process.argv.includes('--compile')) {
  const tmp = fileURLToPath(new URL('../.local/V4/tex-test/',import.meta.url))
  mkdirSync(tmp,{recursive:true})
  const dir = mkdtempSync(tmp + 'tex-')
  try {
    for (const manuscript of [tex, escaped, plotted, constant]) {
      writeFileSync(dir + '/paper.tex', manuscript)
      const result = spawnSync('tectonic',['--untrusted','-C','paper.tex'],{cwd:dir,encoding:'utf8',timeout:30000})
      assert.equal(result.status,0,result.error?.message ?? result.stderr)
      if ([plotted,constant].includes(manuscript)) assert.doesNotMatch(result.stderr,/Overfull|Missing character|not representable/i)
      assert.equal(readFileSync(dir+'/paper.pdf').subarray(0,5).toString(),'%PDF-')
    }
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
}
console.log('LaTeX tests passed.')

const nestedLimits=String.raw`\max_{\substack{1\le k\le n\\0\le t\le k}}\frac{q_{kt}}{M_{kt}}`
assert.ok(toLatex('$$'+nestedLimits+'$$').includes(nestedLimits))
for(const malformed of [String.raw`\substack\input{x}`,String.raw`\substack{A}\\B`,String.raw`\substack A`,String.raw`\substack{A`]){
  assert.ok(toLatex('$$'+malformed+'$$').includes('\\texttt{'))
}
assert.ok(toLatex('$$\nA=\\ \n'+nestedLimits+'\n$$').includes(nestedLimits))
