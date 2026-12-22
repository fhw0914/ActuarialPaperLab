// Self-contained manuscript for XeLaTeX or Tectonic. Only the fixed template
// and a small mathematical vocabulary can contribute executable LaTeX.
import {chartTex} from './numerical.js'

const preamble = String.raw`% Compile with XeLaTeX or Tectonic. No external bibliography required.
\documentclass[11pt,a4paper]{article}
\usepackage[margin=26mm,top=26mm,bottom=26mm,headheight=15pt]{geometry}
\usepackage{fontspec,amsmath,amssymb,booktabs,tabularx,xcolor}
\newfontfamily\plotnumbers{lmroman10-regular.otf}
\newcommand{\compactnumbers}{\plotnumbers\fontsize{8pt}{10pt}\selectfont}
\usepackage[unicode,hidelinks]{hyperref}
\definecolor{ink}{HTML}{171717}
\setlength{\parindent}{1.35em}
\setlength{\parskip}{1pt plus 1pt}
\setlength{\emergencystretch}{3em}
\linespread{1.02}
\frenchspacing
\raggedbottom
\widowpenalty=9000
\clubpenalty=9000
\urlstyle{same}
\setcounter{secnumdepth}{2}
\makeatletter
\def\ps@paper{%
  \def\@oddhead{\small\color{ink}\scshape Actuarial Science\hfil Working Paper}%
  \def\@oddfoot{\hfil\small\thepage\hfil}%
  \let\@evenhead\@oddhead\let\@evenfoot\@oddfoot}
\renewcommand\section{\@startsection{section}{1}{0pt}
  {-3.1ex plus -1ex minus -.2ex}{1.4ex plus .2ex}{\large\bfseries\color{ink}}}
\renewcommand\subsection{\@startsection{subsection}{2}{0pt}
  {-2.5ex plus -.5ex}{1ex}{\normalsize\bfseries}}
\makeatother
\pagestyle{paper}
\newcommand{\papertitle}[1]{\noindent\rule{\linewidth}{.7pt}\par
  \vspace{.65em}{\raggedright\LARGE\bfseries\color{ink}#1\par}\vspace{.65em}}
\newenvironment{summary}{\begin{quote}\small\noindent
  {\bfseries\color{ink}Abstract.}\enspace\ignorespaces}{\end{quote}}
\newcommand{\referenceitem}{\par\small\smallskip\noindent\hangindent=2em\hangafter=1\relax}
\newcolumntype{L}{>{\raggedright\arraybackslash}X}
\newcolumntype{R}{>{\raggedleft\arraybackslash}X}
`.trim()

const esc = {
  '\\':'\\textbackslash{}', '{':'\\{', '}':'\\}', '#':'\\#', '$':'\\$', '%':'\\%',
  '&':'\\&', '_':'\\_', '~':'\\textasciitilde{}', '^':'\\textasciicircum{}',
  '<':'\\textless{}', '>':'\\textgreater{}', '|':'\\textbar{}'
}
const symbols = {
  '≤':'leq','≥':'geq','≠':'neq','≈':'approx','→':'to','←':'leftarrow','⇒':'Rightarrow',
  '⇔':'Leftrightarrow','∞':'infty','∈':'in','∉':'notin','⊆':'subseteq','⊂':'subset',
  '∀':'forall','∃':'exists','∅':'emptyset','∩':'cap','∪':'cup','±':'pm','×':'times',
  '÷':'div','∑':'sum','∏':'prod','∫':'int','∂':'partial','∇':'nabla','∼':'sim',
  '⋅':'cdot','·':'cdot','⊥':'perp','…':'ldots','⋯':'cdots','√':'surd','′':'prime',
  'ℝ':'mathbb{R}','ℕ':'mathbb{N}','ℤ':'mathbb{Z}','ℙ':'mathbb{P}','𝔼':'mathbb{E}'
}
const greek = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi mathrm{o} pi rho varsigma sigma tau upsilon phi chi psi omega'
Array.from('αβγδεζηθικλμνξοπρςστυφχψωΓΔΘΛΞΠΣΥΦΨΩ').forEach((c,i) => {
  symbols[c] = (greek + ' Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega').split(' ')[i]
})
const numeric = {'−':'-', '₊':'_{+}', '₋':'_{-}', 'ₜ':'_{t}', 'ⱼ':'_{j}', 'ᵢ':'_{i}', 'ₙ':'_{n}'}
Array.from('⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉').forEach((c,i) => { numeric[c] = (i < 10 ? '^' : '_') + '{' + (i % 10) + '}' })

