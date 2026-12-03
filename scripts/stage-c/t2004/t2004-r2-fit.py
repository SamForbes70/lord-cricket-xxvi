#!/usr/bin/env python3
"""Stage C research, candidate calibrated-t20-04, round 2: the pre-registered refit of the -03 coverage and run-value
terms under field contract 02 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md section 3). RESEARCH ONLY.

Two commands, both mechanical (no value is set by hand):

  python3 -I scripts/stage-c/t2004/t2004-r2-fit.py step <fit-dir> <i>
      Reads c0.json .. c<i>.json (each { "id": "c<j>", "refit": { parameter: bp } }) and their objective files
      c0-objective.json .. c<i>-objective.json (scripts/stage-c/c6-objective.py --out), and writes c<i+1>.json by the
      fitting rule, or reports that the fit stops (a step that changes no value, or i + 1 above the maximum).

  python3 -I scripts/stage-c/t2004/t2004-r2-fit.py choose <fit-dir> <out.json>
      Applies the choice rule (selection period) to every candidate in <fit-dir> and writes the choice.

The objective files are the C6 objective (first innings, fit period to 2023-08-31 and selection period 2023-09-01 to
2025-08-24 of the calibration split; c6-objective.py refuses a table holding a later date). The holdout is never read.
"""
import json
import math
import sys
from pathlib import Path

# Parameter -> (start value, the fit-period figure it is fitted to, default slope in points per bp, largest step in bp).
PARAMS = {
    "RING.0": (14000, ("powerplay", "dotPercent"), 0.0008, 4000),
    "DEEP.0": (-8000, ("middle", "dotPercent"), 0.0005, 4000),
    "AGG.0": (-3500, ("death", "dotPercent"), 0.0020, 2000),
    "DEEP.4": (-30000, ("middle", "fourPercent"), 0.0004, 4000),
    "AGG.4": (3500, ("death", "fourPercent"), 0.0014, 2000),
    "DEEP.6": (-20000, ("middle", "sixPercent"), 0.0002, 4000),
    "RING.4": (-2000, ("powerplay", "fourPercent"), 0.0006, 4000),
}
ORDER = list(PARAMS)
TOLERANCE = 0.01  # a parameter whose figure is within 1% of the fit-period value is not moved
FLOOR = 0.25  # a secant slope below 0.25 x the default slope (or of the wrong sign) is replaced by the default
ROUND = 100
MAX_CANDIDATE = 6
ELIGIBLE_J_FACTOR = 1.5


def load(fit_dir, i):
    c = json.loads((fit_dir / f"c{i}.json").read_text())
    o = json.loads((fit_dir / f"c{i}-objective.json").read_text())
    return c, o


def value(c, p):
    return c["refit"].get(p, PARAMS[p][0])


def figure(o, p):
    phase, metric = PARAMS[p][1]
    return o["game"][phase][metric], o["real"]["fit"][phase][metric]


def round_to(x, step):
    return int(step * math.floor(x / step + 0.5)) if x >= 0 else -int(step * math.floor(-x / step + 0.5))


def next_values(history):
    """history: [(candidate, objective)] in order c0..ci. Returns (values, notes) for c(i+1)."""
    last_c, last_o = history[-1]
    out, notes = {}, {}
    for p in ORDER:
        v = value(last_c, p)
        g, r = figure(last_o, p)
        default, cap = PARAMS[p][2], PARAMS[p][3]
        if abs(g / r - 1) <= TOLERANCE:
            out[p], notes[p] = v, f"within {TOLERANCE:.0%} ({g:.3f} against {r:.3f}): unchanged"
            continue
        slope, source = default, "default"
        for prev_c, prev_o in reversed(history[:-1]):
            pv = value(prev_c, p)
            if pv != v:
                s = (g - figure(prev_o, p)[0]) / (v - pv)
                if s >= FLOOR * default:
                    slope, source = s, f"secant against {prev_c['id']}"
                else:
                    source = f"default (secant against {prev_c['id']} was {s:.6f})"
                break
        step = max(-cap, min(cap, -(g - r) / slope))
        out[p] = v + round_to(step, ROUND)
        notes[p] = f"{g:.3f} against {r:.3f}; slope {slope:.6f} ({source}); step {round_to(step, ROUND)}"
    return out, notes


def step(fit_dir, i):
    history = [load(fit_dir, j) for j in range(i + 1)]
    if i + 1 > MAX_CANDIDATE:
        print(f"STOP: c{i} is the last candidate allowed ({MAX_CANDIDATE})")
        return
    values, notes = next_values(history)
    if all(values[p] == value(history[-1][0], p) for p in ORDER):
        print(f"STOP: the step from c{i} changes no value")
        return
    nxt = {"id": f"c{i + 1}", "refit": values, "from": f"c{i}", "notes": notes}
    (fit_dir / f"c{i + 1}.json").write_text(json.dumps(nxt, indent=1) + "\n")
    print(json.dumps(nxt, indent=1))


def choose(fit_dir, out_path):
    rows = []
    i = 0
    while (fit_dir / f"c{i}.json").exists() and (fit_dir / f"c{i}-objective.json").exists():
        c, o = load(fit_dir, i)
        rows.append({"id": c["id"], "refit": {p: value(c, p) for p in ORDER}, "fitJ": o["periods"]["fit"]["J"],
                     "selectionJ": o["periods"]["selection"]["J"], "fitRatiosInside": o["periods"]["fit"]["ratioPasses"],
                     "selectionRatiosInside": o["periods"]["selection"]["ratioPasses"],
                     "figures": {p: figure(o, p) for p in ORDER}})
        i += 1
    if not rows:
        raise SystemExit("no candidates")
    jmin = min(r["fitJ"] for r in rows)
    c0_ratios = rows[0]["fitRatiosInside"]
    for r in rows:
        r["eligible"] = r["fitJ"] <= ELIGIBLE_J_FACTOR * jmin and r["fitRatiosInside"] >= c0_ratios
    eligible = [r for r in rows if r["eligible"]]
    chosen = sorted(eligible, key=lambda r: (r["selectionJ"], r["fitJ"], rows.index(r)))[0]
    res = {"version": "LC_STAGE_C_T20_04_R2_REFIT_CHOICE_V1", "researchOnly": True,
           "rule": "eligible: fit J at most 1.5 x the smallest fit J, and at least as many fit-period ratios inside as c0; "
                   "chosen: smallest selection J (ties: smaller fit J, then earlier candidate)",
           "smallestFitJ": jmin, "bound": ELIGIBLE_J_FACTOR * jmin, "c0FitRatiosInside": c0_ratios,
           "chosen": chosen["id"], "candidates": rows}
    Path(out_path).write_text(json.dumps(res, indent=1) + "\n")
    for r in rows:
        print(f"{r['id']}: fit J {r['fitJ']:.1f} selection J {r['selectionJ']:.1f} ratios {r['fitRatiosInside']}/{r['selectionRatiosInside']} "
              f"eligible {r['eligible']} {r['refit']}")
    print(f"chosen {chosen['id']}")


def main():
    if len(sys.argv) != 4 or sys.argv[1] not in ("step", "choose"):
        raise SystemExit(__doc__)
    if sys.argv[1] == "step":
        step(Path(sys.argv[2]), int(sys.argv[3]))
    else:
        choose(Path(sys.argv[2]), sys.argv[3])


if __name__ == "__main__":
    main()
