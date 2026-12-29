# Unusual moments that count: one-day matches

**Status:** the engine is built on the branch `feature/moment-consequences-odi`, and new one-day matches between the world's clubs start on it there. It is in force once that branch merges. The marks in section 2 were committed before any measured match was played. The results are in section 3. A larger second sample, section 4, settled the scuffed pitch as a pass and three lost overs as a miss. Section 5 chose one lost over instead, which is in force from `LC_MOMENT_CONSEQUENCES_V2`. Sections 2 to 4 were played with three, on `LC_MOMENT_CONSEQUENCES_V1`.

The design is in [UNUSUAL_MOMENTS_CONSEQUENCES.md](UNUSUAL_MOMENTS_CONSEQUENCES.md). The figures are in `packages/data/src/moments` and are the same module that the other formats use.

## 1. What the engine does

A match set up with `LC_ODI_SETUP_V3` is played by `LC_ODI_MATCH_V2`. Its set-up carries the moment, and the validator works the moment out again from the match's name and refuses any other. The moment comes straight after the end of an over, as one `MOMENT_OCCURRED` event.

| Kind | Moments | What changes |
| --- | --- | --- |
| Rest | Bees, balloon, tent | Every player of both sides gets back 1,000 of 10,000 points of tiredness |
| Damp | Dog, sprinklers | Seam and turn are 1,500 of 10,000 lower for three overs of that innings |
| Overs lost | Toast, lights | First innings: 49 overs a side and the plain target. Second innings: 49 overs for the chasing side, with the target from the rain table |
| Scuffed pitch | Lost driver | Turn is 500 of 10,000 higher for the rest of the match |

Limits worth knowing:

- The frozen innings record always says 300 balls. The real number is in the match's state and in the event, and the engine ends a shorter innings itself.
- The fielding limits still change after overs 10 and 40.
- A bowler may still bowl ten overs. The rain rule allows a fifth of the innings, rounded up, and a fifth of 49 is ten.
- A tied match goes to a super over as before. The super over itself is not shortened.
- The export is `LC_ARCHIVE_V17_ODI_MOMENTS`, with the standing orders' journal when there are any. V9 and V13 refuse such a match, and V17 refuses every other.
- Saved matches, imported rosters, scenarios, tournaments, tours, auctions, rain and review matches keep the engine they had.

## 2. Marks, written before measuring

**The measure.** Each seed is played once without a moment, and once for each of the four kinds in each innings, in the same over. The model is `calibrated-odi-01`, both sides use the suggested elevens and the one-day tactical captain, and the clubs, the ground and the overs come from the seed's number. The shift is the winning chance of the side that bats first with the moment, less its chance without. A tie counts as half.

**The sample.** Seeds 1 to 1,200, once. No seeds are added after the results are seen.

| Mark | What must hold |
| --- | --- |
| 1 | For each kind, the average shift is no more than 2.0 points either way. The two innings are weighted as the game deals them |
| 2 | For all kinds together, weighted as the game deals them, the side batting first gains or loses no more than 1.0 point |
| 3 | The same for the club named first: no more than 1.0 point |

The average decides PASS or FAIL. The 95% interval is given beside it, with whether it lies inside the mark, because 1,200 seeds cannot settle a shift close to a mark. Each innings is also reported on its own, without a mark.

**Expected.** Rest, damp and scuffed pitch should pass. Overs lost in the first innings may not: the side batting first has planned for fifty overs and learns late that it has 47, while the chasing side knows from its first ball.

**Before these marks.** The script was tried on seeds 900,000 to 900,009 to check that it runs and to time it. Only the time was read, and those seeds are not in the sample.

## 3. Results

Played once, on 28 and 29 December 2026, with the engine at `b405b40`: seeds 1 to 1,200, and 9 matches for each seed. All figures are points of winning chance for the side batting first, with the 95% interval in brackets. Without a moment that side wins 51.0%.

| Mark | What | Shift | Verdict | Interval |
| --- | --- | --- | --- | --- |
| 1 | Rest | +0.27 (-0.65 to +1.19) | PASS | All inside 2.0 |
| 1 | Damp | +0.11 (-0.56 to +0.77) | PASS | All inside 2.0 |
| 1 | Overs lost | +1.43 (-0.06 to +2.92) | PASS | Crosses 2.0 |
| 1 | Scuffed pitch | +1.05 (-0.03 to +2.13) | PASS | Crosses 2.0 |
| 2 | Side batting first, all kinds | +0.62 (-0.15 to +1.38) | PASS | Crosses 1.0 |
| 3 | Club named first, all kinds | +0.14 (-0.63 to +0.90) | PASS | All inside 1.0 |

