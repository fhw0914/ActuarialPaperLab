"""Fetch one public PDF by catalog DOI. No arbitrary URLs, cookies, proxies or redirects."""
import http.client
import ipaddress
import json
from collections import OrderedDict
from pathlib import Path
import re
import socket
import ssl
import threading
import time
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "data" / "open_access.json"
MAX_BYTES = 15 * 1024 * 1024
TIMEOUT = 20
_DISCOVERED = OrderedDict()
_LOCK = threading.Lock()
DOI = re.compile(r"10\.\d{4,9}/[a-z0-9._-]{1,128}", re.I | re.ASCII)

# Each service has a specific document path. Match exact host names, not suffixes.
DSpace = {
    "research.dial.uclouvain.be": "UCLouvain", "unsworks.unsw.edu.au": "UNSW",
    "repo.uni-hannover.de": "Leibniz Universität Hannover", "run.unl.pt": "NOVA Lisboa",
    "repository.upenn.edu": "Penn", "eldorado.tu-dortmund.de": "TU Dortmund",
    "roderic.uv.es": "Universitat de València",
}
SOURCES = {
    "arxiv.org": ("arXiv", r"/pdf/\d{4}\.\d{4,5}(?:v\d+)?(?:\.pdf)?"),
    "www.cambridge.org": ("Cambridge Core", r"/core/services/aop-cambridge-core/content/view/[A-F0-9]{32}/S05150361[0-9X]+a\.pdf/[^/]+\.pdf"),
    "hal.science": ("HAL", r"/hal-\d+(?:v\d+)?/(?:document|file/[^/]+\.pdf)"),
    "shs.hal.science": ("HAL-SHS", r"/halshs-\d+(?:v\d+)?/(?:document|file/[^/]+\.pdf)"),
    "lirias.kuleuven.be": ("KU Leuven", r"/(?:retrieve/[0-9a-f-]{36}|bitstream/.+\.pdf)"),
    "pure.uva.nl": ("UvA", r"/ws/files/\d+/.+\.pdf"),
    "kar.kent.ac.uk": ("Kent", r"/\d+/\d+/.+\.pdf"),
    "rodin.uca.es": ("Universidad de Cádiz", r"/bitstream/handle/.+\.pdf"),
    "biblio.vub.ac.be": ("VUB", r"/vubirfiles/\d+/.+\.pdf"),
    "researchmgt.monash.edu": ("Monash", r"/ws/files/\d+/.+\.pdf"),
    "archipel.uqam.ca": ("UQAM", r"/\d+/\d+/.+\.pdf"),
    "repository.essex.ac.uk": ("Essex", r"/\d+/\d+/.+\.pdf"),
    "www.dnb.nl": ("DNB", r"/media/.+\.pdf"),
    "ira.lib.polyu.edu.hk": ("PolyU", r"/bitstream/.+\.pdf"),
    "ir.cwi.nl": ("CWI", r"/pub/\d+/.+\.pdf"),
    "opus.lib.uts.edu.au": ("UTS", r"/bitstream/.+\.pdf"),
    "repositum.tuwien.at": ("TU Wien", r"/bitstream/.+\.pdf"),
    "eprints.gla.ac.uk": ("Glasgow", r"/\d+/\d+/.+\.pdf"),
    "findresearcher.sdu.dk": ("SDU", r"/ws/files/\d+/.+\.pdf"),
    "research-api.cbs.dk": ("CBS", r"/ws/files/\d+/.+\.pdf"),
    "pure.manchester.ac.uk": ("Manchester", r"/ws/files/\d+/.+\.pdf"),
    "ora.ox.ac.uk": ("Oxford", r"/objects/uuid:[0-9a-f-]{36}/files/[a-z0-9]+"),
    "ddd.uab.cat": ("UAB", r"/pub/.+\.pdf"),
    "www.econstor.eu": ("EconStor", r"/bitstream/.+\.pdf"),
    "unipub.lib.uni-corvinus.hu": ("Corvinus", r"/\d+/\d+/.+\.pdf"),
    **{host: (name, r"/server/api/core/bitstreams/[0-9a-f-]{36}/content")
       for host, name in DSpace.items()},
}


