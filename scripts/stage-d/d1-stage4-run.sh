#!/usr/bin/env bash
# Stage D research slice D1, stage 4: run one pre-registered fitting stage to its stop rule and choice
# (docs/pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md, Part A). Research only and read-only.
#
#   bash scripts/stage-d/d1-stage4-run.sh <4a|4b> <start-params.json> <start-records.json> [data-dir=/home/user/lcx-data/d1]
#
# Each candidate: 400 matches on the fitting seeds (repeats 20 to 23), captain on both sides, two jobs at most.
# Parameter and pack files go to docs/pavilion/stage-d/fit/; game records stay in <data-dir>/s4/<candidate>/.
set -euo pipefail
stage="$1"; start_params="$2"; start_records="$3"; data="${4:-/home/user/lcx-data/d1}"
fit=docs/pavilion/stage-d/fit
case "$stage" in
  4a) command=step4a; prefix=s4a; band="" ;;
  4b) command=step4b; prefix=s4b; band="--band" ;;
  *) echo "stage must be 4a or 4b" >&2; exit 2 ;;
esac
mkdir -p "$data/s4"
history=("$start_params:$start_records")
n=1
while true; do
  name="$prefix-$n"
  out=$(node --import tsx scripts/stage-d/d1-stage4.ts "$command" --name="$name" "$data/real-train.json" "$fit/$name-params.json" "${history[@]}")
  echo "$out" > "$data/s4/$name-step.json"
  if [ ! -f "$fit/$name-params.json" ] || ! grep -q "\"wrote\": \"$fit/$name-params.json\"" <<< "$out"; then
    echo "stage $stage stopped before $name: $(grep -o '"stop": "[A-Z_]*"' <<< "$out" | head -1)"
    break
  fi
  node --import tsx scripts/stage-d/d1-candidate.ts "$fit/$name-params.json" "$fit/$name-pack.json"
  bash scripts/stage-d/d1-run-game.sh "$data/s4/$name" 400 20 --model="$fit/$name-pack.json"
  history+=("$fit/$name-params.json:$data/s4/$name/records.json")
  n=$((n + 1))
done
node --import tsx scripts/stage-d/d1-stage4.ts choose $band "$data/real-train.json" "$data/real-validation.json" "${history[@]}" > "$data/s4/$prefix-choice.json"
cp "$data/s4/$prefix-choice.json" "$fit/$prefix-choice.json"
grep '"chosen"' "$fit/$prefix-choice.json"
