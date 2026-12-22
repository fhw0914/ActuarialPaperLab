"""Offline regression checks for discovery and bounded, DOI-only PDF access.

Run with python3 -B scripts/expand_test.py. No public service is contacted.
"""
import json
import socket
import unittest
from unittest.mock import patch

if __package__:
    from . import expand, open_access as oa
else:
    import expand
    import open_access as oa


URL = "https://arxiv.org/pdf/2311.12345"
TEST_DOI = "10.9999/example"
TOPIC = ["optimal reinsurance", "reinsurance contract"]
SEEDS = ["10.1017/asb.2018.3"]


def record(doi=TEST_DOI, title="Optimal <i>reinsurance</i> under loss constraints", url=URL):
    return {
        "id":"https://openalex.org/W12345", "doi":"https://doi.org/"+doi,
        "type":"article", "publication_date":"2024-02-15", "title":title,
        "primary_location":{"source":{"display_name":"Journal of Risk"}},
        "authorships":[{"author":{"display_name":"Test Author"}}],
        "locations":[{"is_oa":True,"pdf_url":url,"version":"submittedVersion"}] if url else [],
    }


def crossrow():
    return {"DOI":"10.9999/CROSS", "title":["Optimal reinsurance on a portfolio"],
            "author":[{"given":"Jean","family":"Test"}],
            "container-title":["Example Reports"],"published":{"date-parts":[[2022,5]]}}


