"""Exact finite examples for rounds 1 and 3 of the pension exploration.

Only uses the Python standard library. These are finite feasibility checks.
They do not establish an asymptotic theorem, novelty or external validity.
"""
from fractions import Fraction as F
from itertools import combinations
from math import comb


def solve(rows):
    """Solve a square system with right-hand sides in the last column."""
    a = [[F(x) for x in row] for row in rows]
    for j in range(len(a)):
        k = next((k for k in range(j, len(a)) if a[k][j]), None)
        if k is None:
            return None
        a[j], a[k] = a[k], a[j]
        a[j] = [v / a[j][j] for v in a[j]]
        for i in range(len(a)):
            if i != j:
                a[i] = [v - a[i][j] * w for v, w in zip(a[i], a[j])]
    return tuple(row[-1] for row in a)


def minimum(targets, equalities):
    """Minimise e over allocations x, with |x_i - d_i| <= e d_i and x >= 0."""
    n = len(targets)
    equations = [tuple(row[:-1]) + (0, row[-1]) for row in equalities]
    bounds = []
    for i, d in enumerate(targets):
        unit = tuple(int(i == j) for j in range(n))
        for sign in (-1, 1):
            bounds.append(tuple(sign * v for v in unit) + (-d, sign * d))
        bounds.append(tuple(-v for v in unit) + (0, 0))
    feasible = []
    for active in combinations(bounds, n + 1 - len(equations)):
        x = solve(equations + list(active))
        if x is not None and all(sum(a*b for a, b in zip(x, row)) <= row[-1] for row in bounds):
            feasible.append((x[-1], x[:-1]))
    return min(feasible)


def check():
    # Two equally likely states, equal capital shares and mean survival 1/2.
    # Variables are aggregate payments to groups 1, 2 in each state.
    d = tuple(F(i, 10) for i in (8, 3, 2, 7))
    budgets = [(1, 1, 0, 0, 1), (0, 0, 1, 1, 1)]
    # The second group's expected payment follows from the first and budgets.
    fair = budgets + [(1, 0, 1, 0, 1)]
    baseline, _ = minimum(d, budgets)
    exact, transfers = minimum(d, fair)
    assert (baseline, exact) == (F(1, 9), F(1, 5))
    assert transfers == tuple(F(i, 25) for i in (19, 6, 6, 19))
    assert minimum(tuple(F(i, 10) for i in (8, 2, 2, 8)), fair)[0] == 0
    print("Two groups, budget only", baseline, "with fairness", exact, transfers)

    # Three survivors today, exactly one tomorrow. Variables x1, x2, x3, R.
    # After an initial payment of 1, remaining entitlements are 1.7, 1.2, 1.1.
    # The last fairness equality follows from the budget and the other two.
    eq = [(1, 1, 1, 1, 4), (10, 0, 0, 4, 17), (0, 10, 0, 2, 12), (0, 0, 10, 4, 11)]
    # Each single group and hence its complement can meet the target at 1/4.
    separate = [minimum([1]*4, [eq[0], row])[0] for row in eq[1:]]
    assert max(separate) <= F(1, 4)
    joint, payments = minimum([1]*4, eq[:3])
    assert joint == F(3, 10)
    assert payments == (F(13, 10), 1, F(7, 10), 1)
    print("Three groups, separate bounds", separate, "one shared reserve", joint, payments)

    # Round 3 changes the contribution vector to (2.75, 2.2, 2.05).
    eq[1], eq[3] = (20, 0, 0, 8, 35), (0, 0, 20, 8, 21)
    separate = [minimum([1]*4, [eq[0], row])[0] for row in eq[1:]]
    joint, payments = minimum([1]*4, eq[:3])
    assert max(separate) == F(1, 4) and joint == F(7, 20)
    assert payments == (F(27, 20), 1, F(13, 20), 1)
    print("Changed entitlements, separate", max(separate), "joint", joint)

    # Three equal accounts and independent survival probabilities 1/2.
    # Enumerate survival counts when two or three accounts remain.
    for m in (2, 3):
        reset = sum(F(comb(m, s), 2**m) * min(s, m-s) for s in range(m+1)) * F(2, m)
        fixed = F(m-1, 4)  # Each deceased account transfers 1/2 to each survivor.
        assert reset == F(1, 2)
        print("Pool size", m, "reset and fixed conditional bonuses", reset, fixed)


if __name__ == "__main__":
    check()
