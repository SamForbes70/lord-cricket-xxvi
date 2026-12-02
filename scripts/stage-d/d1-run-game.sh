#!/usr/bin/env bash
# Stage D research slice D1: play N one-day matches (a multiple of 100) in two parallel jobs and merge the records.
# Research only and read-only. Two jobs at most, so the run stays within two CPU-heavy processes.
#
#   bash scripts/stage-d/d1-run-game.sh <out-dir> <matches> [first-repeat=0] [d1-odi-game.ts flags, e.g. --model=... --driver=...]
#
# 2,000 matches: about 25 minutes on two cores; 10,000 matches: the same command with 10000, about two hours.
# Writes <out-dir>/job-0.json, <out-dir>/job-1.json and <out-dir>/records.json (all matches, repeat order).
set -euo pipefail
out="$1"; matches="$2"; first="${3:-0}"; shift 2; [ $# -gt 0 ] && shift
if [ $((matches % 100)) -ne 0 ] || [ "$matches" -lt 100 ]; then echo "matches must be a positive multiple of 100" >&2; exit 2; fi
repeats=$((matches / 100)); a=$(((repeats + 1) / 2)); b=$((repeats - a))
mkdir -p "$out"
pids=()
node --import tsx scripts/stage-d/d1-odi-game.ts "$out/job-0.json" "$a" "$first" "$@" 2> "$out/job-0.log" & pids+=($!)
if [ "$b" -gt 0 ]; then
  node --import tsx scripts/stage-d/d1-odi-game.ts "$out/job-1.json" "$b" $((first + a)) "$@" 2> "$out/job-1.log" & pids+=($!)
fi
status=0
for p in "${pids[@]}"; do wait "$p" || status=1; done
[ "$status" -eq 0 ] || { echo "a job failed; see $out/job-*.log" >&2; exit 1; }
node --import tsx scripts/stage-d/d1-merge.ts "$out/records.json" "$out"/job-*.json