**What this does and does not show.** Every mark passes on its average. Rest and damp are settled. Overs lost, scuffed pitch and mark 2 are not: this sample cannot rule out a true shift a little beyond the mark. All of them lean the same way, towards the side batting first, though no interval excludes zero.

| Kind | Innings | Shift | Results changed | Runs, first and second innings | Share of moments that count |
| --- | --- | --- | --- | --- | --- |
| Rest | First | +0.25 (-0.98 to +1.48) | 5.5% | -0.1 and +0.5 | 18.6% |
| Rest | Second | +0.29 (-0.87 to +1.45) | 5.5% | 0.0 and -0.2 | 18.6% |
| Damp | First | +0.88 (-0.04 to +1.79) | 3.1% | +2.2 and +1.1 | 12.6% |
| Damp | Second | -0.67 (-1.51 to +0.18) | 3.3% | 0.0 and +1.0 | 12.6% |
| Overs lost | First | +1.08 (-1.25 to +3.42) | 18.4% | -11.8 and -7.9 | 6.2% |
| Overs lost | Second | +1.54 (-0.02 to +3.10) | 9.2% | 0.0 and -7.4 | 18.8% |
| Scuffed pitch | First | +1.25 (-0.16 to +2.66) | 7.8% | -2.3 and -4.0 | 6.5% |
| Scuffed pitch | Second | +0.83 (-0.20 to +1.87) | 4.6% | 0.0 and -1.6 | 6.2% |

- Damp passes partly because its two innings pull opposite ways: it helps whoever is batting.
- The expectation in section 2 was wrong. Overs lost in the first innings did not favour the chasing side.
- A moment comes in 4.2% of one-day matches, and one that counts in 3.1%.
- The planned moment happened in 98% to 99% of matches. In the rest the innings ended first, or no safe over came.

The measure is the computer captain against itself. How a person's choices change these figures was not measured.

**To repeat it:** `node --import tsx scripts/moments/odi-measure.ts <rows.json> 1 1200`, then `node --import tsx scripts/moments/odi-measure-summary.ts <rows.json>`. It took about 100 minutes. The rows are not committed.

## 4. A second, larger sample: marks, written before measuring

Section 3 could not settle two kinds, overs lost and the scuffed pitch. They are played again on new seeds.

- **What is played:** those two kinds only, with the same script, engine, figures and captains. Rest and damp are settled and are not played again, so marks 2 and 3 are not measured here.
- **The sample:** seeds 10,001 to 18,000, once. No seeds are added after the results are seen, and the rows of section 3 are not mixed in.
- **Pass:** the average shift of each kind is no more than 2.0 points either way, as in mark 1. A kind is called settled only if its whole 95% interval is inside 2.0.
- **If a kind misses:** the miss is reported, and its figure is changed only under a new table version, measured on other seeds.
- **Expected:** intervals of about 0.6 points either side for overs lost, and 0.4 for the scuffed pitch. Both should pass.

Nothing had been played on these seeds when this was written.

### Result

Played once on 29 December 2026 with the engine at `1820f64`, in 32 parts of 250 seeds. **Overs lost misses its mark.** The whole interval is beyond 2.0 points, towards the side batting first. The scuffed pitch passes and is settled. The first sample's PASS for overs lost, section 3, was within its own uncertainty and is not confirmed.

The full output of `scripts/moments/odi-measure-summary.ts`:

```
8000 seeds, 10001 to 18000. Without a moment the side batting first wins 49.1%.
The game: a moment in 4.21% of matches, one that counts in 3.07%.
B OVERS_LOST innings 1: 1.86 (0.93 to 2.80); happened 99.0%, result changed 20.0%, runs -11.8 and -8.7, dealt 6.2%
B OVERS_LOST innings 2: 2.98 (2.35 to 3.62); happened 98.6%, result changed 10.4%, runs 0.0 and -8.0, dealt 18.8%
MARK 1 OVERS_LOST: 2.71 (2.10 to 3.31) FAIL, whole interval outside
B SCUFFED_PITCH innings 1: 1.36 (0.79 to 1.93); happened 99.0%, result changed 8.2%, runs -2.2 and -3.6, dealt 6.5%
B SCUFFED_PITCH innings 2: 1.62 (1.21 to 2.03); happened 98.8%, result changed 4.7%, runs 0.0 and -1.5, dealt 6.2%
MARK 1 SCUFFED_PITCH: 1.49 (1.05 to 1.92) PASS, whole interval inside
```