def _validate(url):
    if not isinstance(url, str) or len(url) > 1600 or re.search(r"[^!-~]", url):
        raise ValueError("公开文献地址格式无效。")
    parts = urlsplit(url)
    host = parts.netloc
    if (parts.scheme != "https" or host not in SOURCES or parts.query or parts.fragment
            or not re.fullmatch(SOURCES[host][1], parts.path, re.I)
            or re.search(r"[\x00-\x1f\x7f\\?#%;]|(?:^|/)\.{1,2}(?:/|$)", unquote(parts.path))):
        raise ValueError("此公开文献地址不在支持范围内。")
    return host, parts.path


class _PublicHTTPS(http.client.HTTPSConnection):
    """Connect to an already validated public IP, retaining hostname verification and SNI."""
    def connect(self):
        answers = socket.getaddrinfo(self.host, 443, socket.AF_INET, socket.SOCK_STREAM)
        if not answers:
            raise ValueError("无法解析开放来源域名。")
        addresses = [ipaddress.ip_address(answer[4][0]) for answer in answers]
        if any(not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_loopback
               or ip.is_link_local or ip.is_unspecified for ip in addresses):
            raise ValueError("拒绝访问非公网地址。")
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(self.timeout)
            sock.connect((str(addresses[0]), 443))
            self.sock = self._context.wrap_socket(sock, server_hostname=self.host)


def _fetch(url):
    host, path = _validate(url)
    deadline = time.monotonic() + TIMEOUT
    conn = _PublicHTTPS(host, timeout=10, context=ssl.create_default_context())
    try:
        conn.request("GET", path, headers={"User-Agent": "ActuarialLab/2.0 (OA PDF reader)",
                                          "Accept": "application/pdf", "Accept-Encoding": "identity"})
        # http.client never follows a redirect. Do not pass a redirect location to a new request.
        with conn.getresponse() as response:
            if response.status != 200:
                raise ValueError(f"公开来源返回 HTTP {response.status}，请查看原文或手动导入。")
            if response.headers.get_content_type() not in ("application/pdf", "application/octet-stream"):
                raise ValueError("公开来源没有返回 PDF，请查看原文或手动导入。")
            if response.length is not None and response.length > MAX_BYTES:
                raise ValueError("公开 PDF 超过 15 MB。")
            body = bytearray()
            while len(body) <= MAX_BYTES:
                if time.monotonic() >= deadline:
                    raise ValueError("下载公开 PDF 超时，请稍后重试。")
                chunk = response.read1(min(65536, MAX_BYTES + 1 - len(body)))
                if not chunk:
                    break
                body.extend(chunk)
                if len(body) >= 5 and not body.startswith(b"%PDF-"):
                    raise ValueError("公开来源没有返回 PDF。")
            if len(body) > MAX_BYTES:
                raise ValueError("公开 PDF 超过 15 MB。")
            if not body.startswith(b"%PDF-") or b"%%EOF" not in body[-4096:] or response.length:
                raise ValueError("公开 PDF 不完整，请重试或手动导入。")
            return bytes(body)
    finally:
        conn.close()


def _register(doi, entry):
    """Internal metadata hook, never exposed by the HTTP API. No persistence."""
    if not DOI.fullmatch(doi):
        raise ValueError("文献 DOI 无效。")
    host, _ = _validate(entry["url"])
    if entry["source"] != SOURCES[host][0]:
        raise ValueError("全文来源与域名不符。")
    with _LOCK:
        _DISCOVERED[doi.lower()] = entry["url"]
        _DISCOVERED.move_to_end(doi.lower())
        while len(_DISCOVERED) > 2048:
            _DISCOVERED.popitem(last=False)


def download(doi):
    """Return bytes only for a catalog or process-local discovery DOI."""
    if not isinstance(doi, str) or not DOI.fullmatch(doi.strip()):
        raise ValueError("请提供文库中的 DOI。")
    key = doi.strip().lower()
    try:
        entry = json.loads(INDEX.read_text(encoding="utf-8")).get(key)
        with _LOCK:
            url = entry["url"] if entry else _DISCOVERED.get(key)
        if not url:
            raise ValueError("暂未找到公开 PDF，请查看原文或手动导入。")
        return _fetch(url)
    except (TimeoutError, socket.timeout) as exc:
        raise ValueError("下载公开 PDF 超时，请稍后重试。") from exc
    except (OSError, http.client.HTTPException, KeyError, json.JSONDecodeError) as exc:
        raise ValueError("暂时无法访问公开来源，请稍后重试或手动导入。") from exc
