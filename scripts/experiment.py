"""Bounded, local Monte Carlo. The input is data, never Python source."""
import csv
import io
import json
import math
from copy import deepcopy
from pathlib import Path
import random
import re
import subprocess
import sys
import threading
import zipfile

HERE = Path(__file__).resolve().parent
if __name__ == '__main__':
    sys.path.insert(0, str(HERE))
import simulate as models

LOCK = threading.Lock()
EXAMPLE = dict(scenario='paired', seed=2026, draws=20000, grid=[10,20,30,40,50],
               xLabel='Deductible (units)', yLabel='Mean payment (units)',
               variables={'L':['exponential',30]},
               estimate=['min',30,['max',0,['-','L','x']]],
               baseline=['max',0,['-','L','x']])

def catalog():
    return {**models.catalog(), 'paired':{
        'description':'Two explicit payoffs on identical random variates, with independent replications. x is the grid parameter. Use algebraic JSON arrays, never code.',
        'variables':'1 to 6 independent named random variables. Each specification is one of ["exponential",mean], ["normal",mean,sd], ["lognormal",logMean,logSd], ["uniform",low,high], ["bernoulli",probability], ["pareto",scale,shape]. Use numeric constants. Dependence may be constructed via shared variables.',
        'payoffs':'estimate and baseline are each numbers, variable names, x, or expressions [op,left,right] recursively using +, -, *, /, max, min, >, >=, <, <= or [op,value] with exp, sqrt, log, abs. Indicators are 0 or 1. Max depth 10. xLabel and yLabel in short plain English including units.',
        'limits':'2 to 12 increasing grid points, 1000 to 50000 draws per point, at most 300000 total. Pareto shape > 2. Choose finite-variance payoffs.',
        'example':deepcopy(EXAMPLE)}}

def number(x):
    if type(x) not in (int,float) or not math.isfinite(x) or abs(x)>1e12:
        raise ValueError('数值超出范围。')
    return x

def variable(spec,rng):
    if type(spec)!=list or not spec or type(spec[0])!=str:
        raise ValueError('随机变量定义无效。')
    name=spec[0]
    args=list(map(number,spec[1:]))
    if len(args)==1:
        a=args[0]
        if name=='bernoulli' and 0<=a<=1:return lambda:float(rng.random()<a)
        if name=='exponential' and a>0:return lambda:rng.expovariate(1/a)
    if len(args)==2:
        a,b=args
        if name=='uniform' and a<b:return lambda:rng.uniform(a,b)
        if name=='normal' and b>0:return lambda:rng.gauss(a,b)
        if name=='lognormal' and abs(a)<50 and 0<b<10:return lambda:rng.lognormvariate(a,b)
        if name=='pareto' and a>0 and b>2:return lambda:a*rng.paretovariate(b)
    raise ValueError('分布参数无效或不在支持范围。')

def expression(tree,names,depth=0):
    if depth>10:raise ValueError('表达式嵌套过深。')
    if type(tree)==str and tree in names:return lambda row:row[tree]
    if type(tree) in (int,float):
        val=number(tree)
        return lambda row:val
    if type(tree)!=list or len(tree) not in (2,3) or type(tree[0])!=str:
        raise ValueError('仅支持指定的算术表达式。')
    unary={'exp':math.exp,'log':math.log,'sqrt':math.sqrt,'abs':abs}
    binary={'+':lambda a,b:a+b,'-':lambda a,b:a-b,'*':lambda a,b:a*b,'/':lambda a,b:a/b,
            'min':min,'max':max,'>':lambda a,b:float(a>b),'<':lambda a,b:float(a<b),
            '>=':lambda a,b:float(a>=b),'<=':lambda a,b:float(a<=b)}
    left=expression(tree[1],names,depth+1)
    if len(tree)==2 and tree[0] in unary:
        op=unary[tree[0]]
        return lambda row:op(left(row))
    if len(tree)==3 and tree[0] in binary:
        right=expression(tree[2],names,depth+1)
        op=binary[tree[0]]
        return lambda row:op(left(row),right(row))
    raise ValueError('未知的运算符。')

