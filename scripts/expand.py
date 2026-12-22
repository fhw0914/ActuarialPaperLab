"""Anonymous discovery by keywords and DOI only. No user documents or API keys."""
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout, wait
import datetime
import html
import json
import re
import ssl
import threading
import time
import unicodedata
from urllib.parse import urlencode, urlsplit

if __package__:
    from . import open_access as oa
else:
    import open_access as oa

_ALEX = "api.openalex.org"
_CROSS = "api.crossref.org"
_CITING = "OpenAlex · 引用种子论文"
_REFERENCES = "OpenAlex · 种子论文的参考文献"
_BIBLIOGRAPHY = "Crossref · 种子论文的参考文献"
_ALTERNATE = "Crossref · 补充题名"
_FIELDS = "id,doi,title,publication_date,authorships,primary_location,locations,type,is_retracted"
_POOL = ThreadPoolExecutor(max_workers=3, thread_name_prefix="bibliography")
_ALEX_LOCK = threading.Lock()
_NEXT_ALEX = 0
_MAX_RESPONSE = 5 * 1024 * 1024
_DEADLINE = 19
_TERM = re.compile(r"[A-Za-z0-9][A-Za-z0-9 '()+.-]{0,95}")
_STOP = set("a an the and or in on at from for of with by as model models using under".split())
_BROAD = {"risk","risks","optimal","stochastic","insurance","actuarial","financial"}
_NONPAPER = re.compile(r"^(editorial|correction|errata|erratum|corrigendum|retraction|withdrawn|reply to|book review|contents)\b", re.I)
_DOMAIN = re.compile(r"\b(?:actuar\w*|reinsur\w*|insur\w*|pension\w*|annuit\w*|ruin|ratemaking|longevity|life tables?|solvency|policyholders?|claim[s]?|premium[s]?|financial|finance|economics)\b", re.I)

# Only extract phrases already present in the approved English keywords.
# Restrict broadening to insurance concepts rather than arbitrary n-grams.
_ANCHORS = (
    "risk sharing", "financial fairness", "mutual insurance", "risk pooling",
    "allocation rules", "risk aggregation", "common shock", "aggregate loss",
    "reinsurance", "stop loss", "loss reserving", "claims reserving", "claim reserving",
    "insurance pricing", "insurance claims", "nonlife insurance", "motor insurance",
    "ratemaking", "longevity risk", "mortality forecasting", "mortality modelling",
    "mortality modeling", "life insurance", "annuity pricing", "pension funds",
    "pension plans", "health insurance", "long term care", "ruin probability",
    "capital allocation", "tail dependence", "extreme losses", "insurance risk",
    "credit risk", "solvency capital", "cyber insurance", "catastrophe risk",
    "insurance premiums", "insurance contracts", "premium principles", "risk measures",
    "experience rating", "credibility factors", "reporting delays", "claim frequency",
    "dynamic credibility", "bonus malus", "claim counts", "experience ratemaking",
)


def _broaden(terms):
    clean=[" ".join(re.findall(r"[a-z0-9]+",term)) for term in terms]
    extra=[]
    for phrase in clean:
        prefix=re.split(r"\b(?:with|for|in|under|using|via|and|of|from|when|on)\b",phrase,1)[0].strip()
        if (2<=len(prefix.split())<=4 and prefix!=phrase and
                (_DOMAIN.search(prefix) or any(" "+a+" " in " "+prefix+" " for a in _ANCHORS))):
            extra.append(prefix)
            break
    for phrase in clean:
        for anchor in _ANCHORS:
            if " "+anchor+" " in " "+phrase+" ":
                extra.append(anchor)
    return [s for s in dict.fromkeys(extra) if s not in terms][:4]


def _query(host, params):
    """Use only fixed API endpoints. Same DNS and TLS boundary as PDF fetching."""
    if host not in (_ALEX, _CROSS):
        raise ValueError("不支持的检索服务。")
    conn = oa._PublicHTTPS(host, timeout=12, context=ssl.create_default_context())
    try:
        deadline = time.monotonic() + 14
        conn.request("GET", "/works?" + urlencode(params), headers={
            "User-Agent":"ActuarialLab/12.0 (open research discovery)",
            "Accept":"application/json", "Accept-Encoding":"identity",
        })
        with conn.getresponse() as response:
            if response.status != 200:
                raise ValueError(f"HTTP {response.status}")
            data = bytearray()
            while len(data) <= _MAX_RESPONSE:
                if time.monotonic() > deadline:
                    raise TimeoutError
                chunk = response.read1(65536)
                if not chunk:
                    return json.loads(data)
                data.extend(chunk)
            raise ValueError("检索响应过大")
    finally:
        conn.close()


