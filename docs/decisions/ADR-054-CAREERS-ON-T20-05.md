# ADR 054: careers get the new bowling, unusual moments and umpire reviews

## Status

Proposed, 30 December 2026. **Built:** the roster match engine `LC_T20_MATCH_ROSTER_V4`, the model `calibrated-t20-06`, every format in the version table below, and the page: the match worker plays launches V8 and V9 and opens archive V22, and the career's own pages read a V27 career. Win chance and likely total read `calibrated-t20-05`'s table, by the measurement in [T20_06_WIN_CHANCE.md](../pavilion/step13/T20_06_WIN_CHANCE.md). **Not built:** the switch that starts new careers on V27, so no player has one. The owner answered the four questions at the end on the same day (items 392 to 395), and then accepted the lower scoring for new careers (item 398) and chose the computer captain (item 401). The decision as a whole stays proposed until the owner approves the save version.

The version table left out five saved formats that V27 cannot do without. They are listed under it. They are inner parts of the save version under item 390, built on this branch, and the owner approves the whole save version before it merges.

The owner's decision is item 390 of [the record](OWNER_DECISIONS_2026-12-07.md): the three features together, in one new save version, for new careers only. The owner approves the save version before it merges.

This record replaces the version table of [MOMENTS_IN_CAREERS_V27.md](../pavilion/step13/MOMENTS_IN_CAREERS_V27.md), and the idea in [UMPIRES_AND_REVIEWS_DESIGN.md](../pavilion/step13/UMPIRES_AND_REVIEWS_DESIGN.md) that careers get reviews in a later world state than moments. The rest of the first note still holds.

## Decision

This is for the three-tier career. A career made before it plays on as it is, on its own versions.

| Part | Now | New | State |
| --- | --- | --- | --- |
| Roster set-up | `LC_T20_ROSTER_SETUP_V3` | `LC_T20_ROSTER_SETUP_V4` | Built |
| Roster engine and manifest | `LC_T20_MATCH_ROSTER_V3` | `LC_T20_MATCH_ROSTER_V4` | Built |
| Model for the three-tier world | `calibrated-t20-03` | `calibrated-t20-06` | Built |
| World state, opening and match day | V26 | V27 | Built |
| Stored opening | V16 | V17 | Built |
| Career export | V27 | V28 | Built |
| Result of a league match | `LC_T20_TIER_MATCH_COMPLETION_V3` | V4, with each innings' ball limit and any reworked target | Built |
| Match launch, full and page | V6 and V7 | V8 and V9 | Built |
| Export of the player's own match | the V3 roster ones | `LC_ARCHIVE_V22_ROSTER_T20_REVIEWS` | Built |

A search of every remote branch and every local worktree on 30 December found none of the new numbers in use. `LC_ARCHIVE_V20` is kept for one-day reviews and V21 for five-day reviews.

### Five more saved formats, found on 30 December 2026: inner parts of the save version under item 390, built on this branch

The table names the outer versions. These sit inside them, and each refuses a V27 career as it stands. A saved format is never widened, so each needs a new version. None of the new numbers was in use on any remote or local branch. The owner approves the whole save version before it merges.

| Part | Now | Would be | Why the present one cannot hold V27 |
| --- | --- | --- | --- |
| Season state, at every opening and at the finish | `LC_T20_TIERED_SEASON_STATE_V1` to `V3` | `V4` | All three name `calibrated-t20-03` as the only model, and none can hold result V4 |
| Season under way | `LC_TIERED_SEASON_PROGRESS_V3` | `V4` | Its list of results takes V1 to V3 only |
| Finished season, with its own row name in the store | `LC_COMPLETED_TIERED_SEASON_RECORD_V3` | `V4` | The same |
| Kept league match | `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL` | `V5` | Its models are `calibrated-t20-01` and `-03` |
| Kept international | `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL` | `V6` | It names `calibrated-t20-03` as the only model |
| The star players a career started with | The second star pack's reference, `featured-tiers-24-02`, at most 9 players | The third pack's, `featured-tiers-24-03`, at most 22 | Added on 31 December 2026 for owner request 20: the thirteen named cricketers do not fit in 9 |

