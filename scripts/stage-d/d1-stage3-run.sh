#!/usr/bin/env bash
# Stage D research slice D1, stage 3: run one pre-registered fitting stage to its stop rule
# (docs/pavilion/stage-d/D1_STAGE3_ODI_CALIBRATION.md, Part A). Research only and read-only.
#
#   bash scripts/stage-d/d1-stage3-run.sh <3a|3b|3c> <start-params.json> <start-records.json> [data-dir=/home/user/lcx-data/d1]
#
# Each candidate: 400 matches on the fitting seeds (repeats 20 to 23), captain on both sides, two jobs at most.
# Parameter and pack files go to docs/pavilion/stage-d/fit/; game records stay in <data-dir>/s3/<candidate>/.
set -euo pipefail
stage="$1"; start_params="$2"; start_records="$3"; data="${4:-/home/user/lcx-data/d1}"
fit=docs/pavilion/stage-d/fit
case "$stage" in
  3a) command=bisect; prefix=s3a; first=0 ;;
  3b) command=step3b; prefix=s3b; first=1 ;;
  3c) command=step3c; prefix=s3c; first=1 ;;
  *) echo "stage must be 3a, 3b or 3c" >&2; exit 2 ;;
esac
history=("$start_params:$start_records")
n=$first
while true; do
  name="$prefix-$n"
  out=$(node --import tsx scripts/stage-d/d1-stage3.ts "$command" --name="$name" "$data/real-train.json" "$fit/$name-params.json" "${history[@]}")
  echo "$out" > "$data/s3/$name-step.json"
  if [ ! -f "$fit/$name-params.json" ] || ! grep -q "\"wrote\": \"$fit/$name-params.json\"" <<< "$out"; then
    echo "stage $stage stopped before $name: $(grep -o '"stop": "[A-Z_]*"' <<< "$out" | head -1)"
    break
  fi
  node --import tsx scripts/stage-d/d1-candidate.ts "$fit/$name-params.json" "$fit/$name-pack.json"
  bash scripts/stage-d/d1-run-game.sh "$data/s3/$name" 400 20 --model="$fit/$name-pack.json"
  history+=("$fit/$name-params.json:$data/s3/$name/records.json")
  n=$((n + 1))
done
node --import tsx scripts/stage-d/d1-stage3.ts choose $([ "$stage" = 3c ] && echo --extras) "$data/real-train.json" "$data/real-validation.json" "${history[@]}" > "$data/s3/$prefix-choice.json"
cp "$data/s3/$prefix-choice.json" "$fit/$prefix-choice.json"
grep '"chosen"' "$fit/$prefix-choice.json"
