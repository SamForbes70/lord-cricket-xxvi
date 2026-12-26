# Bowling speed and stamina trial: results

**Status:** phase 2a, a trial. Nothing here can be chosen in the game, and no contract or saved format changed. The marks were [written first](PACE_TRIAL_PASS_MARKS.md) and have not changed.

**Result:** seven of the eight match marks pass. **M2b fails: a bowler who can pass 160 does not help their side win.** The two overs at 160 cost the bowler about as much as they gain. The owner needs to choose what to do about that before phase 2b.

The project has no recorded ball speeds. Every speed and stamina number here is a design choice, not a fact about real cricket or real players.

## Results against the marks

Result seeds are repeats 200 to 211, with values and captain fixed at commit `6957582`. Intervals are 95%. "Not separated" means that the interval crosses the limit.

| Mark | Matches an arm | Measured | Limit | Result |
| --- | --- | --- | --- | --- |
| M1 first innings, new less old | 1,100 | -1.42 runs (-2.31 to -0.54) | within 4 | **PASS** |
| M1 first-innings wickets | 1,100 | +0.03 (-0.02 to 0.09) | within 0.3 | **PASS** |
| M1 chases won | 1,100 | -1.0 in 100 (-3.2 to 1.2) | within 5 | **PASS** |
| M2a an ordinary express bowler | 1,067 | +1.2 wins in 100 (0.3 to 2.1) | above 0, at most 5 | **PASS** |
| M2b a 160 bowler | 1,067 | **-1.2 wins in 100 (-3.0 to 0.6)** | above 0, at most 5 | **FAIL**, not separated from no effect |
| M3a captain v always flat out | 1,200 | 52.3% (49.5 to 55.2) of 1,158 decided | at least 50% | **PASS**, not separated |
| M3b captain v always Normal | 1,200 | 50.3% (47.5 to 53.2) of 1,152 decided | at least 50% | **PASS**, not separated |
| M3c captain v always Conserve | 1,200 | 51.1% (48.2 to 54.0) of 1,143 decided | at least 50% | **PASS**, not separated |
| M4 most overs reaching 160 | 1,067 and 582 stress | 3 and 3 | never more than 3 | **PASS** |
| M5 unwatched less watched, first innings | 1,200 | -3.44 runs (-4.14 to -2.73) | within 5 | **PASS** |
| M6 old results unchanged | 100 and the vectors | none differs | identical | **PASS** |

- M3b is a pass by a hair. Measured by seed, the captain's share is 50.3% (49.2 to 51.5). In tuning, the captain's share against each fixed effort was sometimes below half. The honest reading is that **effort choice is close to neutral**, except that always bowling flat out is a mistake (52.3%, 50.9 to 53.6 by seed).
- The frozen 100 set-ups contain no express bowler, so "new" and "new with no express bowler" are the same matches. M2 is the only test of express bowlers in play.

## How express bowlers and overs at 160 behave

| The tested bowler | Ordinary fast (138, best 142) | Express (147, best 153) | 160 bowler (149, best 161.5) |
| --- | --- | --- | --- |
| Overs a match | 3.72 | 3.72 | 3.21 |
| Runs an over | 7.68 | 7.50 | 6.88 |
| Wickets a match | 1.31 | 1.35 | 1.09 |

- **Overs at 160.** Of 1,067 matches, the 160 bowler reached 160 in one over in 361, two in 542 and three in 164. That is about five balls of 160 a match. The stress bowler (stamina rating 85, always flat out) had three such overs in 483 of 582 matches and never four.
- **Stamina.** When next on to bowl after one over at 160 the median was 68%, after two 40%, after three 24%. A bowler rated 50 for stamina is always under 40% after two.
- **The same ball at 160 and at 145.** Misses and edges rise from 12.0% to 16.0% over all batters. The odds ratio is 1.70 for batters rated under 40 against pace, 1.48 for 40 to 59, 1.31 for 60 to 74 and 1.20 for 75 and up.

**Why the 160 bowler does not help.**

1. Bowling at 160 leaves them tired, and the captain then bowls them half an over less. Their side concedes only 0.57 runs fewer (0.72 either way) and takes 0.08 fewer wickets.
2. A ball at 160 is worth little more than one at 153: 0.75 against 0.70 runs an over better than an ordinary ball. Express bowlers needed most of that effect to pass M2a, and the owner's 1.5 times at 160 is fixed. So the step at 160 itself is small: 1.43 times just below it, 1.5 at it.
3. Batters see 160 and attack a step less, which gives up runs but keeps wickets.

**What was tried after the result run.** On tuning seeds only (repeats 150 to 155, 582 matches an arm), the captain was changed to give a tired 160 bowler their full overs. Overs rose to 3.59 but wins did not improve: -1.5 in 100 (-3.6 to 0.5). With batters who do not react to speed it was -0.8 (-2.2 to 0.7). That change was dropped, so the candidate measured above is the one committed.

**Another finding, with no mark.** Unwatched matches have more successful chases than watched ones: 49.9% against 43.4%. Whether today's game has the same gap was not measured.

## The candidate

`calibrated-t20-05-c1` is `calibrated-t20-04` plus the parts below. Code: `scripts/step13/pace/pace-model.ts` and `packages/data/src/bowling-speed.ts`.

