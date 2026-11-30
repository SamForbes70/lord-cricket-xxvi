# ADR 039: Gameplay model for rain and player-review T20 exhibitions (rollout step 5, slice 2)

## Status

Proposed in the pull request from branch `stage-c/rollout-rain`, 30 November 2026. Owner decision of 29 November 2026 ("switch on the calibrated model for new games"), the approved rollout order, and later "start the next step after careers" and "go with your recommendations for the rest". See [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), "Rollout", and [ADR 035](ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md) for the pattern this follows. Slice 1 (tournaments, tours and auctions) is ADR 038, in its own pull request.

## Decision

A new T20 exhibition started on the Rain and player reviews screen is played on the gameplay model (`GAMEPLAY_T20_MODEL_ID`, `calibrated-t20-03`), whether it has rain, player reviews or both: the screen hosts all three on one engine, and the rain engine generates every ball, so one rule covers them. A one-day match there stays on `synthetic-alpha-01` (there is no calibrated one-day model).

Every existing rain or review match stays on `synthetic-alpha-01` for ever: its record, replay, result, stoppages, revised targets and review log are unchanged byte for byte. A match never changes model.

## How the model reaches every ball

The rain engine (`packages/simulation/src/rain-match.ts`, `LC_T20_RAIN_01` and `LC_ODI_RAIN_01`) wraps the frozen generator, scoring kernel and innings ledger. It used to name `synthetic-alpha-01` in every delivery request. It now generates each ball with the model its setup records (`rainModel`), exactly as the match engine and the super-over engine do (ADR 035): for a `synthetic-alpha-01` setup that is the identical request (same model id and hash, no `variationRating`), so no existing match's outcome changes, and `tests/unit/rain-match-stage14.test.ts`, `rain-runtime-stage14.test.ts` and `player-reviews-stage14.test.ts` pass unchanged. A gameplay model adds the bowler's variation rating when its skill pack reads it, as the match engine does.

`buildRainSetup` takes an optional `model` and then builds the frozen setup through an `LC_T20_SETUP_V2` request (the same validated path as a calibrated exhibition); without it the request is `LC_T20_SETUP_V1` or `LC_ODI_SETUP_V1`, as before. A gameplay model is refused for one-day, as are `synthetic-alpha-01` and the research-only `calibrated-t20-02` named as a gameplay model (`UNSUPPORTED_MODEL`).

The weather, the resource table, revised targets, bowler limits, the umpire layer and the automatic captain are unchanged and model-agnostic: the stoppage plan is drawn from the seed and match id only, so the same seed brings the same rain on either model. The bowling plan the rain engine uses (stumps line, good length, normal effort) and the batting intent are unchanged.

Projections: the rain screen shows no likely total or win chance; its par score comes from the fictional resource table and has no model rule. The screen now names the engine for a new match, each saved match and the open match.

## Persisted formats

| Record | Old versions (unchanged, still read and written for old matches) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Rain or review exhibition (IndexedDB row, `projections` store, scope `RAIN_MATCHES_V1`, key the game id) | `LC_RAIN_MATCH_RECORD_V1` (rain only), `LC_EXTRA_RULES_RECORD_V1` (reviews, or rain and reviews, or weather off); read together by `ExhibitionRulesRecordSchema`, unchanged | `LC_EXTRA_RULES_RECORD_V2` (`ExtraRulesRecordV2Schema`): `LC_EXTRA_RULES_RECORD_V1`'s fields, T20 rule sets only (`LC_T20_RAIN_01`, `LC_T20_DRS_01` or none), plus `modelId` and `modelHash`; every version is read with `AnyExhibitionRulesRecordSchema` | every new T20 match on the screen, with rain, reviews or both | V2 must name a registered gameplay model, and replays only on a setup on that model; V1 records replay only on a `synthetic-alpha-01` setup (`RECORD_MODEL_MISMATCH`). `saveRainMatch` treats the version and model as part of the match's setup, so a record is never rewritten on another version or model (`RAIN_MATCH_STALE`) |

Not changed, with the reason:

- **The rain engine's state** (`RainMatchState`) and its hash: the model is fixed by the setup, which is rebuilt from the record, so the state needs no model field and every V1 state hash is unchanged.
- **The rain worker messages** (`START.model`): not persisted.
- **There is no file export** of a rain or review match; it lives only in the browser's IndexedDB.
- **Generated JSON Schemas**: two new (`ExtraRulesRecordV2Schema.json`, `AnyExhibitionRulesRecordSchema.json`), none modified. `ExhibitionRulesRecordSchema` keeps its two V1 members.

## Compatibility

- Existing matches: `tests/fixtures/rollout-rain/` holds four matches part-way through their second innings, stored by main at `c3371dc` (a T20 with rain, one stoppage applied and one to come; a T20 with rain and reviews; a T20 with reviews only; a one-day match with rain, one stoppage applied and one to come), and what that build produced when it carried each on to the end (`expected.json`). `tests/unit/rollout-rain-compat.test.ts` reads each row and writes it back to the same bytes, replays it, refuses to replay it on the gameplay model, and finishes it to the same commands, state hash, result, stoppages, innings, review log and stored row hash. `tests/ui/rollout-rain.spec.ts` stores the same rows in a real browser's IndexedDB and finishes two of them through the screen.
- **No rollback** for new T20 matches: [Inference] a build from before this change lists a V2 record as damaged and does not show it. Old matches are unaffected.

## Consequences

- New T20 rain and review exhibitions are on `calibrated-t20-03`; one-day ones and every existing match stay on `synthetic-alpha-01`.
- No change to the frozen engines, generator, probability packs, random stream, rules or any existing outcome; `npm run corpus:node` replays unchanged. The rain engine's delivery request now reads the model from its setup, which for every existing match is the request it always built.
