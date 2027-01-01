# The computer captain for career matches on the new engine

**Closed, 30 December 2026: nothing uses V4.** It failed its marks (section 2). The owner accepted the lower scoring for new careers (item 398) and chose V3 with the existing review captain's answers (item 401). V4's files stay so that the measurement can be run again. The rest of this page is as it was written before those answers.

`LC_FIXTURE_CAPTAIN_V4`, owner item 392: marks C1 and C2 of [ADR 054](../../decisions/ADR-054-CAREERS-ON-T20-05.md) failed, so the computer captain is built before careers move. **Nothing in the game changes here.** No career or international match uses V4, there is no new save version, and the owner sees the result first.

**Not settled by this test.** The new engine gives about 7% fewer runs a match than careers have today ([the result](CAREERS_OWN_MATCHES.md)). The owner has been asked about that and has not answered. No mark below accepts it. The level against today is reported beside the marks.

## 1. Registered before any measurement

### What V4 is

V4 is V3 with four changes, those listed in [CAREERS_OWN_MATCHES](CAREERS_OWN_MATCHES.md), section "What the computer captain needs". V3 and every older captain stay as they are.

1. **Choice of bowler.** V3's rule, with stamina read as the match screen's captain V9 reads it: a rating point off for every 4.5% of stamina spent, and a pace bowler under 35% rests while someone else can bowl. V3 takes a point off for every 0.9%.
2. **Effort.** V9's rule: flat out for the first over, a new batter, a tail-ender and overs 16 to 20, and only if enough stamina is left afterwards.
3. **Length.** No orders. The bowler chooses the ball.
4. **Reviews.** The existing review captain (`LC_T20_REVIEW_CAPTAIN_V1`) answers from the public note.

Batting plans are V3's, unchanged. V4 has no setting to choose, so there are no tuning seeds and there is no second round.

### What is played

- **Seasons.** 4 careers of 4 seasons on today's newest world state (V26), base seeds `lcxxvi-captain-v4-01` to `04`, managed clubs `team-03`, `team-09`, `team-15` and `team-21`, everything on auto. Every club match of every season that was not washed out is then played again from what the career stored: the same match id, seed, ground, elevens and order. About 2,700 fixtures. As in the last test, the replay of today's match must give the stored scorecard, or the run stops.
- Each fixture is played five times: today (V3 on `calibrated-t20-03`); on the new engine (`calibrated-t20-06`) with V3 on both sides, V4 on both sides, and V4 against V3 each way round.
- **Between tiers.** 12 first-season blocks, base seeds `lcxxvi-captain-v4-cross-01` to `12`: every club against every club of the next tier, home and away, everyone fit, once with V3 on both sides and once with V4. 3,072 fixtures.
- Matches between computer clubs have no unusual moments (item 370). V3 has no answer to a review, so in every arm the review captain answers for it.
- Seed `lcxxvi-captain-v4-smoke` is for trying the program and is used for nothing.

### Marks

All must hold. A mark is judged on the measured figure, unless it names the interval. Intervals are normal 95% intervals over fixtures.

| Mark | What must hold | Why this limit |
| --- | --- | --- |
| 1. Seasons finish | Every fixture of all 16 seasons finishes with V4 on both sides | One match that cannot finish stops a career |
| 2. Legal | No bowler over 4 overs, none bowls two overs running, the keeper never bowls, and no innings ends early for want of a bowler. Counted from the match's events, not taken from the engine's own checks | These are the laws of the game, so the limit is none |
| 3a. Tired bowlers | At most 5% of overs with V4 are started by a pace bowler under 35% stamina | 35% is the game's own line for "nearly spent". 5% is one over an innings |
| 3b. Best bowlers | The mean skill of the bowler, over all overs, is higher with V4 than with V3, with the whole interval above zero | V3's fault on the new engine is that tiredness outweighs skill. If this does not rise, the fault is still there |
| 3c. Flat out | V4 never asks for flat out below the stamina at which the engine refuses it | Such an order does nothing, so any at all is a mistake |
| 4. Better than V3 | V4's share of wins against V3 on the same engine, both ways round, has an interval wholly above 50% over all tiers, and in no tier wholly below it. No winner counts as half | V3's own mark against V2 (item 336) |
| 5a. Between tiers | The share of decided matches the upper tier wins moves by no more than 3 points from V3's on the same engine, tier 1 against 2 and tier 2 against 3 | The mark V3 was held to |
| 5b. Home and away | The share of decided matches the home club wins moves by no more than 3 points from V3's on the same engine, over all tiers | The captain knows nothing about home, so it should not move. 3 points is the same limit as 5a |
| 6a. Scoring | Runs a match and wickets a match are each within 5% of V3's on the same engine | The limit of C1 and C2. V4 must not add to the gap the owner is deciding on |
| 6b. All out | Sides are bowled out in no more than 30% of second innings in any tier | The owner accepted about one in four (item 283), and V3 was held to 30% |
| 7. Time | A season's club matches take no more than 25% longer with V4 than with V3 on the same engine, in processor time | V3's own mark against V2 |
| 8a. Review answers | Every answer V4 gives equals the review captain's answer to a copy of the public note, and unit tests show that the note alone decides it | Computer clubs may use only public information |
| 8b. Decisions changed | 0.35 to 0.65 a match | C4's limits. The owner asked for one in two |
| 9. Same seed, same match | One fixture in ten is played again with V4 and gives the same last event hash, every time | The project's rule |

