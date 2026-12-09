# Plan step 5, stage 2: contracts and data

Branch `step5/contracts`, from `main` at `0b5a9c1`. Design: `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md` (stage 2 of section 11), ADR 050, and `docs/decisions/OWNER_DECISIONS_2026-12-07.md`.

This stage adds contracts, data and checks only. **No game path reads or writes any of it.** The eight-team world, every existing schema file, pack, pin and fixture is byte-identical (evidence below).

## What was added

| Area | Files |
| --- | --- |
| Contracts (59 new schemas, all new versions) | `packages/contracts/src/tiered-world.ts`, `tiered-economy.ts`, `tiered-world-state.ts`; 59 new files in `packages/contracts/schemas` (472 to 531) |
| Generator V2 and packs | `scripts/generate-fictional-world-v2.py`; `packages/data/worlds/fictional-tiers-24-01.json` and its manifest, `fictional-nations-08-01.json`, `world-generation-vectors-v2.json` |
| Independent audit and name check | `scripts/audit-fictional-world-v2.py`; `packages/data/worlds/real-name-check-list.json` |
| Data | `TIERED_WORLD_PINS` (appended to `world-pins.ts`; `FROZEN_WORLD_PINS` unchanged), `validateTieredWorld`, `T20_TIERED_LEAGUE_COMPETITION`, `TIERED_SQUAD_ECONOMY_MODEL_V1` with `tierWageBudgetK`, `relegationCushionBudgetK` and `cashTopUpLimitK` |
| Simulation | `verifyTieredWorldBytes` (`packages/simulation/src/tiered-world-bytes.ts`), unused by any game path |
| Gradient | `scripts/step5/tier-gradient-round-robin.ts`; the summary `docs/pavilion/step5/tier-gradient-round-robin.json` |
| Tests | `tests/unit/tiered-world-contracts.test.ts`, `tiered-world-pack.test.ts`, `tiered-world-names.test.ts`, `tests/helpers/tiered-samples.ts`; the pinned file count in `contracts.test.ts` (472 to 531), as design risk 11 says; `scoring-fixtures.test.ts` keeps 468 on the package entry and adds a check of 59 on the tiered entry |
| npm scripts (new only) | `world:check:tiers`, `world:gradient:tiers` |

**Separate entries, off the web bundle.** The new contracts, data and simulation code sit on their own package entries, `@lcxxvi/contracts/tiered`, `@lcxxvi/data/tiered` and `@lcxxvi/simulation/tiered` (as `@lcxxvi/contracts/m7j` does), and none of the three package `index.ts` files changes. The first push re-exported them from the package entries: the hosted bundle-budget check then failed (the shared first-load chunk was renamed from `reviews` to `tiered-world-state` and grew by about 16 KB raw, 4.7 KB gzip). Moving them to the subpaths brings the chunk back to its baseline name and size; the budgets were not raised. `scripts/generate-schemas.ts` reads the tiered entry too, so the generated files are unchanged, and `scripts/check-boundaries.mjs` allows data and simulation to import `@lcxxvi/contracts/tiered`, and simulation `@lcxxvi/data/tiered`.

### Schema versions added

`LC_NATION_PACK_V1`; the `fictional-tiers-24-01` manifest (`LC_FICTIONAL_WORLD_GENERATOR_V2`); `LC_T20_TIERED_LEAGUE_COMPETITION_V1` (`LC_T20_TIERED_LEAGUE_01`); `LC_T20_TIER_SEASON_SCHEDULE_V1`; `LC_INTERNATIONAL_T20_CALENDAR_V1`; `LC_INTERNATIONAL_CALL_UPS_V1`; `LC_T20_TIER_MATCH_COMPLETION_V1`; `LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1`; `LC_T20_TIER_SEASON_PROJECTION_V1`; `LC_T20_TIERED_CAREER_DAY_V1`; `LC_T20_TIERED_SEASON_STATE_V1`; `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL`; `LC_SQUAD_ECONOMY_MODEL_TIERED_V1`; `LC_CLUB_BUDGET_STATE_V2`; `PlayerContractV2` and `FreeAgentRecordV2`; `LC_CLUB_CASH_LEDGER_ENTRY_V1`; `LC_CLUB_CASH_STATE_V1`; `LC_SQUAD_ECONOMY_STATE_V2`; `LC_COMPLETED_TIERED_SEASON_RECORD_V1` (row scope `COMPLETED_TIERED_SEASON_RECORD_V1`); `LC_PERSISTENT_WORLD_IDENTITY_V2`; `LC_PERSISTENT_CAREER_PROJECTION_TIERED_V1`; `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_V1`; `LC_NATIONALITY_LEDGER_ENTRY_V1`; `LC_PERSISTENT_WORLD_STATE_V8` (with its stored form and save schemas `LC_PERSISTENT_WORLD_SAVE_V8` and `..._V8_PRESENTATION`); `LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`.

