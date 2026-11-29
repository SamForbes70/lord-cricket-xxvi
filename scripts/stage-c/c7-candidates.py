#!/usr/bin/env python3
"""Stage C C7: the candidate values of the powerplay top-level slog term, side by side (research only).

For each candidate: the forced aggression-4 file (scripts/stage-c/c4-delivery-balls.ts --aggression=4, 200 matches) and
the tactical-validation "aggression-all-out" file (200 matches). Levels 2 and 3 come from calibrated-t20-01's forced files,
which calibrated-t20-03 reproduces exactly (the term acts only above aggression 3). Powerplay steps use the definitions of
scripts/stage-c/c7-aggression-steps.py (point values only).

  python3 -I scripts/stage-c/c7-candidates.py --level2 <f-2.json> --level3 <f-3.json> \
      --candidate <bp> <f4.json> <tv.json> [--candidate ...] --out <out.json>
"""
import argparse
import json
from pathlib import Path


def pp(path, level):
    d = json.loads(Path(path).read_text())
    assert d.get("forcedAggression") == level
    c = d["columns"]
    legal = runs = wk = 0
    for n in range(len(c["match"])):
        if c["inn"][n] != 0 or c["aggression"][n] != level or c["legalBefore"][n] >= 36:
            continue
        legal += c["legality"][n] == "LEGAL"
        runs += c["batRuns"][n] + c["extras"][n]
        wk += c["outKind"][n] != ""
    return {"legalBalls": legal, "runsPerBall": runs / legal, "wicketsPerBall": wk / legal}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--level2", required=True)
    ap.add_argument("--level3", required=True)
    ap.add_argument("--candidate", nargs=3, action="append", required=True, metavar=("BP", "F4", "TV"))
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    l2, l3 = pp(a.level2, 2), pp(a.level3, 3)
    rows = []
    for bp, f4, tv in a.candidate:
        l4 = pp(f4, 4)
        r = next(x for x in json.loads(Path(tv).read_text())["results"] if x["experiment"] == "aggression-all-out")
        step = lambda lo: (l4["wicketsPerBall"] - lo["wicketsPerBall"]) / (l4["runsPerBall"] - lo["runsPerBall"])
        rows.append({"powerplayBp": int(bp), "powerplayLevel4": {"runsPerOver": 6 * l4["runsPerBall"], "wicketsPer100": 100 * l4["wicketsPerBall"],
                     "legalBalls": l4["legalBalls"]}, "powerplayStep2to4": step(l2), "powerplayStep3to4": step(l3),
                     "allOut": {k: r[k] for k in ("goodWins", "poorWins", "tiesOrNoResult", "goodWinPercentOfDecided", "goodWinPercent95",
                                                   "meanRunDifference", "meanRunDifference95")}})
    out = {"version": "LC_STAGE_C_C7_CANDIDATES_V1", "researchOnly": True,
           "powerplayLevel2": {"runsPerOver": 6 * l2["runsPerBall"], "wicketsPer100": 100 * l2["wicketsPerBall"]},
           "powerplayLevel3": {"runsPerOver": 6 * l3["runsPerBall"], "wicketsPer100": 100 * l3["wicketsPerBall"]},
           "candidates": rows}
    Path(a.out).write_text(json.dumps(out, indent=2) + "\n")
    for r in rows:
        print(r["powerplayBp"], round(r["powerplayStep2to4"], 3), round(r["powerplayStep3to4"], 3), r["allOut"]["goodWinPercentOfDecided"], r["allOut"]["goodWinPercent95"])


if __name__ == "__main__":
    main()
