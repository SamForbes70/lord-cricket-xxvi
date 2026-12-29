# T20 moments that count: the measurement

**Status:** the marks are written and nothing has been measured against them yet.

Unusual moments now have real consequences in new T20 matches ([ADR 052](../../decisions/ADR-052-MOMENTS-THAT-COUNT.md)). This checks that they are fun and not unfair.

## What is played

3,000 seeds: the 100 frozen set-ups on repeats 400 to 429, used for nothing else. The game's own engine, `LC_T20_MATCH_V5` on `calibrated-t20-05`, with captain V9 on both sides and Halen Orinmere in Moonstone Bay's eleven.

Each seed is played five times: once without a moment, and once with each of the four kinds. The innings and the over come from the game's own draw. The random numbers are the same in all five, so the only difference is the moment. `scripts/step13/moments/t20-moments-measure.ts` does it.

| Kind | Moments | What it does |
| --- | --- | --- |
| Rest | Bees, balloon, tent | Every player gets 1,000 points of stamina back, out of 10,000 |
| Damp ball | Dog, sprinklers | For three overs the pitch helps swing, seam and turn by 1,500 points less, out of 10,000 |
| Over lost | Burnt toast, lights | One over a side in the first innings; one over of the chase in the second, with the target from the rain table |
| Scuffed pitch | Lost driver | 500 points more turn for the rest of the match |

These are the figures of `LC_MOMENT_CONSEQUENCES_V1`. The wombat, the kangaroo and the proposal do nothing, which a unit test checks.

## The marks

The change is in chases won in 100, with the moment less without it. A tie counts as half. A gain for the chasing side is a loss of the same size for the side batting first, so one number covers both.

| | What | Pass |
| --- | --- | --- |
| **M1** | Each kind, over both innings together | Within 2 in 100 of no change, either way |
| **M2** | All four kinds together, each counted as often as its moments come (3, 2, 2 and 1) | Within 1 in 100 of no change, and the 95% interval includes no change |

- A mark is judged on the measured value. If its interval crosses the limit, it is also called not separated.
- The two innings of each kind are shown apart, for information. They have no mark, because the owner's mark is about the average.
- **If a kind misses,** its figures may be changed under a new table version and measured again on repeats 430 to 459. The marks stay, and the first result stays in this paper.

**Before the run.** M1 is the mark in the owner's paper. M2 puts a number on its second half, "neither side gains overall". The script was first tried on 32 seeds of repeat 2, to check that it plays the same matches as the engine does from the first ball, and to see how long it takes. Those 32 seeds said nothing certain, but the damp ball and the lost over leaned towards the side batting first. M2 was written after that was seen.

**Not covered.** People do not play like captain V9. What a player does with a rest or a damp ball is not measured.