## The packs

| | File SHA-256 | Canonical SHA-256 | Bytes |
| --- | --- | --- | --- |
| `fictional-tiers-24-01.json` | `f82b127659d96e29b7fced36c511f055e1bd540180644e52c62235bf821753b5` | `0a108f101d6f48b2d985caec76e4ae0c5b02e42c9b523795c9236da9a609bcc4` | 930,394 |
| `fictional-nations-08-01.json` | `99bc17567a2a2fc30411c7d3f2084d8b468acfaa4dd65cacfb9f8835493543c7` | `3657ebf06ba38cbde36ff9049992d8e14dfa99b50dd1ea485f4365fba30e32a4` | 14,039 |

World seed `lcxxvi-fictional-tiers-24-v2-20261209`; generator source `b89f2177…8725`; provenance source `3dd7f381…a122`. The generator reads `fictional-eight-01.json`, checks its pinned hash, and copies its 8 clubs, 8 grounds and 160 players unchanged (including their V1 provenance). Clubs team-09 to team-16 start in tier 2 and team-17 to team-24 in tier 3, made by the V1 rules with every skill centre lowered by the tier's offset (tier 2: 1, tier 3: 3). Each club has 14 home players and 6 foreign players from 6 different nations; each nation has three clubs (one a tier) and 60 players, with at least two keepers and six bowling-capable players. `python3 scripts/generate-fictional-world-v2.py --check` regenerates both packs byte for byte.

The audit (`npm run world:check:tiers`) passes: hashes, provenance, carried content identical to the eight-team world, squad rules, nation rules, the address vectors, regeneration, and the name check (536 names against 617 listed real names, 0 clashes).

## Strength gradient

`npm run world:gradient:tiers -- --output <file>` on the committed pack. Seed `lcxxvi-step5-tier-gradient-v1`; each match's seed is `lcxxvi-step5-tier-gradient-v1:<homeTeamId>:<awayTeamId>`. Every club of one tier plays every club of the other at home and away (128 matches a pairing) on `calibrated-t20-03`, both elevens by career fixture policy V2 (`selectSeasonXIV2`, fatigue 0, readiness 0) and played by `fixtureAutopilotStepV2`. Only the summary is committed.

| Pairing | Upper wins | Lower wins | Ties | Upper wins per 100 decided | 95% interval |
| --- | --- | --- | --- | --- | --- |
| Tier 1 v tier 2 | 77 | 50 | 1 | 60.6 | 51.9 to 68.7 |
| **Tier 1 v tier 3** | **82** | **46** | 0 | **64.1** | 55.5 to 71.9 |
| Tier 2 v tier 3 | 66 | 60 | 2 | 52.4 | 43.7 to 60.9 |

Tier 1 beats tier 3 in 64 of 100, inside the 60 to 70 target. Offsets tried on trial packs (never committed), tier 1 v tier 3 per 100 decided: (3, 6) 84.1; (2, 4) 74.2; (1, 2) 62.2 with tier 2 v tier 3 inverted (44.1); (1, 3) 64.1, chosen. Caveat: at 128 matches the interval is about 8 points either side, and tier 2 against tier 3 is close to even.

## Byte-identity evidence

