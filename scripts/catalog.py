#!/usr/bin/env python3
"""Refresh the four-journal Crossref snapshot. Run with python3 scripts/catalog.py.

Dates use Crossref's published field (earliest registered publication date).
Missing month/day components are padded with 01. Display year/month in the UI.
The existing snapshot survives an interrupted or incomplete download.
"""
import datetime as dt
import html
import http.client
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ISSNS = {"IME": "0167-6687", "ASTIN": "0515-0361", "SAJ": "0346-1238", "NAAJ": "1092-0277"}
OUT = Path(__file__).resolve().parents[1] / "data" / "papers.json"
START = "2015-01-01"
END = dt.datetime.now(dt.timezone.utc).date().isoformat()
ROWS = 1000
# Memorials indexed as journal articles with only the person's name and dates.
MEMORIALS = {"10.1017/asb.2022.21", "10.1080/03461238.2019.1589565",
             "10.1017/asb.2018.27", "10.1080/03461238.2017.1329161"}
EXCLUDE = re.compile(
    r"\b(?:corrigend(?:um|a)|errat(?:um|a)|addendum|retract(?:ion|ed)|withdrawn|"
    r"editorial|obituary|in memoriam|book review|call for papers|acknowledg(?:e)?ment to|"
    r"correction to|publisher.s note|cover and front matter|back matter|"
    r"note from the editors|discussion on|reply to|comment on|the impact factor of IME)\b|"
    r"^response to .+ comments on our paper|"
    r"^(?:correction\b|preface\b|foreword\b|introduction to (?:the |this )?special issue\b)",
    re.I,
)


def request(url):
    req = Request(url, headers={"User-Agent": "ActuarialCatalog/1.0", "Accept": "application/json"})
    for attempt in range(5):
        try:
            with urlopen(req, timeout=60) as response:
                return json.load(response)["message"]
        except (URLError, TimeoutError, ConnectionError, http.client.HTTPException, ValueError) as error:
            if isinstance(error, HTTPError) and error.code < 500 and error.code not in (408, 429):
                raise
            if attempt == 4:
                raise
            delay = 2 ** (attempt + 1)
            if isinstance(error, HTTPError):
                retry = error.headers.get("Retry-After", "")
                if retry.isdigit():
                    delay = max(delay, int(retry))
            print(f"{error}, retrying in {delay}s", file=sys.stderr)
            time.sleep(delay)


def works(issn):
    params = {
        "filter": f"from-pub-date:{START},until-pub-date:{END},type:journal-article",
        "select": "DOI,title,author,published",
        "rows": ROWS, "cursor": "*",
    }
    if os.getenv("CROSSREF_MAILTO"):
        params["mailto"] = os.environ["CROSSREF_MAILTO"]
    while True:
        query = urlencode(params, safe=":,*")
        page = request(f"https://api.crossref.org/journals/{issn}/works?{query}")
        yield from page["items"]
        if len(page["items"]) < ROWS:
            return
        params["cursor"] = page["next-cursor"]
        time.sleep(1)


def clean(value):
    text = re.sub(r"<[^>]+>", "", value)
    return " ".join(html.unescape(text).replace("\u200b", "").split())


def paper(item, journal):
    doi = item["DOI"].strip().lower()
    title = clean((item.get("title") or [""])[0])
    authors = [clean(a.get("name") or " ".join(a.get(k, "") for k in ("given", "family", "suffix")))
               for a in item.get("author", [])]
    authors = [a for a in authors if a]
    if not title or not authors or doi in MEMORIALS or EXCLUDE.search(title):
        return
    parts = item["published"]["date-parts"][0]
    date = dt.date(*(parts + [1, 1])[:3]).isoformat()
    if START <= date <= END:
        return dict(doi=doi, title=title, authors=authors, date=date, journal=journal)


def main():
    records = {}
    for journal, issn in ISSNS.items():
        count = len(records)
        for raw in works(issn):
            entry = paper(raw, journal)
            if entry:
                records[entry["doi"]] = entry
        if count == len(records):
            raise RuntimeError(f"No results for {journal}, keeping the previous snapshot")
        print(journal, len(records) - count, flush=True)
        time.sleep(1)
    ordered = sorted(records.values(), key=lambda x: (x["date"], x["doi"]), reverse=True)
    if OUT.exists():
        previous = json.loads(OUT.read_text(encoding="utf-8"))
        if len(ordered) < 0.95 * len(previous):
            raise RuntimeError("Crossref returned substantially fewer records, keeping the previous snapshot")
    OUT.parent.mkdir(exist_ok=True)
    tmp = OUT.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        f.write("[\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in ordered))
        f.write("\n]\n")
    tmp.replace(OUT)
    print(f"{len(ordered)} articles • {START} to {END} • {OUT}")


if __name__ == "__main__":
    main()
