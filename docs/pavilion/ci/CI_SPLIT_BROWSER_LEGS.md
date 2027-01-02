# Split Windows browser legs in the full suite, 25 December 2026

Branch `ci/windows-browser-shards`. CI, tooling and docs only: no game, engine, model, data, save format or bundle budget change, and `pr-gate.yml` is unchanged. It follows the split of the unit gates ([record](CI_SPLIT_UNIT_GATES.md)).

## Why

The hosted Firefox leg runs the UI suite (`match-ui`) under a 140-minute limit. In verify run 51720236940 (job 159884894630, `e24aca4`, pull request #386) that limit stopped the step after 232 passing tests, with no test failure. The suite then had 245 tests in 113 spec files.

`match-ui` minutes by runner CPU, from `acceptance.json` in the browser legs' artifacts of 14 verify runs, 24 and 25 December 2026. Runs whose step ended in a test failure are included, because Playwright still ran the whole suite:

| Tests in the suite | Browser | EPYC 9V45 | EPYC 9V74 | Xeon 8573C | EPYC 7763 |
| --- | --- | --- | --- | --- | --- |
| 224 to 226 | Chromium | 66.0 | 81.4 | 82.4 | 98.0 |
| 224 to 226 | Firefox | | 104.2, 117.7 | | 125.8, 128.6 |
| 232 | Chromium | 66.1 | | | 102.9 to 105.4 |
| 232 | Firefox | 88.8 | 110.1 | 121.3 | 131.0, 131.6 |
| 245 | Chromium | 71.3 to 77.1 | 89.6 | | 114.5 |
| 245 | Firefox | | 118.3, 119.2 | | stopped at 140.0 |

**Firefox needs the split:** on the slowest CPU the suite no longer fits the limit.

**Chromium is split too.** It has not reached the limit, so this is a choice made early rather than a repair. On the slowest CPU it used 114.5 of 140 minutes, and the 19 tests added in about a day cost it 16.5 minutes, so the remaining 25.5 minutes would last less than two more days of that growth. Left whole, it would also set the length of the run. The extra leg costs about 2 to 3 machine minutes. With the same spec files in leg 1 and leg 2 of both browsers, the check can compare the two browsers leg by leg.

## What changed

**Legs.** Each browser has two legs. A spec file is never divided between them.

| Leg | What it runs |
| --- | --- |
| `chromium-1`, `firefox-1` | `build`, then `match-ui` on 56 spec files (114 tests) |
| `chromium-2`, `firefox-2` | `build`, then `match-ui` on the other 57 (131 tests), `career`, `research-browser` and `performance-observations` with the two builds they serve |

**Balance.** `scripts/ci-ui-weights.json` holds the measured seconds per spec file. `partitionUiFiles` in `scripts/acceptance-scope.mjs` splits the files with the same function as the unit shards (longest first, each into the group with the least time so far). The second leg starts with the 325 s its later suites take, so those suites sit where they even out the total and need no third set-up. A file with no weight counts as 22 s, about the median file, so a new spec file is always in exactly one leg.

**Limits.** Each leg's `match-ui` step keeps the 8,400,000 ms limit, and the job keeps its 200 minutes. No limit was raised, and no test was skipped, retried, quarantined or changed.

**Evidence.**

- A browser leg fails unless its Playwright report ran exactly its planned spec files. Playwright's file filters are patterns, so the report is checked, not the arguments.
- Each leg passes the names of the spec files it ran to `windows-browser-acceptance`. That job fails if, for either browser, any file under `tests/ui` is missing, is in two legs, or is not in the suite. The unit legs' check compares counts; names also catch a duplicate that hides a missing file.
- It also fails unless leg 1 passed the same number of tests in both browsers, leg 2 likewise, and each later suite ran in exactly one leg per browser. All the earlier checks remain.
- New record versions: `LC_OWNER_ACCEPTANCE_EVIDENCE_V3` (split legs only), `LC_CI_LEG_SUMMARY_V3` and `LC_CI_EVIDENCE_AGGREGATE_V3`. These are CI records, not saves.

**Diagnostics.** The Defender exclusions run on both Firefox legs, and the Defender status and save-timing files carry the leg's name. The save timings come from `performance-observations`, so only the second leg of each browser has them; the first leg's summary has its test durations and a note.

**Unchanged.** `node scripts/owner-acceptance.mjs` and `--scope=all`, the owner's PC run, have the same plan as on `345215e` and write the same V1 record. So do the plans of the core and unit legs.

## Check names

| Before | After |
| --- | --- |
| `windows-acceptance (chromium)` | `windows-acceptance (chromium-1)`, `windows-acceptance (chromium-2)` |
| `windows-acceptance (firefox)` | `windows-acceptance (firefox-1)`, `windows-acceptance (firefox-2)` |

Every other name is unchanged, `windows-browser-acceptance`, `pass07a` and `pr-gate` included. The artifacts `windows-browser-acceptance-chromium` and `-firefox` become `-chromium-1`, `-chromium-2`, `-firefox-1` and `-firefox-2`. On 25 December 2026 the branch protection of `main` listed no required check (`contexts: []`, `checks: []`) and the repository had no rulesets. No setting was changed.

## Expected time

[Inference] The measured per-file times of past runs, added up for each new leg:

| Leg | `match-ui`, fast to slow CPU | Later suites | Share of the 140-minute limit, slowest |
| --- | --- | --- | --- |
| `firefox-1` | 47 to 71 min | | 51% |
| `firefox-2` | 41 to 60 min | 5 to 8 min | 43% |
| `chromium-1` | 35 to 57 min | | 41% |
| `chromium-2` | 31 to 56 min | 3 to 5 min | 40% |

No Firefox run on the slowest CPU finished with all 245 tests; scaled for the 13 newer tests, its legs should take up to about 76 minutes of `match-ui`. Set-up and build add about 2 to 3 minutes to a leg, so a run uses about 4 to 6 more machine minutes and two more Windows runners. When the account's runners are all busy, two more jobs also wait in the queue.

## Refreshing the weights

When one leg grows much slower than the other, take `match-ui.json` from recent `windows-browser-acceptance-<leg>` artifacts, add up the test durations per spec file, scale the runs to a common total (runner CPUs differ by up to 1.6 times) and write the mean of both browsers. If a leg nears its limit, raise `UI_SHARDS` in `scripts/acceptance-scope.mjs` and add the legs to `verify.yml`; a unit test keeps the two in step.

## Four legs per browser, 2 January 2027

Branch `ci/more-browser-parts`. The text above describes the first split, into two legs. Everything in it still holds, except that each browser now has four legs (`UI_SHARDS = 4`) and the later suites run in the fourth.

**Why.** In verify run 53256344004 (job 164925016402, `f75b267`, `main`) the 140-minute limit stopped `firefox-1`. Every test that had finished had passed; the rest of that leg's tests were not run. The suite had grown from 113 spec files to 142. `match-ui` minutes in the other recent runs:

| Run | `chromium-1` | `chromium-2` | `firefox-1` | `firefox-2` |
| --- | --- | --- | --- | --- |
| 53207791281 | 114.5 | 112.9 | 131.2 | 126.7 |
| 53242769276 | 98.9 | 104.7 | 125.0 | 122.5 |
| 53242949954 | 82.0 | 83.4 | 114.0 | 100.0 |
| 53256597714 | 121.7 | 87.2 | 122.3 | 102.3 |
| 53259107426 | 98.6 | 98.6 | 100.9 | 108.0 |

**What changed.** The number of legs, the workflow's list of them, and `scripts/ci-ui-weights.json`, measured again from runs 53256597714 and 53259107426. By those times the four legs take about 54 minutes each, the later suites included. [Inference] On a runner half as slow again they should take about 80 minutes of the 140.

**What did not.** No limit was raised, and no test was skipped, retried, quarantined or changed. `windows-browser-acceptance` still fails unless every spec file ran exactly once in each browser. A run now uses four more Windows runners.

**Check names.** `windows-acceptance (chromium-3)`, `(chromium-4)`, `(firefox-3)` and `(firefox-4)` are new.
