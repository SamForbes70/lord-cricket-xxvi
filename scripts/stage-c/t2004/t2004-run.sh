#!/usr/bin/env bash
# Stage C research, calibrated-t20-04 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md): run a jobs file, one
# t2004-measure.ts command line (arguments only) per line, in two lanes at most (two CPU-heavy processes), and log each
# exit code with its wall time.
#   bash scripts/stage-c/t2004/t2004-run.sh <jobs.txt> <exits.log>
set -uo pipefail
JOBS=${1:?jobs file}; EXITS=${2:?exits log}
: > "$EXITS"
start=$(date +%s)
run() { s=$(date +%s); node --import tsx scripts/stage-c/t2004/t2004-measure.ts $1 < /dev/null; rc=$?; echo "EXIT $rc $(( $(date +%s) - s ))s $1" >> "$EXITS"; }
export -f run; export EXITS
grep -v '^\s*$' "$JOBS" | xargs -P 2 -I{} bash -c 'run "$@"' _ {}
echo "ALLDONE $(( $(date +%s) - start ))s" >> "$EXITS"
