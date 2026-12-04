# Stage E slice E2: the second registered red-ball round (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the red-ball engine (`LC_RED5_01`), the generator, `DELIVERY_DRAW_REGISTRY`, the probability packs, the model registry, every default, captain and set-up, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-e/fit-e2/` and is never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** The owner chose a second registered red-ball round before any release (E1, [section 6](E1_RED_BALL_CALIBRATION.md), option 3), relayed on 4 December 2026: add a term for twos and threes and separate bowled and lbw terms, pre-register, fit on E1's splits, choose, then measure and compare with E1's `e4` and `synthetic-alpha-01`. At registration three E1 questions were **open owner decisions**: the captain's follow-on and declaration rule, weather by default, and the A11 team-spread experiment. The owner answered them later the same day; see Amendment 1. The exhibition AI opponent's bowling-plan defect is fixed in a separate pull request; the harness keeps its `cleanBowlingPlan` workaround.

**Base.** Branch `stage-e/red-ball-round-2` from `main` at `c6b553c` (E1 merged as #253), 4 December 2026.

**Candidate name.** `calibrated-red-ball-02` (E1's chosen candidate was the research name `calibrated-red-ball-01`). A research name only: nothing is registered under it. Candidates are called f0 to f8 so that they are not confused with E1's e0 to e8.

## Headline

Written after the measurements; see Part B.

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

Written after the fit; see the commits after the registration.
