# Plan step 9: weather and pitch wear. Options for the owner

Research paper only, read from `main` at `ef1f669` (18 December 2026). Nothing is built, decided or changed. Game rules and scope are the owner's to choose; this paper proposes. Anything not checked in code is marked [Inference] or [Unverified]. No simulation, build or test was run for this paper.

## 1. What step 9 covers and what exists now

### 1.1 What the directive says

- The repository does not hold the step list of the directive "Path to 85%+". The 1 December record lists the owner's decisions on it, not its steps (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:1-41`). The name "weather and pitch wear" for step 9 comes from the reviewer's brief and is [Unverified] against a written source.
- Earlier owner decisions that bind any weather work:
  - Limited-overs rain is seeded, opt-in and exhibitions only (`docs/OWNER_DECISIONS_2026-11-13.md:140-141`), in a separate engine that wraps the frozen one, kept out of tournament tables (`:161-162`).
  - Red-ball exhibitions keep weather off by default; the weather arm of the red-ball research stays a measurement (`docs/decisions/OWNER_DECISIONS_2026-12-04.md:60-62`).
  - Existing careers are not changed (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:31-35`); no persisted format is widened (`AGENTS.md:51`); a result-generating change needs a new model version (`docs/AI_CONTINUATION.md:27`); calibration never reads the holdout, which is read once per model at release (`OWNER_DECISIONS_2026-12-01.md:15-16`).
  - Size budgets are raised only through a measured proposal the owner approves (item 92, `OWNER_DECISIONS_2026-12-07.md:314`); a stage that adds save data measures the 21-season import against 768 MiB (item 83, `:290`).

### 1.2 What exists: pitch and wear

| Area | What is there | Where |
| --- | --- | --- |
| Pitch state | Seam, turn, variability, moisture (basis points) and a wear counter; a weather enum `DRY`, `OVERCAST`, `RAIN`, `UNSAFE_LIGHT` | `packages/contracts/src/core.ts:106-126` |
| Grounds | Each ground has its own pitch prior and outfield speed: 8 grounds in the eight-team world, 24 in the three-tier world (seam 3,592 to 7,483, turn 3,602 to 7,403) | `packages/data/worlds/fictional-eight-01.json`, `fictional-tiers-24-01.json` (`grounds`); schema `packages/contracts/src/configuration.ts:43-49` |
| What the engine reads | Only seam and turn reach a ball: the generator request carries `conditions: { seamBp, turnBp }` | `packages/contracts/src/generator.ts:85` |
| Synthetic movement term | Spin uses turn, pace uses seam: assistance = (pitch - 5,000) x 2, scaled into the bowler's movement | `packages/simulation/src/generator.ts:136-141` |
| Calibrated pitch term | `calibrated-t20-01`, and so `-03` (careers) by copy: a feature seam + turn - 2 x 5,600; misses, pads and edges +4,500 bp, dots +3,000, fours and sixes -3,750 | `packages/data/src/calibrated-t20-delivery-pack.ts:106-111`; `calibrated-t20-03-delivery-pack.ts:28-32`; read at `generator.ts:261`, `:274-278`, `:423` |
| How that term was set | Tuned against the spread of totals, not fitted to real pitch data: halved after the between-ground SD of totals reached 18.5 runs; 12.3 after halving, against 4.9 before | `docs/pavilion/stage-c/C5_TACTICS_AND_REFIT.md:287-288`, `:309-310` |
| In-match wear | Every legal ball adds 1 wear point; every 100 points turn +20, variability +10, seam -10. The pitch starts from the ground's prior every match | `packages/data/src/t20-conditions.ts:2-15`; `packages/simulation/src/t20-match.ts:102`, `:106-116`; ODI `odi-match.ts:366-368`; red-ball `red-ball-match.ts:573-580`; rain engine `rain-match.ts:511-513` |
| Not read | Moisture, variability and outfield speed have no effect; the screen says so | `apps/web/src/match/PitchInspection.tsx:29` |
| Pitch on screen | Pitch inspection with a plain-words verdict on the exhibition set-up and the eight-team career home screen; the tactical briefing names seam, spin and wear | `PitchInspection.tsx:11-35`; `packages/projections/src/pitch-verdict.ts:11-22`; `apps/web/src/main.tsx:2925`; `apps/web/src/career/HomeScreen.tsx:616`; `packages/projections/src/tactical-briefing.ts:82-118`, `:1117` |
| Three-tier career | Ground names only (fixtures list, club page); no pitch report, no wear, no weather | `apps/web/src/tiered/tiered-views.ts:284`; `TieredCareerApp.tsx:597` |
| Who uses the pitch in decisions | The red-ball captain (new ball, spin late on a worn pitch). The T20 autopilot always bats on winning the toss, and fixture policy V2 changes only the bowler choice; no selection rule reads the pitch | `packages/ai/src/red5-captain.ts:163`, `:218-221`; `packages/simulation/src/t20-match.ts:392-393`; `fixture-policy-v2.ts:152-155` |

**How much wear does today [Inference, arithmetic from the rule above].** A T20 has about 240 legal balls, so wear steps twice: turn +40, seam -20. The calibrated feature moves by +20 bp, so misses gain about 9 bp of log-odds; a spinner's movement gains about 20 bp. In a T20 wear is effectively cosmetic. A one-day match steps about 6 times (turn +120). A five-day Test can bowl about 2,700 balls (27 steps: turn +540, seam -270), which is felt, and the red-ball captain already uses it.

### 1.3 What exists: weather and rain

| Area | What is there | Where |
| --- | --- | --- |
| Red-ball weather | A seeded Markov schedule of 30-minute segments (15 a day, 11:00 to 18:30) from fixed transition weights, in the `WEATHER` random domain; an uncertain forecast with noise in the `PREDICTION` domain so the page cannot read the schedule; a rain delay only at a safe over boundary | `packages/simulation/src/red5-weather.ts:6-200`; weights `packages/data/src/defaults.ts:29-35` |
| How red-ball weather is applied | Only when the player presses the weather check; the engine accepts `ADD_RAIN_DELAY` from `SYSTEM` only, and a delay on day five can end the match as a draw | `apps/web/src/match/controller-red5.ts:337`, `:544-570`; `apps/web/src/match/match.worker.ts:1495-1520`; `packages/simulation/src/red-ball-match.ts:733-750`, `:1074-1079`; commentary `packages/projections/src/commentary.ts:1562` |
| Limited-overs rain | A separate engine (`LC_T20_RAIN_01`, `LC_ODI_RAIN_01`) around the frozen generator, kernel and ledger: one or two seeded stoppages (always at least one when rain is on), overs lost, a fictional resource table (`LC_RESOURCE_TABLE_01`) for revised targets and par, no result below 5 overs (T20) or 20 (one-day) | `packages/contracts/src/rain-match.ts:4-88`; `packages/simulation/src/rain-match.ts:71-89`, `:104-122`, `:237-253`; `rain-targets.ts:1-67`; `packages/data/src/resource-table.ts:1-58` |
| Rain engine limits | Stock bowling plan at normal effort, batting aggression only; full-length powerplay in a shortened innings; one screen `#rain`, exhibitions only, no export file | `rain-match.ts:84-89`; `docs/ROADMAP_AND_AI_GUIDE.md:165`; `docs/decisions/ADR-039-GAMEPLAY-MODEL-RAIN.md` (persisted formats table) |
| Model of rain matches | New T20 rain matches use `calibrated-t20-03`; the stoppage plan is drawn from seed and match id only, so the same seed brings the same rain on any model | `ADR-039-GAMEPLAY-MODEL-RAIN.md` ("How the model reaches every ball") |
| Careers and tournaments | No weather. The three-tier table already scores a no result (1 point each) and leaves it out of net run rate, but its net run rate counts an all-out side as 120 balls, a full T20 | `packages/data/src/tiered-competition.ts:40`; `packages/simulation/src/tiered-tables.ts:26-43`; `tiered-world-state.ts:467` |
| Stale text | The pitch inspection says limited-overs rain is disabled and that red-ball delays are not scheduled; both are out of date since Stage 14 and the weather check | `PitchInspection.tsx:31`; `match.worker.ts:1497` |

### 1.4 Real data and the red-ball research

- **The T20 calibration cohort** keeps men's T20 internationals scheduled for 20 overs (`info.overs == 20`) (`scripts/stage-c/c1-real-extract.py:11`, `:95`). [Inference] Matches shortened during play stay in it, so rain is already inside the real targets the T20 models were fitted to, without being modelled. [Unverified] Cricsheet records venue, dates and the result method but no weather or pitch measurements, and does not list matches abandoned without a ball; so overcast or dew effects on a ball cannot be fitted from the data the project holds, and a wash-out rate cannot be measured from it.
- **Red-ball research (stage E) already meets weather and wear.** E1 found that seeded weather at every boundary raises its candidate's draws from 12.6% to 30.0%, against 19.6% in real Tests, and noted that real Tests lose time to weather (`docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md:46`, `:84`, `:252`). Since E5 the fits carry innings-keyed late terms (`RED_LATE_I<n>`), and E7 fits late-innings wickets by innings against real Tests (`E7_RED_BALL_ROUND_7.md:15`, `:21-29`). [Inference] This is the calibrated route to wear in red-ball: third and fourth-innings rates fitted to real Tests, not a hand-set wear rule. No red-ball model is released for play yet (`docs/HANDOVER.md:29`, last sentence).

### 1.5 The calibration boundary

Every ball goes through the frozen generator with its draw registry, integer `SCALE = 10000n` arithmetic and the exp table pinned by SHA-256 (`packages/simulation/src/generator.ts:33-51`; `probability.ts:28`; `packages/data/src/probability-pack.ts:1890`). So the options split three ways:

- **(a) Presentation and scheduling only.** Nothing reaches a delivery request. Rain delays, wash-outs, shortened innings with existing rules, forecasts, pitch reports. Results can still change (a washed-out fixture has no winner), so careers need new versions, but no new model, calibration or holdout read. The Stage 14 rain engine is the precedent: model-agnostic, approved without a new model.
- **(b) New engine inputs.** Overcast swing, dew, stronger wear or a refitted pitch term change delivery probabilities: a new model version, a calibration report on train and validation, every metric outside ±5% listed, and one holdout read at release (`OWNER_DECISIONS_2026-12-01.md:7-16`). Pinned checks that would move: the calibrated-t20-03 model tests (`tests/unit/stage-c-calibrated-03-model.test.ts`), the byte-pinned season (`tests/unit/tiered-season-run.test.ts`) and the tier gradient (`npm run world:gradient:tiers`).
- **(c) Career effects.** Selection advice, ground character, computer clubs reading the pitch. Advice alone changes nothing; a computer rule that reads the pitch changes computer-run results for new careers (new policy and world state versions, a soak), but not the engine.

A grey zone: choosing a pitch value inside the range the 24 grounds already span (for example a groundsman rule) feeds the engine values it already sees, so no new model is needed [Inference], but it changes results and the pitch term itself was tuned, not fitted (section 1.2).

### 1.6 Persisted formats, save size, memory and bundle

- **Versions.** World state is at V16 (name layer) on `main`, and stage 8B is building V17 with export V18 (`docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md`). [Inference] Step 9 would take the next free numbers after 8B and any other stage in flight (for example the Player Editor, item 166). Any saved weather or wear needs a new world state, its match-day and stored-opening versions, a new export and, for wash-outs, a new tier match completion (today `LC_T20_TIER_MATCH_COMPLETION_V2`, `packages/simulation/src/tiered-match.ts:208-214`), because `appliedMatchFromResult` requires both innings (`tiered-tables.ts:28-29`).
- **Save size [Inference].** A weather draw derived from the season seed costs 0 bytes. A wash-out completion is a few hundred bytes instead of a scorecard, digest and (in the user's tier) a ball-by-ball archive, so a wash-out saves bytes. Recorded stoppages for shortened matches: about 150 bytes each. Season-long ground wear: about 40 bytes for each of 24 grounds per state copy (about 1 KB). Against a 10.37 MB opening row at season 21 (`docs/pavilion/step5/STAGE5E_SAVE_SIZE.md:5`) all of this is under 0.1%.
- **Import memory.** The last measured peak was 629 MiB against 768 MiB (`OWNER_DECISIONS_2026-12-07.md:475`). [Inference] Step 9 adds well under 1 MiB, but a stage that adds save data reruns the 21-season import (item 83).
- **Bundle [Inference].** Budgets after the 8B raise: `tiered-career.worker.js` 616,000 raw and 186,200 gzip; `TieredCareerApp.js` 42,100 and 10,500 (`OWNER_DECISIONS_2026-12-07.md:475`); `rain.worker.js` 875,000 and 195,000; `match.worker.js` 1,090,000 and 235,000 (`docs/BUNDLE_BUDGETS.json:144-147`). A pitch report reuses `pitchVerdict` (22 lines) and fits a lazy chunk of 2 to 4 KB raw. Wash-outs add 3 to 6 KB raw to the career worker. Shortened career matches would pull rain engine code into the career and match workers (`rain-match.ts` is 43.8 KB of source), perhaps 15 to 30 KB raw. Each needs a measured raise.

## 2. Options

### 2.1 (a) Presentation and scheduling only

| Option | What | Effort [Inference] | Save | Risk |
| --- | --- | --- | --- | --- |
| A1 Pitch report in the three-tier career | Next fixture's ground with the existing verdict, seam and spin numbers, how wear works; each club's home ground character on its club page | 300 to 600 lines with tests | None | Low. Grounds are world-pack data, not scouted values [Inference]; check no view leaks anything else |
| A2 Fix stale texts | Pitch inspection and worker messages that say limited-overs rain is off | Under 50 lines | None | Very low; a browser spec may pin the text [Unverified] |
| A3 Live wear on the match screen | Show the current seam, spin and wear points during play, as the briefing already computes | 100 to 200 lines | None | Low; must say plainly that T20 wear is small |
| A4 Career wash-outs | A seeded chance that a whole fixture is abandoned before a ball: no result, 1 point each, out of net run rate (rules already there); drawn in the `WEATHER` domain under a new stage name so no other draw moves | 1,200 to 2,000 lines with tests, like 7F | New world state, export and completion versions; wash-outs save bytes | Medium: morale, form, awards, stories and statistics must all handle a match with no innings [Inference]; season pins move for new careers only |
| A5 Match-day forecast | An uncertain forecast band for the next fixture, as red-ball does (`red5-weather.ts:29-40`, `:97-155`), so the user and computer clubs see only public risk | 300 to 500 lines | None if derived | Low; must not reveal the draw (test it) |
| A6 Shortened career matches | Rain stoppages, overs lost and resource-table targets inside career matches | 3,000 to 5,000 lines | New completion with stoppages; new versions | High: the rain engine has stock plans only, so the user's career match (a roster T20 session with tactics and directives) needs a rain-aware wrapper of its own; net run rate needs allocated overs (`tiered-tables.ts:40`); every projection must handle shortened innings |
| A7 Exhibition rain with a dry chance | Rain matches where rain may not come, with a forecast | 400 to 800 lines | New rules id and record version | Low; little gain |

### 2.2 (b) Inputs to the engine (new calibrated model)

| Option | What | Data | Effort [Inference] |
| --- | --- | --- | --- |
| B1 Refit the T20 pitch term | Fit the between-venue spread of totals in the train split (venue is a recorded field) and set the pitch coefficients to it, in the next T20 model | Cricsheet venue, train and validation only | A model round like C5 to C7: weeks, plus the release and its one holdout read |
| B2 Red-ball wear and weather inside stage E | Keep fitting innings-keyed late terms (the calibrated form of wear), and measure draws with and without weather before a red-ball model is released, so the default is chosen on evidence | Already in E1 to E7 | Part of stage E; no extra build |
| B3 Overcast swing, dew, stronger wear in T20 | New condition inputs to the generator | None in the data the project holds [Unverified]; would be synthetic, so a calibrated claim is impossible | Large; conflicts with "calibrated" unless labelled synthetic |

### 2.3 (c) Career effects

| Option | What | Effect on results | Effort [Inference] |
| --- | --- | --- | --- |
| C1 Selection advice | On the selection screen: "spin-friendly ground, consider a second spinner", from the pitch verdict and the squad's bowling styles; advice only | None | 300 to 500 lines |
| C2 Pitch-aware computer clubs | Fixture policy V3: computer elevens and the toss choice read the ground (today the autopilot always bats) | Computer-run results change for new careers; season pins and champion spread to recheck | 800 to 1,500 lines plus a soak |
| C3 Groundsman | A club sets its home pitch within the range grounds already span, a season at a time | Changes results; no new model if inside the range [Inference] | 1,000 to 1,800 lines; new versions |
| C4 Season-long ground wear | A home pitch drifts with matches played (turn up, seam down), reset at rollover | Changes engine inputs within range; synthetic rule with no data behind it | 800 to 1,200 lines; new versions |

## 3. Suggested stages

| Stage | Content | Order | Rough size [Inference] |
| --- | --- | --- | --- |
| 9A Pitch report | A1, A2, A3, C1: pitch and ground character on the three-tier screens, live wear, advice text, stale texts fixed | First: no save change, no result change, uses `pitchVerdict` | 800 to 1,300 lines; one small lazy chunk; a measured raise if any chunk is at its limit |
| 9B Wash-outs and forecast | A4 and A5 for new three-tier careers, with a one-way upgrade at a season opening as 8A did | Second: rule numbers (rate, any seasonal or ground pattern) to the owner first | Like 7F: 1,500 to 2,500 lines, new world state, export and completion versions, a 20-season soak and the 21-season import |
| 9C Pitch-aware computer clubs | C2, only if the owner wants the computer to use the pitch | Third: changes computer results, so after 9B's soak | 800 to 1,500 lines, policy V3, soak |
| 9D Research | B1 for the next T20 model; B2 inside stage E | Parallel, research only; game changes in their own release pull requests | Model rounds |

A6 (shortened career matches), C3, C4 and B3 are not proposed now: the first is the largest and riskiest item in this paper, and the others are synthetic rules that change results with no real data behind them.

## 4. Owner questions

**Q1. What does step 9 cover?**
- (a) Presentation only (9A). Trade-off: no game effect from weather.
- (b) 9A, then career wash-outs with a forecast (9B), with research on the pitch term and red-ball wear in parallel (9D). **(Recommended)** Weather matters in careers without touching the engine. Trade-off: new save versions.
- (c) As (b), plus shortened career matches (A6). Trade-off: the largest build of the step; the rain engine would need full tactics first.

**Q2. Weather in careers: what form?**
- (a) None. Trade-off: weather stays an exhibition feature.
- (b) Whole-fixture wash-outs only: no result, 1 point each, out of net run rate, players rested. **(Recommended)** The table rules already exist; no engine work; saves bytes. Trade-off: no rain-shortened chases, the most dramatic part of rain.
- (c) Wash-outs and shortened matches with resource-table targets. Trade-off: see Q1 (c); net run rate also needs allocated overs.

**Q3. How often, and from what?**
- (a) A flat chance per fixture, for example 5%, labelled fictional. **(Recommended)** Simple to explain and to soak; about 8 to 9 of 168 league fixtures a season [Inference]. Trade-off: no real figure is stored in the repository to set it, and Cricsheet does not list abandoned matches [Unverified].
- (b) By match day (wetter at the start and end of the season). Trade-off: one more rule; still fictional.
- (c) By ground (each ground a climate). Trade-off: adds ground character but makes some clubs lose more home fixtures; fairness to check in a soak.

**Q4. Who sees the weather coming?**
- (a) Nobody: a wash-out is known on the day. Trade-off: no planning.
- (b) An uncertain forecast band for the next fixture, for the user and computer clubs alike, using the red-ball pattern (noise in the `PREDICTION` domain). **(Recommended)** Same information for both sides; the draw stays hidden. Trade-off: a test that the band never reveals the draw.
- (c) The exact outcome in advance. Trade-off: no uncertainty.

**Q5. Pitch information in the three-tier career?**
- (a) Ground names only, as now. Trade-off: the pitch shapes every ball but the player cannot see it.
- (b) A pitch report for the next fixture and each club's home ground character, with the existing verdict. **(Recommended)** No save or result change; grounds are public world data. Trade-off: a small chunk to add.
- (c) As (b), plus opposition ground reports revealed by scouting. Trade-off: grounds are not secret today, so hiding them adds rules for little gain.

**Q6. Selection advice and the computer's use of the pitch?**
- (a) Nothing. Trade-off: the pitch report has no practical hook.
- (b) Advice text for the user only; computer clubs unchanged. **(Recommended)** No result change. Trade-off: computer clubs stay pitch-blind and always bat first.
- (c) As (b), plus computer clubs pick and choose at the toss by the pitch (fixture policy V3). Trade-off: computer results change for new careers; a soak and the champion spread (items 84, 153) to recheck.

**Q7. Pitch wear in play?**
- (a) Keep the frozen wear rule and explain it on screen, including that it is small in T20. **(Recommended)** Nothing to calibrate. Trade-off: T20 wear stays cosmetic.
- (b) Stronger in-match wear under a new calibrated model (innings-by-innings rates fitted to real data). Trade-off: a model round, its report and a holdout read; in T20 the real second-innings effect is mixed with chasing, so it is hard to separate [Inference].
- (c) Season-long ground wear (C4). Trade-off: a synthetic rule that changes engine inputs and results with no data behind it.

**Q8. The T20 pitch term itself?**
- (a) Leave it as tuned in C5 (half strength). Trade-off: ground spread is a tuned, not fitted, value.
- (b) Refit it against the between-venue spread of real totals in the next T20 model round (train and validation only; holdout once at release). **(Recommended)** Makes ground character an evidence-based value. Trade-off: research time; new careers only once released.
- (c) Remove it. Trade-off: grounds would no longer differ at all; the pitch report would have nothing to say.

**Q9. Red-ball weather?**
- (a) Keep it off by default (4 December, item 9) and decide the default with the measured draw rate when a red-ball model is released. **(Recommended)** E1 measured weather moving draws from 12.6% to 30.0% against 19.6% real, so the default belongs with the model. Trade-off: exhibitions under-draw until then.
- (b) Turn it on by default now. Trade-off: on `synthetic-alpha-01` the default would change results without a measurement on it.

**Q10. Which careers?**
- (a) Three-tier only: new careers start on the new world state; existing three-tier careers are offered a one-way upgrade at a season opening. **(Recommended)** Follows 8A; the eight-team career stays unchanged. Trade-off: the eight-team career gets only 9A's screens where they apply.
- (b) Also the eight-team career. Trade-off: a second world state and export line.
- (c) New three-tier careers only, no upgrade. Trade-off: less work; existing careers never get weather.

**Q11. Limited-overs rain exhibitions?**
- (a) Unchanged. **(Recommended)** They already work; effort goes to careers. Trade-off: rain always comes when chosen.
- (b) A forecast and a chance of a dry match (A7). Trade-off: new rules id and record version for little gain.

## 5. Build sketch for 9A and 9B under the recommended set (1b, 2b, 3a, 4b, 5b, 6b, 7a, 8b, 9a, 10a, 11a)

**9A (no save or result change).** A pure projection `groundReport(ground, format)` in `packages/projections` that reuses `pitchVerdict` and adds a wear sentence; a lazy `TieredGround` chunk for the next fixture and the club page; selection advice from the verdict and the squad's bowling styles (`bowlingStyle`), as words only; the stale texts at `PitchInspection.tsx:31` and `match.worker.ts:1497` corrected. Tests: the projection at each tendency; the view carries no other club's hidden values (the step 7B rule); a Chromium and Firefox spec. Checks that nothing moved: `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine`, `tests/unit/tiered-season-run.test.ts` unchanged.

**9B rules.** A pure module `packages/simulation/src/tiered-weather.ts`: for each fixture, one draw from the season seed in the `WEATHER` domain under a new stage name (for example `tier-washout`), so no delivery, toss or career draw moves; a wash-out when the draw falls under the rate in `LC_TIERED_WEATHER_CONFIG_V1` (`packages/data`), sent to the owner before building. The forecast is a band with noise drawn in the `PREDICTION` domain, as `red5-weather.ts:120-131`. Computer clubs see only the band.

**9B integration.** The match day skips a washed-out fixture: no session, no fatigue, a completion with no innings, no result points from the existing table rule, out of net run rate. [Inference] Morale (8A), traits (8B), form, awards, stories, statistics and the season review each need a no-innings case; this is the main build risk and the main test list.

**9B persisted versions (none widened).** A tier match completion V3 that allows a wash-out; the next world state with its match-day and stored-opening versions; the next export; a weather config id recorded in the season. V16 and V17 careers keep their behaviour bit for bit until upgraded.

**9B tests.** The rate over 10,000 fixtures near the configured value; the same seed gives the same wash-outs; the previous world state's season pinned unchanged; the upgrade identical twice; export and import byte-stable; the forecast never equals the draw in a test that tries; a 20-season soak (champion spread, squad floors, wash-outs per club, no club below the floor); the 21-season browser import within 768 MiB; schema pins in `tests/unit/contracts.test.ts` and `scoring-fixtures.test.ts`.

**Risks.** Projections that assume two innings; a wash-out at a user fixture while a match is pending (`SAVE_ALREADY_EXISTS` and pending-match rules, `docs/HANDOVER.md` "Traps"); bundle limits with tens of bytes left after each stage, so a measured raise is likely; seeded weather landing unevenly on clubs in a short season, which a ground-based rate (Q3 c) would make worse.
