#!/usr/bin/env python3
"""Stage E research slice E1: men's Test match records from a local Cricsheet `tests_json.zip`.

Research only. Reads the Cricsheet Test archive (ODC-By 1.0, https://cricsheet.org/licensing/) and the acquisition
manifest written by scripts/stage-e/e1-acquire.py, checks both SHA-256 values, fixes the date splits BEFORE any
analysis, and writes:

  * a split manifest (match ids and dates per split, the cohort rule and the exclusion counts), small enough to commit;
  * one record per match (the `RedMatchRecord` of scripts/stage-e/red-ball-metrics.ts) for the train and validation
    splits, kept OUTSIDE the repository (raw-derived data).

Cohort (docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md section 1), the red-ball equivalent of owner decision B1:
  info.gender == "male", info.team_type == "international", info.match_type == "Test", both teams among the 12 ICC
  full members (FULL_MEMBERS, the list of scripts/stage-d/d1-real-extract.py), the first day on or after 2009-11-24
  (the first Test played under the ICC's standard review-system playing condition), and not one of the four-day
  Tests in FOUR_DAY_TESTS (the game plays five-day matches only).

Splits by date (fresh; no earlier holdout is involved, since every earlier one was T20 or one-day):
  train       2009-11-24 to 2020-12-31   fitting
  validation  2021-01-01 to 2023-12-31   model choice and reported out-of-sample check
  holdout     2024-01-01 onward          ids and dates recorded only; innings NOT read; reserved for the one read at
                                         release (owner decisions of 1 December 2026, section 2, and B4)

Innings: each innings's end is ALL_OUT (10 wickets, or fewer with the rest of the side absent hurt), DECLARED,
TARGET_REACHED (the last innings of a match won by wickets) or MATCH_ENDED. Retired hurt and retired not out are not
wickets. Innings-level penalty runs (`penalty_runs`, pre and post) are added to the innings total. The fourth
innings's target is the defending side's aggregate minus the chasing side's earlier innings, plus one.

Run with an isolated interpreter (the archive is untrusted input):
  python3 -I scripts/stage-e/e1-real-extract.py --archive /home/user/lcx-data/e1/tests_json.zip \
      --manifest /home/user/lcx-data/e1/acquisition.json --splits docs/pavilion/stage-e/e1-splits.json \
      --out-dir /home/user/lcx-data/e1
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import zipfile

COHORT_START = "2009-11-24"
TRAIN_END = "2020-12-31"
VALIDATION_END = "2023-12-31"
NOT_DISMISSAL = {"retired hurt", "retired not out"}
FULL_MEMBERS = {"Afghanistan", "Australia", "Bangladesh", "England", "India", "Ireland", "New Zealand",
                "Pakistan", "South Africa", "Sri Lanka", "West Indies", "Zimbabwe"}
# Tests scheduled for four days, by Cricsheet id (South Africa v Zimbabwe, Port Elizabeth, December 2017; England v
# Ireland, Lord's, July 2019 and June 2023; Ireland v Zimbabwe, Belfast, July 2024; England v Zimbabwe, Trent Bridge,
# May 2025). Found from public fixture records and the archive's ids, dates and teams only: no innings is read to find
# them. The last two fall in the holdout period, so they are left out of the holdout id list as well.
FOUR_DAY_TESTS = {"1122310", "1152839", "1336127", "1431085", "1392691"}
EMPTY_PHASE = ("balls", "legal", "runs", "batRuns", "wkts", "dots", "ones", "twos", "threes", "fours", "sixes",
               "wides", "noBalls", "byes", "legByes", "caught", "bowledLbw", "bowled", "lbw")


class HoldoutRefused(Exception):
    """Raised if anything asks this script to read a holdout match's innings."""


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
    return 0 if legal_before < 120 else 1 if legal_before < 480 else 2


def empty_innings(batting: str, bowling: str, target):
    return {"battingTeam": batting, "bowlingTeam": bowling, "runs": 0, "wickets": 0, "legalBalls": 0,
            "end": "MATCH_ENDED", "target": target, "phases": [{k: 0 for k in EMPTY_PHASE} for _ in range(3)],
            "fow": [], "dismissals": {"caught": 0, "bowled": 0, "lbw": 0, "runOut": 0, "stumped": 0, "other": 0}}


def add_ball(inn, dl) -> None:
    """The same fold as addBall in scripts/stage-e/red-ball-metrics.ts."""
    ex = dl.get("extras", {})
    wides, noballs = ex.get("wides", 0), ex.get("noballs", 0)
    byes, legbyes = ex.get("byes", 0), ex.get("legbyes", 0)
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
            p["caught"] += 1
        elif kind == "bowled":
            d["bowled"] += 1
            p["bowledLbw"] += 1
            p["bowled"] += 1
        elif kind == "lbw":
            d["lbw"] += 1
            p["bowledLbw"] += 1
            p["lbw"] += 1
        elif kind == "run out":
            d["runOut"] += 1
        elif kind == "stumped":
            d["stumped"] += 1
        else:
            d["other"] += 1
    if runs != dl["runs"]["batter"] + dl["runs"]["extras"]:
        raise ValueError("RUNS_TOTAL_MISMATCH")


