# Unusual moments that count: one-day matches

**Status:** the engine is built on the branch `feature/moment-consequences-odi` and no player can reach it yet. The marks in section 2 were committed before any measured match was played. The results are in section 3.

The design is in [UNUSUAL_MOMENTS_CONSEQUENCES.md](UNUSUAL_MOMENTS_CONSEQUENCES.md). The figures are in `packages/data/src/moments` and are the same module that the other formats use.

## 1. What the engine does

A match set up with `LC_ODI_SETUP_V3` is played by `LC_ODI_MATCH_V2`. Its set-up carries the moment, and the validator works the moment out again from the match's name and refuses any other. The moment comes straight after the end of an over, as one `MOMENT_OCCURRED` event.

| Kind | Moments | What changes |
| --- | --- | --- |
| Rest | Bees, balloon, tent | Every player of both sides gets back 1,000 of 10,000 points of tiredness |
| Damp | Dog, sprinklers | Seam and turn are 1,500 of 10,000 lower for three overs of that innings |
| Overs lost | Toast, lights | First innings: 47 overs a side and the plain target. Second innings: 47 overs for the chasing side, with the target from the rain table |
| Scuffed pitch | Lost driver | Turn is 500 of 10,000 higher for the rest of the match |

Limits worth knowing:

- The frozen innings record always says 300 balls. The real number is in the match's state and in the event, and the engine ends a shorter innings itself.
- The fielding limits still change after overs 10 and 40.
- A bowler may still bowl ten overs. The rain rule allows a fifth of the innings, rounded up, and a fifth of 47 is ten.
- A tied match has no super over yet, because the super over accepts older set-ups only.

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

NOT RUN when this section was first committed.