def _alex(filters, count=85):
    # Share a modest request rate across simultaneous local searches. Do not
    # retry failed queries or attempt to bypass public API rate limits.
    global _NEXT_ALEX
    with _ALEX_LOCK:
        time.sleep(max(0, _NEXT_ALEX - time.monotonic()))
        _NEXT_ALEX = time.monotonic() + 1.2
    fields = _FIELDS + (",referenced_works_count" if filters.startswith("doi:") else "")
    return _query(_ALEX, {"filter":filters, "select":fields, "per_page":count})["results"]


def _cross(terms):
    # Search one coherent phrase here. The OpenAlex requests combine all alternatives.
    return _query(_CROSS, {"query.title":terms[0], "filter":"type:journal-article",
                           "select":"DOI,title,author,container-title,published", "rows":32})["message"]["items"]


def _cross_bibliography(seeds):
    """Follow deposited DOI edges, never arbitrary URLs or unstructured references."""
    def fetch(ids,fields):
        params={"filter":",".join("doi:"+d for d in ids),"select":"DOI,"+fields,"rows":len(ids)}
        rows=_query(_CROSS,params)["message"]["items"]
        return [row for row in rows if isinstance(row,dict) and str(row.get("DOI","")).lower() in ids]
    seed_rows=fetch(seeds,"reference")
    counts={}
    for row in seed_rows:
        refs={str(x.get("DOI","")).lower() for x in (row.get("reference") or []) if isinstance(x,dict)}
        for doi in sorted(refs):
            if oa.DOI.fullmatch(doi) and doi not in seeds:
                counts[doi]=counts.get(doi,0)+1
    if not counts:
        raise ValueError("未找到可解析的参考文献 DOI")
    # Bound query size, favour references shared by multiple seed articles.
    selected=[]
    for doi in sorted(counts,key=lambda d:-counts[d]):
        if len(selected)>=32 or sum(len(d)+9 for d in selected)+len(doi)>1350:
            break
        selected.append(doi)
    return fetch(selected,"title,author,container-title,published")


def _seed_metadata(seeds):
    records = [r for r in _alex("doi:"+"|".join(seeds),len(seeds))
               if isinstance(r,dict) and re.fullmatch(r"https://openalex.org/W[0-9]{1,18}", str(r.get("id","")))
               and str(r.get("doi","")).lower().removeprefix("https://doi.org/") in seeds]
    if not records:
        raise ValueError("未匹配到种子文献")
    return records


def _warning(via,exc):
    reason=str(exc) if re.fullmatch(r"HTTP \d{3}|未匹配到种子文献|未找到可解析的参考文献 DOI|检索响应过大",str(exc)) else "连接或响应异常"
    if isinstance(exc,(TimeoutError,FutureTimeout)):
        reason = "连接超时"
    return via+" 检索未完成（"+reason+"）。"


def _clean(s, limit=400):
    if not isinstance(s,str):
        return ""
    text = re.sub(r"<[^>]*>", " ", html.unescape(s[:2048]))
    return " ".join(text.replace("\u200b","").split())[:limit]


def _words(text):
    text = unicodedata.normalize("NFKD",text.lower())
    return [w for w in re.findall(r"[a-z0-9]+",text) if w not in _STOP]


def _oa_record(work,doi):
    options = []
    for link in work.get("locations") or []:
        if not link.get("is_oa"):
            continue
        url = link.get("pdf_url")
        if not isinstance(url,str) or not url.startswith("https://"):
            continue
        try:
            if urlsplit(url).netloc in oa.DSpace:
                url = re.sub(r"/bitstreams/([0-9a-f-]{36})/download$", r"/server/api/core/bitstreams/\1/content",url)
            host,path = oa._validate(url)
        except ValueError:
            continue
        if host=="arxiv.org":
            arxiv_id = re.fullmatch(r"/pdf/(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?",path).group(1)
            if doi.startswith("10.48550/arxiv.") and not doi.endswith("."+arxiv_id):
                continue
            rank,label=2,"预印本"
        elif host=="www.cambridge.org":
            rank,label=0,"期刊出版版"
        elif link.get("version")=="publishedVersion":
            rank,label=1,"仓储出版版"
        elif link.get("version")=="acceptedVersion":
            rank,label=2,"作者接受稿"
        else:
            rank,label=3,"仓储稿（版次待核）"
        options.append((rank,url,oa.SOURCES[host][0],label))
    if options:
        _,url,source,version=min(options)
        return {"url":url,"source":source,"version":version}


