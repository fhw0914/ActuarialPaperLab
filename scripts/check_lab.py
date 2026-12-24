"""Offline tests of token accounting, access boundaries and catalog integrity."""
import json
from unittest.mock import patch
import lab
import open_access

events = [
    {"type":"item.completed","item":{"type":"agent_message","text":"done"}},
    {"type":"turn.completed","usage":{"input_tokens":12,"cached_input_tokens":8,"output_tokens":4}},
]
def parse(data, code=0):
    return lab.parse_result('\n'.join(map(json.dumps,data)),code)

assert parse(events)['result']=='done'
assert parse(events)['usage']['input_tokens']==12
assert parse([events[0],{'type':'turn.completed'}])['usage'] is None
for args in [(events[:1],0),(events,1),([{'type':'turn.failed'}],0)]:
    try:
        parse(*args)
    except ValueError:
        pass
    else:
        raise AssertionError('Accepted an incomplete run')
assert all('KEY' not in k and 'TOKEN' not in k for k in lab.ENV)
with patch('lab.connected',return_value=False),patch('lab.subprocess.Popen') as proc:
    try:
        lab.run('test','x'*36,'read')
    except ValueError as exc:
        assert 'ChatGPT' in str(exc)
    else:
        raise AssertionError('Accepted missing account')
    proc.assert_not_called()
index=json.loads(open_access.INDEX.read_text())
papers={p['doi']:p for p in json.loads((lab.ROOT/'data/papers.json').read_text())}
assert all(doi in papers for doi in index)
assert {papers[d]['journal'] for d in index} == {'ASTIN','IME','NAAJ','SAJ'}
for source in index.values():
    open_access._validate(source['url'])
assert not any(path.startswith('.') or path.startswith('scripts/') for path in lab.ASSETS)
assert {'topic-cycle.js','topic-trail.js','topic-trail.css','topic-innovation.js',
        'topic-pension-example.js'}.issubset(lab.ASSETS)
assert {'survey.js','survey-writing.js','journey.js','journey.css'}.issubset(lab.ASSETS)
assert all((lab.ROOT/path).is_file() for path in lab.ASSETS)
print('Local usage accounting, login gate, public link index and static allowlist passed.')

# Real local HTTP handler, synthetic responses. Never invoke an account or fetch a PDF.
from http.client import HTTPConnection
from threading import Thread
import export_pdf

assert {'search','read','propose','draft','review','revise'}.issubset(lab.STAGES)
for bad in ['',None,{},'x'*300001]:
    try:
        export_pdf.generate(bad)
    except ValueError:
        pass
    else:
        raise AssertionError('Accepted invalid manuscript')
server=lab.ThreadingHTTPServer(('127.0.0.1',0),lab.Lab)
worker=Thread(target=server.serve_forever,daemon=True)
worker.start()
def request(method,path,body=None,**extra):
    client=HTTPConnection(*server.server_address,timeout=3)
    headers={'Host':lab.ORIGIN.split('//')[1],'Origin':lab.ORIGIN,'Content-Type':'application/json',
             'X-Lab-Session':lab.TOKEN,'X-Lab-Client':'studio',**extra}
    client.request(method,path,json.dumps(body).encode() if body is not None else None,headers)
    result=client.getresponse()
    data=result.read()
    client.close()
    return result.status,data
