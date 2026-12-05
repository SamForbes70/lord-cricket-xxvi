#!/usr/bin/env bash
# Stage E research slice E4: run the registered V4 tuning grid (E4_RED_BALL_ROUND_4.md Part A, A3 to A5) mechanically.
# Research only. Each grid point p1 to p6, and the V3 reference (E3's g4, reported only): 400 matches on the fresh
# tuning seeds (corpus repeats 30 to 33), candidate f6 (calibrated-red-ball-02), the captain on both sides; then the
# train-only objective and the choice. Never reads validation or the holdout. Resumable. One run at a time (two
# processes). E1_SERIAL_FLAG is passed through to e1-run-game.sh.
#
#   bash scripts/stage-e/e4-tune-run.sh <data-dir> <out-dir>
# <data-dir> holds real-train.json (outside the repository); records go to <data-dir>/tune/<p>/; <out-dir> receives
# choice.json (docs/pavilion/stage-e/tune-e4).
set -euo pipefail
data="$1"; out="$2"
pack=docs/pavilion/stage-e/fit-e2/f6-pack.json
mkdir -p "$out" "$data/tune"
pairs=()
for p in p1 p2 p3 p4 p5 p6 ref; do
  driver="captain-v4:$p"; [ "$p" = ref ] && driver="captain-v3:g4"
  [ -f "$data/tune/$p/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$data/tune/$p" 400 30 --model="$pack" --driver="$driver"
  pairs+=("$p:$data/tune/$p/records.json")
done
node --import tsx scripts/stage-e/e4-tune.ts choose "$data/real-train.json" "${pairs[@]}" > "$out/choice.json"
echo "TUNE_DONE: $(grep '"chosen"' "$out/choice.json")"
