# ADR 038: Gameplay model for tournaments, tours and auctions (rollout step 5)

## Status

Proposed in the pull request from branch `stage-c/rollout-tournaments`, 30 November 2026. Owner decision of 29 November 2026 ("switch on the calibrated model for new games"), the approved rollout order, and later "start the next step after careers" and "go with your recommendations for the rest". See [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), "Rollout", [ADR 035](ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md) (exhibitions) and [ADR 037](ADR-037-GAMEPLAY-MODEL-CAREERS.md) (careers).

## Decision

A new Stage 15 T20 tournament plays every match on one gameplay model (`GAMEPLAY_T20_MODEL_ID`, `calibrated-t20-03`): the matches the player plays on the match screen and the ones the computer simulates alike. That covers the curated T20 competitions, user-made T20 tournaments, T20 tours against a touring XI and auctioned T20 tournaments. The run records the model when it starts, so one tournament uses one model throughout.

An existing tournament stays on `synthetic-alpha-01` for ever: its remaining fixtures, results, tables, champion, stored run and match exports are unchanged byte for byte. A one-day tournament, tour or auction starts on `synthetic-alpha-01` as before (there is no calibrated one-day model).

Unchanged rules, with the reason:

- **No super over between generated squads.** A tied knockout match of a tour or auctioned tournament still goes to the higher-placed side (the known limit). A super over needs the world's own clubs (`superOverEligible` and the super-over engine read the frozen world's squads), so supporting it would widen the super-over record and the roster archive; that is out of scope.
- **The computer's captain and XI.** Simulated tournament matches still field each side's suggested XI with the fixture autopilot (`LC_FIXTURE_CAPTAIN_V1`), as before; only the model changes. Careers use their own fixture policy V2 (ADR 037); tournaments never did, and this change does not add one.

## How the model reaches every match

- **Simulated fixtures.** The Tournaments screen sends the run's model with each request to the tournament worker. The worker's work now lives in `apps/web/src/tournament/simulate-next.ts` (`simulateNextTournamentFixture`), so it is tested without a worker. `checkedTournamentModel` accepts only a registered gameplay model other than `synthetic-alpha-01`, by id and hash, and only for T20. A match between the world's clubs runs through the match controller with the new `tournamentModel` option, which sets the match up as `LC_T20_SETUP_V2` on that model (the same request a calibrated exhibition makes); a match between generated squads (tour or auction) is an `LC_T20_ROSTER_SETUP_V3` match on that model (`createRosterT20Session` with the model, as for a career fixture). Without a model both paths build exactly what they built before.
- **Super overs.** A tied semi-final or final between the world's clubs plays its super overs on the match's own model (the super-over engine already reads it, ADR 035); the player's are recorded as `LC_T20_SUPER_OVER_RECORD_V2`.
- **Played fixtures.** "Play this match yourself" hands the run's model to the match screen in the launch (`TournamentLaunch.model`, session storage only), and `TOURNAMENT_START` carries it to the match worker (`model`, protocol only). The worker checks it, starts the match on it through the same controller option, and refuses to resume a saved fixture on another model.
- **Recording a result.** `tournamentResultFromSession` now also requires the match to be on the run's model (`TOURNAMENT_MATCH_MODEL_MISMATCH`); a V1 run accepts only `synthetic-alpha-01`. The Tournaments screen says "Your saved match was played on a different match engine, so it cannot be recorded." The match worker binds a saved match to a stored run (`findTournamentBinding`) only when the match is on the run's model.
- **Projections.** A tournament match on the match screen reports its own model in the view (`modelId` from its set-up), so the likely total, the win chance and the post-match notes read that model's tables and notes (C8, C8B). Standings, net run rate and knockout progression are computed from results only and have no model rule.

The match controller refuses a `START` that names its own `model` (or a career fixture or edited world) when it was created for a tournament, and the `model` field of an ordinary `START` with an imported roster is still refused: imported-roster matches are the last slice of this step, after rain matches.

## Persisted formats

