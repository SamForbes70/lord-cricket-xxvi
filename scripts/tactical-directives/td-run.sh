#!/usr/bin/env bash
# P1 item 3 research: play every arm in two lanes (at most two CPU-heavy processes), raw records to $1.
#   bash scripts/tactical-directives/td-run.sh <out-dir> [model] [repeats] [lane A arms] [lane B arms]
# Defaults: all seven arms. Arm lists are space-separated and quoted.
set -euo pipefail
OUT=${1:?out dir}; MODEL=${2:-calibrated-t20-03}; REPEATS=${3:-5}
LANE_A=${4:-"baseline target-fifth line-off death-yorkers-all"}
LANE_B=${5:-"target-fifth-see-off-best line-leg death-yorkers-none"}
mkdir -p "$OUT"
run() { for arm in "$@"; do node --import tsx scripts/tactical-directives/td-measure.ts "$OUT/$MODEL-$arm.json" "$arm" --model="$MODEL" --repeats="$REPEATS" < /dev/null; done; }
# shellcheck disable=SC2086
run $LANE_A &
A=$!
# shellcheck disable=SC2086
run $LANE_B &
B=$!
wait $A; wait $B
