"""Reproducible, fixed-family actuarial experiments. Python 3.9+, standard library.

    python3 scripts/simulate.py plan.json

All model parameters are hypothetical inputs. No code, expressions, URLs or data
files named by the plan are evaluated. SE is the sample SD of the simulated
single-path outcome divided by sqrt(draws), with sample variance divisor n-1.
"""
from bisect import bisect_left
from copy import deepcopy
from fractions import Fraction as F
from itertools import combinations
from math import exp, fsum, isfinite, log1p, sqrt
import json
import random
import sys


_MAX_WORK = 2_000_000
_DEFAULT_DRAWS = 50_000
_RAMP_DRAWS = 100_000
_MEAN = (100, .01, 1e8, "Exponential mean claim, monetary units")
_LOADING = (.2, .01, 2, "Premium loading as a decimal")
_INTEREST = (.03, 0, .5, "Fixed annual effective interest rate as a decimal")
_PAYMENT = ([100, 80, 50, 30, 10], 0, 1e8,
            "1 to 40 year-end payments in today's monetary units, at least one positive. Each amount")
_SPEC = {
    "adjustment": (
        "Cost of a budget-matched layer with an adjustment charge",
        "X has a point mass atom at M/2 and is otherwise uniform on [0,M]. Use g(s)=2s-s^2, "
        "slope bound K, maximum payment ell/K and budget ell/(2K) inclusive of a charge "
        "tau/K^3 times the integrated squared derivative of the marginal cover. In coordinates "
        "y=K(t-M/2), use the translated symmetric limiting profile. Before translation its value "
        "at y is the integral from the absolute value of y to infinity of a parabola clipped to [0,1]. Shift it "
        "right to match the finite budget. Compare it to the centered rectangular layer without "
        "charge or slope constraint. Uniform random integration over the parabolic arc estimates "
        "K squared times the excess retained risk. The benchmark integrates the same piecewise "
        "polynomials by Gaussian quadrature. This is a feasible profile, with no claim of exact "
        "finite-K optimality.",
        "Scaled payment cap ell", "Scaled excess retained risk",
        [.5, 1, 1.5, 1.9, 2, 2.1, 2.5, 3, 4], .05, 8,
        {"K": (64, 4, 1e6, "Marginal slope bound. Use K*M >= 64 to allow room for the translated cover"),
         "M": (2, .1, 100, "Maximum loss in monetary units"),
         "atom": (.5, .01, .99, "Probability mass at M/2"),
         "tau": (1/24, 1e-6, 10, "Strictly positive charge coefficient. With M=2, atom=0.5 and tau=1/24 the plateau begins above ell=2")}),
    "capped": (
        "Scaled risk cost of smoothing a capped layer at a loss atom",
        "X has mass atom at M/2 and otherwise is uniform on [0,M]. Use g(s)=2s-s^2, "
        "indemnity cap ell/K and pure premium ell/(2K). With y=K(t-M/2), compare the centered "
        "tent min(1,max(0,R-|y|)), R=sqrt(ell) up to ell=1 and (ell+1)/2 thereafter, "
        "with full marginal cover for |y|<ell/2. Both contracts start at zero. The response "
        "is K squared times their difference in retained distortion risk. Integration uses "
        "a shared uniform quantile of absolute distance under the two normalized marginal "
        "covers, with path value ell times the difference in c(r)=atom*f*r+f^2*r^2/K, "
        "where f=(1-atom)/M. The benchmark integrates the two profiles exactly.",
        "Scaled indemnity cap ell", "Scaled excess retention risk",
        [.25, .5, .75, 1, 1.25, 1.5, 2, 3, 4], .001, 4,
        {"K": (32, .01, 100000, "Marginal slope bound in inverse loss units. K*M must be at least 2*R"),
         "M": (1, .01, 10000, "Maximum loss in monetary units"),
         "atom": (.25, .001, .999, "Probability of the point mass at M/2")}),
    "ramp": (
        "Risk cost of smoothing a stop-loss treaty",
        "One loss is uniform on [0,1] in monetary units. At pure premium B, compare the candidate "
        "marginal indemnity clip(K(t-a),0,1) with the unrestricted stop-loss at d=1-sqrt(2B). "
        "Both indemnities vanish at zero. Under distortion g(s)=2s-s^2, the cost is the mean "
        "excess retention under the ramp. Each path subtracts the ramp indemnity from the stop-loss "
        "indemnity at the same maximum of two independent losses.",
        "Lipschitz bound K (per monetary unit)", "Excess retention risk (monetary units)",
        [.5, 1, 2, 3, 4, 6, 8, 12, 20], .001, 1000,
        {"B": (.125, 1e-8, .49999999, "Pure premium budget in monetary units")}),
    "pool": (
        "Diversification gain in a four-member mutual pool",
        "Conditional on activation, P_r mixes P_0 and its member-1/2 swap P_1 with weights 1-r and r. "
        "In units of 1/18, P_0 assigns weights (1,3,1,1,2,2,2,2,2,2) to affected sets "
        "(1,2,3,4,13,14,34,234,124,123), respectively. All other sets have zero weight. "
        "Insured amounts are (1,1,2,2). Gross contributions precede indemnities. Member 1 retains 1/6 "
        "when hit, with no other reserves or additional funds. The minimum-variance fair linear rule "
        "uses the population support. Its squared-deviation gain uses known means d_i/2.",
        "Mixture weight r", "Variance reduction (squared monetary units)",
        [0, .01, .05, .1, .25, .5, .75, 1], 0, 1, {}),
    "reinsurance": (
        "Expected payment under an unlimited excess-of-loss treaty",
        "A single exponential claim X triggers a ceded payment max(X-d,0) above retention d. "
        "There is no limit, premium loading or discounting. The exact expectation is mean times exp(-d/mean).",
        "Retention d (monetary units)", "Expected ceded payment (monetary units)",
        [0, 25, 50, 75, 100, 150, 200, 300], 0, 1e9, {"mean": _MEAN}),
    "ruin": (
        "Ultimate ruin under exponential claims",
        "Claims arrive at unit Poisson rate per year, independently of iid exponential amounts. "
        "Continuous annual premium is (1+loading) times mean. No interest applies. "
        "For rho=1/(1+loading), simulate the all-time loss maximum as a geometric sum of exponential "
        "ladder heights with P(N=n)=(1-rho)rho^n, n>=0. The exact ruin probability at capital u "
        "is rho times exp(-(1-rho)u/mean).",
        "Initial capital u (monetary units)", "Ultimate ruin probability",
        [0, 100, 200, 400, 600, 800, 1000, 1500], 0, 1e10, {"mean": _MEAN, "loading": _LOADING}),
    "annuity": (
        "Present value of a temporary life annuity in arrears",
        "Lifetime is exponential with constant annual force of mortality. Each year-end benefit "
        "requires survival to that date. The exact value weights each discounted payment at year t "
        "by exp(-force times t). Interest is deterministic.",
        "Mortality force (per year)", "Expected present value (monetary units)",
        [.005, .01, .02, .03, .04, .05, .075, .1], .00001, 1,
        {"years": (20, 1, 120, "Integer term in years"), "interest": _INTEREST,
         "benefit": (1, .01, 1e8, "Annual payment in monetary units")}),
    "reserving": (
        "Discounted outstanding payments under inflation stress",
        "Fixed real payments at years 1 through T compound at the given annual inflation rate. "
        "One lognormal severity factor, with log mean -volatility squared / 2 and log SD volatility, "
        "multiplies the entire schedule. Its mean is one. The exact reserve discounts the inflated "
        "schedule at fixed interest. This is a stress model without fitted development factors.",
        "Annual inflation (decimal)", "Mean reserve (monetary units)",
        [-.02, 0, .02, .04, .06, .08, .1], -.5, .5,
        {"payments": _PAYMENT, "interest": _INTEREST, "volatility": (.2, 0, 1, "Log severity SD")}),
    "pricing": (
        "Expected-value premium for compound Poisson claims",
        "Annual claim count is Poisson with rate x, independent of iid exponential severities. "
        "The simulated outcome is total annual claims times (1+loading). The exact premium is "
        "x times mean times (1+loading). No deductible, other expenses or discounting apply.",
        "Expected claims per year", "Annual premium (monetary units)",
        [0, .1, .25, .5, 1, 1.5, 2, 3], 0, 30,
        {"mean": _MEAN, "loading": (.2, 0, 2, "Premium loading as a decimal")}),
}


