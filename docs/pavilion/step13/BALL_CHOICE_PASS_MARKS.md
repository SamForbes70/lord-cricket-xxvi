# The bowler chooses the ball, trial: pass marks

**Status:** B1 to B13 were written and committed on 26 December 2026, before any trial code existed and before any run. B14 was added the same day, before any measuring run. These marks do not change afterwards. A mark that is missed is reported as missed.

This is stage 2 of the [design](BALL_CHOICE_DESIGN.md), which the owner approved with an edge of up to 5 wins in 100 for a user who calls every ball well, and one release with bowling speed. It is research only: no contract, saved format or shipped model changes. Every effect is a design choice; the project has no recorded swing, seam or spin data.

## What is compared

- **Old:** `calibrated-t20-04` with captain V6 on both sides.
- **Speed:** the speed trial's final model and captain, as merged. Lengths are the captain's.
- **New:** the speed model plus ball choice, with every bowler choosing each ball ("bowler's choice"), on both sides.
- Matches are the 100 frozen set-ups with seed suffix `-c1r<repeat>`, as in the speed trial. **Tuning:** repeats 250 to 299. **Result:** repeats 300 to 339, once, after the values are committed. Nothing is tuned on a result seed.
- Tuning does not start until the second speed trial's result is committed and merged. If the speed model later changes, this result is void.
- **The probe** plays matches of the new model and, before a ball, bowls that same ball several ways on the same random numbers. Value is 6 runs for a wicket less the runs, in runs an over, as in the speed trial.

## The marks

| | Comparison | Size | Pass | Why this number |
| --- | --- | --- | --- | --- |
| **B1** | New against old, and new against speed | 1,200 matches an arm | Both: first innings within 4 runs, first-innings wickets within 0.3, chases won within 5 in 100 | The speed trial's limits. Checking against both stops small shifts adding up |
| **B2a** | One side bowls one fixed ball, against bowler's choice: always the stock ball at a good length; always the signature ball; always a yorker; always short | 1,200 matches an arm, each seed both ways round | Bowler's choice wins at least 52% of decided matches in every arm | A ball bowled every time should clearly lose, not tie |
| **B2b** | One side keeps one plan all match: swing, yorkers, short, change of pace, and today's captain's lengths with the stock ball | As B2a | Bowler's choice wins at least 50% in every arm | A plan still mixes, so it may come close, but must not be the secret answer |
| **B3** | Each kind and length in the good place and the poor place named below, against the average of the other balls that bowler has | At least 10,000 balls a cell | Better by at least 0.10 runs an over in the good place, and worse by at least 0.10 in the poor place | Smaller than this, a player could never notice. Places are named now so that none can be picked after seeing results |
| **B4** | The third same ball in a row, against the same ball after two different ones | At least 10,000 pairs | Odds of a miss or edge at most 0.90 times | Big enough to feel. The present repeated-yorker rule gives about 0.75 after two |
| **B5** | What bowler's choice adds over the stock ball alone, for a bowler with control and variation 75 against one with 50 | At least 40,000 pairs | The better bowler gains more, with the whole 95% interval above zero | The owner asked for ability to count |
| **B6** | Swing's gain over a straight ball in overs 1 to 3 against overs 10 to 15. Turn's gain at the three most turning grounds against the three least | At least 10,000 balls a cell | Each at least 1.3 times as large, as log odds of a miss, edge or pad | Clear to a player, without making the ball useless elsewhere |
| **B7a** | A user side left alone, against the same side run by the computer | 20 matches | Ball for ball identical | It is one rule, so any difference is a fault |
| **B7b** | Unwatched against watched | 1,200 an arm | First innings within 5 runs | The speed trial's limit |
| **B8** | A good caller, who always calls the ball with the highest worth on public facts, against bowler's choice | 4,000 matches, 2,000 seeds both ways round | Wins more than half of decided matches, and no more than 5 wins in 100 above half | The owner's limit. 4,000 gives about 1.5 in 100 either way |
| **B9** | A careless caller, who calls any ball in the set at random, against bowler's choice | 1,200 matches | Loses no more than 10 wins in 100 below half | A beginner should not be ruined |
| **B10** | The largest total of the new terms on any outcome, speed and effort included | Every ball of every arm | Never above 7,000 basis points | The present limit |
| **B11** | Old results | Corpus and vectors | Identical | Nothing that exists may change |
| **B12** | With ball choice on, the speed trial's marks for an ordinary express bowler, a 160 bowler, and overs at 160 | 3,100 matches an arm, and 580 stress | As the speed trial: more wins but at most 5 in 100, and never more than 3 overs | Both features share the 7,000 limit, which could squeeze the speed effect |
| **B13** | Nothing given away | Tests | The chooser and the captains give the same answers whatever the read and movement results will be. The other side's view has no ball that has not been bowled | The owner's rule |

