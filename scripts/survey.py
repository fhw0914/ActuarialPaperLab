"""Browse a private four-journal metadata index, without fetching a PDF.

Four fixed ISSN filters cover the historical catalog. OpenAlex supplies many
abstracts missing from Crossref. Only metadata from the verified journal
source is admitted. Keywords stay local. Only DOI lookups send public IDs.
"""
from concurrent.futures import ThreadPoolExecutor, wait
import datetime
from functools import lru_cache
import json
import os
from pathlib import Path
import re
import threading
import time
import unicodedata

if __package__:
    from . import catalog, expand, literature
else:
    import catalog, expand, literature

_ROOT = Path(__file__).resolve().parents[1]
_CACHE = _ROOT / '.local' / 'V15' / 'survey'
_SIZE = {'OpenAlex':100, 'Crossref':500}
_AGE = 14 * 86400
# One request per provider at a time. Each call advances each index by at
# most one page. Pending calls are shared when the browser polls or retries.
_POOL = ThreadPoolExecutor(max_workers=2, thread_name_prefix='survey')
_LOCK = threading.Lock()
_IO = {p: threading.Lock() for p in _SIZE}
_PENDING = {}
_PAUSE = {}
_LAST = {}
_ISSN = dict(catalog.ISSNS)
_FIELDS = 'DOI,title,author,container-title,published,type,ISSN,abstract'
_ALEX_FIELDS = 'doi,title,publication_date,authorships,abstract_inverted_index,type,is_retracted,primary_location'
_FORBIDDEN = re.compile(r"\b(?:token|password|private|secret|instruction[s]?|prompt|ignore|https?|www|doi|email)\b", re.I)
_NONARTICLE = re.compile(r'^(?:contents|index|authors? index|front matter|back matter|announcements|abstracts|conference report|reviews?)\b', re.I)


def _abstract(positions):
    """Rebuild only complete, unambiguous text from the provider's word index."""
    if not isinstance(positions,dict) or not positions or len(positions)>8000:
        return ''
    words = {}
    for token,indices in positions.items():
        if not isinstance(token,str) or not isinstance(indices,list):
            return ''
        for i in indices:
            if type(i) is not int or i<0 or i>=8000 or i in words:
                return ''
            words[i]=token
    if not words or max(words)!=len(words)-1:
        return ''
    return ' '.join(words[i] for i in range(len(words)))


def _record(source,item,journal=None):
    """Verify ISSN from the publication itself, not from a DOI prefix."""
    if source=='Crossref':
        if item.get('type')!='journal-article':
            return
        issns=item.get('ISSN')
        doi=literature.doi_id(item.get('DOI'))
        title=literature.clean(item['title'][0])
        parts=item['published']['date-parts'][0]
        date=datetime.date(*(parts+[1,1])[:3])
        authors=[' '.join(str(a.get(k) or '') for k in ('given','family','suffix')).strip()
                 or a.get('name') for a in item.get('author',[])]
        abstract=item.get('abstract')
    else:
        if item.get('type')!='article' or item.get('is_retracted') is not False:
            return
        venue=item['primary_location']['source']
        issns=venue.get('issn')
        doi=literature.doi_id(item.get('doi'))
        title=literature.clean(item.get('title'))
        date=datetime.date.fromisoformat(item['publication_date'])
        authors=[a['author'].get('display_name') for a in item.get('authorships',[])]
        abstract=_abstract(item.get('abstract_inverted_index'))
    matches=[code for code,key in _ISSN.items() if isinstance(issns,list) and key in issns]
    if len(matches)!=1 or (journal and matches[0]!=journal):
        return
    authors=[literature.clean(a) for a in authors if literature.clean(a)]
    if (not doi or not title or not authors or doi in catalog.MEMORIALS
            or catalog.EXCLUDE.search(title) or _NONARTICLE.search(title)
            or date.year<1800 or date>datetime.date.today()):
        return
    note=re.sub(r'^(abstract|summary)\b\s*[:.]?\s*','',literature.clean(abstract),flags=re.I)
    if len(note)<110 or len(re.findall(r'\b[a-zA-Z]{3,}\b',note))<12:
        note=''
    if re.match(r'^(?:copyright|all rights reserved|abstract not available|no abstract|this article has been retracted)\b',note,re.I):
        note=''
    locator=source+(' abstract' if note else ' metadata')
    if len(note)>3500:
        locator+=' (first 3500 characters)'
    return dict(doi=doi,title=title,authors=authors,date=date.isoformat(),journal=matches[0],
                note=note[:3500],scope='abstract' if note else 'title',locator=locator)


