"""Run python3 scripts/simulate_test.py. No network, account or external data."""
import io
import json
from math import exp, sqrt
from pathlib import Path
from random import Random
from statistics import mean, stdev
import subprocess
import sys
import tempfile
import unittest
import zipfile

if __package__:
    from .simulate import catalog, simulate
else:
    from simulate import catalog, simulate


class SimulationTests(unittest.TestCase):
    def test_catalog(self):
        entries = catalog()
        self.assertEqual(set(entries), {"pool","reinsurance","pricing","annuity","ruin","reserving","ramp","capped","adjustment"})
        for key, entry in entries.items():
            with self.subTest(key=key):
                plan = entry["example"]
                output = simulate(plan)
                self.assertEqual(output["plan"], plan)
                self.assertEqual(output, simulate({"scenario": key}))
                self.assertEqual(output, json.loads(json.dumps(output,allow_nan=False)))
                self.assertEqual(plan["grid"], [r["x"] for r in output["rows"]])
                for r in output["rows"]:
                    self.assertGreaterEqual(r["se"],0)
                    self.assertLessEqual(abs(r["estimate"] - r["baseline"]), 6*r["se"] + 1e-12)
        entries["reserving"]["example"]["params"]["payments"][0] = -1
        self.assertEqual(catalog()["reserving"]["example"]["params"]["payments"][0],100)

    def test_adjustment_charge(self):
        # With M=2, atom=.5, tau=1/24, the first saturated profile
        # has v(t)=3t(2-t)/4 on [0,2]. Its second moment and twice
        # its integrated square both equal 6/5.
        for tau,limit in [(1/24,2),(.01,1.29438762678279)]:
            rows = simulate(dict(scenario="adjustment",params={"tau":tau},
                                 grid=[.5,1,1.5,2,3],draws=20000))["rows"]
            for row in rows:
                self.assertAlmostEqual(row["threshold"],limit,places=12)
                self.assertAlmostEqual(row["plateau"],max(0,row["x"]-limit),places=12)
                self.assertAlmostEqual(row["purePremium"]+row["fee"],row["budget"],places=14)
                self.assertGreater(row["shift"],0)
                self.assertLessEqual(abs(row["estimate"]-row["baseline"]),6*row["se"])
            if tau==1/24:
                for row in rows[-2:]:
                    self.assertAlmostEqual(row["limit"],.075)
                    self.assertAlmostEqual(row["energy"],1.2)
                # ell=3 has flat core, so the budget equation is linear.
                z = .05/(32+.75)
                self.assertAlmostEqual(rows[-1]["shift"],z)
                exact = .075 + z*z/8 + (.6 + 3*z*z)/(16*64)
                self.assertAlmostEqual(rows[-1]["baseline"],exact)
        with self.assertRaises(ValueError):
            simulate(dict(scenario="adjustment",params={"K":4,"M":.1}))

    def test_cap_benchmark(self):
        for k in (5, 32, 10000):
            r = simulate(dict(scenario="capped",grid=[.001,.25,.99,1,1.01,3,4],
                              params={"K":k},draws=5000))["rows"]
            for row in r:
                ell = row["x"]
                # Simpson's rule is exact on each piece of the radial
                # integrand (a quadratic weight times a linear cover).
                radius = sqrt(ell) if ell < 1 else (ell+1)/2
                def integral(fun,x,y):
                    return (y-x)*(fun(x)+4*fun((x+y)/2)+fun(y))/6
                def cost(t):
                    return 3*t/16+9*t*t/(16*k)
                shoulder = max(0,radius-1)
                value = integral(cost,0,shoulder)+integral(lambda t:cost(t)*(radius-t),shoulder,radius)
                exact = 2*(value-integral(cost,0,ell/2))
                self.assertAlmostEqual(row["baseline"],exact,places=13)
                self.assertAlmostEqual(row["premium"],row["cap"]/2)
                self.assertLessEqual(abs(row["estimate"]-exact),6*row["se"])
                if ell>=1:
                    self.assertAlmostEqual(row["limit"],1/64)
            self.assertAlmostEqual(r[3]["peak"],1)
        with self.assertRaises(ValueError):
            simulate(dict(scenario="capped",params={"K":4}))
        for k in (1,2,32,1000):
            r = simulate(dict(scenario="capped",params={"M":2,"atom":.5,"K":k},
                              grid=[.5,1],draws=2000))["rows"][-1]
            self.assertAlmostEqual(r["limit"],1/96)
            self.assertAlmostEqual(r["baseline"],1/96+1/(192*k))

    def test_ramp_exact_integrals(self):
        # Independently integrate the squared positive-part representation
        # of I(x) against densities 1 and 2x, including I(0)=0 corrections.
        def component(c, maximum):
            u, v = max(0,-c), max(0,1-c)
            cubic = (v**3-u**3)/3
            moment = (v**4-u**4)/2+2*c*cubic if maximum else cubic
            return moment-u**2

        regimes = set()
        for budget in [.125,1/6,.4]:
            rows = simulate(dict(scenario="ramp",grid=[.5,.75,1,2,4,20],
                                 params={"B":budget},draws=1000))["rows"]
            for row in rows:
                k, a, d = row["x"], row["a"], row["d"]
                b = a+1/k
                regimes.add((a<0,b<1))
                uniform = k/2*(component(a,False)-component(b,False))
                maximum = k/2*(component(a,True)-component(b,True))
                self.assertAlmostEqual(uniform,budget,places=13)
                self.assertAlmostEqual((1-d)**2/2,budget,places=13)
                self.assertAlmostEqual(row["budgetCheck"],budget,places=13)
                self.assertAlmostEqual(row["baseline"],2/3-d+d**3/3-maximum,places=13)
            if budget == .125:
                self.assertAlmostEqual(rows[0]["a"],-1/6)
                self.assertAlmostEqual(rows[0]["baseline"],1/36)
                self.assertAlmostEqual(rows[1]["a"],0)
        self.assertEqual(len(regimes),4)

    def test_ramp_sampling_and_boundaries(self):
        seed, draws = 72, 3000
        rng = Random(seed)
        maxima = [max(rng.random(),rng.random()) for _ in range(draws)]
        rows = simulate(dict(scenario="ramp",grid=[.5,1,2,20],draws=draws,seed=seed))["rows"]
        for r in rows:
            k, a = r["x"], r["a"]
            b = a+1/k
            outcomes = [max(0, m-.5)-k/2*(max(0,m-a)**2-max(0,-a)**2-max(0,m-b)**2)
                        for m in maxima]
            self.assertAlmostEqual(r["estimate"],mean(outcomes),places=13)
            self.assertAlmostEqual(r["se"],stdev(outcomes)/sqrt(draws),places=13)
        for budget in [1e-8,.49999999]:
            extreme = simulate(dict(scenario="ramp",grid=[.001,.5,1000],params={"B":budget},draws=1000))
            for r in extreme["rows"]:
                self.assertAlmostEqual(r["budgetCheck"],budget,places=13)
                self.assertGreater(r["baseline"],0)

    def test_ramp_archive_replay(self):
        root = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            for script in ("experiment.py","simulate.py"):
                (folder/script).write_bytes((root/script).read_bytes())
            config = dict(scenario="ramp",grid=[.5,2,8],draws=2000,seed=581)
            generate = ("import experiment,json,sys; "
                        "sys.stdout.buffer.write(experiment.bundle(experiment.execute(json.load(sys.stdin))))")
            data = subprocess.check_output([sys.executable,"-B","-c",generate],cwd=folder,
                                           input=json.dumps(config).encode())
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                saved = json.loads(archive.read("results.json"))
                self.assertEqual(saved["rows"],simulate(config)["rows"])
                self.assertIn("budgetCheck",archive.read("results.csv").decode().splitlines()[0])
                archive.extractall(folder/"replay")
            replay = subprocess.check_output([sys.executable,"-B","-I","experiment.py","plan.json"],
                                             cwd=folder/"replay")
            self.assertEqual(json.loads(replay),saved)

    def test_pool_support_is_not_estimated(self):
        results = simulate({"scenario":"pool","grid":[0,1e-10,.5,1],"draws":50000})
        a,b,c,d = results["rows"]
        self.assertEqual(a["shares"], [.25]*4)
        self.assertEqual(a["count134"],0)
        self.assertEqual(a["fundsForEqual"],0)
        self.assertEqual(a["baseline"],37/18)
        # Positive support constrains the contract even when no state 134 is drawn.
        self.assertEqual(b["count134"],0)
        for r in [b,c,d]:
            self.assertEqual(r["baseline"],55/27)
            self.assertAlmostEqual(a["baseline"] - r["baseline"],1/54)
            self.assertEqual(r["shares"],[1/6,1/4,7/24,7/24])
            self.assertEqual(r["fundsForEqual"],1/6)
            p = r["x"]/9
            self.assertEqual(r["probability134"],p)
            self.assertLessEqual(abs(r["count134"]-50000*p),6*sqrt(50000*p*(1-p)))

    def test_se_against_independent_calculation(self):
        rng = Random(17)
        payments = [max(0,rng.expovariate(1/12)-9) for _ in range(5000)]
        rows = simulate(dict(scenario="reinsurance",params={"mean":12}, grid=[0,9],seed=17,draws=5000))["rows"]
        self.assertAlmostEqual(rows[1]["estimate"],mean(payments))
        self.assertAlmostEqual(rows[1]["se"],stdev(payments)/sqrt(len(payments)))
        self.assertAlmostEqual(rows[1]["baseline"],12*exp(-9/12))

    def test_closed_forms_and_limits(self):
        def run(scenario, grid, **params):
            return simulate(dict(scenario=scenario, grid=grid, params=params, draws=10000))["rows"]
        a,b = run("reserving",[0,.1],payments=[100,50],volatility=0,interest=0)
        self.assertEqual(a["estimate"],150)
        self.assertAlmostEqual(b["estimate"],110+50*1.1**2)
        self.assertEqual(b["se"],0)
        a,b = run("annuity",[.01,.05],years=1,benefit=100,interest=.1)
        self.assertAlmostEqual(b["baseline"],100*exp(-.05)/1.1)
        a,b = run("pricing",[0,1],mean=50,loading=.1)
        self.assertEqual((a["estimate"],a["se"]),(0,0))
        self.assertAlmostEqual(b["baseline"],55)
        a,b = run("ruin",[0,10],mean=10,loading=1)
        self.assertEqual(a["baseline"],.5)
        self.assertAlmostEqual(b["baseline"],.5*exp(-.5))
        self.assertAlmostEqual(b["estimate"],b["ruinCount"]/10000)
        self.assertAlmostEqual(b["se"],sqrt(b["estimate"]*(1-b["estimate"])/9999))

    def test_unsafe_and_out_of_domain(self):
        for extra in [
            {"code":"1+1"}, {"scenario":"unavailable"}, {"scenario":[]},
            {"draws":1}, {"draws":True}, {"draws":1e4}, {"draws":200001},
            {"seed":-1}, {"seed":2**32}, {"seed":False}, {"seed":float("nan")},
            {"grid":[]}, {"grid":[0]}, {"grid":[0]*22}, {"grid":[0,.5,.25]},
            {"grid":[0,.5,.5]}, {"grid":[.1,1]}, {"grid":[0,1.1]},
            {"grid":[0,float("nan")]}, {"grid":[0,float("inf")]}, {"grid":[0,".5"]},
            {"grid":[i/20 for i in range(21)],"draws":200000},
            {"params":{"reserve":.1}}, {"params":None},
            {"scenario":"annuity","params":{"years":2.5}},
            {"scenario":"annuity","params":{"benefit":0}},
            {"scenario":"ruin","params":{"loading":0}},
            {"scenario":"reinsurance","params":{"mean":-1}},
            {"scenario":"pricing","grid":[0,31]},
            {"scenario":"reserving","params":{"payments":[0]*2}},
            {"scenario":"reserving","params":{"payments":[1]*41}},
            {"scenario":"reserving","params":{"payments":[1,False]}},
            {"scenario":"ramp","params":{"B":0}},
            {"scenario":"ramp","params":{"B":.5}},
            {"scenario":"ramp","params":{"B":float("nan")}},
            {"scenario":"ramp","params":{"B":True}},
            {"scenario":"ramp","grid":[0,1]},
            {"scenario":"ramp","grid":[1,1001]},
        ]:
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                simulate({"scenario":"pool", **extra})

    def test_command_line_replay(self):
        cmd = [sys.executable, str(Path(__file__).with_name("simulate.py"))]
        plan = dict(scenario="annuity",draws=2000,seed=28)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/"plan.json"
            path.write_text(json.dumps(plan), encoding="utf-8")
            self.assertEqual(simulate(plan),json.loads(subprocess.check_output(cmd+[str(path)])))
            path.write_text('{"scenario":"pool","seed":0,"seed":1}',encoding="utf-8")
            self.assertNotEqual(subprocess.run(cmd+[str(path)],capture_output=True).returncode,0)


if __name__ == "__main__":
    unittest.main()
