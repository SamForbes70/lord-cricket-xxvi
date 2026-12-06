#!/usr/bin/env bash
# Stage E research slice E6: the registered measurement arms (E6_RED_BALL_ROUND_6.md Part A, A6). Research only.
# Run only after the V5 choice is committed and pushed: refuses to start while V5_CHOSEN_POINT is null.
# Each arm: 1,000 matches on the fresh measurement seeds (corpus repeats 80 to 89), model f7 (fit-e5/g1-pack.json,
# unchanged), weather off, the captain on both sides. Resumable: each arm runs in five parts of 200 matches (two
# processes each, one part at a time), merged in repeat order; a finished part or arm is never re-run.
#
#   bash scripts/stage-e/e6-measure-run.sh <data-dir>
# Records go to <data-dir>/m-<arm>/ (outside the repository).
set -euo pipefail
data="$1"
pack=docs/pavilion/stage-e/fit-e5/g1-pack.json
chosen=$(node --import tsx -e 'import("./scripts/stage-e/e6-captain.ts").then((m) => { if (!m.V5_CHOSEN_POINT) process.exit(3); console.log(m.V5_CHOSEN_POINT); })') || { echo "V5_CHOICE_NOT_COMMITTED" >&2; exit 3; }
arm() { # name driver
  local name="$1" driver="$2" d="$data/m-$1" parts=()
  [ -f "$d/records.json" ] && return 0
  for r in 80 82 84 86 88; do
    [ -f "$d/part-$r/records.json" ] || bash scripts/stage-e/e1-run-game.sh "$d/part-$r" 200 "$r" --model="$pack" --driver="$driver"
    parts+=("$d/part-$r/records.json")
  done
  node --import tsx scripts/stage-d/d1-merge.ts "$d/records.json" "${parts[@]}"
  echo "ARM_${name}_DONE $(date -u +%FT%TZ)"
}
echo "chosen $chosen $(date -u +%FT%TZ)"
arm v5 "captain-v5:$chosen"
arm v4 "captain-v4:p5"
arm v1 "captain"
echo MEASURE_DONE
