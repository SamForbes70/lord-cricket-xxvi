# Stage E slice E1: the red-ball model against real men's Test cricket (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the red-ball engine (`LC_RED5_01`), the generator, `DELIVERY_DRAW_REGISTRY`, the probability packs, the model registry, every default, captain and set-up, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-e/fit/` and is never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read: its innings are never parsed, and every script that reads real data refuses it.

**Authority.** Owner decisions of 1 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-01.md), section 1: "One-day (ODI) first, then red-ball") and 2 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-02.md), B1 to B4, applied here in their red-ball form, section 1a). One-day is released (`calibrated-odi-01`, [ADR 045](../../decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md)); red-ball is next. A release would be a later, separate pull request.

**Base.** Branch `stage-e/red-ball-calibration-research` from `main` at `88cc418`, 3 and 4 December 2026. Model `synthetic-alpha-01`; red-ball captain `adviseRed5Captain` through `apps/batch` `tacticalRed5Step`, profile BALANCED.

**Candidate name.** The code names calibrated models `calibrated-<format>-<nn>` with the format in lower case (`calibrated-t20-03`, `calibrated-odi-01`); the red-ball format's code is `RED_BALL`. The candidate is therefore called **`calibrated-red-ball-01`** (the brief's working name was `calibrated-test-01`). It is a research name only: nothing is registered under it.

## Headline

- **Data:** 460 train and 117 validation men's five-day Tests between full members (2009-11-24 to 2023); the 118 holdout Tests (2024 onward) were not read.
- **Current model:** `synthetic-alpha-01` with the captain has **3 of 60** headline metrics within ±5% of train (4 of 60 of validation). Wickets fall twice as fast as in real Tests, first innings average 189 against 348, and no match in 1,000 is drawn.
- **Candidate:** the registered fit (eight steps, no early stop) chose **e4**, `calibrated-red-ball-01`: **20 of 60** within ±5% of train and of validation; validation J 109 against 3,290. Draws 12.6% (real 19.6%), innings victories 21.1% (real 18.5%, inside its interval).
- **Still missing:** 40 metrics on each split, listed in Part B; above all singles (+38%), first-innings length (-15%), bowled share (+32%), the fourth-innings chase (wins 57% against 30%) and, from the captain rather than the model, the follow-on (always enforced) and first-innings declarations (half the real rate). Rare events: 2 of 8 inside the real interval.
- **Nothing is registered or changed in the game.** Release, a second round, the captain and the AI-opponent defect are owner decisions (section 6).

## 1. Data, cohort and splits

| Item | Value |
| --- | --- |
| Source | Cricsheet `tests_json.zip`, https://cricsheet.org/downloads/tests_json.zip, ODC-By 1.0 (https://cricsheet.org/licensing/) |
| Acquisition | `scripts/stage-e/e1-acquire.py` (the D1 acquirer with the Test URL), 3 December 2026 23:47:33 UTC; raw archive and `acquisition.json` in `/home/user/lcx-data/e1/` (outside the repository, not committed) |
| Archive SHA-256 | `9c55ae54c51c632e997c77a97faa7af81676b7474a0bace4417a591de016504c` (17,521,252 bytes, 930 JSON matches: 906 men's, 24 women's) |
| Licence notice SHA-256 | `11a6d83734845ad09d809667aa219857a5b985b28c258a2eebf5677668a6bd3b` (the same notice as the T20 and ODI archives) |
| Cohort | `gender == male`, `team_type == international`, `match_type == Test`, both teams among the 12 ICC full members, first day on or after **2009-11-24**, not one of the five four-day Tests |
| Train (fitting) | 2009-11-24 to 2020-12-31: **460 matches** |
| Validation (model choice, out-of-sample report) | 2021-01-01 to 2023-12-31: **117 matches** |
| Holdout (untouched) | **2024-01-01 onward: 118 matches**. Ids and dates only; the extraction never parses their innings. Reserved for the one read at release. |
| Excluded | 24 women's; 1 men's with a non-member side (the ICC World XI, 2005); 205 full-member Tests before 2009-11-24; 5 four-day Tests (3 in train and validation, 2 in the holdout period) |

Match ids and dates per split: [`e1-splits.json`](e1-splits.json). Every match in the cohort has at least one ball, so no match is left out as abandoned.