* `git diff --name-status origin/main HEAD`: added files, plus modified `package.json` (two new scripts), the three package `package.json` files (a `./tiered` export each), `world-pins.ts` (appended only; no line removed), `scripts/generate-schemas.ts` and `scripts/check-boundaries.mjs` (the tiered entries), and the two tests with pinned counts. The three package `index.ts` files are unchanged.
* `npm run build` then `node scripts/bundle-budgets.mjs`: PASS, 71 metrics within budget, first-load chunk `reviews` as on the baseline.
* All 472 existing schema files match their `origin/main` SHA-256 (`sha256sum -c`, exit 0); `npm run schemas:check` verifies 531.
* `fictional-eight-01.json`, its manifest, `world-generation-vectors.json` and `scripts/generate-fictional-world.py` match their `origin/main` SHA-256.
* `npm run season:fixtures` and `npm run career:fixtures` both exit 0 and leave `git status` clean.
* `npm run world:check` still passes with the eight-team hash `f4cbe33f…a252`.

**Line endings.** The new JSON packs, manifest, vectors and name list are covered by the existing `*.json text eol=lf` rule. The generator's source hash is pinned too, so `.gitattributes` now gives `scripts/generate-fictional-world-v2.py` `text eol=lf`. Without that rule the Windows acceptance job (verify run 48238668334, head `adeac7c`) checked the generator out with CRLF endings and its source hash failed. The test was not weakened.

The tier 2 against tier 3 result (52.4 per 100) is noted for the owner; the offsets are not changed.

## Checks

See the pull request for the table of commands, revisions and results.

## Deviations (the smallest choices the design left open)

1. **Extra versions.** `LC_T20_TIER_SEASON_PROJECTION_V1` and `LC_T20_TIERED_CAREER_DAY_V1` are new because the eight-team projection fixes its competition and the day state allows at most 56 applied conditions. `LC_PERSISTENT_WORLD_IDENTITY_V2` binds the nation pack and the competition. `LC_PERSISTENT_CAREER_PROJECTION_TIERED_V1` (24 history rows, 168 fixtures and the internationals), `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_V1` (three schedules, the calendar and the tier moves) and `LC_NATIONALITY_LEDGER_ENTRY_V1` are named records the design describes but does not version. The V9 manifest carries a `TieredWorldSaveSummary` (168 fixtures, internationals, the user's tier) and allows up to 200 x 80 kept archives.
2. **Club fixture archives** keep `..._V3_LIFECYCLE_MODEL`; its fields fit a tier fixture. Only internationals get the new archive.
3. **Budget basis precedence** when more than one applies: held at wages owed, then cash top-up, then cushion, then tier. The amounts are always recorded separately.
4. **Two literal fields** on the tiered economy model: `relegationCushionSeasons: 1` and `cashTopUpRounding: "FLOOR_WHOLE_K"` (so 25% of 1,750k is 437k, as the owner's figures say).
5. **Free-agent pool bounds** 48 to 120 are the design's estimate for 24 clubs.
6. **Carried players keep the V1 provenance** (`sourceId` `fictional-eight-01`), so their bytes are identical; new players carry the V2 pack's provenance.
7. **The nation pack's hashes are kept in the world manifest**, and the nation pack names the world's canonical hash.
8. **Clubs from appendix A** are assigned to tiers 2 and 3 in listed order; **the 16 new ground names** were invented for this stage.
9. **International window days.** A window's unavailability runs from the day of the first missed club round to the last international day (days 12 to 16 and 27 to 31 from the season start); matches are on days 13, 14 and 16, and 28, 29 and 31. The schema allows other values; the constant holds these.
10. **The real-name list** was compiled from general knowledge (nations and territories, national teams, first-class teams, professional T20 teams). It is a recorded floor, not exhaustive.
11. **World state V8, export V9 and the season shapes** may still be refined in stage 3. None is released before stage 5, so a refinement does not need a further version.
12. **`t20:inventory`** fails on `main` already with 10 drifted frozen schema files (measured at `0b5a9c1`; the brief said 7). This branch drifts the same 10 and no others. Its `ADDITIVE_SCHEMA_COUNT` check (reached only after the drift check) already fails on `main` (433 inherited against 472 current) and will report 531 here. The inventory was not regenerated: that is the owner's decision.

### For stage 3

* The lifecycle V2 that world state V8 reuses limits `RetiredPlayerRecord.careerTeamIds` to 8 and `PlayerSeasonDevelopmentReport` to 56 matches; a 24-club career will need new versions of those parts.
* Fixture ids must be unique across the three tier schedules (`SeasonFixtureSchema.ordinal` is per tier, 0 to 55).

## Owner questions

None blocking. Every figure used is the owner's (2026-12-07) or the design's stated estimate; the deviations above are recorded for review.
