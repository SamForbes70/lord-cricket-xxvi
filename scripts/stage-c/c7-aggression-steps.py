#!/usr/bin/env python3
"""Stage C C7: what each aggression level buys and costs, by phase, in a model, against the real yardstick.

RESEARCH ONLY. Reads the forced-aggression files of scripts/stage-c/c4-delivery-balls.ts (one file per level, both
sides held at that level, first innings used) and the real middle-to-death trade-off already recorded by
scripts/stage-c/c4-analyse.py (`real.fit` and `real.selection` `.middleToDeathWicketsPerRun` in its output; calibration
split only). The raw real table is not read here, and the holdout (2025-08-30 onward) is never read.

For each model, phase (overs 1 to 6, 7 to 15, 16 to 20) and level k, from the balls batted at level k in the file forced
to k (a forced file also holds a few balls at the default level 2, which are left out): runs an over, wickets and catches
per 100 legal balls. Steps: extra wickets a ball for each extra run a ball, from level 2 to 4 and from 3 to 4, with
95% match-bootstrap intervals (each file resampled by match on its own, 1,000 replicates, fixed seed).
Also the first-innings totals of each forced file: runs, wickets, all-out share.

  python3 -I scripts/stage-c/c7-aggression-steps.py --model <label> <f-0.json> ... <f-4.json> [--model <label> <files...>] \
      --real docs/pavilion/stage-c/c6/delivery-v6-01.json --out <out.json>
"""
import argparse
import json
from pathlib import Path

import numpy as np

PHASES = (("powerplay", 0, 36), ("middle", 36, 90), ("death", 90, 120))
REPS = 1000


def per_match(path, level):
    """Per first-innings arrays: legal balls, runs, wickets, catches at `level`, by phase; and innings totals."""
    d = json.loads(Path(path).read_text())
    assert d.get("forcedAggression") == level, f"{path} is not forced to {level}"
    c = d["columns"]
    matches = sorted(set(m for m, i in zip(c["match"], c["inn"]) if i == 0))
    idx = {m: n for n, m in enumerate(matches)}
    arr = {p: np.zeros((len(matches), 4)) for p, _, _ in PHASES}
    tot = np.zeros((len(matches), 2))
    for n in range(len(c["match"])):
        if c["inn"][n] != 0:
            continue
        m = idx[c["match"][n]]
        legal = c["legality"][n] == "LEGAL"
        runs = c["batRuns"][n] + c["extras"][n]
        out = c["outKind"][n] != ""
        tot[m] += (runs, out)
        if c["aggression"][n] != level:
            continue
        lb = c["legalBefore"][n]
        for p, lo, hi in PHASES:
            if lo <= lb < hi:
                arr[p][m] += (legal, runs, out, c["outKind"][n] == "CAUGHT")
    return arr, tot


def rates(a):
    s = a.sum(axis=0)
    return {"legalBalls": int(s[0]), "runsPerOver": 6 * s[1] / s[0], "wicketsPer100": 100 * s[2] / s[0], "caughtPer100": 100 * s[3] / s[0]}


def step(lo, hi):
    dl, dh = lo.sum(axis=0), hi.sum(axis=0)
    dr = dh[1] / dh[0] - dl[1] / dl[0]
    dw = dh[2] / dh[0] - dl[2] / dl[0]
    return dw / dr if dr > 0 else float("nan")


def boot(lo, hi, rng):
    vals = []
    for _ in range(REPS):
        a = lo[rng.integers(0, len(lo), len(lo))]
        b = hi[rng.integers(0, len(hi), len(hi))]
        vals.append(step(a, b))
    return [float(np.nanpercentile(vals, 2.5)), float(np.nanpercentile(vals, 97.5))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", nargs="+", action="append", required=True, help="label then the five forced files, levels 0 to 4")
    ap.add_argument("--real", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    real = json.loads(Path(args.real).read_text())["real"]
    out = {"version": "LC_STAGE_C_C7_AGGRESSION_STEPS_V1",
           "definition": "first innings; balls batted at level k in the file forced to k; step = extra wickets a ball per extra run a ball; 95% match bootstrap",
           "realMiddleToDeathWicketsPerRun": {p: real[p]["middleToDeathWicketsPerRun"] for p in ("fit", "selection")},
           "models": {}}
    for label, *files in args.model:
        assert len(files) == 5, "five forced files, levels 0 to 4"
        rng = np.random.default_rng(20261129)
        data = [per_match(f, k) for k, f in enumerate(files)]
        res = {"files": files, "innings": {}, "phases": {}}
        for k, (_, tot) in enumerate(data):
            res["innings"][str(k)] = {"runs": float(tot[:, 0].mean()), "wickets": float(tot[:, 1].mean()),
                                      "allOutPercent": float(100 * (tot[:, 1] >= 10).mean()), "innings": int(len(tot))}
        for p, _, _ in PHASES:
            levels = {str(k): rates(data[k][0][p]) for k in range(5)}
            steps = {}
            for a, b in ((2, 4), (3, 4), (2, 3)):
                lo, hi = data[a][0][p], data[b][0][p]
                steps[f"{a}to{b}"] = {"wicketsPerRun": step(lo, hi), "ci95": boot(lo, hi, rng)}
            res["phases"][p] = {"levels": levels, "steps": steps}
        out["models"][label] = res
    Path(args.out).write_text(json.dumps(out, indent=2) + "\n")
    for label, res in out["models"].items():
        print(label, {k: (round(v["runs"], 1), round(v["wickets"], 2), round(v["allOutPercent"], 1)) for k, v in res["innings"].items()})
        for p, r in res["phases"].items():
            print("  ", p, {k: (round(v["wicketsPerRun"], 3), [round(x, 3) for x in v["ci95"]]) for k, v in r["steps"].items()})


if __name__ == "__main__":
    main()
