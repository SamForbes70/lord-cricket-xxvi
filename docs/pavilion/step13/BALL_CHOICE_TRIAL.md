# The bowler chooses the ball, trial: values and results

**Status:** values fixed on 26 December 2026, after tuning on repeats 250 to 280 and before any result run (commit `bdd96ff`). The result run is part done. The marks were [written first](BALL_CHOICE_PASS_MARKS.md). Nothing here can be chosen in the game.

The project has no recorded swing, seam or spin. Every number is a design choice, not a fact about real cricket or real players.

## Results so far

Still to come: the rest of B2b, and B3 to B6, B8, B12 and B14.

| Mark | Matches an arm | Measured | Limit | Result |
| --- | --- | --- | --- | --- |
| B1 first innings, new less old and less speed | 1,200 | -1.6 runs (-2.7 to -0.4) and -0.7 (-1.7 to 0.3) | within 4 | PASS |
| B1 wickets | 1,200 | +0.11 (0.05 to 0.18) and +0.10 (0.04 to 0.16) | within 0.3 | PASS |
| B1 chases won in 100 | 1,200 | -0.6 (-2.8 to 1.6) and +0.9 (-1.1 to 2.8) | within 5 | PASS |
| B2a bowler's choice against stock ball, signature, yorkers, short | 1,200 | 58.3%, 58.0%, 63.9%, 71.9% | at least 52% | PASS |
| B7a untouched user side | 100 | all identical | identical | PASS |
| B7b unwatched less watched | 1,200 | -2.1 runs (-2.8 to -1.3) | within 5 | PASS |
| B9 random caller | 1,200 | wins 42.4% | at least 40% | PASS |

## The values and why

Every number is in `packages/data/src/balls/pack.ts`. Sizes are basis points (10,000 is one step of log odds) on outcomes the delivery model already has. The first set was a guess. This lists what tuning changed, and why. Anything not listed kept its first value.

### What the bowler thinks a ball is worth

| Value | From | To | Why |
| --- | --- | --- | --- |
| Worth of 1,000 points on each outcome, thousandths of a run | miss 60, edge 25, pad 40, ground -60, dot 60, four -45, six -35 | miss 11, edge 10, pad 4, ground -13, aerial -9, dot 25, four -24, six -15, bowled 5, leg before 2 | Measured on 13,000 balls each at a good and a short length. The guesses were up to ten times too large, so bowlers chased the wrong balls |
| Worth of each length by stage | guesses | full -60 to -110, short -160 to -270, yorker 0 to 60 | Measured with no ball terms, then short made less attractive because bowlers used it too often |
| `spread`, how evenly a bowler mixes | 150 | 130 | At 90 a careless caller lost about 10 in 100, the limit of B9. At 130 it is about 7, and a good caller has something to gain |
| `planLean` | 120 | 170 | So that keeping one plan all match costs something (B2b) |

### When a ball works (B3 and B6)

The first set only made a ball weaker in the wrong place. B3 asks for it to be worse than the bowler's other balls there, so each now goes below zero.

| Value | From | To | Why |
| --- | --- | --- | --- |
| New ball, for swing | 130% falling to 40% by over 10 | 150% falling to -250% by over 9 | Swing has to be a mistake with the old ball |
| Old ball, for cutters | 30% rising to 110% | -170% rising to 230% | The same, the other way round |
| Seam and turn, by ground | 40% to 150% | seam -200% to 240%, turn -220% to 290% | Grounds have to matter |
| Batter attacking, for change of pace | -60, -50, -30, 80, 120% | -70, -70, -60, 80, 120% | A slower ball to a batter who is only pushing gains nothing |
| Seamers | 1,800 | 3,100 to 3,700 | They were below the bowler's other balls even on seaming grounds |
| Ball coming in with swing | pad 1,800, miss 900 | pad 2,600, miss 2,200 | A pad is worth little, so an inswinger had almost no effect |
| Arm ball | pad 1,600, miss 1,200, no cost | pad 2,600, miss 2,200, and four +900 always | Good on turning grounds, costly where the ball does not turn |
| Cutter leaving the batter | edge 1,500, miss 1,200, four -700 | edge 1,700, miss 1,500, four -900, and four -200 always | To reach 0.10 in the last ten overs |
| Slower ball | four -2,000, six -2,500 | four -1,700, six -2,000, and four +400, six +1,000 always | It was good everywhere |
| Stock spin ball | none | four +300 always | It was good everywhere |
| Straight ball | nothing | ground +700, four +1,000 when seen as straight; four +2,100, dot -800 after three in the last six; much harder for a batter from number eight down | A place to shine (the tail) and a place to fail (bowled again and again) |
| Bouncer | miss 1,800, edge 500 | miss 3,000, edge 2,000, fewer fair hits; after a bouncer, four +2,500, six +2,000, miss -2,000 | A real surprise once, a gift twice |
| Wrong 'un, carrom ball, flipper | wrong 'un and carrom followed the pitch | none follows it; each gains while unseen in the last six balls and loses 140% of that once seen twice | They work by surprise, which is what B3 asks of them |

