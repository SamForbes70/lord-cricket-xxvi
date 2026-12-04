# ADR 048: T20 model `calibrated-t20-04` for new standalone T20 exhibitions

## Status

Proposed in the pull request from branch `stage-c/calibrated-t20-04-release`, 4 December 2026. Owner decisions of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2: a new model is released in its own pull request, for new matches only, with every miss listed; the holdout is read once, at release, and published pass or fail), 3 December 2026 ([record](OWNER_DECISIONS_2026-12-03.md), sections 2 and 7 to 12: the three terms and their values) and 4 December 2026 ([record](OWNER_DECISIONS_2026-12-04.md), section 1: option (b), A1, A2 and A3 failing on train are accepted as the cost of the corrected field). The research record is [C6_CALIBRATED_T20_04_ROUND4.md](../pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md); the release record, with the holdout read, is [C6_CALIBRATED_T20_04_RELEASE.md](../pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md).

This ADR covers the model and its first rollout step: new standalone T20 exhibitions with the world's clubs. Scenario challenges, careers, tournaments, tours, auctions, rain and player-review matches and imported-roster exhibitions keep `calibrated-t20-03`.

## Decision

**The model.** `calibrated-t20-04` is the round 4 research candidate `calibrated-t20-04-c4` as a registered, versioned model. Its joint refit chose c0, so its skill, delivery and tactics components are `calibrated-t20-03`'s, shared unchanged; the three terms the research added are a fourth component.

| Component | Pack version | SHA-256 |
| --- | --- | --- |
| Skill | `calibrated-t20-03`'s skill V5 (`CALIBRATED_T20_PACK`), shared unchanged | `07949faa30bab7713ae2aa6d3e00e6b443c4812fc3bbfb5e3e4e26d4fb680bfa` |
| Delivery | `calibrated-t20-03`'s delivery V4 (`CALIBRATED_T20_03_DELIVERY_PACK`), shared unchanged | `5cc9e04d2f3df5db81a0ce935a7fc59c71ce8b73a21ee114b722bb14e2e056ec` |
| Tactics | `LC_CALIBRATED_T20_TACTICS_V1` (`CALIBRATED_T20_TACTICS_PACK`), shared unchanged | `006d7af87aa76d8c64bec76217c510df68447951ab60f9bf8e217e707d63f0e1` |
| Terms (new) | `LC_CALIBRATED_T20_TERMS_V1` (`CALIBRATED_T20_04_TERMS_PACK`, `packages/data/src/calibrated-t20-04-pack.ts`) | `367958f121d304f1ead39080fd04de3e879f2d5c334a1a6b440dae90598a8d70` |
| Model hash | SHA-256 of `{ deliveryPackSha256, skillPackSha256, tacticsPackSha256, termsPackSha256 }` | `94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b` |

The terms pack holds exactly the values the owner fixed:

- **T1, field contract 02** (`LC_FIELD_CONTRACT_02`): the shot sector each fielding slot covers in the recorded convention of ADR 013 and ADR 041 (slips 0, point 1, cover 2, mid-off 3, mid-on 4, midwicket 5, deep square leg 6, fine leg 7, deep cover 2, long-on 4), the field being set for the batter on strike, so a slot's batter-relative sector is the same for either hand. Slot names, depths, roles and the field rules are `LC_FIELD_CONTRACT_01`'s, which is unchanged.
- **T2, spell predictability**: for a yorker or a short ball, 1,400 bp for each of the bowler's earlier legal balls in his current spell with the same intended length, at most 5 (7,000 bp), moved from MISS and EDGE to GROUND and AERIAL on the contact row of the intended length.
- **T3, the line channel**: additive bp on the tactics rows of every executed length. OFF: edge +3,000, pad -1,000, bowled +2,000, lbw +1,000, four +1,500. STUMPS: none. LEG: round 1's fixed values, pad +1,000, aerial +500, four -1,000.
- No slower ball. Every term is at most 7,000 bp at its largest feature value (A9).

The model registry checks every component hash and the model hash at load. `tests/unit/calibrated-t20-04-release.test.ts` checks that the terms pack holds the research candidate's values and that the generator's tactics rows equal the research harness's (`componentsFor` in `scripts/stage-c/t2004/t2004-model.ts`) for every line, intended length and count.

**The registry.** Each entry gains `t20ExhibitionGameplay` (true only for `calibrated-t20-04`) and `termsPack` (null for every other model). `calibrated-t20-04` has `gameplay: false`, so every check that reads `gameplay` (T20 set-up V2, careers, roster T20, tournaments, rain, tournament archive pins) refuses it without being edited, as ADR 045 did for the one-day model with `oneDayGameplay`. `EXHIBITION_T20_MODEL_ID` and `EXHIBITION_T20_MODEL_HASH` name it; `GAMEPLAY_T20_MODEL_ID` stays `calibrated-t20-03`.

**How the terms enter the generator.** No draw is added, removed or reordered, and `DELIVERY_DRAW_REGISTRY` is unchanged and frozen (A10). The terms change only the weights of existing categories, through the integer probability service:

- the line channel and the predictability term are folded into a copy of the tactics pack for the ball (`generatorTacticsPack` in `packages/simulation/src/generator.ts`), exactly as the research harness played the candidate; the registered packs are frozen and never changed. For every model without a terms pack the generator reads the registered pack itself, as before;
- the spell count travels in the generator request as a new optional field, `bowling.repeatedLengthBalls` (0 to 120). It is required for a model with a terms pack, refused for every other model, and 0 unless the intended length is a yorker or a short ball;
- field contract 02 changes only the `sector` the engine puts in each field slot of the request (`t20SlotSector` in `packages/simulation/src/t20-match.ts`); the request shape is unchanged.

**How the engine counts the spell.** `t20SpellRepeatedLengthBalls` reads the recorded event chain: the plan in force at each `DELIVERY_RECORDED` (the default length at `BOWLER_SELECTED`, then each `BOWLING_PLAN_CHANGED`), and the over of each legal ball. A bowler's spell is the current over and each over two before it that he also bowled, unbroken. No new state is stored, so a match replays from its commands as before. The delivery inspector and super overs build their requests the same way.

**Default line and plan.** Unchanged. Each new bowler starts on the engine's default plan, stumps line, good length, normal effort. The computer captain (V6, and V7 with directives) keeps the line it finds and chooses length and effort, so it bowls the stumps line; the line channel changes nothing for it, while the predictability term applies to its death-overs yorkers. The player can choose off stump, stumps or leg stump in the bowling plan and through the tactical assistant's presets (`BOWL_DISCIPLINED_CHANNEL` and `BOWL_CONSERVE_SPELL` set the off-stump line), so the line channel is live through controls that already exist. A super over is always bowled on the stumps line at a good length, so only field contract 02 applies there.

**Tactical directives.** The bowling-line and death-yorker directives are **not** switched on in this pull request; the directive compiler (ADR 043) is unchanged. Proposed as the next step, in its own pull request, because:

- the research measured these terms with the directive arms of the research harness, not with the game's directive compiler and journal, so switching them on is a separate change to a persisted journal format and to the captain;
- A7 still finds the leg-stump line clearly worse than stumps (-0.029 match points), so a leg-line directive would offer a choice that is plainly bad, and A6 passes narrowly (wickets taken +0.01, interval -0.07 to +0.09);
- keeping this pull request to the model keeps the holdout read about the model alone.

**Which matches.** A new standalone T20 exhibition with the world's clubs, on the original world or an edited world copy, names `calibrated-t20-04` in its `START` and is an `LC_T20_SETUP_V3` match: Quick match, Guided first match and a custom T20 match. The set-up screen shows "Match engine: calibrated 2026, fourth version (calibrated-t20-04)". A tied one plays its super overs on the same model.

Everything else keeps the model it has: the six T20 scenario challenges, a T20 exhibition with an imported roster (`LC_T20_ROSTER_SETUP_V3`), new careers, new T20 tournaments, tours and auctions, and new T20 rain and player-review matches stay on `calibrated-t20-03`; one-day matches on `calibrated-odi-01` or synthetic-alpha-01 as before; red-ball matches on synthetic-alpha-01. A match never changes model: a save, import or recovery rebuilds a match from the model its own set-up records.

## Persisted formats

No existing persisted format is widened; each new shape has a new version.

- **`LC_T20_SETUP_V3`** (`T20MatchSetupRequestV3Schema`, read with `AnyT20MatchSetupRequestSchema`): names `calibrated-t20-04` and nothing else. V2 never names it, and V1 keeps meaning synthetic-alpha-01. As for V2, the frozen set-up keeps `setupVersion: "LC_T20_SETUP_V1"` and records the model only in `versions.model` and `versions.modelHash`, so every existing set-up and its hash is unchanged. `rehydrateT20Session` rebuilds a save from a V3 request when its recorded model is the exhibition model.
- **`LC_T20_SUPER_OVER_RECORD_V3`** (`T20SuperOverRecordV3Schema`, in `AnySuperOverRecordSchema`): V2's fields with `modelId` fixed to `calibrated-t20-04`. A `calibrated-t20-04` match has only a V3 record, and a V3 record belongs only to one.
- **`LC_ARCHIVE_V11_T20_EXHIBITION_MODEL`**: the export of a `calibrated-t20-04` match. V6's layout (V1's, or V2's with `world-copy.json` when the save is the presentation save), with `delegation.json`, `super-over.json` and `directive-journal.json` each optional (listed when present), never a roster pack. Its pins name the match's own model and hash. V6 and V8 refuse a `calibrated-t20-04` match, and V11 holds nothing else, so no older version can carry these matches; V1 to V10 keep their meaning and are still read.
- **IndexedDB match saves** (`LC_SAVE_V1` to `LC_SAVE_V4_DELEGATION`): unchanged; the session records its model in `setup.versions.model`, as ADR 035 and ADR 045 recorded.
- **Generator request**: the new optional `bowling.repeatedLengthBalls`, absent for every other model, so every existing request and its bytes are unchanged. Not persisted.
- **Match diagnostic** (`LC_MATCH_DIAGNOSTIC_V2`) and **scorecard CSV**: name the recorded model, with no change of shape.
- **Page and worker messages**: `START.model` now also accepts `calibrated-t20-04`, for a T20 exhibition without an imported roster, career fixture or tournament. Not persisted.
- **Generated JSON Schemas**: two new (`T20MatchSetupRequestV3Schema.json`, `T20SuperOverRecordV3Schema.json`); `AnyT20MatchSetupRequestSchema.json` and `AnySuperOverRecordSchema.json` gain the new branches, `GenerateDeliveryRequestSchema.json` gains the optional field, and the in-memory probability request schemas gain the model id in their enum, as ADR 045's did.

