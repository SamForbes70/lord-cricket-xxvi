#!/usr/bin/env python3
"""Stage C research, candidate calibrated-t20-04, round 4: the pre-registered joint refit of round 3's eight values (the
-03 coverage and run-value terms, and the skill component's timing and power on a four and a six) together with the
skill component's rotation on a dot, `runs["0"].ROTATION` (`ROT`), under field contract 02
(docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md section 3). RESEARCH ONLY.

Three commands, all mechanical (no value is set by hand):

  python3 -I scripts/stage-c/t2004/t2004-r4-fit.py step <fit-dir> <i>
      Reads c0.json .. c<i>.json (each { "id": "c<j>", "refit": { parameter: bp } }) and their objective files
      c0-objective.json .. c<i>-objective.json (scripts/stage-c/c6-objective.py --out), and writes c<i+1>.json by the
      fitting rule, or reports that the fit stops (a step that changes no value, or i + 1 above the maximum, c10).

  python3 -I scripts/stage-c/t2004/t2004-r4-fit.py choose <fit-dir> <out.json>
      Applies the choice rule (selection period; round 3's rule, unchanged) to every candidate and writes the choice.

  python3 -I scripts/stage-c/t2004/t2004-r4-fit.py selftest
      Checks the ROT rule on the fixed cases that tests/unit/stage-c-t2004-round4.test.ts checks in the TypeScript mirror
      (`rotationNext` in scripts/stage-c/t2004/t2004-r4-summary.ts).

The seven delivery values and TP follow round 3's rule (scripts/stage-c/t2004/t2004-r3-fit.py, which this script imports,
unchanged). ROT follows C6's rotation rule for -02 (scripts/stage-c/c6-fit-step.py, C6_REFIT.md section 1e): error
e = ln(batter non-dot / 1.2345), the middle of the fit-period range; ROT is changed only when the last candidate's batter
non-dot ratio is outside 1.212 to 1.257, or once two candidates c0..ci differ in ROT; slope: the secant between the last
candidate and the most recent earlier candidate with a different ROT value when it is below 0, otherwise -0.00001 a bp;
step -e / slope, at most 3,000 either way, rounded to the nearest 100 (halves away from zero, as rounds 2 and 3).

The objective files are the C6 objective (first innings, fit period to 2023-08-31 and selection period 2023-09-01 to
2025-08-24 of the calibration split; c6-objective.py refuses a table holding a later date). The holdout is never read.
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("t2004_r3_fit", HERE / "t2004-r3-fit.py")
r3 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(r3)
r2 = r3.r2

ROT_START = -13000  # -03's skill value, runs["0"].ROTATION
NONDOT_MID = 1.2345  # the middle of the fit-period range (C6)
NONDOT_RANGE = (1.212, 1.257)  # the fit-period range (C6)
ROT_DEFAULT_SLOPE = -0.00001  # C6's default, log units per bp
ROT_CAP = 3000
ORDER = r3.ORDER + ["ROT"]  # RING.0, DEEP.0, AGG.0, DEEP.4, AGG.4, DEEP.6, RING.4, TP, ROT
MAX_CANDIDATE = 10
ELIGIBLE_J_FACTOR = 1.5  # round 3's choice rule, unchanged


def load(fit_dir, i):
    return r3.load(fit_dir, i)


def value(c, p):
    if p == "ROT":
        return c["refit"].get("ROT", ROT_START)
    return r3.value(c, p)


def rot_error(nondot):
    return math.log(nondot / NONDOT_MID)


def rot_next(points):
    """points: [(ROT value, batter non-dot ratio)] for c0..ci. Returns (next ROT value, note). C6's rotation rule."""
    v, nd = points[-1]
    moved = len({p for p, _ in points}) > 1
    inside = NONDOT_RANGE[0] <= nd <= NONDOT_RANGE[1]
    if not moved and inside:
        return v, f"batter non-dot {nd:.4f} inside {NONDOT_RANGE[0]} to {NONDOT_RANGE[1]} and ROT never moved: unchanged"
    e = rot_error(nd)
    slope, source = ROT_DEFAULT_SLOPE, "default"
    for pv, pnd in reversed(points[:-1]):
        if pv != v:
            s = (e - rot_error(pnd)) / (v - pv)
            if s < 0:
                slope, source = s, f"secant against ROT {pv}"
            else:
                source = f"default (secant against ROT {pv} was {s:.8f})"
            break
    step = max(-ROT_CAP, min(ROT_CAP, -e / slope))
    st = r2.round_to(step, r2.ROUND)
    return v + st, f"batter non-dot {nd:.4f}; error {e:.5f}; slope {slope:.8f} ({source}); step {st}"


