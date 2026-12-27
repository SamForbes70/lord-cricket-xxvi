# The opponent's chase: tactical captain V8

Owner item 283, third part: a new version of the computer captain people play against that chases better. Branch `feature/captain-chase-everywhere`.

## 1. Registered before any measurement

**Today.** A new T20 exhibition is captained by `LC_T20_TACTICAL_CAPTAIN_V7` (V6 with standing orders) on `calibrated-t20-04`. A career match is captained by V6 on `calibrated-t20-03`. Both chase by the required rate alone, rule K0 of [T20_CAREER_TEMPO](T20_CAREER_TEMPO.md): all out from 10 an over, even in the powerplay, and level 1 under 6 an over.

**The new captain.** `LC_T20_TACTICAL_CAPTAIN_V8` is V7 with a new batting policy, `LC_T20_BATTING_POLICY_V4`. Setting a total it is V3, unchanged. Chasing it is rule K4, the rule the computer's own fixtures now use. Bowler choice, bowling plans and fields are V7's.

V7 also gives batting orders in a chase: batters 5 to 7 are Finishers, whatever the rate, and at 9 an over or more every batter goes one level harder at the fifth bowler. These can override K4, so there are two candidates:

| Candidate | In a chase |
| --- | --- |
| A | K4, then V7's batting orders on top |
| B | K4 alone. V7's batting orders apply only when setting a total |

**Two places, tested separately.**

| Place | Model | Set-up | The captain now |
| --- | --- | --- | --- |
| Exhibition | `calibrated-t20-04` | The 100 corpus fixtures with suggested elevens, repeats with fresh seeds | V7 |
| Career | `calibrated-t20-03` | Whole eight-team seasons, with the elevens the career picks; each match starts with fresh players | V6 |

**Method.** Each first innings is played once, with today's captain on both sides. The same chase is then played once under each captain, against the same bowling captain. The captains differ only in how they chase, so this is the whole difference between them. A tie counts as half a win.

**Choice between A and B.** Tuning seeds: 6 repeats of the corpus (`-tune8-r1` to `r6`, 600 chases) and seasons 1 to 10 of prefix `tune-v8` (560 chases). The candidate that wins more chases over both sets together goes forward. A level count takes A.

**Pass marks.** Report seeds, used for nothing else: 12 repeats (`-report8-r1` to `r12`, 1,200 chases) and seasons 1 to 20 of prefix `report-v8` (1,120 chases). In each place the chosen candidate replaces today's captain only if both hold:

1. Its gain in chases won over today's captain has a paired 95% interval wholly above zero.
2. Against a bowling side left at the match screen's defaults (standard bowling plan, bowlers from the career's V2 choice), a stand-in for a person who sets nothing, the paired 95% interval of its gain is not wholly below zero.

If it fails in a place, today's captain stays there. If it fails in both, V8 is not selected anywhere. There is no second round and no change to a rule after the tuning run.

**The harder opponent.** The optional match-aware opponent forces level 4 at 9 an over or more, which would undo K4. V8 leaves that one batting override out, and keeps the option's bowling changes. This is measured on the report seeds against today's captain with the option on. If V8's interval there is wholly below zero, the override stays in V8.

**Also reported, with no mark:** chases won by target, all-out share and mean runs.

**Not covered.** Imported squads, player-edited exhibitions, scenarios and older careers on other models are not measured, so V8 will not be used there whatever the result.

## 2. The choice (tuning seeds)

| Captain | Exhibition, 600 chases | Career, 560 chases | Chases won, both sets |
| --- | --- | --- | --- |
| Today's | 45.3% | 47.0% | 534.5 |
| A | 51.0%, gain 5.75 (3.33 to 8.17) | 56.1%, gain 9.11 (6.26 to 11.95) | **620** |
| B | 48.4%, gain 3.17 (0.58 to 5.75) | 56.1%, gain 9.11 (6.55 to 11.67) | 604.5 |

A goes forward. The gain is points in 100 chases, with its paired 95% interval. The better of two candidates tends to look better than it is, so section 3 is the result to quote.

## 3. The result (report seeds): V8 passes in both places

The gain is points in 100 chases, with its paired 95% interval.

| | Exhibition, 1,200 chases | Career, 1,120 chases |
| --- | --- | --- |
| Won by today's captain | 49.0% | 48.7% |
| Won by V8 | 54.5% | 56.5% |
| **Mark 1:** gain, interval above zero | 5.50 (3.77 to 7.23): **met** | 7.86 (5.88 to 9.84): **met** |
| **Mark 2:** gain against match-screen defaults, interval not below zero | 3.75 (2.06 to 5.44): **met** | 2.37 (0.45 to 4.28): **met** |
| Match-aware opponent: V8's gain over today's | 5.79 (3.92 to 7.67) | 7.72 (5.60 to 9.85) |

So V8 replaces today's captain in both places, and leaves the match-aware batting override out.