def catalog():
    """Return JSON-safe documentation and complete executable example plans."""
    result = {}
    for name, (title, desc, x, y, grid, lo, hi, params) in _SPEC.items():
        rules = f"2 to 21 strictly increasing values in [{lo:g}, {hi:g}]."
        if name == "pool":
            rules += " Start at zero and include at least one positive r."
        if name == "reinsurance":
            rules += " Retention cannot exceed 10 times mean."
        if name == "ruin":
            rules += " Capital times loading / ((1+loading) times mean) cannot exceed 10."
        result[name] = {
            "title": title, "description": desc, "xLabel": x, "yLabel": y, "grid": rules,
            "params": {k: f"{d} in [{a:.10g}, {b:.10g}]." for k, (_, a, b, d) in params.items()},
            "limits": "Integer draws 1000 to 200000 per point, at most 2000000 across the grid. "
                      "Integer seed 0 to 4294967295. Only the fields shown in example are accepted.",
            "example": {"scenario": name, "grid": list(grid), "seed": 2026,
                        "draws": _RAMP_DRAWS if name == "ramp" else _DEFAULT_DRAWS,
                        "params": {k: deepcopy(spec[0]) for k, spec in params.items()}}
        }
        if name == "adjustment":
            result[name]["estimator"] = (
                "Let f=(1-atom)/M, w=atom*f, m=ell/2, z=shift, v(t)=min(1,w*(t-L)*(R-t)/(4*tau)) "
                "on [L,R], zero outside. Integral of v equals peak and integral of t*v equals m. "
                "For each uniform draw t on [L,R] use (R-L)*v(t)*(w*(t^2-max(z-t,0)^2)"
                "+2*f^2*t^3/(3*K))+tau*energy+w*(z^2*peak-m^2)+f^2*(z^2*ell-2*m^3/3)/K. "
                "Only the first term is random. This integrates the translated profile, without drawing losses.")
    return result


