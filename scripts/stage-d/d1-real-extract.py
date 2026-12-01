#!/usr/bin/env python3
"""Stage D research slice D1: men's ODI match records from a local Cricsheet `odis_json.zip`.

Research only. Reads the Cricsheet ODI archive (ODC-By 1.0, https://cricsheet.org/licensing/) and the acquisition
manifest written by scripts/stage-d/d1-acquire.py, checks both SHA-256 values, fixes the date splits BEFORE any
analysis, and writes:

  * a split manifest (match ids and dates per split, the cohort rule and the exclusion counts), small enough to commit;
  * one record per match (the `OdiMatchRecord` of scripts/stage-d/odi-metrics.ts) for the train and validation
    splits, kept OUTSIDE the repository (raw-derived data).

Cohort (docs/pavilion/stage-d/D1_ODI_CALIBRATION.md section 1):
  info.gender == "male", info.team_type == "international", info.match_type == "ODI", info.overs == 50,
  both teams among the 12 ICC full members (FULL_MEMBERS, the list of scripts/stage-c/c1-real-extract.py), and the
  first day on or after 2015-07-05, the first day of the current one-day playing conditions (two fielders outside the
  circle in overs 1 to 10, four in overs 11 to 40, five in overs 41 to 50), which are the game's own one-day field
  limits (packages/simulation/src/odi-match.ts validateODIField).

Splits by date (fresh; no earlier holdout is involved, since every earlier one was T20):
  train       2015-07-05 to 2022-12-31   fitting
  validation  2023-01-01 to 2024-12-31   model choice and reported out-of-sample check
  holdout     2025-01-01 onward          ids and dates recorded only; innings NOT read; reserved for one later,
                                         owner-approved final check

Innings counted (`counted`): a first innings when it ended all out or after 50 overs (298 legal balls or more, to allow for the
few miscounted overs Cricsheet records); a second innings when
the match was not shortened (the target is for 50 overs, no D/L or DLS method, not a no result) and the first innings
was counted. Super-over innings are dropped. Retired hurt and retired not out are not wickets.

Run with an isolated interpreter (the archive is untrusted input):
  python3 -I scripts/stage-d/d1-real-extract.py --archive /home/user/lcx-data/d1/odis_json.zip \
      --manifest /home/user/lcx-data/d1/acquisition.json --splits docs/pavilion/stage-d/d1-splits.json \
      --out-dir /home/user/lcx-data/d1
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import zipfile

COHORT_START = "2015-07-05"
TRAIN_END = "2022-12-31"
VALIDATION_END = "2024-12-31"
NOT_DISMISSAL = {"retired hurt", "retired not out"}
FULL_MEMBERS = {"Afghanistan", "Australia", "Bangladesh", "England", "India", "Ireland", "New Zealand",
                "Pakistan", "South Africa", "Sri Lanka", "West Indies", "Zimbabwe"}
EMPTY_PHASE = ("balls", "legal", "runs", "batRuns", "wkts", "dots", "ones", "twos", "threes", "fours", "sixes",
               "wides", "noBalls", "byes", "legByes")


def split_of(date: str) -> str:
    if date < COHORT_START:
        return "before"
    if date <= TRAIN_END:
        return "train"
    if date <= VALIDATION_END:
        return "validation"
    return "holdout"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def phase_index(legal_before: int) -> int:
    return 0 if legal_before < 60 else 1 if legal_before < 240 else 2


def empty_innings(batting: str, bowling: str, target):
    return {"battingTeam": batting, "bowlingTeam": bowling, "runs": 0, "wickets": 0, "legalBalls": 0, "allOut": False,
            "target": target, "counted": False, "phases": [{k: 0 for k in EMPTY_PHASE} for _ in range(3)], "fow": [],
            "dismissals": {"caught": 0, "bowled": 0, "lbw": 0, "runOut": 0, "stumped": 0, "other": 0}}


def add_ball(inn, dl) -> None:
    """The same fold as addBall in scripts/stage-d/odi-metrics.ts."""
    ex = dl.get("extras", {})
    wides, noballs = ex.get("wides", 0), ex.get("noballs", 0)
    byes, legbyes, pens = ex.get("byes", 0), ex.get("legbyes", 0), ex.get("penalty", 0)
    bat = dl["runs"]["batter"]
    runs = dl["runs"]["total"]
    legal = wides == 0 and noballs == 0
    boundary = "NONE"
    if bat in (4, 6) and not dl["runs"].get("non_boundary", False):
        boundary = "FOUR" if bat == 4 else "SIX"
    p = inn["phases"][phase_index(inn["legalBalls"])]
    p["balls"] += 1
    p["runs"] += runs
    p["batRuns"] += bat
    p["wides"] += wides
    p["noBalls"] += noballs
    p["byes"] += byes
    p["legByes"] += legbyes
    inn["runs"] += runs
    if legal:
        p["legal"] += 1
        inn["legalBalls"] += 1
        if runs == 0:
            p["dots"] += 1
        if boundary == "FOUR":
            p["fours"] += 1
        elif boundary == "SIX":
            p["sixes"] += 1
        elif bat == 1:
            p["ones"] += 1
        elif bat == 2:
            p["twos"] += 1
        elif bat == 3:
            p["threes"] += 1
    for w in dl.get("wickets", []):
        kind = w["kind"]
        if kind in NOT_DISMISSAL:
            continue
        p["wkts"] += 1
        inn["wickets"] += 1
        inn["fow"].append(inn["legalBalls"])
        d = inn["dismissals"]
        if kind in ("caught", "caught and bowled"):
            d["caught"] += 1
        elif kind == "bowled":
            d["bowled"] += 1
        elif kind == "lbw":
            d["lbw"] += 1
        elif kind == "run out":
            d["runOut"] += 1
        elif kind == "stumped":
            d["stumped"] += 1
        else:
            d["other"] += 1
    if runs != dl["runs"]["batter"] + dl["runs"]["extras"]:
        raise ValueError("RUNS_TOTAL_MISMATCH")


def match_record(mid: str, d) -> dict:
    info = d["info"]
    teams = info["teams"]
    outcome = info.get("outcome", {})
    innings = [inn for inn in d.get("innings", []) if not inn.get("super_over")]
    result = "NO_RESULT"
    winner = None
    if "winner" in outcome:
        result, winner = "WIN", outcome["winner"]
    elif outcome.get("result") == "tie":
        result = "TIE"
    shortened = "method" in outcome or outcome.get("result") == "no result"
    recs = []
    for ii, inn in enumerate(innings[:2]):
        batting = inn["team"]
        bowling = teams[1] if batting == teams[0] else teams[0]
        tgt = inn.get("target")
        if tgt is not None and tgt.get("overs", 50) != 50:
            shortened = True
        rec = empty_innings(batting, bowling, tgt.get("runs") if tgt else None)
        for over in inn.get("overs", []):
            for dl in over["deliveries"]:
                add_ball(rec, dl)
        rec["allOut"] = rec["wickets"] >= 10
        recs.append(rec)
    if recs:
        # 298: Cricsheet records a few miscounted overs (an over of five legal balls), so a full 50 overs can show 298 or 299.
        recs[0]["counted"] = recs[0]["allOut"] or recs[0]["legalBalls"] >= 298
    if len(recs) == 2:
        recs[1]["counted"] = recs[0]["counted"] and not shortened
    return {"matchId": mid, "date": info["dates"][0], "teams": teams, "result": result, "winner": winner,
            "innings": recs}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", type=Path, required=True)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--splits", type=Path, required=True)
    ap.add_argument("--out-dir", type=Path, required=True)
    a = ap.parse_args()
    manifest = json.loads(a.manifest.read_text())
    archive_sha = sha256_file(a.archive)
    if archive_sha != manifest["archiveSha256"]:
        raise SystemExit("ARCHIVE_SHA256_MISMATCH")
    z = zipfile.ZipFile(a.archive)
    licence_sha = hashlib.sha256(z.read("LICENSE.txt")).hexdigest()
    if licence_sha != manifest["licenseNoticeSha256"]:
        raise SystemExit("LICENCE_SHA256_MISMATCH")

    splits = {k: [] for k in ("train", "validation", "holdout")}
    records = {"train": [], "validation": []}
    excluded = {"notMale": 0, "notInternational": 0, "notODI": 0, "notFiftyOvers": 0, "notBothFullMembers": 0,
                "beforeCohortStart": 0}
    for name in sorted(n for n in z.namelist() if n.endswith(".json")):
        d = json.loads(z.read(name))
        info = d["info"]
        if info.get("gender") != "male":
            excluded["notMale"] += 1
            continue
        if info.get("team_type") != "international":
            excluded["notInternational"] += 1
            continue
        if info.get("match_type") != "ODI":
            excluded["notODI"] += 1
            continue
        if info.get("overs") != 50:
            excluded["notFiftyOvers"] += 1
            continue
        if not all(t in FULL_MEMBERS for t in info.get("teams", [])):
            excluded["notBothFullMembers"] += 1
            continue
        date = info["dates"][0]
        s = split_of(date)
        if s == "before":
            excluded["beforeCohortStart"] += 1
            continue
        mid = PurePosixPath(name).stem
        splits[s].append({"matchId": mid, "date": date})
        if s == "holdout":
            continue  # the holdout's innings are never read
        records[s].append(match_record(mid, d))

    for s in splits:
        splits[s].sort(key=lambda r: (r["date"], r["matchId"]))
    attribution = ("Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data "
                   "Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only match identifiers "
                   "and dates are listed; no raw Cricsheet file is included.")
    out = {
        "version": "LC_D1_ODI_SPLITS_V1",
        "source": {"dataset": "Cricsheet odis_json.zip", "sourceURL": manifest["sourceURL"], "licence": "ODC-By-1.0",
                   "archiveSha256": archive_sha, "licenceNoticeSha256": licence_sha,
                   "retrievedAtUTC": manifest["retrievedAtUTC"], "jsonMemberCount": manifest["jsonMemberCount"]},
        "attribution": attribution,
        "cohort": {"gender": "male", "teamType": "international", "matchType": "ODI", "overs": 50,
                   "fullMembers": sorted(FULL_MEMBERS), "firstDateOnOrAfter": COHORT_START},
        "splitRule": {"train": f"{COHORT_START} to {TRAIN_END}", "validation": f"2023-01-01 to {VALIDATION_END}",
                      "holdout": "2025-01-01 onward: ids and dates only, innings not read"},
        "excluded": excluded,
        "counts": {k: len(v) for k, v in splits.items()},
        "countedInnings": {s: {"first": sum(1 for r in records[s] if r["innings"] and r["innings"][0]["counted"]),
                               "second": sum(1 for r in records[s] if len(r["innings"]) == 2 and r["innings"][1]["counted"])}
                           for s in records},
        "splits": splits,
    }
    a.splits.parent.mkdir(parents=True, exist_ok=True)
    a.splits.write_text(json.dumps(out, indent=1) + "\n")
    a.out_dir.mkdir(parents=True, exist_ok=True)
    for s, recs in records.items():
        (a.out_dir / f"real-{s}.json").write_text(json.dumps({"version": "LC_D1_ODI_REAL_RECORDS_V1", "split": s,
                                                               "archiveSha256": archive_sha, "records": recs}) + "\n")
    print(json.dumps({k: out[k] for k in ("counts", "countedInnings", "excluded")}, indent=1))


if __name__ == "__main__":
    main()
