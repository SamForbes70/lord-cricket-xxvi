# The bowler chooses the ball, trial: values and results

**Status:** a trial. Nothing here can be chosen in the game. The marks were [written first](BALL_CHOICE_PASS_MARKS.md). Values were fixed at commit `bdd96ff`, after tuning on repeats 250 to 280, and the result was taken once on repeats 300 to 339.

**Result:** every measured mark passes. One sentence of B13, about the other side's view, was not tested, because the trial has no screens.

**In play:** a person who always calls the best ball wins 51.4% of matches against a side whose bowlers choose for themselves. One who calls balls at random wins 42.4%. Bowling the same ball every time wins 28% to 42%.

The project has no recorded swing, seam or spin. Every number is a design choice, not a fact about real cricket or real players.

## Results against the marks

Intervals are 95%. "Separated" means the whole interval is on the right side of the limit. For B2, B8 and B9 the measured value is the share of decided matches. The interval in brackets is from the average of each seed's two matches, so its centre can differ a little from the share.

| Mark | Size | Measured | Limit | Result |
| --- | --- | --- | --- | --- |
| B1 first innings, new less old | 1,200 an arm | -1.6 runs (-2.7 to -0.4) | within 4 | **PASS**, separated |
| B1 first innings, new less speed | 1,200 | -0.7 runs (-1.7 to 0.3) | within 4 | **PASS**, separated |
| B1 wickets, less old and less speed | 1,200 | +0.11 (0.05 to 0.18), +0.10 (0.04 to 0.16) | within 0.3 | **PASS**, separated |
| B1 chases won in 100, less old and less speed | 1,200 | -0.6 (-2.8 to 1.6), +0.9 (-1.1 to 2.8) | within 5 | **PASS**, separated |
| B2a bowler's choice v stock ball | 1,200 | 58.3% (57.2 to 60.9) | at least 52% | **PASS**, separated |
| B2a v signature ball | 1,200 | 58.0% (56.6 to 60.5) | at least 52% | **PASS**, separated |
| B2a v always yorkers | 1,200 | 63.9% (62.7 to 66.8) | at least 52% | **PASS**, separated |
| B2a v always short | 1,200 | 71.9% (70.7 to 75.0) | at least 52% | **PASS**, separated |
| B2b v swing plan | 1,200 | 52.4% (51.3 to 54.9) | at least 50% | **PASS**, separated |
| B2b v yorker plan | 1,200 | 51.1% (49.8 to 53.5) | at least 50% | **PASS**, not separated |
| B2b v short plan | 1,200 | 53.5% (52.1 to 55.8) | at least 50% | **PASS**, separated |
| B2b v change of pace plan | 1,200 | 51.7% (50.2 to 53.7) | at least 50% | **PASS**, separated |
| B2b v captain's lengths, stock ball | 1,200 | 60.1% (59.2 to 63.2) | at least 50% | **PASS**, separated |
| B3 every ball and length in its place | 12,220 balls or more a cell | see below | 0.10 runs an over each way | **PASS** in all 40 cells, 39 separated |
| B4 third same ball, odds of a miss or edge | 45,746 pairs | 0.88 times | at most 0.90 | **PASS**. No interval; the two halves gave 0.881 and 0.884 |
| B5 gain from choice, bowler of 75 less bowler of 50 | 92,080 pairs | +0.14 runs an over (0.10 to 0.19) | interval above 0 | **PASS** |
| B6 swing, overs 1 to 3 against 10 to 15 | 13,910 or more | 0.19 against -0.09 | at least 1.3 times | **PASS**, as read below |
| B6 turn, most against least turning grounds | 22,979 or more | 0.23 against -0.06 | at least 1.3 times | **PASS**, as read below |
| B7a untouched user side | 100 matches | 100 identical ball for ball | identical | **PASS** |
| B7b unwatched less watched | 1,200 | -2.1 runs (-2.8 to -1.3) | within 5 | **PASS**, separated |
| B8 always the best ball | 4,000 | 51.4% (50.9 to 52.8) of 3,785 | above 50%, at most 55% | **PASS**, separated |
| B9 any ball at random | 1,200 | 42.4% (39.0 to 42.8) of 1,134 | at least 40% | **PASS**, not separated |
| B10 largest total | every ball of every arm | 7,000 | 7,000 | **PASS**. The limit is reached and holds |
| B11 old results | 100 matches and the vectors | none differs | identical | **PASS** |
| B12 ordinary express bowler | 3,100 | +0.8 wins in 100 (0.3 to 1.3) | above 0, at most 5 | **PASS**, separated |
| B12 160 bowler | 3,100 | +1.5 wins in 100 (0.5 to 2.6) | above 0, at most 5 | **PASS**, separated |
| B12 most overs at 160 | 3,100 and 600 stress | 3 and 3 | never more than 3 | **PASS** |
| B13 nothing given away | tests | chooser, captains and batters' plans the same whatever the ball will do | identical | **PASS** for these. The other side's view: **NOT RUN** |
| B14 Halen Orinmere at 160 less at ordinary speed | 1,000 | +2.7 wins in 100 (0.9 to 4.5), most overs at 160: 3 | at most 5, and 3 | **PASS**, separated |

