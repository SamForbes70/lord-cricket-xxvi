# Bowling speed and stamina, second trial: results

**Status:** a trial (item 302). Nothing is adopted until the owner has seen this, and nothing here can be chosen in the game. The marks were [written first](PACE_TRIAL_2_PASS_MARKS.md) and have not changed.

**Result:** every mark passes. **A bowler who can pass 160 now helps their side win:** 2.1 more wins in 100 (1.2 to 3.0) than an ordinary fast bowler. That is the mark the [first trial](PACE_TRIAL.md) failed.

The project has no recorded ball speeds. Every speed and stamina number is a design choice, not a fact about real cricket or real players.

## Results against the marks

Result repeats start at 212, with values and captain fixed at commit `7223276`. Intervals are 95%. "Separated" means the whole interval is on the right side of the limit.

| Mark | Matches an arm | Measured | Limit | Result |
| --- | --- | --- | --- | --- |
| M1 first innings, new less old | 1,200 | -0.7 runs (-1.6 to 0.1) | within 4 | **PASS**, separated |
| M1 first-innings wickets | 1,200 | +0.04 (-0.01 to 0.09) | within 0.3 | **PASS**, separated |
| M1 chases won | 1,200 | -1.0 in 100 (-3.0 to 1.1) | within 5 | **PASS**, separated |
| M2a an ordinary express bowler | 3,104 | +0.8 wins in 100 (0.3 to 1.3) | above 0, at most 5 | **PASS**, separated |
| M2b a 160 bowler | 3,104 | **+2.1 wins in 100 (1.2 to 3.0)** | above 0, at most 5 | **PASS**, separated |
| M3a captain v always flat out | 1,200 | 51.2% (48.3 to 54.1) of 1,133 decided | at least 50% | **PASS**, not separated |
| M3b captain v always Normal | 1,200 | 50.5% (47.6 to 53.4) of 1,136 decided | at least 50% | **PASS**, not separated |
| M3c captain v always Conserve | 1,200 | 51.7% (48.8 to 54.6) of 1,131 decided | at least 50% | **PASS**, not separated |
| M4 most overs reaching 160 | 3,104 and 582 stress | 3 and 3 | never more than 3 | **PASS** |
| M5 unwatched less watched, first innings | 1,200 | -2.4 runs (-3.1 to -1.6) | within 5 | **PASS**, separated |
| M6 old results unchanged | 100 and the vectors | none differs | identical | **PASS** |

- The frozen set-ups contain no express bowler, so M1 and M5 say nothing about express bowlers in play. M2 is the only test of that.
- **No mark covers this:** unwatched matches still have more successful chases than watched ones, 49.9% against 43.1%. It matters for careers, not for single matches.

**Effort is still close to neutral.** Averaged by seed, the captain's share is 51.1% (49.8 to 52.5) against always flat out, 50.5% (49.5 to 51.5) against Normal and 51.6% (50.2 to 53.0) against Conserve. Only the last is clearly above half. So choosing effort well gains a person little.

## What two and three overs at 160 cost

Two overs at 160 leave a bowler with a stamina rating of 50 at about 49.5%, inside the stated 45% to 55%. It was under 40% in the first trial.

| Stamina, on average | 160 bowler in M2b | Stress bowler (rating 85, always flat out) |
| --- | --- | --- |
| Next on after one over at 160 | 82% | 87% |
| Next on after two | 57% | 67% |
| After three | 12% | 30% |

**The guard on a fourth over is a tiredness curve, not a rule that counts to three.** Each over at 160 takes more than the one before: 15%, then 35.5%, then 56% at a rating of 50, and none of it comes back in that match. A bowler rated 85 is left too tired to reach 160 again. The curve was, however, shaped to give that answer. A bowler rated well above 85 could still have a fourth. The highest rating among fast bowlers in the shipped worlds is 80.

## How the captain uses the 160 bowler

| | Ordinary fast (138, best 142) | Express (147, best 153) | 160 bowler (149, best 161.5) |
| --- | --- | --- | --- |
| Overs a match | 3.72 | 3.72 | 3.72 |
| Runs an over | 7.86 | 7.65 | 6.90 |
| Wickets a match | 1.33 | 1.39 | 1.22 |
| Runs their side concedes, against the ordinary bowler | | 1.07 fewer (0.86 to 1.28) | 2.29 fewer (1.92 to 2.66) |

