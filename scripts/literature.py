"""Bounded DOI metadata and abstract search for a journal-length manuscript.

Only the already-approved discovery terms and public DOI identifiers leave
the workstation. Titles without abstracts can enrich a paper already read,
but cannot become supporting literature on their own.
"""
import re
import html
import time
import threading
from collections import Counter
if __package__:
    from . import expand as api
else:
    import expand as api

_FIELDS = 'DOI,title,author,container-title,published,published-print,published-online,volume,issue,page,article-number,abstract,type'
# Metadata-only lookup permits legacy Elsevier DOI suffixes. The stricter
# allowlist controlling PDF access in open_access.py is intentionally separate.
_DOI = re.compile(r'10\.\d{4,9}/(?=.*[a-z0-9])[a-z0-9._;()/:+-]{1,190}',re.ASCII|re.I)
_lock = threading.Lock()
_last = 0.0

def doi_id(value):
    if not isinstance(value,str):
        return ''
    doi=re.sub(r'^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)','',value.strip(),flags=re.I).lower()
    return doi if _DOI.fullmatch(doi) else ''

def clean(s):
    if not isinstance(s,(str,int)) or isinstance(s,bool):
        return ''
    # Remove actual JATS markup before decoding escaped mathematical signs.
    text=html.unescape(re.sub(r'</?[a-zA-Z][\w:.-]*(?:\s[^<>]*)?/?>',' ',str(s)))
    return ' '.join(text.replace('\u200b','').split())

def _year(row):
    for field in ('published-print','published','published-online'):
        date=row.get(field)
        parts=date.get('date-parts') if isinstance(date,dict) else None
        if isinstance(parts,list) and parts and isinstance(parts[0],list) and parts[0]:
            year=parts[0][0]
            if isinstance(year,int) and 1800<=year<=api.datetime.date.today().year+1:
                return year

def _first(value):
    if isinstance(value,list):
        return next((clean(x) for x in value if isinstance(x,str) and clean(x)),'')
    return clean(value) if isinstance(value,str) else ''

def convert(row):
    if not isinstance(row,dict) or row.get('type')!='journal-article':
        return
    doi=doi_id(row.get('DOI'))
    title=_first(row.get('title'))
    journal=_first(row.get('container-title'))
    authors=[]
    if not doi or not isinstance(row.get('author'),list):
        return
    for a in row['author']:
        if not isinstance(a,dict):
            continue
        family=clean(a.get('family')) or clean(a.get('name'))
        if family:
            authors.append(dict(family=family,given=clean(a.get('given'))))
    year=_year(row)
    if not (authors and journal and title and year):
        return
    if api._NONPAPER.search(title) or re.search(r'(?i)\b(retracted|withdrawn|corrigendum)\b',title):
        return
    note=clean(row.get('abstract'))
    note=re.sub(r'^(abstract|summary)\b\s*[:.]?\s*','',note,flags=re.I)
    locator='Crossref metadata'
    if len(note)>=110:
        locator='Crossref abstract' if len(note)<=2400 else 'Crossref abstract (first 2400 characters)'
    return dict(doi=doi,title=title,journal=journal,year=year,authors=authors,
                volume=clean(row.get('volume')),issue=clean(row.get('issue')),
                pages=clean(row.get('page')) or clean(row.get('article-number')),
                scope='abstract' if len(note)>=110 else 'title',note=note[:2400],
                source='https://doi.org/'+doi,locator=locator,provider='Crossref')

def fetch(params):
    global _last
    with _lock:
        time.sleep(max(0,1.1-(time.monotonic()-_last)))
        _last=time.monotonic()
        rows=api._query(api._CROSS,params)['message']['items']
        if not isinstance(rows,list):
            raise ValueError('无效的检索响应')
        return rows

def literature(terms,dois):
    if not isinstance(terms,list) or not isinstance(dois,list) or len(terms)>24 or len(dois)>44:
        raise ValueError('请先核对检索词和全文 DOI。')
    if not all(isinstance(t,str) and len(t)<=150 and api._TERM.fullmatch(t.strip()) for t in terms):
        raise ValueError('文献扩检只接受英文检索词。')
    terms=list(dict.fromkeys(' '.join(t.lower().split()) for t in terms))
    dois=list(dict.fromkeys(doi_id(d) for d in dois))
    if '' in dois:
        raise ValueError('无效的 DOI。')
    if not (terms or dois):
        raise ValueError('请先核对检索词和全文 DOI。')
    records,warnings={},[]
    queries=[]
    for pos in range(0,len(dois),18):
        ids=dois[pos:pos+18]
        queries.append(dict(filter=','.join('doi:'+doi for doi in ids),rows=len(ids)))
    for t in terms[:5]:
        queries.append({'query.title':t, 'filter':'type:journal-article,has-abstract:true','rows':45})
    for params in queries:
        try:
            rows=fetch(dict(params,select=_FIELDS))
        except Exception as ex:
            warnings.append(api._warning('Crossref · 文献综述',ex))
            if '429' in str(ex):break
            continue
        for row in rows:
            try:
                p=convert(row)
                if not p or ('query.title' not in params and p['doi'] not in dois):
                    continue
                if p['doi'] in dois or p['scope']=='abstract':
                    old=records.get(p['doi'])
                    if not old or len(p['note'])>len(old['note']):
                        records[p['doi']]=p
            except (TypeError,KeyError,ValueError,IndexError,AttributeError):
                continue
        if len([p for p in records.values() if p['scope']=='abstract'])>=80:
            break
    def words(s):
        terms=set(re.findall('[a-z]{3,}',s.lower()))-api._STOP-{'based','study','using','under','model','via','new'}
        return {w[:-1] if len(w)>4 and w.endswith('s') and not w.endswith(('ss','is','us','ics')) else w for w in terms}
    keys=words(' '.join(terms))
    weights=Counter(w for t in terms for w in words(t))
    def score(p):
        title=words(p['title'])
        abstract=words(p['note'])
        return (p['doi'] in dois,sum(3+weights[w] for w in title&keys)+len(abstract&keys),p['year'])
    ranked=sorted(records.values(),key=score,reverse=True)
    threshold=4 if len(keys)==1 else 6
    return {'records':[r for r in ranked if score(r)[0] or score(r)[1]>=threshold][:85],
            'warnings':list(dict.fromkeys(warnings))}
