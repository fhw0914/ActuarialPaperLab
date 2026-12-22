// Versions and integrity digests from https://katex.org/docs/browser
const base = 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/'
const resources = {
  css: 'sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG',
  js: 'sha384-a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE'
}

const loading = {}
function load(type) {
  return loading[type] ??= new Promise((resolve, reject) => {
    const node = document.createElement(type === 'css' ? 'link' : 'script')
    node.integrity = resources[type]
    node.crossOrigin = 'anonymous'
    node.referrerPolicy = 'no-referrer'
    if (type === 'css') {
      node.rel = 'stylesheet'
      node.href = base + 'katex.min.css'
    } else {
      node.src = base + 'katex.min.js'
    }
    const timeout = setTimeout(fail, 10000)
    function fail() {
      clearTimeout(timeout)
      node.remove()
      delete loading[type]
      reject()
    }
    node.onload = () => { clearTimeout(timeout); resolve() }
    node.onerror = fail
    document.head.append(node)
  })
}

const closing = { '$': '$', '$$': '$$', '\\(': '\\)', '\\[': '\\]' }
const ignore = 'pre, code, textarea, script, style, .katex, .math-inline, .math-block'

// The Markdown preview uses one paragraph per source line. Carry display
// delimiters across adjacent paragraphs, leaving all non-math markup intact.
function expressions(container) {
  const jobs = []
  let open, previous
  for (const block of container.querySelectorAll('p,h1,h2,h3,h4,h5,h6,td,th')) {
    if (block.tagName !== 'P' || previous?.tagName !== 'P' ||
        block.previousElementSibling !== previous || !open?.display) open = null
    if (open) open.tex += '\n'
    previous = block
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    for (let node; (node = walker.nextNode());) {
      if (node.parentElement.closest(ignore)) { open = null; continue }
      const line = node.data
      let from = 0
      // Consume escaped dollars and doubled backslashes as ordinary text.
      for (const match of line.matchAll(/\\[\\$()[\]]|\$\$?/g)) {
        const token = match[0], at = match.index, end = at + token.length
        if (!closing[token] && token !== open?.close) continue
        if (open) {
          if (token !== open.close) continue
          // Avoid interpreting prices such as "$100 and $150" as mathematics.
          if (token === '$' && (/\s/.test(line[at - 1]) || /\d/.test(line[end]))) {
            open = null
          } else {
            const tex = (open.tex + line.slice(from, at)).trim()
            if (tex && tex.length <= 16384) jobs.push({ ...open, tex, node, end, block })
            open = null
            continue
          }
        }
        if (token === '$' && /\s/.test(line[end])) continue
        open = {
          first: node, start: at, firstBlock: block, close: closing[token],
          display: token === '$$' || token === '\\[', tex: ''
        }
        from = end
      }
      if (open) open.tex += line.slice(from)
    }
  }
  return jobs
}

function render(job) {
  const { tex, display, first, start, node, end, firstBlock, block } = job
  const span = document.createElement('span')
  span.className = display ? 'math-block' : 'math-inline'
  // A detached target keeps both syntax errors and rejected commands local.
  window.katex.render(tex, span, {
    displayMode: display, output: 'htmlAndMathml', trust: false, throwOnError: true,
    strict: 'ignore', maxExpand: 500, maxSize: 20, macros: {}
  })
  // With trust disabled, KaTeX can replace a forbidden command with a
  // red text label instead of throwing. Keep the unmodified source then.
  const html = span.querySelector('.katex-html')
  if (!html || /\\(?:href|url|includegraphics|htmlClass|htmlId|htmlStyle|htmlData)\b/.test(html.textContent)) return
  const range = document.createRange()
  range.setStart(first, start)
  range.setEnd(node, end)
  range.deleteContents()
  range.setStart(first, start)
  range.collapse(true)
  range.insertNode(span)
  if (block !== firstBlock && !block.textContent.trim()) block.remove()
}

export async function typeset(container) {
  if (!container || !/[$]|\\[[(]/.test(container.textContent)) return
  const jobs = expressions(container)
  if (!jobs.length) return
  try {
    await Promise.all([load('css'), load('js')])
  } catch {
    return
  }
  // Work backwards so edits cannot invalidate the remaining text offsets.
  for (const job of jobs.reverse()) {
    if (!container.contains(job.first) || !container.contains(job.node)) continue
    try { render(job) } catch { /* Preserve the original TeX. */ }
  }
  // Font metrics must settle before the caller opens the print dialog.
  container.getBoundingClientRect()
  if (document.fonts) await Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 7000))])
  for (const block of container.querySelectorAll('.math-block')) {
    const width = block.querySelector('.katex-html')?.getBoundingClientRect().width
    const size = parseFloat(getComputedStyle(block).fontSize)
    if (width && size) block.style.setProperty('--math-print-limit', (158 * size / width) + 'mm')
  }
}
