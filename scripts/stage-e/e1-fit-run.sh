#!/usr/bin/env bash
# Stage E research slice E1: run the registered fit (E1_RED_BALL_CALIBRATION.md Part A) mechanically.
# Research only. e0, then e1 to e8 at most, each 200 matches on the fitting seeds (corpus repeats 20 and 21), the
# tactical captain on both sides, two jobs at a time. Stops early by A7. Never reads the holdout.
#
#   bash scripts/stage-e/e1-fit-run.sh <data-dir> <fit-dir>
# <data-dir> holds real-train.json and real-validation.json (outside the repository); <fit-dir> receives the parameter
# and pack files (docs/pavilion/stage-e/fit) and the step outputs; game records go to <data-dir>/fit/<candidate>/.
set -euo pipefail
data="$1"; fit="$2"
mkdir -p "$fit/steps" "$data/fit"
run() { # candidate
  node --import tsx scripts/stage-e/e1-candidate.ts "$fit/$1-params.json" "$fit/$1-pack.json"
  bash scripts/stage-e/e1-run-game.sh "$data/fit/$1" 200 20 --model="$fit/$1-pack.json"
}
pairs=()
if [ ! -f "$data/fit/e0/records.json" ]; then
  node --import tsx -e 'import { c0Params } from "./scripts/stage-e/e1-candidate.ts"; process.stdout.write(JSON.stringify(c0Params(), null, 1) + "\n");' > "$fit/e0-params.json"
  run e0
fi
pairs+=("$fit/e0-params.json:$data/fit/e0/records.json")
for i in 1 2 3 4 5 6 7 8; do
  prev="e$((i - 1))"
  if node --import tsx scripts/stage-e/e1-fit.ts objective "$data/real-train.json" "$data/real-validation.json" "$data/fit/$prev/records.json" > "$fit/steps/$prev-objective.json"; then :; fi
  if grep -q '"allTargetsWithin2_5pct": true' "$fit/steps/$prev-objective.json"; then echo "STOP: $prev has every target within 2.5%"; break; fi
  if [ ! -f "$data/fit/e$i/records.json" ]; then
    node --import tsx scripts/stage-e/e1-fit.ts step "$data/real-train.json" "$fit/e$i-params.json" "e$i" "${pairs[@]}" > "$fit/steps/e$i-step.json"
    if node --import tsx -e "const fs=require('node:fs');const a=JSON.parse(fs.readFileSync('$fit/e$i-params.json','utf8'));const s=JSON.parse(fs.readFileSync('$fit/steps/e$i-step.json','utf8'));const b=JSON.parse(fs.readFileSync('$fit/'+s.base+'-params.json','utf8'));const strip=(x)=>{const{candidate,note,...r}=x;return JSON.stringify(r)};process.exit(strip(a)===strip(b)?0:1)"; then
      echo "STOP: e$i changes no value"; rm "$fit/e$i-params.json"; break
    fi
    run "e$i"
  fi
  pairs+=("$fit/e$i-params.json:$data/fit/e$i/records.json")
  if [ "$i" -eq 8 ]; then node --import tsx scripts/stage-e/e1-fit.ts objective "$data/real-train.json" "$data/real-validation.json" "$data/fit/e8/records.json" > "$fit/steps/e8-objective.json"; fi
done
node --import tsx scripts/stage-e/e1-fit.ts choose "$data/real-train.json" "$data/real-validation.json" "${pairs[@]}" > "$fit/choice.json"
echo "FIT_DONE: $(grep '"chosen"' "$fit/choice.json")"
