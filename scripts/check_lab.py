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
assert all((lab.ROOT/path).is_file() for path in lab.ASSETS)
print('Local usage accounting, login gate, public link index and static allowlist passed.')
