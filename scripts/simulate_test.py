"""Run python3 scripts/simulate_test.py. No network, account or external data."""
import json
from math import exp, sqrt
from pathlib import Path
from random import Random
from statistics import mean, stdev
import subprocess
import sys
import tempfile
import unittest

if __package__:
    from .simulate import catalog, simulate
else:
    from simulate import catalog, simulate


class SimulationTests(unittest.TestCase):
    def test_catalog(self):
        entries = catalog()
        self.assertEqual(set(entries), {"pool","reinsurance","pricing","annuity","ruin","reserving"})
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
