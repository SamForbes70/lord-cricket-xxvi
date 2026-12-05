#!/usr/bin/env bash
# Stage E research slice E5: run the registered model refit (E5_RED_BALL_ROUND_5.md Part A, A5 to A8) mechanically.
# Research only. g0 (E2's f6 with every innings term 0), then g1 to g6 at most, each 400 matches on the fresh fitting
# seeds (corpus repeats 50 to 53), captain V4 at p5 on both sides. Stops early by A7. Then the train-only choice.
# Never reads validation or the holdout. Resumable. One run (two processes) at a time. E1_SERIAL_FLAG is passed through
# to e1-run-game.sh.
#
#   bash scripts/stage-e/e5-fit-run.sh <data-dir> <fit-dir>
# <data-dir> holds real-train.json (outside the repository); game records go to <data-dir>/fit/<candidate>/; <fit-dir>
# receives the parameter and pack files, the step outputs and choice.json (docs/pavilion/stage-e/fit-e5).
set -euo pipefail
data="$1"; fit="$2"
f6=docs/pavilion/stage-e/fit-e2/f6-params.json
train="$data/real-train.json"
mkdir -p "$fit/steps" "$data/fit"
run() { # candidate
  node --import tsx scripts/stage-e/e5-candidate.ts "$fit/$1-params.json" "$fit/$1-pack.json"
  bash scripts/stage-e/e1-run-game.sh "$data/fit/$1" 400 50 --model="$fit/$1-pack.json" --driver=captain-v4:p5
}
pairs=()
if [ ! -f "$data/fit/g0/records.json" ]; then
  node --import tsx -e "import { readFileSync } from 'node:fs'; import { g0Params } from './scripts/stage-e/e5-candidate.ts'; process.stdout.write(JSON.stringify(g0Params(JSON.parse(readFileSync('$f6', 'utf8'))), null, 1) + '\n');" > "$fit/g0-params.json"
  run g0
fi
pairs+=("$fit/g0-params.json:$data/fit/g0/records.json")
for i in 1 2 3 4 5 6; do
  prev="g$((i - 1))"
  node --import tsx scripts/stage-e/e5-fit.ts objective "$train" "$data/fit/$prev/records.json" > "$fit/steps/$prev-objective.json"
  if grep -q '"allTargetsWithin2_5pct": true' "$fit/steps/$prev-objective.json"; then echo "STOP: $prev has every target within 2.5%"; break; fi
  if [ ! -f "$data/fit/g$i/records.json" ]; then
    node --import tsx scripts/stage-e/e5-fit.ts step "$train" "$fit/g$i-params.json" "g$i" "${pairs[@]}" > "$fit/steps/g$i-step.json"
    if node --import tsx -e "const fs=require('node:fs');const a=JSON.parse(fs.readFileSync('$fit/g$i-params.json','utf8'));const s=JSON.parse(fs.readFileSync('$fit/steps/g$i-step.json','utf8'));const b=JSON.parse(fs.readFileSync('$fit/'+s.base+'-params.json','utf8'));process.exit(JSON.stringify(a.innings)===JSON.stringify(b.innings)?0:1)"; then
      echo "STOP: g$i changes no value"; rm "$fit/g$i-params.json"; break
    fi
    run "g$i"
  fi
  pairs+=("$fit/g$i-params.json:$data/fit/g$i/records.json")
  if [ "$i" -eq 6 ]; then node --import tsx scripts/stage-e/e5-fit.ts objective "$train" "$data/fit/g6/records.json" > "$fit/steps/g6-objective.json"; fi
done
node --import tsx scripts/stage-e/e5-fit.ts choose "$train" "${pairs[@]}" > "$fit/choice.json"
echo "FIT_DONE: $(grep '"chosen"' "$fit/choice.json")"