function text(s) {
  return Array.from(s, c => {
    if (esc[c]) return esc[c]
    if (symbols[c]) return '\\ensuremath{\\' + symbols[c] + '}'
    if (numeric[c]) return '\\ensuremath{{}' + numeric[c] + '}'
    return c
  }).join('')
}

const commands = new Set((greek + ' ' + String.raw`
Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega varepsilon vartheta varpi varrho varphi
frac dfrac tfrac binom dbinom tbinom sqrt sum prod coprod int iint iiint oint limits nolimits
sin cos tan cot sec csc sinh cosh tanh arcsin arccos arctan log ln exp lim limsup liminf sup inf
min max det gcd arg Pr dim ker mod bmod pmod operatorname mathop mathrm mathcal mathbb mathsf
mathbf mathit mathfrak boldsymbol text textrm textbf textit textnormal rm bf it
overline underline hat widehat bar tilde widetilde vec dot ddot ddots dots cdots ldots vdots
underbrace overbrace overset underset stackrel substack displaystyle textstyle scriptstyle scriptscriptstyle
quad qquad enspace thinspace left right middle big Big bigg Bigg bigl Bigl biggl Biggl bigr Bigr biggr Biggr
lbrace rbrace lvert rvert vert lVert rVert Vert langle rangle lceil rceil lfloor rfloor
le leq leqslant ge geq geqslant neq ne sim simeq approx equiv asymp propto ll gg prec succ preceq succeq
subset subseteq supset supseteq subsetneq supsetneq in ni notin not forall exists nexists
perp mid nmid parallel partial nabla prime infty emptyset varnothing pm mp times div cdot ast circ bullet
oplus otimes odot land lor lnot wedge vee cap cup bigcap bigcup setminus backslash
to gets mapsto rightarrow leftarrow Rightarrow Leftarrow longrightarrow longleftarrow
leftrightarrow Leftrightarrow Longrightarrow Longleftrightarrow implies iff uparrow downarrow
top square Box blacksquare triangle colon dagger star ell hbar Re Im aleph nonumber notag tag
`).trim().split(/\s+/))
const environments = new Set('aligned gathered cases array matrix pmatrix bmatrix Bmatrix vmatrix Vmatrix smallmatrix'.split(' '))

function math(source, display = false) {
  // A line ending after TeX's backslash-space becomes a control space
  // after the Markdown lines have been trimmed.
  source=source.replace(/\n/g,' ')
  const literal = () => '\\texttt{' + text(source.replace(/\s+/g, ' ')) + '}'
  if (!source.trim() || source.length > 18000 || /\^\^|[$]/.test(source)) return literal()
  // TeX array preambles can normally inject extra material. Only permit
  // ordinary alignment columns and vertical rules in a bounded preamble.
  if (/\\begin\{array\}(?!\s*\{[lcr|]{1,24}\})/.test(source)) return literal()
  const stack = []
  let result = '', substack = false
  for (const [s, kind, env] of source.matchAll(/\\(begin|end)\{([A-Za-z]+)\}|\\(?:[a-zA-Z]+|[\s\S])|[\s\S]/gu)) {
    if (substack && s !== '{' && !/^\s$/.test(s)) return literal()
    if (kind) {
      if (!environments.has(env)) return literal()
      if (kind === 'begin') stack.push(env)
      else if (stack.pop() !== env) return literal()
    } else if (s.startsWith('\\')) {
      if (!commands.has(s.slice(1)) && !/^\\[\\{}&%#_|!,;: ]$/.test(s)
          && !(s==='\\hline'&&stack.at(-1)==='array')) return literal()
      if (s === '\\\\' && !stack.some(x => x !== '{')) return literal()
      if (s === '\\substack') substack = true
    } else if (s === '{') {
      stack.push(substack ? '{substack' : '{')
      substack = false
    } else if (s === '}' && !['{','{substack'].includes(stack.pop())) return literal()
    if (stack.length > 64) return literal()
    if (symbols[s]) result += '{\\' + symbols[s] + '}'
    else if (numeric[s]) result += numeric[s]
    else if (s === '#' || s === '%' || (s === '&' && !stack.some(x => !x.startsWith('{')))) result += '\\' + s
    else result += s === '\n' ? ' ' : s
  }
  if (stack.length || substack || /[\^_]\s*$|\^\^/.test(result)) return literal()
  return display ? '\\[\n' + result.trim() + '\n\\]' : '\\(' + result.trim() + '\\)'
}

const tokens = /\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)|\*\*(.+?)\*\*|\*([^*\n]+?)\*|\x60([^\x60\n]+)\x60|(https?:\/\/[A-Za-z0-9./_()~:;+-]+)|\[(S\d+)(?:,\s*p\.\s*\d+,\s*¶\s*\d+|:E\d+)?\]/g
function inline(s, refs, nested = false) {
  let out = '', offset = 0
  for (const m of s.matchAll(tokens)) {
    out += text(s.slice(offset,m.index))
    if (m[1] || m[2]) out += math(m[1] || m[2], true)
    else if (m[3] || m[4]) out += math(m[3] || m[4])
    else if (!nested && (m[5] || m[6])) out += (m[5] ? '\\textbf{' : '\\emph{') + inline(m[5] || m[6], refs, true) + '}'
    else if (m[7]) out += '\\texttt{' + text(m[7]) + '}'
    else if (m[8]) {
      const url = m[8].replace(/[.;]+$/,'')
      out += '\\url{' + url + '}' + text(m[8].slice(url.length))
    } else if (m[9] && refs.has(m[9])) out += '\\hyperlink{ref-' + m[9] + '}{' + text(m[0]) + '}'
    else out += text(m[0] === '\\$' ? '$' : m[0])
    offset = m.index + m[0].length
  }
  return out + text(s.slice(offset))
}