**Why this cohort.**
- **Full members only**, the red-ball form of B1 (the D1 list of 12). Cricsheet's Test archive holds no Afghanistan Test, so in practice 11 members appear; Ireland has fewer than 20 cohort Tests and so drops out of the team-spread measure, as associates did in D1.
- **From 24 November 2009** (New Zealand v Pakistan, Dunedin), [Inference from public records] the first Test played under the ICC's standard review-system playing condition. Reviews change lbw counts and so the dismissal mix; earlier Tests are a different game in that respect. The other Test conditions the game models (the follow-on at a lead of 200, a new ball after 80 overs, 90 overs a day) did not change in this period.
- **Four-day Tests are left out** because the game plays five-day matches only: South Africa v Zimbabwe (December 2017), England v Ireland (July 2019 and June 2023), Ireland v Zimbabwe (July 2024) and England v Zimbabwe (May 2025), by Cricsheet id (`FOUR_DAY_TESTS` in `e1-real-extract.py`). [Inference] They were identified from public fixture records and the archive's ids, dates and teams; no innings was read.
- **The date split also tests drift.** [Inference] Test scoring rose in the validation period (England's faster batting from 2022), so the validation split is a harder test than the train split. Train is 2009 to 2020 so that validation (117) and holdout (118) are of similar size; with train to 2021 the validation split would have had only 75 matches.

**Splits are fresh.** Every earlier holdout in the repository (M7E, M7G, C1 to C8, D1) is a T20 or one-day holdout; none is touched. The split is fixed in the extraction script by date only, before any analysis; the extraction raises `HoldoutRefused` if asked to read a holdout match, and `e1-analyse.ts` and `e1-fit.ts` refuse any real file that is not the train or validation split or that holds a holdout match id (`assertNoHoldout`, unit-tested).

**Innings and matches.**
- Each innings ends ALL_OUT (10 wickets, or fewer with the rest absent hurt), DECLARED, TARGET_REACHED (the last innings of a match won by wickets) or MATCH_ENDED (stopped by the end of the match). Innings-level penalty runs are added to the total. Retired hurt and retired not out are not wickets.
- The fourth innings's target is the defending side's aggregate minus the chasing side's first innings, plus one.
- [Inference] Real Tests lose time to weather; the game's exhibitions do not unless the player presses the weather check (section 3). Draws and fourth-innings outcomes are compared with that difference in mind.

### 1a. The red-ball form of owner decisions B1 to B4

| One-day decision (2 December 2026) | Red-ball form applied here |
| --- | --- |
| B1: cohort of the 12 full members from the current playing conditions (5 July 2015) | Men's Tests between the 12 full members from 24 November 2009 (standard reviews), five-day Tests only |
| B2: a pre-registered fit | Part A below, committed and pushed before any candidate was run |
| B3: team spread as wide as among real full members | Measured for the game and for real Tests (section 4, Part B); the fictional world is not changed here; a proposal goes to the owner |
| B4: the holdout read once, at release | The holdout (2024 onward) is not read by any E1 script; it is read once, at a later release pull request, whatever the result |

## 2. Metrics (both sides through one code path)

`scripts/stage-e/red-ball-metrics.ts` computes every metric from a per-match record that both the real extraction (`e1-real-extract.py`) and the game harness (`e1-red-game.ts`) write. Its fold is checked against the Python fold on a shared fabricated Test (`tests/fixtures/stage-e/e1-fold-fixture.json`, `tests/test_e1_real_extract.py`, `tests/unit/stage-e-red-ball-metrics.test.ts`).

| Metric | Definition |
| --- | --- |
| Innings totals | mean of completed innings (all out, declared or target reached) by innings number 1 to 3; first innings also SD and P10 / P50 / P90; mean overs of completed innings |
| Rates by innings | runs per over and wickets per 10 overs over every ball of innings 1, 2, 3 and 4 |
| Rates by phase | phase by legal balls in the innings before the ball: overs 1 to 20, 21 to 80, 81 on (the second new ball); runs per over, wickets per 10 overs, dot %, four %, six %, caught and bowled-plus-lbw wickets per 10 overs, non-boundary runs per ball |
| Ball mix | dot, single, four and six % of legal balls; runs per wicket (all innings) |
| Extras | wides, no-balls, byes and leg-byes per 100 overs (Test innings differ widely in length, so per innings would mix length with rate) |
| Dismissal mix | share of wickets caught, bowled, lbw, run out, stumped |
| Declarations | share of completed first innings declared and of completed third innings declared; first and second innings all out |
| Results | draw, side batting first wins, side batting second wins, innings victory; mean overs in a match; mean absolute first-innings lead |
| Follow-on | available (two completed innings, the side batting first ahead by 200 or more) per match; enforced per match; enforced when available |
| Fourth innings | share of matches with a fourth innings; mean target; win and draw share, overall and by target band (under 150, 150 to 249, 250 to 349, 350 and over) |
| Team spread | between-team true SD (method of moments, as D1) of points per match (win 1, draw 0.5, loss 0) and of runs per wicket scored and conceded; teams with at least 20 matches |

**Headline metrics:** 60 (`HEADLINE_METRICS`). **Tolerance:** the gap is game / real - 1; within ±5% is "within band". Real values carry sampling error: the train split's match-bootstrap 95% interval (200 replicates) is given beside each.

**Rare events** (owner decision of 1 December 2026, section 1) are reported as a count over a base with a Wilson 95% interval, for real and game, because a ±5% claim on few cases means nothing: successful fourth-innings chases of 350 or more (of such chases, and per match), drawn chases of 350 or more, the follow-on enforced (per match and when available), draws, ties, innings victories, first innings of 600 or more, and all-out innings under 100.

## 3. Game harness

`scripts/stage-e/e1-red-game.ts`, one record per match.
- **Set-up:** the frozen 100-seed corpus (`tests/fixtures/t20/seed_corpus.json`) gives each match's seed, team pair and ground on the red-ball template `tests/fixtures/world/red5-valid-setup.json`; each side is the suggested RED_BALL eleven. Repeat r > 0 appends `-e1r<r>` to each seed, in memory only. Measurements use repeats 0 to 9 (1,000 matches); fitting uses repeats 20 and 21 (200 matches), which no measurement uses.
- **Drivers:** `captain` (default): the red-ball tactical captain on both sides (`apps/batch` `tacticalRed5Step`, profile BALANCED: declarations, follow-on, new ball, bowling changes, batting and bowling plans, fields). It always bats on winning the toss (its fallback, the autopilot's choice). `autopilot`: `red5FixtureAutopilotStep` on both sides (bats first, always enforces the follow-on, never declares, never changes a plan).
- **Weather:** off by default, as in an exhibition where the player never presses the weather check. The `--weather` arm applies the game's seeded weather (`nextSafeBoundaryWeatherInterruption`) at every safe over boundary.
- **Models:** `synthetic-alpha-01` runs the engine exactly as the game does. A candidate's deliveries come from the D1 research generator (`scripts/stage-d/odi-research-generator.ts`, unchanged), and are committed through the engine's own `applyRed5FixtureResolution`, so the scoring kernel, rules, clock, reducer, ledger and captain are the engine's. The engine's generator phase is always `RED_BALL`; a candidate keys its phase terms by the research sub-phases RED_EARLY, RED_MIDDLE and RED_LATE (innings overs 1 to 20, 21 to 80, 81 on), and the harness passes the current sub-phase's values under the key `RED_BALL` (`componentsForSubPhase`). A unit test (`tests/unit/stage-e-red-ball-harness.test.ts`) shows that the research path with no components reproduces `synthetic-alpha-01` delivery for delivery over a whole five-day match.
- **A defect found in the captain path.** `tacticalRed5Step` builds its SET_BOWLING_PLAN command from the engine's stored plan. After a plan change within an over the stored plan also carries the event's `type` key, which the command schema refuses, so the first baseline run stopped with a ZodError in its first 100 matches. The T20 exhibition opponent already guards against this (`apps/web/src/match/ai-opponent.ts`, line 238); the red-ball and one-day branches of the same file (lines 331 and 552) still spread the stored plan, so [Inference] the red-ball exhibition AI opponent can hit the same error in the game. The harness keeps only the plan's own fields (`cleanBowlingPlan`, unit-tested); the advice is unchanged. The game is not changed here; a fix is proposed in section 6.
- **Cost:** about 4 seconds a match a core with the captain on an idle machine; `bash scripts/stage-e/e1-run-game.sh <out-dir> <matches> [first-repeat] [flags]` runs two jobs and merges the records.

## 4. Baseline: `synthetic-alpha-01` against real Tests

Measured before any candidate was run: `synthetic-alpha-01`, the captain on both sides, 1,000 matches (repeats 0 to 9), against train (460 matches) and validation (117). The autopilot (500 matches, repeats 0 to 4) and seeded-weather (500 matches, repeats 0 to 4) arms are in Part B, "Measurement", beside the candidate's.

**3 of the 60 headline metrics are within ±5% of train and 4 of 60 of validation.** The current model plays a short, low-scoring game:
- **Wickets fall about twice as fast** (1.83 a 10 overs against 0.89 in the first innings), so runs per wicket are 18.6 against 32.8 and a first innings averages 189 runs in 55 overs against 348 in 106. The run rate itself is close (3.45 against 3.30).
- **Scoring shape:** too few dots (65.7% against 73.5%) and far too many singles (23.1% against 14.7%), too few fours (4.3% against 5.9%); wides are 3.4 times too frequent; byes and leg-byes too rare.
- **Dismissal mix:** lbw half as common as real (8.3% of wickets against 16.7%); no stumpings at all.
- **Match shape:** no draws in 1,000 matches (real 19.6%); the first innings is never declared (real 20.3%); the follow-on is available in 1.7% of matches (real 20.9%) and the captain enforces it every time (real 47.9%); innings victories 4.1% (real 18.5%); 7.1% of all-out innings end under 100 (real 2.6%).
- **Team spread:** the true SD of runs per wicket scored between teams is 0.95 against 5.55 real (B3's finding, in red-ball form).

The full tables (60 metrics with the real split's match-bootstrap 95% interval, the rare events with Wilson intervals, and every miss listed) are in Part B, "Measurement", where the baseline sits beside the candidate on the same seeds.

## Part A: fit registration (committed and pushed before any E1 candidate is run)

This part is the pre-registration. After it is pushed, its sections are not changed except for typing errors, each recorded as such in Part B.

### A1. What stays fixed

- **Data.** The archive above (SHA-256 `9c55ae54...504c`), the cohort and the splits (`e1-splits.json`). Train for every fitting step; validation only for the choice and the report; the holdout is not read.
- **Harness.** `e1-red-game.ts` with the D1 research generator, unchanged; its identity test must pass before any run.
- **Fitting sample.** 200 matches per candidate, corpus repeats 20 and 21, the tactical captain on both sides, no weather. Every candidate uses the same seeds (common random numbers). Nothing measured on repeats 0 to 9 feeds a fitting step or the choice.

### A2. Structure of `calibrated-red-ball-01` (`scripts/stage-e/e1-candidate.ts`)

The same structure as D1's one-day candidate, reusing calibrated-t20-03's registered components (copied, never modified):
- **Skill:** calibrated-t20-01's skill V5 terms unchanged, re-centred on the world pack's RED_BALL rating means by C2's rule (batting skills over non-bowlers, bowling skills over bowling-capable players): timing 60, power 56, defence 66, rotation 59, control 61, movement 60, variation 60. The red-ball engine reads `skills.RED_BALL`.
- **Delivery:** calibrated-t20-03's delivery V4 unchanged, with red-ball sub-phase keys for the phase-keyed terms.
- **Tactics:** calibrated-t20-01's tactics V1 unchanged (design choices, not fitted).
- **Fixed values:** EDGE intercept 0 and top-aggression catch term 0 in every sub-phase; HIT_WICKET intercept -16,000 (the T20 and D1 value).

### A3. Fitted parameters (22), nothing else

For each sub-phase (overs 1 to 20, 21 to 80, 81 on), in basis points on a feature of 10,000:

| Parameter | Term | Target (train, same phase) | Bounds |
| --- | --- | --- | --- |
| missPad | MISS and PAD contact intercept (tied) | dot % | ±30,000 |
| aerial | AERIAL contact intercept | six % | ±30,000 |
| runsGround4 | "4" run category of a ground shot (`runsPhaseBp`) | four % | ±20,000 |
| runsGround1 | "1" run category of a ground shot (`runsPhaseBp`) | non-boundary runs per legal ball | ±20,000 |
| catchPhase | added to the catch chance of a covered aerial shot or edge (tied) | caught wickets per 10 overs | -2,400 to +6,000 |
| dismissalPhase | bowled and lbw intercepts after a miss or pad (tied, `dismissalPhaseBp`) | bowled plus lbw wickets per 10 overs | ±30,000 |

And in every sub-phase: `legalityBp` WIDE (target wides per 100 overs) and NO_BALL (no-balls per 100 overs), and `missRunsBp` MISS (byes per 100 overs) and PAD (leg-byes per 100 overs), each within ±30,000. All are existing optional research keys of the D1 research generator; absent, each adds no term.

Real train targets by phase (overs 1 to 20 / 21 to 80 / 81 on): dot % 76.46 / 73.36 / 71.11; six % 0.214 / 0.396 / 0.605; four % 6.25 / 5.67 / 5.99; non-boundary runs per ball 0.2526 / 0.2785 / 0.2968; caught per 10 overs 0.584 / 0.570 / 0.716; bowled plus lbw per 10 overs 0.343 / 0.303 / 0.380. Wides 1.96, no-balls 2.68, byes 4.53 and leg-byes 5.91 per 100 overs.

### A4. Objective

J = sum of ((game - real) / scale)^2 over (`OBJECTIVE_TERMS` in `scripts/stage-e/e1-fit.ts`): in each phase, runs per over (scale 0.05), wickets per 10 overs (0.04), dot % (1.0) and four % (0.3); overall six % (0.05), caught share of wickets (0.02), runs per wicket (1.0), first and second innings mean totals (10 each), wides (0.3), no-balls (0.4), byes (0.5) and leg-byes (0.6) per 100 overs. **Fit J** against the train split; **validation J** the same terms against the validation split, on the same fitting records.

### A5. Start

**e0:** every A3 value 0 (calibrated-t20-03's components on red-ball centres, no red-ball terms).

### A6. Step rule (`e1-fit.ts step`), train figures only

- **Base.** Each next candidate starts from the evaluated candidate with the smallest fit J so far (ties: the later). **Step factor** f = 1, halved after each candidate whose fit J is not at or below the best fit J before it, and reset to 1 when a candidate improves on it.
- **Moves,** each value toward its own target, from the base candidate's figures:
  - missPad += f x 10,000 x (logit(real dot) - logit(game dot)) / s, default s = 0.37;
  - aerial += f x 10,000 x (ln real six % - ln game six %) / s, default 0.8;
  - runsGround4 += f x 10,000 x (ln real four % - ln game four %) / s, default 0.8;
  - runsGround1 += f x 10,000 x (ln real NB - ln game NB) / s, default 0.5;
  - dismissalPhase += f x 10,000 x (ln real - ln game bowled plus lbw per 10 overs) / s, default 1.0;
  - catchPhase += f x 2,400 x (real / game caught per 10 overs - 1) (2,400 is the mean base catch opportunity, as D1);
  - WIDE, NO_BALL, MISS, PAD += f x 10,000 x (ln real - ln game) of wides, no-balls, byes, leg-byes per 100 overs / s, default 1.0.
- **Slope s:** the secant over the most recent pair of evaluated candidates that differ in that value (the later candidate with the latest earlier one that differs), when it is positive and finite; otherwise the default.
- Each value is clamped to its bounds and rounded to 100 (catchPhase to 50).

### A7. Stops

- At most eight candidates after e0 (e1 to e8): a hard limit.
- Early stop after a candidate on which every step target (A3: dot %, six %, four %, non-boundary runs per ball, caught and bowled-plus-lbw per 10 overs in each phase; wides, no-balls, byes, leg-byes) is within ±2.5% of train, or when a step changes no value.
- `scripts/stage-e/e1-fit-run.sh` runs A5 to A8 mechanically.

### A8. Choice

D1's rule over e0 and every evaluated candidate: eligible when fit J is at most 1.5 times the smallest fit J; chosen: the eligible candidate with the smallest validation J (ties: smaller fit J).

### A9. Measurement after the choice

Run only after the choice is fixed and committed:
- the chosen candidate with the captain on both sides, **1,000 matches** (repeats 0 to 9);
- the chosen candidate with the autopilot, **500 matches** (repeats 0 to 4);
- the chosen candidate with the captain and seeded weather, **500 matches** (repeats 0 to 4);
- references: the `synthetic-alpha-01` baseline arms of section 4 (same seeds), reused.

**Metric set:** every headline metric (60) against train and validation, each with the ±5% verdict and the real split's match-bootstrap 95% interval; the rare events with Wilson 95% intervals; every metric outside ±5% listed, for every arm and both splits.

### A10. Acceptance tests (reported; none is an owner gate, none is marked passed)

1. **Band count:** the number of the 60 headline metrics within ±5% of train and of validation, captain arm; every miss listed.
2. **Against the current model:** whether the candidate has more headline metrics within ±5% of validation than `synthetic-alpha-01` with the captain, and a lower validation J.
3. **Rare events:** for each rare event, whether the candidate's rate (captain arm) lies inside the real train split's Wilson 95% interval.
4. **Integrity:** the harness identity test passes; no script read the holdout.

Whether the candidate is fit for release is the owner's decision; at release the holdout is read once and its result published, pass or fail.

### A11. Team spread (the red-ball form of B3): measurement and proposal only

The true SD of points per match and of runs per wicket scored and conceded is measured for the real splits and every game arm. The world file is not changed. One exploratory experiment, which is not a fit and does not feed the choice, may follow if time allows: D1's fixed club strength offset (`withTeamSpread` rule, k = 4 and k = 8 rating points, the same club quantiles and order), 500 matches each with the chosen candidate. If it is not run it is recorded as NOT RUN.

### A12. Stop conditions and deviations

- Any harness error (`RECORD_MISMATCH`, `NO_PROGRESS`, an identity failure) stops the fit until it is explained.
- No step reads the holdout. Any departure from this registration is reported as a deviation, with its reason, next to the results.

## Part B: results

### Fit (A5 to A8)

`scripts/stage-e/e1-fit-run.sh`, run mechanically: 200 matches a candidate on the fitting seeds (corpus repeats 20 and 21), the captain on both sides. Parameter files, packs, step and objective outputs: [`fit/`](fit/); the choice: [`fit/choice.json`](fit/choice.json).

| Candidate | Moved from (step factor) | Fit J (train) | Validation J | Eligible (fit J at most 1.5 x 144.0) |
| --- | --- | ---: | ---: | --- |
| e0 | start | 4,007,909 | 4,007,420 | no |
| e1 | e0 x 1 | 6,698 | 6,270 | no |
| e2 | e1 x 1 | 513.9 | 516.5 | no |
| e3 | e2 x 1 | 1,059 | 951.7 | no |
| **e4** | e2 x 0.5 | 158.6 | **108.2** | yes, **chosen** |
| e5 | e4 x 1 | 144.0 | 146.2 | yes |
| e6 | e5 x 1 | 1,464 | 1,356 | no |
| e7 | e5 x 0.5 | 278.4 | 267.1 | no |
| e8 | e5 x 0.25 | 195.2 | 189.3 | yes |

- **No early stop** (A7): no candidate had every step target within ±2.5%, and every step changed some value, so all eight steps ran.
- **e0's J is dominated by four missing terms.** e0's innings last about 30 overs, so its matches never reach over 81 and the four late-phase terms have no game figure; the registered objective scores a missing figure as 1,000,000 a term. e1 onward reach the late phase.
- **Choice (A8):** e4, e5 and e8 are eligible; e4 has the smallest validation J. **`calibrated-red-ball-01` is e4** (components SHA-256 `1c6376e9df11308010fad9572bd46fa1672b1827d683473e00ca2cb9e5b9a122`), committed in `288e2c5` before any A9 run.
- **e4's values** (EARLY / MIDDLE / LATE, basis points): missPad 12,900 / 1,700 / -2,900; aerial -1,700 / 4,400 / 10,600; runsGround4 6,200 / 7,200 / 10,200; runsGround1 -3,000 / -100 / 2,200; catchPhase 1,750 / -850 / -1,100; dismissalPhase -27,800 / -16,100 / -18,700 (the early value is near its bound of -30,000). WIDE -12,500, NO_BALL 400, MISS -2,100, PAD 6,100.
- [Inference] The main correction is the bowled and lbw intercepts (dismissalPhase near -16,000 to -28,000): `synthetic-alpha-01` takes wickets about twice as fast as real Tests, and the fit removes most of that through bowled and lbw after a miss or pad.

### Deviations from Part A, and the restart

1. **Step rule with a missing figure (code fix, `04daec3`).** e0 never reaches over 81, so the first step computed the late sub-phase moves from a missing figure and wrote null values, which the candidate pack refused (e1's first run stopped at its first delivery). Part A defines a move only from a figure; the fixed rule leaves a value unmoved when its phase has no figure or a zero rate (unit-tested). e1 was then built again by the fixed rule: its early and middle values are the same as in the refused attempt, and its late values stay at e0's 0. Nothing else in the step rule changed.
2. **Container restart.** The machine restarted while e0's first 100 matches were running. Nothing of e0 had finished; e0 was run again from the start on the same seeds, and every later candidate ran once, after the restart. The `synthetic-alpha-01` captain baseline (1,000 matches) had finished before the restart and was not repeated. The autopilot baseline arm, started after e1's refused run, was stopped by process id before it finished, discarded, and run again in full after the fit.
3. **Jobs one after the other.** While another heavy job shared the machine, `e1-run-game.sh` ran its two jobs one after the other instead of together (`E1_SERIAL_FLAG`); the repeats, seeds and records are the same either way.
4. **Earlier, before any candidate (already in section 3):** the harness's `cleanBowlingPlan` fix after the first baseline run stopped with a ZodError, and one baseline restart after per-phase caught and bowled-plus-lbw fields were added to the record. Both happened before the Part A registration (`3711489`).

### Measurement (A9)

Measurement seeds (repeats 0 to 9 or 0 to 4), never used in fitting. Summary: [`e1-analysis.json`](e1-analysis.json) (real values with match-bootstrap intervals, every arm's metrics, gaps and rare events). Validation J on these records: `synthetic-alpha-01` with the captain 3,290; e4 with the captain 109.2 (fit J 3,697 and 152.7).

| Arm | Matches | Within ±5% of train | Within ±5% of validation |
| --- | ---: | ---: | ---: |
| `synthetic-alpha-01`, captain | 1,000 | 3 of 60 | 4 of 60 |
| `synthetic-alpha-01`, autopilot | 500 | 3 of 60 | 4 of 60 |
| `synthetic-alpha-01`, captain and seeded weather | 500 | 3 of 60 | 4 of 60 |
| **e4, captain** | 1,000 | **20 of 60** | **20 of 60** |
| e4, autopilot | 500 | 8 of 60 | 7 of 60 |
| e4, captain and seeded weather | 500 | 18 of 60 | 20 of 60 |

**What e4 fixes.** Wickets per 10 overs fall from about +100% to within -7% to +18% of train; runs per wicket 31.3 against 32.8 (in band); first-innings SD and P90, second and third innings totals and overs, run rates of innings 1 to 3, four %, six %, wides and no-balls are in band against train. Draws rise from 0% to 12.6%, innings victories from 4.1% to 21.1% (inside the real interval), the follow-on becomes available in 15.4% of matches (real 20.9%), and the third innings is declared at the real rate.

**What e4 still misses (captain arm, train):**
- **Singles:** 20.3% of legal balls against 14.7% (+38.5%), and dots 69.2% against 73.5%. The fit's single-run term targets non-boundary runs per ball, which it meets; the game reaches them with too many singles and too few twos and threes. [Inference] A run-category term for twos and threes would be needed.
- **First innings too short:** 297 against 348 (-14.6%), P10 -27.9%, P50 -17.2%. Early wickets are 13% to 18% too frequent (overs 1 to 20).
- **Dismissal mix:** bowled +32%, run out +29%, stumped none (the engine has stumpings but [Inference] they almost never arise in red-ball play); lbw -7.5%.
- **Extras:** byes +15.6% and leg-byes +22.7% against train.
- **Match shape:** draws 12.6% against 19.6%; the side batting second wins too often (51.2% against 32.0%; validation 47.0%) and the fourth-innings chase too: target mean 235 against 303, chase win rate 56.9% against 30.4%.
- **Captain behaviour, not the delivery model:** the captain enforces the follow-on every time it can (154 of 154; real 47.9%) and declares the first innings at half the real rate (9.3% against 20.3%). With the captain there is **no first innings of 600 or more and no fourth-innings target of 350 or more** in 1,000 matches; the autopilot arm, which never declares, has both (9.6% of first innings of 600 or more; 171 targets of 350 or more). [Inference] The captain's declaration rule sets targets below 350 and stops innings before 600; this is a captain finding for the owner, not something the delivery fit can change.
- **Team spread (A11):** true SD of runs per wicket scored 2.2 against 5.55 real; conceded 7.6 against 5.7; points 0.150 against 0.137 (validation 0.083).

**Seeded weather** (the player pressing the weather check at every over) raises e4's draws to 30.0% (real 19.6%); with no weather, 12.6%. [Inference] Real Tests lie between the two; the exhibition default (no weather) under-draws.

**The autopilot arm** is not a realistic opponent for Tests (it never declares and always enforces the follow-on); its gaps are listed for completeness.

#### Captain arms against real Tests (train interval: match bootstrap 95%)

| Metric | Real train (95%) | Real validation | sa01-captain: game | vs train | vs validation | e4-captain: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 188.9 | -45.8% | -41.8% | 297.3 | -14.6% | -8.3% |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 188.2 | -41.8% | -39.8% | 313.0 | -3.1% **in** | +0.2% **in** |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 182.8 | -29.0% | -19.9% | 257.1 | -0.1% **in** | +12.7% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 63.196 | -53.3% | -53.6% | 139.9 | +3.4% **in** | +2.8% **in** |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 113.0 | -38.3% | -25.0% | 131.9 | -27.9% | -12.4% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 182.0 | -45.0% | -44.0% | 274.0 | -17.2% | -15.7% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 273.0 | -50.2% | -46.3% | 528.0 | -3.6% **in** | +3.9% **in** |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 54.724 | -48.1% | -43.9% | 92.347 | -12.5% | -5.3% |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 54.554 | -45.9% | -44.1% | 96.594 | -4.1% **in** | -1.1% **in** |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 53.130 | -33.1% | -24.0% | 76.916 | -3.2% **in** | +10.0% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 3.451 | +4.7% **in** | +3.8% **in** | 3.219 | -2.4% **in** | -3.2% **in** |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 3.450 | +7.5% | +8.1% | 3.246 | +1.2% **in** | +1.7% **in** |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 3.440 | +7.0% | +5.8% | 3.353 | +4.3% **in** | +3.1% **in** |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 3.591 | +17.9% | +15.9% | 3.434 | +12.8% | +10.9% |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 1.827 | +105.9% | +88.8% | 1.046 | +17.9% | +8.1% |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 1.833 | +91.5% | +85.1% | 1.034 | +8.0% | +4.3% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 1.838 | +76.5% | +50.5% | 1.066 | +2.3% **in** | -12.7% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 2.045 | +78.0% | +87.6% | 1.084 | -5.6% | -0.6% **in** |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.915 | +26.6% | +26.8% | 2.923 | -5.5% | -5.3% |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 3.192 | +0.6% **in** | -1.8% **in** | 3.422 | +7.8% | +5.3% |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 2.968 | -13.6% | -11.8% | 3.352 | -2.5% **in** | -0.3% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 1.722 | +80.4% | +72.0% | 1.076 | +12.8% | +7.5% |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 1.965 | +114.1% | +94.7% | 1.035 | +12.8% | +2.6% **in** |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 2.379 | +105.8% | +95.3% | 1.079 | -6.6% | -11.4% |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 18.555 | -43.4% | -39.8% | 31.270 | -4.7% **in** | +1.5% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 65.742 | -10.6% | -10.6% | 69.246 | -5.8% | -5.8% |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 23.087 | +57.3% | +54.9% | 20.319 | +38.5% | +36.3% |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 4.342 | -26.1% | -26.3% | 5.957 | +1.4% **in** | +1.2% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.505 | +25.2% | +7.8% | 0.415 | +2.8% **in** | -11.5% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 16.429 | +9.0% | +1.7% **in** | 17.276 | +14.6% | +7.0% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 6.756 | +244.3% | +276.7% | 1.994 | +1.6% **in** | +11.2% |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 2.707 | +0.9% **in** | -25.1% | 2.800 | +4.4% **in** | -22.6% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 3.471 | -23.3% | -29.9% | 5.232 | +15.6% | +5.7% |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 3.495 | -40.8% | -39.7% | 7.249 | +22.7% | +25.1% |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.683 | +10.4% | +12.2% | 0.582 | -5.9% | -4.3% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.198 | +17.1% | +10.6% | 0.224 | +32.1% | +24.8% |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.083 | -50.5% | -49.7% | 0.155 | -7.5% | -6.0% |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.023 | -14.3% | -13.3% | 0.035 | +29.1% | +30.7% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -100.0% | -100.0% | 0.000 | -99.6% | -99.7% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 1.000 | +25.4% | +21.9% | 0.907 | +13.8% | +10.5% |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.000 | -100.0% | -100.0% | 0.093 | -54.1% | -48.2% |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.080 | -77.5% | -72.8% | 0.353 | -0.9% **in** | +19.8% |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.000 | -100.0% | -100.0% | 0.126 | -35.6% | -26.3% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.588 | +21.3% | +63.8% | 0.360 | -25.7% | +0.3% **in** |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.407 | +27.4% | -13.4% | 0.512 | +60.2% | +8.9% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.041 | -77.8% | -79.1% | 0.211 | +14.2% | +7.3% |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 199.3 | -39.0% | -35.7% | 308.9 | -5.5% | -0.3% **in** |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 72.063 | -57.2% | -51.5% | 168.9 | +0.3% **in** | +13.6% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.017 | -91.8% | -89.0% | 0.154 | -26.2% | +0.1% **in** |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.959 | +30.1% | +27.5% | 0.761 | +3.3% **in** | +1.2% **in** |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 185.7 | -38.8% | -33.3% | 234.9 | -22.6% | -15.6% |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.402 | +32.3% | -4.4% **in** | 0.569 | +87.3% | +35.3% |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.000 | -100.0% | -100.0% | 0.129 | -19.2% | -19.1% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.839 | -11.0% | -12.1% | 0.971 | +3.0% **in** | +1.8% **in** |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.249 | -50.1% | -62.6% | 0.658 | +31.5% | -1.3% **in** |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.032 | -74.1% | -89.5% | 0.378 | +202.1% | +22.7% |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.071 | -48.2% | -14.2% | 0.150 | +9.8% | +81.8% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 0.952 | -82.8% | -82.4% | 2.196 | -60.4% | -59.4% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 0.435 | -92.4% | -85.4% | 7.575 | +31.9% | +154.3% |

| Within ±5% | | | 3 of 60 | (train) | 4 of 60 (validation) | 20 of 60 | (train) | 20 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | sa01-captain | e4-captain | sa01-captain inside real train interval | e4-captain inside real train interval |
| --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | n/a | n/a |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 17 / 1000, 1.7% (1.1 to 2.7) | 154 / 1000, 15.4% (13.3 to 17.8) | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 17 / 17, 100.0% (81.6 to 100.0) | 154 / 154, 100.0% (97.6 to 100.0) | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 0 / 1000, 0.0% (0.0 to 0.4) | 126 / 1000, 12.6% (10.7 to 14.8) | no | no |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 5 / 1000, 0.5% (0.2 to 1.2) | 2 / 1000, 0.2% (0.1 to 0.7) | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 41 / 1000, 4.1% (3.0 to 5.5) | 211 / 1000, 21.1% (18.7 to 23.7) | no | yes |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 0 / 1000, 0.0% (0.0 to 0.4) | 0 / 1000, 0.0% (0.0 to 0.4) | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 248 / 3496, 7.1% (6.3 to 8.0) | 135 / 2766, 4.9% (4.1 to 5.8) | no | no |

**sa01-captain, outside ±5% of train (57):** inn1.runs.mean -45.8%; inn2.runs.mean -41.8%; inn3.runs.mean -29.0%; inn1.runs.sd -53.3%; inn1.runs.p10 -38.3%; inn1.runs.p50 -45.0%; inn1.runs.p90 -50.2%; inn1.overs.mean -48.1%; inn2.overs.mean -45.9%; inn3.overs.mean -33.1%; inn2.runRate +7.5%; inn3.runRate +7.0%; inn4.runRate +17.9%; inn1.wicketsPer10Overs +105.9%; inn2.wicketsPer10Overs +91.5%; inn3.wicketsPer10Overs +76.5%; inn4.wicketsPer10Overs +78.0%; overs1to20.runRate +26.6%; overs81on.runRate -13.6%; overs1to20.wicketsPer10Overs +80.4%; overs21to80.wicketsPer10Overs +114.1%; overs81on.wicketsPer10Overs +105.8%; all.runsPerWicket -43.4%; all.dotPct -10.6%; all.onePct +57.3%; all.fourPct -26.1%; all.sixPct +25.2%; all.extras.per100Overs +9.0%; all.wides.per100Overs +244.3%; all.byes.per100Overs -23.3%; all.legByes.per100Overs -40.8%; dismissal.caught.share +10.4%; dismissal.bowled.share +17.1%; dismissal.lbw.share -50.5%; dismissal.runOut.share -14.3%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -77.5%; result.draw.rate -100.0%; result.batFirstWin.rate +21.3%; result.batSecondWin.rate +27.4%; result.inningsWin.rate -77.8%; match.overs.mean -39.0%; lead.inn1.absMean -57.2%; followOn.available.rate -91.8%; chase.rate +30.1%; chase.target.mean -38.8%; chase.win.rate +32.3%; chase.draw.rate -100.0%; chase.under150.win -11.0%; chase.150to249.win -50.1%; chase.250to349.win -74.1%; teams.points.trueSd -48.2%; teams.runsPerWicketScored.trueSd -82.8%; teams.runsPerWicketConceded.trueSd -92.4%.

**sa01-captain, outside ±5% of validation (56):** inn1.runs.mean -41.8%; inn2.runs.mean -39.8%; inn3.runs.mean -19.9%; inn1.runs.sd -53.6%; inn1.runs.p10 -25.0%; inn1.runs.p50 -44.0%; inn1.runs.p90 -46.3%; inn1.overs.mean -43.9%; inn2.overs.mean -44.1%; inn3.overs.mean -24.0%; inn2.runRate +8.1%; inn3.runRate +5.8%; inn4.runRate +15.9%; inn1.wicketsPer10Overs +88.8%; inn2.wicketsPer10Overs +85.1%; inn3.wicketsPer10Overs +50.5%; inn4.wicketsPer10Overs +87.6%; overs1to20.runRate +26.8%; overs81on.runRate -11.8%; overs1to20.wicketsPer10Overs +72.0%; overs21to80.wicketsPer10Overs +94.7%; overs81on.wicketsPer10Overs +95.3%; all.runsPerWicket -39.8%; all.dotPct -10.6%; all.onePct +54.9%; all.fourPct -26.3%; all.sixPct +7.8%; all.wides.per100Overs +276.7%; all.noBalls.per100Overs -25.1%; all.byes.per100Overs -29.9%; all.legByes.per100Overs -39.7%; dismissal.caught.share +12.2%; dismissal.bowled.share +10.6%; dismissal.lbw.share -49.7%; dismissal.runOut.share -13.3%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -72.8%; result.draw.rate -100.0%; result.batFirstWin.rate +63.8%; result.batSecondWin.rate -13.4%; result.inningsWin.rate -79.1%; match.overs.mean -35.7%; lead.inn1.absMean -51.5%; followOn.available.rate -89.0%; chase.rate +27.5%; chase.target.mean -33.3%; chase.draw.rate -100.0%; chase.under150.win -12.1%; chase.150to249.win -62.6%; chase.250to349.win -89.5%; teams.points.trueSd -14.2%; teams.runsPerWicketScored.trueSd -82.4%; teams.runsPerWicketConceded.trueSd -85.4%.

**e4-captain, outside ±5% of train (40):** inn1.runs.mean -14.6%; inn1.runs.p10 -27.9%; inn1.runs.p50 -17.2%; inn1.overs.mean -12.5%; inn4.runRate +12.8%; inn1.wicketsPer10Overs +17.9%; inn2.wicketsPer10Overs +8.0%; inn4.wicketsPer10Overs -5.6%; overs1to20.runRate -5.5%; overs21to80.runRate +7.8%; overs1to20.wicketsPer10Overs +12.8%; overs21to80.wicketsPer10Overs +12.8%; overs81on.wicketsPer10Overs -6.6%; all.dotPct -5.8%; all.onePct +38.5%; all.extras.per100Overs +14.6%; all.byes.per100Overs +15.6%; all.legByes.per100Overs +22.7%; dismissal.caught.share -5.9%; dismissal.bowled.share +32.1%; dismissal.lbw.share -7.5%; dismissal.runOut.share +29.1%; dismissal.stumped.share -99.6%; inn1.allOut.rate +13.8%; inn1.declared.rate -54.1%; inn2.allOut.rate +12.8%; result.draw.rate -35.6%; result.batFirstWin.rate -25.7%; result.batSecondWin.rate +60.2%; result.inningsWin.rate +14.2%; match.overs.mean -5.5%; followOn.available.rate -26.2%; chase.target.mean -22.6%; chase.win.rate +87.3%; chase.draw.rate -19.2%; chase.150to249.win +31.5%; chase.250to349.win +202.1%; teams.points.trueSd +9.8%; teams.runsPerWicketScored.trueSd -60.4%; teams.runsPerWicketConceded.trueSd +31.9%.

**e4-captain, outside ±5% of validation (40):** inn1.runs.mean -8.3%; inn3.runs.mean +12.7%; inn1.runs.p10 -12.4%; inn1.runs.p50 -15.7%; inn1.overs.mean -5.3%; inn3.overs.mean +10.0%; inn4.runRate +10.9%; inn1.wicketsPer10Overs +8.1%; inn3.wicketsPer10Overs -12.7%; overs1to20.runRate -5.3%; overs21to80.runRate +5.3%; overs1to20.wicketsPer10Overs +7.5%; overs81on.wicketsPer10Overs -11.4%; all.dotPct -5.8%; all.onePct +36.3%; all.sixPct -11.5%; all.extras.per100Overs +7.0%; all.wides.per100Overs +11.2%; all.noBalls.per100Overs -22.6%; all.byes.per100Overs +5.7%; all.legByes.per100Overs +25.1%; dismissal.bowled.share +24.8%; dismissal.lbw.share -6.0%; dismissal.runOut.share +30.7%; dismissal.stumped.share -99.7%; inn1.allOut.rate +10.5%; inn1.declared.rate -48.2%; inn2.allOut.rate +8.4%; inn3.declared.rate +19.8%; result.draw.rate -26.3%; result.batSecondWin.rate +8.9%; result.inningsWin.rate +7.3%; lead.inn1.absMean +13.6%; chase.target.mean -15.6%; chase.win.rate +35.3%; chase.draw.rate -19.1%; chase.250to349.win +22.7%; teams.points.trueSd +81.8%; teams.runsPerWicketScored.trueSd -59.4%; teams.runsPerWicketConceded.trueSd +154.3%.

#### Autopilot and seeded-weather arms

| Metric | Real train (95%) | Real validation | sa01-autopilot: game | vs train | vs validation | e4-autopilot: game | vs train | vs validation | sa01-weather: game | vs train | vs validation | e4-weather: game | vs train | vs validation |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- | ---: | --- | --- |
| inn1.runs.mean | 348.2 (337.8 to 362.5) | 324.3 | 133.8 | -61.6% | -58.7% | 362.2 | +4.0% **in** | +11.7% | 191.0 | -45.1% | -41.1% | 302.1 | -13.2% | -6.8% |
| inn2.runs.mean | 323.1 (311.8 to 337.8) | 312.4 | 136.7 | -57.7% | -56.3% | 345.0 | +6.8% | +10.4% | 190.8 | -41.0% | -38.9% | 321.6 | -0.5% **in** | +3.0% **in** |
| inn3.runs.mean | 257.3 (248.5 to 265.6) | 228.2 | 136.1 | -47.1% | -40.4% | 344.2 | +33.8% | +50.9% | 183.3 | -28.8% | -19.7% | 253.9 | -1.4% **in** | +11.3% |
| inn1.runs.sd | 135.3 (128.6 to 141.8) | 136.2 | 49.149 | -63.7% | -63.9% | 178.4 | +31.9% | +31.0% | 64.635 | -52.2% | -52.5% | 141.7 | +4.7% **in** | +4.0% **in** |
| inn1.runs.p10 | 183.0 (166.0 to 196.8) | 150.6 | 77.900 | -57.4% | -48.3% | 173.9 | -5.0% **in** | +15.5% | 114.0 | -37.7% | -24.3% | 131.9 | -27.9% | -12.4% |
| inn1.runs.p50 | 331.0 (316.0 to 350.0) | 325.0 | 127.0 | -61.6% | -60.9% | 334.5 | +1.1% **in** | +2.9% **in** | 183.0 | -44.7% | -43.7% | 282.5 | -14.7% | -13.1% |
| inn1.runs.p90 | 547.9 (521.0 to 566.0) | 508.2 | 201.1 | -63.3% | -60.4% | 592.0 | +8.1% | +16.5% | 278.2 | -49.2% | -45.3% | 529.0 | -3.5% **in** | +4.1% **in** |
| inn1.overs.mean | 105.5 (102.8 to 109.1) | 97.503 | 39.409 | -62.6% | -59.6% | 85.878 | -18.6% | -11.9% | 55.359 | -47.5% | -43.2% | 92.956 | -11.9% | -4.7% **in** |
| inn2.overs.mean | 100.7 (97.245 to 105.0) | 97.664 | 39.961 | -60.3% | -59.1% | 83.182 | -17.4% | -14.8% | 55.100 | -45.3% | -43.6% | 98.679 | -2.0% **in** | +1.0% **in** |
| inn3.overs.mean | 79.447 (76.205 to 82.537) | 69.942 | 39.716 | -50.0% | -43.2% | 83.513 | +5.1% | +19.4% | 53.165 | -33.1% | -24.0% | 76.040 | -4.3% **in** | +8.7% |
| inn1.runRate | 3.297 (3.247 to 3.358) | 3.326 | 3.397 | +3.0% **in** | +2.1% **in** | 4.218 | +27.9% | +26.8% | 3.450 | +4.6% **in** | +3.7% **in** | 3.250 | -1.4% **in** | -2.3% **in** |
| inn2.runRate | 3.208 (3.162 to 3.257) | 3.192 | 3.420 | +6.6% | +7.1% | 4.148 | +29.3% | +29.9% | 3.463 | +7.9% | +8.5% | 3.259 | +1.6% **in** | +2.1% **in** |
| inn3.runRate | 3.213 (3.156 to 3.286) | 3.252 | 3.428 | +6.7% | +5.4% | 4.136 | +28.7% | +27.2% | 3.448 | +7.3% | +6.0% | 3.378 | +5.1% | +3.9% **in** |
| inn4.runRate | 3.045 (2.956 to 3.128) | 3.097 | 3.490 | +14.6% | +12.7% | 4.154 | +36.4% | +34.1% | 3.615 | +18.7% | +16.7% | 3.405 | +11.8% | +9.9% |
| inn1.wicketsPer10Overs | 0.887 (0.851 to 0.919) | 0.968 | 2.538 | +185.9% | +162.2% | 1.164 | +31.2% | +20.3% | 1.806 | +103.5% | +86.7% | 1.033 | +16.4% | +6.7% |
| inn2.wicketsPer10Overs | 0.957 (0.917 to 0.992) | 0.991 | 2.502 | +161.4% | +152.6% | 1.202 | +25.6% | +21.4% | 1.815 | +89.6% | +83.2% | 1.013 | +5.9% | +2.3% **in** |
| inn3.wicketsPer10Overs | 1.042 (0.994 to 1.085) | 1.221 | 2.518 | +141.8% | +106.2% | 1.192 | +14.4% | -2.4% **in** | 1.829 | +75.6% | +49.7% | 1.042 | +0.1% **in** | -14.7% |
| inn4.wicketsPer10Overs | 1.149 (1.107 to 1.205) | 1.090 | 2.560 | +122.8% | +134.8% | 1.141 | -0.7% **in** | +4.6% **in** | 2.004 | +74.5% | +83.8% | 1.103 | -4.0% **in** | +1.1% **in** |
| overs1to20.runRate | 3.093 (3.044 to 3.149) | 3.088 | 3.759 | +21.5% | +21.7% | 3.604 | +16.5% | +16.7% | 3.937 | +27.3% | +27.5% | 2.913 | -5.8% | -5.6% |
| overs21to80.runRate | 3.174 (3.136 to 3.219) | 3.250 | 3.065 | -3.4% **in** | -5.7% | 4.400 | +38.6% | +35.4% | 3.198 | +0.8% **in** | -1.6% **in** | 3.427 | +8.0% | +5.5% |
| overs81on.runRate | 3.437 (3.387 to 3.504) | 3.363 | 2.832 | -17.6% | -15.8% | 4.175 | +21.5% | +24.1% | 2.933 | -14.7% | -12.8% | 3.426 | -0.3% **in** | +1.9% **in** |
| overs1to20.wicketsPer10Overs | 0.954 (0.925 to 0.983) | 1.001 | 2.298 | +140.8% | +129.6% | 1.070 | +12.2% | +6.9% | 1.704 | +78.6% | +70.3% | 1.061 | +11.2% | +6.0% |
| overs21to80.wicketsPer10Overs | 0.917 (0.886 to 0.946) | 1.009 | 2.779 | +202.8% | +175.3% | 1.231 | +34.2% | +22.0% | 1.939 | +111.3% | +92.1% | 1.017 | +10.8% | +0.7% **in** |
| overs81on.wicketsPer10Overs | 1.156 (1.115 to 1.199) | 1.218 | 3.840 | +232.2% | +215.3% | 1.155 | -0.1% **in** | -5.2% | 2.424 | +109.7% | +99.0% | 1.077 | -6.8% | -11.6% |
| all.runsPerWicket | 32.796 (32.176 to 33.691) | 30.815 | 13.570 | -58.6% | -56.0% | 35.320 | +7.7% | +14.6% | 18.819 | -42.6% | -38.9% | 31.846 | -2.9% **in** | +3.4% **in** |
| all.dotPct | 73.534 (73.245 to 73.802) | 73.506 | 68.991 | -6.2% | -6.1% | 64.558 | -12.2% | -12.2% | 65.677 | -10.7% | -10.7% | 69.083 | -6.0% | -6.0% |
| all.onePct | 14.674 (14.409 to 14.978) | 14.905 | 19.251 | +31.2% | +29.1% | 21.005 | +43.1% | +40.9% | 23.126 | +57.6% | +55.2% | 20.457 | +39.4% | +37.3% |
| all.fourPct | 5.873 (5.767 to 6.018) | 5.888 | 4.662 | -20.6% | -20.8% | 7.987 | +36.0% | +35.6% | 4.357 | -25.8% | -26.0% | 5.979 | +1.8% **in** | +1.5% **in** |
| all.sixPct | 0.403 (0.386 to 0.427) | 0.469 | 0.813 | +101.5% | +73.5% | 0.816 | +102.2% | +74.1% | 0.505 | +25.1% | +7.7% | 0.412 | +2.2% **in** | -12.0% |
| all.extras.per100Overs | 15.078 (14.501 to 15.592) | 16.154 | 18.678 | +23.9% | +15.6% | 18.737 | +24.3% | +16.0% | 16.351 | +8.4% | +1.2% **in** | 17.334 | +15.0% | +7.3% |
| all.wides.per100Overs | 1.962 (1.783 to 2.131) | 1.793 | 7.237 | +268.9% | +303.6% | 2.365 | +20.6% | +31.9% | 6.743 | +243.6% | +276.0% | 1.992 | +1.5% **in** | +11.1% |
| all.noBalls.per100Overs | 2.683 (2.488 to 2.863) | 3.617 | 3.083 | +14.9% | -14.8% | 3.187 | +18.8% | -11.9% | 2.776 | +3.5% **in** | -23.3% | 2.811 | +4.8% **in** | -22.3% |
| all.byes.per100Overs | 4.526 (4.280 to 4.776) | 4.950 | 4.690 | +3.6% **in** | -5.2% | 5.726 | +26.5% | +15.7% | 3.433 | -24.1% | -30.6% | 5.186 | +14.6% | +4.8% **in** |
| all.legByes.per100Overs | 5.906 (5.620 to 6.152) | 5.794 | 3.667 | -37.9% | -36.7% | 7.459 | +26.3% | +28.7% | 3.399 | -42.5% | -41.3% | 7.345 | +24.4% | +26.8% |
| dismissal.caught.share | 0.619 (0.610 to 0.631) | 0.609 | 0.731 | +18.1% | +20.0% | 0.590 | -4.7% **in** | -3.1% **in** | 0.684 | +10.6% | +12.5% | 0.585 | -5.5% | -3.9% **in** |
| dismissal.bowled.share | 0.169 (0.164 to 0.176) | 0.179 | 0.186 | +9.7% | +3.6% **in** | 0.207 | +22.2% | +15.4% | 0.197 | +16.2% | +9.8% | 0.220 | +29.6% | +22.4% |
| dismissal.lbw.share | 0.167 (0.158 to 0.175) | 0.165 | 0.061 | -63.6% | -63.0% | 0.137 | -18.0% | -16.7% | 0.083 | -50.4% | -49.6% | 0.157 | -6.1% | -4.6% **in** |
| dismissal.runOut.share | 0.027 (0.025 to 0.029) | 0.027 | 0.012 | -54.2% | -53.6% | 0.061 | +128.7% | +131.4% | 0.022 | -16.9% | -15.9% | 0.034 | +24.9% | +26.4% |
| dismissal.stumped.share | 0.017 (0.014 to 0.020) | 0.020 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.000 | -98.2% | -98.4% |
| inn1.allOut.rate | 0.797 (0.761 to 0.832) | 0.821 | 1.000 | +25.4% | +21.9% | 1.000 | +25.4% | +21.9% | 1.000 | +25.4% | +21.9% | 0.890 | +11.6% | +8.5% |
| inn1.declared.rate | 0.203 (0.168 to 0.239) | 0.179 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.110 | -45.7% | -38.7% |
| inn2.allOut.rate | 0.886 (0.855 to 0.911) | 0.922 | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% | 1.000 | +12.8% | +8.4% |
| inn3.declared.rate | 0.356 (0.315 to 0.405) | 0.295 | 0.000 | -100.0% | -100.0% | 0.000 | -100.0% | -100.0% | 0.092 | -74.2% | -68.8% | 0.364 | +2.3% **in** | +23.7% |
| result.draw.rate | 0.196 (0.167 to 0.228) | 0.171 | 0.000 | -100.0% | -100.0% | 0.128 | -34.6% | -25.1% | 0.000 | -100.0% | -100.0% | 0.300 | +53.3% | +75.5% |
| result.batFirstWin.rate | 0.485 (0.437 to 0.528) | 0.359 | 0.530 | +9.3% | +47.6% | 0.428 | -11.7% | +19.2% | 0.574 | +18.4% | +59.9% | 0.302 | -37.7% | -15.9% |
| result.batSecondWin.rate | 0.320 (0.280 to 0.363) | 0.470 | 0.462 | +44.6% | -1.7% **in** | 0.444 | +38.9% | -5.5% | 0.424 | +32.7% | -9.8% | 0.392 | +22.7% | -16.6% |
| result.inningsWin.rate | 0.185 (0.150 to 0.220) | 0.197 | 0.066 | -64.3% | -66.4% | 0.190 | +2.8% **in** | -3.4% **in** | 0.050 | -72.9% | -74.6% | 0.198 | +7.2% | +0.7% **in** |
| match.overs.mean | 326.7 (320.0 to 334.2) | 309.8 | 146.6 | -55.1% | -52.7% | 295.0 | -9.7% | -4.8% **in** | 200.4 | -38.7% | -35.3% | 304.6 | -6.8% | -1.7% **in** |
| lead.inn1.absMean | 168.3 (159.4 to 180.8) | 148.7 | 56.692 | -66.3% | -61.9% | 184.8 | +9.8% | +24.3% | 73.994 | -56.0% | -50.2% | 179.1 | +6.4% | +20.5% |
| followOn.available.rate | 0.209 (0.172 to 0.248) | 0.154 | 0.004 | -98.1% | -97.4% | 0.184 | -11.8% | +19.6% | 0.022 | -89.5% | -85.7% | 0.164 | -21.4% | +6.6% |
| chase.rate | 0.737 (0.694 to 0.774) | 0.752 | 0.934 | +26.7% | +24.2% | 0.800 | +8.6% | +6.4% | 0.950 | +28.9% | +26.3% | 0.702 | -4.7% **in** | -6.7% |
| chase.target.mean | 303.4 (287.2 to 321.5) | 278.4 | 145.6 | -52.0% | -47.7% | 325.0 | +7.1% | +16.8% | 185.3 | -38.9% | -33.4% | 235.3 | -22.4% | -15.5% |
| chase.win.rate | 0.304 (0.247 to 0.358) | 0.420 | 0.432 | +42.4% | +2.9% **in** | 0.512 | +68.7% | +21.9% | 0.418 | +37.5% | -0.6% **in** | 0.469 | +54.3% | +11.5% |
| chase.draw.rate | 0.159 (0.125 to 0.191) | 0.159 | 0.000 | -100.0% | -100.0% | 0.147 | -7.4% | -7.3% | 0.000 | -100.0% | -100.0% | 0.285 | +78.8% | +79.1% |
| chase.under150.win | 0.943 (0.872 to 0.989) | 0.955 | 0.674 | -28.5% | -29.3% | 0.966 | +2.4% **in** | +1.1% **in** | 0.853 | -9.6% | -10.7% | 0.818 | -13.2% | -14.3% |
| chase.150to249.win | 0.500 (0.328 to 0.642) | 0.667 | 0.112 | -77.7% | -83.3% | 0.882 | +76.3% | +32.2% | 0.275 | -44.9% | -58.7% | 0.582 | +16.4% | -12.7% |
| chase.250to349.win | 0.125 (0.043 to 0.224) | 0.308 | 0.000 | -100.0% | -100.0% | 0.515 | +312.1% | +67.4% | 0.037 | -70.4% | -88.0% | 0.302 | +141.6% | -1.9% **in** |
| teams.points.trueSd | 0.137 (0.107 to 0.175) | 0.083 | 0.051 | -63.0% | -38.7% | 0.147 | +7.7% | +78.4% | 0.088 | -35.3% | +7.2% | 0.119 | -12.6% | +44.8% |
| teams.runsPerWicketScored.trueSd | 5.550 (4.549 to 7.362) | 5.403 | 0.628 | -88.7% | -88.4% | 2.412 | -56.5% | -55.4% | 1.030 | -81.4% | -80.9% | 2.029 | -63.4% | -62.5% |
| teams.runsPerWicketConceded.trueSd | 5.743 (4.465 to 8.534) | 2.979 | 0.444 | -92.3% | -85.1% | 6.210 | +8.1% | +108.4% | 0.602 | -89.5% | -79.8% | 7.586 | +32.1% | +154.6% |

| Within ±5% | | | 3 of 60 | (train) | 4 of 60 (validation) | 8 of 60 | (train) | 7 of 60 (validation) | 3 of 60 | (train) | 4 of 60 (validation) | 18 of 60 | (train) | 20 of 60 (validation) |

Rare events (events / base, rate, Wilson 95%):

| Event | Real train | Real validation | sa01-autopilot | e4-autopilot | sa01-weather | e4-weather | sa01-autopilot inside real train interval | e4-autopilot inside real train interval | sa01-weather inside real train interval | e4-weather inside real train interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fourth-innings chases of 350 or more that succeeded, of such chases | 3 / 147, 2.0% (0.7 to 5.8) | 2 / 31, 6.5% (1.8 to 20.7) | 0 / 8, 0.0% (0.0 to 32.4) | 20 / 171, 11.7% (7.7 to 17.4) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | no | no | n/a | n/a |
| successful fourth-innings chases of 350 or more, per match | 3 / 460, 0.7% (0.2 to 1.9) | 2 / 117, 1.7% (0.5 to 6.0) | 0 / 500, 0.0% (0.0 to 0.8) | 20 / 500, 4.0% (2.6 to 6.1) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 500, 0.0% (0.0 to 0.8) | no | no | no | no |
| fourth-innings chases of 350 or more that were drawn, of such chases | 20 / 147, 13.6% (9.0 to 20.1) | 6 / 31, 19.4% (9.2 to 36.3) | 0 / 8, 0.0% (0.0 to 32.4) | 51 / 171, 29.8% (23.5 to 37.1) | 0 / 0, n/a (n/a) | 0 / 0, n/a (n/a) | no | no | n/a | n/a |
| follow-on enforced, per match | 47 / 460, 10.2% (7.8 to 13.3) | 8 / 117, 6.8% (3.5 to 12.9) | 2 / 500, 0.4% (0.1 to 1.5) | 92 / 500, 18.4% (15.3 to 22.0) | 11 / 500, 2.2% (1.2 to 3.9) | 82 / 500, 16.4% (13.4 to 19.9) | no | no | no | no |
| follow-on enforced, of matches where it was available (lead of 200 or more) | 46 / 96, 47.9% (38.2 to 57.8) | 8 / 18, 44.4% (24.6 to 66.3) | 2 / 2, 100.0% (34.2 to 100.0) | 92 / 92, 100.0% (96.0 to 100.0) | 11 / 11, 100.0% (74.1 to 100.0) | 82 / 82, 100.0% (95.5 to 100.0) | no | no | no | no |
| draws, per match | 90 / 460, 19.6% (16.2 to 23.4) | 20 / 117, 17.1% (11.3 to 24.9) | 0 / 500, 0.0% (0.0 to 0.8) | 64 / 500, 12.8% (10.2 to 16.0) | 0 / 500, 0.0% (0.0 to 0.8) | 150 / 500, 30.0% (26.2 to 34.2) | no | no | no | no |
| ties, per match | 0 / 460, 0.0% (0.0 to 0.8) | 0 / 117, 0.0% (0.0 to 3.2) | 4 / 500, 0.8% (0.3 to 2.0) | 0 / 500, 0.0% (0.0 to 0.8) | 1 / 500, 0.2% (0.0 to 1.1) | 3 / 500, 0.6% (0.2 to 1.8) | yes | yes | yes | yes |
| innings victories, per match | 85 / 460, 18.5% (15.2 to 22.3) | 23 / 117, 19.7% (13.5 to 27.8) | 33 / 500, 6.6% (4.7 to 9.1) | 95 / 500, 19.0% (15.8 to 22.7) | 25 / 500, 5.0% (3.4 to 7.3) | 99 / 500, 19.8% (16.5 to 23.5) | no | yes | no | yes |
| completed first innings of 600 or more | 12 / 454, 2.6% (1.5 to 4.6) | 1 / 117, 0.9% (0.1 to 4.7) | 0 / 500, 0.0% (0.0 to 0.8) | 48 / 500, 9.6% (7.3 to 12.5) | 0 / 500, 0.0% (0.0 to 0.8) | 0 / 500, 0.0% (0.0 to 0.8) | no | no | no | no |
| all-out innings under 100, of all-out innings | 32 / 1212, 2.6% (1.9 to 3.7) | 13 / 319, 4.1% (2.4 to 6.9) | 453 / 1767, 25.6% (23.7 to 27.7) | 30 / 1631, 1.8% (1.3 to 2.6) | 112 / 1731, 6.5% (5.4 to 7.7) | 61 / 1319, 4.6% (3.6 to 5.9) | no | no | no | no |

**sa01-autopilot, outside ±5% of train (57):** inn1.runs.mean -61.6%; inn2.runs.mean -57.7%; inn3.runs.mean -47.1%; inn1.runs.sd -63.7%; inn1.runs.p10 -57.4%; inn1.runs.p50 -61.6%; inn1.runs.p90 -63.3%; inn1.overs.mean -62.6%; inn2.overs.mean -60.3%; inn3.overs.mean -50.0%; inn2.runRate +6.6%; inn3.runRate +6.7%; inn4.runRate +14.6%; inn1.wicketsPer10Overs +185.9%; inn2.wicketsPer10Overs +161.4%; inn3.wicketsPer10Overs +141.8%; inn4.wicketsPer10Overs +122.8%; overs1to20.runRate +21.5%; overs81on.runRate -17.6%; overs1to20.wicketsPer10Overs +140.8%; overs21to80.wicketsPer10Overs +202.8%; overs81on.wicketsPer10Overs +232.2%; all.runsPerWicket -58.6%; all.dotPct -6.2%; all.onePct +31.2%; all.fourPct -20.6%; all.sixPct +101.5%; all.extras.per100Overs +23.9%; all.wides.per100Overs +268.9%; all.noBalls.per100Overs +14.9%; all.legByes.per100Overs -37.9%; dismissal.caught.share +18.1%; dismissal.bowled.share +9.7%; dismissal.lbw.share -63.6%; dismissal.runOut.share -54.2%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -100.0%; result.draw.rate -100.0%; result.batFirstWin.rate +9.3%; result.batSecondWin.rate +44.6%; result.inningsWin.rate -64.3%; match.overs.mean -55.1%; lead.inn1.absMean -66.3%; followOn.available.rate -98.1%; chase.rate +26.7%; chase.target.mean -52.0%; chase.win.rate +42.4%; chase.draw.rate -100.0%; chase.under150.win -28.5%; chase.150to249.win -77.7%; chase.250to349.win -100.0%; teams.points.trueSd -63.0%; teams.runsPerWicketScored.trueSd -88.7%; teams.runsPerWicketConceded.trueSd -92.3%.

**sa01-autopilot, outside ±5% of validation (56):** inn1.runs.mean -58.7%; inn2.runs.mean -56.3%; inn3.runs.mean -40.4%; inn1.runs.sd -63.9%; inn1.runs.p10 -48.3%; inn1.runs.p50 -60.9%; inn1.runs.p90 -60.4%; inn1.overs.mean -59.6%; inn2.overs.mean -59.1%; inn3.overs.mean -43.2%; inn2.runRate +7.1%; inn3.runRate +5.4%; inn4.runRate +12.7%; inn1.wicketsPer10Overs +162.2%; inn2.wicketsPer10Overs +152.6%; inn3.wicketsPer10Overs +106.2%; inn4.wicketsPer10Overs +134.8%; overs1to20.runRate +21.7%; overs21to80.runRate -5.7%; overs81on.runRate -15.8%; overs1to20.wicketsPer10Overs +129.6%; overs21to80.wicketsPer10Overs +175.3%; overs81on.wicketsPer10Overs +215.3%; all.runsPerWicket -56.0%; all.dotPct -6.1%; all.onePct +29.1%; all.fourPct -20.8%; all.sixPct +73.5%; all.extras.per100Overs +15.6%; all.wides.per100Overs +303.6%; all.noBalls.per100Overs -14.8%; all.byes.per100Overs -5.2%; all.legByes.per100Overs -36.7%; dismissal.caught.share +20.0%; dismissal.lbw.share -63.0%; dismissal.runOut.share -53.6%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -100.0%; result.draw.rate -100.0%; result.batFirstWin.rate +47.6%; result.inningsWin.rate -66.4%; match.overs.mean -52.7%; lead.inn1.absMean -61.9%; followOn.available.rate -97.4%; chase.rate +24.2%; chase.target.mean -47.7%; chase.draw.rate -100.0%; chase.under150.win -29.3%; chase.150to249.win -83.3%; chase.250to349.win -100.0%; teams.points.trueSd -38.7%; teams.runsPerWicketScored.trueSd -88.4%; teams.runsPerWicketConceded.trueSd -85.1%.

**e4-autopilot, outside ±5% of train (52):** inn2.runs.mean +6.8%; inn3.runs.mean +33.8%; inn1.runs.sd +31.9%; inn1.runs.p90 +8.1%; inn1.overs.mean -18.6%; inn2.overs.mean -17.4%; inn3.overs.mean +5.1%; inn1.runRate +27.9%; inn2.runRate +29.3%; inn3.runRate +28.7%; inn4.runRate +36.4%; inn1.wicketsPer10Overs +31.2%; inn2.wicketsPer10Overs +25.6%; inn3.wicketsPer10Overs +14.4%; overs1to20.runRate +16.5%; overs21to80.runRate +38.6%; overs81on.runRate +21.5%; overs1to20.wicketsPer10Overs +12.2%; overs21to80.wicketsPer10Overs +34.2%; all.runsPerWicket +7.7%; all.dotPct -12.2%; all.onePct +43.1%; all.fourPct +36.0%; all.sixPct +102.2%; all.extras.per100Overs +24.3%; all.wides.per100Overs +20.6%; all.noBalls.per100Overs +18.8%; all.byes.per100Overs +26.5%; all.legByes.per100Overs +26.3%; dismissal.bowled.share +22.2%; dismissal.lbw.share -18.0%; dismissal.runOut.share +128.7%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -100.0%; result.draw.rate -34.6%; result.batFirstWin.rate -11.7%; result.batSecondWin.rate +38.9%; match.overs.mean -9.7%; lead.inn1.absMean +9.8%; followOn.available.rate -11.8%; chase.rate +8.6%; chase.target.mean +7.1%; chase.win.rate +68.7%; chase.draw.rate -7.4%; chase.150to249.win +76.3%; chase.250to349.win +312.1%; teams.points.trueSd +7.7%; teams.runsPerWicketScored.trueSd -56.5%; teams.runsPerWicketConceded.trueSd +8.1%.

**e4-autopilot, outside ±5% of validation (53):** inn1.runs.mean +11.7%; inn2.runs.mean +10.4%; inn3.runs.mean +50.9%; inn1.runs.sd +31.0%; inn1.runs.p10 +15.5%; inn1.runs.p90 +16.5%; inn1.overs.mean -11.9%; inn2.overs.mean -14.8%; inn3.overs.mean +19.4%; inn1.runRate +26.8%; inn2.runRate +29.9%; inn3.runRate +27.2%; inn4.runRate +34.1%; inn1.wicketsPer10Overs +20.3%; inn2.wicketsPer10Overs +21.4%; overs1to20.runRate +16.7%; overs21to80.runRate +35.4%; overs81on.runRate +24.1%; overs1to20.wicketsPer10Overs +6.9%; overs21to80.wicketsPer10Overs +22.0%; overs81on.wicketsPer10Overs -5.2%; all.runsPerWicket +14.6%; all.dotPct -12.2%; all.onePct +40.9%; all.fourPct +35.6%; all.sixPct +74.1%; all.extras.per100Overs +16.0%; all.wides.per100Overs +31.9%; all.noBalls.per100Overs -11.9%; all.byes.per100Overs +15.7%; all.legByes.per100Overs +28.7%; dismissal.bowled.share +15.4%; dismissal.lbw.share -16.7%; dismissal.runOut.share +131.4%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -100.0%; result.draw.rate -25.1%; result.batFirstWin.rate +19.2%; result.batSecondWin.rate -5.5%; lead.inn1.absMean +24.3%; followOn.available.rate +19.6%; chase.rate +6.4%; chase.target.mean +16.8%; chase.win.rate +21.9%; chase.draw.rate -7.3%; chase.150to249.win +32.2%; chase.250to349.win +67.4%; teams.points.trueSd +78.4%; teams.runsPerWicketScored.trueSd -55.4%; teams.runsPerWicketConceded.trueSd +108.4%.

**sa01-weather, outside ±5% of train (57):** inn1.runs.mean -45.1%; inn2.runs.mean -41.0%; inn3.runs.mean -28.8%; inn1.runs.sd -52.2%; inn1.runs.p10 -37.7%; inn1.runs.p50 -44.7%; inn1.runs.p90 -49.2%; inn1.overs.mean -47.5%; inn2.overs.mean -45.3%; inn3.overs.mean -33.1%; inn2.runRate +7.9%; inn3.runRate +7.3%; inn4.runRate +18.7%; inn1.wicketsPer10Overs +103.5%; inn2.wicketsPer10Overs +89.6%; inn3.wicketsPer10Overs +75.6%; inn4.wicketsPer10Overs +74.5%; overs1to20.runRate +27.3%; overs81on.runRate -14.7%; overs1to20.wicketsPer10Overs +78.6%; overs21to80.wicketsPer10Overs +111.3%; overs81on.wicketsPer10Overs +109.7%; all.runsPerWicket -42.6%; all.dotPct -10.7%; all.onePct +57.6%; all.fourPct -25.8%; all.sixPct +25.1%; all.extras.per100Overs +8.4%; all.wides.per100Overs +243.6%; all.byes.per100Overs -24.1%; all.legByes.per100Overs -42.5%; dismissal.caught.share +10.6%; dismissal.bowled.share +16.2%; dismissal.lbw.share -50.4%; dismissal.runOut.share -16.9%; dismissal.stumped.share -100.0%; inn1.allOut.rate +25.4%; inn1.declared.rate -100.0%; inn2.allOut.rate +12.8%; inn3.declared.rate -74.2%; result.draw.rate -100.0%; result.batFirstWin.rate +18.4%; result.batSecondWin.rate +32.7%; result.inningsWin.rate -72.9%; match.overs.mean -38.7%; lead.inn1.absMean -56.0%; followOn.available.rate -89.5%; chase.rate +28.9%; chase.target.mean -38.9%; chase.win.rate +37.5%; chase.draw.rate -100.0%; chase.under150.win -9.6%; chase.150to249.win -44.9%; chase.250to349.win -70.4%; teams.points.trueSd -35.3%; teams.runsPerWicketScored.trueSd -81.4%; teams.runsPerWicketConceded.trueSd -89.5%.

**sa01-weather, outside ±5% of validation (56):** inn1.runs.mean -41.1%; inn2.runs.mean -38.9%; inn3.runs.mean -19.7%; inn1.runs.sd -52.5%; inn1.runs.p10 -24.3%; inn1.runs.p50 -43.7%; inn1.runs.p90 -45.3%; inn1.overs.mean -43.2%; inn2.overs.mean -43.6%; inn3.overs.mean -24.0%; inn2.runRate +8.5%; inn3.runRate +6.0%; inn4.runRate +16.7%; inn1.wicketsPer10Overs +86.7%; inn2.wicketsPer10Overs +83.2%; inn3.wicketsPer10Overs +49.7%; inn4.wicketsPer10Overs +83.8%; overs1to20.runRate +27.5%; overs81on.runRate -12.8%; overs1to20.wicketsPer10Overs +70.3%; overs21to80.wicketsPer10Overs +92.1%; overs81on.wicketsPer10Overs +99.0%; all.runsPerWicket -38.9%; all.dotPct -10.7%; all.onePct +55.2%; all.fourPct -26.0%; all.sixPct +7.7%; all.wides.per100Overs +276.0%; all.noBalls.per100Overs -23.3%; all.byes.per100Overs -30.6%; all.legByes.per100Overs -41.3%; dismissal.caught.share +12.5%; dismissal.bowled.share +9.8%; dismissal.lbw.share -49.6%; dismissal.runOut.share -15.9%; dismissal.stumped.share -100.0%; inn1.allOut.rate +21.9%; inn1.declared.rate -100.0%; inn2.allOut.rate +8.4%; inn3.declared.rate -68.8%; result.draw.rate -100.0%; result.batFirstWin.rate +59.9%; result.batSecondWin.rate -9.8%; result.inningsWin.rate -74.6%; match.overs.mean -35.3%; lead.inn1.absMean -50.2%; followOn.available.rate -85.7%; chase.rate +26.3%; chase.target.mean -33.4%; chase.draw.rate -100.0%; chase.under150.win -10.7%; chase.150to249.win -58.7%; chase.250to349.win -88.0%; teams.points.trueSd +7.2%; teams.runsPerWicketScored.trueSd -80.9%; teams.runsPerWicketConceded.trueSd -79.8%.

**e4-weather, outside ±5% of train (42):** inn1.runs.mean -13.2%; inn1.runs.p10 -27.9%; inn1.runs.p50 -14.7%; inn1.overs.mean -11.9%; inn3.runRate +5.1%; inn4.runRate +11.8%; inn1.wicketsPer10Overs +16.4%; inn2.wicketsPer10Overs +5.9%; overs1to20.runRate -5.8%; overs21to80.runRate +8.0%; overs1to20.wicketsPer10Overs +11.2%; overs21to80.wicketsPer10Overs +10.8%; overs81on.wicketsPer10Overs -6.8%; all.dotPct -6.0%; all.onePct +39.4%; all.extras.per100Overs +15.0%; all.byes.per100Overs +14.6%; all.legByes.per100Overs +24.4%; dismissal.caught.share -5.5%; dismissal.bowled.share +29.6%; dismissal.lbw.share -6.1%; dismissal.runOut.share +24.9%; dismissal.stumped.share -98.2%; inn1.allOut.rate +11.6%; inn1.declared.rate -45.7%; inn2.allOut.rate +12.8%; result.draw.rate +53.3%; result.batFirstWin.rate -37.7%; result.batSecondWin.rate +22.7%; result.inningsWin.rate +7.2%; match.overs.mean -6.8%; lead.inn1.absMean +6.4%; followOn.available.rate -21.4%; chase.target.mean -22.4%; chase.win.rate +54.3%; chase.draw.rate +78.8%; chase.under150.win -13.2%; chase.150to249.win +16.4%; chase.250to349.win +141.6%; teams.points.trueSd -12.6%; teams.runsPerWicketScored.trueSd -63.4%; teams.runsPerWicketConceded.trueSd +32.1%.

**e4-weather, outside ±5% of validation (40):** inn1.runs.mean -6.8%; inn3.runs.mean +11.3%; inn1.runs.p10 -12.4%; inn1.runs.p50 -13.1%; inn3.overs.mean +8.7%; inn4.runRate +9.9%; inn1.wicketsPer10Overs +6.7%; inn3.wicketsPer10Overs -14.7%; overs1to20.runRate -5.6%; overs21to80.runRate +5.5%; overs1to20.wicketsPer10Overs +6.0%; overs81on.wicketsPer10Overs -11.6%; all.dotPct -6.0%; all.onePct +37.3%; all.sixPct -12.0%; all.extras.per100Overs +7.3%; all.wides.per100Overs +11.1%; all.noBalls.per100Overs -22.3%; all.legByes.per100Overs +26.8%; dismissal.bowled.share +22.4%; dismissal.runOut.share +26.4%; dismissal.stumped.share -98.4%; inn1.allOut.rate +8.5%; inn1.declared.rate -38.7%; inn2.allOut.rate +8.4%; inn3.declared.rate +23.7%; result.draw.rate +75.5%; result.batFirstWin.rate -15.9%; result.batSecondWin.rate -16.6%; lead.inn1.absMean +20.5%; followOn.available.rate +6.6%; chase.rate -6.7%; chase.target.mean -15.5%; chase.win.rate +11.5%; chase.draw.rate +79.1%; chase.under150.win -14.3%; chase.150to249.win -12.7%; teams.points.trueSd +44.8%; teams.runsPerWicketScored.trueSd -62.5%; teams.runsPerWicketConceded.trueSd +154.6%.

### Acceptance tests (A10; reported, none is an owner gate, none is marked passed)

| Test | Result |
| --- | --- |
| 1. Band count, captain arm | e4: **20 of 60** within ±5% of train and **20 of 60** of validation; every miss is listed above (40 and 40). Not a pass mark: the brief sets none. |
| 2. Against the current model | **Yes:** 20 of 60 against 4 of 60 within ±5% of validation, and validation J 109.2 against 3,290 (measurement seeds). |
| 3. Rare events inside the real train interval (captain arm) | **2 of 8 with a rate:** ties (0.2%) and innings victories (21.1%) inside; successful chases of 350 or more (0 of 1,000; real 0.2% to 1.9% a match), follow-on enforced (15.4%; real 7.8% to 13.3%), enforced when available (100%; real 38.2% to 57.8%), draws (12.6%; real 16.2% to 23.4%), first innings of 600 or more (0%; real 1.5% to 4.6%) and all-out under 100 (4.9%; real 1.9% to 3.7%) outside. The two "of such chases" events have no game base (no target of 350 or more with the captain). |
| 4. Integrity | The harness identity test passes (section 5); no script read the holdout (every real-data reader refuses it, unit-tested; the holdout's innings were never parsed). |

### Team spread (A11)

Measured for every arm (tables above). The exploratory club-offset experiment (k = 4 and k = 8) was **NOT RUN**: the machine time went to the restarted fit and the A9 arms. The world file is not changed.

## 5. Checks

Run on `cfc19fa` (the last commit with code; later commits change only this page). Branch based on `main` at `88cc418`.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0; also at `288e2c5`) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0, at `288e2c5` with `e1-report.ts` in the tree) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-red-ball-metrics.test.ts tests/unit/stage-e-red-ball-harness.test.ts tests/unit/stage-e-red-ball-fit.test.ts tests/unit/stage-d-*.test.ts` | PASS (7 files, 43 tests, exit 0), including the whole-match identity test |
| Extraction tests | `python3 -I -m unittest discover -s tests -p test_e1_real_extract.py` | PASS (5 tests, exit 0) |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors, exit 0) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/`, `scripts/stage-e/`, `tests/unit/stage-e-*`, `tests/test_e1_real_extract.py` and `tests/fixtures/stage-e/`. (`main` has moved on to `8c59954`, so the two-dot `git diff --name-only origin/main` also lists `main`'s own newer files; none is changed by this branch.) |

## 6. Proposed owner decisions

1. **Fix the exhibition AI opponent's bowling-plan defect** (section 3): the red-ball and one-day branches of `apps/web/src/match/ai-opponent.ts` (about lines 552 and 331) should keep only the plan's own fields, as the T20 branch does (line 238). A separate, small game pull request with a test; independent of any model release.
2. **Whether to release `calibrated-red-ball-01` (e4)** as the red-ball model in a later pull request, at which the holdout (2024 onward, 118 matches) is read once and published, pass or fail. It is a large step from `synthetic-alpha-01` (20 of 60 against 4 of 60 within ±5% of validation) but still misses 40 metrics, among them singles, first-innings length and the match result mix.
3. **Or a second red-ball round first**, registered before it runs, adding a run-category term for twos and threes (singles +38%) and separate bowled and lbw intercepts (bowled +32%, lbw -7.5%).
4. **Captain declarations and the follow-on:** the red-ball captain enforces the follow-on every time (real about half) and declares first innings at half the real rate, which leaves no 600-plus innings and no 350-plus chase. Whether to look at the captain's rule is a design decision separate from the delivery model.
5. **Weather and draws:** with no weather e4 draws 12.6%, with weather at every over 30.0%, real 19.6%. Whether exhibitions should apply seeded weather by default (or at a lower rate) is a product decision.
6. **Team spread (B3, red-ball form):** runs per wicket scored between teams spread 2.2 against 5.55 real. The same world proposal as D1 (a club strength offset), or none.