def _number(value, lo, hi, key, integer=False):
    if (type(value) not in ((int,) if integer else (int, float))
            or not lo <= value <= hi or not isfinite(value)):
        raise ValueError(f"{key} 须为 {lo:g} 到 {hi:g} 之间的" + ("整数" if integer else "有限数值"))
    return value


def _normalize(plan):
    if type(plan) is not dict or set(plan) - {"scenario", "params", "grid", "draws", "seed"}:
        raise ValueError("模拟方案含未知字段或不是对象")
    name = plan.get("scenario")
    if type(name) is not str or name not in _SPEC:
        raise ValueError("没有与方案匹配的模拟场景")
    default_draws = _RAMP_DRAWS if name == "ramp" else _DEFAULT_DRAWS
    draws = _number(plan.get("draws", default_draws), 1000, 200000, "draws", True)
    seed = _number(plan.get("seed", 2026), 0, 2**32 - 1, "seed", True)
    default_grid, lo, hi, spec = _SPEC[name][4:]
    grid = plan.get("grid", default_grid)
    if type(grid) is not list or not 2 <= len(grid) <= 21:
        raise ValueError("grid 需含 2 至 21 个横轴取值")
    grid = [_number(x, lo, hi, "grid") for x in grid]
    if any(x >= y for x, y in zip(grid, grid[1:])) or draws * len(grid) > _MAX_WORK:
        raise ValueError("grid 须严格递增，所有点合计不得超过 200 万次抽样")
    raw = plan.get("params", {})
    if type(raw) is not dict or set(raw) - spec.keys():
        raise ValueError("模拟参数含不支持的字段")
    params = {}
    for key, (default, low, high, _) in spec.items():
        v = raw.get(key, default)
        if key == "payments":
            if type(v) is not list or not 1 <= len(v) <= 40:
                raise ValueError("payments 需含 1 至 40 个年度付款额")
            params[key] = [_number(t, low, high, key) for t in v]
            if not any(params[key]):
                raise ValueError("至少一期付款须为正")
        else:
            params[key] = _number(v, low, high, key, key == "years")
    if "grid" not in plan and name in ("ruin", "reinsurance"):
        # These default grids represent multiples of the example mean of 100.
        grid = [x / 100 * params["mean"] for x in default_grid]
    if name == "pool" and grid[0] != 0:
        raise ValueError("共同冲击场景的 grid 须从零开始，以区分支持集变化")
    if name == "capped" and params["K"]*params["M"] < (2*sqrt(grid[-1]) if grid[-1]<=1 else grid[-1]+1):
        raise ValueError("斜坡越出损失支持区间，需要 K*M 至少为最大半宽 R 的两倍")
    if name == "reinsurance" and grid[-1] > 10 * params["mean"]:
        raise ValueError("自留额过高，超赔事件过于罕见")
    if name == "ruin" and grid[-1] * params["loading"] > 10 * (1 + params["loading"]) * params["mean"]:
        raise ValueError("初始资本过高，破产事件过于罕见")
    return {"scenario": name, "grid": grid, "draws": draws, "seed": seed, "params": params}


