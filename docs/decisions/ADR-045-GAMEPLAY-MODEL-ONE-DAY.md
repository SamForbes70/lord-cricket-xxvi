# ADR 045: Calibrated one-day model `calibrated-odi-01` for new one-day exhibitions

## Status

Proposed in the pull request from branch `stage-d/calibrated-odi-01-release`, 3 December 2026. Owner decisions of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2: release one format at a time, ODI first, new matches only; the holdout is read once, at release, and published pass or fail) and 3 December 2026 ([record](OWNER_DECISIONS_2026-12-03.md), section 3: the tactical captain's remaining misses of s4b-3 are accepted for release, every miss is still listed and no criterion is marked passed; section 4: one-day autopilot V2 is switched on only together with this model). The research record is [D1_ODI_CALIBRATION.md](../pavilion/stage-d/D1_ODI_CALIBRATION.md), section 7, and [D1_STAGE4_ODI_CALIBRATION.md](../pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md).

This ADR covers the model and the first rollout step (standalone one-day exhibitions). New one-day tournaments, tours and auctions with the one-day autopilot V2 follow in their own pull request and ADR (the second rollout step in D1 section 7, item 8).

## Decision

**The model.** `calibrated-odi-01` is the D1 stage 4 candidate s4b-3 as a registered, versioned model:

| Component | Pack version | SHA-256 |
| --- | --- | --- |
| Skill | `LC_CALIBRATED_ODI_SKILL_V1` (`CALIBRATED_ODI_01_SKILL_PACK`): calibrated-t20-01's skill V5 terms, re-centred on the ODI rating means | `3850495db18e76cea4bb3bd7cca95d992ccdfa66c0354a42b6b46ad287724807` |
| Delivery | `LC_CALIBRATED_ODI_DELIVERY_V1` (`CALIBRATED_ODI_01_DELIVERY_PACK`): calibrated-t20-03's delivery V4 values with one-day phase keys, plus `runsPhaseBp`, `legalityBp` and `missRunsBp` | `dd576c8cf2d19d94774cafdf7c2213f8c87617f985f0b169c006ed6bf665f33c` |
| Tactics | calibrated-t20-01's `LC_CALIBRATED_T20_TACTICS_V1`, shared unchanged | `006d7af87aa76d8c64bec76217c510df68447951ab60f9bf8e217e707d63f0e1` |
| Model hash | SHA-256 of `{ deliveryPackSha256, skillPackSha256, tacticsPackSha256 }` | `f2f9ac1088af1db786e7c641b3f2965ef83f5c8241a2126da04fa27f5d1157b8` |

The model registry checks every hash at load, and also that the three components without their manifests hash to the research candidate's committed `componentsSha256` (`cdafa8a6...539fe08d`), so the released values are provably the measured ones. Every term is an integer basis-point coefficient on a 10,000 bp feature, normalised by the existing probability service (BigInt arithmetic, the frozen `EXP_LUT`).

**The registry.** Each entry gains `format` (`null` for synthetic-alpha-01, `T20` for the calibrated T20 models, `ODI` for calibrated-odi-01) and `oneDayGameplay` (true only for calibrated-odi-01). The existing `gameplay` flag keeps its meaning, approval for new T20 games, and is false for calibrated-odi-01, so every T20 check (T20 set-up V2, careers, roster T20, T20 super overs, T20 archive pins, tournaments, rain) refuses the one-day model without being edited. `GAMEPLAY_ODI_MODEL_ID` and `GAMEPLAY_ODI_MODEL_HASH` name it.

**The generator.** One-day phase keys and the three one-day terms are read only for a model whose registry entry has format ODI (`oneDayPackOf`, `phaseKeyOf`). For every other model the lookups resolve exactly as before: a T20 phase reads the T20 keys, a one-day phase reads none. The one-day terms are new branches on existing categories: `runsPhaseBp` on the run categories of a covered shot, `legalityBp` on the WIDE and NO_BALL categories, `missRunsBp` on the "1" and "4" categories of the run draw after a miss or pad. No draw, address or category is added, removed or reordered; `DELIVERY_DRAW_REGISTRY` is unchanged and frozen. A one-day model on a non-one-day request is refused.

**The set-up.** `LC_ODI_SETUP_V2` (`ODIMatchSetupRequestV2Schema`, read with `AnyODIMatchSetupRequestSchema`) names the one-day gameplay model in `setup.modelId` and `modelHash`; V1 keeps meaning synthetic-alpha-01. As for T20, the frozen set-up keeps `setupVersion: "LC_ODI_SETUP_V1"` and `modelStatus: "SYNTHETIC_ALPHA"` and records the model only in `versions.model` and `versions.modelHash`, so every V1 set-up and its setup hash is unchanged. The one-day engine generates with the set-up's own model (`odiSetupModel`) and passes the bowler's ODI variation rating only to a model with a skill pack; `rehydrateODISession` rebuilds a save from a V1 or V2 request according to the model it records.

**Which matches.** A new standalone one-day exhibition with the world's clubs, on the original world or an edited world copy, names calibrated-odi-01 in its `START` and is an `LC_ODI_SETUP_V2` match. That covers the one-day custom match; the match screen shows "Match engine: calibrated one-day 2026 (calibrated-odi-01)" before the start. A tied calibrated one-day exhibition plays its super overs on the same model.

Everything else stays on synthetic-alpha-01 for now: imported-roster one-day matches (their own `LC_ODI_ROSTER_SETUP_V2` set-up pins synthetic-alpha-01), one-day tournaments, tours and auctions (next pull request), one-day rain and player-review exhibitions (their own engine), one-day scenario challenges, and red-ball matches. A match never changes model: a save, import or recovery rebuilds a match from the model its own set-up records.

The one-day autopilot V2 is not used by an exhibition: the exhibition AI opponent is the tactical captain, whose fallback stays V1 (D1_ODI_AUTOPILOT_V2.md, Part C, item 6). It is switched on with the tournament step.

## Persisted formats

| Record | Old version (unchanged, still read) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| One-day set-up request | `LC_ODI_SETUP_V1` | `LC_ODI_SETUP_V2` (V1's shape, the version literal and a registered one-day gameplay model) | a new one-day exhibition with the world's clubs | V2 must name a model with format ODI and `oneDayGameplay`, with its own hash; V1 must name synthetic-alpha-01 |
| Match export (`.lcxxvi`) | `LC_ARCHIVE_V1` to `LC_ARCHIVE_V8_DIRECTIVES` | `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL` | an export of a standalone one-day match whose set-up records calibrated-odi-01 | V6's layout rules: V1's files, or V2's with `world-copy.json` for the presentation save; `delegation.json` and `super-over.json` each optional; never a roster pack; pins name the match's own model and hash. V9 holds only one-day matches on a gameplay model, V6 only T20 ones, and V1 to V5 only synthetic-alpha-01 matches, so no version carries another's matches |
| Super-over record (IndexedDB row and `super-over.json`) | `LC_ODI_SUPER_OVER_RECORD_V1`, and the T20 V1 and V2 records | `LC_ODI_SUPER_OVER_RECORD_V2` (the one-day V1 fields plus `modelId: "calibrated-odi-01"` and `modelHash`; read with `AnySuperOverRecordSchema`) | the super overs of a tied calibrated one-day exhibition | V2 must name its match's own model and hash; one-day V1 must belong to a synthetic-alpha-01 match. Rules unchanged (`LC_ODI_SUPER_OVER_01`) |

Not changed, with the reason:

- **IndexedDB match saves** (`LC_SAVE_V1` to `LC_SAVE_V4_DELEGATION`): the session records its model in `setup.versions.model`, and `rehydrateODISession` rebuilds it, as ADR 035 recorded for T20.
- **The frozen set-up** keeps `setupVersion: "LC_ODI_SETUP_V1"` and `modelStatus: "SYNTHETIC_ALPHA"`, for the reason above.
- **Match diagnostic**: `LC_MATCH_DIAGNOSTIC_V2` already names the match's own model and its format; a calibrated one-day match's diagnostic is V2 with no change of shape.
- **Scorecard CSV**: not a versioned format; its "Model" cell names the recorded model, as for T20.
- **Page and worker messages** (`START.model` now accepts `calibrated-t20-03` or `calibrated-odi-01`, each controller only its own format's): not persisted.
- **Projections**: a one-day match shows only the rate-based "on course for" figure, which reads no model table; no likely-total or win-chance table is shown for one-day, so none needs measuring.
- **Generated JSON Schemas**: three new (`ODIMatchSetupRequestV2Schema.json`, `AnyODIMatchSetupRequestSchema.json`, `ODISuperOverRecordV2Schema.json`); `AnySuperOverRecordSchema.json` gains the one-day V2 branch, and the in-memory probability and generator request schemas gain the model id in their enum.

## Compatibility

- **Existing models are byte-identical.** Against main at `bbf6b0e`: the T20 corpus (`npm run corpus:node`, 100 matches) writes the same 300 event, scorecard and chain files; a one-day corpus of the 100 frozen seeds with the fixture autopilot V1, the one-day autopilot V2 and the tactical captain (`scripts/stage-d/d1-odi-identity.ts`, 300 matches) gives the same rows (SHA-256 `718e6fa9...`); `vectors:check`, `probability:check`, `generator:check` and the fixture audits pass unchanged.
- **Old one-day files.** `tests/fixtures/calibrated-odi-01/main-bbf6b0e/` holds a part-way one-day export and a tied one-day export with its super overs, written by main at `bbf6b0e` (`scripts/stage-d/odi-fixtures-from-main.ts`). They load, re-export to the same bytes, and the part-way match finishes exactly as main finished it (`tests/unit/rollout-odi-exhibitions.test.ts`).
- **No rollback** for new calibrated one-day matches: a build from before this change refuses an `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL` file (checked with main's pins list) and cannot rebuild a calibrated one-day save. Old matches are unaffected.

## Consequences

- New one-day exhibitions with the world's clubs are on calibrated-odi-01. Its measured misses and the holdout result are in the pull request and in D1_ODI_CALIBRATION.md section 7; no criterion is marked passed.
- One-day tournaments, tours and auctions, imported-roster and rain one-day matches, and one-day scenarios keep synthetic-alpha-01 until their own steps.
- No engine rule, scoring kernel, random stream, draw, LUT or existing model outcome changed.
