#!/usr/bin/env bash
# Stage E research slice E3: run the registered V3 tuning grid (E3_RED_BALL_ROUND_3.md Part A, A3 to A5) mechanically.
# Research only. Each grid point g1 to g8: 400 matches on the tuning seeds (corpus repeats 20 to 23), candidate f6
# (calibrated-red-ball-02), V3 on both sides; then the train-only objective and the choice. Never reads validation or
# the holdout. Resumable. E1_SERIAL_FLAG is passed through to e1-run-game.sh.
#
#   bash scripts/stage-e/e3-tune-run.sh <data-dir> <out-dir>
# <data-dir> holds real-train.json (outside the repository); records go to <data-dir>/tune/<g>/; <out-dir> receives
# the objective outputs and choice.json (docs/pavilion/stage-e/tune-e3).
set -euo pipefail
data="$1"; out="$2"
pack=docs/pavilion/stage-e/fit-e2/f6-pack.json
mkdir -p "$out" "$data/tune"
pairs=()
for g in g1 g2 g3 g4 g5 g6 g7 g8; do
  [ -f "$data/tune/$g/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$data/tune/$g" 400 20 --model="$pack" --driver="captain-v3:$g"
  node --import tsx scripts/stage-e/e3-tune.ts objective "$data/real-train.json" "$data/tune/$g/records.json" > "$out/$g-objective.json"
  pairs+=("$g:$data/tune/$g/records.json")
done
node --import tsx scripts/stage-e/e3-tune.ts choose "$data/real-train.json" "${pairs[@]}" > "$out/choice.json"
echo "TUNE_DONE: $(grep '"chosen"' "$out/choice.json")"