class _Moments:
    """One pass with stable variance accumulation."""
    def __init__(self):
        self.n = 0
        self.mean = self.m2 = 0.

    def add(self, value):
        self.n += 1
        delta = value - self.mean
        self.mean += delta / self.n
        self.m2 += delta * (value - self.mean)

    def row(self, x, exact):
        return dict(x=x, estimate=self.mean, baseline=exact, se=sqrt(self.m2/(self.n*(self.n-1))))


def _check(condition):
    if not condition:
        raise ArithmeticError("未通过数值一致性校验")


def _ramp_parts(k, a):
    # Intersect the increasing segment with [0,1]. A negative a means a
    # positive initial marginal payment, never a positive indemnity at zero.
    lo, hi = max(0., a), min(1., a + 1/k)
    initial = max(0., -k*a)
    w = hi-lo
    at_hi = w*(initial + k*w/2)
    # Integrate I(x) over the increasing segment and the unit-slope tail.
    premium = w*w*(initial/2 + k*w/6) + (1-hi)*(at_hi + (1-hi)/2)
    return premium, lo, hi, initial, at_hi


def _ramp_contract(k, budget, d):
    # Premium decreases from 1/2 to zero on [-1/K, 1]. The root can lie on
    # either side of zero and the upper clipping point can be outside [0,1].
    left, right = -1/k, 1.
    for _ in range(80):
        a = (left+right)/2
        if a == left or a == right:
            break
        if _ramp_parts(k,a)[0] > budget:
            left = a
        else:
            right = a
    a = (left+right)/2
    premium, lo, hi, initial, at_hi = _ramp_parts(k,a)
    _check(0 <= lo < hi <= 1 and 0 <= initial <= 1 and abs(premium-budget) <= 2e-14)

    def marginal(t):
        if hi < 1 and t >= hi:
            return 1.
        return min(1., max(0., k*(t-a)))

    # With the same premium, subtract (1+d) times the premium difference
    # from the integral weighted by P(max(X1,X2)>t)=1-t^2. The remaining
    # integrand is nonnegative, avoiding cancellation near the stop-loss.
    def cost(t):
        return (1-t)*(t-d)*((t>d)-marginal(t))

    # The one-panel Simpson identity integrates each cubic piece exactly.
    cuts = sorted({0., lo, hi, d, 1.})
    def integrate(f):
        return fsum((v-u)*(f(u)+4*f((u+v)/2)+f(v))/6 for u,v in zip(cuts,cuts[1:]))

    _check(abs(integrate(lambda t: (1-t)*marginal(t))-budget) <= 2e-14)
    exact = integrate(cost)
    return a, premium, lo, hi, initial, at_hi, exact


def _ramp(rng, plan, checks):
    budget = plan["params"]["B"]
    d = (1-2*budget)/(1+sqrt(2*budget))  # 1-sqrt(2B), stable near B=1/2
    _check(abs((1-d)**2/2-budget) <= 2e-14)
    maxima = [max(rng.random(),rng.random()) for _ in range(plan["draws"])]
    rows = []
    for k in plan["grid"]:
        a, premium, lo, hi, initial, at_hi, exact = _ramp_contract(k,budget,d)
        stats = _Moments()
        for m in maxima:
            if m <= lo:
                ceded = 0.
            elif m < hi:
                width = m-lo
                ceded = width*(initial + k*width/2)
            else:
                ceded = at_hi + (m-hi)
            stats.add(max(0., m-d)-ceded)
        rows.append(dict(stats.row(k,exact), a=a, d=d, budgetCheck=premium))
    _check(all(b["baseline"] <= a["baseline"] + 2e-14 for a,b in zip(rows,rows[1:])))
    checks.extend([
        "Both pure premiums match B within 2e-14 monetary units. The ramp offset may be negative.",
        "Piecewise polynomial integration gives a nonnegative cost that does not increase with K.",
        "The paired differences can have either sign. Sampling noise can reverse the order of nearby estimates."
    ])
    return rows