- They add nothing a player sees. They follow from "every match moves together" and from result V4.
- An international's result can stay on `LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1`: internationals have no moments, so an innings is always 120 balls.
- A match save does not name an engine or a model. Its reader has a list of roster set-ups it accepts, and `LC_T20_ROSTER_SETUP_V4` joined it, as V3 did in ADR 037. The layout does not change. The build at `b9cfb31` was given a V4 match save, an archive V22 and an export V28 on 30 December 2026. It refused all three, changed none, and read a V3 match save as this build does.
- Archive V22 always holds an `LC_DIRECTIVE_JOURNAL_V5`, as V15, V16 and V19 do, because the journal names the computer captain.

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

**Every match of a V27 career, together:** `LC_T20_MATCH_ROSTER_V4` on `calibrated-t20-06`.

| Match | Moments | Reviews | Computer captain |
| --- | --- | --- | --- |
| The player's own league match | Yes, from the career's draw | Yes | The match screen's captain; on auto, as the row below |
| Computer club against computer club | None (item 370) | Yes | `LC_FIXTURE_CAPTAIN_V3`, and the existing review captain `LC_T20_REVIEW_CAPTAIN_V1` answers for it (item 401) |
| Internationals | None | Yes | The same |

- `LC_FIXTURE_CAPTAIN_V4` was built and [failed its marks](../pavilion/step13/FIXTURE_CAPTAIN_V4.md). Nothing uses it.
- The scoring that comes with this is accepted for new careers (item 398): about 7% fewer runs and 26 to 30% of sides all out batting second. There is no retuning.

**The recommendation that was tested first.** C1 and C2 failed on 30 December 2026 ([the result](../pavilion/step13/CAREERS_OWN_MATCHES.md)), so by item 392 the table below does not apply. It is kept as a record.

| Match | Recommended before the test |
| --- | --- |
| The player's own league match | The new engine, with moments and reviews |
| Computer club against computer club | Today's engine and `calibrated-t20-03` (item 370 already says no moments) |
| Internationals | As computer clubs |

### Net run rate

Six places take 120 balls for granted: `tiered-tables.ts` and `tiered-world-state.ts` in the simulation package, and `season.ts`, `persistent-world.ts`, `historical-stats.ts` and `tournament.ts` in projections. V27 uses the stored limits: a side bowled out is charged its real limit. Older careers keep their sums. If a moment changed the target, the side that batted first is credited with the new target less one, over the shorter overs (item 395).

### Tiredness between matches

As careers today, by balls bowled (item 394), worked out from the match's own events and not from its stamina. Each ball adds 20 for a pace bowler or 12 for a spinner, times the factor for the effort asked, and the end of each over takes 15 off everyone in the fielding side but its bowler, never below nothing. These are `calibrated-t20-03`'s own sums, so on a match of today's engine the rule must give the number careers use today.

**Corrected on 31 December 2026 (item 407).** That number is always zero when an eleven is picked, so it does nothing. It stays in the save unchanged. On the branch for item 407, V27 instead works out a starting tiredness from the balls bowled in the last twelve days (`LC_T20_RECENT_WORK_V1`) and starts the match with it. Elevens are still picked by `LC_SEASON_XI_POSITIONS_V4`, as if nobody were tired: a version that rested tired bowlers was built, failed marks T4, T5, T8 and T9, and was removed (item 422). Without it, marks T8 and T11 FAILED: see [REST_TIRED_PLAYERS.md](../pavilion/step13/REST_TIRED_PLAYERS.md), A7 and A8.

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

**Results so far.** C1 **failed** (6.9% fewer runs) and C2 **failed** (8.2% more wickets). C4 passed (0.469). The owner has since accepted the scoring (item 398). That does not turn C1 and C2 into passes.

### Marks for V27 as a whole