| **B14** | Halen Orinmere able to pass 160 and choosing his balls, against the same matches with him at an ordinary fast bowler's speed. Added later, see below | Every Moonstone Bay match in repeats 300 to 339, about 1,000 an arm | His side wins no more than 5 in 100 more, and he never has more than 3 overs with a ball at 160 | The owner's limits for a 160 bowler, held for the one player testers will meet |

"Wins in 100 above half" is the share of decided matches, in percent, less 50.

## Halen Orinmere (B14)

**Added on 26 December 2026** after the owner approved Halen Orinmere (`p143`, Moonstone Bay, eight-club world) being able to pass 160. No other mark changed. No arm had been measured and nothing had been tuned. The code had been tried on two probe matches and, in the unit tests, on several plays of one set-up, all on repeat 250, a tuning seed.

- **His speed in the trial:** usual 149.0, best 161.5 km/h, the speed trial's 160 bowler. The owner approved passing 160, not these exact figures. His ratings and stamina (56) are his own.
- **He plays in every arm of every mark.** On 26 December the owner put him in Moonstone Bay's suggested eleven for the new version, in place of the side's specialist bowler with the lowest bowling score. He bats last. Every arm uses that eleven, so the same sides meet in both halves of each comparison. That includes the old model, where speed does not exist. Before this answer the other arms left him out. This was written during tuning and before any result run, and no limit, size or other mark changed.
- **Where B12 swaps a bowler's speed,** the swap applies to the tested bowler, who is Halen when his side is tested. Otherwise he keeps his own speed.
- **Four arms on the same seeds, all with ball choice on both sides:** him at 160 speed, at an ordinary fast bowler's speed (138.0, best 142.0), at his present speed, and the eleven that today's rule suggests, without him.
- **Reported separately:** his side's wins in each arm and the differences; his overs, runs and wickets; his overs at 160; and the balls he chose. Only the comparison with ordinary speed is marked.
- With about 1,000 matches the interval is near 2 wins in 100 either way. A small gain or loss will not be separated from zero, and will be reported that way.

## The good place and the poor place (B3)

| Ball | Good place | Poor place |
| --- | --- | --- |
| Straight (pace stock) | A tail-ender on strike | Bowled three or more times in this bowler's last six balls |
| Spin stock ball | The three most turning grounds | The three least turning grounds |
| Outswinger, inswinger | Overs 1 to 3 | Overs 10 to 20 |
| Out-seamer, in-seamer | The three grounds with most seam | The three with least seam |
| Out-cutter, in-cutter | Overs 10 to 20 | Overs 1 to 3 |
| Slower ball, overspinner, quicker one | A batter attacking (aggression 3 or 4) | A batter not attacking (aggression 2 or less) |
| Bouncer | None from this bowler in the last six balls | The ball after a bouncer |
| Arm ball | The three most turning grounds | The three least turning grounds |
| Wrong 'un, carrom ball, flipper | None from this bowler in the last six balls | Two or more in the last six |
| Yorker | Overs 16 to 20 | The ball after a yorker |
| Full | Overs 1 to 3 | Overs 16 to 20 |
| Good length | Overs 1 to 15 | A batter attacking in overs 16 to 20 |
| Short | None in this bowler's last six balls | The ball after a short ball |

Kinds are compared with the other kinds in the set, each at the length the bowler would choose for it. Lengths are compared with the other lengths, with the stock ball.

## How they are read

- A mark is judged on the measured value. The 95% interval is given beside it, and a value whose interval crosses the limit is called "not separated" as well as pass or fail. B5 alone needs its whole interval.
- Where a seed is played both ways round, the interval comes from the average of the two.
- If a cell in B3 has fewer than its planned balls, it is reported as short, not passed.
- Also reported, with no mark: how often each ball is bowled, comes out right and is read; the share of wickets it takes; how often a wicket ball follows two or more of another kind; and whether better batters are hurt more by surprise.

## What tuning may and may not change

**May:** the sizes in the ball pack, who has which ball, and how sharply the bowler prefers the better ball.

**May not:** the 7,000 limit, the three answers, the ball list, the speed trial's values, the draws and their order, or these marks. The bowler's choice may not see how a ball will come out.

## Changes from the design's proposed marks

B3's cells grew from 2,000 to 10,000 balls, because 2,000 could not separate 0.10 runs an over, and its places are now fixed. B5 moved from matches to the probe for the same reason. B2 names its arms. B13 and B14 are new.