Reported with no mark:

| | Exhibition, today | Exhibition, V8 | Career, today | Career, V8 |
| --- | --- | --- | --- | --- |
| All out | 25.2% | 25.6% | 25.8% | 24.8% |
| Mean runs | 135.2 | 137.3 | 140.1 | 143.2 |
| Won, target under 130 | 79.2% | 85.9% | 83.6% | 88.7% |
| Won, 130 to 149 | 61.5% | 67.7% | 63.7% | 78.2% |
| Won, 150 to 169 | 46.7% | 54.8% | 54.0% | 61.2% |
| Won, 170 to 189 | 40.3% | 44.3% | 38.6% | 50.5% |
| Won, 190 or more | 12.4% | 14.5% | 14.0% | 16.7% |

V8 wins more chases at every target without being bowled out more often. Its smallest gain is in a career against a side left at the defaults, where the interval only just clears zero. How it plays against a person making real decisions is not known.

The figures are in [opponent-chase-v8-report.json](opponent-chase-v8-report.json). They were made with `scripts/step12/opponent-v8-measure.ts` and `opponent-v8-summary.ts` on the code of `525a815`. The working files are not committed.

## 4. Built

| Match | Captain |
| --- | --- |
| New T20 exhibition on `calibrated-t20-04` with the world's players | **V8** (was V7) |
| New match in an eight-team career on `calibrated-t20-03` | **V8** (was V6) |
| T20 exhibition with edited players, or on another model | V7, as before |
| Three-tier career match, a career with edited or imported players, an older-model career, a tournament, a scenario or an imported squad | V6, as before |
| Any match already saved or exported | The captain it had |

Three-tier career matches are on the same model as eight-team ones, but section 1 did not test them, so they kept V6 here. They were tested and added later: see [TIERED_CAPTAIN_TEST](../step13/TIERED_CAPTAIN_TEST.md).

| New id | Holds |
| --- | --- |
| `LC_DIRECTIVE_JOURNAL_V4` | The pin, saved with the match: it names V8. Its `playerOrders` is true in an exhibition. In a career match it is false: the journal refuses the player's standing orders, and the screen shows none, as before |
| `LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8` | An exhibition on V8 in which the player has given standing orders, exported |

- The older journal and archive versions, and their schema files, are unchanged. An older build refuses a V14 file.
- **An unfinished match exported without standing orders plays on under V6 after import.** The file is still V11, which does not name a captain. V7 matches already behaved this way.
- A finished match does not depend on any of this: a replay never asks a captain.
- The win chance and post-match notes were measured with V6 on both sides, and the post-match support panel still names V6 as this build's captain. That was already out of date for V7.

`tests/unit/opponent-captain-v8.test.ts` holds the tests.

## 5. Checks (sections 4 and 5 of T20_CAREER_TEMPO, and this captain)

Run on 26 December 2026 in a Linux container of 4 cores shared with other jobs, load average 8 to 30. Code of `870eabd`; the post-match analysis spec as changed in `32e47af`. Each command was held under 8 minutes, so long files ran in parts chosen with `-t`.

| Check | Result |
| --- | --- |
| `npx tsc -b`, `npm run typecheck`, `npm run lint`, `npm run schemas`, `npm run schemas:check` (796), `npm run build` | PASS |
| `npm run budgets:check` | **FAIL**: 12 limits exceeded, by 0.3% to 2.0%. None was raised |
| `npx playwright test tests/ui/first-load-budget.spec.ts` | **FAIL**: 2,113,927 bytes against 2,106,100 (0.4% over). Not raised |
| `npx vitest run --maxWorkers=1 <file>`: contracts count, scoring fixtures, career, three-tier, persistence, import and export, replay, captain and match corpus files | PASS, apart from the next two rows |
| `tests/unit/stage9b-recovery.test.ts` | NOT RUN to the end: its set-up plays more than two seasons and does not fit in 8 minutes |
| `tests/unit/tiered-user-match.test.ts`, "checks the line files" | NOT RUN to the end: over 8 minutes. The other 26 tests PASS |
| Browser specs (Chromium): standing orders, quick match, edited world, careers, managed recovery, three-tier careers, wash-outs, imported squads, post-match analysis, and four in `tests/m4` | PASS. Some passed only on a retry, after timing out under load |
| `persistent-world-stage2`, `historical-stats-stage9`, `player-lifecycle-stage3` browser specs | **FAIL** here on every try, by running out of time. The build before this work (`7d2faa9`) also fails all three here. They need a quieter machine |
| Firefox, and the full unit and browser suites | NOT RUN |

Budgets by part, over the limits in `docs/BUNDLE_BUDGETS.json`: 8 after the eight-team part, 10 after the three-tier part, 12 with this captain. The build before this work passes them all.

"abandoning a career match" in `managed-recovery` failed once in its first run and then passed 7 times out of 7. The reason was not captured.
