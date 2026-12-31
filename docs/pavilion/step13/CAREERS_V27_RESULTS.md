# New careers on world state V27: the measured marks

The marks were registered in [ADR 054](../../decisions/ADR-054-CAREERS-ON-T20-05.md) before any V27 code. They were measured once, on 30 and 31 December 2026, at `baad56e`, and none was moved. **One failed: W6, save size.** The work stopped there until the owner accepted the size (item 402, 31 December 2026); W6 stays recorded as FAILED. The page has since been built. On the branch `feature/careers-v27-on` new three-tier careers start on V27; the main game still starts them on V26 until the owner approves the save version.

| | Result | Limit | |
| --- | --- | --- | --- |
| C3 one moment in each 23 own matches | exactly one in all 10 full blocks, none in any other match | exactly one, none elsewhere | PASS |
| C5 players kept out by tiredness, a season | 0.0 on V26 and 0.0 on V27, over 11,722 elevens | within 10% | PASS, but see below |
| C5b tiredness rule on V26's own matches | 0 of 1,024 matches differ | none | PASS |
| C6 net run rate | 0 of 672 table rows differ; 16 matches with a moment, 4 with a shortened innings, 2 with a reworked target | none; at least 5 and 1 | PASS |
| C7 export, import, play on | 20 of 20 match days give the same bytes | all | PASS |
| C8 V26 careers | the same bytes as before the change | the same | PASS |
| W1 seasons finish | 16 of 16 and 20 of 20 | all | PASS |
| W2 legal | no break in 5,130 matches | none | PASS |
| W3 internationals | 24 every season; 5.3% fewer runs; 0.495 decisions changed a match | 10% fewer to 2% more; 0.35 to 0.65 | PASS |
| W4 league | 6.0% fewer runs; 27.5% all out batting second (V26: 23.0%) | 4 to 9% fewer; 25 to 31% | PASS |
| W5 processor time, a season | 183 s against 120 s, 1.53 times | 1.8 times | PASS |
| **W6 save size** | **export after season 4: 22.3 MB against 15.1 MB, 1.48 times.** Largest kept match 506,080 bytes | 1.25 times; 1,000,000 bytes | **FAIL** (owner accepts the size, item 402) |
| W7 same seed, same career | the same bytes | the same | PASS |

C1 and C2 stay failed and C4 passed, as ADR 054 records.

## Why the save is larger

A career keeps every ball of the matches in the player's own division, and of some internationals. On the new bowling model each ball has a second record: what the bowler chose, the speed and the stamina. In a look at 11 kept matches of the trial seed, those records were about 156 KB of a 448 KB match, and a V26 match was 292 KB. Appeals and reviews added about 5 KB. Packed, a match took 78 KB against 51 KB.

An export may be at most 160 MiB. After season 1 of the trial career it was 6.5 MB on V27 and 4.5 MB on V26. [Inference] If it goes on growing by the same amount each season, a V27 career passes that limit after about 30 seasons and a V26 career after about 45. A career may last 200 seasons, so the limit is there today and V27 reaches it sooner. No career that long has been played.

## C5 shows nothing

In today's careers tiredness only separates two players whose scores are exactly equal, so it decided no place in either version. The mark holds because both numbers are zero. The rule the owner chose (item 394) is built and C5b shows it is right, but it has almost no effect on a career. That was already so on V26, and nobody had measured it.

**Added on 31 December 2026 (item 407).** These results are V27 before starting tiredness. On the branch for item 407 recent bowling does make a player start tired. Clubs do not rest players for it (item 422). Its marks T8 and T11 FAILED in the re-check, so the figures here have not been replaced: see [REST_TIRED_PLAYERS.md](REST_TIRED_PLAYERS.md), A8.

## A defect the trial found

A V27 career could not be exported once its first season had closed: the reader of finished seasons did not look in the new record rows. It was mended, with a test, before any mark was measured.

## How it was run

`scripts/step13/careers/v27-measure.ts` played the careers and `v27-summary.ts` judged them; the output is in [careers-v27-summary.txt](careers-v27-summary.txt). Two careers ran at a time throughout. Matches a career does not keep were played again from what it stored, and every one gave the stored scorecard. Everything was on auto. Nothing here shows whether the careers are more fun to play.

## Switched on, on a branch (31 December 2026)

On `feature/careers-v27-on` a new three-tier career starts on V27, with starting tiredness (item 407, as changed by item 422), the thirteen named cricketers (request 20), bowling choices, moments and umpire reviews. Careers already started stay on the version they have.

**Two leaks were found while the browser tests were made right for V27.** Both are closed on the branch, each with a test.

- *The diagnostic file* could hold the computer captain's coming plans, and how hard and by whose choice its bowlers bowled, before the match was over. Those entries are now marked `withheld` or left empty until the match is complete, or unless the seed is asked for. The main game has this leak today for its newest matches.
- *The page's copy of a career match* named the planned unusual moment and listed the other side's starting tiredness. The page now gets neither. It gets its own eleven's tiredness and a SHA-256 of what was kept back, so the worker can check that it rebuilt the same match.

**Known limit.** The page still holds the match seed, as in earlier versions. A determined person with developer tools could play the match ahead from it.

**Checks at `e326a9a`, on Linux:** `tests/ui/tiered-*.spec.ts` with the diagnostic specs in Chromium, 42 passed; the scouting, hidden information, stage 4C and umpire review specs in Firefox, 10 passed; the whole unit suite, 3,565 passed; the first load test in Chromium, passed. `npm run budgets:check` FAILS until the owner approves the size limits. Windows and a real phone: NOT RUN.
