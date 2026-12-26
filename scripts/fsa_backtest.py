"""
Backtest of the health FSA amount on a year the model never saw.

For every adult aged 18 to 64 with private coverage in MEPS 2023, the amount to set aside is chosen from a model
trained on 2021 and 2022 only (the same settings as the evaluation in train.py), then scored against what that person
really paid out of pocket in 2023:  net = rate x amount - max(0, amount - spending)  (no carryover).
The same is done for simpler ways of choosing: nothing, one amount for everyone, an age-band table, and the whole
9-in-10 cushion. Every average uses the MEPS person weight.

Usage: python3 scripts/fsa_backtest.py <folder with h233.dta h243.dta h251.dta>
Writes model/fsa-backtest.json.
"""
import json, os, sys
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
from train import load, fit_tree, wquantile, LEVELS, FEATURES  # noqa: E402

LIMIT = 3400
RATES = {"12% bracket + FICA": 0.1965, "22% bracket + FICA": 0.2965, "24% bracket + 5% state + FICA": 0.3665}


def quantile(q, u):
    """Same interpolation as lib/model.ts quantile(), inside the stored levels."""
    L = LEVELS
    if u <= L[0]:
        return q[0] * (u / L[0])
    for i in range(1, len(L)):
        if u <= L[i]:
            return q[i - 1] + (u - L[i - 1]) / (L[i] - L[i - 1]) * (q[i] - q[i - 1])
    return q[-1]


def net(amount, spend, rate):
    return rate * amount - np.maximum(0, amount - spend)


def band(age):
    return pd.cut(age, [17, 34, 49, 64], labels=False).astype(int)


def main(folder):
    sel = json.load(open("model/evaluation.json"))["selection"]["chosen"]
    tr = pd.concat([load(folder, 2021), load(folder, 2022)], ignore_index=True)
    te = load(folder, 2023)
    tree, leaves = fit_tree(tr, sel["depth"], sel["leaf"])
    adult = lambda d: d[(d.cov_private == 1) & (d.age >= 18) & (d.age <= 64)].reset_index(drop=True)
    tra, tea = adult(tr), adult(te)
    Q = np.array([leaves[int(i)]["q"] for i in tree.apply(tea[FEATURES])])
    s, w = tea.oop.values, tea.w.values
    out = {"test": 2023, "train": [2021, 2022], "people": int(len(tea)), "who": "adults 18-64 with private coverage", "limit": LIMIT, "carryover": 0, "rates": {}}
    rng = np.random.default_rng(3)
    boots = [rng.integers(0, len(tea), len(tea)) for _ in range(500)]
    for name, rate in RATES.items():
        one = min(LIMIT, wquantile(tra.oop, tra.w, [rate])[0])
        table = {b: min(LIMIT, wquantile(g.oop, g.w, [rate])[0]) for b, g in tra.groupby(band(tra.age))}
        amounts = {
            "Nothing": np.zeros(len(tea)),
            "One amount for everyone": np.full(len(tea), one),
            "Age-band table": np.array([table[b] for b in band(tea.age)]),
            "Cushion's amount": np.minimum(LIMIT, np.array([quantile(q, rate) for q in Q])),
            "Whole 9-in-10 cushion": np.minimum(LIMIT, Q[:, LEVELS.index(0.9)]),
        }
        res = {}
        for k, a in amounts.items():
            n = net(a, s, rate)
            res[k] = {"meanAmount": round(float(np.average(a, weights=w))), "meanNet": round(float(np.average(n, weights=w)), 1),
                      "shareLosing": round(float(np.average(a > s, weights=w)), 3)}
        base = net(amounts["One amount for everyone"], s, rate)
        mine = net(amounts["Cushion's amount"], s, rate)
        d = [float(np.average(mine[b] - base[b], weights=w[b])) for b in boots]
        res["gainOverOneAmount"] = {"mean": round(float(np.average(mine - base, weights=w)), 1), "ci95": [round(float(np.percentile(d, 2.5)), 1), round(float(np.percentile(d, 97.5)), 1)]}
        out["rates"][name] = {"rate": rate, "oneAmount": round(float(one)), "results": res}
        print(name, json.dumps(res))
    json.dump(out, open("model/fsa-backtest.json", "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
