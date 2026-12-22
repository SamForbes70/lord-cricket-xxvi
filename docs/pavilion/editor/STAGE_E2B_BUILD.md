# Player Editor stage E2b: build note

**Headline.** Every new three-tier career now starts on world state V19 (owner item 196). It can start from the game's world, exactly as before but with a new version label, or from a player edit set saved on the three-tier world. The set is wrapped in the world edit format `LC_WORLD_EDIT_SET_V1` of stage 10A (`docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md`), checked, applied to the pinned base world by the pure `applyWorldEditSet` (player edits first, tier swaps last, item 197), and stored beside the save. On every load and import the stored set is checked against its hash and re-applied to the pinned base. The result must match the career's identity. A career from a set exports as V20. In a career from a Realism or Unrestricted set, every player may develop up to the mode's maximum at each season close: 95 for Realism, 100 for Unrestricted (item 194). Every other career keeps 86. The floor stays 18. Section 4 measures the effect, as item 194 asks.

Decisions applied: items 174 and 175, 188 to 197 and 201 of `docs/decisions/OWNER_DECISIONS_2026-12-07.md`. Built on `main` `1e957d7`, branch `editor/e2b-careers`.

## 1. What was built

### New persisted formats (owner approval needed, see section 7)

| Format | Version string | What it holds |
| --- | --- | --- |
| World edit set | `LC_WORLD_EDIT_SET_V1` | Stage 10A section 1: the base pins, the mode, clubs, grounds, tier swaps, created players' nations, a change log and the unchanged `LC_PLAYER_EDIT_SET_V1`, sealed with SHA-256 of the canonical JSON (`packages/contracts/src/world-edit-set.ts`) |
| Wrap id | `LC_WORLD_EDIT_WRAP_V1` | The hash domain of a wrapped player set's id (`ws-` and 16 hex characters) |
| World identity V3 | `LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED` | Identity V2 plus `worldEdit`: the set id and hash, its origin and mode, whether ratings were edited, the effective world's hash and each created player's nation |
| Lifecycle model V2 | `LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED` | Model V1's values plus `ceilingRule: "ALL_PLAYERS_MODE_MAX"`, `seasonCloseCeiling` (95 or 100) and the edited player ids fixed at creation (item 195; marking only) |
| Lifecycle state V4 | `LC_PLAYER_LIFECYCLE_STATE_V4_TIERED_EDITED` | Lifecycle V3 with model V2 |
| World state V19 | `LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT` | World state V18 with identity V2 or V3 and lifecycle V3 or V4 |
| World state V19 match day | `LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT_MATCH_DAY` | The V18 match day's shape with a V19 opening |
| Stored opening V10 | `LC_TIERED_STORED_OPENING_V10` | The V19 opening as stored |
| Portable export V20 | `LC_PERSISTENT_WORLD_PORTABLE_V20_WORLD_V19` | Export V19's layout for a V19 save, plus a `world-edit-set.json` entry and the manifest field `worldEditSetSha256` (null for the game's world) |
| Stored set row | projection scope `TIERED_WORLD_EDIT_SET_V1` | One row a career, keyed by the set's hash |

