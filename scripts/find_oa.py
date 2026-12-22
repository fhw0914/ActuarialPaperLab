#!/usr/bin/env python3
"""Refresh OpenAlex open-access links by DOI. Does not download or redistribute articles.

Run python3 scripts/find_oa.py after scripts/catalog.py. The free, anonymous OpenAlex
API can be rate limited. On a failed refresh, the old index remains in place.
"""
import collections
import json
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from open_access import DSpace, INDEX, ROOT, SOURCES, _validate


def openalex():
    # One year of overlap handles online-first vs journal issue date differences.
    query = ("https://api.openalex.org/works?filter=primary_location.source.issn:"
             "0515-0361%7C0346-1238%7C0167-6687%7C1092-0277,"
             "from_publication_date:2014-01-01,is_oa:true&select=doi,locations&per_page=100")
    page = 1
    while True:
        req = Request(f"{query}&page={page}", headers={"User-Agent": "ActuarialLab/2.0 (OA index)"})
        for attempt in range(4):
            try:
                with urlopen(req, timeout=35) as response:
                    result = json.load(response)
                break
            except (TimeoutError, ConnectionError, URLError) as exc:
                if attempt == 3 or (isinstance(exc, HTTPError) and exc.code < 500):
                    raise
                time.sleep(2 ** (attempt + 1))
        yield from result["results"]
        if page * 100 >= result["meta"]["count"]:
            break
        page += 1
        time.sleep(1)


def candidate(location):
    url = location.get("pdf_url")
    if not location.get("is_oa") or not url or not url.startswith("https://"):
        return
    parts = urlsplit(url)
    host = parts.netloc
    path = re.sub(r";jsessionid=[a-z0-9]+$", "", parts.path, flags=re.I)
    if parts.query and not re.fullmatch(r"sequence=\d+", parts.query):
        return
    if host in DSpace:
        # Public DSpace document links often return an HTML viewer at /download.
        path = re.sub(r"^/bitstreams/([0-9a-f-]{36})/download$", r"/server/api/core/bitstreams/\1/content", path)
    if host == "hal.archives-ouvertes.fr":
        host = "hal.science"
    if host == "www.archipel.uqam.ca":
        host = "archipel.uqam.ca"
    if host == "econpapers.repec.org":
        match = re.fullmatch(r"/RePEc:arx:papers:(\d{4}\.\d{4,5})", path, re.I)
        if match:
            host, path = "arxiv.org", "/pdf/" + match[1]
    url = "https://" + host + quote(path, safe="/%+:-_.()")
    try:
        _validate(url)
    except ValueError:
        return
    version = location.get("version")
    if host == "arxiv.org":
        rank, label = 3, "预印本"
    elif host == "www.cambridge.org":
        rank, label = 0, "期刊出版版"
    elif version == "publishedVersion":
        rank, label = 1, "仓储出版版"
    elif version == "acceptedVersion":
        rank, label = 2, "作者接受稿"
    else:
        rank, label = 4, "仓储稿（版次待核）"
    return rank, {"url": url, "source": SOURCES[host][0], "version": label}


def refresh(works):
    papers = json.loads((ROOT / "data" / "papers.json").read_text(encoding="utf-8"))
    journals = {record["doi"]: record["journal"] for record in papers}
    candidates = collections.defaultdict(list)
    for work in works:
        doi = (work.get("doi") or "").lower().removeprefix("https://doi.org/")
        if doi not in journals:
            continue
        for location in work.get("locations", []):
            option = candidate(location)
            if option:
                candidates[doi].append(option)
    selected = {doi: min(candidates[doi], key=lambda o: (o[0], o[1]["url"]))[1]
                for doi in journals if doi in candidates}
    counts = collections.Counter(journals[doi] for doi in selected)
    if len(counts) != 4 or (INDEX.exists() and len(selected) < 0.9 * len(json.loads(INDEX.read_text(encoding="utf-8")))):
        raise RuntimeError("Incomplete OpenAlex response. Keeping the previous snapshot.")
    tmp = INDEX.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as out:
        out.write("{\n")
        out.write(",\n".join(json.dumps(doi) + ":" + json.dumps(item, ensure_ascii=False, separators=(",", ":"))
                             for doi, item in selected.items()))
        out.write("\n}\n")
    tmp.replace(INDEX)
    print(len(selected), dict(counts))


if __name__ == "__main__":
    refresh(openalex())