| Record | Old version (unchanged, still read and written for old tournaments) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Tournament run (IndexedDB row, `projections` store, scope `TOURNAMENT_RUNS_V1`, key the run id) | `LC_TOURNAMENT_RUN_V1` (`TournamentRunSchema`, unchanged) | `LC_TOURNAMENT_RUN_V2` (`TournamentRunV2Schema`): V1's fields plus `modelId` (`calibrated-t20-01` or `calibrated-t20-03`) and `modelHash`; read with `AnyTournamentRunSchema` | every new T20 run, including tours and auctioned runs | V2 must name a registered gameplay model with its own hash (checked by the application before any match is played); V1 means `synthetic-alpha-01`. `saveTournamentRun` refuses to rewrite a run on another version or model (`TOURNAMENT_RUN_STALE`), so a V1 run is written back as V1 for ever, byte for byte |
| Single-match export (`.lcxxvi`) of a played tournament fixture | `LC_ARCHIVE_V1` (clubs), `LC_ARCHIVE_V3_ROSTER` (tour or auction), `LC_ARCHIVE_V5_SUPER_OVER` | no new version: `LC_ARCHIVE_V6_GAMEPLAY_MODEL` (ADR 035) for a calibrated match between clubs, with its V2 super-over record when tied; `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL` (ADR 037) for a calibrated generated-roster match | the fixtures of a V2 run | the existing rules: V6 holds a set-up V2 match, V7 a roster set-up V3 match; their pins name the model |
| Super-over record | `LC_T20_SUPER_OVER_RECORD_V1` | no new version: `LC_T20_SUPER_OVER_RECORD_V2` (ADR 035) | a tied knockout match of a V2 run between clubs | unchanged |
| IndexedDB match save of a played fixture | `LC_SAVE_*` | no new version (as ADR 035 and 037): the session records its own set-up and model | | rebuilt on its recorded model |

Not changed, with the reason:

- **Tournament auction** (`LC_TOURNAMENT_AUCTION_V1`): the seed, the player's decisions and the squads' hash. An auction produces squads, not matches, and has no model rule; it is stored together with its run, and the run names the model.
- **User tournament** (`LC_USER_COMPETITION_V1`), **tour** (`LC_USER_TOUR_V1`) and **the shared tournament file** (`LC_USER_COMPETITION_PACK_V1`, "Save to a file"): a competition or tour is a definition that any number of runs play; each run names its model. A shared file carries no results and no model, and loading it starts nothing, so a tournament loaded from a file and started on this build is a new T20 run on the gameplay model.
- **Tournament result** (`TournamentResultSchema`): the same facts on either model; the run that holds it names the model, and `lastEventHash` ties it to the exact engine session.
- **Curated competitions** (`LC_CUSTOM_COMPETITION_PACK_V1`): data, no model.
- **Page and worker messages** that carry the model (`TOURNAMENT_START.model`, the tournament worker request's `model`, the session-storage launch, `TournamentBinding`): not persisted. A launch written by an older build has no `model` and starts the fixture on `synthetic-alpha-01`; that can only belong to a V1 run.
- **Generated JSON Schemas**: two new (`TournamentRunV2Schema.json`, `AnyTournamentRunSchema.json`), none modified.

There is no file export of a whole tournament run in this build; a run lives only in the browser's IndexedDB.

## Compatibility

- Existing tournaments: `tests/fixtures/rollout-tournaments/` holds the rows main at `c3371dc` stored for five runs part-way through (the curated Eight Nations Cup between the world's clubs, a user T20 tournament, a T20 tour, an auctioned T20 tournament and a one-day series), their user tournament, tour and auction rows, two single-match exports of a player-played fixture (`LC_ARCHIVE_V1` and `LC_ARCHIVE_V3_ROSTER`), and what that build produced when it carried each run on to its end (`expected.json`). `tests/unit/rollout-tournaments-compat.test.ts` reads every row and writes it back to the same bytes, re-exports both match exports to the same bytes, finishes and records the played matches, simulates every other fixture through the tournament worker's code, and reaches the same results, tables, champion and stored run hash. `tests/ui/rollout-tournaments.spec.ts` stores the same rows in a real browser's IndexedDB and carries a run on through the Tournaments screen.
- **No rollback** for new tournaments: [Inference] a build from before this change lists a V2 run as damaged and does not show it (it cannot parse it), and it refuses the V6 and V7 match exports. Old tournaments are unaffected.

## Consequences

- One tournament plays every match on one model; old tournaments continue and replay unchanged.
- New T20 tournaments, tours and auctions are on `calibrated-t20-03`. One-day tournaments, rain matches and imported-roster matches stay on `synthetic-alpha-01` (rain and imported rosters are the next two slices).
- No engine, generator, probability pack, random stream, rule or model outcome changed; `npm run corpus:node` replays unchanged.
