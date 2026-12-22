"""Offline regressions for the Crossref metadata endpoint.

Run python3 -B scripts/literature_test.py. No network requests are made.
"""
import unittest
from unittest.mock import patch
if __package__:
    from . import literature as lib
else:
    import literature as lib


PENSION='10.1108/eb043483'
LEGACY='10.1016/0024-3795(77)90073-8'


def record(doi=PENSION,**fields):
    # Public pension paper metadata with a synthetic abstract for parsing tests.
    row={'DOI':doi,'type':'journal-article',
         'title':['Asset/Liability Management for Pension Funds Using CVaR Constraints'],
         'container-title':['The Journal of Risk Finance'],
         'author':[{'family':'Bogentoft','given':'Erik'},{'family':'Romeijn','given':'H. Edwin'},
                   {'family':'Uryasev','given':'Stanislav'}],
         'published-print':{'date-parts':[[2001,9]]},'published-online':{'date-parts':[[2000]]},
         'volume':'3','issue':'1',
         'abstract':'<jats:title>Abstract</jats:title><jats:p>Pension funds &amp; asset allocation. '
                    'Synthetic example for a liability management test with a deviation constraint '
                    'and the inequalities x &lt; y &gt; z.</jats:p>'}
    return {**row,**fields}


class Search(unittest.TestCase):
    def setUp(self):
        network=patch.object(lib.api,'_query',side_effect=AssertionError('no live service in tests'))
        self.query=network.start()
        self.addCleanup(network.stop)
        wait=patch.object(lib.time,'sleep')
        wait.start()
        self.addCleanup(wait.stop)

    def mock(self,*pages):
        self.query.side_effect=[page if isinstance(page,Exception) else {'message':{'items':page}} for page in pages]

    def test_clean_and_print_year(self):
        p=lib.convert(record(' HTTPS://doi.org/10.1108/EB043483 '))
        self.assertEqual((p['doi'],p['year'],p['scope']),(PENSION,2001,'abstract'))
        self.assertEqual(p['authors'][1],{'family':'Romeijn','given':'H. Edwin'})
        self.assertTrue(p['note'].startswith('Pension funds & asset allocation'))
        self.assertIn('x < y > z',p['note'])
        p=lib.convert(record(**{'published-print':{'date-parts':[[]]},'page':'  ','article-number':'e13',
                                'abstract':'Long study. '*500}))
        self.assertEqual((p['year'],p['pages']),(2000,'e13'))
        self.assertIn('2400',p['locator'])
        self.assertEqual(len(p['note']),2400)

    def test_exclusions(self):
        for change in [{'author':[{'family':'   '}]},{'title':['\u200b  ']},{'container-title':[]},
                       {'title':['Retraction: obsolete method']},{'title':['Corrigendum to an earlier study']},
                       {'published-online':None,'published-print':{'date-parts':[[1701]]}},
                       {'type':'posted-content'},{'DOI':'https://example.org/10.1108/pension'},{'DOI':'10.1000/--'}]:
            self.assertIsNone(lib.convert(record(**change)),change)
        self.assertIsNone(lib.convert(None))
        org=lib.convert(record(author=[{'name':'Pension Research Unit'}]))
        self.assertEqual(org['authors'][0]['family'],'Pension Research Unit')

    def test_exact_dois_and_one_word_search(self):
        self.mock([record(LEGACY,abstract='',title=['M-matrix characterizations']),record('10.1111/stray')],
                  [None,record(),record('10.1234/without',abstract=''),record('10.1234/no',title=['A biology study'])])
        result=lib.literature([' Pension  ','pension'],['doi: '+LEGACY,LEGACY])
        self.assertEqual([r['doi'] for r in result['records']],[LEGACY,PENSION])
        self.assertEqual(result['records'][0]['scope'],'title')
        self.assertNotIn('abstract',result['records'][0]['locator'])
        self.assertEqual(self.query.call_count,2)
        self.assertTrue(all(c.args[0]=='api.crossref.org' for c in self.query.call_args_list))
        self.assertEqual(self.query.call_args_list[0].args[1]['filter'],'doi:'+LEGACY)
        self.assertEqual(self.query.call_args_list[1].args[1]['query.title'],'pension')
        self.assertIn('has-abstract:true',self.query.call_args_list[1].args[1]['filter'])

    def test_no_downgrade_or_spurious_hit(self):
        self.mock([record()],[record(PENSION.upper(),abstract=''),record('10.9999/incorrect',
                  title=['Unrelated trial'],abstract='Other field. '*20)])
        result=lib.literature(['pension fund asset liability management'],[PENSION])
        self.assertEqual(len(result['records']),1)
        self.assertEqual(result['records'][0]['scope'],'abstract')

    def test_partial_results_and_rate_limit(self):
        self.mock([record()],ValueError('HTTP 429'))
        result=lib.literature(['pension funds','asset management','funding ratios'],[])
        self.assertEqual(self.query.call_count,2)
        self.assertIn('429',result['warnings'][0])
        self.assertEqual(result['records'][0]['doi'],PENSION)
        self.mock(TimeoutError(),[record()])
        result=lib.literature(['asset management','pension funds'],[])
        self.assertIn('超时',result['warnings'][0])
        self.assertEqual(len(result['records']),1)

    def test_request_boundaries(self):
        for terms,dois in [([],[]),(['   '],[]),(['A\nB'],[]),(['中文'],[]),([None],[]),
                           (['pension']*25,[]),(['pension'],[LEGACY]*45),(['fund'],['10.1000/a,doi:10.1000/b'])]:
            with self.assertRaises(ValueError):
                lib.literature(terms,dois)
        self.query.assert_not_called()
        self.mock([],[],[],[],[],[],[],[])
        lib.literature(['pension '+str(i) for i in range(24)],['10.1234/a'+str(i) for i in range(44)])
        self.assertEqual(self.query.call_count,8)
        self.assertLessEqual(max(c.args[1]['rows'] for c in self.query.call_args_list),45)


if __name__=='__main__':
    unittest.main()