# Conditional activation law in the four-member example. Each base ticket
# has probability 1/18. Swapping labels 1 and 2 leaves aggregate loss intact.
_AMOUNTS = (1, 1, 2, 2)
_TICKETS = "1 2 2 2 3 4 13 13 14 14 34 34 234 234 124 124 123 123".split()
_SWAP = ["".join(sorted(s.translate(str.maketrans("12", "21")))) for s in _TICKETS]


def _shares(states):
    # Intersect all payment floors and gross caps, then equalize all shares
    # that have not reached their cap (quadratic minimization on a simplex).
    caps = [F(1)] * 4
    for state in states:
        shift = sum(_AMOUNTS[int(i) - 1] for i in state) - 3
        for i, amount in enumerate(_AMOUNTS):
            reserve = F(1, 6) if i == 0 and "1" in state else F(0)
            if shift:
                bound = (F(amount, 2) - (reserve if shift > 0 else 0)) / abs(shift)
                caps[i] = min(caps[i], bound)
    free = set(range(4))
    shares = [F(0)] * 4
    while free:
        level = (1-sum(shares)) / len(free)
        tight = {i for i in free if caps[i] < level}
        if not tight:
            for i in free:
                shares[i] = level
            break
        for i in tight:
            shares[i] = caps[i]
        free -= tight
    _check(sum(shares) == 1 and min(shares) >= 0)
    return shares


def _pool(rng, plan, checks):
    rows = []
    n = plan["draws"]
    for r in plan["grid"]:
        weight = F(str(r))
        p, q = weight.numerator, weight.denominator
        states = [(s, q-p) for s in _TICKETS if q-p] + [(s, p) for s in _SWAP if p]
        _check(sum(k for _, k in states) == 18*q)
        for i in "1234":
            _check(sum(k for s,k in states if i in s) == 9*q)
        for i,j in combinations("1234", 2):
            _check(sum(k for s,k in states if i in s and j in s) == 4*q)
        a = _shares({s for s, _ in states})
        _check(a == ([F(1,6), F(1,4), F(7,24), F(7,24)] if r else [F(1,4)] * 4))
        exact = F(0)
        gain = {}
        for state, tickets in states:
            loss = [d * (str(i+1) in state) for i, d in enumerate(_AMOUNTS)]
            total = sum(loss)
            y = [F(d,2) + a[i]*(total-3) for i, d in enumerate(_AMOUNTS)]
            _check(sum(y) == total and all(0 <= y[i] <= d for i,d in enumerate(_AMOUNTS)))
            _check("1" not in state or y[0] <= F(5,6))
            value = sum((loss[i]-F(d,2))**2 - (y[i]-F(d,2))**2 for i,d in enumerate(_AMOUNTS))
            gain[state] = float(value)
            exact += tickets * value / (18*q)
        _check(exact == (F(55,27) if r else F(37,18)))
        _check(sum(k for s,k in states if s == "134") * 9 == 18*p)
        # Uniform integer tickets select both the mixture component and atom.
        # A tiny positive weight still affects the support even with zero hits.
        stats, count = _Moments(), 0
        for _ in range(n):
            j = rng.randrange(18*q)
            state = (_SWAP if j < 18*p else _TICKETS)[j % 18]
            count += state == "134"
            stats.add(gain[state])
        rows.append(dict(stats.row(r, float(exact)), shares=list(map(float,a)),
                         probability134=r/9, count134=count, fundsForEqual=1/6 if r else 0))
    checks.extend([
        "Every law gives hit probability 1/2 for each member and joint hit probability 2/9 for each pair.",
        "Exact enumeration verifies nonnegative, balanced payments and the reserve cap on every supported state.",
        "At r=0 the optimum is (1/4,1/4,1/4,1/4) with gain 37/18. At every positive r it is "
        "(1/6,1/4,7/24,7/24) with gain 55/27. The drop is 1/54.",
        "State 134 has probability r/9. A missed rare state in a sample does not remove the contractual constraint."
    ])
    return rows