def paired(plan):
    if set(plan)!=set(EXAMPLE) or len(json.dumps(plan))>2400:
        raise ValueError('配对方案字段或长度错误。')
    grid,n,seed,variables=(plan[k] for k in ['grid','draws','seed','variables'])
    if (type(grid)!=list or not 2<=len(grid)<=12 or type(n)!=int or not 1000<=n<=50000 or
        n*len(grid)>300000 or type(seed)!=int or not 0<=seed<2**32):
        raise ValueError('检查抽样规模、网格和种子。')
    if sorted(set(map(number,grid)))!=grid:raise ValueError('网格必须严格递增。')
    if type(variables)!=dict or not 1<=len(variables)<=6 or any(not re.fullmatch('[A-Za-z][A-Za-z0-9]{0,9}',k) or k=='x' for k in variables):
        raise ValueError('随机变量名称或个数无效。')
    if any(type(plan[k])!=str or not plan[k].strip() or not re.fullmatch(r'[ A-Za-z0-9().,/%+-]{1,48}',plan[k]) for k in ['xLabel','yLabel']):
        raise ValueError('请使用简短英文字段及单位。')
    rng=random.Random(seed)
    generators={k:variable(v,rng) for k,v in sorted(variables.items())}
    names=set(variables)|{'x'}
    f,g=[expression(plan[k],names) for k in ['estimate','baseline']]
    rows=[]
    for x in grid:
        means=[0.,0.,0.]
        m2=[0.,0.,0.]
        for i in range(1,n+1):
            data={k:sampler() for k,sampler in generators.items()}
            data['x']=x
            a,b=number(f(data)),number(g(data))
            for j,v in enumerate([a,b,a-b]):
                delta=v-means[j]
                means[j]+=delta/i
                m2[j]+=delta*(v-means[j])
        se=[math.sqrt(max(0,m)/(n*(n-1))) for m in m2]
        rows.append(dict(x=x,estimate=means[0],baseline=means[1],difference=means[2],se=se[0],
                         baselineSE=se[1],pairedSE=se[2]))
    return dict(plan=plan,draws=n,seed=seed,rows=rows,title='Paired comparison of insurance payoffs',
                xLabel=plan['xLabel'],yLabel=plan['yLabel'],estimateLabel='Proposed payoff',baselineLabel='Benchmark payoff',
                description='The two rules are applied to identical draws within each replication. Replications and grid samples are independent. The reported standard errors describe sampling variability, conditional on the specified distributions.',
                checks=['Paired differences are evaluated within each draw.','All reported payoffs passed finite-value and range checks.'])

def simulate(plan):
    if type(plan)!=dict or type(plan.get('scenario'))!=str:
        raise ValueError('需要支持的数值模拟方案。')
    result=paired(plan) if plan['scenario']=='paired' else models.simulate(plan)
    result['runtime']='Python '+sys.version.split()[0]
    return result

def execute(plan):
    # Only a fixed local program is started. No command or path is supplied by the model.
    payload=json.dumps(plan,allow_nan=False).encode()
    if len(payload)>12000:raise ValueError('模拟方案过长。')
    if not LOCK.acquire(blocking=False):raise ValueError('已有数值模拟正在运行。')
    try:
        proc=subprocess.run([sys.executable,'-I',str(HERE/'experiment.py'),'-'],
            input=payload,capture_output=True,cwd=HERE,env={'PATH':'/usr/bin:/bin','LANG':'en_US.UTF-8'},timeout=36)
        if proc.returncode:
            raise ValueError(proc.stderr.decode('utf-8',errors='replace')[:220] or '方案执行失败。')
        return json.loads(proc.stdout)
    except subprocess.TimeoutExpired:
        raise ValueError('模拟超时，需减少抽样规模。')
    finally:LOCK.release()

def csv_text(result):
    out=io.StringIO()
    cols=[k for k,v in result['rows'][0].items() if type(v) in (int,float)]
    writer=csv.DictWriter(out,fieldnames=cols,extrasaction='ignore')
    writer.writeheader()
    writer.writerows(result['rows'])
    return out.getvalue()

def bundle(saved):
    if type(saved)!=dict:raise ValueError('未提供已保存的实验。')
    result=execute(saved.get('plan'))
    if result['rows']!=saved.get('rows'):
        raise ValueError('本机重算结果已变化。请保留原始结果并检查代码或环境版本。')
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for script in ['simulate.py','experiment.py']:
            z.write(HERE/script,script)
        for filename,content in [('plan.json',result['plan']),('results.json',result)]:
            z.writestr(filename,json.dumps(content,ensure_ascii=False,indent=2,allow_nan=False)+'\n')
        z.writestr('results.csv',csv_text(result))
        z.writestr('README.txt','Local Monte Carlo replication. '+result['runtime']+
            '\nRun python3 experiment.py plan.json > rerun.json\nCompare the rows with results.json. Only the Python standard library is used.\n'
            'The grid values are synthetic scenarios. Monte Carlo standard errors describe the simulated mean, not uncertainty about real-world parameters.\n')
    return out.getvalue()

if __name__=='__main__':
    try:
        config=json.load(sys.stdin) if sys.argv[1]=='-' else json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
        print(json.dumps(simulate(config),ensure_ascii=False,indent=2,allow_nan=False))
    except (KeyError,TypeError,IndexError,ArithmeticError,ValueError,RecursionError) as err:
        print('模拟参数或计算无效。'+str(err)[:170],file=sys.stderr)
        sys.exit(1)