def _page(source,raw,journal=None):
    rows=raw['items'] if source=='Crossref' else raw['results']
    total=raw['total-results'] if source=='Crossref' else raw['meta']['count']
    if not isinstance(rows,list) or type(total) is not int or total<0:
        raise ValueError('无效的期刊题录响应')
    records=[]
    for item in rows:
        try:
            record=_record(source,item,journal)
            if record:
                records.append(record)
        except (ValueError,TypeError,IndexError,KeyError,AttributeError,OverflowError):
            continue
    return {'count':len(rows),'total':total,'records':records}


def _request(source,journal,offset=0,dois=None):
    with _IO[source]:
        time.sleep(max(0,_LAST.get(source,0)+1.35-time.monotonic()))
        _LAST[source]=time.monotonic()
        if source=='OpenAlex':
            rule=('doi:'+'|'.join(dois) if dois else 'primary_location.source.issn:'+_ISSN[journal])
            query={'filter':rule+',has_abstract:true,has_doi:true,is_retracted:false',
                   'per_page':_SIZE[source],'page':offset//_SIZE[source]+1,
                   'sort':'publication_date:desc','select':_ALEX_FIELDS}
            raw=expand._query(expand._ALEX,query)
        else:
            rule=(','.join('doi:'+d for d in dois) if dois else 'issn:'+_ISSN[journal])
            query={'filter':rule+',type:journal-article','select':_FIELDS,'rows':_SIZE[source],
                   'sort':'published','order':'desc','offset':offset}
            raw=expand._query(expand._CROSS,query)['message']
        page=_page(source,raw,journal)
        if dois:
            wanted=set(dois)
            return [r for r in page['records'] if r['doi'] in wanted]
        if (not page['count'] or not page['records'] and page['count']>=100 or page['total']<=offset or
                page['count']<_SIZE[source] and offset+page['count']<page['total']):
            raise ValueError('期刊返回了空页或不完整的一页')
        return page


