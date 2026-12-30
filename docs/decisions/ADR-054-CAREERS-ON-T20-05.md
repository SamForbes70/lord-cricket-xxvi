# ADR 054: careers get the new bowling, unusual moments and umpire reviews

## Status

Proposed, 30 December 2026. **Built:** the lowest layer only, the roster match engine `LC_T20_MATCH_ROSTER_V4`, with its contracts and tests, and the model `calibrated-t20-06`. No career uses them. **Not built:** every other row of the version table below. The owner answered the four questions at the end on the same day (items 392 to 395). The decision as a whole stays proposed until the owner approves the save version.

The owner's decision is item 390 of [the record](OWNER_DECISIONS_2026-12-07.md): the three features together, in one new save version, for new careers only. The owner approves the save version before it merges.

This record replaces the version table of [MOMENTS_IN_CAREERS_V27.md](../pavilion/step13/MOMENTS_IN_CAREERS_V27.md), and the idea in [UMPIRES_AND_REVIEWS_DESIGN.md](../pavilion/step13/UMPIRES_AND_REVIEWS_DESIGN.md) that careers get reviews in a later world state than moments. The rest of the first note still holds.

## Decision

This is for the three-tier career. A career made before it plays on as it is, on its own versions.

| Part | Now | New | State |
| --- | --- | --- | --- |
| Roster set-up | `LC_T20_ROSTER_SETUP_V3` | `LC_T20_ROSTER_SETUP_V4` | Built |
| Roster engine and manifest | `LC_T20_MATCH_ROSTER_V3` | `LC_T20_MATCH_ROSTER_V4` | Built |
| Model for the three-tier world | `calibrated-t20-03` | `calibrated-t20-06` | Built |
| World state, opening and match day | V26 | V27 | Not built |
| Stored opening | V16 | V17 | Not built |
| Career export | V27 | V28 | Not built |
| Result of a league match | `LC_T20_TIER_MATCH_COMPLETION_V3` | V4, with each innings' ball limit and any reworked target | Not built |
| Match launch, full and page | V6 and V7 | V8 and V9 | Not built |
| Export of the player's own match | the V3 roster ones | `LC_ARCHIVE_V22_ROSTER_T20_REVIEWS` | Not built |

A search of every remote branch and every local worktree on 30 December found none of the new numbers in use. `LC_ARCHIVE_V20` is kept for one-day reviews and V21 for five-day reviews.

### The engine

It is `LC_T20_MATCH_V6`'s match for a roster pack: the ball-choice model the career names, the moment the career gives it, and the three umpires of the match's own id. It has its own entries, `@lcxxvi/simulation/roster-t20-review` and `@lcxxvi/contracts/roster-t20-review`, so no page or worker grows. No older engine, model, random stream or probability table changed.

- **The review steps are written twice.** V6 keeps its steps private and is released, so they were copied and V6 was left alone. A test plays the same six matches on both and compares every event and state, so a difference between the copies in those matches fails the test.
- **The moment is stored as given.** The engine checks it against the table. Only the career can check that it is the right moment for this match.
- **Older engines are held by hashes.** One whole match on each of the eight older T20 engine and model pairs was hashed on `478a70b`, before the new engine was written.

### What the career must store

- `matchesBefore` and `owedBlock` at each season's opening, so that the one-match-in-23 rule runs on across seasons. The draw's key is `careerId`, which an imported copy keeps.
- In each result: the ball limits, and the reworked target if there was one. The scorecard holds neither.
- Nothing about umpires. They come from the match id, and the match's own save holds the appeals and answers.

### Which matches use it

**C1 and C2 failed on 30 December 2026** ([the result](../pavilion/step13/CAREERS_OWN_MATCHES.md)), so by item 392 this table no longer applies: the computer captain is built first and every match moves together. It is kept as the recommendation that was tested.

| Match | Recommended before the test |
| --- | --- |
| The player's own league match | The new engine, with moments and reviews |
| Computer club against computer club | Today's engine and `calibrated-t20-03` (item 370 already says no moments) |
| Internationals | As computer clubs |

