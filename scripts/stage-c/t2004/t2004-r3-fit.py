#!/usr/bin/env python3
"""Stage C research, candidate calibrated-t20-04, round 3: the pre-registered joint refit of the -03 coverage and
run-value terms with the skill component's timing and power on a four and a six, under field contract 02
(docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md section 3). RESEARCH ONLY.

Two commands, both mechanical (no value is set by hand):

  python3 -I scripts/stage-c/t2004/t2004-r3-fit.py step <fit-dir> <i>
      Reads c0.json .. c<i>.json (each { "id": "c<j>", "refit": { parameter: bp } }) and their objective files
      c0-objective.json .. c<i>-objective.json (scripts/stage-c/c6-objective.py --out), and writes c<i+1>.json by the
      fitting rule, or reports that the fit stops (a step that changes no value, or i + 1 above the maximum).

  python3 -I scripts/stage-c/t2004/t2004-r3-fit.py choose <fit-dir> <out.json>
      Applies the choice rule (selection period) to every candidate in <fit-dir> and writes the choice.

The seven delivery values follow round 2's rule (scripts/stage-c/t2004/t2004-r2-fit.py, unchanged). `TP` follows C6's
timing-and-power rule for -02 (scripts/stage-c/c6-fit-step.py): error e = mean of ln(batter runs / 1.410) and
ln(batter boundary / 1.781), the upper ends of the fit-period ranges; secant over the last two candidates with different
TP values when positive, otherwise 0.000014 a bp; step -e / slope, at most 4,000 either way, rounded to 100.

The objective files are the C6 objective (first innings, fit period to 2023-08-31 and selection period 2023-09-01 to
2025-08-24 of the calibration split; c6-objective.py refuses a table holding a later date). The holdout is never read.
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("t2004_r2_fit", HERE / "t2004-r2-fit.py")
r2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(r2)

DELIVERY = r2.ORDER  # RING.0, DEEP.0, AGG.0, DEEP.4, AGG.4, DEEP.6, RING.4 (round 2, unchanged)
TP_START = 1200  # -03's skill V5 value, in all four places
RUNS_TARGET, BOUNDARY_TARGET = 1.410, 1.781  # upper ends of the fit-period ranges (C6)
TP_DEFAULT_SLOPE = 0.000014  # C6's default, per bp
TP_CAP = 4000
ORDER = DELIVERY + ["TP"]
MAX_CANDIDATE = 6
ELIGIBLE_J_FACTOR = 1.5


def load(fit_dir, i):
    c = json.loads((fit_dir / f"c{i}.json").read_text())
    o = json.loads((fit_dir / f"c{i}-objective.json").read_text())
    return c, o


def value(c, p):
    return c["refit"].get(p, TP_START if p == "TP" else r2.PARAMS[p][0])


def tp_error(o):
    r = o["ratios"]
    return 0.5 * (math.log(r["runs.batter"] / RUNS_TARGET) + math.log(r["boundary.batter"] / BOUNDARY_TARGET))


def tp_next(history):
    """C6's rule: secant over the last two candidates with distinct TP values when positive, else the default slope."""
    last_c, last_o = history[-1]
    v, e = value(last_c, "TP"), tp_error(last_o)
    slope, source = TP_DEFAULT_SLOPE, "default"
    for prev_c, prev_o in reversed(history[:-1]):
        pv = value(prev_c, "TP")
        if pv != v:
            s = (e - tp_error(prev_o)) / (v - pv)
            if s > 0:
                slope, source = s, f"secant against {prev_c['id']}"
            else:
                source = f"default (secant against {prev_c['id']} was {s:.8f})"
            break
    step = max(-TP_CAP, min(TP_CAP, -e / slope))
    st = r2.round_to(step, r2.ROUND)
    note = (f"batter runs {last_o['ratios']['runs.batter']:.4f}, boundary {last_o['ratios']['boundary.batter']:.4f}; "
            f"error {e:.5f}; slope {slope:.8f} ({source}); step {st}")
    return v + st, note


def next_values(history):
    delivery_hist = [({"id": c["id"], "refit": {p: value(c, p) for p in DELIVERY}}, o) for c, o in history]
    out, notes = r2.next_values(delivery_hist)
    out["TP"], notes["TP"] = tp_next(history)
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
        figures = {p: r2.figure(o, p) for p in DELIVERY}
        figures["TP"] = [o["ratios"]["runs.batter"], o["ratios"]["boundary.batter"]]
        rows.append({"id": c["id"], "refit": {p: value(c, p) for p in ORDER}, "fitJ": o["periods"]["fit"]["J"],
                     "selectionJ": o["periods"]["selection"]["J"], "fitRatiosInside": o["periods"]["fit"]["ratioPasses"],
                     "selectionRatiosInside": o["periods"]["selection"]["ratioPasses"], "ratios": o["ratios"],
                     "figures": figures})
        i += 1
    if not rows:
        raise SystemExit("no candidates")
    jmin = min(r["fitJ"] for r in rows)
    c0_ratios = rows[0]["fitRatiosInside"]
    for r in rows:
        r["eligible"] = r["fitJ"] <= ELIGIBLE_J_FACTOR * jmin and r["fitRatiosInside"] >= c0_ratios
    eligible = [r for r in rows if r["eligible"]]
    chosen = sorted(eligible, key=lambda r: (r["selectionJ"], r["fitJ"], rows.index(r)))[0]
    res = {"version": "LC_STAGE_C_T20_04_R3_REFIT_CHOICE_V1", "researchOnly": True,
           "rule": "eligible: fit J at most 1.5 x the smallest fit J, and at least as many fit-period ratios inside as c0; "
                   "chosen: smallest selection J (ties: smaller fit J, then earlier candidate)",
           "smallestFitJ": jmin, "bound": ELIGIBLE_J_FACTOR * jmin, "c0FitRatiosInside": c0_ratios,
           "chosen": chosen["id"], "chosenRefit": chosen["refit"], "candidates": rows}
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
