# Loading a long career straight after the first launch: memory

2 January 2027. Branch `fix/import-memory-first-launch`, from main `0312b1e`. The limit is 768 MiB for the whole browser (docs/PERFORMANCE_BUDGETS.md, budget 8) and has not been changed.

## The fault

A career file of five seasons (29.1 MB, 338 match records), loaded 3 s after the game's first launch, went over the limit in most runs. It did so before real nations too (docs/pavilion/step13/REAL_NATIONS.md). Loading it a minute after the launch passed.

## The cause

Measured by browser process, nearly all the growth was in the game's page process (185 MiB at the start, 465 to 562 MiB at the peak). The offline copy was not the cause.

The career worker told the page after every match record, 338 times in about 20 s, and the page drew its whole career screen again each time.

## The change

`apps/web/src/tiered/spaced-progress.ts`: the first count is shown, then at most one each half second, and always the last. It covers loading, saving to a file, recovering a career, and reading a player, the history and the Hall of Fame. Nothing read, checked or stored has changed, and no save format.

## Measurements

`scripts/step5/tiered-proof-browser-import.ts` with its samples split by process, Chromium 141, fresh profile, 3 s after launch, nothing else running. Peak for the whole browser:

| Build | Runs, MiB | Result |
| --- | --- | --- |
| Main | 822, 807, 724, 818 | FAIL in three of four |
| Smaller batches when storing (tried, not kept) | 777, 730, 852, 796 | FAIL in three of four |
| Progress at most twice a second | 663, 662, 647, 665 | PASS |
| Both (not kept) | 652, 653, 660, 666 | PASS |
| This branch as committed | 657, 676, 681, 645 | PASS |
| This branch, loading 60 s after launch | 623 | PASS |

NOT RUN: a career of twenty seasons on the newest save version, Firefox, a real Windows PC.
