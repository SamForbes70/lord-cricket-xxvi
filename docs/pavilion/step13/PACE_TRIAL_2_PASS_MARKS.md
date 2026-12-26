# Bowling speed and stamina, second trial: pass marks

**Status:** written and committed before any run of the second trial. These marks do not change afterwards, and a missed mark is reported as missed.

The [first trial](PACE_TRIAL.md) missed M2b: a bowler who can pass 160 did not help their side win. The owner then approved the three design changes (item 303) and, **as a trial only**, a milder cost for overs at 160 (item 302, option b). Nothing is adopted until the owner has seen these results.

## What changes

- **The spent rule.** Two overs at 160 leave a bowler with a stamina rating of 50 at about half. **Stated range: 45% to 55%**, both straight after the second over and after any length of rest, when all twelve balls are at 160.0 and at least one over is rested between the two. This replaces "under 40% after two overs".
- **The guard on a fourth over.** Each over at 160 has a lasting cost, and each one costs more than the last. A bowler rated 85 is then too tired to reach 160 after three. This is a tiredness curve and not a rule that counts to three. Its shape is, however, chosen to give that answer: a bowler rated well above 85 could still have a fourth. The highest rating among FAST bowlers in the shipped worlds is 80.
- **What may be tuned:** that curve, the drain table, the tiredness term, the speed terms below 160, and how the captain uses a tired or 160 bowler.
- **What may not:** 1.5 times the odds at 160 for a batter rated 50, the scaling by batter rating, the 7,000 basis point limit on speed and effort together, and the draws.

## The marks

M1 to M6 and their limits are those of the [first trial](PACE_TRIAL_PASS_MARKS.md), read in the same way. Only the numbers of matches change.

| Mark | Pass | Matches an arm |
| --- | --- | --- |
| M1 old v new, no express bowler | First innings within 4 runs, wickets within 0.3, chases within 5 in 100 | 1,200 |
| M2a ordinary express bowler | More wins, by no more than 5 in 100 | About 3,100 |
| M2b 160 bowler | More wins, by no more than 5 in 100 | About 3,100 |
| M3a, b, c captain v always flat out, Normal, Conserve | At least half of decided matches | 1,200 |
| M4 overs reaching 160 by one bowler | Never more than 3 | Every M2b match, and about 580 stress matches |
| M5 unwatched v watched | First innings within 5 runs | 1,200 |
| M6 old results | Identical | The 100-match corpus and the vectors |

**Why 3,100 for M2b.** In the first trial the paired difference in wins had a spread of 29.5 in 100. Separating 1.5 wins in 100 from zero needs 1,488 matches an arm for an interval of 1.5 either way, and 3,040 for four chances in five of seeing such an effect. So 32 repeats are used, about 97 matches each.

M2b is judged on the measured value, as before. It is also reported as **separated** from zero only if its whole interval is above zero.

## Seeds and conduct

- **Tuning:** repeats 162 to 199 only. None has been used before.
- **Result:** repeats 212 to 243, once, after the values are committed. M1, M3, M5 and the stress run use the first of these.
- All planned repeats are run and reported, whatever the early ones show.
- If M2b fails, that is the result. Nothing is tuned on a result seed and there is no second result run.
- The report includes how the captain uses the 160 bowler: overs bowled, overs at 160, when in the innings they come, and stamina afterwards.
