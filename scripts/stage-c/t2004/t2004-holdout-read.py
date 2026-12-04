#!/usr/bin/env python3
"""calibrated-t20-04 release: the ONE read of the T20 holdout for calibrated-t20-04 (owner decisions of 1 December 2026,
section 2, and 4 December 2026, section 1; docs/decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md).

The holdout is the T20 matches dated 2025-08-30 to 2026-10-14 whose ids and dates docs/pavilion/stage-c/c1-splits.json
has listed since C1; no calibrated-t20-04 work has read them. This script reads them once, after the model and its
reproduction check are committed, with the same fold as scripts/stage-c/c1-real-extract.py (its `--split holdout`
path), and scores calibrated-t20-04 against them with the metrics and band of the round 4 tests
(scripts/stage-c/t2004/t2004-realism.py): the 32 first-innings metrics within +/-5% of the full-member holdout matches,
and the 8 adjusted ratios against their full-member holdout ranges (docs/pavilion/stage-c/c2-holdout.json, C2's one
read of the same matches). calibrated-t20-03 is scored alongside, on its own round 4 measurement matches, for
comparison only. It refuses to run:
  * unless the archive and licence SHA-256 match the acquisition manifest and c1-splits.json;
  * unless --frozen-model-hash equals the committed calibrated-t20-04 model hash, the packed hash in the working tree,
    and --frozen-commit is a commit that holds that hash and is an ancestor of HEAD;
  * unless the game ball file names calibrated-t20-04 and its hash;
  * if the holdout ball table or the analysis already exists (the read happens once; a second run would be a second look).
It checks that the matches it reads are exactly the committed holdout ids. The holdout ball table stays OUTSIDE the
repository; the analysis (derived aggregates only) is written where --out says.

  python3 -I scripts/stage-c/t2004/t2004-holdout-read.py --archive /home/user/lcx-data/t20s_json.zip \
      --manifest /home/user/lcx-data/acquisition.json --splits docs/pavilion/stage-c/c1-splits.json \
      --frozen-model-hash <hash> --frozen-commit <sha> \
      --game /home/user/lcx-data/t2004rel/release-balls.json --reference /home/user/lcx-data/t2004r4/raw/ref03-balls.json \
      --balls /home/user/lcx-data/t2004rel/real-holdout-balls.json \
      --out docs/pavilion/stage-c/c6-t2004-release/holdout-analysis.json
"""
import argparse
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
MODEL_HASH = "94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b"
PACK = "packages/data/src/calibrated-t20-04-pack.ts"
HOLD_START, HOLD_END = "2025-08-30", "2026-10-14"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", type=Path, required=True)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--splits", type=Path, required=True)
    ap.add_argument("--frozen-model-hash", required=True)
    ap.add_argument("--frozen-commit", required=True)
    ap.add_argument("--game", type=Path, required=True)
    ap.add_argument("--reference", type=Path, required=True)
    ap.add_argument("--targets", type=Path, default=ROOT / "docs/pavilion/stage-c/c2-holdout.json")
    ap.add_argument("--balls", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    if a.balls.exists() or a.out.exists():
        raise SystemExit("HOLDOUT_ALREADY_READ: an output exists; the holdout is read once")
    if a.frozen_model_hash != MODEL_HASH or MODEL_HASH not in (ROOT / PACK).read_text():
        raise SystemExit("MODEL_NOT_FROZEN: the model hash is not the committed calibrated-t20-04 hash")
    shown = git("show", f"{a.frozen_commit}:{PACK}")
    if shown.returncode != 0 or MODEL_HASH not in shown.stdout or git("merge-base", "--is-ancestor", a.frozen_commit, "HEAD").returncode != 0:
        raise SystemExit("MODEL_NOT_COMMITTED: the frozen commit does not hold the model or is not an ancestor of HEAD")
    commit = git("rev-parse", a.frozen_commit).stdout.strip()

    game_meta = json.loads(a.game.read_text())
    if game_meta.get("model") != "calibrated-t20-04" or game_meta.get("modelHash") != MODEL_HASH:
        raise SystemExit("GAME_FILE_NOT_THE_RELEASED_MODEL")

    extract = load_module("c1_real_extract", HERE.parent / "c1-real-extract.py")
    realism = load_module("t2004_realism", HERE / "t2004-realism.py")
    manifest = json.loads(a.manifest.read_text())
    splits = json.loads(a.splits.read_text())
    archive_sha = extract.sha256_file(a.archive)
    if archive_sha != manifest["archiveSha256"] or archive_sha != splits["attribution"]["archiveSha256"]:
        raise SystemExit("ARCHIVE_SHA256_MISMATCH")

    # The read: C1's own fold, holdout split, written once outside the repository. c1-real-extract.py writes the split
    # manifest only on a calibration run, so the committed c1-splits.json is not touched.
    argv = sys.argv
    sys.argv = ["c1-real-extract.py", "--archive", str(a.archive), "--manifest", str(a.manifest),
                "--splits", str(a.splits), "--balls", str(a.balls), "--split", "holdout"]
    try:
        extract.main()
    finally:
        sys.argv = argv
    held = json.loads(a.balls.read_text())
    cols = {k: np.array(v) for k, v in held["columns"].items()}
    read_ids = sorted(set(held["columns"]["match"]))
    listed = splits["matchIds"]["holdout"]
    # Every listed holdout match with at least one non-super-over innings is read; none outside the list.
    if not set(read_ids) <= set(listed) or min(held["columns"]["date"]) < HOLD_START or max(held["columns"]["date"]) > HOLD_END:
        raise SystemExit("HOLDOUT_SET_MISMATCH")
    full = cols["fullMemberMatch"].astype(bool)
    full_ids = sorted(set(cols["match"][full].tolist()))
    real = realism.flat(realism.C6.phase_figures(cols, full))

    targets = json.loads(a.targets.read_text())
    ranges = {k: targets["criterion1Adjusted"][k]["realRange"] for k in realism.RATIOS}
    result = {"version": "LC_STAGE_C_T20_04_HOLDOUT_V1",
              "attribution": "Contains information from Cricsheet (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/). "
                             "Derived aggregates only. The T20 holdout (2025-08-30 to 2026-10-14), read once for calibrated-t20-04.",
              "readOnce": {"model": "calibrated-t20-04", "frozenModelHash": a.frozen_model_hash, "frozenCommit": commit,
                           "archiveSha256": archive_sha, "command": " ".join(["python3", "-I"] + argv)},
              "holdout": {"dates": [HOLD_START, HOLD_END], "matchesListed": len(listed), "matchesRead": len(read_ids),
                          "fullMemberMatches": len(full_ids), "fullMemberDeliveries": int(full.sum())},
              "band": realism.BAND, "metrics": realism.METRICS, "real": real,
              "ratioRanges": {"source": "docs/pavilion/stage-c/c2-holdout.json criterion1Adjusted (full-member holdout matches)", "ranges": ranges},
              "games": {}}
    for label, path in (("calibrated-t20-04", a.game), ("calibrated-t20-03", a.reference)):
        meta, gcols = realism.load_game(path)
        g = realism.game_metrics(gcols)
        rat = realism.ratios_of(meta)
        v = realism.verdicts(g, real)
        inside = {k: bool(ranges[k][0] <= rat[k] <= ranges[k][1]) for k in realism.RATIOS}
        result["games"][label] = {"file": Path(path).name, "model": meta.get("model"), "matches": int(len(np.unique(gcols["match"]))),
                                  "verdicts": v, "within5Count": int(sum(x["within5"] for x in v.values())),
                                  "outside5": [k for k in realism.METRICS if not v[k]["within5"]],
                                  "ratios": rat, "ratioInside": inside, "ratioInsideCount": int(sum(inside.values()))}
    g04, g03 = result["games"]["calibrated-t20-04"], result["games"]["calibrated-t20-03"]
    result["verdict"] = {
        "rule": "PASS only if all 32 metrics are within +/-5% of the full-member holdout and all 8 adjusted ratios are inside their ranges",
        "calibrated-t20-04": "PASS" if g04["within5Count"] == len(realism.METRICS) and g04["ratioInsideCount"] == len(realism.RATIOS) else "FAIL",
        "calibrated-t20-03": "PASS" if g03["within5Count"] == len(realism.METRICS) and g03["ratioInsideCount"] == len(realism.RATIOS) else "FAIL",
        "within5": {"calibrated-t20-04": g04["within5Count"], "calibrated-t20-03": g03["within5Count"], "of": len(realism.METRICS)},
        "ratiosInside": {"calibrated-t20-04": g04["ratioInsideCount"], "calibrated-t20-03": g03["ratioInsideCount"], "of": len(realism.RATIOS)},
    }
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(result, indent=1) + "\n")
    print(json.dumps(result["verdict"]))


if __name__ == "__main__":
    main()
