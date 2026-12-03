# ADR 046: New one-day tournaments, tours and auctions on `calibrated-odi-01` with the one-day autopilot V2

## Status

Proposed in the pull request from branch `stage-d/odi-tournament-rollout`, 3 December 2026. This is the second one-day rollout step (D1_ODI_CALIBRATION.md section 7, item 8), after [ADR 045](ADR-045-GAMEPLAY-MODEL-ONE-DAY.md). Owner decisions of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2: one format at a time, new matches only) and 3 December 2026 ([record](OWNER_DECISIONS_2026-12-03.md), section 4: the one-day autopilot V2 is switched on only together with calibrated-odi-01) apply. No model term, engine rule, draw, LUT or random stream changes.

## Decision

**Which runs.** A new one-day tournament (curated or user-authored), a new one-day tour and a new auctioned one-day tournament are stored as `LC_TOURNAMENT_RUN_V3`, which names `calibrated-odi-01`, its hash and the one-day fixture autopilot `LC_ODI_FIXTURE_CAPTAIN_V2`. Every match of such a run is played on calibrated-odi-01:

- a computer-run fixture is simulated with autopilot V2 for both sides (`odiFixtureAutopilotStepV2`), between the world's clubs through the one-day controller and on a tour's or auction's generated roster through the roster one-day session;
- the player's own fixture starts on the match screen on the run's model (`TOURNAMENT_START` carries it, and the one-day controller refuses any other model or an edited world for a tournament fixture). The side the computer runs there is the tactical captain, unchanged: its fallback stays V1 (D1_ODI_AUTOPILOT_V2.md, Part C, item 6), as for one-day exhibitions.

The Tournaments screen says "a new one-day one plays every match on calibrated one-day 2026 (calibrated-odi-01), its computer-run matches with the one-day autopilot", and a V3 run shows "Match engine: calibrated one-day 2026 (calibrated-odi-01)."

**Model and autopilot come together.** The tournament runner refuses a one-day model without autopilot V2, autopilot V2 without the one-day model, autopilot V2 on a T20 run, and the one-day model on a T20 run (`TOURNAMENT_MODEL_UNSUPPORTED`, `TOURNAMENT_AUTOPILOT_UNSUPPORTED`). A T20 run never sees either.

**Roster one-day matches on the model.** A tour's or auction's fixture is a roster one-day match. On a V3 run it is frozen as `LC_ODI_ROSTER_SETUP_V3`, with the execution manifest engine `LC_ODI_MATCH_ROSTER_V3`, and records the model in `versions.model` and `versions.modelHash`. `LC_ODI_ROSTER_SETUP_V2` keeps meaning synthetic-alpha-01. A V3 roster set-up accepts only a registered one-day gameplay model (`LC_ROSTER_ODI_MODEL_NOT_ONE_DAY_GAMEPLAY`). Rehydrate and replay rebuild a V2 or V3 roster match on the model it records. Imported-roster one-day matches outside tournaments still start as V2 on synthetic-alpha-01.

**Old runs never move.** A `LC_TOURNAMENT_RUN_V1` one-day run keeps synthetic-alpha-01 and the fixture autopilot V1 to its end, and is written back as V1. A run is never rewritten on another version, model or autopilot (`sameTournamentRunModel` also compares the autopilot), and the worker binds a played match to a run only on the run's own model.

## Persisted formats

