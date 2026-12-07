#!/usr/bin/env bash
# Stage E research slice E7: run the registered late-wicket model step (E7_RED_BALL_ROUND_7.md Part A, A3 to A8)
# mechanically. Research only. h0 (E5's f7 with both late terms 0), then h1 to h6 at most, each 400 matches on the fresh
# fitting seeds (corpus repeats 100 to 103), captain V5 at q4 on both sides. Stops early by A7. Then the train-only
# choice. Never reads validation or the holdout. Resumable: each candidate runs in two parts of 200 matches (repeats 100
# and 101, then 102 and 103), each part two processes, one part at a time; a finished part or candidate is never re-run.
# E1_SERIAL_FLAG is passed through to e1-run-game.sh.
#
#   bash scripts/stage-e/e7-fit-run.sh <data-dir> <fit-dir>
# <data-dir> holds real-train.json (outside the repository); game records go to <data-dir>/fit/<candidate>/; <fit-dir>
# receives the parameter and pack files, the step outputs and choice.json (docs/pavilion/stage-e/fit-e7).
set -euo pipefail
data="$1"; fit="$2"
case "$data$fit" in *validation*|*holdout*) echo "HOLDOUT_REFUSED" >&2; exit 2;; esac
f7=docs/pavilion/stage-e/fit-e5/g1-params.json
train="$data/real-train.json"
mkdir -p "$fit/steps" "$data/fit"
run() { # candidate
  local d="$data/fit/$1"
  [ -f "$d/records.json" ] && return 0
  node --import tsx scripts/stage-e/e7-candidate.ts "$fit/$1-params.json" "$fit/$1-pack.json"
  for r in 100 102; do
    [ -f "$d/part-$r/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$d/part-$r" 200 "$r" --model="$fit/$1-pack.json" --driver=captain-v5:q4
  done
  node --import tsx scripts/stage-d/d1-merge.ts "$d/records.json" "$d/part-100/records.json" "$d/part-102/records.json"
  echo "CANDIDATE_$1_DONE $(date -u +%FT%TZ)"
}
pairs=()
if [ ! -f "$fit/h0-params.json" ]; then
  node --import tsx -e "import { readFileSync } from 'node:fs'; import { h0Params } from './scripts/stage-e/e7-candidate.ts'; process.stdout.write(JSON.stringify(h0Params(JSON.parse(readFileSync('$f7', 'utf8'))), null, 1) + '\n');" > "$fit/h0-params.json"
fi
run h0
pairs+=("$fit/h0-params.json:$data/fit/h0/records.json")
for i in 1 2 3 4 5 6; do
  prev="h$((i - 1))"
  node --import tsx scripts/stage-e/e7-fit.ts objective "$train" "$data/fit/$prev/records.json" > "$fit/steps/$prev-objective.json"
  if grep -q '"allTargetsWithin": true' "$fit/steps/$prev-objective.json"; then echo "STOP: $prev has both targets within tolerance"; break; fi
  if [ ! -f "$fit/h$i-params.json" ]; then
    node --import tsx scripts/stage-e/e7-fit.ts step "$train" "$fit/h$i-params.json" "h$i" "${pairs[@]}" > "$fit/steps/h$i-step.json"
    if node --import tsx -e "const fs=require('node:fs');const a=JSON.parse(fs.readFileSync('$fit/h$i-params.json','utf8'));const s=JSON.parse(fs.readFileSync('$fit/steps/h$i-step.json','utf8'));const b=JSON.parse(fs.readFileSync('$fit/'+s.base+'-params.json','utf8'));process.exit(JSON.stringify(a.late)===JSON.stringify(b.late)?0:1)"; then
      echo "STOP: h$i changes no value"; rm "$fit/h$i-params.json"; break
    fi
  fi
  run "h$i"
  pairs+=("$fit/h$i-params.json:$data/fit/h$i/records.json")
  if [ "$i" -eq 6 ]; then node --import tsx scripts/stage-e/e7-fit.ts objective "$train" "$data/fit/h6/records.json" > "$fit/steps/h6-objective.json"; fi
done
node --import tsx scripts/stage-e/e7-fit.ts choose "$train" "${pairs[@]}" > "$fit/choice.json"
echo "FIT_DONE: $(grep '"chosen"' "$fit/choice.json")"
