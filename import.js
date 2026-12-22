// Read only local bytes. PDF.js and its worker are loaded on demand.
const PDF_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/'
// PDF.js uses Uint8Array.toHex while reading document identifiers.
const PDF_BUILD = PDF_BASE + (Uint8Array.prototype.toHex ? 'build/' : 'legacy/build/')
const MAX_BYTES = 15 * 1024 * 1024
const MAX_CHARS = 300000

class ImportError extends Error {}

function checkLength(text) {
  if (text.length > MAX_CHARS) throw new ImportError('正文超过 30 万字符，请分章节导入。')
}

function decodeText(bytes) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  let text
  try {
    text = new TextDecoder(encoding, {fatal: true}).decode(bytes)
  } catch {
    throw new ImportError('无法识别文字编码，请另存为 UTF-8 后导入。')
  }
  if (text.includes('\0')) throw new ImportError('请选择纯文本文件，或另存为 UTF-8 后导入。')
  checkLength(text)
  if (!text.trim()) throw new ImportError('文件没有正文，请选择其他文件。')
  return text.replace(/\r\n?/g, '\n')
}

async function readPdf(data) {
  let pdfjs
  try {
    pdfjs = await import(PDF_BUILD + 'pdf.min.mjs')
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_BUILD + 'pdf.worker.min.mjs'
  } catch {
    throw new ImportError('无法加载 PDF 解析器，请检查网络或改用纯文本。')
  }
  let task
  try {
    task = pdfjs.getDocument({
      data, isEvalSupported: false, useWasm: false,
      cMapUrl: PDF_BASE + 'cmaps/', cMapPacked: true,
      standardFontDataUrl: PDF_BASE + 'standard_fonts/'
    })
    const doc = await task.promise
    const pages = []
    let length = 0
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const reader = page.streamTextContent().getReader()
      let pageText = ''
      try {
        while (true) {
          const {done, value} = await reader.read()
          if (done) break
          for (const item of value.items) {
            if (typeof item.str === 'string') pageText += item.str + (item.hasEOL ? '\n' : '')
          }
          if (length + pageText.length > MAX_CHARS) throw new ImportError('正文超过 30 万字符，请拆分文档。')
        }
      } finally {
        reader.releaseLock()
        page.cleanup()
      }
      const body = pageText.trim()
      pages.push(body)
      length += body.length
    }
    if (!length) throw new ImportError('未提取到文字。若为扫描件，请先用 OCR 识别文字。')
    return pages
  } catch (error) {
    if (error instanceof ImportError) throw error
    if (error.name === 'PasswordException') throw new ImportError('PDF 已加密，请先解除密码保护。')
    if (/worker|fetch|module/i.test(error.message)) {
      throw new ImportError('PDF 解析组件加载失败，请检查网络后重试。')
    }
    throw new ImportError('无法读取此 PDF，请检查文件是否完整或改用纯文本。')
  } finally {
    await task?.destroy().catch(() => {})
  }
}

export async function readPages(file) {
  if (!file || !/\.(pdf|tex|md|txt)$/i.test(file.name)) {
    throw new ImportError('请选择 PDF、TeX、Markdown（.md）或 TXT 文件。')
  }
  if (file.size > MAX_BYTES) throw new ImportError('文件超过 15 MB，请拆分后导入。')
  if (!file.size) throw new ImportError('文件为空，请选择其他文件。')
  let bytes
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new ImportError('无法打开本地文件，请重新选择。')
  }
  return /\.pdf$/i.test(file.name) ? readPdf(bytes) : decodeText(bytes).split(/\f/)
}

export async function readFile(file) {
  return (await readPages(file)).filter(Boolean).join('\n\n')
}
