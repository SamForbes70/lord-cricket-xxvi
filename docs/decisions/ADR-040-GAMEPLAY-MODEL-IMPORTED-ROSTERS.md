# ADR 040: Gameplay model for imported-roster T20 exhibitions (rollout step 5, slice 3)

## Status

Proposed in the pull request from branch `stage-c/rollout-rosters`, 30 November 2026. Owner decision of 29 November 2026 ("switch on the calibrated model for new games"), the approved rollout order, and later "start the next step after careers" and "go with your recommendations for the rest". See [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), "Rollout", [ADR 035](ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md) and [ADR 037](ADR-037-GAMEPLAY-MODEL-CAREERS.md). Slices 1 (tournaments, ADR 038) and 2 (rain and reviews, ADR 039) are their own pull requests.

## Decision

A new T20 exhibition played with an imported roster (Exhibition screen, "Import roster", then "Confirm XIs and start") is played on the gameplay model (`GAMEPLAY_T20_MODEL_ID`, `calibrated-t20-03`), as every other new standalone T20 exhibition already is. One-day and red-ball imported-roster matches stay on `synthetic-alpha-01` (there is no calibrated model for them), and every existing imported-roster match stays on the model its own set-up records.

## How

ADR 035 made the `START` message's optional `model` field the way a standalone T20 exhibition names the gameplay model, and refused it with an imported roster because the roster engine then pinned `synthetic-alpha-01`. ADR 037 gave the roster engine an optional gameplay model (`createRosterT20Session(pack, request, model)`: roster set-up `LC_T20_ROSTER_SETUP_V3` and manifest `LC_T20_MATCH_ROSTER_V3`, checked against the registry) for career fixtures. This change only joins the two:

- The match screen sends `model` for every new T20 exhibition, imported roster or not, and the set-up screen names that engine before the match starts.
- The T20 match controller accepts `model` with a staged roster (not with a career fixture, and an imported roster still cannot replace a career or edited world) and passes the model to the roster engine. Without `model` the roster `START` is exactly as before (`LC_T20_ROSTER_SETUP_V2` on `synthetic-alpha-01`). The one-day and red-ball controllers still refuse `model`.

Projections: the match view reports the model the set-up records, so the likely total, the win chance and the post-match notes of such a match read the calibrated tables (C8, C8B), as for any calibrated T20 exhibition.

## Persisted formats

No new version is needed; every record this path writes already has a version that names the model.

| Record | Old version (unchanged, still read and written for old matches) | Version written for a new calibrated imported-roster T20 match | Read rule |
| --- | --- | --- | --- |
| Roster match set-up and execution manifest (inside the session, the save and the export) | `LC_T20_ROSTER_SETUP_V2`, `LC_T20_MATCH_ROSTER_V2` | `LC_T20_ROSTER_SETUP_V3`, `LC_T20_MATCH_ROSTER_V3` (ADR 037), naming the model and its hash | rebuilt on the recorded model (`rosterSetupGameplayModel`) |
| IndexedDB match save (`LC_SAVE_*` with the roster pack) | unchanged | unchanged (ADR 035 and 037: the save layout never pinned a model; roster saves already accept set-up V3) | rebuilt on the recorded model |
| Single-match export (`.lcxxvi`, "Export current") | `LC_ARCHIVE_V3_ROSTER`, `LC_ARCHIVE_V4_DELEGATION` with a roster | `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL` (ADR 037): roster layout, delegation optional, never a super over, pins naming the model and `LC_T20_MATCH_ROSTER_V3` | V7 holds only a roster set-up V3 match; V3 and V4 only set-up V2 matches (unchanged); the worker already accepts V7 on import |
| Match diagnostic | `LC_MATCH_DIAGNOSTIC_V1` | `LC_MATCH_DIAGNOSTIC_V2` (ADR 035) for a match on a gameplay model | export only |

Generated JSON Schemas: none added or modified.

## Compatibility

- Existing matches: `tests/fixtures/rollout-rosters/` holds an imported-roster T20 and one-day exhibition exported part-way through by main at `c3371dc` (`LC_ARCHIVE_V3_ROSTER`) and what that build produced when it finished them. `tests/unit/rollout-rosters-compat.test.ts` imports each as the worker does, re-exports it to the same bytes, and finishes it to the same revision, event hash, result and innings on `synthetic-alpha-01`.
- `tests/unit/rollout-step2-quick-match.test.ts` asserted that the controller refused `model` with an imported roster; it now asserts the roster `START` is taken on the model. `tests/ui/roster-import.spec.ts` (play, reload, export, import and replay check of an imported T20 roster) now exercises the calibrated path unchanged.
- **No rollback** for new matches: a build from before ADR 037 refuses the V7 export (`ARCHIVE_VERSION_UNSUPPORTED`) and cannot resume the save. Old matches are unaffected.

## Consequences

- Every new standalone T20 exhibition, with the world's clubs, an edited world copy or an imported roster, is on `calibrated-t20-03`.
- No engine, generator, probability pack, random stream, rule or model outcome changed; `npm run corpus:node` replays unchanged.