- **B6's reading was fixed before the run but not in the marks.** The old ball makes swing worse than a straight ball, and flat grounds do the same to turn, so the second gain is below zero and a plain ratio means nothing. See "How the result will be taken".
- **B13's last sentence belongs to the shipped version.** That build needs its own test that no view shows a ball before it is bowled.
- B11 was run on the fixed values just before they were committed. Later commits changed only this document and a test.

### Every ball in its place (B3)

Runs an over better, or worse, than the average of the other balls that bowler has.

| Ball | Good place | Poor place | | Ball | Good place | Poor place |
| --- | --- | --- | --- | --- | --- | --- |
| Straight | 0.28 | -0.21 | | Overspinner | 0.18 | -0.15 |
| Outswinger | 0.39 | -0.15 | | Quicker one | 0.19 | -0.21 |
| Inswinger | 0.30 | -0.19 | | Arm ball | 0.31 | -0.17 |
| Out-seamer | 0.24 | -0.37 | | Wrong 'un | 0.31 | -0.23 |
| In-seamer | 0.31 | -0.30 | | Carrom ball | 0.39 | -0.37 |
| Out-cutter | 0.20 | -0.38 | | Flipper | 0.18 | -0.31 |
| In-cutter | 0.29 | -0.41 | | Yorker | 0.37 | -0.32 |
| Slower ball | 0.33 | -0.11 | | Full | 0.33 | -0.26 |
| Bouncer | 0.35 | -0.44 | | Good length | 0.18 | -0.14 |
| Spin stock ball | 0.16 | -0.16 | | Short | 0.30 | -0.50 |

The slower ball's poor place is the one cell not separated (-0.14 to -0.07).

## Halen Orinmere

He was in Moonstone Bay's eleven in every arm. These are their 1,000 matches.

| | At 160 | Ordinary speed | His present speed | Without him |
| --- | --- | --- | --- | --- |
| His side wins, in 100, a tie as half | 64.5 | 61.9 | 63.0 | 53.5 |
| Overs, runs an over, wickets a match | 3.74, 5.85, 1.26 | 3.72, 6.37, 1.31 | 3.72, 6.22, 1.35 | |

- **At 160 against his present speed:** 1.5 more wins in 100 (-0.3 to 3.3), not separated from zero.
- **Picking him matters far more than his speed.** His side wins 11.0 more in 100 (8.7 to 13.3) at 160 than without him, and most of that is there at his present speed. No mark covers this. The trial did not measure how much is there without ball choice.
- **Overs at 160:** none in 5 matches, one in 146, two in 629, three in 220.
- **What he bowls:** out-seamers 45% of balls, bouncers 23%, outswingers 20%, straight 12%.

## What it looks like in a match

- Balls came out right 78% of the time. Batters were fooled by 33% and picked 18%.
- **Surprise works on everyone.** Better batters are fooled by 35% of balls they have hardly seen and 16% of ones they have seen three times or more in six. For weaker batters it is 45% and 26%.
- 21% of bowlers' wickets came from a ball that followed two or more of another kind to that batter.
- Every kind is used. The rarest is the carrom ball, 0.7% of all balls, because few bowlers have one.

**No mark covers this:** chases succeed 3.5 more times in 100 (1.3 to 5.7) unwatched than watched.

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
