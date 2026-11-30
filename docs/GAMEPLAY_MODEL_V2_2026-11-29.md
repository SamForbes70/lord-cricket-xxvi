# Gameplay model V2: calibrated-t20-01 for new T20 games, 29 November 2026

Status: foundation built (pull request #196); aggression balance fixed (pull request #197, `calibrated-t20-03`); rollout step 2 built on branch `stage-c/rollout-quick-match`: new standalone T20 exhibitions, their super overs, and the six T20 scenario challenges use `calibrated-t20-03`. Rollout step 3 (careers and seasons): new management careers play every T20 fixture on `calibrated-t20-03` (slices 1 and 2, ADR 037). Rollout step 5, slice 1 (pull request #207, ADR 038): new T20 tournaments, tours and auctioned tournaments play every match on `calibrated-t20-03`. Slice 2 (branch `stage-c/rollout-rain`, ADR 039): new T20 rain and player-review exhibitions too. Existing careers, tournaments and rain matches, one-day matches, imported rosters and every other path stay on synthetic-alpha-01. See "Rollout" below.

## Owner decision

On 29 November 2026 the owner instructed: "switch on the calibrated model for new games", and later: "proceed and complete this bit using your best judgement and my full permission". This record is that instruction carried out as far as the repository rules allow. It reverses the 25 November 2026 Stage C decision (option A) that no game set-up, career, save or default may select `calibrated-t20-01`. It does not mark any measurement gate as passed.

## What changed

- A new persisted version identifier, `LC_T20_SETUP_V2` (`T20MatchSetupRequestV2Schema`, `AnyT20MatchSetupRequestSchema` in `packages/contracts/src/world.ts`). Its shape is V1's. A V2 request names a registered gameplay model in `setup.modelId` and `modelHash`.
- `validateT20MatchSetup` accepts V1 and V2. V1 behaves exactly as before (synthetic-alpha-01, checked against the world manifest). V2 looks the model up in the registry and requires `gameplay: true` and a model other than synthetic-alpha-01.
- `MODEL_REGISTRY["calibrated-t20-01"].gameplay` is now `true`. `GAMEPLAY_T20_MODEL_ID` and `GAMEPLAY_T20_MODEL_HASH` name the model that new T20 games use. `calibrated-t20-02` stays research only.
- Update, C7 (aggression balance, `docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md`): `GAMEPLAY_T20_MODEL_ID` and `GAMEPLAY_T20_MODEL_HASH` now name `calibrated-t20-03`, which is `calibrated-t20-01` with one added delivery term so that permanent maximum aggression loses. `calibrated-t20-01` stays a registered gameplay model, unchanged.
- `rehydrateT20Session` rebuilds a V1 request for a save that records synthetic-alpha-01 and a V2 request for a save that records a gameplay model.
- Tests: `tests/unit/t20-gameplay-model-v2.test.ts` (new). Two Stage C registry tests were updated because they asserted the old decision.
- Two generated schemas added: `AnyT20MatchSetupRequestSchema.json`, `T20MatchSetupRequestV2Schema.json`.

## What did not change

- The frozen scoring kernel, engines, generator, random stream and probability tables. The only edits to `t20-match.ts` and `world-setup.ts` are the request-version handling above.
- Every V1 request, save, archive and corpus fixture. The frozen 100-case corpus replays unchanged.
- The pack manifests of `calibrated-t20-01` (skill V5, delivery V2, tactics V1). They still say `RESEARCH_ONLY` and `gameplayIntegrationPermitted: false`. They are hash-pinned, and the measured evidence is recorded against those hashes, so editing them would change the model hash and orphan the evidence. The registry's `gameplay` flag carries the approval instead.
- ODI and red-ball matches. There is no calibrated model for them; they stay on synthetic-alpha-01.
- The persisted literals `modelStatus: "SYNTHETIC_ALPHA"` and the world manifest's `modelId`. They describe the frozen world file, not the match model.

## Compatibility

- A V2 set-up builds exactly the same frozen set-up that `validateT20ResearchMatchSetup` builds for the same request (tested), so existing research evidence applies to the gameplay path.
- Old saves and archives keep V1 and synthetic-alpha-01 for ever.
- A save or archive that records the calibrated model cannot be read by a build from before this change. That is the cost of a new version identifier.

## Evidence status (from the repository's own records; not re-measured here)

From `docs/pavilion/BATTING_POLICY_V3.md` section 5 and the captain V6 records:

- The calibrated model passes 6 of 8 adjusted gates on the whole calibration split (8 of 8 on the fit period, 6 of 8 on the selection period). The final holdout is unread.
- Tactics have much stronger effect than on the live model (for example, weakest eleven loses 85.8% against 56.0%; a two-slip field changes the result 65.1% against 56.1%).
- Correction (29 November 2026): an earlier version of this page said that slog-always wins 92.4% against the calibrated model's default. That misread the table. In `docs/pavilion/BATTING_POLICY_V3.md` section 5 (tactical validation, `calibrated-t20-01`, captain V6, 200 matches each), every percentage is the **good side's** (the captain's) share of decided matches:
  - "Aggression 0 every ball" (blocking): the captain wins 92.4% (87.8 to 95.3). Blocking loses heavily, which is the right direction.
  - "Aggression 4 every ball" (slogging every ball): the captain wins only 45.4% (38.6 to 52.4), with a run difference of -1.9 (-7.4 to 3.6) an innings. The interval includes 50%, so permanent maximum aggression is not shown to be worse than the captain.
  - So at 200 matches slog-always has no measurable cost against sensible captaincy, where real T20 says it should lose. At 1,000 matches (`docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md` section 5b) it is worse than that: the captain wins only 43.5% (40.4 to 46.6), so on `calibrated-t20-01` permanent maximum aggression measurably beats the captain.
  - The fix is `calibrated-t20-03` (C7, same record), under which the captain wins 57.8% (50.7 to 64.6) at 200 matches and 54.3% (51.2 to 57.4) at 1,000.

## Rollout

1. This pull request: the versioned foundation. No player-facing behaviour changes.
2. Done on branch `stage-c/rollout-quick-match` (decision record: `docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md`). New standalone T20 matches started from the match screen use `calibrated-t20-03` through an `LC_T20_SETUP_V2` request: Quick match, Guided first match, a custom T20 exhibition (with or without an edited world copy), and all six T20 scenario challenges (now `LC_SCENARIO_CHALLENGE_V2`, on new seeds that keep each original's runs needed, balls left and wickets in hand as closely as the search allowed; the two tied ones still finish level under the autopilot). Level at the death needs 10 from 12 with 2 in hand (original 12), and Six to defend became Ten to defend (10 from 18 with 5 in hand; original 6).
   - Stay on synthetic-alpha-01 (V1): careers and seasons, tournaments, tours and auctions, rain matches, imported-roster matches (their own roster setup pins synthetic-alpha-01, so they would need a new roster setup version), and one-day and red-ball matches.
   - Super overs (decision of 29 November 2026 on pull request #198): a tied calibrated T20 match plays its super overs on calibrated-t20-03. The super-over engine now generates with the tied match's own model, which for a synthetic-alpha-01 match is exactly the request it always built; the super overs of a calibrated match are recorded as `LC_T20_SUPER_OVER_RECORD_V2`, which names the model. V1 records replay unchanged.
   - Existing saves and exports resume on the model they recorded; a match never changes model.
   - Persisted formats: match exports of a calibrated match are `LC_ARCHIVE_V6_GAMEPLAY_MODEL` (V1 to V5 unchanged and still read); V6 can carry a V2 super-over record; match diagnostics of a calibrated match are `LC_MATCH_DIAGNOSTIC_V2`. IndexedDB match saves did not need a new version: the session records its model, and the save layout never pinned one. A build from before this change refuses a V6 export.
   - Labels: the exhibition set-up screen, the scenario cards, the match diagnostic preview, the scorecard export and the About panel name the engine, for example "calibrated 2026 (calibrated-t20-03)".
3. Careers and seasons (decision record: `docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md`). A season uses one model for human-played and computer-run fixtures alike, and an existing career stays on synthetic-alpha-01 for ever (no opt-in at a season boundary; a possible later owner decision).
   - Slice 1, branch `stage-c/rollout-careers`: the versioned formats and simulation path, with no player entry point. Lifecycle season state V3 names the model; world state V7 holds it (rolls over into V7 with the same model); save schemas V7; export V8 (`LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7`); lifecycle match archive V3 names the model and replays on it; roster match set-up V3 and manifest V3 carry the model into the roster engine; computer-run fixtures are roster off-screen fixtures V4 under career fixture policy V2. Every older version is unchanged and still written for old careers; fixtures written by main at `193ec53` (a V6 and a V5 career, season start and mid-season, and a stored checkpoint) import, carry on and export again with the same hashes. New careers still start on world state V6.
   - Slice 2, branch `stage-c/rollout-careers-2` (based on slice 1): new careers start on world state V7 with calibrated-t20-03; the player's own fixture is launched as `LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL` and played on the match screen as a roster set-up V3 match on the season's model, so the likely total, win chance and post-match notes read that model's tables (C8 pattern); a result on another model is refused; the career's Settings screen and model disclosure name the engine, and the archived post-match notes quote the measurement made on the match's own engine. A career copied from a finished single season stays V6.
   - Projections (Stage C slice C8, `docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md`): the likely total, the experimental win chance and the post-match notes of a calibrated match now read measurements made on `calibrated-t20-03`; `synthetic-alpha-01` matches read exactly what they read before. Scenario difficulty was measured on both models. Follow-up C8B (same record, section 10): the six calibrated T20 labels now follow the measured win rate (ADR 036; the Death-overs chase and Level at the death became STANDARD, which starts their personal bests afresh), and a calibrated match's likely total reads a table measured with the computer captain batting (`LC_T20_EXPECTATION_TABLE_C03_CAPTAIN_V1`); the win chance keeps `LC_T20_EXPECTATION_TABLE_C03_V1`.
4. Give permanent maximum aggression a measurable cost (owner order of 29 November 2026: before quick match and scenarios use the calibrated model; see `docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md`).
5. Tournaments, rain matches and imported rosters, one slice and pull request each (owner: "start the next step after careers", "merge those PRs once green", "go with your recommendations for the rest").
   - Slice 1, pull request #207 (branch `stage-c/rollout-tournaments`) (decision record: `docs/decisions/ADR-038-GAMEPLAY-MODEL-TOURNAMENTS.md`): a new T20 tournament, tour or auctioned tournament records `calibrated-t20-03` in its run (`LC_TOURNAMENT_RUN_V2`, V1's fields plus `modelId` and `modelHash`) and plays every match on it, the ones the player plays and the ones the computer simulates; a tied semi-final or final between the world's clubs plays its super overs on it. A one-day run stays `LC_TOURNAMENT_RUN_V1` on synthetic-alpha-01. A tournament never changes model: an existing run stays V1 on synthetic-alpha-01 for ever and is written back byte for byte. Matches between generated squads (tours and auctions) still have no super over; a tied knockout goes to the higher-placed side. A played calibrated fixture exports as the existing `LC_ARCHIVE_V6_GAMEPLAY_MODEL` (clubs) or `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL` (tour or auction); no new match format. Fixtures written by main at `c3371dc` (five runs part-way through, with a user tournament, a tour, an auction and two played-match exports) continue, record and re-export identically (`tests/fixtures/rollout-tournaments/`). Each tournament's page names its engine.
   - Slice 2, branch `stage-c/rollout-rain` (decision record: `docs/decisions/ADR-039-GAMEPLAY-MODEL-RAIN.md`): a new T20 exhibition on the Rain and player reviews screen (rain, reviews or both) is played on `calibrated-t20-03` and stored as `LC_EXTRA_RULES_RECORD_V2` (V1's fields plus `modelId` and `modelHash`). The rain engine generates each ball with its setup's model, which for every existing match is exactly the request it always built. One-day rain matches stay on synthetic-alpha-01 with the V1 records, and an existing match stays on its V1 record for ever. Matches written by main at `c3371dc` (four, part-way through) finish identically (`tests/fixtures/rollout-rain/`).
   - Slice 3: imported-roster T20 matches. Not started on this branch.

## Verification record

See the pull request description for exact commands, exit codes and revisions.