def _reinsurance(rng, plan, checks):
    grid, mean = plan["grid"], plan["params"]["mean"]
    stats = [_Moments() for _ in grid]
    for _ in range(plan["draws"]):
        claim = rng.expovariate(1 / mean)
        for d, m in zip(grid, stats):
            m.add(max(0., claim-d))
    return [m.row(d, mean*exp(-d/mean)) for d, m in zip(grid, stats)]


def _ruin(rng, plan, checks):
    # Pollaczek-Khinchine representation (https://www.mdpi.com/2227-9091/6/3/85).
    # The integrated tail of an exponential is exponential with the same
    # mean, so the conditional sum of k ladder heights is Gamma(k, mean).
    p, n, grid = plan["params"], plan["draws"], plan["grid"]
    rho = 1/(1+p["loading"])
    log_rho = -log1p(p["loading"])
    bins = [0] * (len(grid)+1)
    for _ in range(n):
        count = int(log1p(-rng.random()) / log_rho)
        maximum = rng.gammavariate(count, p["mean"]) if count else 0.
        bins[bisect_left(grid, maximum)] += 1
    rows, hits = [], n
    for u, count in zip(grid,bins):
        hits -= count
        prob = hits / n
        rows.append(dict(x=u, estimate=prob, baseline=rho*exp(-(1-rho)*u/p["mean"]),
                         se=sqrt(prob*(1-prob)/(n-1)), ruinCount=hits))
    _check(all(0 <= row["estimate"] <= 1 for row in rows))
    checks.append("The sample counts maxima strictly above capital, including zero maxima as non-ruin.")
    return rows


def _annuity(rng, plan, checks):
    p, grid = plan["params"], plan["grid"]
    years = p["years"]
    payments = [p["benefit"]/(1+p["interest"])**t for t in range(1, years+1)]
    pv = [fsum(payments[:k]) for k in range(years+1)]
    stats = [_Moments() for _ in grid]
    for _ in range(plan["draws"]):
        life = rng.expovariate(1)
        for force, m in zip(grid, stats):
            m.add(pv[min(years, int(life/force))])
    rows = []
    for force, m in zip(grid, stats):
        exact = fsum(value*exp(-force*t) for t,value in enumerate(payments,1))
        _check(0 <= m.mean <= pv[-1] and 0 <= exact <= pv[-1])
        rows.append(m.row(force,exact))
    checks.append("All mean values lie between zero and the certain annuity value.")
    return rows


def _reserving(rng, plan, checks):
    p, grid = plan["params"], plan["grid"]
    sigma = p["volatility"]
    factor = _Moments()
    for _ in range(plan["draws"]):
        factor.add(rng.lognormvariate(-.5*sigma**2,sigma))
    moments = factor.row(0,1)
    rows = []
    for rate in grid:
        exact = fsum(amount*((1+rate)/(1+p["interest"]))**t
                     for t, amount in enumerate(p["payments"], 1))
        rows.append(dict(x=rate, estimate=exact*factor.mean, baseline=exact, se=exact*moments["se"]))
    checks.append("Scaling one simulated multiplier by each deterministic present value gives the paired stress paths.")
    return rows


def _pricing(rng, plan, checks):
    grid, p = plan["grid"], plan["params"]
    stats = [_Moments() for _ in grid]
    # A unit-rate Poisson process observed at x has a Poisson(x) count.
    for _ in range(plan["draws"]):
        time, total, events = rng.expovariate(1), 0., 0
        for x,m in zip(grid,stats):
            while time <= x:
                events += 1
                if events > 500:
                    raise ArithmeticError("单路径索赔次数超限，未采用截断结果")
                total += rng.expovariate(1/p["mean"])
                time += rng.expovariate(1)
            m.add((1+p["loading"])*total)
    checks.append("Nested Poisson arrivals use identical severities for claims common to two frequency scenarios.")
    return [m.row(x,(1+p["loading"])*p["mean"]*x) for x,m in zip(grid,stats)]


