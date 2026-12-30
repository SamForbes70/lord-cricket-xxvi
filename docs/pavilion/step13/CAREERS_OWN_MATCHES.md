# The player's own career matches on the new engine: marks C1, C2 and C4

**Status:** written on 30 December 2026, before the run. The marks are those registered in [ADR 054](../../decisions/ADR-054-CAREERS-ON-T20-05.md) and have not changed. This page fixes what the ADR left open, before any result of this run was seen.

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

Not run yet.
