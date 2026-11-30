# ADR 037: Gameplay model for management careers and their seasons (rollout step 3)

## Status

Proposed in two pull requests, 30 November 2026. Owner decision of 29 November 2026 ("switch on the calibrated model for new games", then the approved rollout order: aggression balance, rollout step 2, careers and seasons, and "complete following your advice"). See [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), "Rollout", and [ADR 035](ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md) for step 2.

- **Slice 1** (branch `stage-c/rollout-careers`): the versioned formats and the simulation path, with no player entry point. New careers still start on world state V6 and `synthetic-alpha-01`. Fixtures written by main at `193ec53` prove that existing careers load, carry on and export exactly as before.
- **Slice 2** (branch `stage-c/rollout-careers-2`, based on slice 1): new careers start on the gameplay model, their own fixtures are played on the match screen on it, and the career screens name the engine. See "Slice 2" below.

## Decision

A new management career plays every T20 fixture of every season on one gameplay model (`GAMEPLAY_T20_MODEL_ID`, `calibrated-t20-03`): the fixtures the player plays on the match screen and the computer-run (off-screen) fixtures alike. The season records the model, so one season uses one model throughout, and the next season keeps it.

An existing career stays on `synthetic-alpha-01` for ever: its seasons, saves, archives, digests, statistics and replays are unchanged byte for byte. A career never switches model mid-season.

**Opt-in at a season boundary: no** (default of this change). A world state V6 career rolls over into V6, and a V5 career into V6, exactly as before. Owner decision, 30 November 2026: no opt-in for existing careers for now; revisit after the playtests (docs/pavilion/HUMAN_EVALUATION_PLAN.md). It would need new versions: a V7 world holds only archives on its own model (see "Read rules"), so a career that changed model would hold both, and the finished-season record does not name a model.

Tournaments, tours, auctions, rain matches, one-day and red-ball matches and imported-roster matches are not changed by this decision. An imported-roster match keeps `LC_T20_ROSTER_SETUP_V2`, which is `synthetic-alpha-01`.

## How the model reaches every fixture

New careers are lifecycle careers: their seasons are lifecycle season states and their matches run on the roster T20 engine with the season's roster pack (`createRosterT20Session`). The roster engine previously pinned `synthetic-alpha-01`. It now takes an optional gameplay model:

- without one, the set-up is `LC_T20_ROSTER_SETUP_V2` and the execution manifest `LC_T20_MATCH_ROSTER_V2`, exactly as before (same fields, same hashes);
- with one (a registered model with `gameplay: true` other than `synthetic-alpha-01`, checked against the registry by id and hash), the set-up is `LC_T20_ROSTER_SETUP_V3`, `versions.model` and `versions.modelHash` name the model, and the manifest is `LC_T20_MATCH_ROSTER_V3`. The frozen engine already generates each delivery with the model a set-up records, so nothing in the engine, generator, random stream, rules or probability packs changes.

A saved or archived roster match is rebuilt with the model its own set-up or archive records (`rosterSetupGameplayModel`), so a match never changes model.

Computer-run fixtures of a gameplay-model season use career fixture policy V2 unchanged (`LC_SEASON_XI_BASELINE_V2`, `LC_FIXTURE_CAPTAIN_V2`; [design](../pavilion/CAREER_FIXTURE_POLICY_V2.md)) on the season's model (`simulateRosterOffscreenFixtureV4`). No new selection or captain policy is introduced: both use only skills, condition and the public innings state.

## Persisted formats

Every record on the career path, whether it pins the model, and what changed.