def match_record(mid: str, d, split: str) -> dict:
    if split == "holdout":
        raise HoldoutRefused(f"holdout match {mid} must not be read")
    info = d["info"]
    teams = info["teams"]
    outcome = info.get("outcome", {})
    innings = [inn for inn in d.get("innings", []) if not inn.get("super_over")]
    result, winner, win_by = "NO_RESULT", None, None
    if "winner" in outcome:
        result, winner = "WIN", outcome["winner"]
        by = outcome.get("by", {})
        win_by = "INNINGS" if "innings" in by else "RUNS" if "runs" in by else "WICKETS" if "wickets" in by else None
    elif outcome.get("result") == "tie":
        result = "TIE"
    elif outcome.get("result") == "draw":
        result = "DRAW"
    if not any(inn.get("overs") for inn in innings):
        result, winner, win_by = "NO_RESULT", None, None
    recs = []
    totals = {t: 0 for t in teams}
    for ii, inn in enumerate(innings[:4]):
        batting = inn["team"]
        bowling = teams[1] if batting == teams[0] else teams[0]
        target = max(1, totals[bowling] - totals[batting] + 1) if ii == 3 else None
        rec = empty_innings(batting, bowling, target)
        for over in inn.get("overs", []):
            for dl in over["deliveries"]:
                add_ball(rec, dl)
        pen = inn.get("penalty_runs", {})
        rec["runs"] += pen.get("pre", 0) + pen.get("post", 0)
        absent = len(inn.get("absent_hurt", []))
        last = ii == len(innings[:4]) - 1
        if rec["wickets"] >= 10 or (absent and rec["wickets"] + absent >= 10):
            rec["end"] = "ALL_OUT"
        elif inn.get("declared"):
            rec["end"] = "DECLARED"
        elif last and result == "WIN" and win_by == "WICKETS" and winner == batting:
            rec["end"] = "TARGET_REACHED"
        else:
            rec["end"] = "MATCH_ENDED"
        totals[batting] += rec["runs"]
        recs.append(rec)
    return {"matchId": mid, "date": info["dates"][0], "teams": teams, "result": result, "winner": winner,
            "winBy": win_by, "innings": recs}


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
    excluded = {"notMale": 0, "notInternational": 0, "notTest": 0, "notBothFullMembers": 0,
                "beforeCohortStart": 0, "fourDayTest": 0}
    for name in sorted(n for n in z.namelist() if n.endswith(".json")):
        d = json.loads(z.read(name))
        info = d["info"]
        if info.get("gender") != "male":
            excluded["notMale"] += 1
            continue
        if info.get("team_type") != "international":
            excluded["notInternational"] += 1
            continue
        if info.get("match_type") != "Test":
            excluded["notTest"] += 1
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
        if mid in FOUR_DAY_TESTS:
            excluded["fourDayTest"] += 1
            continue
        splits[s].append({"matchId": mid, "date": date})
        if s == "holdout":
            continue  # the holdout's innings are never read
        records[s].append(match_record(mid, d, s))

    for s in splits:
        splits[s].sort(key=lambda r: (r["date"], r["matchId"]))
    attribution = ("Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data "
                   "Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only match identifiers "
                   "and dates are listed; no raw Cricsheet file is included.")
    out = {
        "version": "LC_E1_TEST_SPLITS_V1",
        "source": {"dataset": "Cricsheet tests_json.zip", "sourceURL": manifest["sourceURL"], "licence": "ODC-By-1.0",
                   "archiveSha256": archive_sha, "licenceNoticeSha256": licence_sha,
                   "retrievedAtUTC": manifest["retrievedAtUTC"], "jsonMemberCount": manifest["jsonMemberCount"]},
        "attribution": attribution,
        "cohort": {"gender": "male", "teamType": "international", "matchType": "Test",
                   "fullMembers": sorted(FULL_MEMBERS), "firstDateOnOrAfter": COHORT_START,
                   "fourDayTestsExcluded": sorted(FOUR_DAY_TESTS)},
        "splitRule": {"train": f"{COHORT_START} to {TRAIN_END}", "validation": f"2021-01-01 to {VALIDATION_END}",
                      "holdout": "2024-01-01 onward: ids and dates only, innings not read"},
        "excluded": excluded,
        "counts": {k: len(v) for k, v in splits.items()},
        "playedMatches": {s: sum(1 for r in records[s] if r["result"] != "NO_RESULT") for s in records},
        "splits": splits,
    }
    a.splits.parent.mkdir(parents=True, exist_ok=True)
    a.splits.write_text(json.dumps(out, indent=1) + "\n")
    a.out_dir.mkdir(parents=True, exist_ok=True)
    for s, recs in records.items():
        (a.out_dir / f"real-{s}.json").write_text(json.dumps({"version": "LC_E1_TEST_REAL_RECORDS_V1", "split": s,
                                                               "archiveSha256": archive_sha, "records": recs}) + "\n")
    print(json.dumps({k: out[k] for k in ("counts", "playedMatches", "excluded")}, indent=1))


if __name__ == "__main__":
    main()