Moving the other two needs a computer captain for `-05` (`LC_FIXTURE_CAPTAIN_V4`, not built) and a new measurement of whole seasons.

### Net run rate

Six places take 120 balls for granted: `tiered-tables.ts` and `tiered-world-state.ts` in the simulation package, and `season.ts`, `persistent-world.ts`, `historical-stats.ts` and `tournament.ts` in projections. V27 uses the stored limits: a side bowled out is charged its real limit. Older careers keep their sums.

## Three faults a simple switch would cause

1. **Tiredness.** A career copies the match's tiredness number. On `-05` that number is spent stamina, on another scale. In the look below, the middle value among tired players rose from about 200 to 1,644 and the highest from 410 to 8,094. A day's recovery is 1,400 to 2,000, so some bowlers would still be tired days later, and selection counts tiredness against them. V27 needs its own rule.
2. **Named speeds.** `-05` names one express bowler, `p143`, by player id alone, from the eight-club world. In the three-tier world with the abilities list `p143` is a leg spinner, who would bowl at up to 161 km/h, and Lachlan Stuart would not get their named speed (item 292). **Solved by `calibrated-t20-06`** (item 393): every number is `-05`'s, and its one name is Lachlan Stuart's. An earlier draft gave Stuart's id as `p103`. That was the first star pack. In new careers it is `p115`, and the name also needs the star's birth date, because `p115` is somebody else in a career without the stars. A roster pack does not name its world, so the career names the model.
3. **Moments drawn by save id.** Today's draw uses the save's id, so an imported career would get other moments. V27 needs its own draw function.

## Measurements

**A look, seen before these marks were written.** 48 three-tier fixtures, seed `adr054-look-01`, the same elevens in each row. It is not a result.

| Engine and captain | Runs a match | Wickets a match | Time a match |
| --- | --- | --- | --- |
| `-03`, the page's captain V8 | 315.8 | 13.75 | 0.8 s |
| `-03`, computer fixtures' captain V3 | 306.9 | 13.29 | 0.6 s |
| `-05` with reviews, the page's captain V9 | 289.7 | 13.69 | 1.2 s |

The new engine gave 5.6% fewer runs than today's computer fixtures. Mark C1 may therefore fail, and it was not loosened for that.

**Marks, registered before any result.** Seeds `lcxxvi-careers-v27-01` to `-08`, eight careers. A failed mark is reported as failed.

| | What | Pass |
| --- | --- | --- |
| C1 | Runs a match, own matches on the new engine against computer matches, same fixtures | within 5% |
| C2 | Wickets a match, the same comparison | within 5% |
| C3 | Moments over ten seasons | exactly one in each full block of 23 own matches that were not washed out |
| C4 | Decisions changed by review | 0.35 to 0.65 a match (the owner asked for one in two) |
| C5 | Players the tiredness rule keeps out of an eleven, a season | within 10% of V26's |
| C6 | A match with a moment: net run rate | equals a sum worked out separately, every match |
| C7 | Export, import and play on | the same bytes at every match day |
| C8 | Season 1 of a V26 career | the same bytes as before |

## The eight-team career

A later step. It has its own season state, world state, off-screen matches, results and export, so each needs a new version. The engine, the draw function, the tiredness rule and the net run rate sums can be shared. Its world is the one the named speeds were written for.

## What the owner decided

All four on 30 December 2026.

1. **Which matches use the new engine at first?** Only the player's own, if C1 and C2 pass. If either fails, the computer captain is built first and every match moves together (item 392). **Both failed:** 6.9% fewer runs and 8.2% more wickets, against a limit of 5%.
2. **A new model version whose only change is that named speeds belong to one world?** Yes (item 393).
3. **How tired is a bowler for the next match?** By balls bowled, as in careers today (item 394).
4. **When a moment shortens a chase, what does the side that batted first get for net run rate?** The new target less one, over the shorter overs (item 395).
