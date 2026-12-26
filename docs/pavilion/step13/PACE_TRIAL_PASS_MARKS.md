# Bowling speed and stamina trial: pass marks

**Status:** written and committed before the first measuring run. These marks do not change afterwards. A mark that is missed is reported as missed.

This is phase 2a of the approved speed and stamina design (owner items 290 to 293). It is a trial: nothing here can be chosen in the game, and no saved format changes. The project has no recorded ball speeds, so every speed and stamina effect is a design choice and none is checked against real cricket.

## What is compared

- **Old:** `calibrated-t20-04` with today's computer captain (V6) on both sides.
- **New:** the candidate `calibrated-t20-05-c1`: the same model with bowling speed, the stamina drain and recovery, and the effect of speed on the batter, played by the candidate captain on both sides.
- Both play the same matches from the same seeds: the frozen 100 T20 set-ups with the suggested elevens, and further seeds made from them by a suffix (`-c1r<repeat>`), as earlier model work did.
- **Tuning seeds** are repeats 100 to 199. **Result seeds** are repeats 200 and up. No value is tuned on a result seed. If a value changes after a result run, the result run is void, is reported as such, and is done again on repeats not yet used.

## The marks

| | Comparison | Matches | Pass |
| --- | --- | --- | --- |
| M1 | Old against new with no express bowler playing (any express bowler is given an ordinary fast bowler's speed) | 1,000 an arm | Mean first innings within 4 runs, first-innings wickets within 0.3, and chases won within 5 in 100 |
| M2a | The same side with one fast bowler made an ordinary express bowler (usual 147, best 153 km/h), ratings unchanged | 1,000 an arm | That side wins more often, but by no more than 5 in 100 |
| M2b | The same with a bowler who can pass 160 (usual 149, best 161.5 km/h) | 1,000 an arm | As M2a |
| M3a | One side always flat out, against the new captain | 400 to screen, 1,000 for the result | The captain wins at least half of the decided matches |
| M3b | One side always at Normal, against the new captain | As M3a | As M3a |
| M3c | One side always at Conserve, against the new captain | As M3a | As M3a |
| M4 | Overs at 160 or more by one bowler in one match, over every match of M2b and a stress run (a 160 bowler with a stamina rating of 85, always flat out) | 1,000 and 400 | Never more than 3. An over counts if any ball in it reaches 160.0 |
| M5 | Matches nobody watches (one plan an over) against watched ones (a plan a ball), both on the new model | 1,120 an arm | Mean first innings within 5 runs |
| M6 | Old results | All | The 100-match corpus and the replay vectors are byte-identical |

## How they are read

- A mark is judged on the measured value itself. The 95% interval is given beside it, and a value whose interval crosses the limit is called "not separated" as well as pass or fail.
- In M2 the bowler is the first FAST bowler, by player id, in the eleven of the side being tested. Sides alternate, and a match with no FAST bowler on the chosen side uses the other side or is skipped.
- In M3 each seed is played twice, once with each side as the captain's. Everything but effort is the captain's on both sides. Flat out is not offered below 20% stamina, so the "always flat out" side then bowls at Normal.
- M5 differs from the design in one way: it uses the same single-match set-ups, not 20 career seasons, because careers are not part of this phase. The career check belongs to phase 4.
- Also reported, with no mark: stamina left after a spell at 160, how often misses and edges happen at 160 against the same ball at 145, and what the ball does to batters of different ratings.

## Limits on tuning

- Every new term, together with the effort terms, stays within 7,000 basis points (0.7 logit), the owner's limit.
- At 160 or more, the odds of a miss or an edge are 1.5 times for a batter rated 50 against pace. That value is the owner's and is not tuned.
- A bowler with an ordinary stamina rating (50) is spent after two overs at 160: under 40%, where the best speed starts to fall. That is the owner's and is not tuned away.
- No random draw is added, removed or moved.