## Projections

Owner decision of 4 December 2026 on pull request #252 (option B): `calibrated-t20-04`'s likely-total and win-chance tables are measured before release, with C8 and C8B's method ([C8_CALIBRATED_PROJECTIONS.md](../pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md), sections 3, 4 and 10). The release record, section 5, gives the measurement and every miss.

- **Two new tables, generated** by `scripts/pavilion-t20-expectation.ts --model=calibrated-t20-04 [--driver=captain]` from the frozen 100-case corpus, each case set up as an `LC_T20_SETUP_V3` exhibition request:
  - `LC_T20_EXPECTATION_TABLE_C04_V1` (fixture autopilot), in `packages/projections/src/t20-expectation-table-calibrated-t20-04.ts`;
  - `LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1` (the live computer captain on both sides), in `t20-expectation-table-calibrated-t20-04-captain.ts`.
- **Likely total** reads `C04_CAPTAIN_V1`, by C8B's rule (the computer side bats under captain V6).
- **Win chance** reads `C04_V1`, unrecalibrated. On the B9 evaluation it has the lowest Brier score on both the autopilot's chases (0.110, against 0.159 for the captain table and 0.122 for `-03`'s table) and the computer captain's (0.140, against 0.169 and 0.142), and recalibration is worse in both folds on both. This is the choice C8B made for `-03`.
- **Formats.** The tables are generated data under new identifiers, derived on read and never stored: no save, archive, export or record embeds a table or projection (C8, section 7). So no persisted format changes and none needs a new version. `calibrated-t20-03` and `synthetic-alpha-01` read exactly the tables they read before.
- **Post-match notes** are not measured on `-04` (not part of the decision). As C8 decided for a model without its own notes, a `-04` match's post-match panel keeps the synthetic evidence with the line saying it was measured on another model. Measuring them (C8's tactical validation on `-04`) is a follow-up.

## Compatibility

- **Existing models are byte-identical.** The T20 corpus (`npm run corpus:node`, 100 matches on synthetic-alpha-01) and the determinism vectors are unchanged, and every existing unit test of `calibrated-t20-03`, `calibrated-odi-01` and synthetic-alpha-01 passes unchanged.
- **Old files.** Every export and save fixture already in the repository loads and plays as before (the existing rollout, super-over and directive tests); a `calibrated-t20-03` exhibition still exports as V6 with super-over record V2.
- **No rollback** for new `calibrated-t20-04` matches: a build from before this change refuses an `LC_ARCHIVE_V11_T20_EXHIBITION_MODEL` file (checked with that build's pins list) and cannot rebuild a `calibrated-t20-04` save. Old matches are unaffected.

## Reproduction

The released model reproduces the research candidate ball for ball. `tests/unit/calibrated-t20-04-release.test.ts` plays a sample of round 4's measurement seeds (the baseline, and the off-line, leg-line, death-yorkers-all and death-yorkers-none arms, each directive on each side) through the research harness (`playCandidateMatch`) and through the game's engine from an `LC_T20_SETUP_V3` set-up, and compares the ball rows, the recorded deliveries, the result and the commands. `scripts/stage-c/t2004/t2004-release.ts` plays all 1,000 baseline measurement matches (repeats 0 to 9) on the released path and compares the ball file column for column with round 4's research file; the release record gives the result (identical, 1,000 matches, 230,197 ball rows).

## Consequences

- New standalone T20 exhibitions with the world's clubs are on `calibrated-t20-04`. Its measured misses (A1, A2 and A3 on train fail, and the misses listed in the round 4 record) are in the pull request and in the release record; no criterion is marked passed that did not pass.
- **The one holdout read failed**: 3 of 32 first-innings metrics within ±5% of the full-member holdout (`calibrated-t20-03`: 5 of 32) and 7 of 8 adjusted ratios inside their ranges (`-03`: 5 of 8), read once at commit `c1473aa` (release record, section 4). Published as decided on 1 December 2026; the model was not changed after it.
- Those matches show a likely total and a win chance from `-04`'s own measured tables (release record, section 5). Their post-match notes are not measured on `-04` and say so until a follow-up measures them.
- Scenario challenges, careers, tournaments, tours, auctions, rain and player-review matches and imported-roster exhibitions keep `calibrated-t20-03` until their own steps.
- No engine rule, scoring kernel, random stream, draw, LUT or existing model outcome changed.
