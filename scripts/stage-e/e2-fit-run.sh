#!/usr/bin/env bash
# Stage E research slice E2: run the registered second red-ball fit (E2_RED_BALL_ROUND_2.md Part A) mechanically.
# Research only. f0 (E1's e4 extended), then f1 to f8 at most, each 200 matches on the fitting seeds (corpus repeats 20
# and 21), the tactical captain on both sides. Stops early by A7. Never reads the holdout.
#
#   bash scripts/stage-e/e2-fit-run.sh <data-dir> <fit-dir> <e4-params.json>
# <data-dir> holds real-train.json and real-validation.json with per-phase bowled and lbw counts (outside the
# repository); <fit-dir> receives the parameter and pack files (docs/pavilion/stage-e/fit-e2) and the step outputs;
# game records go to <data-dir>/fit/<candidate>/. Resumable. E1_SERIAL_FLAG is passed through to e1-run-game.sh.
set -euo pipefail
data="$1"; fit="$2"; e4="$3"
mkdir -p "$fit/steps" "$data/fit"
run() { # candidate
  node --import tsx scripts/stage-e/e2-candidate.ts "$fit/$1-params.json" "$fit/$1-pack.json"
  bash scripts/stage-e/e1-run-game.sh "$data/fit/$1" 200 20 --model="$fit/$1-pack.json"
}
pairs=()
if [ ! -f "$data/fit/f0/records.json" ]; then
  node --import tsx -e "import { readFileSync } from 'node:fs'; import { f0Params } from './scripts/stage-e/e2-candidate.ts'; process.stdout.write(JSON.stringify(f0Params(JSON.parse(readFileSync('$e4', 'utf8'))), null, 1) + '\n');" > "$fit/f0-params.json"
  run f0
fi
pairs+=("$fit/f0-params.json:$data/fit/f0/records.json")
for i in 1 2 3 4 5 6 7 8; do
  prev="f$((i - 1))"
  node --import tsx scripts/stage-e/e2-fit.ts objective "$data/real-train.json" "$data/real-validation.json" "$data/fit/$prev/records.json" > "$fit/steps/$prev-objective.json"
  if grep -q '"allTargetsWithin2_5pct": true' "$fit/steps/$prev-objective.json"; then echo "STOP: $prev has every target within 2.5%"; break; fi
  if [ ! -f "$data/fit/f$i/records.json" ]; then
    node --import tsx scripts/stage-e/e2-fit.ts step "$data/real-train.json" "$fit/f$i-params.json" "f$i" "${pairs[@]}" > "$fit/steps/f$i-step.json"
    if node --import tsx -e "const fs=require('node:fs');const a=JSON.parse(fs.readFileSync('$fit/f$i-params.json','utf8'));const s=JSON.parse(fs.readFileSync('$fit/steps/f$i-step.json','utf8'));const b=JSON.parse(fs.readFileSync('$fit/'+s.base+'-params.json','utf8'));const strip=(x)=>{const{candidate,note,...r}=x;return JSON.stringify(r)};process.exit(strip(a)===strip(b)?0:1)"; then
      echo "STOP: f$i changes no value"; rm "$fit/f$i-params.json"; break
    fi
    run "f$i"
  fi
  pairs+=("$fit/f$i-params.json:$data/fit/f$i/records.json")
  if [ "$i" -eq 8 ]; then node --import tsx scripts/stage-e/e2-fit.ts objective "$data/real-train.json" "$data/real-validation.json" "$data/fit/f8/records.json" > "$fit/steps/f8-objective.json"; fi
done
node --import tsx scripts/stage-e/e2-fit.ts choose "$data/real-train.json" "$data/real-validation.json" "${pairs[@]}" > "$fit/choice.json"
echo "FIT_DONE: $(grep '"chosen"' "$fit/choice.json")"
