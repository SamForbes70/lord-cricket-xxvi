# The player's own career matches on the new engine: marks C1, C2 and C4

**Status:** run on 30 December 2026. C1 and C2 failed and C4 passed. Everything above "The result" was written before the run. The marks are those registered in [ADR 054](../../decisions/ADR-054-CAREERS-ON-T20-05.md) and have not changed. This page fixes what the ADR left open, before any result of this run was seen.

## How the marks are read

- **Careers.** The eight registered seeds, `lcxxvi-careers-v27-01` to `-08`, ten seasons each. They manage `team-02`, `05`, `08`, `11`, `14`, `17`, `20` and `23` in that order.
- **The world state is not needed first.** Each career is played on today's V26 with every match on auto. Every own league match is then played again on `LC_T20_MATCH_ROSTER_V4` with `calibrated-t20-06`: the same match, seed, ground, elevens and order. The career goes on from today's result. Match tiredness between matches stays as today (item 394), so V27 would pick from the same condition numbers.
- **Today's arm** is the career's own stored result: `calibrated-t20-03` and fixture captain V3. Each is played again and must give the stored scorecard, or the run stops.
- **The new arm** has the match screen's captain V9 on both sides, the computer's rule for reviews, and the career's moment by the new draw. V9 stands in for the player. A real player will score differently, and no run can measure that.
- **C1 and C2.** Runs, and wickets, a match: the mean over all matches of both innings together, new against today. Pass: the difference is within 5% of today's figure. The 95% interval over careers is reported beside it and does not decide the mark.
- **C4.** Decisions changed by review, a match, in the new arm: 0.35 to 0.65.
- Matches washed out in the career are in neither arm.
- The run is made once. The program was first tried for one season on another seed, `lcxxvi-careers-smoke`, which is in no result.

## Seen before

A look at 48 matches gave 5.6% fewer runs on the new engine (ADR 054). It used another seed, no careers and `calibrated-t20-05`.

## The result

Run once on 30 December 2026 at `c159354`: 8 careers, 80 seasons, 1,070 matches, 48 moments. Every match of today's arm gave the career's stored scorecard again.

| Mark | Today | New engine | Difference | 95% interval over careers | Result |
| --- | --- | --- | --- | --- | --- |
| C1 runs a match | 306.90 | 285.63 | 6.93% fewer | 8.3% to 5.6% fewer | **FAIL** (limit 5%) |
| C2 wickets a match | 12.97 | 14.03 | 8.18% more | 6.9% to 9.4% more | **FAIL** (limit 5%) |
| C4 decisions changed a match | none | 0.469 | | | **PASS** (0.35 to 0.65) |

All eight careers point the same way: 5.4% to 9.6% fewer runs, and 5.5% to 10.8% more wickets. The first innings falls from 161.8 to 151.7 and the second from 145.2 to 134.0. The side batting first is all out in 22% of matches, against 11% today.

So the player's own matches do not move alone. By the owner's item 392, the computer captain is built first and every match moves together. World state V27 was not started.

**How it was run.** Two processes. Careers 1, 2, 3, 5, 6 and 7 ran first. Careers 4 and 8 had just begun when their commands were stopped, because the commands would have reached a two-hour limit. No row of either had been written, and nobody had looked at any row. Both were started again from the beginning. All eight careers used the same code.

## What the computer captain needs

**A look at 96 matches, not a result.** Seed `adr054-look-02`, first season, computer clubs only, no moments, all on the new engine.

| Captain on both sides | Runs a match | Wickets a match | Time a match |
| --- | --- | --- | --- |
| Today's fixture captain V3 | 278.8 | 14.17 | 0.9 s |
| The match screen's V9 | 274.8 | 14.45 | 1.1 s |

[Inference] The two captains are close to each other, so most of the gap comes from the engine and not from who captains. Moving every match together should give a league one scoring level, but that level would be about 7% below today's careers. A new captain will not bring it back.

V3 can already finish a match on the new engine. `LC_FIXTURE_CAPTAIN_V4` would need:

1. **Stamina on the new scale.** V3 takes tiredness divided by 90 from a bowler's skill. On `-03` that is 5 points at most. On the new engine it can be 90, which outweighs skill.
2. **Effort by stamina.** V3 asks for the most effort from every bowler at the death below 4,000 points of tiredness, which on the new engine is stamina already spent.
3. **No orders for length.** The bowler chooses the ball, so V3's yorker order needs a decision: leave it out, as V9 does.
4. **Review answers,** from the existing review captain.
5. **A season measurement,** with marks registered first, as V3 had. A match takes about 0.4 s longer than today, so a season of computer matches takes longer too.

Computer matches and internationals must then move to the new engine in the same save version, with nothing planned for moments (item 370).

**Built and measured, 30 December 2026: it is no better than V3.** See [FIXTURE_CAPTAIN_V4](FIXTURE_CAPTAIN_V4.md), which also corrects point 1 above: bowlers are rarely tired enough at the start of an over for V3's fault to matter.
