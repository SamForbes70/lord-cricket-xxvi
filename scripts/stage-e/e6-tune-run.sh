#!/usr/bin/env bash
# Stage E research slice E6: run the registered V5 tuning grid (E6_RED_BALL_ROUND_6.md Part A, A3 to A5) mechanically.
# Research only. Each grid point q1 to q8: 400 matches on the fresh tuning seeds (corpus repeats 70 to 73), model f7
# (calibrated-red-ball-03, fit-e5/g1-pack.json, unchanged), V5 at that point on both sides; then the train-only
# objective and the choice. Never reads validation or the holdout. Resumable: each point runs in two parts of 200
# matches (repeats 70 and 71, then 72 and 73), each part two processes, one part at a time; a finished part or point is
# never re-run. E1_SERIAL_FLAG is passed through to e1-run-game.sh.
#
#   bash scripts/stage-e/e6-tune-run.sh <data-dir> <out-dir>
# <data-dir> holds real-train.json (outside the repository); records go to <data-dir>/tune/<q>/; <out-dir> receives
# choice.json (docs/pavilion/stage-e/tune-e6).
set -euo pipefail
data="$1"; out="$2"
pack=docs/pavilion/stage-e/fit-e5/g1-pack.json
case "$data$out" in *validation*|*holdout*) echo "HOLDOUT_REFUSED" >&2; exit 2;; esac
mkdir -p "$out" "$data/tune"
pairs=()
for q in q1 q2 q3 q4 q5 q6 q7 q8; do
  d="$data/tune/$q"
  if [ ! -f "$d/records.json" ]; then
    for r in 70 72; do
      [ -f "$d/part-$r/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$d/part-$r" 200 "$r" --model="$pack" --driver="captain-v5:$q"
    done
    node --import tsx scripts/stage-d/d1-merge.ts "$d/records.json" "$d/part-70/records.json" "$d/part-72/records.json"
    echo "POINT_${q}_DONE $(date -u +%FT%TZ)"
  fi
  pairs+=("$q:$d/records.json")
done
node --import tsx scripts/stage-e/e6-tune.ts choose "$data/real-train.json" "${pairs[@]}" > "$out/choice.json"
echo "TUNE_DONE: $(grep '"chosen"' "$out/choice.json")"