const row = s => s.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|'))
function readTable(lines, at) {
  if (!lines[at]?.includes('|') || !lines[at+1]?.includes('|')) return null
  const header = row(lines[at]), separator = row(lines[at+1])
  if (header.length < 2 || header.length > 12 || header.length !== separator.length ||
      !separator.every(x => /^:?-{2,}:?$/.test(x))) return null
  const rows = [header]
  let end = at+1
  while (lines[end+1]?.includes('|')) {
    const next = row(lines[end+1])
    if (next.length !== header.length) break
    rows.push(next)
    end++
  }
  return {rows,end}
}

const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/
function numericChart(rows) {
  if (rows.length<3 || rows.length>22 || ![4,5].includes(rows[0].length)) return ''
  const data = rows.slice(1)
  if (!data.every(r=>r.every(value=>decimal.test(value) && Number.isFinite(+value)))) return ''
  // Only numerical data enters the picture generator. The first line is
  // discarded by chartTex. Do not pass user-authored headers or captions.
  // Older offline Tectonic caches do not contain lmroman9 or lcircle10.
  // Reuse the document's scalable Latin Modern face for labels and dots.
  return chartTex([rows[0][0]==='t'?'| t |':'| x |',...data.map(r=>'| '+r.join(' | ')+' |')].join('\n'))
    .replace('\\footnotesize','\\compactnumbers')
    .replaceAll('\\circle*{5}','\\makebox(0,0){\\normalfont\\normalsize\\textbullet}')
}

function figure(picture, caption, refs) {
  // chartTex opens a minipage so the caption can live inside the same box.
  return [picture,'\\normalfont\\raggedright\\small\\color{black}%',inline(caption,refs),
    '\\par\\end{minipage}\\par\\medskip'].join('\n')
}

function table(rows, refs, caption, simulation) {
  const cols = rows[0].length
  const numeric = simulation && [4,5].includes(cols) && rows.slice(1).every(r => r.every(v=>decimal.test(v)))
  const width = Math.max(...rows.slice(1).map(r=>Math.max(...r.map(s=>s.length))))
  const compact = width>15
  const cell = (s, header) => {
    if (!numeric) return (header ? '\\bfseries ' : '') + inline(s, refs)
    if (header) {
      const chunks = s.split(/([A-Za-z0-9]{11,}|[A-Z]{8,})/g)
      return '\\bfseries ' + chunks.map((part,i)=>{
        if (i%2===0) return text(part)
        return part.split(/(?<=[a-z])(?=[A-Z])/g)
          .flatMap(word=>word.length>10 || /^[A-Z]{8,}$/.test(word) ? word.match(/.{1,7}/g) : [word])
          .map(text).join('\\allowbreak{}')
      }).join('')
    }
    const digits = text(s).replace(/(\d{16})(?=\d)/g,'$1\\allowbreak{}')
    return (compact?'\\compactnumbers ':'') + (s.length>19 ? digits.replace(/([eE])/, '\\allowbreak{}$1') : digits)
  }
  return [
    '\\par\\medskip\\noindent\\begin{minipage}{\\linewidth}%',
    caption ? '\\small\\raggedright '+inline(caption,refs)+'\\par\\smallskip' : '',
    '\\small\\renewcommand{\\arraystretch}{1.23}%',
    numeric ? '\\setlength{\\tabcolsep}{3pt}%' : '',
    '\\noindent\\begin{tabularx}{\\linewidth}{@{}*{' + cols + '}{'+(numeric?'R':'L')+'}@{}}', '\\toprule',
    ...rows.map((r, i) => r.map(c => cell(c,i===0)).join(' & ') + ' \\\\' + (i===0 ? ' \\midrule' : '')),
    '\\bottomrule', '\\end{tabularx}\\par\\end{minipage}\\par\\medskip'
  ].filter(Boolean).join('\n')
}