**Reported without a mark.** Runs, wickets and time against today's matches. The new engine itself costs more time a match than today's, which a captain cannot change.

### Seen before registering

- Seed `adr054-look-02`, 96 first-season matches on the new engine: V3 gave 278.8 runs, 14.17 wickets and 0.94 s a match; the match screen's V9 gave 274.8, 14.45 and 1.12 s. V4 borrows two of V9's rules, so marks 6a and 7 are not blind.
- The 1,070 matches of the last test: 6.9% fewer runs and 8.2% more wickets than today, and 0.469 changed decisions a match. Mark 8b is not blind.
- V4 itself has not been written or run.

### Not covered

- **Tiredness between matches.** The replays use the elevens of today's careers, so what V4 does to later elevens, form, prizes, promotion and titles is not seen. That needs careers which carry V4 inside them, which is part of the next save version and is not started.
- Internationals, the player's own choices as captain, edited careers, and seasons after the fourth.

### Added after the program was tried, before the measured run

The programs are `scripts/step13/careers/captain-v4-measure.ts` and `captain-v4-summary.ts`. One season and one between-tiers block of the smoke seed were played to test them, and their figures were seen: V4 won 49.7% against V3 (46.1 to 53.3). Nothing was changed because of it: not V4, not a mark.

## 2. Result, 30 December 2026: V4 fails

**V4 is not measurably better than V3 on the new engine.** It fails marks 3b and 4 and meets the others. All must hold, so by section 1 this is a fail. No mark was moved and there was no second round. Run at `0baaf38`: 2,527 fixtures played again in 16 seasons (161 of the 2,688 scheduled were washed out), and 3,072 fixtures between tiers. Intervals are 95%. The figures as printed: [fixture-captain-v4-summary.txt](fixture-captain-v4-summary.txt).

| Mark | V3, new engine | V4 | Result |
| --- | --- | --- | --- |
| 1. Seasons finish | | all 2,527 fixtures | PASS |
| 2. Legal | | no break of the laws | PASS |
| 3a. Overs started nearly spent | 0.00% | 0.00% | PASS, but it tested nothing: see below |
| 3b. Mean skill of the bowler | 346.83 | 346.83, change -0.01 (-0.05 to 0.03) | **FAIL** |
| 3c. Flat out below the floor | | none | PASS |
| 4. V4's wins against V3 | | 50.4% (49.6 to 51.1); by tier 50.2, 50.6, 50.4 | **FAIL** |
| 5a. Upper tier wins, tier 1 against 2 | 71.3% | 69.7%, change -1.6 points | PASS |
| 5a. Upper tier wins, tier 2 against 3 | 54.9% | 54.7%, change -0.1 points | PASS |
| 5b. Home wins | 52.2% | 53.2%, change +1.0 points | PASS |
| 6a. Runs a match | 287.48 | 285.21, 0.8% fewer | PASS |
| 6a. Wickets a match | 13.74 | 13.80, 0.4% more | PASS |
| 6b. All out in second innings, tiers 1 / 2 / 3 | 29.6 / 27.5 / 26.8% | 29.2 / 29.1 / 25.7% | PASS, close to the limit of 30% |
| 7. Processor time for a season's club matches | 147 s | 152 s, 3.6% longer | PASS |
| 8a. Review answers | | all equal the review captain's | PASS |
| 8b. Decisions changed a match | | 0.449 | PASS |
| 9. Same seed, same match | | 254 of 254 | PASS |

### Against today, no mark

| | Today | V3, new engine | V4, new engine |
| --- | --- | --- | --- |
| Runs a match | 306.19 | 6.1% fewer | **6.9% fewer** |
| Wickets a match | 13.02 | 5.5% more | **6.0% more** |
| All out in second innings, tiers 1 / 2 / 3 | 22.3 / 22.0 / 20.7% | 29.6 / 27.5 / 26.8% | 29.2 / 29.1 / 25.7% |
| Time for a season's club matches | 91 s | 147 s | 152 s, 1.67 times today |

The lower scoring comes with the engine under either captain. V4 does not bring it back and takes off a little more. Whether that level is acceptable is the owner's decision and is still open.

### Why V4 gains nothing

- **V3's fault was overstated.** [CAREERS_OWN_MATCHES](CAREERS_OWN_MATCHES.md) said tiredness can take 90 points off a bowler and outweigh skill. It can, but bowlers are rarely that tired when an over starts. A look after the result, 36 matches of the smoke seed: pace bowlers started an over with 98.7% stamina at the middle and never under 50.9%, and V4 picked a different bowler from V3 in 111 of 1,401 overs.
- So the rest rule never applied, and mark 3a could not fail.
- [Inference] Mark 3b could hardly move: the four-over limit means both captains use nearly the same bowlers for nearly the same number of overs, in a different order.
- V4 asks for flat out in 42% of overs and V3 in 22%. V4 also gives up V3's yorkers at the death. Together these cost the batting side about 2 runs a match and win nothing that can be measured. Their separate effects were not measured.

### What is left

- V4 is legal, repeatable and quick enough, and it answers reviews, which V3 cannot. It has not earned its place as a better captain.
- No career or international match uses V4 or the new engine, and save version V27 is not started. Both wait for the owner.