**Measured on 31 December 2026: W6, save size, FAILED (1.48 times V26's, limit 1.25). The others held.** The work stopped there, as the marks say. On 31 December 2026 the owner accepted the size (item 402) and the work went on; W6 stays recorded as FAILED. Results: [CAREERS_V27_RESULTS.md](../pavilion/step13/CAREERS_V27_RESULTS.md).

**Registered on 30 December 2026, before any V27 code or result.** C3 and C5 to C8 keep the limits above; this says how each is read now that every match moves. All must hold. A failed mark is reported as failed and the work stops there.

**What is played.** Everything on auto, as the game starts a new career (abilities list, names, stars, weather, morale, press, internationals).

- *Main run:* 4 careers of 4 seasons, base seeds `lcxxvi-careers-v27-all-01` to `04`, managed clubs `team-03`, `team-09`, `team-15`, `team-21`, once on V26 and once on V27.
- *Long run:* careers `01` and `02` go on to 10 seasons on V27.
- Seed `lcxxvi-careers-v27-all-smoke` is for trying the program and is used for nothing.

| | What | Pass |
| --- | --- | --- |
| C3 | Moments in the long run | exactly one in each full block of 23 own matches that were not washed out, and none in any other match, internationals included |
| C5 | Players the tiredness rule keeps out of an eleven, a season: every eleven the computer picks is picked again as if nobody were tired, and the players who come in are counted | the V27 mean is within 10% of V26's |
| C5b | The new rule on every V26 match kept in the main run | equals the tiredness V26 itself worked out, every player, every match |
| C6 | Net run rate in the main and long runs | every club's stored runs and balls equal a sum worked out by the measuring program from the matches' events, every season; at least 5 matches with a moment, at least one of them with a shortened innings. With fewer, the mark is NOT RUN, not passed |
| C7 | Career `01`, season 1: exported at every match day, imported into an empty store, and both played on | the same bytes at the next match day, every time |
| C8 | [v26-career-goldens.json](../pavilion/step13/v26-career-goldens.json), written before the change by `scripts/step13/careers/v26-goldens.ts` | the same bytes |
| W1 | Whole seasons finish | all 16 of the main run and all 20 of the long run |
| W2 | Legal, counted from each kept match's events | no bowler over 4 overs, none bowls two overs running, the keeper never bowls, no innings ends early for want of a bowler |
| W3 | Internationals in the main run | all 24 a season finish; runs a match between 10% fewer and 2% more than V26's; 0.35 to 0.65 decisions changed a match |
| W4 | League matches are as the owner accepted (item 398) | 4 to 9% fewer runs a match than V26; 25 to 31% all out batting second, all tiers together |
| W5 | Processor time for a whole season, match days and close | V27's mean at most 1.8 times V26's |
| W6 | Save size, as the career export after season 4 | V27 at most 1.25 times V26; every kept match within the present limit of 1,000,000 bytes. FAILED at 1.48; the owner accepts the size (item 402) |
| W7 | Same seed, same career | season 1 of career `01` played twice gives the same bytes |

W3 to W6 have limits chosen from the captain test's figures (6.1% fewer runs, 26.8 to 29.6% all out, 1.62 times the time for club matches). Nothing is known yet about internationals or save size, so those limits are judgement.

## The eight-team career

A later step. It has its own season state, world state, off-screen matches, results and export, so each needs a new version. The engine, the draw function, the tiredness rule and the net run rate sums can be shared. Its world is the one the named speeds were written for.

## What the owner decided

All four on 30 December 2026.

1. **Which matches use the new engine at first?** Only the player's own, if C1 and C2 pass. If either fails, the computer captain is built first and every match moves together (item 392). **Both failed:** 6.9% fewer runs and 8.2% more wickets, against a limit of 5%.
2. **A new model version whose only change is that named speeds belong to one world?** Yes (item 393).
3. **How tired is a bowler for the next match?** By balls bowled, as in careers today (item 394).
4. **When a moment shortens a chase, what does the side that batted first get for net run rate?** The new target less one, over the shorter overs (item 395).
5. **Is the lower scoring acceptable?** Yes, for new careers (item 398).
6. **Which computer captain?** V3, with the existing review captain's answers (item 401).

Items 396 to 401 are logged in the record on `feature/umpires-one-day` and arrive here when `main` is merged in.
