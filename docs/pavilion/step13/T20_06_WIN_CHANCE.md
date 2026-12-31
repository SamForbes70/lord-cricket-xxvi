# Likely total and win chance on `calibrated-t20-06`

**Status:** marks registered on 31 December 2026, before any match of this measurement was played. Nothing below "The result" existed when the rest was written.

## The question

`calibrated-t20-06` is `calibrated-t20-05` with other named speeds, but it is played by the three-tier world's clubs, on elevens a career picks. May it read `-05`'s table (`T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN`, 100 first innings of the eight-club world), or does it need its own?

## What is played

- Two new three-tier careers on world state V27, as the game starts a career, with everything on auto for season 1. Seeds `lcxxvi-t20-06-table` and `lcxxvi-t20-06-chase`. Seed `lcxxvi-t20-06-smoke` is for trying the program and is used for nothing.
- Every league match of the season that was not washed out, all three tiers, is then played again on `LC_T20_MATCH_ROSTER_V4`: the same match, seed, ground, elevens and order, with the match screen's captain V9 and the review captain on both sides, and no moment. This is the match a player sees, with V9 standing in for the player.
- `table`: the first innings make the table for `-06`, by the method of `scripts/pavilion-t20-expectation.ts`.
- `chase`: neither table has seen these matches. They are the test of both.

## Marks

| | What, on the `chase` matches | Pass |
| --- | --- | --- |
| S1 | Win chance at the start of every over of every chase: Brier score with `-05`'s table less the score with `-06`'s own | at most 0.005 worse |
| S2 | Likely total with `-05`'s table after 0, 5, 10 and 15 overs of the first innings: the mean of the forecast less the mean of the total made | within 5 runs at each of the four |

- **Both hold:** `-06` reads `-05`'s table. **Either fails:** `-06` reads its own.
- If it reads its own, that table must itself hold S2, and must beat always saying the share of chases won (Brier). If it does not, no likely total and no win chance is shown, and the owner is told.
- The forecast is unrounded, so that rounding to the nearest 5 on the screen does not decide a mark. Innings that had ended by the point are left out.
- How often each band of forecasts came true is reported beside the marks and decides nothing.
- 0.005 is judgement: in the four `-05` evaluations (`docs/pavilion/b9`) the wrong table cost 0.018 to 0.064. Five runs is the step the screen shows.

## Seen before

In the own-match test of [CAREERS_OWN_MATCHES.md](CAREERS_OWN_MATCHES.md) the first innings averaged 151.7 on `-06` with captain V9 on both sides. `-05`'s table opens at 153.0. So S2 after 0 overs was likely to hold before this was written.

## The result

Not run yet.
