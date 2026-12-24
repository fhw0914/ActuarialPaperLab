"""Synthetic four-journal tests. Never use live providers, a PDF or an account."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase,main
from unittest.mock import patch
import os
import time
import survey


def article(journal='SAJ',number=1,year=1983):
    return dict(type='journal-article',title=['A multi-period allocation rule'],
                DOI='10.9999/test.'+journal.lower()+str(number),
                published={'date-parts':[[year]]},ISSN=[survey._ISSN[journal]],
                author=[dict(given='A.',family='Tester')])


def alex(row):
    words='The contribution of a pension pool is random when all participants survive. The authors derive a new upper bound on shortfall.'.split()
    inverted={}
    for i,w in enumerate(words):
        inverted.setdefault(w,[]).append(i)
    return dict(type='article',doi='https://doi.org/'+row['DOI'],
                title=row['title'][0],publication_date='1983-01-01',
                authorships=[{'author':{'display_name':'Tester'}}],
                is_retracted=False,abstract_inverted_index=inverted,
                primary_location={'source':{'issn':row['ISSN']}})


class TestSurvey(TestCase):
    def setUp(self):
        view=TemporaryDirectory()
        self.addCleanup(view.cleanup)
        for name,value in [('_CACHE',Path(view.name)),('_PAUSE',{}),('_PENDING',{}),
                           ('_LAST',{}),('_bundled',lambda:{})]:
            mock=patch.object(survey,name,value)
            mock.start()
            self.addCleanup(mock.stop)
        api=patch('survey.expand._query',side_effect=AssertionError('Unexpected provider request'))
        self.query=api.start()
        self.addCleanup(api.stop)

    def test_authority(self):
        r=article()
        self.assertEqual(survey._record('Crossref',r)['scope'],'title')
        for case in [dict(ISSN=['0000-1111']),dict(ISSN=[]),dict(type='dataset'),
                     dict(title=['Retraction']),dict(author=[]),dict(DOI='https://example.org/doi')]:
            self.assertIsNone(survey._record('Crossref',{**r,**case}))
        self.assertIsNone(survey._record('Crossref',r,'ASTIN'))
        self.assertIsNone(survey._record('OpenAlex',{**alex(r),'is_retracted':True}))
        self.assertIsNone(survey._record('OpenAlex',alex(r),'NAAJ'))
        self.assertEqual(survey._record('OpenAlex',alex(r))['scope'],'abstract')
        self.assertEqual(survey._abstract({'a':[0,1],'b':[2]}),'a a b')
        for broken in [{'a':[1]},{'a':[0],'b':[0]},{'a':[0,2]},{'a':[-1]},{'a':[True]}]:
            self.assertEqual(survey._abstract(broken),'')

    def test_bad_input_before_network(self):
        for terms,dois in [([],[]),(None,[]),(['arbitrary@domain.com'],[]),(['https://untrusted.org'],[]),
                           (['pension']*25,[]),(['private note'],[]),(['pension'],['file:///app']),
                           ([],['10.4511/foo']*65),([],[1])]:
            with self.assertRaises(ValueError):survey.survey(terms,dois)
        self.query.assert_not_called()

    def test_local_title_preview(self):
        first=article()
        bundled=survey._record('Crossref',first)
        second=survey._record('Crossref',article('SAJ',2,2000))
        cached=survey._record('OpenAlex',alex(first))
        survey._save('Crossref','SAJ',0,dict(count=1,total=2,records=[second]))
        survey._save('OpenAlex','SAJ',0,dict(count=1,total=2,records=[cached]))
        with patch.object(survey,'_bundled',lambda:{bundled['doi']:bundled}), \
                patch.object(survey,'_advance_index') as refresh,patch.object(survey,'_lookup') as lookup:
            rows=survey.survey_index()['papers']
            self.assertEqual(len(rows),2)
            for actual,source,has_abstract in zip(rows,[second,bundled],[False,True]):
                expected={k:source[k] for k in ('doi','title','authors','journal','date')}
                self.assertEqual(actual,{**expected,'hasAbstract':has_abstract})
            refresh.assert_not_called()
            lookup.assert_not_called()
            self.query.assert_not_called()

    def test_local_ime_supplement(self):
        first=article('IME',1)
        second=article('IME',2)
        second['title']=['Legacy title for a pension pool']
        bad=article('IME',3)
        bad['title']=['Other study of pension funds']
        note='A fully specified pension allocation model determines benefits in each joint survival state and guarantees a prescribed budget constraint.'
        def metadata(row,author='Tester',year=1983,doi=''):
            return ('Template-Type: ReDIF-Article 1.0\nTitle: '+row['title'][0]+
                    '\nAbstract: '+note+'\nHandle: RePEc:eee:insuma:sample\nYear: '+
                    str(year)+'\nAuthor-Name: '+author+', A.\n'+('X-DOI: '+doi+'\n' if doi else ''))
        papers=[survey._record('Crossref',row) for row in (first,second,bad)]
        base={x['doi']:x for x in papers}
        path=survey._CACHE/'test.rdf'
        path.write_text(metadata(first,doi=first['DOI'])+metadata(second)+
                        metadata(bad,author='Wrong')+metadata(bad,author='Ester')+metadata(bad,year=2010)+
                        metadata(bad,doi=first['DOI']),encoding='utf-8')
        with patch.object(survey,'_bundled',lambda:base):
            self.assertEqual(survey.import_ime(path),2)
            rows=survey._merge(survey._index()[0])
            self.assertEqual(rows[first['DOI']]['note'],note)
            self.assertIn('unique title',rows[second['DOI']]['locator'])
            self.assertEqual(rows[bad['DOI']]['note'],'')
            path.write_text(metadata(bad).replace('eee:insuma','eee:other'))
            with self.assertRaises(ValueError):
                survey.import_ime(path)
            self.assertEqual(len(survey._index()[0]),2)
        self.query.assert_not_called()

    def test_private_queries_and_paging(self):
        def response(host,query):
            # The user's topic never goes upstream. Only ISSN filters and offsets do.
            self.assertNotIn('pension',str(query))
            journal=next(k for k,v in survey._ISSN.items() if v in query['filter'])
            if host==survey.expand._ALEX:
                n=query['page']
                return {'results':[alex(article(journal,n))],'meta':{'count':2}}
            self.assertEqual(host,survey.expand._CROSS)
            n=query['offset']+1
            return {'message':{'items':[article(journal,n)],'total-results':2}}
        self.query.side_effect=response
        with patch.object(survey,'_SIZE',{'Crossref':1,'OpenAlex':1}),patch('survey.time.sleep'):
            lengths=[]
            for i in range(8):
                out=survey.survey(['pension'],[])
                lengths.append(len(out['records']))
                self.assertEqual(out['more'],i<7)
            self.assertEqual(lengths,list(range(1,9)))
            self.assertEqual(out['indexed'],8)
            self.assertEqual(out['abstracts'],8)
            self.assertTrue(out['complete'])
            self.assertEqual({r['journal'] for r in out['records']},set(survey._ISSN))
            self.assertTrue(all(r['date']=='1983-01-01' for r in out['records']))
            self.assertEqual(self.query.call_count,16)
            with patch.object(survey,'_request',side_effect=AssertionError('Cold query')):
                d=article('ASTIN')['DOI']
                answer=survey.survey([],[d])
                self.assertEqual([r['doi'] for r in answer['records']],[d])
                self.assertFalse(answer['warnings'])
                self.assertEqual(survey.survey(['absent phrase'],[])['records'],[])
            # A stale page is refreshed without dropping the current snapshot.
            p=survey._CACHE/'OpenAlex-SAJ-0.json'
            old=time.time()-survey._AGE-60
            os.utime(p,(old,old))
            answer=survey.survey(['pension'],[])
            self.assertEqual(len(answer['records']),8)
            self.assertEqual(self.query.call_count,17)

    def test_failure_pauses_and_preserves_snapshot(self):
        self.query.side_effect=ValueError('HTTP 429')
        r=survey._record('Crossref',article())
        with patch.object(survey,'_bundled',lambda:{r['doi']:r}):
            out=survey.survey(['allocation'],[])
            self.assertEqual(out['records'],[r])
            self.assertFalse(out['more'])
            self.assertFalse(out['complete'])
            self.assertTrue(any('429' in w for w in out['warnings']))
            self.assertEqual(self.query.call_count,2)
            self.assertEqual(survey.survey(['allocation'],[])['records'],[r])
            self.assertEqual(self.query.call_count,2)

    def test_doi_filter_and_identity(self):
        first=article()
        second=article('ASTIN')
        def response(host,query):
            if host==survey.expand._CROSS:
                return {'message':{'items':[first,second],'total-results':2}}
            return {'results':[alex(first),alex(second)],'meta':{'count':2}}
        self.query.side_effect=response
        result=survey.survey([],[first['DOI']])
        self.assertEqual(len(result['records']),1)
        self.assertEqual(result['records'][0]['doi'],first['DOI'])
        self.assertEqual(result['records'][0]['scope'],'abstract')
        base=survey._record('Crossref',first)
        wrong={**survey._record('OpenAlex',alex(first)),'title':'Pricing medical insurance'}
        self.assertEqual(survey._merge([base,wrong])[first['DOI']],base)
        self.assertEqual(survey._merge([base,{**wrong,'journal':'ASTIN'}])[first['DOI']],base)


if __name__=='__main__':
    main()
