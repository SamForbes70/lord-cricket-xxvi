#!/usr/bin/env bash
# P1 item 3, stage 1 measurement: play the listed arms one after another (one CPU-heavy process), raw records to $1.
#   bash scripts/tactical-directives/td7-run.sh <out-dir> <model> <repeats> "<arm> <arm> ..."
# Run two of these at most, side by side, for two lanes.
set -euo pipefail
OUT=${1:?out dir}; MODEL=${2:-calibrated-t20-03}; REPEATS=${3:-5}; ARMS=${4:?arms}
mkdir -p "$OUT"
for arm in $ARMS; do
  node --import tsx scripts/tactical-directives/td7-measure.ts "$OUT/$MODEL-$arm.json" "$arm" --model="$MODEL" --repeats="$REPEATS" < /dev/null
done