def _paper(raw,via):
    if via in ("Crossref",_BIBLIOGRAPHY,_ALTERNATE):
        doi=raw["DOI"].lower()
        title=_clean(raw["title"][0])
        venue=_clean(raw["container-title"][0],180)
        parts=raw["published"]["date-parts"][0]
        date=datetime.date(*(parts+[1,1])[:3])
        authors=[_clean(p.get("name") or " ".join(filter(None,(p.get("given"),p.get("family")))),110)
                 for p in raw["author"][:30]]
        link=None
    else:
        if raw.get("is_retracted") or raw.get("type") not in {"article","preprint","conference-paper"}:
            return
        doi=(raw.get("doi") or "").lower().removeprefix("https://doi.org/")
        if not oa.DOI.fullmatch(doi):
            return
        title=_clean(raw["title"])
        date=datetime.date.fromisoformat(raw["publication_date"])
        location=raw.get("primary_location") or {}
        venue=_clean((location.get("source") or {}).get("display_name") or location.get("raw_source_name"),180)
        if doi.startswith("10.48550/arxiv."):
            venue="arXiv"
        elif doi.startswith("10.2139/ssrn."):
            venue="SSRN"
        authors=[_clean((p.get("author") or {}).get("display_name") or p.get("raw_author_name"),110)
                 for p in raw["authorships"][:30]]
        link=_oa_record(raw,doi)
    authors=[a for a in authors if a]
    if (not oa.DOI.fullmatch(doi) or not authors or not title or not venue
            or _NONPAPER.search(title) or date>datetime.date.today()):
        return
    result=dict(doi=doi,title=title,authors=authors,date=date.isoformat(),journal="EXT",venue=venue,via=via)
    if link:
        result["oa"]=link
    return result


def _score(paper,phrases,context):
    words=_words(paper["title"])
    exact=" "+" ".join(words)+" "
    relevance=0
    for phrase in phrases:
        if " "+" ".join(phrase)+" " in exact:
            relevance=max(relevance,8+len(phrase))
        elif set(phrase).issubset(words):
            relevance=max(relevance,6+len(phrase))
    text=paper["venue"]+" "+paper["title"]
    graph=paper["via"] in (_CITING,_REFERENCES,_BIBLIOGRAPHY)
    if not relevance:
        # Older references may use different names for the same model.
        # Require both a subject match and at least two substantive words.
        if not graph or not _DOMAIN.search(text) or len(set(words) & context["keywords"])<2:
            return 0
        relevance=5
    # Shorter anchors have many non-actuarial meanings. Prefer nearby titles
    # that retain the original query's distinguishing conditions and peril.
    if "risk sharing" in context["anchors"] and not re.search(r"actuar|insur|annuit|pension",text,re.I):
        if re.search(r"\b(?:cryptograph\w*|blockchain|electric\w*|power systems|euro|currency|monetary|fiscal|macroeconomic\w*|smart grid|federated learning)\b",text,re.I):
            return 0
    overlap=len(set(words) & context["specific"])
    insurance=bool(re.search(r"actuar|insur|annuit|pension|ratemaking|claims? reserv",text,re.I))
    return (relevance+4*("oa" in paper)+2*bool(_DOMAIN.search(text))+3*insurance+min(5,overlap)+2*graph
            + (paper["venue"] not in {"arXiv","SSRN"}) + .1*min(10,max(0,int(paper["date"][:4])-2015)))


def _validate_query(terms,seeds):
    if not isinstance(terms,list) or not 1<=len(terms)<=8 or not isinstance(seeds,list) or len(seeds)>4:
        raise ValueError("请提供 1 至 8 组英文检索词及不超过 4 个种子 DOI。")
    cleaned=[]
    for v in terms:
        if not isinstance(v,str) or len(v)>100 or "\n" in v or "\r" in v:
            raise ValueError("仅支持简短英文检索词。")
        s=unicodedata.normalize("NFKD",v.replace("’","'").replace("–","-").replace("−","-").replace("—","-"))
        s=" ".join("".join(c for c in s if not unicodedata.combining(c)).strip().split())
        if (not _TERM.fullmatch(s) or not re.search("[a-zA-Z]",s) or len(s.split())>12
                or re.search(r"\b[a-zA-Z0-9-]{2,}\.[a-zA-Z]{2,}\b",s)):
            raise ValueError("请仅使用英文检索词，不含网址、公式或段落。")
        if _words(s) and not set(_words(s))<=_BROAD:
            cleaned.append(s.lower())
    if not cleaned:
        raise ValueError("检索词过于宽泛，请补充具体研究对象。")
    if not all(isinstance(d,str) and oa.DOI.fullmatch(d) for d in seeds):
        raise ValueError("种子 DOI 格式无效。")
    return list(dict.fromkeys(cleaned)),list(dict.fromkeys(d.lower() for d in seeds))


