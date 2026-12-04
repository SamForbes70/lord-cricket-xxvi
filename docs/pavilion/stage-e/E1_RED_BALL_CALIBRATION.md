# Stage E slice E1: the red-ball model against real men's Test cricket (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the red-ball engine (`LC_RED5_01`), the generator, `DELIVERY_DRAW_REGISTRY`, the probability packs, the model registry, every default, captain and set-up, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-e/fit/` and is never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read: its innings are never parsed, and every script that reads real data refuses it.

**Authority.** Owner decisions of 1 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-01.md), section 1: "One-day (ODI) first, then red-ball") and 2 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-02.md), B1 to B4, applied here in their red-ball form, section 1a). One-day is released (`calibrated-odi-01`, [ADR 045](../../decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md)); red-ball is next. A release would be a later, separate pull request.

**Base.** Branch `stage-e/red-ball-calibration-research` from `main` at `88cc418`, 3 and 4 December 2026. Model `synthetic-alpha-01`; red-ball captain `adviseRed5Captain` through `apps/batch` `tacticalRed5Step`, profile BALANCED.

**Candidate name.** The code names calibrated models `calibrated-<format>-<nn>` with the format in lower case (`calibrated-t20-03`, `calibrated-odi-01`); the red-ball format's code is `RED_BALL`. The candidate is therefore called **`calibrated-red-ball-01`** (the brief's working name was `calibrated-test-01`). It is a research name only: nothing is registered under it.

## Headline

Written after the measurements; see Part B.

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

Written after the baseline measurement; see below.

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

Written after the fit; see the commits after the registration.
