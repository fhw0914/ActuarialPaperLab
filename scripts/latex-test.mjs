import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { toLatex } from '../latex.js'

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

if (process.argv.includes('--compile')) {
  const tmp = fileURLToPath(new URL('../.local/',import.meta.url))
  mkdirSync(tmp,{recursive:true})
  const dir = mkdtempSync(tmp + 'tex-')
  try {
    for (const manuscript of [tex, escaped]) {
      writeFileSync(dir + '/paper.tex', manuscript)
      const result = spawnSync('tectonic',['--untrusted','-C','paper.tex'],{cwd:dir,encoding:'utf8',timeout:30000})
      assert.equal(result.status,0,result.error?.message ?? result.stderr)
      assert.equal(readFileSync(dir+'/paper.pdf').subarray(0,5).toString(),'%PDF-')
    }
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
}
console.log('LaTeX tests passed.')
