#!/usr/bin/env bash
# Stage E research slice E7: the registered measurement arms (E7_RED_BALL_ROUND_7.md Part A, A9). Research only.
# Run only after the f8 choice is committed and pushed: refuses to start while E7_CHOSEN_CANDIDATE is null.
# Each arm: 1,000 matches on the fresh measurement seeds (corpus repeats 110 to 119), weather off, the captain on both
# sides. Resumable: each arm runs in five parts of 200 matches (two processes each, one part at a time), merged in
# repeat order; a finished part or arm is never re-run.
#
#   bash scripts/stage-e/e7-measure-run.sh <data-dir>
# Records go to <data-dir>/m-<arm>/ (outside the repository).
set -euo pipefail
data="$1"
chosen=$(node --import tsx -e 'import("./scripts/stage-e/e7-fit.ts").then((m) => { if (!m.E7_CHOSEN_CANDIDATE) process.exit(3); console.log(m.E7_CHOSEN_CANDIDATE); })') || { echo "E7_CHOICE_NOT_COMMITTED" >&2; exit 3; }
f8="docs/pavilion/stage-e/fit-e7/$chosen-pack.json"
f7=docs/pavilion/stage-e/fit-e5/g1-pack.json
[ -f "$f8" ] || { echo "NO_PACK $f8" >&2; exit 3; }
arm() { # name pack driver
  local name="$1" pack="$2" driver="$3" d="$data/m-$1" parts=()
  [ -f "$d/records.json" ] && return 0
  for r in 110 112 114 116 118; do
    [ -f "$d/part-$r/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$d/part-$r" 200 "$r" --model="$pack" --driver="$driver"
    parts+=("$d/part-$r/records.json")
  done
  node --import tsx scripts/stage-d/d1-merge.ts "$d/records.json" "${parts[@]}"
  echo "ARM_${name}_DONE $(date -u +%FT%TZ)"
}
echo "chosen $chosen $(date -u +%FT%TZ)"
arm v5 "$f8" "captain-v5:q4"
arm v5f7 "$f7" "captain-v5:q4"
arm v1 "$f8" "captain"
echo MEASURE_DONE