def next_values(history):
    out, notes = r3.next_values(history)
    out["ROT"], notes["ROT"] = rot_next([(value(c, "ROT"), o["ratios"]["nonDot.batter"]) for c, o in history])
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
        figures = {p: r2.figure(o, p) for p in r3.DELIVERY}
        figures["TP"] = [o["ratios"]["runs.batter"], o["ratios"]["boundary.batter"]]
        figures["ROT"] = [o["ratios"]["nonDot.batter"]]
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
    res = {"version": "LC_STAGE_C_T20_04_R4_REFIT_CHOICE_V1", "researchOnly": True,
           "rule": "eligible: fit J at most 1.5 x the smallest fit J, and at least as many fit-period ratios inside as c0; "
                   "chosen: smallest selection J (ties: smaller fit J, then earlier candidate)",
           "smallestFitJ": jmin, "bound": ELIGIBLE_J_FACTOR * jmin, "c0FitRatiosInside": c0_ratios,
           "chosen": chosen["id"], "chosenRefit": chosen["refit"], "candidates": rows}
    Path(out_path).write_text(json.dumps(res, indent=1) + "\n")
    for r in rows:
        print(f"{r['id']}: fit J {r['fitJ']:.1f} selection J {r['selectionJ']:.1f} ratios {r['fitRatiosInside']}/{r['selectionRatiosInside']} "
              f"eligible {r['eligible']} {r['refit']}")
    print(f"chosen {chosen['id']}")


# The fixed cases of the ROT rule, shared with tests/unit/stage-c-t2004-round4.test.ts: (points, expected next ROT).
SELFTEST = [
    ([(-13000, 1.248)], -13000),  # inside the range, never moved: unchanged
    ([(-13000, 1.248), (-13000, 1.232)], -13000),  # still inside, never moved: unchanged
    ([(-13000, 1.2300)], -13000),  # inside: unchanged
    ([(-13000, 1.191)], -16000),  # below: e = -0.03587, default slope, -3,587 capped at -3,000
    ([(-13000, 1.260)], -11000),  # above: e = +0.02045, default slope, +2,045 rounded to +2,000
    ([(-13000, 1.191), (-16000, 1.221)], -17300),  # moved: secant -0.00000829, step -1,326 rounded to -1,300
    ([(-13000, 1.191), (-16000, 1.240)], -15700),  # moved, now inside: still steps to the middle, +331 to +300
    ([(-13000, 1.191), (-16000, 1.180)], -19000),  # secant +0.00000309 (wrong sign): default slope, -4,515 capped
    ([(-13000, 1.2345), (-13000, 1.2345)], -13000),
]


def selftest():
    bad = 0
    for pts, want in SELFTEST:
        got, note = rot_next(pts)
        ok = got == want
        bad += not ok
        print(("ok  " if ok else "BAD ") + f"{pts} -> {got} (want {want}); {note}")
    if bad:
        raise SystemExit(f"{bad} selftest case(s) failed")
    print("SELFTEST PASS")


def main():
    if len(sys.argv) == 2 and sys.argv[1] == "selftest":
        selftest()
        return
    if len(sys.argv) != 4 or sys.argv[1] not in ("step", "choose"):
        raise SystemExit(__doc__)
    if sys.argv[1] == "step":
        step(Path(sys.argv[2]), int(sys.argv[3]))
    else:
        choose(Path(sys.argv[2]), sys.argv[3])


if __name__ == "__main__":
    main()