class DiscoveryTest(unittest.TestCase):
    def setUp(self):
        oa._DISCOVERED.clear()
        self.addCleanup(oa._DISCOVERED.clear)
        # Disable rate spacing in mocks only.
        wait=patch.object(expand.time,"sleep")
        wait.start()
        self.addCleanup(wait.stop)

    def test_results_and_exact_registration(self):
        def query(host,params):
            if host==expand._CROSS:
                return {"message":{"items":[crossrow()]}}
            if params["filter"].startswith("doi:"):
                return {"results":[record(SEEDS[0])]}
            if params["filter"].startswith("cites:"):
                return {"results":[record("10.9999/citing","Optimal reinsurance under tax",None)]}
            return {"results":[record(TEST_DOI.upper()),record(),record("10.9999/same"),
                               record("10.9999/topic","Genome sequencing",None),
                               {**record("10.9999/retracted"),"is_retracted":True},{}]}
        with patch.object(expand,"_query",side_effect=query) as api:
            result=expand.expand(TOPIC,SEEDS)
        self.assertEqual(result["warnings"],[])
        self.assertEqual(len(result["providers"]),4)
        self.assertEqual(api.call_count,5)
        self.assertTrue(all(c.args[0] in (expand._ALEX,expand._CROSS) for c in api.call_args_list))
        self.assertTrue(any("cites:W12345" in str(c.args[1]) for c in api.call_args_list))
        rows=result["papers"]
        self.assertEqual({r["doi"] for r in rows},{TEST_DOI,"10.9999/cross","10.9999/citing"})
        self.assertEqual(rows[0]["doi"],TEST_DOI)
        self.assertEqual(rows[0]["journal"],"EXT")
        self.assertEqual(rows[0]["title"],"Optimal reinsurance under loss constraints")
        self.assertEqual(rows[0]["oa"],{"source":"arXiv","version":"预印本","url":URL})
        cross=next(r for r in rows if r["doi"]=="10.9999/cross")
        self.assertEqual(cross["date"],"2022-05-01")
        self.assertEqual(cross["authors"],["Jean Test"])
        with patch.object(oa,"_fetch",return_value=b"%PDF-1.7\n%%EOF") as fetch:
            self.assertTrue(oa.download(TEST_DOI.upper()).startswith(b"%PDF-"))
            for bad in ("10.9999/other",URL,None,"10.9999/cross"):
                with self.assertRaises(ValueError):
                    oa.download(bad)
            fetch.assert_called_once_with(URL)

    def test_supplement_existing_metadata(self):
        local=json.loads((oa.ROOT/"data"/"papers.json").read_text(encoding="utf-8"))
        existing=json.loads(oa.INDEX.read_text(encoding="utf-8"))
        missing=next(p for p in local if p["doi"] not in existing)
        known=next(iter(existing))
        with patch.object(expand,"_alex",return_value=[
            record(missing["doi"],missing["title"]),record(known),
            record("10.9999/duplicate",missing["title"])
        ]),patch.object(expand,"_cross",return_value=[]):
            results=expand.expand([next(w for w in missing["title"].split() if w.isalpha() and len(w)>4)],[])
        self.assertEqual([p["doi"] for p in results["papers"]],[missing["doi"]])
        self.assertNotIn(known,oa._DISCOVERED)

    def test_service_failure(self):
        with patch.object(expand,"_alex",side_effect=ValueError("HTTP 429")), \
                patch.object(expand,"_cross",return_value=[crossrow()]):
            result=expand.expand(TOPIC,[])
        self.assertEqual(result["providers"],["Crossref"])
        self.assertEqual(len(result["papers"]),1)
        self.assertEqual(len(result["warnings"]),2)
        self.assertIn("HTTP 429",result["warnings"][0])
        with patch.object(expand,"_query",side_effect=TimeoutError("sensitive internal text")):
            result=expand.expand(TOPIC,SEEDS)
        self.assertEqual(result["papers"],[])
        self.assertEqual(len(result["warnings"]),6)
        self.assertTrue(any(expand._BIBLIOGRAPHY in w for w in result["warnings"]))
        self.assertNotIn("sensitive",str(result))

    def test_crossref_fallback_uses_only_valid_dois(self):
        def query(host,params):
            self.assertEqual(host,expand._CROSS)
            f=params["filter"]
            if f.startswith("doi:"+SEEDS[0]):
                return {"message":{"items":[
                    {"DOI":SEEDS[0],"reference":[{"DOI":"10.9999/other"},{"DOI":"https://external.test"},
                        {"DOI":"10.1111/x,doi:10.9999/not-seeded"},{"DOI":"10.9999/OTHER"}]},
                    {"DOI":"10.9999/unknown","reference":[{"DOI":"10.9999/extra"}]}
                ]}}
            if f.startswith("doi:"):
                self.assertEqual(f,"doi:10.9999/other")
                return {"message":{"items":[dict(crossrow(),DOI="10.9999/other"),crossrow()]}}
            return {"message":{"items":[]}}
        with patch.object(expand,"_alex",side_effect=ValueError("HTTP 429")),patch.object(expand,"_query",side_effect=query):
            result=expand.expand(TOPIC,SEEDS)
        self.assertIn(expand._BIBLIOGRAPHY,result["providers"])
        self.assertIn(expand._ALTERNATE,result["providers"])
        self.assertEqual([p["doi"] for p in result["papers"]],["10.9999/other"])
        self.assertNotIn("oa",result["papers"][0])

    def test_maximum(self):
        rows=[record("10.9999/r"+str(i),"Reinsurance contract "+str(i),None) for i in range(80)]
        with patch.object(expand,"_alex",return_value=rows),patch.object(expand,"_cross",return_value=[]):
            result=expand.expand(TOPIC,[])
        self.assertEqual(len(result["papers"]),45)

    def test_citations_and_references(self):
        broad=[record("10.9999/topic"+str(i),"Optimal reinsurance with premium "+str(i),
                      "https://arxiv.org/pdf/2601."+str(20000+i)) for i in range(60)]
        def query(host,params):
            if host==expand._CROSS:
                return {"message":{"items":[]}}
            filters=params["filter"]
            if filters.startswith("doi:"):
                return {"results":[
                    {**record(SEEDS[0]),"referenced_works_count":15},
                    {**record(SEEDS[0]),"id":"https://openalex.org/W65?other=1"},
                    {**record(),"id":"https://openalex.org/W56"},
                ]}
            if filters.startswith("cites:"):
                return {"results":[record("10.9999/forward","Reinsurance contract design",None)]}
            if filters.startswith("cited_by:"):
                return {"results":[record("10.9999/back","Reinsurance contract values",None)]}
            return {"results":broad}
        with patch.object(expand,"_query",side_effect=query) as api:
            result=expand.expand(TOPIC,SEEDS)
        links=[c.args[1]["filter"].split(",")[0] for c in api.call_args_list
               if c.args[1]["filter"].startswith(("cites:","cited_by:"))]
        self.assertCountEqual(links,["cites:W12345","cited_by:W12345"])
        self.assertEqual(len(result["papers"]),45)
        by_doi={p["doi"]:p for p in result["papers"]}
        self.assertEqual(by_doi["10.9999/back"]["via"],expand._REFERENCES)
        self.assertEqual(by_doi["10.9999/forward"]["via"],expand._CITING)
        self.assertNotIn("oa",by_doi["10.9999/back"])
        self.assertEqual(len(oa._DISCOVERED),43)

    def test_partial_citation_failure(self):
        def lookup(filters,*args):
            if filters.startswith("doi:"):
                return [{**record(SEEDS[0]),"referenced_works_count":20}]
            if filters.startswith("cites:"):
                raise ValueError("HTTP 429")
            if filters.startswith("cited_by:"):
                return [record()]
            return []
        with patch.object(expand,"_alex",side_effect=lookup),patch.object(expand,"_cross",return_value=[]):
            result=expand.expand(TOPIC,SEEDS)
        self.assertEqual(result["papers"][0]["via"],expand._REFERENCES)
        self.assertIn(expand._REFERENCES,result["providers"])
        self.assertNotIn(expand._CITING,result["providers"])
        self.assertIn("HTTP 429",result["warnings"][0])

    def test_precise_keywords_and_insurance_anchors(self):
        terms=["linear risk sharing under financial fairness",
               "financially fair allocation rules in mutual insurance pools",
               "optimal risk sharing under limited liability"]
        self.assertEqual(set(expand._broaden(terms)),
                         {"linear risk sharing","risk sharing","financial fairness","mutual insurance"})
        rows=[record(title="Linear risk sharing in insurance"),
              record("10.9999/outside","Risk sharing in a currency union",None),
              record("10.9999/mutual","Mutual insurance under constraints",None)]
        with patch.object(expand,"_alex",return_value=rows) as alex, \
                patch.object(expand,"_cross",return_value=[]) as cross:
            result=expand.expand(terms,[])
        self.assertEqual([p["doi"] for p in result["papers"]],[TEST_DOI,"10.9999/mutual"])
        self.assertIn('"linear risk sharing under financial fairness"',alex.call_args.args[0])
        self.assertIn('"risk sharing"',alex.call_args.args[0])
        self.assertEqual(cross.call_args.args[0][0],"linear risk sharing")

    def test_input_minimisation(self):
        with patch.object(expand,"_query") as api:
            for terms,seeds in [
                ([],[]), (["long text "*45],[]), (["data\nother content"],[]),
                (["private@example.com"],[]), (["https://example.com"],[]),
                (["example.com"],[]), (["example"]*9,[]), (["外部链接"],[]),
                (TOPIC,[URL]),(TOPIC,SEEDS*5), (TOPIC,["10.1234/doi?secret=1"])
            ]:
                with self.assertRaises(ValueError):
                    expand.expand(terms,seeds)
            api.assert_not_called()

    def test_origin_boundaries(self):
        for url in ("http://arxiv.org/pdf/2311.12345","https://arxiv.org:444/pdf/2311.12345",
                    "https://arxiv.org.evil.invalid/pdf/2311.12345",URL+"?x=1",
                    "https://arxiv.org@127.0.0.1/pdf/2311.12345","file:///tmp/test.pdf",
                    "https://pure.uva.nl/ws/files/1/%2E%2E/test.pdf"):
            self.assertNotIn("oa",expand._paper(record(url=url),"OpenAlex"))
        self.assertNotIn("oa",expand._paper(record("10.48550/arxiv.2010.12345"),"OpenAlex"))
        hidden=record()
        hidden["locations"][0]["is_oa"]=False
        self.assertNotIn("oa",expand._paper(hidden,"OpenAlex"))
        with patch.object(socket,"getaddrinfo",return_value=[(2,1,6,"",("127.0.0.1",443))]), \
                patch.object(socket,"socket") as conn:
            with self.assertRaises(ValueError):
                oa._fetch(URL)
            conn.assert_not_called()
        for status,length in [(302,50),(200,oa.MAX_BYTES+1)]:
            with patch.object(oa,"_PublicHTTPS") as conn:
                response=conn.return_value.getresponse.return_value.__enter__.return_value
                response.status=status
                response.headers.get_content_type.return_value="application/pdf"
                response.length=length
                with self.assertRaises(ValueError):
                    oa._fetch(URL)
                self.assertEqual(conn.return_value.request.call_count,1)
                response.read1.assert_not_called()


if __name__=="__main__":
    unittest.main()