| Record | Old version (unchanged, still read) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Tournament run (IndexedDB row, `TOURNAMENT_RUNS_V1` scope) | `LC_TOURNAMENT_RUN_V1` (synthetic-alpha-01), `LC_TOURNAMENT_RUN_V2` (a T20 gameplay model) | `LC_TOURNAMENT_RUN_V3` (`TournamentRunV3Schema`: V1's fields plus `modelId: "calibrated-odi-01"`, `modelHash` and `odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2"`; read with `AnyTournamentRunSchema`) | a new one-day tournament, tour or auctioned tournament | V3 must name the one-day gameplay model with its own hash and autopilot V2, all present; V2 still cannot name the one-day model; V1 means synthetic-alpha-01 and autopilot V1 |
| Roster one-day set-up (inside a save and an export) | `LC_ODI_ROSTER_SETUP_V2`, manifest engine `LC_ODI_MATCH_ROSTER_V2` | `LC_ODI_ROSTER_SETUP_V3`, manifest `RosterODIExecutionManifestV3Schema` (engine `LC_ODI_MATCH_ROSTER_V3`) | a tour's or auction's fixture on a V3 run | V3 must record a registered one-day gameplay model; V2 must record synthetic-alpha-01 |
| Match export (`.lcxxvi`) | `LC_ARCHIVE_V1` to `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL` | `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL` | an export of a roster one-day match whose set-up is `LC_ODI_ROSTER_SETUP_V3` | V7's roster layout rules (roster pack required, `delegation.json` optional); the save must be a roster save; pins name the match's own one-day model and hash and engine `LC_ODI_MATCH_ROSTER_V3`. V10 holds only V3 roster one-day matches and `LC_ARCHIVE_V3_ROSTER` only synthetic-alpha-01 ones; a V3 match relabelled as V3_ROSTER, or a V2 match as V10, is refused (`ARCHIVE_MODEL_VERSION_MISMATCH`) |

Not changed, with the reason:

- **Club one-day exports from a V3 run** use the existing `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL`: the match is an `LC_ODI_SETUP_V2` match exactly like a calibrated exhibition, so V9's read rule already covers it.
- **User tournament, tour and auction records** (`USER_COMPETITIONS_V1`, `USER_TOURS_V1`, `TOURNAMENT_AUCTIONS_V1`): they describe the competition and the squads, not the engine. The engine is named once, on the run.
- **IndexedDB match saves** (`LC_SAVE_V1` to `LC_SAVE_V4_DELEGATION`): the session records its model in `setup.versions.model`; the roster save schema's set-up list now also accepts `LC_ODI_ROSTER_SETUP_V3`, as ADR 037 did for the T20 roster set-up V3. A save of an older build has no V3 set-up, so every stored save reads as before.
- **Tournament result rows** inside a run: same shape; the result of a V3 match is recorded only on a V3 run (`TOURNAMENT_MATCH_MODEL_MISMATCH` otherwise).
- **Page and worker messages** (`TOURNAMENT_START.model` now also accepts calibrated-odi-01, and the tournament worker request carries `odiAutopilot`): not persisted.
- **Projections**: a one-day match shows only the rate-based "On course for N at this rate" and the rate-based pressure label, which read no model table. The likely-total and win-chance tables are T20 only, so nothing needs measuring.
- **The tactical captain's fallback** stays V1 (Part C, item 6). Only computer-run fixtures use autopilot V2.
- **Generated JSON Schemas**: two new (`TournamentRunV3Schema.json`, `RosterODIExecutionManifestV3Schema.json`); `AnyTournamentRunSchema.json` gains the V3 branch. 458 in all.

## Compatibility

- **Existing models and autopilots are byte-identical.** Against main at `2e2b98e`: `npm run corpus:node` writes the same 300 event, scorecard and chain files (the oracle and summary differ only in `elapsedMs`); the one-day identity corpus (`scripts/stage-d/d1-odi-identity.ts`, 300 matches with autopilot V1, autopilot V2 and the tactical captain) gives the same rows, SHA-256 `718e6fa9...`, as ADR 045 recorded; `vectors:check`, `probability:check`, `generator:check`, `fixtures:audit`, `fixtures:engine` and `odi:rules` pass unchanged.
- **Old one-day runs.** `tests/fixtures/odi-tournaments/main-2e2b98e/` holds three V1 one-day runs part-way through (a curated club series, a tour and an auctioned tournament) with their user tournament, tour and auction rows, and part-way exports of the next player-played match of the series (`LC_ARCHIVE_V1`) and the tour (`LC_ARCHIVE_V3_ROSTER`), all written by main at `2e2b98e` (`scripts/stage-d/odi-tournament-fixtures-from-main.ts`). Every row reads and is stored back byte for byte, the exports re-export to the same bytes and finish as main finished them, and each run reaches main's results, tables, champion and final stored row (`tests/unit/rollout-odi-tournaments-compat.test.ts`; in a browser, `tests/ui/rollout-odi-tournaments.spec.ts`).
- **No rollback** for new V3 runs: a build from before this change refuses an `LC_TOURNAMENT_RUN_V3` row, an `LC_ODI_ROSTER_SETUP_V3` save and an `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL` file. Old runs and matches are unaffected.

## Consequences

- New one-day tournaments, tours and auctions are on calibrated-odi-01, their computer-run matches with autopilot V2. The model's measured misses stay as listed in ADR 045 and D1_ODI_CALIBRATION.md section 7; no criterion is marked passed.
- A tied one-day knockout on a V3 run plays its super overs on the run's model through the same code as a calibrated one-day exhibition (ADR 045). No test in this change plays a tied one-day knockout on the model; that path is covered only by the exhibition tests of ADR 045.
- One-day rain and player-review exhibitions, imported-roster one-day matches outside tournaments, one-day scenarios, red-ball matches and careers keep synthetic-alpha-01 until their own steps.