def _charge_shape(ell, w, tau):
    # On each half-line integrate v(t)=clip(k(t-L)(L+d-t),0,1).
    # Its height H is the area under v. Width d grows until H reaches
    # one, after which the central plateau absorbs the excess mass.
    k = w/(4*tau)
    def height(d):
        if k*d*d <= 4:
            return k*d**3/6
        # Difference of cubes without cancellation when k is large.
        r = sqrt(d*d-4/k)
        return (2/3)*(d*d+d*r+r*r)/(d+r)

    def root(target):
        lo,hi = 0.,1.
        while target(hi) < 0:
            hi *= 2
        for _ in range(80):
            mid = (lo+hi)/2
            if target(mid) < 0:
                lo = mid
            else:
                hi = mid
        return (lo+hi)/2

    threshold = root(lambda d:height(d)-1)
    d = threshold if ell >= threshold else root(lambda d:d*height(d)-ell)
    left = max(0., (ell-d)/2)
    right = left+d
    flat = sqrt(max(0., d*d-4/k))
    cuts = [left,left+(d-flat)/2,left+(d+flat)/2,right]

    def arc(t):
        return min(1.,max(0.,k*(t-left)*(right-t)))

    def integrate(fun, split=None):
        # The largest degree on any smooth piece is five.
        parts = list(cuts)
        if split is not None and left < split < right:
            parts = sorted(parts+[split])
        def piece(x,y):
            mid, h = (x+y)/2, (y-x)/2
            b = sqrt(.6)*h
            return h*(5*fun(mid-b)+8*fun(mid)+5*fun(mid+b))/9
        return fsum(piece(x,y) for x,y in zip(parts,parts[1:]) if y>x)
    _check(abs(2*integrate(lambda t:t*arc(t))-ell) < 2e-10)
    return left,right,threshold,arc,integrate


def _adjustment(rng, plan, checks):
    pars = plan["params"]
    k, bound, atom, tau = (pars[key] for key in ("K","M","atom","tau"))
    f = (1-atom)/bound
    w = atom*f
    uniforms = [rng.random() for _ in range(plan["draws"])]
    rows = []
    for ell in plan["grid"]:
        m = ell/2
        left,right,threshold,arc,integrate = _charge_shape(ell,w,tau)
        energy = 2*integrate(lambda t:arc(t)**2)
        # Translating by z reduces the scaled premium by the two terms
        # below. Solve for the amount that exactly funds the charge.
        def loss(z):
            return atom*integrate(lambda t:min(z,t)*arc(t),z)+f*ell*z/k
        lo,hi = 0.,k*bound/2-right
        charge = tau*energy/k
        if hi<=0 or loss(hi)<charge:
            raise ValueError("平移后的赔款层超出支持区间，请提高 K 或降低 tau")
        for _ in range(65):
            mid = (lo+hi)/2
            if loss(mid)<charge:
                lo = mid
            else:
                hi = mid
        z = (lo+hi)/2
        _check(abs(loss(z)-charge)<1e-10)
        # Write u(y)=integral_{t>=|y|} v(t)dt. A layer of radius t,
        # shifted by z>=0, has absolute moment t²+z²-(z-t)_+².
        def integrand(t):
            return (w*(t*t-max(0.,z-t)**2)+f*f*2*t**3/(3*k))*arc(t)
        offset = tau*energy+w*(z*z*integrate(arc)-m*m)+f*f*(z*z*ell-2*m**3/3)/k
        exact = integrate(integrand,z)+offset
        limit = tau*energy+w*(integrate(lambda t:t*t*arc(t))-m*m)
        moments = _Moments()
        width = right-left
        for u in uniforms:
            moments.add(width*integrand(left+width*u)+offset)
        rows.append(dict(moments.row(ell,exact),limit=limit,peak=integrate(arc),
                         plateau=2*left,threshold=threshold,shift=z,energy=energy,
                         purePremium=(m-loss(z))/k,fee=charge/k,budget=m/k))
    checks.append("Both the payment cap and the fee-inclusive budget were checked at each point.")
    return rows