| Record | Old versions (unchanged, still read and written for old careers) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Lifecycle season state | `LC_T20_LIFECYCLE_SEASON_STATE_V1` (policy V1), `..._V2` (policy V2) | `LC_T20_LIFECYCLE_SEASON_STATE_V3`: V2's fields plus `modelId`, `modelHash` | the seasons of a world state V7 | sealing and validation require a registered gameplay model other than `synthetic-alpha-01` with its own hash; V1 and V2 carry no model and mean `synthetic-alpha-01` |
| Persistent world state | `LC_PERSISTENT_WORLD_STATE_V1` to `V6` | `LC_PERSISTENT_WORLD_STATE_V7`: V6's shape, hashing and by-reference storage of finished seasons; its current season must be a lifecycle season state V3 | new gameplay-model careers only | V7 refuses a V1 or V2 season; V6 refuses a V3 season (schemas unchanged). A V7 career rolls over into V7 with the same model; no earlier world becomes V7 |
| IndexedDB save schema (repository tier) | `LC_PERSISTENT_WORLD_SAVE_V1` to `V6` and their `_PRESENTATION` forms | `LC_PERSISTENT_WORLD_SAVE_V7`, `LC_PERSISTENT_WORLD_SAVE_V7_PRESENTATION`, tier 7 | a V7 state | a save never moves to a lower tier (unchanged rule) |
| Stored checkpoint payload | V5 and V6 stored forms | V7 stored form (`PersistentWorldStateV7StoredSchema`): finished seasons as references to `COMPLETED_SEASON_RECORD_V1` rows, as V5 and V6 | a V7 state | rebuilt from the rows, each checked against its reference |
| Completed career match archive (rows `CAREER_MATCH_EVENTS_V1` and its gzip scope; `match-events.ndjson` in exports) | `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V1` (frozen world), `..._V2_LIFECYCLE` | `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL`: V2's fields plus `modelId`, `modelHash` | every fixture of a lifecycle season state V3 | replayed on the model it records. A V7 world holds only V3 archives naming its own season's model; every earlier world refuses a V3 archive (`assertArchiveModelMatchesWorld`, on commit, load and import). The row layout is unchanged |
| Portable career export (`.lcxxvi`) | `LC_PERSISTENT_WORLD_PORTABLE_V1` to `V7_WORLD_V6` | `LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7`: the V7 export's layout with a V7 save schema and the full V7 state in `game.json` | an export of a V7 career | the V8 reader accepts only world state V7; the V7 reader refuses V8, and V8 refuses V7 |
| Roster off-screen fixture outcome (not stored; it produces the season completion) | `LC_T20_ROSTER_OFFSCREEN_FIXTURE_V2`, `..._V3` | `LC_T20_ROSTER_OFFSCREEN_FIXTURE_V4` (policy `LC_T20_ROSTER_OFFSCREEN_POLICY_V4`): V3's fields plus `modelId`, `modelHash` and a V3 engine manifest | computer-run fixtures of a season state V3 | its manifest's model hash must equal its own |
| Roster match set-up and manifest (inside sessions, saves and replays) | `LC_T20_ROSTER_SETUP_V2`, `LC_T20_MATCH_ROSTER_V2` | `LC_T20_ROSTER_SETUP_V3`, `LC_T20_MATCH_ROSTER_V3` | matches of a season state V3 | rebuilt on the recorded model |

Not changed, with the reason:

- **Season match completion** (`LC_T20_SEASON_MATCH_COMPLETION_V1`, roster `..._V2`): selected teams, scorecard and source hashes only. The season that holds it names the model, and its `sourceCompletionSha256` is the V4 outcome's hash.
- **Completed season record** (`LC_COMPLETED_SEASON_RECORD_V1`): its `finalSeasonStateSha256` binds the closed season state, which in a V7 world is a season state V3 naming the model. A V7 world never changes model, so its finished seasons share the model of its current season. [Inference] If an opt-in at a season boundary were ever approved, a record naming its model (V2) would be needed.
- **Match digest** (`LC_CAREER_MATCH_DIGEST_V1`): ground, crease order and fielding credits, derived from events. Model-agnostic.
- **Career projection, statistics, awards, stories and season review**: derived from completions, scorecards and digests, which are the same kind of facts on either model. Their rules do not read a model.
- **Lifecycle state, squad economy, roster packs**: no model.
- **Frozen-world season states** (`LC_T20_SEASON_STATE_V1`, `V2`) and **single-season saves** (`LC_SEASON_SAVE_V1`, `V2`): no new career is created on them in the game (a finished single season copied into a multi-season world becomes world state V6 and keeps `synthetic-alpha-01`). They are not changed.
- **Fixture policies** `LC_FIXTURE_CAPTAIN_V1` and `V2`, `LC_SEASON_XI_BASELINE_V1` and `V2`: unchanged and model-agnostic; a season state V3 uses V2.
- **Generated JSON Schemas**: 14 new, none modified. The existing `AnyLifecycleSeasonState...` and `AnyActivePersistentSeasonStateSchema` unions are kept as they were (V1 and V2); code that handles every version reads the new `Every...` unions.

