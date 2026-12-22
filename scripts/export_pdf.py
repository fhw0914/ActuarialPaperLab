"""Typeset the same Markdown as the browser, using only a fixed local template."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

ROOT = Path(__file__).resolve().parent.parent
BIN = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/native/tectonic/tectonic'
NODE = shutil.which('node') or '/Applications/ChatGPT.app/Contents/Resources/node'
TECTONIC = shutil.which('tectonic') or str(BIN)
LOCK = threading.Lock()
# No source string is evaluated. Markdown arrives through stdin, never argv.
CONVERT = """
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const {toLatex}=await import(pathToFileURL(process.argv[1]))
process.stdout.write(toLatex(fs.readFileSync(0,'utf8')))
"""

def generate(body):
    if not isinstance(body,str) or not body.strip() or len(body)>300000:
        raise ValueError('仅支持 1 至 300,000 个字符的稿件。')
    if not LOCK.acquire(blocking=False):
        raise ValueError('正在导出另一篇稿件，请稍后重试。')
    try:
        with tempfile.TemporaryDirectory(prefix='actuarial-paper-') as tmp:
            env={'PATH':'/usr/bin:/bin','HOME':str(Path.home()),'LANG':'en_US.UTF-8',
                 'TMPDIR':tmp,'TECTONIC_UNTRUSTED_MODE':'1'}
            result=subprocess.run([NODE,'--input-type=module','-e',CONVERT,str(ROOT/'latex.js')],
                    input=body.encode('utf8'),capture_output=True,env=env,cwd=tmp,timeout=12,check=True)
            tex=Path(tmp)/'manuscript.tex'
            tex.write_bytes(result.stdout)
            # Keep the compiler offline and run without shell-escape privileges.
            run=subprocess.run([TECTONIC,'--untrusted','-C','--outdir',tmp,tex.name],
                    stdin=subprocess.DEVNULL,capture_output=True,cwd=tmp,env=env,timeout=45)
            target=tex.with_suffix('.pdf')
            if run.returncode or not target.is_file() or target.stat().st_size>25*1024*1024:
                raise ValueError('本机编译未完成，请检查公式与 Tectonic 缓存，或使用打印保存 PDF。')
            if b'Missing character:' in run.stderr or b'not representable' in run.stderr:
                raise ValueError('本机字库缺少部分字符，请使用浏览器打印保存 PDF。')
            pdf=target.read_bytes()
            if not pdf.startswith(b'%PDF-') or b'%%EOF' not in pdf[-4096:]:
                raise ValueError('PDF 生成不完整，请使用打印保存 PDF。')
            return pdf
    except (subprocess.SubprocessError,OSError):
        raise ValueError('请检查本机 Node.js 和 Tectonic，或使用浏览器打印保存 PDF。')
    finally:
        LOCK.release()
