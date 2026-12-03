#!/usr/bin/env python3
"""Stage C research, candidate calibrated-t20-04: realism within +/-5% of the real T20 cohort, and the field measurements
(docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md sections 5 and 6). RESEARCH ONLY.

Reads ball files written by scripts/stage-c/t2004/t2004-measure.ts --balls (the c1-game-balls column layout plus field
and length columns) and the calibration-split real table (dates to 2025-08-24; the holdout, 30 August 2025 onward, is
never read and a table that holds it is refused). Real and game figures come from one code path,
scripts/stage-c/c6-objective.py `phase_figures` (first innings, by phase), and the 8 adjusted ratios from
scripts/stage-c/c1-analyse.py `crossed_effects`, as c6-objective.py computes them.

  python3 -I scripts/stage-c/t2004/t2004-realism.py --real <calibration table> --reference <label>=<balls.json>
      --game <label>=<balls.json> [<label>=<balls.json> ...] [--targets docs/pavilion/stage-c/c5-real-adjusted.json]
      [--bootstrap 200] --out <json>

Per game file: the 32 metrics (10 figures x 3 phases, first-innings runs and wickets) against train (fit period, to
2023-08-31) and validation (selection period, 2023-09-01 to 2025-08-24), each with game / real - 1 and the +/-5%
verdict; the ratios and their range verdicts; and, against the reference, every metric within +/-5% under the
reference that leaves it (A1, A2), with the paired change and its 95% match-bootstrap interval (matches share ids
because they share seeds). Field figures are over both innings.
"""
import argparse
import importlib.util
import json
import math
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
STAGE_C = HERE.parent
FIT_END, CAL_END = "2023-08-31", "2025-08-24"
FIGURES = ("runsPerOver", "wicketsPer100", "dotPercent", "fourPercent", "sixPercent", "caughtPer100", "bowledPer100",
           "lbwPer100", "runOutPer100", "stumpedPer100")
PHASES = ("powerplay", "middle", "death")
METRICS = [f"{p}.{f}" for p in PHASES for f in FIGURES] + ["firstInningsRuns", "firstInningsWickets"]
RATIOS = [f"{n}.{w}" for n in ("runs", "boundary", "nonDot", "dismissal") for w in ("batter", "bowler")]
BAND = 0.05


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


C6 = load_module("c6_objective", STAGE_C / "c6-objective.py")
C1 = load_module("c1_analyse", STAGE_C / "c1-analyse.py")


def flat(fig):
    out = {f"{p}.{f}": fig[p][f] for p in PHASES for f in FIGURES}
    out["firstInningsRuns"] = fig["firstInningsRuns"]
    out["firstInningsWickets"] = fig["firstInningsWickets"]
    return out


def load_game(path):
    d = json.loads(Path(path).read_text())
    cols = {k: np.array(v) for k, v in d["columns"].items()}
    return d, cols


def game_metrics(cols, sel=None):
    sel = np.ones(len(cols["match"]), dtype=bool) if sel is None else sel
    return flat(C6.phase_figures(cols, sel))


def ratios_of(d):
    ratings = {p["playerId"]: p for p in d["players"]}
    t = C1.Table({k: list(v) for k, v in d["columns"].items() if k in ("match", "inn", "over", "batter", "nonStriker", "bowler", "pos", "nsPos",
                                                                    "batRuns", "wides", "noballs", "byes", "legbyes", "out", "outKind", "battingTeam")})
    ce = C1.crossed_effects(t, np.ones(len(t.m)), ratings)
    return {k: float(ce[k.split(".")[0]][k.split(".")[1]]["adjustedByRatingRatio"]) for k in RATIOS}


def match_index(cols):
    ids, inv = np.unique(cols["match"], return_inverse=True)
    return ids, inv


def bootstrap_diff(ref_cols, game_cols, keys, reps, seed=20261203):
    """95% match-bootstrap interval of game minus reference for each metric, resampling shared match ids."""
    ids = np.unique(ref_cols["match"])
    if not np.array_equal(ids, np.unique(game_cols["match"])):
        return {k: None for k in keys}
    rng = np.random.default_rng(seed)
    r_inv = np.searchsorted(ids, ref_cols["match"])
    g_inv = np.searchsorted(ids, game_cols["match"])
    r_order, g_order = np.argsort(r_inv, kind="stable"), np.argsort(g_inv, kind="stable")
    r_start = np.searchsorted(r_inv[r_order], np.arange(len(ids) + 1))
    g_start = np.searchsorted(g_inv[g_order], np.arange(len(ids) + 1))
    draws = {k: [] for k in keys}
    for _ in range(reps):
        pick = rng.integers(0, len(ids), len(ids))
        ri = np.concatenate([r_order[r_start[i]:r_start[i + 1]] for i in pick])
        gi = np.concatenate([g_order[g_start[i]:g_start[i + 1]] for i in pick])
        rs = {k: v[ri] for k, v in ref_cols.items()}
        gs = {k: v[gi] for k, v in game_cols.items()}
        # Resampled matches repeat ids; give each draw a distinct id so first-innings totals count each copy.
        rs["match"] = np.repeat(np.arange(len(pick)), np.diff(r_start)[pick])
        gs["match"] = np.repeat(np.arange(len(pick)), np.diff(g_start)[pick])
        rm, gm = game_metrics(rs), game_metrics(gs)
        for k in keys:
            draws[k].append(gm[k] - rm[k])
    return {k: [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))] for k, v in draws.items()}