- **They now bowl their full share.** In the first trial they lost half an over a match to tiredness, which cancelled the gain.
- **Overs at 160:** three in 62% of matches, two in 29%, one in 9% and none in 9 of 3,104. That is 2.5 overs and about nine balls of 160 a match.
- **When:** the first over of the innings in 91% of matches, then mostly overs 16 and 18. Before the death they are used for a new batter or a tail-ender.
- **They save runs and do not take more wickets.** Batters see 160 and attack a step less, so they score less and also get out less.
- **It helps more when defending a total** (+2.7 wins in 100, 1.5 to 3.9) than when bowling first (+1.5, 0.1 to 2.8).

## What changed from the first trial

| Part | First trial | Now |
| --- | --- | --- |
| Lasting cost of overs at 160, rating 50 | 36% each | 15%, then 20.5% more for each further over |
| An over at 160 | Could be started with any number of balls left | Whole or not at all: once paid for, the rest of the over is flat out too, and it is not started with fewer than four balls left |
| Choosing the next bowler | The base captain saw all of the tiredness | It sees a fifth of it, or "spent" below 35% |

Everything else is the first trial's, including 1.5 times the misses and edges at 160 and the 7,000 limit. No draw, frozen file or saved format changed.

**Tuning** used repeats 162 to 177 only. The new cost with the old captain still failed M2b (-1.7, 162 to 169). With the new captain it was +2.5 (1.0 to 4.0) over 1,164 matches. The captain was chosen partly on those seeds, so that figure was expected to be high, and the result is lower.

## Limits

- **M2b compares one bowler with an ordinary one of the same ratings,** put into the frozen set-ups. The eight-club world that single matches use has one express bowler and none who can pass 160.
- **The captain here is built on V6.** The game's new captain, V8, chases differently. A speed-aware captain on top of V8 is not measured, and nor is the bowler's choice of ball.
- **Nobody has played it.** Whether 160 feels frightening is a question for people.

## Conduct

- One result run of every planned repeat: M2 on 212 to 243, M3 and stress on 212 to 217, M1 and M5 on 212 to 223.
- The run was stopped by a two-hour limit after M2, M3, stress and four repeats of M1 and M5. The other eight were then run with the same command and code. Two that were part way through were started again. No finished repeat was run twice or left out.
- M2, M3 and M4 were read once complete, before M1 and M5 had finished. Nothing was changed afterwards.

## Decisions for the owner

1. **Adopt these values for the playtest?** Recommended: yes.
2. **Should a bowler in the single-match world be able to pass 160?** If not, nobody at the playtest will see one. Recommended: give Halen Orinmere, that world's one express bowler, a speed above 160.
3. **Is a small gain from choosing effort acceptable for now?** Recommended: yes, and ask the playtesters whether it feels like a real choice.

The build order is in [PACE_PHASE_2B_VERSIONS.md](PACE_PHASE_2B_VERSIONS.md).

## Checks

Run on commit `3ab4a1c` plus this document, one worker at a time. The code is that of `7223276`.

| Command | Result |
| --- | --- |
| `npx tsc -b`, `npm run typecheck`, `npm run lint` | PASS |
| `npx vitest run tests/unit/bowling-speed.test.ts tests/unit/step13-pace-trial.test.ts --maxWorkers=1` | PASS, 17 tests |
| `npm run corpus:node`, then compared with `tests/fixtures/t20/node-corpus-oracle.json` | PASS, none of the 100 matches differs (elapsed time left out) |
| `npm run vectors:check`, `npm run generator:check` | PASS |
| `npx vitest run` on `generator`, `t20-match`, `t20-setup`, `t20-gameplay-model-v2`, `roster-t20-match` | PASS |
| `npx vitest run` on `calibrated-t20-04-release`, `calibrated-t20-04-exhibitions`, `stage-c-t2004-research`, `stage-c-t2004-round4` | PASS |
| Full unit suite, browser tests, one-day and five-day corpora | NOT RUN |

## Running it again

```
node --import tsx scripts/step13/pace/pace-measure.ts swap-base,swap-express,swap-fearsome <repeat> 1 <out>.json
node --import tsx scripts/step13/pace/pace-measure.ts stress,always-MAXIMUM,always-NORMAL,always-CONSERVE <repeat> 1 <out>.json
node --import tsx scripts/step13/pace/pace-measure.ts old,plain,new,unwatched <repeat> 1 <out>.json
node --import tsx scripts/step13/pace/pace-summary.ts <out>.json [...]
```

Raw output is not committed.