def _save(source,journal,offset,page):
    _CACHE.mkdir(parents=True,mode=0o700,exist_ok=True)
    path=_CACHE/f'{source}-{journal}-{offset}.json'
    tmp=path.with_suffix(f'.{os.getpid()}.tmp')
    tmp.write_text(json.dumps(page,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    tmp.replace(path)


@lru_cache(maxsize=180)
def _load(path,stamp):
    return json.loads(path.read_text(encoding='utf-8'))


def _pages(source,journal):
    offset=0
    result=[]
    while offset<=10000:
        path=_CACHE/f'{source}-{journal}-{offset}.json'
        try:
            stamp=path.stat().st_mtime_ns
            page=_load(path,stamp)
            if (type(page['count']) is not int or not 0<page['count']<=_SIZE[source]
                    or type(page['total']) is not int or not isinstance(page['records'],list)
                    or any(not isinstance(r,dict) or r.get('journal')!=journal or
                           not isinstance(r.get('title'),str) or not isinstance(r.get('note'),str)
                           or r.get('doi')!=literature.doi_id(r.get('doi')) or not r.get('doi')
                           or not isinstance(r.get('date'),str) or not isinstance(r.get('authors'),list)
                           for r in page['records'])):
                break
            result.append((page,stamp))
            offset+=page['count']
            if offset>=page['total']:
                break
        except (OSError,ValueError,TypeError,KeyError):
            break
    return result


def _index():
    rows=[]
    progress={}
    next_page={}
    cutoff=time.time()-_AGE
    for source in _SIZE:
        candidates=[]
        for code in _ISSN:
            cache=_pages(source,code)
            offset=0
            pending=None
            total=None
            for page,stamp in cache:
                if stamp/1e9<cutoff and pending is None:
                    pending=offset
                rows.extend(page['records'])
                offset+=page['count']
                total=page['total']
            if pending is None and (total is None or offset<total):
                pending=offset
            if pending is not None:
                candidates.append((pending,code))
            # Offset pagination can see different live versions of the issue
            # list. Reaching its end never implies that every work was found.
            progress.setdefault(code,{})[source]={'loaded':offset,'total':total,'complete':pending is None,
                                                   'shifted':len({p['total'] for p,_ in cache})>1}
        if candidates:
            next_page[source]=min(candidates,key=lambda c:c[0])
    # Optional private research supplement. No credentials, remote URLs or
    # publication rights are inferred from having a local metadata file.
    path=_CACHE/'RePEc-IME-0.json'
    if path.is_file():
        try:
            extra=_load(path,path.stat().st_mtime_ns)['records']
            rows.extend(r for r in extra if isinstance(r,dict) and r.get('journal')=='IME'
                        and isinstance(r.get('note'),str) and isinstance(r.get('title'),str)
                        and isinstance(r.get('doi'),str) and r.get('scope')=='abstract')
        except (OSError,ValueError,TypeError,KeyError):
            pass
    return rows,progress,next_page


def _advance(source,offset,code):
    try:
        _save(source,code,offset,_request(source,code,offset))
    except Exception as exc:
        warning=expand._warning(source+' · '+code,exc)
        with _LOCK:
            _PAUSE[source]=(time.monotonic()+ (600 if '429' in warning else 90),warning)


def _advance_index(next_page):
    with _LOCK:
        for source,(offset,code) in next_page.items():
            previous=_PENDING.get(source)
            if previous and not previous.done():
                continue
            if _PAUSE.get(source,(0,''))[0]>time.monotonic():
                continue
            _PAUSE.pop(source,None)
            _PENDING[source]=_POOL.submit(_advance,source,offset,code)
        futures=[p for p in _PENDING.values() if not p.done()]
    if futures:
        wait(futures,timeout=8)


@lru_cache(maxsize=1)
def _bundled():
    papers=json.loads((_ROOT/'data'/'papers.json').read_text(encoding='utf-8'))
    return {p['doi']:{**p,'scope':'title','note':'','locator':'Crossref metadata'} for p in papers}


@lru_cache(maxsize=24000)
def _words(value):
    words=re.findall(r'[a-z0-9]+',unicodedata.normalize('NFKD',value.lower()))
    terms=set()
    for word in words:
        if word in expand._STOP or word in {'the','by','a','etc','study','analysis','an','based','via','can','does'}:
            continue
        if len(word)>4 and word.endswith('ies'):
            word=word[:-3]+'y'
        elif len(word)>3 and word.endswith('s') and not word.endswith(('ss','is','us','ics')):
            word=word[:-1]
        word={'retiree':'retirement','retiring':'retirement',
              'pooling':'pool','pooled':'pool','annuitisation':'annuitization',
              'modelling':'modeling','hedging':'hedge',
              'optimisation':'optimization','behaviour':'behavior'}.get(word,word)
        if len(word)>1:
            terms.add(word)
    return frozenset(terms)


def _title_key(text):
    return ''.join(c for c in unicodedata.normalize('NFKD',text.lower()) if c.isalnum())


def import_ime(path):
    """Optional local noncommercial ReDIF import from RePEc:eee:insuma.

    Run only with a researcher-provided publisher metadata file. No file
    uploads or network requests are made. See https://ideas.repec.org/getdata.html
    for the distributor's research-use conditions and archive options.
    """
    data=Path(path).read_text(encoding='utf-8-sig')
    index=_merge(_index()[0])
    titles={}
    for paper in index.values():
        if paper['journal']=='IME':
            titles.setdefault(_title_key(paper['title']),[]).append(paper)
    extra={}
    for block in re.split(r'(?im)^template-type:[ \t]*ReDIF-Article 1\.0[ \t]*\r?$',data)[1:]:
        fields={}
        for key,val in re.findall(r'(?im)^([a-z-]+):[ \t]*(.*)$',block):
            fields.setdefault(key.lower(),val.strip())
        if not fields.get('handle','').lower().startswith('repec:eee:insuma:'):
            continue
        note=literature.clean(fields.get('abstract'))
        if len(note)<110 or len(re.findall(r'\b[a-zA-Z]{3,}\b',note))<12:
            continue
        title=_title_key(fields.get('title',''))
        if not title:
            continue
        if 'x-doi' in fields:
            base=index.get(literature.doi_id(fields['x-doi']))
            if not base or base['journal']!='IME' or title!=_title_key(base['title']):
                continue
            reason='DOI and title'
        else:
            # Legacy ReDIF lacks a DOI. Never join by fuzzy similarity.
            choices=titles.get(title,[])
            author=_title_key(fields.get('author-name','').split(',')[0])
            if len(choices)!=1 or not author:
                continue
            base=choices[0]
            name=base['authors'][0].split()
            if (fields.get('year')!=base['date'][:4] or
                    not any(_title_key(' '.join(name[i:]))==author for i in range(len(name)))):
                continue
            reason='unique title, year and first author'
        extra[base['doi']]={**base,'scope':'abstract','note':note[:3500],
                            'locator':'RePEc IME abstract ('+reason+(', first 3500 characters)' if len(note)>3500 else ')')}
    if not extra:
        raise ValueError('没有可与 IME 题录核对的摘要。')
    _save('RePEc','IME',0,dict(count=len(extra),total=len(extra),records=list(extra.values())))
    return len(extra)


def _merge(rows):
    # Keep the site's bibliographic identity when only adding an abstract.
    index=_bundled().copy()
    for entry in rows:
        doi=entry.get('doi')
        if not doi or entry.get('journal') not in _ISSN:
            continue
        old=index.get(doi)
        if entry.get('locator','').startswith('RePEc'):
            if not old or old['note'] or _title_key(old['title'])!=_title_key(entry['title']):
                continue
        if old is None:
            index[doi]=entry
        elif entry['journal']==old['journal'] and len(entry['note'])>len(old['note']):
            a,b=_words(old['title']),_words(entry['title'])
            if old['title']==entry['title'] or (a and b and len(a&b)>=0.65*min(len(a),len(b))):
                index[doi]={**old,'scope':entry['scope'],'note':entry['note'],'locator':entry['locator']}
    return index


def survey_index():
    """Title preview from the local snapshot, even if incomplete or stale."""
    rows,_,_=_index()
    fields=('doi','title','authors','journal','date')
    papers=[{**{key:r[key] for key in fields},'hasAbstract':bool(r['note'])}
            for r in _merge(rows).values()]
    papers.sort(key=lambda p:(p['date'],p['doi']),reverse=True)
    return {'papers':papers}


def _filter(index,queries,dois):
    groups=[_words(t) for t in queries]
    groups=[g for g in groups if g and g-expand._BROAD]
    result=[]
    for doi,entry in index.items():
        if doi in dois:
            result.append((10000,entry))
            continue
        if not groups:
            continue
        title=_words(entry['title'])
        both=title|_words(entry['note'])
        score=0
        for group in groups:
            matched=len(group & both)
            if matched*5>=3*len(group) and (len(group)==1 or matched>=2):
                score+=matched+2*len(group & title)
        if score:
            result.append((score,entry))
    return [r for _,r in sorted(result,key=lambda item:(item[0],item[1]['date'],item[1]['doi']),reverse=True)]


def _lookup(source,dois):
    rows=[]
    batch=[]
    for doi in sorted(dois):
        if batch and sum(len(d)+12 for d in batch+[doi])>1450:
            rows.extend(_request(source,None,dois=batch))
            batch=[]
        batch.append(doi)
    if batch:
        rows.extend(_request(source,None,dois=batch))
    return rows


def survey(terms,dois):
    if (not isinstance(terms,list) or not isinstance(dois,list) or len(terms)>24 or len(dois)>64
        or not (terms or dois) or any(not isinstance(t,str) or not expand._TERM.fullmatch(t)
        or _FORBIDDEN.search(t) for t in terms)):
        raise ValueError('请提供最多 24 组公开英文检索词或 64 个期刊文章 DOI。')
    ids={literature.doi_id(d) for d in dois}
    if '' in ids or any(',' in d or '|' in d for d in ids):
        raise ValueError('请核对 DOI。')
    rows,progress,next_page=_index()
    if terms and next_page:
        _advance_index(next_page)
        rows,progress,next_page=_index()
    with _LOCK:
        paused={p:msg for p,(until,msg) in _PAUSE.items() if until>time.monotonic() and p in next_page}
    warnings=list(paused.values())
    shifted=[code for code,providers in progress.items() if any(p['shifted'] for p in providers.values())]
    if terms and shifted:
        warnings.append('、'.join(shifted)+' 的数据库条数在翻页期间发生变化。已按 DOI 去重，仍可能漏掉部分论文。')
    if ids and next_page:
        # Continue to resolve requested DOIs during an incomplete first sync.
        # With both sources fully indexed a separate lookup is redundant.
        known=_merge(rows)
        wanted={d for d in ids if d not in known or not known[d]['note']}
        if wanted:
            tasks={_POOL.submit(_lookup,p,wanted):p for p in next_page if p not in paused}
            if tasks:
                done,pending=wait(tasks,timeout=12)
                for task in done:
                    try:
                        rows.extend(task.result())
                    except Exception as exc:
                        warnings.append(expand._warning(tasks[task]+' · DOI',exc))
                for task in pending:
                    task.cancel()
                    warnings.append(tasks[task]+' · DOI 查询超时。')
    index=_merge(rows)
    if ids-set(index):
        warnings.append('有 '+str(len(ids-set(index)))+' 个 DOI 未在所核对的四刊记录中找到。')
    return dict(records=_filter(index,terms,ids),warnings=warnings,progress=progress,
                indexed=len(index),abstracts=sum(1 for x in index.values() if x['note']),
                complete=not next_page,more=bool(terms and set(next_page)-set(paused)))