def field_figures(cols):
    """Both innings: catches, run saving and boundaries, and the catcher's position against the shot."""
    legal = cols["legal"].astype(bool)
    traj, fo, kind = cols["trajectory"], cols["fieldOutcome"], cols["outKind"]
    n_legal = int(legal.sum())
    ground, aerial, edge = traj == "GROUND", traj == "AERIAL", traj == "EDGE"
    caught = kind == "caught"
    over = cols["over"]
    out = {
        "legalBalls": n_legal,
        "caughtPer100": 100 * float(caught.sum()) / n_legal,
        "caughtPer100ByPhase": {p: 100 * float((caught & (over >= lo) & (over < hi)).sum()) / max(1, int((legal & (over >= lo) & (over < hi)).sum()))
                                for p, lo, hi in (("powerplay", 0, 6), ("middle", 6, 15), ("death", 15, 20))},
        "aerialCatchesPer100Aerial": 100 * float((aerial & caught).sum()) / max(1, int(aerial.sum())),
        "aerialChancesPer100Aerial": 100 * float((aerial & np.isin(fo, ["CATCH", "DROP"])).sum()) / max(1, int(aerial.sum())),
        "aerialDropsPer100Aerial": 100 * float((aerial & (fo == "DROP")).sum()) / max(1, int(aerial.sum())),
        "edgeCatchesPer100Edge": 100 * float((edge & caught).sum()) / max(1, int(edge.sum())),
        "groundStoppedPercent": 100 * float((ground & (fo == "STOP")).sum()) / max(1, int(ground.sum())),
        "runsPerGroundShot": float(cols["batRuns"][ground].sum()) / max(1, int(ground.sum())),
        "runsPerAerialShot": float(cols["batRuns"][aerial].sum()) / max(1, int(aerial.sum())),
        "groundBoundaryPercent": 100 * float((ground & (cols["boundary"] != "NONE")).sum()) / max(1, int(ground.sum())),
        "aerialBoundaryPercent": 100 * float((aerial & (cols["boundary"] != "NONE")).sum()) / max(1, int(aerial.sum())),
        "fourPercentOfLegal": 100 * float((legal & (cols["boundary"] == "FOUR") & (cols["batRuns"] == 4)).sum()) / n_legal,
        "sixPercentOfLegal": 100 * float((legal & (cols["boundary"] == "SIX")).sum()) / n_legal,
        "runOutPer100": 100 * float((kind == "run out").sum()) / n_legal,
        "runsPerOverAll": 6 * float((cols["batRuns"] + cols["wides"] + cols["noballs"] + cols["byes"] + cols["legbyes"]).sum()) / n_legal,
        "wicketsPer100All": 100 * float((kind != "").sum()) / n_legal,
        "shotsPer100Legal": {"ground": 100 * float(ground.sum()) / n_legal, "aerial": 100 * float(aerial.sum()) / n_legal, "edge": 100 * float(edge.sum()) / n_legal},
    }
    geo = {}
    for hand in ("all", "R", "L"):
        sel = aerial & caught & (cols["catcherSlot"] != "KEEPER") & (cols["catcherSlot"] != "")
        if hand != "all":
            sel = sel & (cols["hand"] == hand)
        d = np.abs(cols["catcherTrueSector"][sel].astype(int) - cols["shotSector"][sel].astype(int)) % 8
        d = np.minimum(d, 8 - d)
        geo[hand] = {"catches": int(sel.sum()), "withinOneSectorPercent": 100 * float((d <= 1).mean()) if sel.sum() else None,
                     "oppositeSidePercent": 100 * float((d >= 3).mean()) if sel.sum() else None}
    out["catchGeometry"] = geo
    return out