### Lengths

| Value | Added | Why |
| --- | --- | --- |
| Full with the new ball | edge and miss 2,000, pad 1,500, four -2,000 (a spinner a little less) | Full had no good place |
| Full late on | four +1,200, six +2,000 | Full had no poor place |
| Full before that | dot +250, four -400 | A random caller bowls full often, and it lost too much |
| Good length to a batter attacking late | miss -1,000, dot -800, four and six +2,600 | The slot |
| Good length | four -700 | To stay ahead of the average of the others |
| Yorker late | dot +500, four and six -1,000 | A clear good place |
| Yorker after a yorker | dot -800, four +2,200, six +2,000 | A clear poor place |
| Any short ball | miss and edge 1,000, dot 2,000, four -1,000 | In `calibrated-t20-04` a short ball costs about half a run an over, so nobody would bowl one |
| First short ball in seven | miss 3,000, edge 2,000, dot 4,300, four and six -3,500, fewer fair hits | Surprise |
| Short after short | dot -500, four +1,200, six +800 | The batter is already back |
| Short terms, share | pace 125%, spin 112% | Spinners' short balls were most of a random caller's loss |

### Reading the ball, and the balance

| Value | From | To | Why |
| --- | --- | --- | --- |
| `expectPoints`, readiness gained from expecting the ball | 80 | 115 | A third ball the same was 0.91 times as likely to beat the bat. B4 needs 0.90 |
| Every ball | nothing | miss and edge -1,000, bowled and leg before -1,000, dot -1,800, four +1,000, six +500 | Brings runs and wickets back to the speed model's |
| Every ball to a batter only defending | nothing | dot +1,000, four -1,000 | They gained 0.24 runs an over, nearly all in easy chases, and chases won rose by about 5 in 100 |

## What the tuning seeds showed

These are not results. They come from the seeds the values were chosen on.

- New less speed over 800 matches: -0.4 runs, +0.06 wickets, 0.6 fewer chases won in 100.
- Always calling the best ball won 51.7% of 576. A random caller won 43.4% of 758.
- Three plans kept all match won 47.6% to 49.5% against bowler's choice.
- Every cell of B3 with enough balls was on its right side. The third same ball was 0.89 times as likely to beat the bat.

**Closest to their limits:** B4, the yorker plan in B2b, and B8's lower limit of half.

## How the result will be taken

Fixed before the run. Repeats 300 to 339, once, at the commit that fixes these values.

- **Matches:** B1 and B7b on 300 to 311. B2 and B9 on 300 to 305, both ways round. B8 on 300 to 319, both ways round. B12's three speed arms on 300 to 330 and its stress arm on 300 to 305. B14 on 300 to 339. B7a on the 100 matches of 300.
- **B3:** repeats 300 to 319, every second ball, each on two sets of random numbers. Four balls whose places are rare get more, on repeats not used above: carrom ball and in-cutter on 320 to 339, every ball, four sets; out-cutter and bouncer on 320 to 331, every ball, two sets.
- **B4** on 300 to 303, **B5** on 304 to 307, **B6** on 308 to 315, every second ball.
- **Reading B6:** the first gain must be above zero and at least 1.3 times the second. On tuning seeds swing with the old ball, and turn on flat grounds, were worse than a straight ball, so the second gain can be below zero. The first is then more than 1.3 times it. The marks did not foresee this, and the plain ratio would mean nothing.
- Several sets of random numbers on one ball are not quite independent, so B3's and B5's intervals are a little too narrow.
