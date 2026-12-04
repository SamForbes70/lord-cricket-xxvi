# Stage E slice E2: the second registered red-ball round (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the red-ball engine (`LC_RED5_01`), the generator, `DELIVERY_DRAW_REGISTRY`, the probability packs, the model registry, every default, captain and set-up, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-e/fit-e2/` and is never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** The owner chose a second registered red-ball round before any release (E1, [section 6](E1_RED_BALL_CALIBRATION.md), option 3), relayed on 4 December 2026: add a term for twos and threes and separate bowled and lbw terms, pre-register, fit on E1's splits, choose, then measure and compare with E1's `e4` and `synthetic-alpha-01`. At registration three E1 questions were **open owner decisions**: the captain's follow-on and declaration rule, weather by default, and the A11 team-spread experiment. The owner answered them later the same day; see Amendment 1. The exhibition AI opponent's bowling-plan defect is fixed in a separate pull request; the harness keeps its `cleanBowlingPlan` workaround.

**Base.** Branch `stage-e/red-ball-round-2` from `main` at `c6b553c` (E1 merged as #253), 4 December 2026.

**Candidate name.** `calibrated-red-ball-02` (E1's chosen candidate was the research name `calibrated-red-ball-01`). A research name only: nothing is registered under it. Candidates are called f0 to f8 so that they are not confused with E1's e0 to e8.

## Headline

- **Fit:** the registered second round ran eight steps (no early stop) and chose **f6**, `calibrated-red-ball-02`, by validation J. The choice was committed before measurement.
- **Measurement (captain V1, 1,000 matches):** **33 of 60** headline metrics within ±5% of train and **25 of 60** of validation, against E1's `e4` 20 and 20 and `synthetic-alpha-01` 3 and 4. Validation J 50 against 638 and 4,611.
- **The targeted misses are closed:** singles -1.0% of train (e4 +38.5%), bowled share +3.0% (e4 +32.1%), lbw share -3.1% (e4 -7.5%). Draws 22.8% and innings victories 19.0% now lie inside the real intervals.
- **Still missing:** first innings 12% short, the fourth-innings target 23% low and the chase won too often (50% against 30%), run outs, stumpings and team spread; 27 misses on train and 35 on validation, all listed.
- **Amendment 1 (owner's answers):** the research captain V2 makes 600-plus first innings (7.1%) and 350-plus targets (21.5% of matches) possible and moves the chase toward real, but overshoots draws (28.7%) and still enforces the follow-on 88% of the time: a V3 step is proposed before any game change. A11: D1's team-spread offset is far too strong in red-ball (k = 4 overshoots real spread). Weather stays off by default; with it, draws reach 41%.
- **Nothing is registered or changed in the game;** the holdout was not read.

## 1. Data, splits and metrics

- **Data and splits: E1's, unchanged.** Cricsheet `tests_json.zip` (SHA-256 `9c55ae54c51c632e997c77a97faa7af81676b7474a0bace4417a591de016504c`); train 2009-11-24 to 2020-12-31 (460 matches), validation 2021 to 2023 (117), holdout 2024-01-01 onward (118, ids and dates only, never parsed). The split file [`e1-splits.json`](e1-splits.json) is unchanged: a fresh extraction wrote a byte-identical copy.
- **One addition to the record.** The fold (`e1-real-extract.py` and `red-ball-metrics.ts`, kept in step by the shared fixture) now also counts **bowled and lbw wickets separately by phase** (`bowled`, `lbw`, beside E1's `bowledLbw`). The real train and validation records were extracted again into `/home/user/lcx-data/e2/` (outside the repository); every E1 metric is unchanged on them (checked: only the six new per-phase metrics differ, which E1's files lack). Game records carry the same fields (`LC_E1_TEST_GAME_RECORDS_V2`).
- **New per-phase metrics:** `bowledPer10Overs`, `lbwPer10Overs`, `onePct`, `twoThreePct` (share of legal balls with a bat score of 2 or 3). The 60 headline metrics, the tolerance (±5%), the bootstrap (200 replicates, seed 20261204) and the rare events with Wilson intervals are E1's, so E2 compares directly with E1.

Real train targets by phase (overs 1 to 20 / 21 to 80 / 81 on): single % 11.27 / 15.21 / 16.71; two-and-three % 4.77 / 4.51 / 4.60; bowled per 10 overs 0.161 / 0.152 / 0.205; lbw per 10 overs 0.183 / 0.151 / 0.175.

## Part A: fit registration (committed and pushed before any E2 candidate is run)

### A1. What stays fixed

E1's harness, captain (BALANCED, both sides), driver set, corpus, fitting seeds (repeats 20 and 21) and measurement seeds (repeats 0 to 9); E1's candidate structure (`e1-candidate.ts`, unchanged): calibrated-t20-03's components re-centred on RED_BALL ratings, sub-phase keys RED_EARLY, RED_MIDDLE, RED_LATE; EDGE intercept 0, top-aggression catch term 0, HIT_WICKET intercept -16,000.

### A2. Structure of `calibrated-red-ball-02` (`scripts/stage-e/e2-candidate.ts`)

E1's structure with two changes, both through existing optional keys of the D1 research generator (unchanged):
- **runsGround23** (new): added to both the "2" and the "3" run category of a ground shot (`runsPhaseBp`, tied).
- **dismissalBowled** and **dismissalLbw** replace E1's tied dismissalPhase: the bowled intercept after a miss and the lbw intercept after a pad each get their own value (`dismissalPhaseBp`, which already keys BOWLED and LBW separately).

### A3. Fitted parameters (28), nothing else

For each sub-phase (overs 1 to 20, 21 to 80, 81 on), in basis points on a feature of 10,000:

| Parameter | Term | Target (train, same phase) | Bounds |
| --- | --- | --- | --- |
| missPad | MISS and PAD contact intercept (tied) | dot % | ±30,000 |
| aerial | AERIAL contact intercept | six % | ±30,000 |
| runsGround4 | "4" run category of a ground shot | four % | ±20,000 |
| runsGround1 | "1" run category of a ground shot | **single %** (E1: non-boundary runs per ball) | ±20,000 |
| **runsGround23** | "2" and "3" run categories of a ground shot (tied) | **two-and-three %** | ±20,000 |
| catchPhase | added to the catch chance of a covered aerial shot or edge (tied) | caught wickets per 10 overs | -2,400 to +6,000 |
| **dismissalBowled** | bowled intercept after a miss | **bowled wickets per 10 overs** | ±30,000 |
| **dismissalLbw** | lbw intercept after a pad | **lbw wickets per 10 overs** | ±30,000 |

And in every sub-phase: `legalityBp` WIDE and NO_BALL, `missRunsBp` MISS and PAD (targets: wides, no-balls, byes and leg-byes per 100 overs), each within ±30,000, as E1.

**runsGround1's target changes** from non-boundary runs per ball to single %: with twos and threes fitted on their own, non-boundary runs follow from the two, and E1's miss was singles (+38%) at the right non-boundary runs.

### A4. Objective

J = sum of ((game - real) / scale)^2 over `E2_OBJECTIVE_TERMS` (`scripts/stage-e/e2-fit.ts`): **E1's 21 terms unchanged** (A4 of E1) **plus** in each phase single % (scale 0.5) and two-and-three % (0.2), and overall the bowled share (0.02) and lbw share (0.02) of wickets: 29 terms. A term with no game figure scores 1,000,000, as in E1. **Fit J** against train; **validation J** the same terms against validation, on the same fitting records.

### A5. Start

**f0:** E1's chosen candidate e4 ([`fit/e4-params.json`](fit/e4-params.json)) unchanged, its dismissalPhase copied to both dismissalBowled and dismissalLbw, runsGround23 0 in every phase. f0 plays the same game as e4 (a zero term adds nothing), on the fitting seeds.

### A6. Step rule (`e2-fit.ts step`), train figures only

E1's rule (A6 of E1, including the fix in `04daec3`: no move without a figure):
- **Base:** the evaluated candidate with the smallest fit J so far (ties: the later). **Step factor** f = 1, halved after each candidate whose fit J is not at or below the best before it, reset to 1 on an improvement.
- **Moves** from the base candidate's figures, each toward its own target:
  - missPad += f x 10,000 x (logit real dot - logit game dot) / s, default s 0.37;
  - aerial, runsGround4: += f x 10,000 x (ln real - ln game) of six % and four % / s, default 0.8;
  - runsGround1 += f x 10,000 x (ln real - ln game single %) / s, default 0.5;
  - **runsGround23** += f x 10,000 x (ln real - ln game two-and-three %) / s, default 0.8;
  - **dismissalBowled** and **dismissalLbw** += f x 10,000 x (ln real - ln game) of bowled and of lbw per 10 overs / s, default 1.0;
  - catchPhase += f x 2,400 x (real / game caught per 10 overs - 1);
  - WIDE, NO_BALL, MISS, PAD as E1 (default s 1.0).
- **Slope s:** the secant over the most recent pair of evaluated candidates that differ in that value, when positive and finite; otherwise the default. Clamped to bounds, rounded to 100 (catchPhase 50).

### A7. Stops

- At most eight candidates after f0 (f1 to f8).
- Early stop after a candidate on which every step target (in each phase: dot, four, six, single and two-and-three %, caught, bowled and lbw per 10 overs; wides, no-balls, byes, leg-byes) is within ±2.5% of train, or when a step changes no value.
- `scripts/stage-e/e2-fit-run.sh` runs A5 to A8 mechanically, 200 matches a candidate on the fitting seeds.

### A8. Choice

E1's rule over f0 and every evaluated candidate: eligible when fit J is at most 1.5 times the smallest; chosen: the eligible candidate with the smallest validation J (ties: smaller fit J). The choice is committed and pushed before any A9 run.

### A9. Measurement after the choice

The chosen candidate, **1,000 matches per arm** (repeats 0 to 9), on E1's three arms: the captain on both sides; the autopilot; the captain with seeded weather at every over. References, reused from E1 on the same seeds: `synthetic-alpha-01` and `e4` with the captain (1,000 matches each) and with the autopilot and with weather (500 matches each, repeats 0 to 4: E1's sizes; their seeds are the first half of E2's).

**Metric set:** every headline metric (60) against train and validation, with the ±5% verdict and the real split's match-bootstrap 95% interval; the rare events with Wilson 95% intervals; every metric outside ±5% listed for every E2 arm and both splits; a comparison table of the chosen candidate against `e4` and `synthetic-alpha-01`.

### A10. Acceptance tests (reported; none is an owner gate, none is marked passed)

1. **Band count:** headline metrics within ±5% of train and of validation, captain arm; every miss listed.
2. **Against e4 and `synthetic-alpha-01`:** whether the candidate has more headline metrics within ±5% of validation than each, and a lower validation J (on the measurement records).
3. **The two targeted misses:** single % and the bowled and lbw shares, within ±5% of train or not, and how far each moved from e4.
4. **Rare events:** for each, whether the candidate's rate (captain arm) lies inside the real train split's Wilson 95% interval.
5. **Integrity:** the harness identity test passes; no script read the holdout.

Whether the candidate is fit for release is the owner's decision; at release the holdout is read once and its result published, pass or fail.

### A11. Not in this round

No team-spread experiment, no captain change, no weather default change: the owner has not decided these.

### A12. Stop conditions and deviations

Any harness error stops the fit until it is explained. No step reads the holdout. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Pre-registration checks.** Before this registration, only a smoke run was made: f0's pack on 2 matches of corpus repeat 90 (not a fitting or measurement seed), to check that the new keys reach the generator and that records carry the new fields. No metric of it was read.

## Amendment 1 (4 December 2026, about 12:30 UTC): the owner's answers to E1's three open questions

Recorded before any arm below was run. Part A (the fit, A1 to A8) is not changed by this amendment, and Part A's text is left as registered: where A11 says these questions are not in this round, this amendment supersedes it.

**What had run when this amendment was written:** only the registered fit. Candidates f0 to f5 had finished (200 matches each on the fitting seeds, captain V1); f6 was running. No choice had been made and no measurement arm (A9) had started. The fit continues unchanged to its registered end.

**The owner's answers (relayed 4 December 2026):**
1. **Captain follow-on and declaration rule: change it.** Designed here as a versioned research rule, measured as a research arm. The game's captain is not changed in this pull request; a game change would be a separate, versioned pull request for new matches only, after this research.
2. **Weather by default in exhibitions: no.** Weather stays off by default; the weather arm stays as a measurement only.
3. **A11 team-spread experiment: run it,** as planned in E1, and report it as a proposal only. The world is not changed.

### M1. The research captain rule `LC_E2_RESEARCH_RED5_CAPTAIN_V2` (`scripts/stage-e/e2-captain.ts`)

V2 is the current captain (LC_RED5_TACTICAL_CAPTAIN_V1, profile BALANCED, through the same step order as `tacticalRed5Step`) in every decision except declarations and the follow-on, which it replaces. R is V1's own estimate of the overs left in the match (copied unchanged).

| Decision | V1 (current) | V2 (research) |
| --- | --- | --- |
| First-innings declaration (fewer than 10 down) | at 560 runs, or 480 from day 3 | at **650** runs or more, or at **450** or more when **fewer than 270 overs** remain |
| Third-innings declaration (side ahead overall, fewer than 10 down) | lead 320 (day 4) or 260 (day 5) with 50 overs left, and a day-5 fallback | with c = the match's runs per over so far + 0.5, clamped to 3.0 to 4.5: declare when **R >= 60 and lead >= c x R**, or when **R >= 90 and lead >= 500**; never with fewer than 60 overs left |
| Second and fourth innings | never | never |
| Follow-on (lead of 200 or more) | enforced on day 4 or later, or when the seamers' mean fatigue is below 3,400, or at a lead of 285 or more (in practice always) | enforced when **at most 230 overs remain**, or when the **lead is 300 or more and the side following on lasted fewer than 75 overs**; otherwise bat again |

Why: V1 declares a first innings at 560, so no first innings reaches 600, and sets fourth-innings targets of about 260 to 320, so no target reaches 350 (E1, Part B). V2's thresholds let both happen and tie the third-innings target to the time left and the scoring rate. The constants are chosen once here and are **not fitted** to any data; V2 is unit-tested (`tests/unit/stage-e-red-ball-captain-v2.test.ts`).

### M2. Arms added to A9 (after the choice, with the chosen candidate)

- **Captain V2 on both sides, 1,000 matches** (repeats 0 to 9), beside the V1 captain arm (1,000, same seeds).
- **A11 team spread:** D1's fixed club strength offset in its red-ball form (`withRedTeamSpread`: the same rule, k x the club's fixed normal quantile, the same quantiles and club order, applied to the research generator's request only), **k = 4 and k = 8, 500 matches each** (repeats 0 to 4), captain V1. Reported as a proposal only.
- The weather arm stays (1,000, captain V1), as a measurement only.

### M3. What is reported for V2 (no gate, nothing marked passed)

Against real train and validation, and beside V1 on the same candidate and seeds: the follow-on available and enforced rates and enforced-when-available (with Wilson intervals), first- and third-innings declared rates, draw rate, chase rate, mean target, chase win and draw rates by target band, first innings of 600 or more and successful chases of 350 or more (Wilson intervals), and the full 60-metric band count with every miss. For A11: the three team-spread true SDs against real, and the band count and misses for k = 4 and k = 8.

## Part B: results

### Fit (A5 to A8)

`scripts/stage-e/e2-fit-run.sh`, run mechanically: 200 matches a candidate on the fitting seeds (corpus repeats 20 and 21), captain V1 on both sides. Parameter files, packs, step and objective outputs: [`fit-e2/`](fit-e2/); the choice: [`fit-e2/choice.json`](fit-e2/choice.json).

| Candidate | Moved from (step factor) | Fit J (train) | Validation J | Eligible (fit J at most 1.5 x 41.0) |
| --- | --- | ---: | ---: | --- |
| f0 (= e4) | start | 777.7 | 618.0 | no |
| f1 | f0 x 1 | 509.8 | 532.2 | no |
| f2 | f1 x 1 | 128.9 | 112.9 | no |
| f3 | f2 x 1 | 45.4 | 95.9 | yes |
| f4 | f3 x 1 | 57.2 | 62.2 | yes |
| f5 | f3 x 0.5 | 58.0 | 69.6 | yes |
| **f6** | f3 x 0.25 | 44.5 | **60.3** | yes, **chosen** |
| f7 | f6 x 1 | 41.0 | 83.0 | yes |
| f8 | f7 x 1 | 65.3 | 80.6 | no |

- **No early stop** (A7): no candidate had every step target within ±2.5%, and every step changed some value.
- **f0's J** (777.7) is e4 scored on E2's 29 terms: e4's own 21 terms are about 158 (as in E1), and the new single and two-and-three terms add most of the rest (singles were far too common in every phase).
- **Choice (A8):** f3 to f7 are eligible; f6 has the smallest validation J. **`calibrated-red-ball-02` is f6** (components SHA-256 `532b3d86b96d56304d1244800f0111a2decc288d8723bffafbb2519dfa2f90f5`), committed in `54682d7` before any measurement.
- **f6's values** (EARLY / MIDDLE / LATE, basis points): missPad 13,800 / 6,100 / -1,200; aerial -1,800 / 4,700 / 9,500; runsGround4 7,200 / 7,000 / 11,000; runsGround1 -5,200 / -4,000 / -1,300; **runsGround23 7,500 / 4,500 / 7,000**; catchPhase 1,000 / -250 / -1,050; **dismissalBowled -27,500 / -24,800 / -18,500**; **dismissalLbw -23,800 / -21,000 / -16,400**. WIDE -12,800, NO_BALL 400, MISS -5,800, PAD 2,500.
- On the fitting seeds, every one of f6's 29 objective terms is within ±5% of train except first-innings runs (294 against 348, -15.6%) and first-innings wickets per 10 overs in overs 1 to 20 (+6.9%).

### Deviations from Part A

- **None in the fit.** The pipeline was restarted once before f0's first match finished, to keep the machine within two heavy processes (another job had started); f0 was then run from its start. No result was read before the restart.
- **Harness changes after the fit, before measurement** (Amendment 1): the `captain-v2` driver and `--team-spread`, both additive; the identity test still passes.
- **Measurement chunks:** each 1,000-match arm ran as five 200-match runs (repeats 0 and 1, 2 and 3, and so on) merged in repeat order, so that each run could start one job or two according to the machine's load. The seeds and records are the same as one run.

### Measurement (A9 and Amendment 1)

Measurement seeds (repeats 0 to 9, or 0 to 4), never used in fitting. Summary: [`e2-analysis.json`](e2-analysis.json) (real values with match-bootstrap intervals; every arm's metrics, gaps and rare events; E1's arms included as references from their E1 records).

| Arm | Model | Captain | Matches | Within ±5% of train | Within ±5% of validation |
| --- | --- | --- | ---: | ---: | ---: |
| `synthetic-alpha-01` (E1) | current | V1 | 1,000 | 3 of 60 | 4 of 60 |
| `e4` (E1) | `calibrated-red-ball-01` | V1 | 1,000 | 20 of 60 | 20 of 60 |
| **f6** | **`calibrated-red-ball-02`** | **V1** | **1,000** | **33 of 60** | **25 of 60** |
| f6, research captain | `calibrated-red-ball-02` | **V2** | 1,000 | 31 of 60 | 26 of 60 |
| f6, autopilot | `calibrated-red-ball-02` | autopilot | 1,000 | 18 of 60 | 20 of 60 |
| f6, seeded weather | `calibrated-red-ball-02` | V1 | 1,000 | 30 of 60 | 23 of 60 |
| f6, team spread k = 4 (A11) | `calibrated-red-ball-02` | V1 | 500 | 29 of 60 | 22 of 60 |
| f6, team spread k = 8 (A11) | `calibrated-red-ball-02` | V1 | 500 | 24 of 60 | 22 of 60 |
| `e4`, autopilot (E1) | `calibrated-red-ball-01` | autopilot | 500 | 8 of 60 | 7 of 60 |
| `e4`, seeded weather (E1) | `calibrated-red-ball-01` | V1 | 500 | 18 of 60 | 20 of 60 |

**Objective on the measurement records** (captain V1, 1,000 matches each), validation J: E2's 29 terms: f6 **50.4**, e4 637.8, `synthetic-alpha-01` 4,611; E1's 21 terms: f6 **35.9**, e4 109.2, `synthetic-alpha-01` 3,290. Fit J (E2 terms): f6 29.3, e4 792.8, `synthetic-alpha-01` 5,044.

**What f6 fixes against e4 (captain V1, train):**
- **Singles:** 14.5% of legal balls against 14.7% real (-1.0%; e4 +38.5%). Dots 73.5% against 73.5% (e4 -5.8%).
- **Dismissal mix:** bowled share +3.0% (e4 +32.1%), lbw share -3.1% (e4 -7.5%), caught +1.4%: all in band.
- **Phase rates:** run rate and wickets per 10 overs in all three phases within ±5% of train (e4 missed four of the six); extras, byes and leg-byes in band.
- **Results:** draws 22.8% (real 19.6%, inside the real interval; e4 12.6%), innings victories 19.0% (inside), whole-match overs 326.9 against 326.7.

**What f6 still misses (captain V1, train; all 27 listed below):**
- **First innings** 306 against 348 (-12.2%; P10 -25.7%, P50 -13.0%), with first-innings wickets 9% too frequent. The captain declares first innings at half the real rate (10.8% against 20.3%).
- **The fourth innings:** mean target 234 against 303 (-22.9%); the chasing side wins 50.1% of chases against 30.4% (validation 42.0%), and the side batting second wins too often (44.4% against 32.0%; validation 47.0%, so in part the train period's drift).
- **Run outs** +18% and **stumpings** almost none (as in E1).
- **Team spread:** runs per wicket scored between teams 2.7 against 5.55 real.
- Against **validation**, 35 misses, mostly the same plus six % (-17.6%) and no-balls (-23.1%), where validation differs from train.

### The research captain V2 (Amendment 1, M1 and M3)

Same candidate (f6) and seeds; V1 against V2 against real train (validation in brackets):

| Measure | Real train | V1 | V2 |
| --- | --- | --- | --- |
| First innings declared | 20.3% (17.9%) | 10.8% | 7.9% |
| Third innings declared | 35.6% (29.5%) | 37.5% | 29.0% |
| Follow-on available, per match | 20.9% (15.4%) | 16.5% | 17.8% |
| Follow-on enforced when available | 47.9% (38.2 to 57.8) | 100% (165 of 165) | **88.2%** (157 of 178; 82.6 to 92.2) |
| Draws, per match | 19.6% (16.2 to 23.4) | 22.8% | 28.7% (26.0 to 31.6) |
| Fourth-innings target, mean | 303 (278) | 234 | **270** |
| Chase win rate | 30.4% (42.0%) | 50.1% | **40.2%** |
| Chase draw rate | 15.9% | 23.1% | 30.9% |
| First innings of 600 or more | 2.6% (1.5 to 4.6) | 0 of 1,000 | **7.1%** (5.7 to 8.9) |
| Targets of 350 or more, per match | 32.0% (147 of 460) | 0 | 21.5% (215) |
| Successful chases of 350 or more, per match | 0.7% (0.2 to 1.9) | 0 | 2.5% (1.7 to 3.7) |
| Headline metrics within ±5% (train / validation) | | 33 / 25 | 31 / 26 |

- **V2 does what it was built for:** 600-plus first innings and 350-plus targets now occur, the target and chase win rate move toward real, and the follow-on is no longer always enforced.
- **V2 overshoots and undershoots:** too many 600-plus innings (7.1% against 2.6%), too many draws (28.7%) and drawn chases, first-innings declarations fall further (7.9%), and the follow-on is still enforced far more often than real (88% against 48%). [Inference] The "at most 230 overs left" condition fires in most follow-on cases because the game's first two innings are shorter than real ones, so the time condition, not the lead condition, decides; and the first-innings rule's 650 cap and 450 time trigger rarely fire before the side is bowled out.
- **Not ready for the game as it stands.** A V3 with retuned constants (the follow-on time threshold, the first-innings trigger) would need its own registered measurement. The game's captain is unchanged.

### Seeded weather (measurement only; weather stays off by default)

With weather at every over, f6 draws 40.7% of matches (real 19.6%); without, 22.8%. Weather adds draws as expected; the owner has decided weather stays off by default.

### A11: team spread (proposal only; the world is not changed)

D1's club strength offset in its red-ball form, f6, captain V1:

| Measure (true SD between teams) | Real train (95%) | Real validation | f6, no offset | k = 4 | k = 8 |
| --- | --- | --- | --- | --- | --- |
| Points per match | 0.137 (0.107 to 0.175) | 0.083 | 0.119 | 0.232 | 0.280 |
| Runs per wicket scored | 5.55 (4.55 to 7.36) | 5.40 | 2.71 | 9.96 | 18.35 |
| Runs per wicket conceded | 5.74 (4.47 to 8.53) | 2.98 | 7.19 | 14.60 | 25.58 |
| Innings victories, per match | 18.5% (15.2 to 22.3) | 19.7% | 19.0% | 30.2% | 48.2% |
| Headline metrics within ±5% (train / validation) | | | 33 / 25 | 29 / 22 | 24 / 22 |

- In red-ball cricket the offset acts far more strongly than in one-day cricket: **k = 4 already overshoots** every spread measure (runs per wicket scored 10.0 against 5.55) and pushes innings victories to 30%; k = 8 is far beyond real.
- **Proposal (not tested):** if the owner wants red-ball team spread, a red-ball offset of about k = 1.5 to 2 is the range the two points suggest (by [Inference] interpolation of runs per wicket scored, which grows faster than linearly with k); it would need its own registered measurement, and the world file would only change in a separate, owner-approved pull request.

### Acceptance tests (A10; reported, none is an owner gate, none is marked passed)

| Test | Result |
| --- | --- |
| 1. Band count, captain arm | f6: **33 of 60** within ±5% of train and **25 of 60** of validation; every miss is listed below (27 and 35). |
| 2. Against e4 and `synthetic-alpha-01` | **Yes on both:** 25 against 20 and 4 within ±5% of validation; validation J 50.4 against 637.8 and 4,611 (E2's terms), 35.9 against 109.2 and 3,290 (E1's terms). |
| 3. The two targeted misses | **Both closed:** single % -1.0% of train (e4 +38.5%); bowled share +3.0% (e4 +32.1%) and lbw share -3.1% (e4 -7.5%), all within ±5% of train and of validation. |
| 4. Rare events (captain V1) | **3 of 8 with a rate inside the real train interval:** draws (22.8%), ties (0%) and innings victories (19.0%). Outside: successful chases of 350 or more (none: no target of 350 or more with captain V1), follow-on enforced (16.5% a match; 100% when available), first innings of 600 or more (none), all out under 100 (4.9% against 1.9 to 3.7%). With captain V2: 2 of 8 inside (ties, innings victories), and the 350-plus and 600-plus events now occur but too often (above). |
| 5. Integrity | The harness identity test passes (section 5); no script read the holdout (every real-data reader refuses it; the holdout's innings were never parsed). |

#### Captain V1 arms: `synthetic-alpha-01`, e4 and f6 against real Tests (train interval: match bootstrap 95%)

| Metric | Real train (95%) | Real validation | sa01-captain: game | vs train | vs validation | e4-captain: game | vs train | vs validation | f6-captain: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 188.9 | -45.8% | -41.8% | 297.3 | -14.6% | -8.3% | 305.9 | -12.2% | -5.7% |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 188.2 | -41.8% | -39.8% | 313.0 | -3.1% **in** | +0.2% **in** | 315.9 | -2.3% **in** | +1.1% **in** |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 182.8 | -29.0% | -19.9% | 257.1 | -0.1% **in** | +12.7% | 256.3 | -0.4% **in** | +12.3% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 63.196 | -53.3% | -53.6% | 139.9 | +3.4% **in** | +2.8% **in** | 140.6 | +3.9% **in** | +3.2% **in** |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 113.0 | -38.3% | -25.0% | 131.9 | -27.9% | -12.4% | 135.9 | -25.7% | -9.8% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 182.0 | -45.0% | -44.0% | 274.0 | -17.2% | -15.7% | 288.0 | -13.0% | -11.4% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 273.0 | -50.2% | -46.3% | 528.0 | -3.6% **in** | +3.9% **in** | 542.2 | -1.0% **in** | +6.7% |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 54.724 | -48.1% | -43.9% | 92.347 | -12.5% | -5.3% | 98.967 | -6.2% | +1.5% **in** |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 54.554 | -45.9% | -44.1% | 96.594 | -4.1% **in** | -1.1% **in** | 102.3 | +1.6% **in** | +4.8% **in** |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 53.130 | -33.1% | -24.0% | 76.916 | -3.2% **in** | +10.0% | 80.962 | +1.9% **in** | +15.8% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 3.451 | +4.7% **in** | +3.8% **in** | 3.219 | -2.4% **in** | -3.2% **in** | 3.091 | -6.3% | -7.1% |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 3.450 | +7.5% | +8.1% | 3.246 | +1.2% **in** | +1.7% **in** | 3.087 | -3.8% **in** | -3.3% **in** |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 3.440 | +7.0% | +5.8% | 3.353 | +4.3% **in** | +3.1% **in** | 3.202 | -0.3% **in** | -1.5% **in** |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 3.591 | +17.9% | +15.9% | 3.434 | +12.8% | +10.9% | 3.217 | +5.6% | +3.9% **in** |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 1.827 | +105.9% | +88.8% | 1.046 | +17.9% | +8.1% | 0.971 | +9.4% | +0.4% **in** |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 1.833 | +91.5% | +85.1% | 1.034 | +8.0% | +4.3% **in** | 0.977 | +2.1% **in** | -1.3% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 1.838 | +76.5% | +50.5% | 1.066 | +2.3% **in** | -12.7% | 0.987 | -5.2% | -19.2% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 2.045 | +78.0% | +87.6% | 1.084 | -5.6% | -0.6% **in** | 1.026 | -10.7% | -5.9% |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.915 | +26.6% | +26.8% | 2.923 | -5.5% | -5.3% | 3.017 | -2.4% **in** | -2.3% **in** |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 3.192 | +0.6% **in** | -1.8% **in** | 3.422 | +7.8% | +5.3% | 3.099 | -2.4% **in** | -4.6% **in** |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 2.968 | -13.6% | -11.8% | 3.352 | -2.5% **in** | -0.3% **in** | 3.383 | -1.6% **in** | +0.6% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 1.722 | +80.4% | +72.0% | 1.076 | +12.8% | +7.5% | 0.999 | +4.7% **in** | -0.2% **in** |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 1.965 | +114.1% | +94.7% | 1.035 | +12.8% | +2.6% **in** | 0.932 | +1.5% **in** | -7.7% |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 2.379 | +105.8% | +95.3% | 1.079 | -6.6% | -11.4% | 1.129 | -2.4% **in** | -7.3% |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 18.555 | -43.4% | -39.8% | 31.270 | -4.7% **in** | +1.5% **in** | 31.842 | -2.9% **in** | +3.3% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 65.742 | -10.6% | -10.6% | 69.246 | -5.8% | -5.8% | 73.513 | -0.0% **in** | +0.0% **in** |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 23.087 | +57.3% | +54.9% | 20.319 | +38.5% | +36.3% | 14.530 | -1.0% **in** | -2.5% **in** |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 4.342 | -26.1% | -26.3% | 5.957 | +1.4% **in** | +1.2% **in** | 5.955 | +1.4% **in** | +1.1% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.505 | +25.2% | +7.8% | 0.415 | +2.8% **in** | -11.5% | 0.386 | -4.3% **in** | -17.6% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 16.429 | +9.0% | +1.7% **in** | 17.276 | +14.6% | +7.0% | 15.094 | +0.1% **in** | -6.6% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 6.756 | +244.3% | +276.7% | 1.994 | +1.6% **in** | +11.2% | 1.902 | -3.0% **in** | +6.1% |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 2.707 | +0.9% **in** | -25.1% | 2.800 | +4.4% **in** | -22.6% | 2.783 | +3.7% **in** | -23.1% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 3.471 | -23.3% | -29.9% | 5.232 | +15.6% | +5.7% | 4.399 | -2.8% **in** | -11.1% |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 3.495 | -40.8% | -39.7% | 7.249 | +22.7% | +25.1% | 6.009 | +1.7% **in** | +3.7% **in** |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.683 | +10.4% | +12.2% | 0.582 | -5.9% | -4.3% **in** | 0.627 | +1.4% **in** | +3.1% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.198 | +17.1% | +10.6% | 0.224 | +32.1% | +24.8% | 0.174 | +3.0% **in** | -2.7% **in** |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.083 | -50.5% | -49.7% | 0.155 | -7.5% | -6.0% | 0.162 | -3.1% **in** | -1.6% **in** |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.023 | -14.3% | -13.3% | 0.035 | +29.1% | +30.7% | 0.032 | +18.3% | +19.7% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -100.0% | -100.0% | 0.000 | -99.6% | -99.7% | 0.000 | -97.5% | -97.8% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 1.000 | +25.4% | +21.9% | 0.907 | +13.8% | +10.5% | 0.892 | +11.9% | +8.7% |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.000 | -100.0% | -100.0% | 0.093 | -54.1% | -48.2% | 0.108 | -46.7% | -39.8% |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.080 | -77.5% | -72.8% | 0.353 | -0.9% **in** | +19.8% | 0.375 | +5.3% | +27.2% |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.000 | -100.0% | -100.0% | 0.126 | -35.6% | -26.3% | 0.228 | +16.5% | +33.4% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.588 | +21.3% | +63.8% | 0.360 | -25.7% | +0.3% **in** | 0.328 | -32.3% | -8.6% |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.407 | +27.4% | -13.4% | 0.512 | +60.2% | +8.9% | 0.444 | +38.9% | -5.5% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.041 | -77.8% | -79.1% | 0.211 | +14.2% | +7.3% | 0.190 | +2.8% **in** | -3.4% **in** |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 199.3 | -39.0% | -35.7% | 308.9 | -5.5% | -0.3% **in** | 326.9 | +0.1% **in** | +5.5% |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 72.063 | -57.2% | -51.5% | 168.9 | +0.3% **in** | +13.6% | 169.1 | +0.5% **in** | +13.8% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.017 | -91.8% | -89.0% | 0.154 | -26.2% | +0.1% **in** | 0.165 | -20.9% | +7.3% |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.959 | +30.1% | +27.5% | 0.761 | +3.3% **in** | +1.2% **in** | 0.757 | +2.7% **in** | +0.7% **in** |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 185.7 | -38.8% | -33.3% | 234.9 | -22.6% | -15.6% | 233.8 | -22.9% | -16.0% |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.402 | +32.3% | -4.4% **in** | 0.569 | +87.3% | +35.3% | 0.501 | +64.8% | +19.1% |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.000 | -100.0% | -100.0% | 0.129 | -19.2% | -19.1% | 0.231 | +45.1% | +45.3% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.839 | -11.0% | -12.1% | 0.971 | +3.0% **in** | +1.8% **in** | 0.933 | -1.0% **in** | -2.2% **in** |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.249 | -50.1% | -62.6% | 0.658 | +31.5% | -1.3% **in** | 0.571 | +14.3% | -14.3% |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.032 | -74.1% | -89.5% | 0.378 | +202.1% | +22.7% | 0.313 | +150.2% | +1.7% **in** |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.071 | -48.2% | -14.2% | 0.150 | +9.8% | +81.8% | 0.119 | -13.2% | +43.8% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 0.952 | -82.8% | -82.4% | 2.196 | -60.4% | -59.4% | 2.709 | -51.2% | -49.9% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 0.435 | -92.4% | -85.4% | 7.575 | +31.9% | +154.3% | 7.191 | +25.2% | +141.4% |

| Within ±5% | | | 3 of 60 | (train) | 4 of 60 (validation) | 20 of 60 | (train) | 20 of 60 (validation) | 33 of 60 | (train) | 25 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | sa01-captain | e4-captain | f6-captain | sa01-captain inside real train interval | e4-captain inside real train interval | f6-captain inside real train interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a | n/a |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a | n/a |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 17 / 1000, 1.7% (1.1 to 2.7) | 154 / 1000, 15.4% (13.3 to 17.8) | 165 / 1000, 16.5% (14.3 to 18.9) | no | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 17 / 17, 100.0% (81.6 to 100.0) | 154 / 154, 100.0% (97.6 to 100.0) | 165 / 165, 100.0% (97.7 to 100.0) | no | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 0 / 1000, 0.0% (0.0 to 0.4) | 126 / 1000, 12.6% (10.7 to 14.8) | 228 / 1000, 22.8% (20.3 to 25.5) | no | no | yes |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 5 / 1000, 0.5% (0.2 to 1.2) | 2 / 1000, 0.2% (0.1 to 0.7) | 0 / 1000, 0.0% (0.0 to 0.4) | yes | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 41 / 1000, 4.1% (3.0 to 5.5) | 211 / 1000, 21.1% (18.7 to 23.7) | 190 / 1000, 19.0% (16.7 to 21.6) | no | yes | yes |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 248 / 3496, 7.1% (6.3 to 8.0) | 135 / 2766, 4.9% (4.1 to 5.8) | 131 / 2687, 4.9% (4.1 to 5.8) | no | no | no |

**sa01-captain, outside ±5% of train (57):** inn1.runs.mean -45.8%; inn2.runs.mean -41.8%; inn3.runs.mean -29.0%; inn1.runs.sd -53.3%; inn1.runs.p10 -38.3%; inn1.runs.p50 -45.0%; inn1.runs.p90 -50.2%; inn1.overs.mean -48.1%; inn2.overs.mean -45.9%; inn3.overs.mean -33.1%; inn2.runRate +7.5%; inn3.runRate +7.0%; inn4.runRate +17.9%; inn1.wicketsPer10Overs +105.9%; inn2.wicketsPer10Overs +91.5%; inn3.wicketsPer10Overs +76.5%; inn4.wicketsPer10Overs +78.0%; overs1to20.runRate +26.6%; overs81on.runRate -13.6%; overs1to20.wicketsPer10Overs +80.4%; overs21to80.wicketsPer10Overs +114.1%; overs81on.wicketsPer10Overs +105.8%; all.runsPerWicket -43.4%; all.dotPct -10.6%; all.onePct +57.3%; all.fourPct -26.1%; all.sixPct +25.2%; all.extras.per100Overs +9.0%; all.wides.per100Overs +244.3%; all.byes.per100Overs -23.3%; all.legByes.per100Overs -40.8%; dismissal.caught.share +10.4%; dismissal.bowled.share +17.1%; dismissal.lbw.share -50.5%; dismissal.runOut.share -14.3%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -77.5%; result.draw.rate -100.0%; result.batFirstWin.rate +21.3%; result.batSecondWin.rate +27.4%; result.inningsWin.rate -77.8%; match.overs.mean -39.0%; lead.inn1.absMean -57.2%; followOn.available.rate -91.8%; chase.rate +30.1%; chase.target.mean -38.8%; chase.win.rate +32.3%; chase.draw.rate -100.0%; chase.under150.win -11.0%; chase.150to249.win -50.1%; chase.250to349.win -74.1%; teams.points.trueSd -48.2%; teams.runsPerWicketScored.trueSd -82.8%; teams.runsPerWicketConceded.trueSd -92.4%.

**sa01-captain, outside ±5% of validation (56):** inn1.runs.mean -41.8%; inn2.runs.mean -39.8%; inn3.runs.mean -19.9%; inn1.runs.sd -53.6%; inn1.runs.p10 -25.0%; inn1.runs.p50 -44.0%; inn1.runs.p90 -46.3%; inn1.overs.mean -43.9%; inn2.overs.mean -44.1%; inn3.overs.mean -24.0%; inn2.runRate +8.1%; inn3.runRate +5.8%; inn4.runRate +15.9%; inn1.wicketsPer10Overs +88.8%; inn2.wicketsPer10Overs +85.1%; inn3.wicketsPer10Overs +50.5%; inn4.wicketsPer10Overs +87.6%; overs1to20.runRate +26.8%; overs81on.runRate -11.8%; overs1to20.wicketsPer10Overs +72.0%; overs21to80.wicketsPer10Overs +94.7%; overs81on.wicketsPer10Overs +95.3%; all.runsPerWicket -39.8%; all.dotPct -10.6%; all.onePct +54.9%; all.fourPct -26.3%; all.sixPct +7.8%; all.wides.per100Overs +276.7%; all.noBalls.per100Overs -25.1%; all.byes.per100Overs -29.9%; all.legByes.per100Overs -39.7%; dismissal.caught.share +12.2%; dismissal.bowled.share +10.6%; dismissal.lbw.share -49.7%; dismissal.runOut.share -13.3%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -72.8%; result.draw.rate -100.0%; result.batFirstWin.rate +63.8%; result.batSecondWin.rate -13.4%; result.inningsWin.rate -79.1%; match.overs.mean -35.7%; lead.inn1.absMean -51.5%; followOn.available.rate -89.0%; chase.rate +27.5%; chase.target.mean -33.3%; chase.draw.rate -100.0%; chase.under150.win -12.1%; chase.150to249.win -62.6%; chase.250to349.win -89.5%; teams.points.trueSd -14.2%; teams.runsPerWicketScored.trueSd -82.4%; teams.runsPerWicketConceded.trueSd -85.4%.

**e4-captain, outside ±5% of train (40):** inn1.runs.mean -14.6%; inn1.runs.p10 -27.9%; inn1.runs.p50 -17.2%; inn1.overs.mean -12.5%; inn4.runRate +12.8%; inn1.wicketsPer10Overs +17.9%; inn2.wicketsPer10Overs +8.0%; inn4.wicketsPer10Overs -5.6%; overs1to20.runRate -5.5%; overs21to80.runRate +7.8%; overs1to20.wicketsPer10Overs +12.8%; overs21to80.wicketsPer10Overs +12.8%; overs81on.wicketsPer10Overs -6.6%; all.dotPct -5.8%; all.onePct +38.5%; all.extras.per100Overs +14.6%; all.byes.per100Overs +15.6%; all.legByes.per100Overs +22.7%; dismissal.caught.share -5.9%; dismissal.bowled.share +32.1%; dismissal.lbw.share -7.5%; dismissal.runOut.share +29.1%; dismissal.stumped.share -99.6%; inn1.allOut.rate +13.8%; inn1.declared.rate -54.1%; inn2.allOut.rate +12.8%; result.draw.rate -35.6%; result.batFirstWin.rate -25.7%; result.batSecondWin.rate +60.2%; result.inningsWin.rate +14.2%; match.overs.mean -5.5%; followOn.available.rate -26.2%; chase.target.mean -22.6%; chase.win.rate +87.3%; chase.draw.rate -19.2%; chase.150to249.win +31.5%; chase.250to349.win +202.1%; teams.points.trueSd +9.8%; teams.runsPerWicketScored.trueSd -60.4%; teams.runsPerWicketConceded.trueSd +31.9%.

**e4-captain, outside ±5% of validation (40):** inn1.runs.mean -8.3%; inn3.runs.mean +12.7%; inn1.runs.p10 -12.4%; inn1.runs.p50 -15.7%; inn1.overs.mean -5.3%; inn3.overs.mean +10.0%; inn4.runRate +10.9%; inn1.wicketsPer10Overs +8.1%; inn3.wicketsPer10Overs -12.7%; overs1to20.runRate -5.3%; overs21to80.runRate +5.3%; overs1to20.wicketsPer10Overs +7.5%; overs81on.wicketsPer10Overs -11.4%; all.dotPct -5.8%; all.onePct +36.3%; all.sixPct -11.5%; all.extras.per100Overs +7.0%; all.wides.per100Overs +11.2%; all.noBalls.per100Overs -22.6%; all.byes.per100Overs +5.7%; all.legByes.per100Overs +25.1%; dismissal.bowled.share +24.8%; dismissal.lbw.share -6.0%; dismissal.runOut.share +30.7%; dismissal.stumped.share -99.7%; inn1.allOut.rate +10.5%; inn1.declared.rate -48.2%; inn2.allOut.rate +8.4%; inn3.declared.rate +19.8%; result.draw.rate -26.3%; result.batSecondWin.rate +8.9%; result.inningsWin.rate +7.3%; lead.inn1.absMean +13.6%; chase.target.mean -15.6%; chase.win.rate +35.3%; chase.draw.rate -19.1%; chase.250to349.win +22.7%; teams.points.trueSd +81.8%; teams.runsPerWicketScored.trueSd -59.4%; teams.runsPerWicketConceded.trueSd +154.3%.

**f6-captain, outside ±5% of train (27):** inn1.runs.mean -12.2%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn1.overs.mean -6.2%; inn1.runRate -6.3%; inn4.runRate +5.6%; inn1.wicketsPer10Overs +9.4%; inn3.wicketsPer10Overs -5.2%; inn4.wicketsPer10Overs -10.7%; dismissal.runOut.share +18.3%; dismissal.stumped.share -97.5%; inn1.allOut.rate +11.9%; inn1.declared.rate -46.7%; inn2.allOut.rate +12.8%; inn3.declared.rate +5.3%; result.draw.rate +16.5%; result.batFirstWin.rate -32.3%; result.batSecondWin.rate +38.9%; followOn.available.rate -20.9%; chase.target.mean -22.9%; chase.win.rate +64.8%; chase.draw.rate +45.1%; chase.150to249.win +14.3%; chase.250to349.win +150.2%; teams.points.trueSd -13.2%; teams.runsPerWicketScored.trueSd -51.2%; teams.runsPerWicketConceded.trueSd +25.2%.

**f6-captain, outside ±5% of validation (35):** inn1.runs.mean -5.7%; inn3.runs.mean +12.3%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn1.runs.p90 +6.7%; inn3.overs.mean +15.8%; inn1.runRate -7.1%; inn3.wicketsPer10Overs -19.2%; inn4.wicketsPer10Overs -5.9%; overs21to80.wicketsPer10Overs -7.7%; overs81on.wicketsPer10Overs -7.3%; all.sixPct -17.6%; all.extras.per100Overs -6.6%; all.wides.per100Overs +6.1%; all.noBalls.per100Overs -23.1%; all.byes.per100Overs -11.1%; dismissal.runOut.share +19.7%; dismissal.stumped.share -97.8%; inn1.allOut.rate +8.7%; inn1.declared.rate -39.8%; inn2.allOut.rate +8.4%; inn3.declared.rate +27.2%; result.draw.rate +33.4%; result.batFirstWin.rate -8.6%; result.batSecondWin.rate -5.5%; match.overs.mean +5.5%; lead.inn1.absMean +13.8%; followOn.available.rate +7.3%; chase.target.mean -16.0%; chase.win.rate +19.1%; chase.draw.rate +45.3%; chase.150to249.win -14.3%; teams.points.trueSd +43.8%; teams.runsPerWicketScored.trueSd -49.9%; teams.runsPerWicketConceded.trueSd +141.4%.

#### Captain V1 against captain V2 (f6)

| Metric | Real train (95%) | Real validation | f6-captain: game | vs train | vs validation | f6-captain-v2: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 305.9 | -12.2% | -5.7% | 311.7 | -10.5% | -3.9% **in** |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 315.9 | -2.3% **in** | +1.1% **in** | 314.9 | -2.5% **in** | +0.8% **in** |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 256.3 | -0.4% **in** | +12.3% | 279.6 | +8.6% | +22.5% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 140.6 | +3.9% **in** | +3.2% **in** | 152.3 | +12.6% | +11.8% |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 135.9 | -25.7% | -9.8% | 135.9 | -25.7% | -9.8% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 288.0 | -13.0% | -11.4% | 288.0 | -13.0% | -11.4% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 542.2 | -1.0% **in** | +6.7% | 544.1 | -0.7% **in** | +7.1% |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 98.967 | -6.2% | +1.5% **in** | 100.3 | -4.9% **in** | +2.9% **in** |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 102.3 | +1.6% **in** | +4.8% **in** | 102.1 | +1.3% **in** | +4.5% **in** |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 80.962 | +1.9% **in** | +15.8% | 87.072 | +9.6% | +24.5% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 3.091 | -6.3% | -7.1% | 3.107 | -5.8% | -6.6% |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 3.087 | -3.8% **in** | -3.3% **in** | 3.092 | -3.6% **in** | -3.1% **in** |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 3.202 | -0.3% **in** | -1.5% **in** | 3.246 | +1.0% **in** | -0.2% **in** |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 3.217 | +5.6% | +3.9% **in** | 3.220 | +5.8% | +4.0% **in** |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 0.971 | +9.4% | +0.4% **in** | 0.971 | +9.4% | +0.4% **in** |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 0.977 | +2.1% **in** | -1.3% **in** | 0.979 | +2.2% **in** | -1.2% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 0.987 | -5.2% | -19.2% | 0.998 | -4.2% **in** | -18.3% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 1.026 | -10.7% | -5.9% | 1.035 | -9.9% | -5.0% |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.017 | -2.4% **in** | -2.3% **in** | 3.026 | -2.2% **in** | -2.0% **in** |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 3.099 | -2.4% **in** | -4.6% **in** | 3.111 | -2.0% **in** | -4.3% **in** |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 3.383 | -1.6% **in** | +0.6% **in** | 3.425 | -0.4% **in** | +1.8% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 0.999 | +4.7% **in** | -0.2% **in** | 1.000 | +4.8% **in** | -0.1% **in** |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 0.932 | +1.5% **in** | -7.7% | 0.939 | +2.3% **in** | -7.0% |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 1.129 | -2.4% **in** | -7.3% | 1.124 | -2.7% **in** | -7.7% |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 31.842 | -2.9% **in** | +3.3% **in** | 31.892 | -2.8% **in** | +3.5% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 73.513 | -0.0% **in** | +0.0% **in** | 73.462 | -0.1% **in** | -0.1% **in** |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 14.530 | -1.0% **in** | -2.5% **in** | 14.493 | -1.2% **in** | -2.8% **in** |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 5.955 | +1.4% **in** | +1.1% **in** | 6.019 | +2.5% **in** | +2.2% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.386 | -4.3% **in** | -17.6% | 0.396 | -1.8% **in** | -15.5% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 15.094 | +0.1% **in** | -6.6% | 15.050 | -0.2% **in** | -6.8% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 1.902 | -3.0% **in** | +6.1% | 1.909 | -2.7% **in** | +6.4% |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 2.783 | +3.7% **in** | -23.1% | 2.807 | +4.6% **in** | -22.4% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 4.399 | -2.8% **in** | -11.1% | 4.368 | -3.5% **in** | -11.8% |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 6.009 | +1.7% **in** | +3.7% **in** | 5.966 | +1.0% **in** | +3.0% **in** |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.627 | +1.4% **in** | +3.1% **in** | 0.627 | +1.3% **in** | +3.0% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.174 | +3.0% **in** | -2.7% **in** | 0.172 | +1.6% **in** | -4.1% **in** |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.162 | -3.1% **in** | -1.6% **in** | 0.164 | -1.9% **in** | -0.4% **in** |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.032 | +18.3% | +19.7% | 0.033 | +20.9% | +22.3% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -97.5% | -97.8% | 0.001 | -96.3% | -96.8% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 0.892 | +11.9% | +8.7% | 0.921 | +15.5% | +12.3% |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.108 | -46.7% | -39.8% | 0.079 | -61.0% | -56.0% |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.375 | +5.3% | +27.2% | 0.290 | -18.7% | -1.7% **in** |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.228 | +16.5% | +33.4% | 0.287 | +46.7% | +67.9% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.328 | -32.3% | -8.6% | 0.330 | -31.9% | -8.1% |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.444 | +38.9% | -5.5% | 0.383 | +19.9% | -18.5% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.190 | +2.8% **in** | -3.4% **in** | 0.193 | +4.5% **in** | -1.8% **in** |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 326.9 | +0.1% **in** | +5.5% | 334.0 | +2.2% **in** | +7.8% |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 169.1 | +0.5% **in** | +13.8% | 173.1 | +2.8% **in** | +16.4% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.165 | -20.9% | +7.3% | 0.178 | -14.7% | +15.7% |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.757 | +2.7% **in** | +0.7% **in** | 0.753 | +2.2% **in** | +0.1% **in** |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 233.8 | -22.9% | -16.0% | 269.8 | -11.1% | -3.1% **in** |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.501 | +64.8% | +19.1% | 0.402 | +32.4% | -4.3% **in** |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.231 | +45.1% | +45.3% | 0.309 | +94.3% | +94.5% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.933 | -1.0% **in** | -2.2% **in** | 0.895 | -5.1% | -6.2% |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.571 | +14.3% | -14.3% | 0.546 | +9.2% | -18.1% |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.313 | +150.2% | +1.7% **in** | 0.207 | +65.3% | -32.9% |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.119 | -13.2% | +43.8% | 0.112 | -17.8% | +36.1% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 2.709 | -51.2% | -49.9% | 2.362 | -57.4% | -56.3% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 7.191 | +25.2% | +141.4% | 7.619 | +32.7% | +155.7% |

| Within ±5% | | | 33 of 60 | (train) | 25 of 60 (validation) | 31 of 60 | (train) | 26 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | f6-captain | f6-captain-v2 | f6-captain inside real train interval | f6-captain-v2 inside real train interval |
| --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 0 / 0, n/a (n/a) | 25 / 215, 11.6% (8.0 to 16.6) | n/a | no |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 0 / 1000, 0.0% (0.0 to 0.4) | 25 / 1000, 2.5% (1.7 to 3.7) | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 0 / 0, n/a (n/a) | 73 / 215, 34.0% (28.0 to 40.5) | n/a | no |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 165 / 1000, 16.5% (14.3 to 18.9) | 157 / 1000, 15.7% (13.6 to 18.1) | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 165 / 165, 100.0% (97.7 to 100.0) | 157 / 178, 88.2% (82.6 to 92.2) | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 228 / 1000, 22.8% (20.3 to 25.5) | 287 / 1000, 28.7% (26.0 to 31.6) | yes | no |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 190 / 1000, 19.0% (16.7 to 21.6) | 193 / 1000, 19.3% (17.0 to 21.9) | yes | yes |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 0 / 1000, 0.0% (0.0 to 0.4) | 71 / 1000, 7.1% (5.7 to 8.9) | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 131 / 2687, 4.9% (4.1 to 5.8) | 127 / 2809, 4.5% (3.8 to 5.3) | no | no |

**f6-captain, outside ±5% of train (27):** inn1.runs.mean -12.2%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn1.overs.mean -6.2%; inn1.runRate -6.3%; inn4.runRate +5.6%; inn1.wicketsPer10Overs +9.4%; inn3.wicketsPer10Overs -5.2%; inn4.wicketsPer10Overs -10.7%; dismissal.runOut.share +18.3%; dismissal.stumped.share -97.5%; inn1.allOut.rate +11.9%; inn1.declared.rate -46.7%; inn2.allOut.rate +12.8%; inn3.declared.rate +5.3%; result.draw.rate +16.5%; result.batFirstWin.rate -32.3%; result.batSecondWin.rate +38.9%; followOn.available.rate -20.9%; chase.target.mean -22.9%; chase.win.rate +64.8%; chase.draw.rate +45.1%; chase.150to249.win +14.3%; chase.250to349.win +150.2%; teams.points.trueSd -13.2%; teams.runsPerWicketScored.trueSd -51.2%; teams.runsPerWicketConceded.trueSd +25.2%.

**f6-captain, outside ±5% of validation (35):** inn1.runs.mean -5.7%; inn3.runs.mean +12.3%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn1.runs.p90 +6.7%; inn3.overs.mean +15.8%; inn1.runRate -7.1%; inn3.wicketsPer10Overs -19.2%; inn4.wicketsPer10Overs -5.9%; overs21to80.wicketsPer10Overs -7.7%; overs81on.wicketsPer10Overs -7.3%; all.sixPct -17.6%; all.extras.per100Overs -6.6%; all.wides.per100Overs +6.1%; all.noBalls.per100Overs -23.1%; all.byes.per100Overs -11.1%; dismissal.runOut.share +19.7%; dismissal.stumped.share -97.8%; inn1.allOut.rate +8.7%; inn1.declared.rate -39.8%; inn2.allOut.rate +8.4%; inn3.declared.rate +27.2%; result.draw.rate +33.4%; result.batFirstWin.rate -8.6%; result.batSecondWin.rate -5.5%; match.overs.mean +5.5%; lead.inn1.absMean +13.8%; followOn.available.rate +7.3%; chase.target.mean -16.0%; chase.win.rate +19.1%; chase.draw.rate +45.3%; chase.150to249.win -14.3%; teams.points.trueSd +43.8%; teams.runsPerWicketScored.trueSd -49.9%; teams.runsPerWicketConceded.trueSd +141.4%.

**f6-captain-v2, outside ±5% of train (29):** inn1.runs.mean -10.5%; inn3.runs.mean +8.6%; inn1.runs.sd +12.6%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn3.overs.mean +9.6%; inn1.runRate -5.8%; inn4.runRate +5.8%; inn1.wicketsPer10Overs +9.4%; inn4.wicketsPer10Overs -9.9%; dismissal.runOut.share +20.9%; dismissal.stumped.share -96.3%; inn1.allOut.rate +15.5%; inn1.declared.rate -61.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -18.7%; result.draw.rate +46.7%; result.batFirstWin.rate -31.9%; result.batSecondWin.rate +19.9%; followOn.available.rate -14.7%; chase.target.mean -11.1%; chase.win.rate +32.4%; chase.draw.rate +94.3%; chase.under150.win -5.1%; chase.150to249.win +9.2%; chase.250to349.win +65.3%; teams.points.trueSd -17.8%; teams.runsPerWicketScored.trueSd -57.4%; teams.runsPerWicketConceded.trueSd +32.7%.

**f6-captain-v2, outside ±5% of validation (34):** inn3.runs.mean +22.5%; inn1.runs.sd +11.8%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn1.runs.p90 +7.1%; inn3.overs.mean +24.5%; inn1.runRate -6.6%; inn3.wicketsPer10Overs -18.3%; inn4.wicketsPer10Overs -5.0%; overs21to80.wicketsPer10Overs -7.0%; overs81on.wicketsPer10Overs -7.7%; all.sixPct -15.5%; all.extras.per100Overs -6.8%; all.wides.per100Overs +6.4%; all.noBalls.per100Overs -22.4%; all.byes.per100Overs -11.8%; dismissal.runOut.share +22.3%; dismissal.stumped.share -96.8%; inn1.allOut.rate +12.3%; inn1.declared.rate -56.0%; inn2.allOut.rate +8.4%; result.draw.rate +67.9%; result.batFirstWin.rate -8.1%; result.batSecondWin.rate -18.5%; match.overs.mean +7.8%; lead.inn1.absMean +16.4%; followOn.available.rate +15.7%; chase.draw.rate +94.5%; chase.under150.win -6.2%; chase.150to249.win -18.1%; chase.250to349.win -32.9%; teams.points.trueSd +36.1%; teams.runsPerWicketScored.trueSd -56.3%; teams.runsPerWicketConceded.trueSd +155.7%.

#### Autopilot and seeded-weather arms (e4 from E1, 500 matches; f6, 1,000 matches)

| Metric | Real train (95%) | Real validation | e4-autopilot: game | vs train | vs validation | f6-autopilot: game | vs train | vs validation | e4-weather: game | vs train | vs validation | f6-weather: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 362.2 | +4.0% **in** | +11.7% | 364.3 | +4.6% **in** | +12.3% | 302.1 | -13.2% | -6.8% | 305.0 | -12.4% | -5.9% |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 345.0 | +6.8% | +10.4% | 350.4 | +8.4% | +12.2% | 321.6 | -0.5% **in** | +3.0% **in** | 314.8 | -2.6% **in** | +0.8% **in** |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 344.2 | +33.8% | +50.9% | 355.2 | +38.0% | +55.7% | 253.9 | -1.4% **in** | +11.3% | 244.9 | -4.8% **in** | +7.3% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 178.4 | +31.9% | +31.0% | 179.2 | +32.4% | +31.6% | 141.7 | +4.7% **in** | +4.0% **in** | 139.2 | +2.9% **in** | +2.2% **in** |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 173.9 | -5.0% **in** | +15.5% | 172.0 | -6.0% | +14.2% | 131.9 | -27.9% | -12.4% | 135.9 | -25.7% | -9.8% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 334.5 | +1.1% **in** | +2.9% **in** | 327.5 | -1.1% **in** | +0.8% **in** | 282.5 | -14.7% | -13.1% | 288.0 | -13.0% | -11.4% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 592.0 | +8.1% | +16.5% | 592.1 | +8.1% | +16.5% | 529.0 | -3.5% **in** | +4.1% **in** | 523.0 | -4.5% **in** | +2.9% **in** |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 85.878 | -18.6% | -11.9% | 91.097 | -13.7% | -6.6% | 92.956 | -11.9% | -4.7% **in** | 98.678 | -6.5% | +1.2% **in** |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 83.182 | -17.4% | -14.8% | 90.449 | -10.2% | -7.4% | 98.679 | -2.0% **in** | +1.0% **in** | 102.3 | +1.5% **in** | +4.7% **in** |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 83.513 | +5.1% | +19.4% | 90.588 | +14.0% | +29.5% | 76.040 | -4.3% **in** | +8.7% | 77.518 | -2.4% **in** | +10.8% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 4.218 | +27.9% | +26.8% | 3.999 | +21.3% | +20.2% | 3.250 | -1.4% **in** | -2.3% **in** | 3.091 | -6.3% | -7.1% |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 4.148 | +29.3% | +29.9% | 3.874 | +20.8% | +21.4% | 3.259 | +1.6% **in** | +2.1% **in** | 3.081 | -4.0% **in** | -3.5% **in** |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 4.136 | +28.7% | +27.2% | 3.941 | +22.6% | +21.2% | 3.378 | +5.1% | +3.9% **in** | 3.205 | -0.3% **in** | -1.4% **in** |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 4.154 | +36.4% | +34.1% | 3.964 | +30.2% | +28.0% | 3.405 | +11.8% | +9.9% | 3.273 | +7.5% | +5.7% |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 1.164 | +31.2% | +20.3% | 1.098 | +23.7% | +13.4% | 1.033 | +16.4% | +6.7% | 0.972 | +9.5% | +0.4% **in** |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 1.202 | +25.6% | +21.4% | 1.106 | +15.5% | +11.6% | 1.013 | +5.9% | +2.3% **in** | 0.976 | +2.0% **in** | -1.5% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 1.192 | +14.4% | -2.4% **in** | 1.094 | +5.1% | -10.4% | 1.042 | +0.1% **in** | -14.7% | 0.982 | -5.8% | -19.6% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 1.141 | -0.7% **in** | +4.6% **in** | 1.057 | -8.0% | -3.0% **in** | 1.103 | -4.0% **in** | +1.1% **in** | 1.029 | -10.4% | -5.6% |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.604 | +16.5% | +16.7% | 3.711 | +20.0% | +20.2% | 2.913 | -5.8% | -5.6% | 3.013 | -2.6% **in** | -2.4% **in** |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 4.400 | +38.6% | +35.4% | 3.961 | +24.8% | +21.9% | 3.427 | +8.0% | +5.5% | 3.106 | -2.1% **in** | -4.4% **in** |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 4.175 | +21.5% | +24.1% | 4.201 | +22.2% | +24.9% | 3.426 | -0.3% **in** | +1.9% **in** | 3.386 | -1.5% **in** | +0.7% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 1.070 | +12.2% | +6.9% | 0.965 | +1.2% **in** | -3.5% **in** | 1.061 | +11.2% | +6.0% | 1.001 | +4.9% **in** | -0.0% **in** |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 1.231 | +34.2% | +22.0% | 1.123 | +22.4% | +11.3% | 1.017 | +10.8% | +0.7% **in** | 0.928 | +1.2% **in** | -8.0% |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 1.155 | -0.1% **in** | -5.2% | 1.171 | +1.3% **in** | -3.9% **in** | 1.077 | -6.8% | -11.6% | 1.125 | -2.6% **in** | -7.6% |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 35.320 | +7.7% | +14.6% | 36.041 | +9.9% | +17.0% | 31.846 | -2.9% **in** | +3.4% **in** | 31.944 | -2.6% **in** | +3.7% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 64.558 | -12.2% | -12.2% | 69.317 | -5.7% | -5.7% | 69.083 | -6.0% | -6.0% | 73.481 | -0.1% **in** | -0.0% **in** |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 21.005 | +43.1% | +40.9% | 14.687 | +0.1% **in** | -1.5% **in** | 20.457 | +39.4% | +37.3% | 14.547 | -0.9% **in** | -2.4% **in** |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 7.987 | +36.0% | +35.6% | 7.677 | +30.7% | +30.4% | 5.979 | +1.8% **in** | +1.5% **in** | 5.952 | +1.3% **in** | +1.1% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.816 | +102.2% | +74.1% | 0.752 | +86.4% | +60.5% | 0.412 | +2.2% **in** | -12.0% | 0.387 | -4.1% **in** | -17.4% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 18.737 | +24.3% | +16.0% | 16.261 | +7.8% | +0.7% **in** | 17.334 | +15.0% | +7.3% | 15.067 | -0.1% **in** | -6.7% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 2.365 | +20.6% | +31.9% | 2.300 | +17.2% | +28.3% | 1.992 | +1.5% **in** | +11.1% | 1.901 | -3.1% **in** | +6.0% |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 3.187 | +18.8% | -11.9% | 3.232 | +20.5% | -10.7% | 2.811 | +4.8% **in** | -22.3% | 2.776 | +3.5% **in** | -23.3% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 5.726 | +26.5% | +15.7% | 4.596 | +1.5% **in** | -7.2% | 5.186 | +14.6% | +4.8% **in** | 4.378 | -3.3% **in** | -11.5% |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 7.459 | +26.3% | +28.7% | 6.133 | +3.8% **in** | +5.8% | 7.345 | +24.4% | +26.8% | 6.011 | +1.8% **in** | +3.8% **in** |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.590 | -4.7% **in** | -3.1% **in** | 0.646 | +4.4% **in** | +6.2% | 0.585 | -5.5% | -3.9% **in** | 0.628 | +1.4% **in** | +3.1% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.207 | +22.2% | +15.4% | 0.156 | -7.9% | -13.0% | 0.220 | +29.6% | +22.4% | 0.174 | +2.8% **in** | -2.9% **in** |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.137 | -18.0% | -16.7% | 0.142 | -15.1% | -13.8% | 0.157 | -6.1% | -4.6% **in** | 0.162 | -3.1% **in** | -1.6% **in** |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.061 | +128.7% | +131.4% | 0.052 | +93.9% | +96.2% | 0.034 | +24.9% | +26.4% | 0.032 | +17.5% | +18.9% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.000 | -98.2% | -98.4% | 0.001 | -95.7% | -96.3% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 1.000 | +25.4% | +21.9% | 1.000 | +25.4% | +21.9% | 0.890 | +11.6% | +8.5% | 0.886 | +11.1% | +8.0% |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.110 | -45.7% | -38.7% | 0.114 | -43.7% | -36.5% |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.364 | +2.3% **in** | +23.7% | 0.407 | +14.4% | +38.3% |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.128 | -34.6% | -25.1% | 0.211 | +7.8% | +23.4% | 0.300 | +53.3% | +75.5% | 0.407 | +108.0% | +138.1% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.428 | -11.7% | +19.2% | 0.361 | -25.5% | +0.6% **in** | 0.302 | -37.7% | -15.9% | 0.246 | -49.3% | -31.5% |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.444 | +38.9% | -5.5% | 0.428 | +33.9% | -8.9% | 0.392 | +22.7% | -16.6% | 0.347 | +8.6% | -26.2% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.190 | +2.8% **in** | -3.4% **in** | 0.185 | +0.1% **in** | -5.9% | 0.198 | +7.2% | +0.7% **in** | 0.170 | -8.0% | -13.5% |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 295.0 | -9.7% | -4.8% **in** | 314.2 | -3.8% **in** | +1.4% **in** | 304.6 | -6.8% | -1.7% **in** | 315.9 | -3.3% **in** | +2.0% **in** |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 184.8 | +9.8% | +24.3% | 181.0 | +7.5% | +21.8% | 179.1 | +6.4% | +20.5% | 168.5 | +0.1% **in** | +13.3% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.184 | -11.8% | +19.6% | 0.194 | -7.0% | +26.1% | 0.164 | -21.4% | +6.6% | 0.164 | -21.4% | +6.6% |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.800 | +8.6% | +6.4% | 0.798 | +8.3% | +6.1% | 0.702 | -4.7% **in** | -6.7% | 0.694 | -5.8% | -7.7% |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 325.0 | +7.1% | +16.8% | 326.6 | +7.6% | +17.3% | 235.3 | -22.4% | -15.5% | 231.4 | -23.8% | -16.9% |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.512 | +68.7% | +21.9% | 0.497 | +63.7% | +18.3% | 0.469 | +54.3% | +11.5% | 0.409 | +34.7% | -2.7% **in** |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.147 | -7.4% | -7.3% | 0.243 | +52.6% | +52.8% | 0.285 | +78.8% | +79.1% | 0.391 | +145.1% | +145.4% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.966 | +2.4% **in** | +1.1% **in** | 0.972 | +3.1% **in** | +1.9% **in** | 0.818 | -13.2% | -14.3% | 0.848 | -10.1% | -11.2% |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.882 | +76.3% | +32.2% | 0.807 | +61.4% | +21.0% | 0.582 | +16.4% | -12.7% | 0.471 | -5.9% | -29.4% |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.515 | +312.1% | +67.4% | 0.461 | +268.8% | +49.8% | 0.302 | +141.6% | -1.9% **in** | 0.226 | +80.8% | -26.5% |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.147 | +7.7% | +78.4% | 0.114 | -16.4% | +38.4% | 0.119 | -12.6% | +44.8% | 0.099 | -27.3% | +20.3% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 2.412 | -56.5% | -55.4% | 2.207 | -60.2% | -59.1% | 2.029 | -63.4% | -62.5% | 2.792 | -49.7% | -48.3% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 6.210 | +8.1% | +108.4% | 5.551 | -3.3% **in** | +86.3% | 7.586 | +32.1% | +154.6% | 7.158 | +24.6% | +140.3% |

| Within ±5% | | | 8 of 60 | (train) | 7 of 60 (validation) | 12 of 60 | (train) | 9 of 60 (validation) | 18 of 60 | (train) | 20 of 60 (validation) | 30 of 60 | (train) | 23 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | e4-autopilot | f6-autopilot | e4-weather | f6-weather | e4-autopilot inside real train interval | f6-autopilot inside real train interval | e4-weather inside real train interval | f6-weather inside real train interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 20 / 171, 11.7% (7.7 to 17.4) | 34 / 319, 10.7% (7.7 to 14.5) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | no | no | n/a | n/a |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 20 / 500, 4.0% (2.6 to 6.1) | 34 / 1000, 3.4% (2.4 to 4.7) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 51 / 171, 29.8% (23.5 to 37.1) | 148 / 319, 46.4% (41.0 to 51.9) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | no | no | n/a | n/a |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 92 / 500, 18.4% (15.3 to 22.0) | 194 / 1000, 19.4% (17.1 to 22.0) | 82 / 500, 16.4% (13.4 to 19.9) | 164 / 1000, 16.4% (14.2 to 18.8) | no | no | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 92 / 92, 100.0% (96.0 to 100.0) | 194 / 194, 100.0% (98.1 to 100.0) | 82 / 82, 100.0% (95.5 to 100.0) | 164 / 164, 100.0% (97.7 to 100.0) | no | no | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 64 / 500, 12.8% (10.2 to 16.0) | 211 / 1000, 21.1% (18.7 to 23.7) | 150 / 500, 30.0% (26.2 to 34.2) | 407 / 1000, 40.7% (37.7 to 43.8) | no | yes | no | no |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 1000, 0.0% (0.0 to 0.4) | 3 / 500, 0.6% (0.2 to 1.8) | 0 / 1000, 0.0% (0.0 to 0.4) | yes | yes | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 95 / 500, 19.0% (15.8 to 22.7) | 185 / 1000, 18.5% (16.2 to 21.0) | 99 / 500, 19.8% (16.5 to 23.5) | 170 / 1000, 17.0% (14.8 to 19.4) | yes | yes | yes | yes |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 48 / 500, 9.6% (7.3 to 12.5) | 96 / 1000, 9.6% (7.9 to 11.6) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 30 / 1631, 1.8% (1.3 to 2.6) | 34 / 3190, 1.1% (0.8 to 1.5) | 61 / 1319, 4.6% (3.6 to 5.9) | 127 / 2535, 5.0% (4.2 to 5.9) | no | no | no | no |

**e4-autopilot, outside ±5% of train (52):** inn2.runs.mean +6.8%; inn3.runs.mean +33.8%; inn1.runs.sd +31.9%; inn1.runs.p90 +8.1%; inn1.overs.mean -18.6%; inn2.overs.mean -17.4%; inn3.overs.mean +5.1%; inn1.runRate +27.9%; inn2.runRate +29.3%; inn3.runRate +28.7%; inn4.runRate +36.4%; inn1.wicketsPer10Overs +31.2%; inn2.wicketsPer10Overs +25.6%; inn3.wicketsPer10Overs +14.4%; overs1to20.runRate +16.5%; overs21to80.runRate +38.6%; overs81on.runRate +21.5%; overs1to20.wicketsPer10Overs +12.2%; overs21to80.wicketsPer10Overs +34.2%; all.runsPerWicket +7.7%; all.dotPct -12.2%; all.onePct +43.1%; all.fourPct +36.0%; all.sixPct +102.2%; all.extras.per100Overs +24.3%; all.wides.per100Overs +20.6%; all.noBalls.per100Overs +18.8%; all.byes.per100Overs +26.5%; all.legByes.per100Overs +26.3%; dismissal.bowled.share +22.2%; dismissal.lbw.share -18.0%; dismissal.runOut.share +128.7%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -100.0%; result.draw.rate -34.6%; result.batFirstWin.rate -11.7%; result.batSecondWin.rate +38.9%; match.overs.mean -9.7%; lead.inn1.absMean +9.8%; followOn.available.rate -11.8%; chase.rate +8.6%; chase.target.mean +7.1%; chase.win.rate +68.7%; chase.draw.rate -7.4%; chase.150to249.win +76.3%; chase.250to349.win +312.1%; teams.points.trueSd +7.7%; teams.runsPerWicketScored.trueSd -56.5%; teams.runsPerWicketConceded.trueSd +8.1%.

**e4-autopilot, outside ±5% of validation (53):** inn1.runs.mean +11.7%; inn2.runs.mean +10.4%; inn3.runs.mean +50.9%; inn1.runs.sd +31.0%; inn1.runs.p10 +15.5%; inn1.runs.p90 +16.5%; inn1.overs.mean -11.9%; inn2.overs.mean -14.8%; inn3.overs.mean +19.4%; inn1.runRate +26.8%; inn2.runRate +29.9%; inn3.runRate +27.2%; inn4.runRate +34.1%; inn1.wicketsPer10Overs +20.3%; inn2.wicketsPer10Overs +21.4%; overs1to20.runRate +16.7%; overs21to80.runRate +35.4%; overs81on.runRate +24.1%; overs1to20.wicketsPer10Overs +6.9%; overs21to80.wicketsPer10Overs +22.0%; overs81on.wicketsPer10Overs -5.2%; all.runsPerWicket +14.6%; all.dotPct -12.2%; all.onePct +40.9%; all.fourPct +35.6%; all.sixPct +74.1%; all.extras.per100Overs +16.0%; all.wides.per100Overs +31.9%; all.noBalls.per100Overs -11.9%; all.byes.per100Overs +15.7%; all.legByes.per100Overs +28.7%; dismissal.bowled.share +15.4%; dismissal.lbw.share -16.7%; dismissal.runOut.share +131.4%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -100.0%; result.draw.rate -25.1%; result.batFirstWin.rate +19.2%; result.batSecondWin.rate -5.5%; lead.inn1.absMean +24.3%; followOn.available.rate +19.6%; chase.rate +6.4%; chase.target.mean +16.8%; chase.win.rate +21.9%; chase.draw.rate -7.3%; chase.150to249.win +32.2%; chase.250to349.win +67.4%; teams.points.trueSd +78.4%; teams.runsPerWicketScored.trueSd -55.4%; teams.runsPerWicketConceded.trueSd +108.4%.

**f6-autopilot, outside ±5% of train (48):** inn2.runs.mean +8.4%; inn3.runs.mean +38.0%; inn1.runs.sd +32.4%; inn1.runs.p10 -6.0%; inn1.runs.p90 +8.1%; inn1.overs.mean -13.7%; inn2.overs.mean -10.2%; inn3.overs.mean +14.0%; inn1.runRate +21.3%; inn2.runRate +20.8%; inn3.runRate +22.6%; inn4.runRate +30.2%; inn1.wicketsPer10Overs +23.7%; inn2.wicketsPer10Overs +15.5%; inn3.wicketsPer10Overs +5.1%; inn4.wicketsPer10Overs -8.0%; overs1to20.runRate +20.0%; overs21to80.runRate +24.8%; overs81on.runRate +22.2%; overs21to80.wicketsPer10Overs +22.4%; all.runsPerWicket +9.9%; all.dotPct -5.7%; all.fourPct +30.7%; all.sixPct +86.4%; all.extras.per100Overs +7.8%; all.wides.per100Overs +17.2%; all.noBalls.per100Overs +20.5%; dismissal.bowled.share -7.9%; dismissal.lbw.share -15.1%; dismissal.runOut.share +93.9%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -100.0%; result.draw.rate +7.8%; result.batFirstWin.rate -25.5%; result.batSecondWin.rate +33.9%; lead.inn1.absMean +7.5%; followOn.available.rate -7.0%; chase.rate +8.3%; chase.target.mean +7.6%; chase.win.rate +63.7%; chase.draw.rate +52.6%; chase.150to249.win +61.4%; chase.250to349.win +268.8%; teams.points.trueSd -16.4%; teams.runsPerWicketScored.trueSd -60.2%.

**f6-autopilot, outside ±5% of validation (51):** inn1.runs.mean +12.3%; inn2.runs.mean +12.2%; inn3.runs.mean +55.7%; inn1.runs.sd +31.6%; inn1.runs.p10 +14.2%; inn1.runs.p90 +16.5%; inn1.overs.mean -6.6%; inn2.overs.mean -7.4%; inn3.overs.mean +29.5%; inn1.runRate +20.2%; inn2.runRate +21.4%; inn3.runRate +21.2%; inn4.runRate +28.0%; inn1.wicketsPer10Overs +13.4%; inn2.wicketsPer10Overs +11.6%; inn3.wicketsPer10Overs -10.4%; overs1to20.runRate +20.2%; overs21to80.runRate +21.9%; overs81on.runRate +24.9%; overs21to80.wicketsPer10Overs +11.3%; all.runsPerWicket +17.0%; all.dotPct -5.7%; all.fourPct +30.4%; all.sixPct +60.5%; all.wides.per100Overs +28.3%; all.noBalls.per100Overs -10.7%; all.byes.per100Overs -7.2%; all.legByes.per100Overs +5.8%; dismissal.caught.share +6.2%; dismissal.bowled.share -13.0%; dismissal.lbw.share -13.8%; dismissal.runOut.share +96.2%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -100.0%; result.draw.rate +23.4%; result.batSecondWin.rate -8.9%; result.inningsWin.rate -5.9%; lead.inn1.absMean +21.8%; followOn.available.rate +26.1%; chase.rate +6.1%; chase.target.mean +17.3%; chase.win.rate +18.3%; chase.draw.rate +52.8%; chase.150to249.win +21.0%; chase.250to349.win +49.8%; teams.points.trueSd +38.4%; teams.runsPerWicketScored.trueSd -59.1%; teams.runsPerWicketConceded.trueSd +86.3%.

**e4-weather, outside ±5% of train (42):** inn1.runs.mean -13.2%; inn1.runs.p10 -27.9%; inn1.runs.p50 -14.7%; inn1.overs.mean -11.9%; inn3.runRate +5.1%; inn4.runRate +11.8%; inn1.wicketsPer10Overs +16.4%; inn2.wicketsPer10Overs +5.9%; overs1to20.runRate -5.8%; overs21to80.runRate +8.0%; overs1to20.wicketsPer10Overs +11.2%; overs21to80.wicketsPer10Overs +10.8%; overs81on.wicketsPer10Overs -6.8%; all.dotPct -6.0%; all.onePct +39.4%; all.extras.per100Overs +15.0%; all.byes.per100Overs +14.6%; all.legByes.per100Overs +24.4%; dismissal.caught.share -5.5%; dismissal.bowled.share +29.6%; dismissal.lbw.share -6.1%; dismissal.runOut.share +24.9%; dismissal.stumped.share -98.2%; inn1.allOut.rate +11.6%; inn1.declared.rate -45.7%; inn2.allOut.rate +12.8%; result.draw.rate +53.3%; result.batFirstWin.rate -37.7%; result.batSecondWin.rate +22.7%; result.inningsWin.rate +7.2%; match.overs.mean -6.8%; lead.inn1.absMean +6.4%; followOn.available.rate -21.4%; chase.target.mean -22.4%; chase.win.rate +54.3%; chase.draw.rate +78.8%; chase.under150.win -13.2%; chase.150to249.win +16.4%; chase.250to349.win +141.6%; teams.points.trueSd -12.6%; teams.runsPerWicketScored.trueSd -63.4%; teams.runsPerWicketConceded.trueSd +32.1%.

**e4-weather, outside ±5% of validation (40):** inn1.runs.mean -6.8%; inn3.runs.mean +11.3%; inn1.runs.p10 -12.4%; inn1.runs.p50 -13.1%; inn3.overs.mean +8.7%; inn4.runRate +9.9%; inn1.wicketsPer10Overs +6.7%; inn3.wicketsPer10Overs -14.7%; overs1to20.runRate -5.6%; overs21to80.runRate +5.5%; overs1to20.wicketsPer10Overs +6.0%; overs81on.wicketsPer10Overs -11.6%; all.dotPct -6.0%; all.onePct +37.3%; all.sixPct -12.0%; all.extras.per100Overs +7.3%; all.wides.per100Overs +11.1%; all.noBalls.per100Overs -22.3%; all.legByes.per100Overs +26.8%; dismissal.bowled.share +22.4%; dismissal.runOut.share +26.4%; dismissal.stumped.share -98.4%; inn1.allOut.rate +8.5%; inn1.declared.rate -38.7%; inn2.allOut.rate +8.4%; inn3.declared.rate +23.7%; result.draw.rate +75.5%; result.batFirstWin.rate -15.9%; result.batSecondWin.rate -16.6%; lead.inn1.absMean +20.5%; followOn.available.rate +6.6%; chase.rate -6.7%; chase.target.mean -15.5%; chase.win.rate +11.5%; chase.draw.rate +79.1%; chase.under150.win -14.3%; chase.150to249.win -12.7%; teams.points.trueSd +44.8%; teams.runsPerWicketScored.trueSd -62.5%; teams.runsPerWicketConceded.trueSd +154.6%.

**f6-weather, outside ±5% of train (30):** inn1.runs.mean -12.4%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn1.overs.mean -6.5%; inn1.runRate -6.3%; inn4.runRate +7.5%; inn1.wicketsPer10Overs +9.5%; inn3.wicketsPer10Overs -5.8%; inn4.wicketsPer10Overs -10.4%; dismissal.runOut.share +17.5%; dismissal.stumped.share -95.7%; inn1.allOut.rate +11.1%; inn1.declared.rate -43.7%; inn2.allOut.rate +12.8%; inn3.declared.rate +14.4%; result.draw.rate +108.0%; result.batFirstWin.rate -49.3%; result.batSecondWin.rate +8.6%; result.inningsWin.rate -8.0%; followOn.available.rate -21.4%; chase.rate -5.8%; chase.target.mean -23.8%; chase.win.rate +34.7%; chase.draw.rate +145.1%; chase.under150.win -10.1%; chase.150to249.win -5.9%; chase.250to349.win +80.8%; teams.points.trueSd -27.3%; teams.runsPerWicketScored.trueSd -49.7%; teams.runsPerWicketConceded.trueSd +24.6%.

**f6-weather, outside ±5% of validation (37):** inn1.runs.mean -5.9%; inn3.runs.mean +7.3%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn3.overs.mean +10.8%; inn1.runRate -7.1%; inn4.runRate +5.7%; inn3.wicketsPer10Overs -19.6%; inn4.wicketsPer10Overs -5.6%; overs21to80.wicketsPer10Overs -8.0%; overs81on.wicketsPer10Overs -7.6%; all.sixPct -17.4%; all.extras.per100Overs -6.7%; all.wides.per100Overs +6.0%; all.noBalls.per100Overs -23.3%; all.byes.per100Overs -11.5%; dismissal.runOut.share +18.9%; dismissal.stumped.share -96.3%; inn1.allOut.rate +8.0%; inn1.declared.rate -36.5%; inn2.allOut.rate +8.4%; inn3.declared.rate +38.3%; result.draw.rate +138.1%; result.batFirstWin.rate -31.5%; result.batSecondWin.rate -26.2%; result.inningsWin.rate -13.5%; lead.inn1.absMean +13.3%; followOn.available.rate +6.6%; chase.rate -7.7%; chase.target.mean -16.9%; chase.draw.rate +145.4%; chase.under150.win -11.2%; chase.150to249.win -29.4%; chase.250to349.win -26.5%; teams.points.trueSd +20.3%; teams.runsPerWicketScored.trueSd -48.3%; teams.runsPerWicketConceded.trueSd +140.3%.

#### A11 team-spread arms (f6, captain V1)

| Metric | Real train (95%) | Real validation | f6-captain: game | vs train | vs validation | f6-spread4: game | vs train | vs validation | f6-spread8: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 305.9 | -12.2% | -5.7% | 305.7 | -12.2% | -5.7% | 307.9 | -11.6% | -5.1% |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 315.9 | -2.3% **in** | +1.1% **in** | 336.5 | +4.1% **in** | +7.7% | 359.8 | +11.3% | +15.2% |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 256.3 | -0.4% **in** | +12.3% | 233.3 | -9.4% | +2.2% **in** | 204.6 | -20.5% | -10.4% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 140.6 | +3.9% **in** | +3.2% **in** | 151.2 | +11.8% | +11.0% | 170.0 | +25.7% | +24.8% |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 135.9 | -25.7% | -9.8% | 114.8 | -37.3% | -23.8% | 95.900 | -47.6% | -36.3% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 288.0 | -13.0% | -11.4% | 296.0 | -10.6% | -8.9% | 286.5 | -13.4% | -11.8% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 542.2 | -1.0% **in** | +6.7% | 560.0 | +2.2% **in** | +10.2% | 563.0 | +2.8% **in** | +10.8% |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 98.967 | -6.2% | +1.5% **in** | 97.901 | -7.2% | +0.4% **in** | 95.750 | -9.2% | -1.8% **in** |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 102.3 | +1.6% **in** | +4.8% **in** | 104.6 | +3.9% **in** | +7.1% | 104.1 | +3.3% **in** | +6.6% |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 80.962 | +1.9% **in** | +15.8% | 82.269 | +3.5% **in** | +17.6% | 82.998 | +4.5% **in** | +18.7% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 3.091 | -6.3% | -7.1% | 3.122 | -5.3% | -6.1% | 3.216 | -2.5% **in** | -3.3% **in** |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 3.087 | -3.8% **in** | -3.3% **in** | 3.232 | +0.7% **in** | +1.2% **in** | 3.488 | +8.7% | +9.3% |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 3.202 | -0.3% **in** | -1.5% **in** | 2.876 | -10.5% | -11.6% | 2.467 | -23.2% | -24.1% |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 3.217 | +5.6% | +3.9% **in** | 3.096 | +1.7% **in** | -0.0% **in** | 2.963 | -2.7% **in** | -4.3% **in** |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 0.971 | +9.4% | +0.4% **in** | 0.969 | +9.1% | +0.1% **in** | 0.960 | +8.2% | -0.8% **in** |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 0.977 | +2.1% **in** | -1.3% **in** | 0.953 | -0.4% **in** | -3.8% **in** | 0.955 | -0.2% **in** | -3.6% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 0.987 | -5.2% | -19.2% | 0.999 | -4.1% **in** | -18.2% | 1.026 | -1.4% **in** | -16.0% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 1.026 | -10.7% | -5.9% | 1.002 | -12.8% | -8.1% | 1.043 | -9.2% | -4.3% **in** |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.017 | -2.4% **in** | -2.3% **in** | 2.973 | -3.9% **in** | -3.7% **in** | 2.945 | -4.8% **in** | -4.6% **in** |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 3.099 | -2.4% **in** | -4.6% **in** | 3.031 | -4.5% **in** | -6.7% | 3.015 | -5.0% **in** | -7.2% |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 3.383 | -1.6% **in** | +0.6% **in** | 3.389 | -1.4% **in** | +0.8% **in** | 3.438 | +0.0% **in** | +2.2% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 0.999 | +4.7% **in** | -0.2% **in** | 0.986 | +3.3% **in** | -1.5% **in** | 0.963 | +0.9% **in** | -3.8% **in** |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 0.932 | +1.5% **in** | -7.7% | 0.923 | +0.6% **in** | -8.6% | 0.928 | +1.2% **in** | -8.0% |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 1.129 | -2.4% **in** | -7.3% | 1.109 | -4.0% **in** | -8.9% | 1.159 | +0.3% **in** | -4.8% **in** |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 31.842 | -2.9% **in** | +3.3% **in** | 31.713 | -3.3% **in** | +2.9% **in** | 31.392 | -4.3% **in** | +1.9% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 73.513 | -0.0% **in** | +0.0% **in** | 73.922 | +0.5% **in** | +0.6% **in** | 74.306 | +1.1% **in** | +1.1% **in** |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 14.530 | -1.0% **in** | -2.5% **in** | 14.301 | -2.5% **in** | -4.1% **in** | 13.908 | -5.2% | -6.7% |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 5.955 | +1.4% **in** | +1.1% **in** | 5.921 | +0.8% **in** | +0.6% **in** | 6.071 | +3.4% **in** | +3.1% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.386 | -4.3% **in** | -17.6% | 0.382 | -5.4% | -18.6% | 0.372 | -7.8% | -20.6% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 15.094 | +0.1% **in** | -6.6% | 15.177 | +0.7% **in** | -6.0% | 15.177 | +0.7% **in** | -6.0% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 1.902 | -3.0% **in** | +6.1% | 1.892 | -3.6% **in** | +5.5% | 1.846 | -5.9% | +3.0% **in** |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 2.783 | +3.7% **in** | -23.1% | 2.827 | +5.4% | -21.9% | 2.813 | +4.8% **in** | -22.2% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 4.399 | -2.8% **in** | -11.1% | 4.457 | -1.5% **in** | -9.9% | 4.624 | +2.1% **in** | -6.6% |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 6.009 | +1.7% **in** | +3.7% **in** | 6.001 | +1.6% **in** | +3.6% **in** | 5.894 | -0.2% **in** | +1.7% **in** |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.627 | +1.4% **in** | +3.1% **in** | 0.624 | +0.8% **in** | +2.5% **in** | 0.622 | +0.6% **in** | +2.3% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.174 | +3.0% **in** | -2.7% **in** | 0.178 | +4.9% **in** | -0.9% **in** | 0.182 | +7.3% | +1.4% **in** |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.162 | -3.1% **in** | -1.6% **in** | 0.163 | -2.3% **in** | -0.7% **in** | 0.163 | -2.5% **in** | -1.0% **in** |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.032 | +18.3% | +19.7% | 0.030 | +11.3% | +12.6% | 0.029 | +7.0% | +8.3% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -97.5% | -97.8% | 0.001 | -97.0% | -97.4% | 0.000 | -99.6% | -99.7% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 0.892 | +11.9% | +8.7% | 0.864 | +8.4% | +5.3% | 0.822 | +3.1% **in** | +0.2% **in** |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.108 | -46.7% | -39.8% | 0.136 | -32.9% | -24.2% | 0.178 | -12.2% | -0.8% **in** |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.375 | +5.3% | +27.2% | 0.304 | -14.5% | +3.4% **in** | 0.235 | -33.9% | -20.1% |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.228 | +16.5% | +33.4% | 0.204 | +4.3% **in** | +19.3% | 0.156 | -20.3% | -8.7% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.328 | -32.3% | -8.6% | 0.364 | -24.9% | +1.4% **in** | 0.408 | -15.8% | +13.7% |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.444 | +38.9% | -5.5% | 0.430 | +34.6% | -8.5% | 0.436 | +36.4% | -7.3% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.190 | +2.8% **in** | -3.4% **in** | 0.302 | +63.4% | +53.6% | 0.482 | +160.8% | +145.2% |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 326.9 | +0.1% **in** | +5.5% | 319.7 | -2.2% **in** | +3.2% **in** | 308.6 | -5.5% | -0.4% **in** |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 169.1 | +0.5% **in** | +13.8% | 218.2 | +29.6% | +46.8% | 295.3 | +75.4% | +98.6% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.165 | -20.9% | +7.3% | 0.216 | +3.5% **in** | +40.4% | 0.284 | +36.1% | +84.6% |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.757 | +2.7% **in** | +0.7% **in** | 0.624 | -15.3% | -17.0% | 0.452 | -38.7% | -39.9% |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 233.8 | -22.9% | -16.0% | 221.4 | -27.0% | -20.5% | 224.5 | -26.0% | -19.4% |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.501 | +64.8% | +19.1% | 0.514 | +69.3% | +22.4% | 0.482 | +58.7% | +14.7% |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.231 | +45.1% | +45.3% | 0.208 | +30.8% | +30.9% | 0.199 | +25.0% | +25.2% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.933 | -1.0% **in** | -2.2% **in** | 0.956 | +1.4% **in** | +0.1% **in** | 0.934 | -0.9% **in** | -2.1% **in** |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.571 | +14.3% | -14.3% | 0.462 | -7.5% | -30.7% | 0.579 | +15.8% | -13.2% |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.313 | +150.2% | +1.7% **in** | 0.296 | +136.7% | -3.9% **in** | 0.236 | +89.0% | -23.2% |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.119 | -13.2% | +43.8% | 0.232 | +69.8% | +181.2% | 0.280 | +105.0% | +239.5% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 2.709 | -51.2% | -49.9% | 9.962 | +79.5% | +84.4% | 18.346 | +230.6% | +239.5% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 7.191 | +25.2% | +141.4% | 14.595 | +154.1% | +389.9% | 25.576 | +345.3% | +758.4% |

| Within ±5% | | | 33 of 60 | (train) | 25 of 60 (validation) | 29 of 60 | (train) | 22 of 60 (validation) | 24 of 60 | (train) | 22 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | f6-captain | f6-spread4 | f6-spread8 | f6-captain inside real train interval | f6-spread4 inside real train interval | f6-spread8 inside real train interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a | n/a |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 500, 0.0% (0.0 to 0.8) | no | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a | n/a |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 165 / 1000, 16.5% (14.3 to 18.9) | 108 / 500, 21.6% (18.2 to 25.4) | 142 / 500, 28.4% (24.6 to 32.5) | no | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 165 / 165, 100.0% (97.7 to 100.0) | 108 / 108, 100.0% (96.6 to 100.0) | 142 / 142, 100.0% (97.4 to 100.0) | no | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 228 / 1000, 22.8% (20.3 to 25.5) | 102 / 500, 20.4% (17.1 to 24.1) | 78 / 500, 15.6% (12.7 to 19.0) | yes | yes | no |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 0 / 1000, 0.0% (0.0 to 0.4) | 1 / 500, 0.2% (0.0 to 1.1) | 0 / 500, 0.0% (0.0 to 0.8) | yes | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 190 / 1000, 19.0% (16.7 to 21.6) | 151 / 500, 30.2% (26.3 to 34.4) | 241 / 500, 48.2% (43.9 to 52.6) | yes | no | no |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 500, 0.0% (0.0 to 0.8) | no | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 131 / 2687, 4.9% (4.1 to 5.8) | 102 / 1340, 7.6% (6.3 to 9.2) | 174 / 1338, 13.0% (11.3 to 14.9) | no | no | no |

**f6-captain, outside ±5% of train (27):** inn1.runs.mean -12.2%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn1.overs.mean -6.2%; inn1.runRate -6.3%; inn4.runRate +5.6%; inn1.wicketsPer10Overs +9.4%; inn3.wicketsPer10Overs -5.2%; inn4.wicketsPer10Overs -10.7%; dismissal.runOut.share +18.3%; dismissal.stumped.share -97.5%; inn1.allOut.rate +11.9%; inn1.declared.rate -46.7%; inn2.allOut.rate +12.8%; inn3.declared.rate +5.3%; result.draw.rate +16.5%; result.batFirstWin.rate -32.3%; result.batSecondWin.rate +38.9%; followOn.available.rate -20.9%; chase.target.mean -22.9%; chase.win.rate +64.8%; chase.draw.rate +45.1%; chase.150to249.win +14.3%; chase.250to349.win +150.2%; teams.points.trueSd -13.2%; teams.runsPerWicketScored.trueSd -51.2%; teams.runsPerWicketConceded.trueSd +25.2%.

**f6-captain, outside ±5% of validation (35):** inn1.runs.mean -5.7%; inn3.runs.mean +12.3%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn1.runs.p90 +6.7%; inn3.overs.mean +15.8%; inn1.runRate -7.1%; inn3.wicketsPer10Overs -19.2%; inn4.wicketsPer10Overs -5.9%; overs21to80.wicketsPer10Overs -7.7%; overs81on.wicketsPer10Overs -7.3%; all.sixPct -17.6%; all.extras.per100Overs -6.6%; all.wides.per100Overs +6.1%; all.noBalls.per100Overs -23.1%; all.byes.per100Overs -11.1%; dismissal.runOut.share +19.7%; dismissal.stumped.share -97.8%; inn1.allOut.rate +8.7%; inn1.declared.rate -39.8%; inn2.allOut.rate +8.4%; inn3.declared.rate +27.2%; result.draw.rate +33.4%; result.batFirstWin.rate -8.6%; result.batSecondWin.rate -5.5%; match.overs.mean +5.5%; lead.inn1.absMean +13.8%; followOn.available.rate +7.3%; chase.target.mean -16.0%; chase.win.rate +19.1%; chase.draw.rate +45.3%; chase.150to249.win -14.3%; teams.points.trueSd +43.8%; teams.runsPerWicketScored.trueSd -49.9%; teams.runsPerWicketConceded.trueSd +141.4%.

**f6-spread4, outside ±5% of train (31):** inn1.runs.mean -12.2%; inn3.runs.mean -9.4%; inn1.runs.sd +11.8%; inn1.runs.p10 -37.3%; inn1.runs.p50 -10.6%; inn1.overs.mean -7.2%; inn1.runRate -5.3%; inn3.runRate -10.5%; inn1.wicketsPer10Overs +9.1%; inn4.wicketsPer10Overs -12.8%; all.sixPct -5.4%; all.noBalls.per100Overs +5.4%; dismissal.runOut.share +11.3%; dismissal.stumped.share -97.0%; inn1.allOut.rate +8.4%; inn1.declared.rate -32.9%; inn2.allOut.rate +12.8%; inn3.declared.rate -14.5%; result.batFirstWin.rate -24.9%; result.batSecondWin.rate +34.6%; result.inningsWin.rate +63.4%; lead.inn1.absMean +29.6%; chase.rate -15.3%; chase.target.mean -27.0%; chase.win.rate +69.3%; chase.draw.rate +30.8%; chase.150to249.win -7.5%; chase.250to349.win +136.7%; teams.points.trueSd +69.8%; teams.runsPerWicketScored.trueSd +79.5%; teams.runsPerWicketConceded.trueSd +154.1%.

**f6-spread4, outside ±5% of validation (38):** inn1.runs.mean -5.7%; inn2.runs.mean +7.7%; inn1.runs.sd +11.0%; inn1.runs.p10 -23.8%; inn1.runs.p50 -8.9%; inn1.runs.p90 +10.2%; inn2.overs.mean +7.1%; inn3.overs.mean +17.6%; inn1.runRate -6.1%; inn3.runRate -11.6%; inn3.wicketsPer10Overs -18.2%; inn4.wicketsPer10Overs -8.1%; overs21to80.runRate -6.7%; overs21to80.wicketsPer10Overs -8.6%; overs81on.wicketsPer10Overs -8.9%; all.sixPct -18.6%; all.extras.per100Overs -6.0%; all.wides.per100Overs +5.5%; all.noBalls.per100Overs -21.9%; all.byes.per100Overs -9.9%; dismissal.runOut.share +12.6%; dismissal.stumped.share -97.4%; inn1.allOut.rate +5.3%; inn1.declared.rate -24.2%; inn2.allOut.rate +8.4%; result.draw.rate +19.3%; result.batSecondWin.rate -8.5%; result.inningsWin.rate +53.6%; lead.inn1.absMean +46.8%; followOn.available.rate +40.4%; chase.rate -17.0%; chase.target.mean -20.5%; chase.win.rate +22.4%; chase.draw.rate +30.9%; chase.150to249.win -30.7%; teams.points.trueSd +181.2%; teams.runsPerWicketScored.trueSd +84.4%; teams.runsPerWicketConceded.trueSd +389.9%.

**f6-spread8, outside ±5% of train (36):** inn1.runs.mean -11.6%; inn2.runs.mean +11.3%; inn3.runs.mean -20.5%; inn1.runs.sd +25.7%; inn1.runs.p10 -47.6%; inn1.runs.p50 -13.4%; inn1.overs.mean -9.2%; inn2.runRate +8.7%; inn3.runRate -23.2%; inn1.wicketsPer10Overs +8.2%; inn4.wicketsPer10Overs -9.2%; all.onePct -5.2%; all.sixPct -7.8%; all.wides.per100Overs -5.9%; dismissal.bowled.share +7.3%; dismissal.runOut.share +7.0%; dismissal.stumped.share -99.6%; inn1.declared.rate -12.2%; inn2.allOut.rate +12.8%; inn3.declared.rate -33.9%; result.draw.rate -20.3%; result.batFirstWin.rate -15.8%; result.batSecondWin.rate +36.4%; result.inningsWin.rate +160.8%; match.overs.mean -5.5%; lead.inn1.absMean +75.4%; followOn.available.rate +36.1%; chase.rate -38.7%; chase.target.mean -26.0%; chase.win.rate +58.7%; chase.draw.rate +25.0%; chase.150to249.win +15.8%; chase.250to349.win +89.0%; teams.points.trueSd +105.0%; teams.runsPerWicketScored.trueSd +230.6%; teams.runsPerWicketConceded.trueSd +345.3%.

**f6-spread8, outside ±5% of validation (38):** inn1.runs.mean -5.1%; inn2.runs.mean +15.2%; inn3.runs.mean -10.4%; inn1.runs.sd +24.8%; inn1.runs.p10 -36.3%; inn1.runs.p50 -11.8%; inn1.runs.p90 +10.8%; inn2.overs.mean +6.6%; inn3.overs.mean +18.7%; inn2.runRate +9.3%; inn3.runRate -24.1%; inn3.wicketsPer10Overs -16.0%; overs21to80.runRate -7.2%; overs21to80.wicketsPer10Overs -8.0%; all.onePct -6.7%; all.sixPct -20.6%; all.extras.per100Overs -6.0%; all.noBalls.per100Overs -22.2%; all.byes.per100Overs -6.6%; dismissal.runOut.share +8.3%; dismissal.stumped.share -99.7%; inn2.allOut.rate +8.4%; inn3.declared.rate -20.1%; result.draw.rate -8.7%; result.batFirstWin.rate +13.7%; result.batSecondWin.rate -7.3%; result.inningsWin.rate +145.2%; lead.inn1.absMean +98.6%; followOn.available.rate +84.6%; chase.rate -39.9%; chase.target.mean -19.4%; chase.win.rate +14.7%; chase.draw.rate +25.2%; chase.150to249.win -13.2%; chase.250to349.win -23.2%; teams.points.trueSd +239.5%; teams.runsPerWicketScored.trueSd +239.5%; teams.runsPerWicketConceded.trueSd +758.4%.

## 5. Checks

Run on `54682d7` (the last commit with code; later commits change only this page and add `e2-analysis.json`). Branch based on `main` at `c6b553c`.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (9 files, 51 tests, exit 0), including the whole-match identity test, the V2 captain rules and the E2 fitting rule |
| Extraction tests | `python3 -I -m unittest discover -s tests -p test_e1_real_extract.py` | PASS (5 tests) |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/`, `scripts/stage-e/`, `tests/unit/stage-e-*`, `tests/test_e1_real_extract.py` and `tests/fixtures/stage-e/` (`main` is now at `4937949`) |

## 6. Proposed owner decisions

1. **Whether to release `calibrated-red-ball-02` (f6)** as the red-ball model in a later pull request, reading the holdout (2024 onward, 118 matches) once at that point and publishing the result, pass or fail. It closes E1's targeted misses (singles, bowled and lbw) and has 33 of 60 headline metrics within ±5% of train (25 of validation) against e4's 20 and 20; its remaining misses are mostly the first innings, the fourth-innings chase and team spread.
2. **The captain (decided: change it):** V2 shows the direction works (600-plus innings and 350-plus targets appear, chase win rate moves from 50% to 40%) but overshoots draws and 600-plus innings and still enforces the follow-on 88% of the time. Proposed: one more research step, a V3 with retuned constants registered and measured as here, before the separate, versioned game pull request for new matches.
3. **Team spread (A11, decided: run it):** D1's offset is far too strong in red-ball (k = 4 doubles real spread). If the owner wants spread in the world, a measured red-ball offset near k = 1.5 to 2 first; otherwise none.
4. **Weather (decided: off by default):** no action; the arm shows weather would push draws to 41%.
5. **The exhibition AI opponent's bowling-plan defect** is being fixed in a separate pull request; this harness keeps its workaround.

