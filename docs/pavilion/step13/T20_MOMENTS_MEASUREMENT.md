# T20 moments that count: the measurement

**Status, 29 December 2026:** every kind passed its mark on the first run, and so did all four together. One pass, the scuffed pitch, is not separated from the limit. No figure was changed.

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

These are the figures of `LC_MOMENT_CONSEQUENCES_V1`, and V2 has the same ones for T20: it changed only the overs a one-day match loses. The wombat, the kangaroo and the proposal do nothing, which a unit test checks.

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

## The result

Run on 29 December 2026: 3,000 seeds, 15,000 matches, repeats 400 to 429. The marks were committed first, in `5d79a9a`. Without a moment the chasing side won 52.05 in 100.

| | Change in chases won in 100 | 95% interval | Mark | Verdict |
| --- | ---: | ---: | --- | --- |
| **M1** Rest | 0.00 | -0.17 to 0.17 | Within 2 | **Pass** |
| **M1** Damp ball | +0.37 | -0.47 to 1.21 | Within 2 | **Pass** |
| **M1** Over lost | -0.03 | -1.26 to 1.20 | Within 2 | **Pass** |
| **M1** Scuffed pitch | -1.10 | -2.14 to -0.06 | Within 2 | **Pass, not separated:** the interval reaches just past the limit |
| **M2** All kinds together | -0.05 | -0.54 to 0.44 | Within 1, and no change inside the interval | **Pass** |

**By innings, for information.** These have no mark.

| | Moment in the first innings | Moment in the second innings | Matches with a different winner |
| --- | ---: | ---: | ---: |
| Rest | +0.07 (-0.12 to 0.25) | -0.07 (-0.35 to 0.21) | 0.4 in 100 |
| Damp ball | -1.67 (-2.87 to -0.46) | +2.32 (1.16 to 3.48) | 7.9 in 100 |
| Over lost | +0.93 (-1.11 to 2.96) | -1.01 (-2.37 to 0.36) | 15.1 in 100 |
| Scuffed pitch | -1.04 (-2.70 to 0.62) | -1.16 (-2.41 to 0.09) | 11.2 in 100 |

## What it says

- **A rest does almost nothing.** It changed the winner in 1 match in 250. It is fair, but a player will hardly feel it.
- **A damp ball helps the side that is batting,** by about two wins in 100. It passes because it is as likely to come in either innings, so the two cancel. In a chase alone it is 2.32, more than the average the mark allows.
- **A lost over favours nobody that this run can see.** A side that lost one in the first innings made 7.75 fewer runs.
- **The scuffed pitch leans a little towards the side batting first.** It is the only kind whose interval leaves out no change.
- **A different winner is not the same as an unfair one.** Any change to a match also changes what follows it, so some results swap each way.

The moment came in about 99 matches in 100 where it was planned. In the rest no safe over was left, or the innings had ended.

**How it was run.** A two-hour limit on the machine stopped the run after repeat 420, and it went on from repeat 421 with nothing played twice. The figures were looked at once on the way, at 2,100 seeds. Nothing was changed, and the run went on to the 3,000 it was planned for.