try:
    with patch('lab.connected',return_value=True):
        assert json.loads(request('GET','/lab/status')[1])['version']==15
        for name in lab.ASSETS:
            assert request('GET','/'+name)[0]==200
        for path in ['/lab/case14','/lab/case13','/.local/v14-evidence.json','/.local/v13-evidence.json','/.local/v11-example.json','/.local/v6-example.json','/.local/v5-example.json','/.local/v4-example.json','/.local/example.json','/.env','/../scripts/lab.py','/scripts/export_pdf.py']:
            assert request('GET',path)[0]==404
    for name in ('edition','case14','case13','case11','case6','case5','case4','expand','literature','survey','survey-index','scenarios','simulate','reproduce'):
        assert request('POST','/lab/'+name,{'test':1},**{'X-Lab-Session':'bad'})[0]==403
    with patch('lab.CASE13') as old,patch('lab.CASE14') as pension:
        old.is_file.return_value=pension.is_file.return_value=True
        old.read_text.return_value='[[{"page":1},{"page":7}]]'
        pension.read_text.return_value='[[{"page":2},{"page":9}]]'
        for name,page in [('case13',7),('case14',9)]:
            path='/lab/'+name
            assert json.loads(request('POST',path,{'i':0,'j':1})[1])=={'page':page}
            for index in [-1,True,False,'0',2,2.5,None]:
                for key in ('i','j'):
                    assert request('POST',path,{'i':0,'j':0,key:index})[0]==404
            for headers in [{'Origin':'https://example.org'},{'Sec-Fetch-Site':'cross-site'},{'X-Lab-Session':''}]:
                assert request('POST',path,{'i':0,'j':0},**headers)[0]==403
        pension.is_file.return_value=False
        assert request('POST','/lab/case14',{'i':0,'j':1})[0]==404
        assert json.loads(request('POST','/lab/case13',{'i':0,'j':1})[1])=={'page':7}
    with patch('lab.CASE6', lab.ROOT/'app.js'),patch('lab.EDITION',lab.ROOT):
        for name in ['app.js','../app.js',None,{'bad':True}]:
            assert request('POST','/lab/edition',{'file':name})[0]==404
    assert 'paired' in json.loads(request('POST','/lab/scenarios',{'test':1})[1])
    with patch('expand.expand',return_value={'papers':[]}) as search:
        assert request('POST','/lab/expand',{'terms':['tail dependence'],'seeds':[]})[0]==200
        search.assert_called_once_with(['tail dependence'],[])
    with patch('literature.literature',return_value={'records':[]}) as cited:
        assert json.loads(request('POST','/lab/literature',{'terms':['frequency'],'dois':[]})[1])=={'records':[]}
        cited.assert_called_once_with(['frequency'],[])
    with patch('survey.survey_index',return_value={'papers':[]}) as preview:
        assert request('GET','/lab/survey-index')[0]==404
        assert request('POST','/lab/survey-index',{},Origin='https://example.org')[0]==403
        assert request('POST','/lab/survey-index',{'terms':['pension']})[0]==400
        preview.assert_not_called()
        assert json.loads(request('POST','/lab/survey-index',{})[1])=={'papers':[]}
        preview.assert_called_once_with()
    with patch('survey.survey',return_value={'records':[]}) as survey:
        assert request('GET','/.local/V15/survey/OpenAlex-ASTIN-0.json')[0]==404
        assert request('POST','/lab/survey',{'terms':['pension']},Origin='https://example.org')[0]==403
        survey.assert_not_called()
        assert json.loads(request('POST','/lab/survey',{'terms':['pension']})[1])=={'records':[]}
        survey.assert_called_once_with(['pension'],[])
        assert request('POST','/lab/survey',{'dois':['10.1017/asb.2025.16']})[0]==200
        survey.assert_called_with([],['10.1017/asb.2025.16'])
    assert request('POST','/lab/survey',{'terms':['https://example.org']})[0]==400
    plan=dict(scenario='pool',seed=148,draws=10000,grid=[0,0.5,1],params={})
    rows=json.loads(request('POST','/lab/simulate',{'plan':plan})[1])
    assert len(rows['rows'])==3 and rows['plan']==plan
    assert request('POST','/lab/reproduce',{'result':rows})[1].startswith(b'PK')
    rows['rows'][0]['estimate']=0
    assert request('POST','/lab/reproduce',{'result':rows})[0]==400
    with patch('export_pdf.generate',return_value=b'%PDF-test') as make:
        for headers in [{'X-Lab-Session':'bad'},{'Origin':'https://example.org'},
                        {'Host':'localhost'},{'Sec-Fetch-Site':'cross-site'}]:
            assert request('POST','/lab/typeset',{'body':'test'},**headers)[0]==403
        make.assert_not_called()
        assert request('POST','/lab/typeset',{'body':'# Paper','tex':'ignored'})==(200,b'%PDF-test')
        make.assert_called_once_with('# Paper')
finally:
    server.shutdown()
    server.server_close()
    worker.join()
print('V15 HTTP session, private storage boundaries, journal survey and PDF export contract passed.')