## Compatibility

- Existing careers: `tests/fixtures/rollout-careers/` holds a world state V6 career and a world state V5 career exported by main at `193ec53` at season start and after three managed rounds, the V6 career's stored checkpoint, and what that build produced when it imported the exports and carried on (`expected.json`). `tests/unit/rollout-careers-compat.test.ts` imports them on this build, carries on fixture by fixture to the same state, season and completion hashes, the same next match-day launch and the same archive replay, and exports them again as the same version (V7 and V6) with the same state and archives.
- **No rollback** for new careers: a build from before this change refuses a world state V7 save and a V8 export. Old careers are unaffected.
- A V7 save cannot be opened by an older build; the save is kept, as for any unreadable save.

## Slice 2

- `createCareer` defaults to world state V7 with `NEW_CAREER_GAMEPLAY_MODEL` (`calibrated-t20-03`). V3 to V6 stay selectable for tests and internal callers. A finished single season copied into a multi-season world stays world state V6 (an existing career).
- **Career match launch** `LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL`: V4's fields plus `modelId` and `modelHash`, issued only for a lifecycle season state V3. V1 to V4 are unchanged. It is also what the durable managed match binding (`LC_MANAGED_MATCH_BINDING_V1`, unchanged; the launch inside it is opaque to persistence and validated by the application) stores for such a fixture. The match controller builds the match as a roster set-up V3 on the launch's model; the worker and `regenerateManagedResult` refuse to bind a saved match on a different model, and the service refuses a result whose match is not on its season's model (both directions).
- **IndexedDB match saves** (`LC_SAVE_*`): no new version, as for rollout step 2 (ADR 035). The save layout does not pin a model; the session records its own set-up, and roster saves now also accept `LC_T20_ROSTER_SETUP_V3`, which is rebuilt on its recorded model. [Inference] A build from before this change cannot resume such a save; it reports the load error and keeps the save.
- **Single-match export** (`.lcxxvi`, "Export current") of a gameplay-model career fixture: new match archive version `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL`. It is the roster layout of `LC_ARCHIVE_V3_ROSTER` (`roster-pack.json`, roster save schema), with `delegation.json` optional (listed when present) and never a super over. Its pins name the match's own model and hash and the engine `LC_T20_MATCH_ROSTER_V3`. Read rule: V7 holds only a roster set-up V3 match, and the V3 and V4 roster archives only set-up V2 matches (unchanged). The worker accepts V7 with the gameplay models' roster pins. Older builds refuse V7 (`ARCHIVE_VERSION_UNSUPPORTED`).
- **Projections**: the match view reports the session's model, so the likely total, the win chance and the post-match analysis V2 read the tables and notes of `calibrated-t20-03` (C8, C8B). The archived post-match analysis reopened from the fixture list now quotes the note measured on the match's own engine; a `synthetic-alpha-01` fixture keeps its words exactly. Match moments, awards, stories, season review and statistics are derived from events, scorecards and completions with no model-specific rule, so they are unchanged.
- **Labels**: the career Settings screen and the model disclosure name the engine, for example "calibrated 2026 (calibrated-t20-03)"; an old career still reads `SYNTHETIC_ALPHA`.

## Slice 1 limits (removed by slice 2)

- No player entry point: `createCareer` still defaults to world state V6. A V7 career is created only by passing `worldStateVersion: LC_PERSISTENT_WORLD_STATE_V7` (tests).
- The service refuses to launch a V7 career's own fixture on the match screen (`prepareUserMatch`), and refuses a managed match result whose model differs from its season's.

## Consequences

- One career season plays every fixture on one model; old careers replay and continue unchanged.
- The career archives and exports of a gameplay-model career cannot be read by older builds.
- No engine, generator, probability pack, random stream or model outcome changed; `npm run corpus:node` replays unchanged.