| Part | Value |
| --- | --- |
| Stamina cost a ball, stamina rating 50 | The design's table: 0.9% at 138 km/h, 1.8% at 150, 4.5% at 160. Times (150 less the rating) / 100 |
| Flat out | Costs at least 5 times the bowler's usual ball, up to the 160 price of 4.5% |
| Rest | 3% for each over in the field not bowled, 25% at the innings change |
| Lasting cost of an over at 160 | 36% at a rating of 50 cannot be won back in that match |
| Speed on misses and edges (basis points) | 0 at 145 km/h, 3,000 at 150, 3,600 just under 160, 4,055 (1.5 times) at 160 and above. Scaled by the batter's rating against pace: 100% at 50, 40% at 80 |
| Effort on misses and edges | 2,900 more flat out, 2,900 less at Conserve (1,000 in the old model). Effort no longer changes fours and sixes for pace bowlers |
| Tiredness | Up to 4,000 off misses and edges at no stamina, beside the old model's terms for accuracy, wides and movement |
| Limit | Speed and effort together never pass 7,000 |

**Changes from the approved design**, all made in tuning:

- **The lasting cost is new.** With the design's drain and rest alone, a very fit 160 bowler had four overs at 160.
- **Flat out costs much more for ordinary bowlers.** In the design's table it cost them almost nothing extra.
- **Flat out no longer gives away more fours and sixes, and speed adds no fours.** In `calibrated-t20-04` flat out is slightly worse than Normal and Conserve slightly better (0.14 worse and 0.17 better, in runs an over), so effort was not a useful choice.

**The captain** (`pace-captain.ts`) is today's V6, or the career's V3 for unwatched play, with these rules added. The fastest bowler opens. Flat out is for the new ball, a new batter, a tail-ender and overs 16 to 20. It must leave 45% before the death. Pace bowlers under 35% rest if someone else can bowl. It sees the other side's ball speeds and a label (Fresh, Tiring, Nearly spent), never the figure.

**No frozen file needed a change.** The harness makes the engine's own request, and adds the terms to a copy of the tactics rows for each length the ball could have. No draw is added. Tests show that with speed off it plays `calibrated-t20-04` ball for ball as the released game does.

## Speeds in the shipped worlds

| World | FAST bowlers | Express | Can pass 160 |
| --- | --- | --- | --- |
| Eight clubs | 11 | 1 | 0 |
| Three tiers | 36 | 4 | 2 |
| Three tiers with the star pack | 36 | 5 | 3, including Lachlan Stuart |

Over many made-up ids the rates are 12.4% express (about 1 in 8) and 3.05% able to pass 160 (about 1 in 33). Lachlan Stuart's id, `p103`, belongs to other bowlers in worlds without the star pack, so the named speed applies only with that pack.

## Tuning history

| Tuning seeds | What it showed | Change |
| --- | --- | --- |
| 100 | Four overs at 160 | Lasting cost added |
| 101 to 103 | Express bowlers gained nothing | A ball probe was written (`pace-probe.ts`) |
| 110 to 121 | Flat out was worth less than Normal | Stronger effort, dearer Flat out, a tiredness term |
| 112, 130 to 133 | Fours cancelled the misses; express still gained nothing | Fours removed; speed counts sooner after 145 |
| 140 to 142 | The captain beat all three fixed efforts | 150 and 160 values raised once more, then fixed |

The captain's death-over rule was also widened, before repeats 140 to 142, from express bowlers to all pace bowlers.

## Decisions for the owner

1. **What should a 160 bowler be worth?** They cannot both be spent after two overs and win more matches at the present strengths. Options: (a) accept that 160 is a spectacle and a gamble, not an advantage; (b) make two overs cost less, for example leaving an average bowler at about 50%; (c) make 160 stronger than 1.5 times, which needs the 0.7 limit raised as well. **Recommended: (b)**, because it keeps both the 1.5 and the 0.7 limit. It is untested, and the over limit (M4) would need a different guard.
2. **Is the small effect of effort acceptable?** The captain's edge over always bowling at Normal is about zero.
3. **Are the three changes from the design approved?**
4. **Are the new saved versions approved?** See [the list](PACE_PHASE_2B_VERSIONS.md), including whether to reserve an event for unusual moments.

## Checks

Run on the working tree of the commit that adds this document (base `7d2faa9`), one worker at a time.

| Command | Result |
| --- | --- |
| `npx tsc -b` | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npx vitest run tests/unit/bowling-speed.test.ts tests/unit/step13-pace-trial.test.ts --maxWorkers=1` | PASS, 16 tests |
| `npm run corpus:node`, then compared with `tests/fixtures/t20/node-corpus-oracle.json` | PASS, all 100 matches replay and none differs (elapsed time left out) |
| `npm run vectors:check` | PASS |
| `npm run generator:check` | PASS |
| `npx vitest run` on `generator`, `t20-match`, `t20-setup`, `t20-gameplay-model-v2`, `roster-t20-match` | PASS, with the next row 98 tests |
| `npx vitest run` on `calibrated-t20-04-release`, `calibrated-t20-04-exhibitions`, `stage-c-t2004-research`, `stage-c-t2004-round4` | PASS |
| Full unit suite, browser tests, one-day and five-day corpora | NOT RUN |

**M6 passes.** The only change under `packages` is the new speed file and its package entry.

## Running it again

```
node --import tsx scripts/step13/pace/pace-measure.ts old,plain,new,unwatched,swap-base,swap-express,swap-fearsome 200 1 <out>.json
node --import tsx scripts/step13/pace/pace-measure.ts stress,always-MAXIMUM,always-NORMAL,always-CONSERVE 200 1 <out>.json
node --import tsx scripts/step13/pace/pace-summary.ts <out>.json [...]
node --import tsx scripts/step13/pace/pace-probe.ts 160 110 [--fear]
```

The first was run for repeats 200 to 210, with `new,unwatched` for 211. The second was run for 200 to 205. Raw output is not committed.