No existing format was widened. 24 JSON Schemas were generated (703 to 727; the tiered count 222 to 246); the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` moved with comments.

### Code

- `packages/simulation/src/world-edit-set.ts`: seal, `wrapPlayerEditSet` (deterministic: the same player set always gives the same bytes), `applyWorldEditSet`, `checkWorldEditSet` with refusals R1 to R17 and warnings W1 to W5 and W7, `verifyWorldEditSet`, `worldEditCareerStart` and `verifyWorldEditCareer` (stage 10A section 3.7).
- `packages/simulation/src/player-lifecycle.ts`: `advancePlayerLifecycleAtSeasonClose` takes an optional `seasonCloseCeiling`; absent, nothing changes. Only active players' development uses it. Youth generation and the academy bump keep 86. The three-tier rollover passes lifecycle V4's ceiling (`tiered-economy.ts`).
- `packages/simulation/src/tiered-world-state.ts`: V19 creation, sealing and validation; `migrateTieredWorldStateV18ToV19`, a one-way upgrade at a season opening that changes only the label; created players' nations come from identity V3 wherever the ledger's are read (`careerNationality`).
- `packages/simulation/src/tiered-morale.ts` and `player-edit-set.ts`: a set may fix a player's five 8B traits (item 175 Q11). They replace the drawn traits at the first opening, before captains and bonds.
- `packages/persistence`: V19 load, save and checkpoint paths; the stored set row (a commit of an identity V3 state without its row is refused); `loadWorldEditSet`; export V20 and its import. The import takes a `checkWorldEdit` callback. The runtime uses it to re-apply the set before anything is stored, because the persistence package may not import the simulation package.
- `apps/web/src/tiered`: every new career is V19. The new-career page has a "World" choice. It offers the game's world or any saved three-tier player edit set, and shows the reasons a set cannot be used. A career from a set shows its marking in the masthead ("Custom world", "Custom world, Unrestricted", "Custom names" or "Custom world (no ratings changed)") with the development line. With the Australian domestic names, the set's names win and the layer's club and home-ground entries move with tier swaps (items 175 Q13 and 197). Created players' nations are shown.
- `apps/web/src/editor`: a set can be made on the three-tier world, which is loaded the first time it is needed (`tiered-base.ts`). Such a set is checked as the world set a career would wrap it in: duplicate player names are refused, and each club needs 14 home and 6 foreign players. The editor shows the one-line development warning with the floor (W7, item 197) and has a traits control. Exhibitions still offer eight-team sets only.

### Not built in this stage

- Clubs, grounds and tier swaps are not edited in the UI (stage 10D). The format and `applyWorldEditSet` carry them, and the unit tests use them. A wrapped player set has none.
- Balance flags B1 to B3 (stage 10A section 2.3) are not computed.
- The shipped preset (item 190) is not built.
- The V18 to V19 upgrade is built and tested but not offered on the page. A V18 career plays on as V18 (section 7, Q4).
- E3 import and export of sets, and eight-team careers, are out of scope.

## 2. Readings of the owner's decisions

- **Item 194, whose ceiling.** The ceiling follows the set's declared mode: Realism 95, Unrestricted 100. A Name Correction set changes no rating, so its career keeps lifecycle V3 and model V1, with today's rule and 86. The career is still identity V3 and marked "Custom names". [Inference] Item 194 says "the edit mode's maximum"; Name Correction has no rating range of its own. Q1 asks the owner to confirm.
- **Item 194, a set with no rating edits.** A Realism set that only renames, or is empty, still gives the 95 ceiling to every player, because the career is "started from an edit set". The shipped preset (item 190, no rating edits) would therefore develop to 95 too. Q1 asks.
- **Item 195.** `editedPlayerIds` (ratings changed, or created) is fixed at creation and kept in model V2. With item 194 it decides only `ratingEdited` and the "Custom world" marking.
- **Item 196.** An unedited new career is V19 with lifecycle V3: the unit test shows it is the V18 career byte for byte apart from the version label and the hash over it.
- **Item 197.** Floor 18, stated in the editor's line; layer club entries swap with the clubs; swaps in pairs of clubs with the same home nation in different starting tiers; duplicate names refused on the three-tier base; a created player without a nation takes the replaced player's; player edits first, swaps last.
- **Model V2 field names.** The stage 10A sketch had `EDITED_PLAYERS_MODE_MAX` and `editedPlayerCeiling`. Item 194 makes the ceiling apply to every player, so the build names them `ALL_PLAYERS_MODE_MAX` and `seasonCloseCeiling`. Q2 asks.

## 3. Tests

`tests/unit/world-edit-set.test.ts` (new, 18 tests):
- the format in Zod and in the generated JSON Schema (strict AJV 2020-12), the seal, and wrap determinism;
- the Realism pitch range equals the pinned pack's;
- an empty set gives the base world;
- apply order (an edited and a created player move with a swapped squad);
- refusals R7, R9, R10, R12, R14 and R17, and warnings W1, W5 and W7;
- the season-close boundaries: 95 and 87 become 86 under today's rule; 95 stays above 86 with the 95 ceiling; 100 stays above 95 with the 100 ceiling; 10 rises to at least 18 under every rule;
- one three-tier rollover of an edited world on lifecycle V4 and V3: the edited 90 stays above 86 on V4 and is 86 on V3, and every other difference is a rating that V3 stopped at 86;
- V19 against V18, and the upgrade;
- an edited career's identity, lifecycle, effective world and traits;
- refusal of a different set, and of a set on V18;
- a Name Correction set;
- save, load, play a day, export V20 and import, byte-stable from the first import on;
- the page's runtime: the choices, the club names, marking, reopening, export and import, and the layer swap with the set's names winning;
- the editor's trait words match the career's.

## 4. Item 194 measured

MEASUREMENT_PLACEHOLDER

## 5. Checks

CHECKS_PLACEHOLDER

## 6. Bundle budgets

BUDGETS_PLACEHOLDER

## 7. Questions for the owner

Each question has options and a recommendation. Nothing here is decided by this build.

- **Q1. Item 194 for sets without rating edits, and for Name Correction.** As built, any Realism or Unrestricted set gives every player the mode's ceiling. That includes a set with no rating edits and the future shipped preset (item 190). A Name Correction set keeps today's rule (86). Options:
  - (a) as built;
  - (b) the ceiling only when the set has rating edits or created players (`ratingEdited`), otherwise today's rule;
  - (c) Name Correction also at 95.
  
  **Recommended: (b).** An unedited or name-only world would then develop exactly as the game's world. The preset would raise nothing (item 192 Q4), and the measurement in section 4 shows the ceiling alone changes unedited players. [Inference] (b) needs no new format: model V2 already records the edited players. Only the choice at creation changes, so it is cheap to adopt before merge.
- **Q2. Model V2's field names.** The build has `ceilingRule: "ALL_PLAYERS_MODE_MAX"` and `seasonCloseCeiling`, where stage 10A sketched `EDITED_PLAYERS_MODE_MAX` and `editedPlayerCeiling`. **Recommended: accept the built names.** They describe item 194's rule, and the format is not yet released.
- **Q3. Approval of the new formats** in section 1: world edit set V1, wrap V1, identity V3, lifecycle model V2, lifecycle state V4, world state V19 with its match day, stored opening V10, export V20, and the stored set row. **Recommended: approve as built.** No existing format is widened, every version is new, and old saves load as before (the V18 and earlier load paths are unchanged).
- **Q4. Offer the V18 to V19 upgrade on the page?** It changes only the label, so it adds nothing a V18 player can use until world editing of an existing career exists. **Recommended: do not offer it now.** Keep the tested function for a later stage.
- **Q5. Youth and the academy under item 194.** As built, youth prospects are generated and bumped within 18 to 86 in every career. They can grow past 86 only after promotion, at season closes. Options:
  - (a) as built;
  - (b) the mode's ceiling for the academy bump too.
  
  **Recommended: (a).** Item 194 speaks of development at the season close, and generated players stay on today's footing.
- **Q6. Balance flags B1 to B3** are not computed in this stage. **Recommended: build them with stage 10D**, when clubs and swaps can be edited in the UI. A player-only set cannot move a club's top 11 much. [Unverified]
- **Q7. The 20-season soak and the 21-season import within 768 MiB** (stage 10A test list). This build ran 10 seasons of three careers (section 4). **Recommended: run the 20-season pair in CI or on a quiet machine before the shipped preset, not before this merge.**
- **Q8. Budget raise.** See section 6 (decision 201): the measured sizes, rounded up to the next 100, in a budget-only commit.