def _capped(rng, plan, checks):
    k = plan["params"]["K"]
    bound, atom = plan["params"]["M"], plan["params"]["atom"]
    f = (1-atom)/bound
    draws = [rng.random() for _ in range(plan["draws"])]
    rows = []
    for ell in plan["grid"]:
        # Normalized tent = convolution of centered uniforms of widths a,b.
        a = min(1., sqrt(ell))
        b = ell/a
        radius = (a+b)/2
        _check(radius <= k*bound/2+1e-14 and abs(a*b-ell) < 1e-12)
        first = b/4+a*a/(12*b)-ell/4
        second = (a*a+b*b-ell*ell)/12
        limit = ell*atom*f*first
        exact = limit+ell*f*f*second/k
        moments = _Moments()
        for u in draws:
            r = b*u/2 if u < 1-a/b else radius-sqrt(ell*(1-u))
            r0 = ell*u/2
            moments.add(ell*(r-r0)*(atom*f+f*f*(r+r0)/k))
        rows.append(dict(moments.row(ell,exact), limit=limit, cap=ell/k,
                         premium=ell/(2*k), halfWidth=radius/k, peak=a))
    checks.append("Each layer is supported in [0,M]. Symmetry fixes both premiums at half the cap.")
    return rows


_RUN = {"adjustment": _adjustment, "capped": _capped, "ramp": _ramp, "pool": _pool, "reinsurance": _reinsurance, "ruin": _ruin,
        "annuity": _annuity, "reserving": _reserving, "pricing": _pricing}


def simulate(plan):
    """Validate and execute one of the fixed experiments documented by catalog()."""
    plan = _normalize(plan)
    name = plan["scenario"]
    title, description, xlabel, ylabel = _SPEC[name][:4]
    if plan["params"]:
        description += " Parameters are " + ", ".join(
            f"{k}={v}" for k,v in plan["params"].items()) + "."
    description += (" Independent samples are drawn at each grid point." if name == "pool"
                    else " The same independent paths are reused across grid points.")
    description += (" Each SE is the sample standard deviation of a single-path outcome divided by "
                    "the square root of the number of paths. It measures simulation error only.")
    checks = []
    rows = _RUN[name](random.Random(plan["seed"]), plan, checks)
    _check(len(rows) == len(plan["grid"]))
    _check(all(isfinite(r[k]) for k in ("estimate","baseline","se") for r in rows))
    _check(all(r["baseline"] >= 0 and r["se"] >= 0 and (name in ("ramp","adjustment") or r["estimate"] >= 0)
               for r in rows))
    if name not in ("pool", "ramp", "capped", "adjustment"):
        sign = 1 if name in ("pricing","reserving") else -1
        _check(all(sign*(b[k]-a[k]) >= 0 for a,b in zip(rows,rows[1:]) for k in ("estimate","baseline")))
        direction = "nondecreasing" if sign == 1 else "nonincreasing"
        checks.append(f"Both the simulated and exact means are {direction} on this grid.")
    diff = max(abs(r["estimate"]-r["baseline"]) for r in rows)
    checks.append(f"The largest absolute difference from the exact values is {diff:.6g} in the plotted units.")
    if any(r["se"] == 0 and r["estimate"] != r["baseline"] for r in rows):
        checks.append("Some samples show no variation despite a discrepancy. A zero sample SE can miss rare events.")
    if any(abs(r["estimate"]-r["baseline"]) > 4*r["se"] > 0 for r in rows):
        checks.append("At least one discrepancy exceeds four estimated SEs. Check tail coverage before interpreting it.")
    return dict(plan=plan,title=title,description=description,xLabel=xlabel,yLabel=ylabel,
                rows=rows,baselineLabel="Exact value",estimateLabel="Monte Carlo mean",
                draws=plan["draws"],seed=plan["seed"],checks=checks)


def _unique(pairs):
    if len(pairs) != len(dict(pairs)):
        raise ValueError("JSON 字段重复")
    return dict(pairs)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 simulate.py plan.json")
    try:
        with open(sys.argv[1], "rb") as handle:
            payload = handle.read(65537)
        if len(payload) > 65536:
            raise ValueError("模拟方案超过 64 KiB")
        result = simulate(json.loads(payload.decode("utf-8-sig"), object_pairs_hook=_unique))
        print(json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2))
    except (ValueError, ArithmeticError, OSError, RecursionError) as exc:
        raise SystemExit(f"模拟失败：{exc}")
