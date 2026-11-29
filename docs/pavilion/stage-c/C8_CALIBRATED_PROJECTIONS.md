# Stage C slice C8: projections measured on `calibrated-t20-03`

**Status.** Built on branch `stage-c/calibrated-projections` from main at `f0e61c4` (pull request #198 merged). Draft pull request; no owner gate is marked passed. Presentation and projection data only: no engine, generator, probability pack, random stream or match outcome changed, and the frozen 100-case corpus replays unchanged.

## 1. Why

Rollout step 2 (`docs/GAMEPLAY_MODEL_V2_2026-11-29.md`, "Rollout"; ADR 035) put Quick match, Guided first match, custom T20 exhibitions and all six T20 scenario challenges on `calibrated-t20-03`. Three things the player reads during or after those matches were measured on `synthetic-alpha-01` only:

1. the **likely total** in the situation strip and the **experimental win chance** under it (Pavilion B7 and B9, table `LC_T20_EXPECTATION_TABLE_V4`);
2. the **post-match analysis notes** (`LC_POST_MATCH_ANALYSIS_V2`), quoted from the batting policy V3 tactical validation of `synthetic-alpha-01`; pull request #198 made the panel say "This match's model is not the one the notes were measured under" for a calibrated match;
3. the **scenario difficulty labels** (STANDARD, HARD, ELITE).

## 2. What changed for players

| Where | `synthetic-alpha-01` match (careers, tournaments, tours, auctions, rain, imported rosters, saves from before #198) | `calibrated-t20-03` match (Quick, Guided, custom T20, T20 scenarios) |
| --- | --- | --- |
| Likely total | Unchanged, byte for byte (`LC_T20_EXPECTATION_TABLE_V4`) | Reads `LC_T20_EXPECTATION_TABLE_C03_V1`, measured on its own model |
| Win chance (experimental) | Unchanged, byte for byte | Reads the same calibrated table |
| Post-match notes | Unchanged, byte for byte (27 November 2026 evidence) | Quote the tactical validation of `calibrated-t20-03` (29 November 2026); the "another model" line is gone |
| Scenario difficulty labels | Unchanged | Unchanged; measured win rates recorded and labels proposed (section 6), not applied |

A match on any other model (none can be started from a screen today; `calibrated-t20-01` stays registered) shows no likely total and no win chance, rather than another model's, and its post-match notes keep the synthetic evidence with the "another model" line.

**How the UI chooses.** The match view already carries the model its own setup records (`view.modelId`, from `setup.versions.model`, #198). `t20ExpectationTableFor(modelId)` (`packages/projections/src/match-situation.ts`) returns `T20_EXPECTATION_TABLE` for `synthetic-alpha-01` or no model, `T20_EXPECTATION_TABLE_CALIBRATED_T20_03` for `calibrated-t20-03`, and null for anything else. `matchSituation` takes the model in a new optional input field, and `main.tsx` passes the table to `t20ChaseWinChance`. `projectPostMatchAnalysisV2` picks its evidence the same way from `recordedVersions.model`. A match never changes model, so its projections never change table mid-match.

## 3. Method (the repository's own, unchanged; deviations stated)

| Projection | Harness | Sample | Captain or driver | Seeds |
| --- | --- | --- | --- | --- |
| Likely total table | `scripts/pavilion-t20-expectation.ts --model=calibrated-t20-03` | 100 first innings | fixture autopilot, both sides the suggested eleven | the frozen 100-case corpus (`tests/fixtures/t20/seed_corpus.json`, SHA-256 `14fd1f01...`) |
| Win chance evaluation | `scripts/pavilion-win-chance-evaluate.ts <out> --model=calibrated-t20-03` | the 100 chases of the same matches, every over | as above | as above |
| Post-match evidence | `scripts/pavilion-tactical-validation.ts <out> <experiments> --model=calibrated-t20-03 --captain=V6` | 11 experiments, 200 matches each | captain V6, batting policy V3, ball by ball | corpus, each seed played twice |
| Scenario difficulty | `scripts/rollout/scenario-difficulty.ts` (new; section 6) | 4,000 seeds a model, both pairings | fixture autopilot, worker-identical starts | `lc-c8-difficulty-1` to `-4000` |

Each script, without `--model`, is unchanged, and so is its output: `pavilion-t20-expectation.ts --check` passes, and `pavilion-win-chance-evaluate.ts` writes a file byte-identical to the committed `docs/pavilion/b9/win-chance-evaluation.json`. The calibrated set-up goes through `validateT20ResearchMatchSetup`, which builds exactly what an `LC_T20_SETUP_V2` request builds (tested in #196), as every Stage C script does.

**Deviation and caveat.** None in the table, evaluation or tactical validation methods. [Inference] The table convention (fixture autopilot on both sides) matters more on the calibrated model: captain V6 bats more aggressively than the autopilot, and the recorded first-innings means under captain V6 are 112.6 on `synthetic-alpha-01` (`docs/pavilion/batting-policy-v3/summary-synthetic-v6.json`) and 160.8 on `calibrated-t20-03` (`docs/pavilion/stage-c/c7/summary-paired.json`), against autopilot means of 106.9 and 147.0 here (different seeds and sample sizes: 2,000 matches against 100). In a calibrated quick match the computer side bats under captain V6, so its likely total probably reads about 10 to 15 runs low. Not corrected here, because the instruction was to keep the method; see section 8.

## 4. Likely total and win chance: before and after

### 4a. The tables

`LC_T20_EXPECTATION_TABLE_C03_V1` (`packages/projections/src/t20-expectation-table-calibrated-t20-03.ts`, generated, with `modelId` and `modelHash` `520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6`; same corpus SHA-256 and 100 innings as V4).

Mean first innings (the over 0 cell; 95% interval, normal approximation): `synthetic-alpha-01` **106.9 (102.7 to 111.1)**, sd 21.2; `calibrated-t20-03` **147.0 (141.0 to 153.0)**, sd 30.5.

### 4b. Likely total at fixed states (`docs/pavilion/stage-c/c8/projection-compare.json`, `scripts/stage-c/c8-projection-compare.ts`)

The likely total is the score plus the mean runs still to come from that over and wicket band, rounded to 5. The interval is for the unrounded total (score plus the cell mean, 95%, normal approximation); n is the innings in the cell.

| State | V4 (`synthetic-alpha-01`) | C03 V1 (`calibrated-t20-03`) | Shown before C8 in a calibrated match, against now |
| --- | --- | --- | --- |
| 0 for 0, start | 105 (102.7 to 111.1; n 100) | 145 (141.0 to 153.0; n 100) | +40 |
| 12 for 0 after 2 overs | 110 (103.4 to 112.2; n 88) | 145 (139.8 to 151.4; n 93) | +35 |
| 45 for 1 after 6 overs | 115 (111.3 to 120.7; n 48) | 145 (141.3 to 152.3; n 65) | +30 |
| 80 for 3 after 10 overs | 130 (126.7 to 136.3; n 46) | 150 (145.3 to 155.9; n 45) | +20 |
| 115 for 4 after 15 overs | 140 (138.6 to 145.2; n 38) | 150 (146.4 to 154.8; n 23) | +10 |
| 140 for 6 after 18 overs | 150 (148.3 to 151.5; n 48) | 150 (147.1 to 151.5; n 19) | 0 |

So in a calibrated match the old table understated the likely total by up to 40 runs early in the innings; the gap closes as the innings goes on, because more of the total is already on the board.

### 4c. Chase win chance at fixed states (same file)

Shown value (nearest 5, kept within 5 to 95 while the chase is open), with the unrounded value. The method gives no interval.

| Chase state | V4 | C03 V1 |
| --- | --- | --- |
| 107 needed from 120, none down | 50 (50.8) | 90 (90.8) |
| 147 needed from 120, none down | 5 (3.1) | 50 (50.7) |
| 170 needed from 120, none down | 5 (0.2) | 25 (23.0) |
| 60 needed from 60, 1 down | 35 (35.8) | 90 (90.8) |
| 90 needed from 60, 2 down | 5 (1.1) | 15 (15.0) |
| 80 needed from 60, 3 down | 5 (4.5) | 30 (31.2) |
| 50 needed from 36, 4 down | 5 (5.3) | 10 (11.2) |
| 30 needed from 24, 5 down | 20 (20.8) | 50 (50.9) |
| 12 needed from 12, 7 down | 40 (38.6) | 35 (33.0) |

### 4d. How well each table predicts calibrated chases (`docs/pavilion/b9/`)

The B9 evaluation: at the start of every over of every chase, the predicted chance against whether the chasing side won. The table never saw second innings.

| | Points | Brier (lower is better) | Base rate | Raw calibration (mean predicted against observed) |
| --- | ---: | ---: | ---: | --- |
| `synthetic-alpha-01` chases, V4 table (committed, unchanged) | 1,749 | 0.125 | 0.245 | 0.195 against 0.371; 0.605 against 0.808 |
| `calibrated-t20-03` chases, **V4 table** (what a calibrated match showed before C8; `win-chance-evaluation-calibrated-t20-03-synthetic-table.json`) | 1,801 | **0.195** | 0.251 | 0.194 against 0.652; 0.608 against 0.920 |
| `calibrated-t20-03` chases, **C03 V1 table** (now; `win-chance-evaluation-calibrated-t20-03.json`) | 1,801 | **0.105** | 0.251 | 0.199 against 0.217; 0.404 against 0.427; 0.606 against 0.616; 0.802 against 0.780 |

The old table told a calibrated chaser it had about a 1 in 5 chance in situations it went on to win about two times in three. The new table is closer to observed in every band than V4 is on its own model.

**Recalibration.** B9's rule ships a Platt recalibration only if it improves the held-out score in both folds. On the calibrated table it is worse in both (fold 0: 0.116 raw against 0.134; fold 1: 0.094 against 0.107), so the calibrated estimate ships unrecalibrated. (On V4, the committed evaluation shows recalibration better in both folds, 0.143 against 0.120 and 0.107 against 0.100, yet V4 ships raw; that was recorded in commit `67c1703` and is left as it is, since `synthetic-alpha-01` outputs must not change. See section 8.)

## 5. Post-match notes

`docs/pavilion/stage-c/c8/tactical-validation-v6-03.json`: the 11 experiments re-run at `3ccb6f7` with the repository's script, captain V6, batting policy V3, ball by ball, 200 matches each. Every result is **identical** to the C7 record `docs/pavilion/stage-c/c7/tactical-validation-v6-03.json` (measured at `a0f66a1` on the C7 branch), so the merged code reproduces it exactly.

Good side's share of decided matches (95% Wilson interval), and the effect each kind of decision now shows:

| Decision kind | Experiment | `synthetic-alpha-01` (notes unchanged) | `calibrated-t20-03` (new notes) |
| --- | --- | --- | --- |
| Selection | Old selection rule | 80.8% (74.8 to 85.7) | 86.3% (80.7 to 90.5) |
| | Weakest eleven | 56.0% (48.9 to 62.8) | 86.3% (80.8 to 90.4) |
| | **Effect** | MIXED | **CLEAR** |
| Batter | Batting order reversed | 73.7% (67.1 to 79.4); CLEAR | 80.4% (74.3 to 85.4); CLEAR |
| Batting plan | Blocking every ball | 65.8% (58.9 to 72.1) | 92.4% (87.8 to 95.3) |
| | Attacking every ball | 53.0% (46.1 to 59.9) | 57.8% (50.7 to 64.6); run difference 7.5 (1.3 to 13.6) |
| | **Effect** | MIXED | **CLEAR** |
| Bowler | Weakest bowler first | 49.7% (42.8 to 56.7); NONE_DETECTED | **66.3% (59.5 to 72.5); CLEAR** |
| Bowling plan | Four plans held all innings | 49.5% to 52.3%, all including 50%; NONE_DETECTED | 47.1% to 53.7%, all including 50%; NONE_DETECTED |
| Field | Two-slip field all innings | 56.1% (49.1 to 62.9); NONE_DETECTED | **64.2% (57.2 to 70.7); CLEAR** |

So a calibrated match's analysis now says bowler choice and the field showed clear effects (no longer "shown as a record only"), the weakest eleven and attacking every ball each made a measurable difference, and the bowling plans still showed none. The panel's footnote summary is derived from the same intervals (`postMatchEvidenceFindingsV2`); for `synthetic-alpha-01` it returns the two sentences the panel always showed, word for word. The "another model" line remains only for a match whose model has neither measurement or is not recorded.

## 6. Scenario difficulty

**How the labels were set.** By hand. Stage 12 (`d50b98e`, `c68af91`) gave each challenge STANDARD, HARD or ELITE with no measurement and no recorded rule (`packages/contracts/src/scenario-mode.ts` defines only the three values; `docs/ROADMAP_AND_AI_GUIDE.md` lists the field). Rollout step 2 (#198) moved the six T20 challenges to `calibrated-t20-03` on new seeds chosen to keep each original's runs needed, balls left and wickets in hand, and kept the labels. So there is no existing rule to re-apply, and **no label is changed here.**

**Method (new; no earlier harness existed).** `scripts/rollout/scenario-difficulty.ts`, built on the two seed-search scripts' harness: each match starts exactly as the worker starts a scenario (the controller's `START` with the scenario pack's eleven, and `model` for a V2 challenge) and the engine's fixture autopilot plays it to the end. Seeds `lc-c8-difficulty-1` to `-4000`, both team pairings the T20 challenges use, the same seeds for both models: 8,000 matches a model. A match counts for a challenge when its chase reaches the challenge's checkpoint ball with the same side batting, runs needed within 3 of the challenge's and wickets down within 1. The rate is the share the player's side wins outright (a tie does not complete a challenge), with a 95% Wilson interval. `synthetic-alpha-01` is measured against the retired definitions (`RETIRED_SCENARIO_PACK`), `calibrated-t20-03` against the current pack. Also shown: the in-model chase win chance at the exact checkpoint from the table of the challenge's own model, from the player's side. Output: `docs/pavilion/stage-c/c8/scenario-difficulty.json`.

[Inference] The autopilot is not a player and neither side manages the finish, so the rate describes how situations like this one tend to go, not how hard the challenge is for a good captain against the computer captain V6 the player actually faces.

| Challenge (player) | Label | `synthetic-alpha-01`: situation; similar matches; player wins; table | `calibrated-t20-03`: situation; similar matches; player wins; table |
| --- | --- | --- | --- |
| Death-overs chase (chasing) | HARD | 23 from 24, 5 down; 98; **32.7% (24.2 to 42.4)**; 50.0% | 23 from 24, 5 down; 128; **65.6% (57.0 to 73.3)**; 78.3% |
| Tail-end chase (chasing) | ELITE | 46 from 30, 7 down; 74; **2.7% (0.7 to 9.3)**; 0.5% | 47 from 30, 7 down; 56; **17.9% (10.0 to 29.8)**; 2.2% |
| Hold the line (defending) | STANDARD | 55 from 30, 4 down; 45; **100.0% (92.1 to 100.0)**; 99.6% | 55 from 30, 5 down; 110; **99.1% (95.0 to 99.8)**; 96.8% |
| Nineteen to defend (defending) | ELITE | 19 from 30, 4 down; 113; **20.4% (14.0 to 28.7)**; 20.7% | 19 from 30, 4 down; 97; **6.2% (2.9 to 12.8)**; 4.7% |
| Level at the death (chasing) | HARD | 12 from 12, 8 down; 109; **46.8% (37.7 to 56.1)**; 38.6% | 10 from 12, 8 down; 48; **77.1% (63.5 to 86.7)**; 48.4% |
| Six to defend, now Ten to defend (defending) | ELITE | 6 from 18, 5 down; 112; **2.7% (0.9 to 7.6)**; 6.9% | 10 from 18, 5 down; 64; **9.4% (4.4 to 19.0)**; 3.3% |

Ties in the windows (not counted as wins): `synthetic-alpha-01` 8, 3, 0, 7, 5, 3; `calibrated-t20-03` 10, 1, 0, 0, 1, 5, in table order.

**Reading.**
- On `calibrated-t20-03` the two chases near the death got easier for the chaser: the Death-overs chase from 32.7% to 65.6% and Level at the death from 46.8% to 77.1%, both with intervals that do not overlap the synthetic ones. [Inference] Late-innings scoring is higher in the calibrated model, so the same equation is worth more to the batting side; the tables say the same (section 4c).
- The defences got harder for the same reason: Nineteen to defend from 20.4% to 6.2%. Ten to defend (10 from 18, 9.4%) is about as hard as Six to defend was (2.7%); the intervals overlap.
- The Tail-end chase is still the hardest chase, though less extreme (2.7% to 17.9%). Hold the line stays near certain for the defending side.
- The table's chance and the autopilot rate move the same way between models for every challenge except Ten to defend, but they differ in size and do not rank the challenges identically (for example Level at the death, table 48.4% against 77.1%; the Tail-end chase, 2.2% against 17.9%). [Inference] The table describes the average side in that over and wicket band, not these two teams and elevens.

**Proposed rule, not applied** (for the owner): label by the measured player win rate, STANDARD at 50% or more, HARD from 20% to under 50%, ELITE under 20%. On `synthetic-alpha-01` this reproduces five of the six hand-set labels; Nineteen to defend (20.4%) sits on the HARD and ELITE line. On `calibrated-t20-03` it would keep four labels and move two:

| Challenge | Current | Proposed on `calibrated-t20-03` | Basis |
| --- | --- | --- | --- |
| Death-overs chase | HARD | STANDARD | 65.6% (57.0 to 73.3), interval wholly above 50% |
| Level at the death | HARD | STANDARD | 77.1% (63.5 to 86.7), interval wholly above 50%; the pinned seed itself finishes tied under the autopilot |
| Tail-end chase | ELITE | ELITE | 17.9% (10.0 to 29.8), interval crosses 20% |
| Hold the line | STANDARD | STANDARD | 99.1% |
| Nineteen to defend | ELITE | ELITE | 6.2% |
| Ten to defend | ELITE | ELITE | 9.4% |

[Inference] Changing a label would change the challenge definition and so its hash, which keys personal bests (ADR 035, "Scenario challenge"); that is a further reason to leave the decision to the owner, with a recorded rule, rather than apply it here.

## 7. Compatibility and formats

- **Byte-identical for `synthetic-alpha-01`.** `tests/fixtures/c8/synthetic-golden.json` holds SHA-256 hashes of `likelyT20Total`, `t20ChaseWinChance`, `t20ChaseWinChanceRaw` and `matchSituation` over every runs 0 to 250, wickets 0 to 10 and legal ball 0 to 120 (situations every 5 runs and 3 balls, first innings and three targets), and of `projectPostMatchAnalysisV2` for a synthetic match recorded as `synthetic-alpha-01`, as no model and as `calibrated-t20-01`. They were computed with main's own sources at `f0e61c4` (`scripts/stage-c/c8-synthetic-golden.ts`, command in its header) and `tests/unit/c8-calibrated-projections.test.ts` recomputes them with this build: equal, including with the model passed as `synthetic-alpha-01` or null.
- **No persisted format changed.** The tables, notes and analysis are derived on read and never stored. No save, archive, export, diagnostic or record embeds a projection or a table version. `LC_T20_EXPECTATION_TABLE_C03_V1` is a new identifier for new generated data; V4 is unchanged. `LC_POST_MATCH_ANALYSIS_V2` is not persisted (`docs/pavilion/POST_MATCH_ANALYSIS_V2.md`, "Is the analysis persisted?"); its `evidence` field now holds either measurement. No schema was added or changed.
- **Engines.** No file under `packages/simulation`, `packages/data`, `packages/contracts` or `packages/ai` changed. `npm run corpus:node` replays the 100 cases unchanged.

## 8. Remaining work

- **The table convention.** Both tables use the fixture autopilot (the B7 method). On `calibrated-t20-03` captain V6 first innings average about 14 runs more than the autopilot's (section 3). A table built from captain V6 innings would describe calibrated quick matches better; it would be a new table version and a change of method, so it is for the owner.
- **V4 recalibration.** The committed synthetic evaluation shows recalibration better in both folds, which by B9's rule would ship it; it does not ship. Changing it would change `synthetic-alpha-01` outputs, so it was not touched.
- **Scenario labels.** No rule exists; the measured rates and a proposed rule are in section 6 for the owner to decide. Under that rule the Death-overs chase and Level at the death would become STANDARD on `calibrated-t20-03`. A measurement with the player's side under captain V6 (rather than the autopilot) would describe difficulty against the real opponent better.
- **Other models.** A match on `calibrated-t20-01` (registered, no screen path) shows no likely total and no win chance and keeps the "another model" line on its notes.
- **Careers** (rollout step 3) will need the same: a career on the calibrated model should read these tables, which it will automatically through the recorded model.

## 9. Commands, revisions and results

Linux container, 4 cores, Node 22. Table and evaluation runs at the working tree of `3ccb6f7` (generator edits plus `f0e61c4`); tactical validation and scenario runs at `3ccb6f7`.

| Command | Result |
| --- | --- |
| `node --import tsx scripts/pavilion-t20-expectation.ts --check` (at `f0e61c4`, and again after the generator change) | PASS (exit 0 both) |
| `node --import tsx scripts/pavilion-win-chance-evaluate.ts <tmp>` then `cmp` with `docs/pavilion/b9/win-chance-evaluation.json` (before and after the change) | PASS (exit 0; identical both) |
| `node --import tsx scripts/pavilion-t20-expectation.ts --model=calibrated-t20-03` | PASS (exit 0; 100 innings) |
| `node --import tsx scripts/pavilion-win-chance-evaluate.ts docs/pavilion/b9/win-chance-evaluation-calibrated-t20-03.json --model=calibrated-t20-03` | PASS (exit 0) |
| `... pavilion-win-chance-evaluate.ts docs/pavilion/b9/win-chance-evaluation-calibrated-t20-03-synthetic-table.json --model=calibrated-t20-03 --table=synthetic` | PASS (exit 0) |
| `node --import tsx scripts/stage-c/c8-projection-compare.ts docs/pavilion/stage-c/c8/projection-compare.json` | PASS (exit 0) |
| `node --import tsx scripts/pavilion-tactical-validation.ts <out> <experiments> --model=calibrated-t20-03 --captain=V6` (three runs: 4, 4 and 3 experiments, merged) | PASS (exit 0 each; all 11 identical to C7) |
| `node --import tsx scripts/stage-c/c8-synthetic-golden.ts <dir of f0e61c4 sources> f0e61c4 tests/fixtures/c8/synthetic-golden.json` | PASS (exit 0) |
| `node --import tsx scripts/rollout/scenario-difficulty.ts run <model> <from> <to> <out>` (8 runs) and `summarise` | PASS (exit 0, all 8 runs and the summary; 8,000 matches a model) |

The repository checks are recorded with their revision in the pull request description.