export function toLatex(body) {
  const raw = String(body ?? '').normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')
  // A revision can contain the original locator alongside an identical
  // resolved evidence token. Keep one copy of adjacent identical locators.
  const lines = raw.trim().split('\n').map(s => s.trim()
    .replace(/(\[S\d+,\s*p\.\s*\d+,\s*¶\s*\d+\])(?:\s*\1)+/g,'$1'))
  const refs = new Set([...raw.matchAll(/^\s*\[(S\d+)\]\s+/gm)].map(m => m[1]))
  // Leave more space for displays and references in an eight-section
  // journal manuscript while retaining the 11 pt face.
  const longArticle=raw.length>=65000&&/^## Abstract\b/im.test(raw)&&
    /^## 8[. ]/m.test(raw)&&/^## References\b/im.test(raw)
  const layout=longArticle?preamble.replaceAll('26mm','23mm').replace('{1.02}','{1.00}'):preamble
  const output = [layout,'\\begin{document}']
  let scope = '', references = false, title = false
  let simulation = false, pendingPicture = '', autoSection = false, autoSubsection = false
  function close() {
    if (scope) output.push('\\end{' + scope + '}')
    scope = ''
  }
  for (let i=0;i<lines.length;i++) {
    const line = lines[i]
    if (!line) continue
    if (line === '<!-- actuarial-simulation -->') {
      simulation = true
      pendingPicture = ''
      continue
    }
    if (line === '<!-- /actuarial-simulation -->') {
      if (pendingPicture) output.push(figure(pendingPicture,'',refs))
      simulation = false
      pendingPicture = ''
      continue
    }
    if (simulation && pendingPicture && /^\*\*Figure\s+\d+\b/i.test(line)) {
      output.push(figure(pendingPicture,line,refs))
      pendingPicture = ''
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      close()
      const label = heading[2], level = heading[1].length
      const clean = label.replace(/^\d+(?:\.\d+)*[.)]?\s+/,'')
      if(level<=2)autoSection=autoSubsection=false
      references = /^(references|bibliography)$/i.test(clean)
      if (level === 1 && !title) {
        output.push('\\papertitle{' + inline(label,refs) + '}')
        title = true
      } else if (/^abstract$/i.test(clean)) {
        output.push('\\begin{summary}')
        scope = 'summary'
      } else {
        const cmd = level <= 2 ? 'section' : level === 3 ? 'subsection' : 'subsubsection'
        // A starred or manually numbered parent does not advance the TeX
        // section counter. Numbering its children would produce e.g. 0.1.
        const star = simulation || references || label !== clean || /^(?:acknowledg|appendix\b)/i.test(clean)
          || (level===3&&!autoSection) || (level>3&&!autoSubsection)
        if(level<=2)autoSection=!star
        if(level===3)autoSubsection=!star
        output.push('\\' + cmd + (star ? '*' : '') + '{' + inline(label,refs) + '}')
      }
      continue
    }
    const caption = /^\*\*Table\s+\d+\b/i.test(line) ? line : ''
    let at = i
    if (caption) {
      at++
      while (lines[at] === '') at++
    }
    const input = readTable(lines,at)
    if (input) {
      output.push(table(input.rows,refs,caption,simulation))
      if (simulation) pendingPicture = numericChart(input.rows)
      i = input.end
      continue
    }
    if (line.startsWith('$$') || line.startsWith('\\[')) {
      const end = line.startsWith('$$') ? '$$' : '\\]'
      let j = i
      while (j < lines.length && !lines[j].slice(j === i ? 2 : 0).includes(end)) j++
      if (j < lines.length) {
        output.push(inline(lines.slice(i,j+1).join('\n'),refs))
        i = j
        continue
      }
    }
    const ref = references && line.match(/^\[(S\d+)\]\s+(.+)/)
    if (ref) output.push('\\referenceitem\\hypertarget{ref-' + ref[1] + '}{\\textbf{[' + ref[1] + ']}} ' + inline(ref[2],refs))
    else if (references) output.push('\\referenceitem ' + inline(line,refs))
    else if (/^[-+*]\s+/.test(line)) output.push('\\noindent\\hangindent=1.3em\\textbullet\\enspace ' + inline(line.slice(2),refs))
    else output.push(inline(line,refs))
  }
  close()
  return output.join('\n\n').replace('\\begin{summary}\n\n','\\begin{summary}\n') + '\n\n\\end{document}\n'
}
