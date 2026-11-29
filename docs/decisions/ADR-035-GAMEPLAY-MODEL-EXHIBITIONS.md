# ADR 035: Gameplay model for standalone T20 exhibitions and scenarios (rollout step 2)

## Status

Proposed in the pull request from branch `stage-c/rollout-quick-match`, 29 November 2026. Owner decision of 29 November 2026 ("switch on the calibrated model for new games", then the approved order: aggression balance, rollout step 2, careers and seasons). See [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), "Rollout".

## Decision

A new standalone T20 match started from the match screen names the gameplay model (`GAMEPLAY_T20_MODEL_ID`, `calibrated-t20-03`) and is set up through an `LC_T20_SETUP_V2` request. That covers Quick match, Guided first match, a custom T20 exhibition (with or without an edited world copy) and all six T20 scenario challenges. The `START` message carries an optional `model` field; without it a start is `LC_T20_SETUP_V1` on `synthetic-alpha-01`, exactly as before. The controller refuses the field with a career fixture or an imported roster, and the one-day and red-ball controllers refuse it outright.

Everything else stays on `synthetic-alpha-01`: careers and seasons (their fixtures, off-screen results, archives and digests), tournaments, tours and auctions (`TOURNAMENT_START` never names a model), rain matches (their own engine), imported-roster matches (their own `LC_T20_ROSTER_SETUP_V2` setup, which pins `synthetic-alpha-01`), and one-day and red-ball matches.

A match never changes model. A save, import or recovery rebuilds the match from the model its own setup records (`rehydrateT20Session`), so a `synthetic-alpha-01` match stays on it when resumed, and a calibrated match stays calibrated.

Super overs (decision of 29 November 2026 on pull request #198: do not ship T20 exhibitions without super overs): a tied T20 match plays its super overs on its own model. The super-over engine reads the model and hash from the tied match's setup instead of naming `synthetic-alpha-01`; for a `synthetic-alpha-01` match that is exactly the generator request it always built, and the super-over state gains a `gameplayModel` field only for another model, so every existing state hash and `LC_T20_SUPER_OVER_RECORD_V1` replays unchanged (checked against an export written by main at `47f0a9b`). The super overs of a calibrated match are recorded as `LC_T20_SUPER_OVER_RECORD_V2`, which names the model and hash; a record and a match of different models are refused by the engine and by the archive reader.

## Persisted formats

| Record | Old version (unchanged, still read) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Match export (`.lcxxvi`) | `LC_ARCHIVE_V1` to `LC_ARCHIVE_V5_SUPER_OVER` | `LC_ARCHIVE_V6_GAMEPLAY_MODEL` | an export of a standalone T20 match whose setup records a gameplay model other than `synthetic-alpha-01` | V6 must carry such a match, with pins naming that match's model and hash (`GAMEPLAY_ARCHIVE_PINS`); V1 to V5 must carry a `synthetic-alpha-01` match with `synthetic-alpha-01` pins. V6 layout: V1's, or V2's with `world-copy.json` when `saveSchema` is `LC_SAVE_V2_PRESENTATION`; `delegation.json` and `super-over.json` each optional (listed when present), the latter always an `LC_T20_SUPER_OVER_RECORD_V2`; never a roster pack. V6 is defined this way from its first release (it was never merged without super overs). V5 must carry a V1 record. |
| Super-over record (IndexedDB row and `super-over.json`) | `LC_T20_SUPER_OVER_RECORD_V1`, `LC_ODI_SUPER_OVER_RECORD_V1` (`SuperOverRecordSchema`, unchanged) | `LC_T20_SUPER_OVER_RECORD_V2` (adds `modelId`, `modelHash`; read with `AnySuperOverRecordSchema`) | the super overs of a calibrated match | V2 must name its match's own model and hash; V1 must belong to a `synthetic-alpha-01` match. Rules are unchanged (`LC_T20_SUPER_OVER_01`) |
| Match diagnostic | `LC_MATCH_DIAGNOSTIC_V1` (`modelStatus: "SYNTHETIC_ALPHA"`) | `LC_MATCH_DIAGNOSTIC_V2` (`model: <id>`, no `modelStatus`) | a match on a gameplay model other than `synthetic-alpha-01` | export only; V1 unchanged for every other match and for no match |
| Scenario challenge | `LC_SCENARIO_CHALLENGE_V1` | `LC_SCENARIO_CHALLENGE_V2` (V1's fields, `format: "T20"`, `modelId`) | all six T20 challenges, now on new seeds found with `scripts/rollout/scenario-seed-search.ts` and, for the two the autopilot finishes tied, `scripts/rollout/tie-seed-search.ts` (Six to defend becomes Ten to defend: 10 from 18 with 5 in hand) | the pack is data; personal bests are keyed by each definition's hash, so V2 challenges start fresh records. The V1 definitions stay resolvable (`RETIRED_SCENARIO_PACK`), so an attempt started before the change shows its own briefing and is scored against its own definition |

Not changed, with the reason:

- **IndexedDB match saves** (`LC_SAVE_V1` to `LC_SAVE_V4_DELEGATION`). The save layout never pinned a model: the session it stores records its model in `setup.versions.model` (`MatchVersionsSchema.model` is an identifier), and `rehydrateT20Session` already rebuilds a V1 or V2 setup from it (pull request #196). No save schema is widened. [Inference] A build from before pull request #196 cannot resume a calibrated save; it reports the load error and keeps the save, as for any unreadable save.
- **The frozen setup** keeps `setupVersion: "LC_T20_SETUP_V1"` and `modelStatus: "SYNTHETIC_ALPHA"` for every model, as pull request #196 recorded: they describe the frozen world file, and changing them would change the setup hash of every match.
- **Scenario record ledger** (`LC_SCENARIO_RECORD_LEDGER_V1`): it stores challenge ids and hashes, not models.
- **Career, season and world-state records, completed-match archives and match digests**: not touched. A calibrated model in a career needs a season state V3 and the versions that carry it (rollout step 3).
- **Scorecard CSV**: not a versioned format; its "Model" cell now names the model the match records. A `synthetic-alpha-01` match keeps the original wording.

## Consequences

- A build from before this change refuses an `LC_ARCHIVE_V6_GAMEPLAY_MODEL` file (`ARCHIVE_VERSION_UNSUPPORTED`, checked against main at `47f0a9b`). That is accepted.
- Old exports load exactly as before; `tests/fixtures/rollout-step2/` holds two written by main at `47f0a9b` (V1 and V2 presentation), checked by `tests/unit/rollout-step2-quick-match.test.ts`.
- A tied calibrated T20 exhibition plays its super overs on calibrated-t20-03; older builds cannot read its V2 super-over record or its V6 export.
- No engine, generator, probability pack, random stream or model outcome changed.