The expectation above was wrong for overs lost. Its figure is not kept: see section 5.

### Why three overs favour the side batting first

Read from the same matches, with 500 of them (seeds 10,001 to 10,500) played again to look at every ball. None of this was a mark.

- **There is no fault in the target or the limit.** In all 492 of those chases that lost overs, the new target is exactly the rain table's, worked out again apart from the engine. No innings passed its 282 balls, and both captains are told the shorter limit.
- **The target falls by less than the overs were worth to this captain.** The rain table (owner decision 368) takes 9.5 runs off on average. Keeping the needed rate the same would take 16.4 off, so the rate needed goes up, from 5.47 to 5.70 an over. The table expects a side with wickets left to score faster to make up for it.
- **The captain does not speed up that much.** It bats the same way for any needed rate from 4.2 to 7.5 an over. In overs 41 to 47 a chase scores about 6.1 an over, and a first innings about 7.4. Of the 22 chases in that check that were won in fifty overs and lost in 47, 17 ran out of balls with wickets left.
- **The earlier the moment, the smaller the cut and the greater the harm.** After overs 8 to 11 the target falls by 8.1 and the side batting first gains 4.5 points. After overs 20 to 23 it falls by 10.4 and the gain is 1.1. The timing figures are noisy: after over 24 the gain is 2.7.
- **In the first innings both sides lose three overs and no table is used.** The side batting first loses 11.8 runs. It still gains a little, most likely because its captain attacks in its last ten overs whatever the score, while the chasing captain again waits for the needed rate to rise.

The size of the loss is therefore the thing to change. The table is the owner's decision and the captain is shared with every other match.

## 5. A smaller loss: marks, written before measuring

- **What is played:** overs lost only, at two sizes, 2 overs and 1 over, beside each other. The engine, captains, clubs, overs and script are those of section 4. The size on trial is an option of the script, `--overs-lost=2,1`. The game's table still says three while this is measured.
- **Seeds:** 20,001 to 28,000, once. None has been used before, and none is added after the results are seen.
- **The measure:** as in section 2, the shift for the side batting first, with the two innings weighted as the game deals them.
- **The rule:** the larger number of overs whose whole 95% interval is inside 2.0 points, either way, is chosen. If neither qualifies, nothing is chosen, and that is reported.
- **If one is chosen,** the table changes to it under a new version. No other figure changes.

**Expected.** If the shift goes with the number of overs, 2 overs should come to about 1.8, with an interval that may cross the mark, and 1 over to about 0.9, inside it.

**Before these marks.** The new option was tried on seeds 900,000 to 900,009. A loss of three through the option gives the same matches as the table's own three, and every match agreed with the whole engine. Only that and the time were read.

### Result

Played once on 29 December 2026 with the engine and script at `b2a1ac8`, in 32 parts of 250 seeds. **Two overs miss. One over passes, with its whole interval inside 2.0, so one over is chosen.**

The full output of `scripts/moments/odi-measure-summary.ts`:

```
8000 seeds, 20001 to 28000. Without a moment the side batting first wins 48.2%.
The game: a moment in 4.21% of matches, one that counts in 3.07%.
B OVERS_LOST 2 innings 1: 1.66 (0.80 to 2.52); happened 99.1%, result changed 16.9%, runs -7.7 and -5.9, dealt 6.2%
B OVERS_LOST 2 innings 2: 2.44 (1.83 to 3.04); happened 98.6%, result changed 9.2%, runs 0.0 and -5.5, dealt 18.8%
MARK 1 OVERS_LOST 2: 2.24 (1.67 to 2.82) FAIL, interval crosses the mark
B OVERS_LOST 1 innings 1: 0.81 (-0.02 to 1.63); happened 99.1%, result changed 15.7%, runs -4.0 and -3.3, dealt 6.2%
B OVERS_LOST 1 innings 2: 1.11 (0.56 to 1.65); happened 98.7%, result changed 7.7%, runs 0.0 and -2.7, dealt 18.8%
MARK 1 OVERS_LOST 1: 1.03 (0.52 to 1.54) PASS, whole interval inside
```

- Two overs came out a little worse than expected, 2.24 and not 1.8. Its interval crosses the mark, so it is a miss on its average and not a settled one.
- One over still favours the side batting first by about 1 point, and that is not chance: the interval leaves out zero. It is inside the mark and is accepted as it is.
- Marks 2 and 3, all kinds together, were not measured again. Section 3 passed them with three overs lost, a larger shift than this one.