def expand(terms,seeds):
    """Return at most 45 additional DOI records. Only query terms and seed DOIs leave the device."""
    terms,seeds=_validate_query(terms,seeds)
    short=_broaden(terms)
    cross_terms=short if short and len(terms[0].split())>4 else terms
    context={"specific":set(_words(" ".join(terms)))-_BROAD-set(_words(" ".join(short))),
             "anchors":short+terms}
    terms+=short
    phrases=[_words(t) for t in terms]
    context["keywords"]=set(_words(" ".join(terms)))-_BROAD
    local=json.loads((oa.ROOT/"data"/"papers.json").read_text(encoding="utf-8"))
    local_dois={p["doi"] for p in local}
    local_titles={" ".join(_words(p["title"])) for p in local}
    known=json.loads(oa.INDEX.read_text(encoding="utf-8"))
    query="title.search:"+" OR ".join('"'+t+'"' for t in terms)+",type:article|preprint|conference-paper"
    deadline=time.monotonic()+_DEADLINE
    jobs={
        "OpenAlex · 公开研究":_POOL.submit(_alex,query+",is_oa:true"),
        "Crossref":_POOL.submit(_cross,cross_terms),
        "OpenAlex · arXiv":_POOL.submit(_alex,query+",locations.source.id:S4306400194"),
    }
    providers,warnings=[],[]
    seed_rows=[]
    if seeds:
        # Follow one edge in either direction. Never follow a URL from the
        # metadata. Forward and backward lookups share the same time budget,
        # but failure on one side does not lose results from the other.
        lookup=_POOL.submit(_seed_metadata,seeds)
        try:
            seed_rows=lookup.result(timeout=max(0,deadline-time.monotonic()))
            ids="|".join(dict.fromkeys(r["id"].rsplit("/",1)[-1] for r in seed_rows))
            types=",type:article|preprint|conference-paper"
            jobs[_CITING]=_POOL.submit(_alex,"cites:"+ids+types,70)
            if any(r.get("referenced_works_count") for r in seed_rows):
                jobs[_REFERENCES]=_POOL.submit(_alex,"cited_by:"+ids+types,80)
        except Exception as exc:
            lookup.cancel()
            warnings.append(_warning("OpenAlex · 种子论文匹配",exc))
            if time.monotonic()<deadline:
                jobs[_BIBLIOGRAPHY]=_POOL.submit(_cross_bibliography,seeds)
                alternate=next((s for s in short+terms if s!=cross_terms[0] and len(_words(s))>=2),None)
                if alternate:
                    jobs[_ALTERNATE]=_POOL.submit(_cross,[alternate])
    done,_=wait(jobs.values(),timeout=max(0,deadline-time.monotonic()))
    records={}
    batches=[("OpenAlex · 种子论文",seed_rows)]
    for via,future in jobs.items():
        if future not in done:
            future.cancel()
            warnings.append(via+" 检索超时。")
            continue
        try:
            rows=future.result()
            if not isinstance(rows,list):
                raise ValueError
        except Exception as exc:
            warnings.append(_warning(via,exc))
            continue
        providers.append(via)
        batches.append((via,rows))
    for via,rows in batches:
        for raw in rows:
            try:
                p=_paper(raw,via)
            except (KeyError,ValueError,TypeError,AttributeError,IndexError,OverflowError):
                continue
            if not p:
                continue
            doi=p["doi"]
            if doi in known or (doi in local_dois and "oa" not in p):
                continue
            if doi not in local_dois and " ".join(_words(p["title"])) in local_titles:
                continue
            score=_score(p,phrases,context)
            if not score and not (doi in seeds and "oa" in p):
                continue
            if doi not in records or ("oa" in p,score) > ("oa" in records[doi][1],records[doi][0]):
                records[doi]=(score,p)
    distinct=[]
    seen_titles=set()
    seen_urls=set()
    ranked=sorted(records.values(),key=lambda item:(item[0],item[1]["date"]),reverse=True)
    for _,p in ranked:
        title=" ".join(_words(p["title"]))
        url=p.get("oa",{}).get("url")
        if title in seen_titles or (url and url in seen_urls):
            continue
        seen_titles.add(title)
        if url:
            seen_urls.add(url)
        distinct.append(p)
    # Reserve a few slots for closely related papers in each direction
    # even without a public PDF. An unread result may still defeat novelty.
    keep=set()
    for via in (_CITING,_REFERENCES,_BIBLIOGRAPHY):
        keep.update([p["doi"] for p in distinct if p["via"]==via][:3])
    keep.update([p["doi"] for p in distinct if p["doi"] not in keep][:45-len(keep)])
    papers=[p for p in distinct if p["doi"] in keep]
    for paper in papers:
        if "oa" in paper:
            oa._register(paper["doi"],paper["oa"])
    return {"papers":papers,"providers":providers,"warnings":warnings}
