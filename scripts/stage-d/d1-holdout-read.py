#!/usr/bin/env python3
"""calibrated-odi-01 release: the ONE read of the D1 one-day holdout (owner decisions of 1 December 2026, section 2, and
3 December 2026, section 3; docs/decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md).

The holdout is the 126 matches dated 2025-01-01 onward whose ids and dates d1-splits.json has listed since 1 December
2026; their innings were never read. This script reads them once, after the model is frozen and committed, and writes
one `OdiMatchRecord` per match with the same `match_record` fold as d1-real-extract.py. It refuses to run:
  * unless the archive and licence SHA-256 match the acquisition manifest and d1-splits.json;
  * unless --frozen-model-hash equals the committed calibrated-odi-01 model hash and --frozen-commit is given;
  * if its output file already exists (the read happens once; a second run would be a second look).
It checks that the matches it reads are exactly the committed holdout ids. Output stays OUTSIDE the repository.

  python3 -I scripts/stage-d/d1-holdout-read.py --archive /home/user/lcx-data/d1/odis_json.zip \
      --manifest /home/user/lcx-data/d1/acquisition.json --splits docs/pavilion/stage-d/d1-splits.json \
      --frozen-model-hash <hash> --frozen-commit <sha> --out /home/user/lcx-data/d1/real-holdout.json
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path, PurePosixPath
import zipfile

MODEL_HASH = "f2f9ac1088af1db786e7c641b3f2965ef83f5c8241a2126da04fa27f5d1157b8"


def load_extract():
    spec = importlib.util.spec_from_file_location("d1_real_extract", Path(__file__).with_name("d1-real-extract.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", type=Path, required=True)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--splits", type=Path, required=True)
    ap.add_argument("--frozen-model-hash", required=True)
    ap.add_argument("--frozen-commit", required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    if a.out.exists():
        raise SystemExit("HOLDOUT_ALREADY_READ: the output exists; the holdout is read once")
    if a.frozen_model_hash != MODEL_HASH:
        raise SystemExit("MODEL_NOT_FROZEN: the model hash is not the committed calibrated-odi-01 hash")
    extract = load_extract()
    manifest = json.loads(a.manifest.read_text())
    splits = json.loads(a.splits.read_text())
    archive_sha = extract.sha256_file(a.archive)
    if archive_sha != manifest["archiveSha256"] or archive_sha != splits["source"]["archiveSha256"]:
        raise SystemExit("ARCHIVE_SHA256_MISMATCH")
    z = zipfile.ZipFile(a.archive)
    licence_sha = hashlib.sha256(z.read("LICENSE.txt")).hexdigest()
    if licence_sha != manifest["licenseNoticeSha256"] or licence_sha != splits["source"]["licenceNoticeSha256"]:
        raise SystemExit("LICENCE_SHA256_MISMATCH")
    wanted = {r["matchId"]: r["date"] for r in splits["splits"]["holdout"]}
    records = []
    for name in sorted(n for n in z.namelist() if n.endswith(".json")):
        mid = PurePosixPath(name).stem
        if mid not in wanted:
            continue
        d = json.loads(z.read(name))
        if d["info"]["dates"][0] != wanted[mid] or extract.split_of(d["info"]["dates"][0]) != "holdout":
            raise SystemExit(f"HOLDOUT_ID_MISMATCH {mid}")
        records.append(extract.match_record(mid, d))
    if sorted(r["matchId"] for r in records) != sorted(wanted):
        raise SystemExit("HOLDOUT_SET_MISMATCH")
    records.sort(key=lambda r: (r["date"], r["matchId"]))
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps({"version": "LC_D1_ODI_REAL_RECORDS_V1", "split": "holdout", "archiveSha256": archive_sha,
                                 "readOnce": {"frozenModelHash": a.frozen_model_hash, "frozenCommit": a.frozen_commit},
                                 "records": records}) + "\n")
    counted = {"first": sum(1 for r in records if r["innings"] and r["innings"][0]["counted"]),
               "second": sum(1 for r in records if len(r["innings"]) == 2 and r["innings"][1]["counted"])}
    print(json.dumps({"matches": len(records), "countedInnings": counted}))


if __name__ == "__main__":
    main()
