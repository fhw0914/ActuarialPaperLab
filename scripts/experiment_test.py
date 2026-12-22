"""Run python3 -B scripts/experiment_test.py. Uses only local Python and the standard library."""
from copy import deepcopy
import csv
import io
import json
import math
from pathlib import Path
from random import Random
from statistics import mean, stdev
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import experiment


def plan(**overrides):
    base = deepcopy(experiment.catalog()["paired"]["example"])
    return {**base, "draws": 1500, "grid": [0, 15, 30], **overrides}


class ExperimentTests(unittest.TestCase):
    def test_example_is_not_shared(self):
        original = deepcopy(experiment.catalog()["paired"]["example"])
        changed = experiment.catalog()["paired"]["example"]
        changed["variables"].clear()
        changed["grid"].append(75)
        self.assertEqual(experiment.catalog()["paired"]["example"], original)

    def check_moments(self, row, proposed, benchmark):
        diff = [a-b for a,b in zip(proposed, benchmark)]
        for outcome, key, err in [(proposed, "estimate", "se"),
                                  (benchmark, "baseline", "baselineSE"),
                                  (diff, "difference", "pairedSE")]:
            self.assertAlmostEqual(row[key], mean(outcome), places=10)
            self.assertAlmostEqual(row[err], stdev(outcome)/math.sqrt(len(outcome)), places=10)

    def test_shared_losses_and_fresh_grid_samples(self):
        config = plan()
        trial = experiment.simulate(config)
        self.assertEqual(trial["plan"], config)
        self.assertEqual(trial["seed"], config["seed"])
        self.assertEqual(trial["draws"], config["draws"])
        self.assertEqual([r["x"] for r in trial["rows"]], config["grid"])
        random = Random(config["seed"])
        for row in trial["rows"]:
            # Reproduce the example directly, without the expression interpreter.
            unlimited = [max(random.expovariate(1/30) - row["x"], 0) for _ in range(config["draws"])]
            limited = [min(30, x) for x in unlimited]
            self.check_moments(row, limited, unlimited)
            self.assertLess(row["difference"], 0)
            self.assertLess(row["pairedSE"], math.hypot(row["se"], row["baselineSE"]))
            expected = 30*math.exp(-row["x"]/30)
            self.assertLess(abs(row["baseline"]-expected), 6*row["baselineSE"])
            self.assertLess(abs(row["estimate"]-expected*(1-math.exp(-1))), 6*row["se"])

    def test_identical_rules_and_reordered_variables(self):
        variables = {"Z":["pareto", 5, 4], "P":["bernoulli", .6], "L":["lognormal", 0, .1],
                     "U":["uniform", 2, 3], "D":["normal", 1, 2], "A":["exponential", 3]}
        expr = ["+", ["*", "P", ["+", "Z", "L"]], ["-", "U", ["*", "D", "A"]]]
        a = experiment.simulate(plan(variables=variables, estimate=expr, baseline=expr))
        b = experiment.simulate(plan(variables=dict(reversed(list(variables.items()))),
                                     estimate=expr, baseline=expr))
        self.assertEqual(a["rows"], b["rows"])
        for row in a["rows"]:
            self.assertEqual((row["difference"], row["pairedSE"]), (0, 0))
            self.assertEqual(row["estimate"], row["baseline"])
            self.assertEqual(row["se"], row["baselineSE"])
            self.assertGreater(row["se"], 0)

    def test_operators_and_constant_baseline(self):
        config = plan(grid=[-1,0,1], variables={"B":["bernoulli",1]},
                      estimate=["+", ["sqrt", ["abs", "x"]], ["/", ["exp", ["log", 4]], 2]],
                      baseline=["+", ["+", [">","x",0], ["<","x",0]],
                                ["*", "B", ["+", [">=","x",0], ["<=","x",0]]]])
        for row in experiment.simulate(config)["rows"]:
            self.assertAlmostEqual(row["estimate"], abs(row["x"])+2)
            self.assertEqual(row["baseline"], 2)
            self.assertAlmostEqual(row["difference"], abs(row["x"]))
            self.assertEqual((row["se"], row["baselineSE"], row["pairedSE"]), (0,0,0))

    def test_validation(self):
        deep = "L"
        for _ in range(11):
            deep = ["abs",deep]
        missing = plan()
        del missing["baseline"]
        cases = [
            None, [], {}, missing, plan(scenario="bad"), plan(program="1+1"),
            plan(seed=-1), plan(seed=True), plan(seed=2**32), plan(seed=4.5),
            plan(draws=999), plan(draws=50001), plan(draws=1000.), plan(draws=True),
            plan(draws=50000, grid=list(range(7))), plan(grid=list(range(13))),
            plan(grid=[1]), plan(grid=[1,1]), plan(grid=[2,1]), plan(grid=[0,True]),
            plan(grid=[0,float("inf")]), plan(grid=[0,float("nan")]), plan(grid=[0,1e13]),
            plan(xLabel="<b>unsafe</b>"), plan(yLabel="L"*49), plan(xLabel=""), plan(yLabel="  "),
            plan(variables={}), plan(variables={"x":["uniform",0,1]}),
            plan(variables={f"L{i}":["exponential",1] for i in range(7)}),
            plan(variables={"_A":["uniform",1,2]}), plan(variables={"abcdef12345":["normal",1,1]}),
            plan(estimate=["abs",1,2]), plan(estimate=["*",1]), plan(estimate=deep),
            plan(estimate="unknown"), plan(estimate=True), plan(baseline=float("nan")),
            plan(estimate={"value":1}), plan(estimate=["eval", "L"]),
            plan(estimate=["__import__", "L"]), plan(estimate="open('data')"),
            plan(estimate=["+",1,["call", "L"]]), plan(estimate=["**","L",2]),
            plan(estimate="a"*2401),
        ]
        for spec in (None, [], ["exponential",0], ["normal",0,0], ["normal",0,False],
                     ["uniform",1,1], ["bernoulli",1.5], ["pareto",1,2], ["pareto",-1,3],
                     ["lognormal",0,10], ["lognormal",50,1], ["unknown",1]):
            cases.append(plan(variables={"L":spec}))
        for config in cases:
            with self.subTest(plan=str(config)[:130]), self.assertRaises(ValueError):
                experiment.simulate(config)

    def test_subprocess_guards(self):
        for bad in (["/",1,0], ["log",0], ["sqrt",-1], ["exp",10000], ["*",1e12,2], ["exec",1]):
            with self.subTest(expr=bad), self.assertRaises(ValueError):
                experiment.execute(plan(estimate=bad))
        with self.assertRaises(ValueError):
            experiment.execute(plan(yLabel="z"*12000))
        with experiment.LOCK, self.assertRaises(ValueError):
            experiment.execute(plan())
        with patch.object(experiment.subprocess, "run", side_effect=subprocess.TimeoutExpired("test",1)):
            with self.assertRaises(ValueError):
                experiment.execute(plan())
        # Error and timeout paths must both release the process lock.
        self.assertEqual(experiment.execute(plan()), experiment.simulate(plan()))

    def test_archive_and_offline_replay(self):
        for config in [plan(), dict(scenario="pool",seed=22,draws=1000,grid=[0,.2,1])]:
            with self.subTest(scenario=config["scenario"]), tempfile.TemporaryDirectory() as directory:
                result = experiment.execute(config)
                self.assertEqual(result, experiment.simulate(config))
                archive = experiment.bundle(result)
                with zipfile.ZipFile(io.BytesIO(archive)) as z:
                    self.assertIsNone(z.testzip())
                    self.assertCountEqual(z.namelist(), ["simulate.py","experiment.py","README.txt",
                                                        "plan.json","results.json","results.csv"])
                    self.assertEqual(json.loads(z.read("plan.json")),result["plan"])
                    self.assertEqual(json.loads(z.read("results.json")),result)
                    rows = list(csv.DictReader(io.StringIO(z.read("results.csv").decode())))
                    numeric = [{k:v for k,v in r.items() if type(v) in (int,float)} for r in result["rows"]]
                    parsed = [{k:float(v) for k,v in r.items()} for r in rows]
                    self.assertEqual(parsed,numeric)
                    z.extractall(directory)
                stdout = subprocess.check_output([sys.executable,"-I","-B","experiment.py","plan.json"],
                                                 cwd=directory)
                self.assertEqual(json.loads(stdout),result)
                result["rows"][0]["estimate"] += 1
                with self.assertRaises(ValueError):
                    experiment.bundle(result)


if __name__ == "__main__":
    unittest.main()