def verdicts(game, real):
    res = {}
    for k in METRICS:
        r, g = real[k], game[k]
        gap = None if r == 0 else g / r - 1
        res[k] = {"game": round(g, 4), "real": round(r, 4), "gap": None if gap is None else round(gap, 4),
                  "within5": gap is not None and abs(gap) <= BAND}
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--real", type=Path, required=True)
    ap.add_argument("--reference", required=True)
    ap.add_argument("--game", nargs="+", required=True)
    ap.add_argument("--targets", type=Path, default=STAGE_C.parent.parent / "docs/pavilion/stage-c/c5-real-adjusted.json")
    ap.add_argument("--bootstrap", type=int, default=200)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()

    d = json.loads(a.real.read_text())
    if max(d["columns"]["date"]) > CAL_END:
        raise SystemExit("the calibration table must not contain holdout matches")
    rc = {k: np.array(v) for k, v in d["columns"].items()}
    full = rc["fullMemberMatch"].astype(bool)
    real = {"train": flat(C6.phase_figures(rc, full & (rc["date"] <= FIT_END))),
            "validation": flat(C6.phase_figures(rc, full & (rc["date"] > FIT_END) & (rc["date"] <= CAL_END)))}
    targets = json.loads(a.targets.read_text())
    ranges = {"train": {k: targets["fit"]["criterion1Adjusted"]["calibrated-t20-01"][k]["realRange"] for k in RATIOS},
              "validation": {k: targets["selection"]["criterion1Adjusted"]["calibrated-t20-01"][k]["realRange"] for k in RATIOS}}

    ref_label, ref_path = a.reference.split("=", 1)
    entries = [(ref_label, ref_path)] + [tuple(g.split("=", 1)) for g in a.game]
    out = {"version": "LC_STAGE_C_T20_04_REALISM_V1", "researchOnly": True,
           "attribution": "Contains information from Cricsheet (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/). "
                          "Derived aggregates only. Calibration split only (train to 2023-08-31, validation 2023-09-01 to 2025-08-24); the holdout is not read.",
           "band": BAND, "reference": ref_label, "metrics": METRICS, "real": real, "ratioRanges": ranges, "games": {}}
    loaded = {}
    for label, path in entries:
        meta, cols = load_game(path)
        loaded[label] = cols
        g = game_metrics(cols)
        rat = ratios_of(meta)
        entry = {"file": path, "model": meta.get("model"), "candidate": meta.get("candidate"), "matches": int(len(np.unique(cols["match"]))),
                 "metrics": g, "ratios": rat, "field": field_figures(cols), "splits": {}}
        for split in ("train", "validation"):
            v = verdicts(g, real[split])
            inside = {k: bool(ranges[split][k][0] <= rat[k] <= ranges[split][k][1]) for k in RATIOS}
            entry["splits"][split] = {"verdicts": v, "within5Count": int(sum(x["within5"] for x in v.values())),
                                      "ratioInside": inside, "ratioInsideCount": int(sum(inside.values()))}
        out["games"][label] = entry
    ref = out["games"][ref_label]
    for label, _ in entries[1:]:
        g = out["games"][label]
        cmp = {}
        lost_keys = set()
        for split in ("train", "validation"):
            rv, gv = ref["splits"][split]["verdicts"], g["splits"][split]["verdicts"]
            lost = [k for k in METRICS if rv[k]["within5"] and not gv[k]["within5"]]
            gained = [k for k in METRICS if gv[k]["within5"] and not rv[k]["within5"]]
            lost_keys.update(lost)
            cmp[split] = {"lost": lost, "gained": gained, "pass": len(lost) == 0,
                          "ratioInsideReference": ref["splits"][split]["ratioInsideCount"], "ratioInside": g["splits"][split]["ratioInsideCount"],
                          "ratioPass": g["splits"][split]["ratioInsideCount"] >= ref["splits"][split]["ratioInsideCount"]}
        keys = sorted(lost_keys | {"firstInningsRuns", "firstInningsWickets", "death.runsPerOver", "death.wicketsPer100", "powerplay.runsPerOver", "middle.runsPerOver"})
        ci = bootstrap_diff(loaded[ref_label], loaded[label], keys, a.bootstrap)
        cmp["pairedChange"] = {k: {"change": round(g["metrics"][k] - ref["metrics"][k], 4), "ci95": ci[k]} for k in keys}
        g["againstReference"] = cmp
    a.out.write_text(json.dumps(out, indent=1) + "\n")
    for label, _ in entries:
        g = out["games"][label]
        line = f"{label}: within 5% train {g['splits']['train']['within5Count']}/32 validation {g['splits']['validation']['within5Count']}/32; " \
               f"ratios inside train {g['splits']['train']['ratioInsideCount']}/8 validation {g['splits']['validation']['ratioInsideCount']}/8"
        if "againstReference" in g:
            ar = g["againstReference"]
            line += f"; lost train {ar['train']['lost']} validation {ar['validation']['lost']}"
        print(line)
        f = g["field"]
        print(f"   caught/100 {f['caughtPer100']:.2f} aerial catch% {f['aerialCatchesPer100Aerial']:.2f} ground stopped% {f['groundStoppedPercent']:.1f} "
              f"runs/ground {f['runsPerGroundShot']:.3f} four% {f['fourPercentOfLegal']:.2f} six% {f['sixPercentOfLegal']:.2f} "
              f"geometry {f['catchGeometry']['all']}")


if __name__ == "__main__":
    main()
