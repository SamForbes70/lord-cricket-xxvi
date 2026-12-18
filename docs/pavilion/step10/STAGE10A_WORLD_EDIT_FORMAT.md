# Stage 10A: the world edit format and the shared career version plan

Format page for the owner, plan step 10 stage 10A ([options page](STEP10_WORLD_PACK_EDITOR_OPTIONS.md), section 7). Docs only: nothing is built, no schema is added to `packages`, and no persisted format changes. Code read on `main` at `d1c6f62` (18 December 2026). Read from branches that are not merged, with `git show origin/<branch>:<path>`: the owner's items 188 to 193 on `decisions/editor-development-rule` at `00e7da4` (draft pull request 339, `docs/decisions/OWNER_DECISIONS_2026-12-07.md`), the Player Editor E2a contract and build note on `editor/e2a` at `6fb17fb` (draft pull request 331: `packages/contracts/src/player-edit-set.ts`, `packages/simulation/src/player-edit-set.ts`, `docs/pavilion/editor/STAGE_E2A_BUILD.md`), and stage 8B's world state V17 on `step8/traits` at `30db214` (draft pull request 318, `packages/contracts/src/tiered-traits.ts`). A `file:line` without a branch is on `main` at `d1c6f62`. Anything not checked in code is marked [Inference] or [Unverified].

**Headline.** `LC_WORLD_EDIT_SET_V1` is a small sealed record over a pinned base world (`fictional-eight-01` or `fictional-tiers-24-01`): club names and colours, ground names and four pitch values, same-nation tier swaps, nationalities for created players, and one `LC_PLAYER_EDIT_SET_V1` carried byte for byte. Every id in it names the base world's thing; the tier swaps are applied last and move whole clubs (with their squads and home grounds) between ids, so every id convention, schedule and save rule of the three-tier career stays as it is. New three-tier careers from an edit set need five new versions (identity V3, tiered lifecycle state V4 with lifecycle model V2, and the next free world state with its match-day, stored-opening and export versions); no existing persisted format is widened. The lifecycle model V2 is the owner's rule B: at each season close, every rating of a player whose ratings were edited (or who was created) is clamped to 18 to 95 (100 for an Unrestricted set) instead of 18 to 86; everyone else keeps 86, which this page recommends and asks the owner to confirm (Q1). Ten owner questions close the page (section 5).

## 0. What this page applies

| Item | Decision | Where it shows here |
| --- | --- | --- |
| 174 | Realism ratings up to 95; a rating above 86 must not be pulled back at the first close; a new, versioned development rule for careers with edited players | Section 4 |
| 175 | Q1 step 10 builds on the same edit set; Q2 JSON and CSV; Q4 ratings and roles for new games only; Q6 exhibitions and new three-tier careers, eight-team career names only, scenarios never; Q9 Unrestricted allowed in careers, marked for good; Q13 name layer and edit set combine, the edit set's names winning | 1.1, 1.8, 3.3 |
| 182, 193 | Edited abilities reach exhibitions through `LC_ROSTER_IMPORT_V1`; every converted player marked user supplied | 1.12 |
| 188 | Rule B: edited players' ratings may rise to the edit mode's maximum, 95 Realism, 100 Unrestricted | Section 4 |
| 189 | The rule applies to every new three-tier career started from an edit set with ability edits, and only those; Unrestricted follows the same rule; built inside E2b as a new lifecycle model version inside a new tiered lifecycle state version; the editor's warning one line; the Realism total stays 810 | 3.2, 3.3, section 4 |
| 190 | team-05 answered by a shipped preset world edit set over `fictional-tiers-24-01`, raising no balance flag | 1.2 (`origin`), Q7 |
| 191 | This format first; E2b and stage 10D share one identity and one world state version that takes a world edit set; a player-only set is a world edit set with no club or ground entries | Section 3, 3.5 |
| 192 | Q1 what may change; Q2 this format, carrying the player edit set unchanged; Q4 balance flags warn only with the page's thresholds, shipped presets raise none; Q5 measured checks offline; Q6 nation rules hard in every mode; Q8 eight-team career names and colours only; Q9 three CSV files; Q10 no real-name check on private worlds; Q11 pitch values inside the shipped range in Realism, 0 to 10,000 with a warning in Unrestricted | Sections 1 and 2 |

## 1. The format: `LC_WORLD_EDIT_SET_V1`

### 1.1 Principles

1. **The base world is never written.** The effective world is a pure function `applyWorldEditSet(base, set)`; an empty set is the base world; restoring a field deletes its key, restoring a club, ground or swap deletes its entry.
2. **Every id names the base world's thing.** `clubs[].teamId`, `grounds[].groundId`, every player id and every `teamId` inside the embedded player edit set refer to the base world as shipped. Only `tierSwaps` moves content between ids, and it is applied last (1.6).
3. **The player edit set is carried unchanged** (item 192 Q2): the same schema, the same seal, the same checks; this format never reaches inside it except to read it.
4. **Hash-sealed like the player edit set**: SHA-256 of the canonical JSON of every other field (1.9).
5. **Canonical order**: every array keyed by an id is sorted by that id in code-point order, one entry an id, so equal content always has equal bytes and equal hashes.
6. **Nothing here is random or reads the clock.** The writer passes `now`.

### 1.2 Fields

| Field | Type and limits | Notes |
| --- | --- | --- |
| `worldEditSetVersion` | literal `"LC_WORLD_EDIT_SET_V1"` | Older builds refuse any other value |
| `worldEditSetId` | `^ws-[a-f0-9]{16}$` | Made once at creation, never changes. Random for a set made in the editor; derived for a wrapped player edit set (3.5) and for a shipped preset |
| `origin` | `"EDITOR"` \| `"PLAYER_SET_WRAP"` \| `"SHIPPED_PRESET"` | How the set came to be. A shipped preset is committed in `packages/data` with its own pin (item 190) |
| `label` | `^[\s\S]{1,80}$` (1 to 80 code points), no control characters, no surrounding spaces | As the player edit set's label |
| `baseWorldPackId` | `"fictional-eight-01"` \| `"fictional-tiers-24-01"` | Same enum as `LC_PLAYER_EDIT_SET_V1` |
| `baseWorldCanonicalSha256` | 64 lowercase hex | Must equal the pin of `baseWorldPackId` (`packages/data/src/world-pins.ts:2-30`) |
| `mode` | `"NAME_CORRECTION"` \| `"REALISM"` \| `"UNRESTRICTED"` | The declared mode; it must be at least as permissive as every part needs (2.1, R12) and at least the embedded player set's mode |
| `createdAt`, `modifiedAt` | ISO 8601 date-time | `modifiedAt` not before `createdAt` |
| `clubs` | array, at most 24 (8 on the eight-team base), sorted by `teamId` | One entry a club: `{ teamId, name?, colours? }`, at least one of `name` and `colours` |
| `clubs[].name` | `^[\s\S]{1,80}$`, no control characters (U+0000 to U+001F, U+007F to U+009F), no surrounding spaces | The rules of `apps/web/src/world/new-game-world.ts:12-18` |
| `clubs[].colours` | tuple of two strings `^#[0-9A-F]{6}$` | Uppercase only, so one colour has one spelling (the shipped packs use uppercase); stricter than `TeamSchema`'s `^#[a-fA-F0-9]{6}$` (`packages/contracts/src/configuration.ts:38-41`), which still accepts the result |
| `grounds` | array, at most 24 (8), sorted by `groundId` | `{ groundId, name?, pitchPrior? }`, at least one of the two |
| `grounds[].name` | as `clubs[].name` | |
| `grounds[].pitchPrior` | object with at least one of `seamBp`, `turnBp`, `variabilityBp`, `moistureBp`, each an integer | Ranges by mode in 1.5. `wearPoints` (0 on every shipped ground) is not editable; sector radii and outfield speed are not in the format (item 192 Q1) |
| `tierSwaps` | array, at most 8, sorted by `teamIdA`; three-tier base only | `{ teamIdA, teamIdB }`, `teamIdA` before `teamIdB` in code-point order; rules in 1.7 |
| `createdNationality` | array, at most 200, sorted by `playerId`; three-tier base only | `{ playerId, nationId }`: `playerId` a created player (`^ed-[a-f0-9]{12}$`) of the embedded set, `nationId` `nation-01` to `nation-08`. A created player without an entry takes the nationality of the player he replaces (1.8) |
| `history` | array, at most 2,000, oldest dropped | `{ seq, at, targetId, path, before, after }` for club, ground and swap edits, the shape of the player set's history (`seq` from 1, `path` `^[A-Za-z0-9_.]{1,64}$`, values a string up to 80, an integer 0 to 10,000, or null). Player edits keep their own history inside the player set |
| `players` | a complete, sealed `LC_PLAYER_EDIT_SET_V1`, unchanged | Its `baseWorldPackId` and `baseWorldCanonicalSha256` must equal this set's. An empty player set (no overrides, created players or traits) is allowed |
| `worldEditSetSha256` | 64 lowercase hex | The seal (1.9) |

Size: the whole file at most 2,000,000 bytes of strict UTF-8 (the world copy limit, `MAX_COPY_BYTES`, `apps/web/src/world/WorldEditor.tsx:5`). [Inference] A three-tier set at its limits (480 overrides with every rating, 200 created players, 5,000 player history entries) is near 2,000,000 bytes, mostly history; the editor drops the oldest history entries before it refuses a save for size.

### 1.3 Zod-style description

The sketch reuses the existing schemas by name; `PlayerEditSetV1Schema` is the E2a schema exactly as it is on `editor/e2a`.

```ts
// Sketch for the owner; not code in packages.
export const WORLD_EDIT_SET_V1_VERSION = "LC_WORLD_EDIT_SET_V1" as const;
export const WORLD_EDIT_MAX_BYTES = 2_000_000;
export const WORLD_EDIT_MAX_HISTORY = 2000;

// The shipped range of the 24 grounds of fictional-tiers-24-01, which include the eight grounds of fictional-eight-01.
export const WORLD_EDIT_REALISM_PITCH_RANGE_V1 = {
  seamBp: [3592, 7483], turnBp: [3602, 7403], variabilityBp: [3729, 6441], moistureBp: [3545, 6346],
} as const;

const WorldEditSetIdSchema = z.string().regex(/^ws-[a-f0-9]{16}$/);
const EditNameSchema = z.string().regex(/^[\s\S]{1,80}$/u);           // + control-character and spacing rules (R6)
const UpperColourSchema = z.string().regex(/^#[0-9A-F]{6}$/);

const ClubEditSchema = z.strictObject({
  teamId: IDSchema,
  name: EditNameSchema.optional(),
  colours: z.tuple([UpperColourSchema, UpperColourSchema]).optional(),
});                                                                   // refine: name or colours present

const PitchEditSchema = z.strictObject({
  seamBp: BasisPointsSchema.optional(),                              // 0 to 10,000; mode range checked in R10
  turnBp: BasisPointsSchema.optional(),
  variabilityBp: BasisPointsSchema.optional(),
  moistureBp: BasisPointsSchema.optional(),
});                                                                   // refine: at least one key

const GroundEditSchema = z.strictObject({
  groundId: IDSchema,
  name: EditNameSchema.optional(),
  pitchPrior: PitchEditSchema.optional(),
});                                                                   // refine: name or pitchPrior present

const TierSwapSchema = z.strictObject({ teamIdA: IDSchema, teamIdB: IDSchema }); // refine: teamIdA < teamIdB

const CreatedNationalitySchema = z.strictObject({
  playerId: z.string().regex(/^ed-[a-f0-9]{12}$/),
  nationId: NationIdSchema,                                           // nation-01 .. nation-08
});

const WorldEditHistoryEntrySchema = z.strictObject({
  seq: CounterSchema.min(1),
  at: z.iso.datetime(),
  targetId: IDSchema,                                                 // a teamId or groundId
  path: z.string().regex(/^[A-Za-z0-9_.]{1,64}$/),
  before: z.union([z.string().max(80), z.number().int().min(0).max(10000), z.null()]),
  after: z.union([z.string().max(80), z.number().int().min(0).max(10000), z.null()]),
});

export const WorldEditSetV1CoreSchema = z.strictObject({
  worldEditSetVersion: z.literal(WORLD_EDIT_SET_V1_VERSION),
  worldEditSetId: WorldEditSetIdSchema,
  origin: z.enum(["EDITOR", "PLAYER_SET_WRAP", "SHIPPED_PRESET"]),
  label: z.string().regex(/^[\s\S]{1,80}$/u),
  baseWorldPackId: z.enum(["fictional-eight-01", "fictional-tiers-24-01"]),
  baseWorldCanonicalSha256: HashSchema,
  mode: PlayerEditModeSchema,                                         // the E2a enum, reused
  createdAt: z.iso.datetime(),
  modifiedAt: z.iso.datetime(),
  clubs: z.array(ClubEditSchema).max(24),
  grounds: z.array(GroundEditSchema).max(24),
  tierSwaps: z.array(TierSwapSchema).max(8),
  createdNationality: z.array(CreatedNationalitySchema).max(200),
  history: z.array(WorldEditHistoryEntrySchema).max(WORLD_EDIT_MAX_HISTORY),
  players: PlayerEditSetV1Schema,                                     // LC_PLAYER_EDIT_SET_V1, unchanged, sealed
});
// superRefine (structural only; the rules that need the base world are in section 2):
//   clubs, grounds, tierSwaps, createdNationality sorted by key, keys unique;
//   players.baseWorldPackId === baseWorldPackId and players.baseWorldCanonicalSha256 === baseWorldCanonicalSha256;
//   modifiedAt >= createdAt; on fictional-eight-01: clubs and grounds at most 8, tierSwaps and createdNationality empty.

export const WorldEditSetV1Schema = WorldEditSetV1CoreSchema.extend({ worldEditSetSha256: HashSchema });
```

### 1.4 JSON Schema 2020-12 sketch

As the project generates its AJV schemas from Zod (`npm run schemas`), the generated schema would look like this. The cross-field rules (sorting, uniqueness, base match, ranges by mode) are not expressible here and are checked in code (section 2).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "lcxxvi:WorldEditSetV1Schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["worldEditSetVersion", "worldEditSetId", "origin", "label", "baseWorldPackId", "baseWorldCanonicalSha256",
               "mode", "createdAt", "modifiedAt", "clubs", "grounds", "tierSwaps", "createdNationality", "history",
               "players", "worldEditSetSha256"],
  "properties": {
    "worldEditSetVersion": { "const": "LC_WORLD_EDIT_SET_V1" },
    "worldEditSetId": { "type": "string", "pattern": "^ws-[a-f0-9]{16}$" },
    "origin": { "enum": ["EDITOR", "PLAYER_SET_WRAP", "SHIPPED_PRESET"] },
    "label": { "type": "string", "pattern": "^[\\s\\S]{1,80}$" },
    "baseWorldPackId": { "enum": ["fictional-eight-01", "fictional-tiers-24-01"] },
    "baseWorldCanonicalSha256": { "$ref": "#/$defs/hash" },
    "mode": { "enum": ["NAME_CORRECTION", "REALISM", "UNRESTRICTED"] },
    "createdAt": { "type": "string", "format": "date-time" },
    "modifiedAt": { "type": "string", "format": "date-time" },
    "clubs": {
      "type": "array", "maxItems": 24,
      "items": {
        "type": "object", "additionalProperties": false, "required": ["teamId"], "minProperties": 2,
        "properties": {
          "teamId": { "$ref": "#/$defs/id" },
          "name": { "$ref": "#/$defs/name" },
          "colours": { "type": "array", "prefixItems": [{ "$ref": "#/$defs/colour" }, { "$ref": "#/$defs/colour" }],
                       "minItems": 2, "maxItems": 2, "items": false }
        }
      }
    },
    "grounds": {
      "type": "array", "maxItems": 24,
      "items": {
        "type": "object", "additionalProperties": false, "required": ["groundId"], "minProperties": 2,
        "properties": {
          "groundId": { "$ref": "#/$defs/id" },
          "name": { "$ref": "#/$defs/name" },
          "pitchPrior": {
            "type": "object", "additionalProperties": false, "minProperties": 1,
            "properties": {
              "seamBp": { "$ref": "#/$defs/bp" }, "turnBp": { "$ref": "#/$defs/bp" },
              "variabilityBp": { "$ref": "#/$defs/bp" }, "moistureBp": { "$ref": "#/$defs/bp" }
            }
          }
        }
      }
    },
    "tierSwaps": {
      "type": "array", "maxItems": 8,
      "items": { "type": "object", "additionalProperties": false, "required": ["teamIdA", "teamIdB"],
                 "properties": { "teamIdA": { "$ref": "#/$defs/id" }, "teamIdB": { "$ref": "#/$defs/id" } } }
    },
    "createdNationality": {
      "type": "array", "maxItems": 200,
      "items": { "type": "object", "additionalProperties": false, "required": ["playerId", "nationId"],
                 "properties": { "playerId": { "type": "string", "pattern": "^ed-[a-f0-9]{12}$" },
                                 "nationId": { "enum": ["nation-01", "nation-02", "nation-03", "nation-04",
                                                        "nation-05", "nation-06", "nation-07", "nation-08"] } } }
    },
    "history": {
      "type": "array", "maxItems": 2000,
      "items": { "type": "object", "additionalProperties": false,
                 "required": ["seq", "at", "targetId", "path", "before", "after"],
                 "properties": { "seq": { "type": "integer", "minimum": 1 }, "at": { "type": "string", "format": "date-time" },
                                 "targetId": { "$ref": "#/$defs/id" },
                                 "path": { "type": "string", "pattern": "^[A-Za-z0-9_.]{1,64}$" },
                                 "before": { "$ref": "#/$defs/historyValue" }, "after": { "$ref": "#/$defs/historyValue" } } }
    },
    "players": { "$ref": "lcxxvi:PlayerEditSetV1Schema" },
    "worldEditSetSha256": { "$ref": "#/$defs/hash" }
  },
  "$defs": {
    "hash": { "type": "string", "pattern": "^[a-f0-9]{64}$" },
    "id": { "type": "string", "minLength": 1, "maxLength": 128, "pattern": "^(?!(?:constructor|prototype)$)[A-Za-z0-9][A-Za-z0-9_.:-]*$" },
    "name": { "type": "string", "pattern": "^[\\s\\S]{1,80}$" },
    "colour": { "type": "string", "pattern": "^#[0-9A-F]{6}$" },
    "bp": { "type": "integer", "minimum": 0, "maximum": 10000 },
    "historyValue": { "anyOf": [{ "type": "string", "maxLength": 80 }, { "type": "integer", "minimum": 0, "maximum": 10000 }, { "type": "null" }] }
  }
}
```

The `id` pattern is `IDSchema`'s (`packages/contracts/src/core.ts:9-13`). The name pattern counts code points with the `u` flag in Zod; the AJV form is generated with `unicode` handling as the existing name schemas are [Inference: as `NameSchema`, `core.ts:28`].

### 1.5 Limits in one table

| Limit | Value | Source |
| --- | --- | --- |
| Label, club, ground names | 1 to 80 code points, no control characters, no surrounding spaces | `new-game-world.ts:12-18`; E2a `nameProblem` |
| Name uniqueness | Three-tier base: club names, ground names and player names unique on the effective world (refused). Eight-team base: duplicate player names warn, as E2a does; duplicate club or ground names refused | `packages/data/src/tiered-world.ts:72`; Q8 |
| Colour | `#` and six uppercase hex digits, two a club | 1.2 |
| Pitch, Realism | seam 3,592 to 7,483; turn 3,602 to 7,403; variability 3,729 to 6,441; moisture 3,545 to 6,346 (inclusive) | Measured for this page from `packages/data/worlds/fictional-tiers-24-01.json` (section 6); the eight-team world's grounds lie inside it (seam 3,946 to 7,299, turn 3,602 to 6,651, variability 3,840 to 6,441, moisture 4,016 to 5,995); item 192 Q11 |
| Pitch, Unrestricted | 0 to 10,000 each, with a warning outside the Realism range | Item 192 Q11 |
| Pitch, Name Correction | Not editable | |
| Clubs, grounds entries | At most 24 each (8 on the eight-team base), one a club or ground | |
| Tier swaps | At most 8 (one a nation), three-tier base only | 1.7 |
| Created nationalities | At most 200 (the player set's created limit) | E2a `PLAYER_EDIT_MAX_CREATED` |
| World history | At most 2,000, oldest dropped | |
| Player edit set | E2a's own limits: 2,000 overrides, 200 created, 5,000 history entries; Realism 10 to 95, format spread 37, T20 total 810, keeper 55, ages 17 to 39, sectors 200 to 1,000; Unrestricted 0 to 100 | E2a `player-edit-set.ts` (contract lines 30-32, rules in the simulation file) |
| File | 2,000,000 bytes, strict UTF-8 | 1.2 |

### 1.6 The effective world, in order

`applyWorldEditSet(base, set)`:

1. **Base check.** `hash(base)` equals `set.baseWorldCanonicalSha256`, which equals the pin; the player set's base equals the same.
2. **Players.** `W1 = applyPlayerEditSet(base, set.players)`, the E2a function unchanged: overrides merged, created players in place of the players they replace, transfers, players in code-point id order.
3. **Clubs and grounds.** `W2` is `W1` with each club entry's name and colours and each ground entry's name and pitch values set, by base id.
4. **Tier swaps**, in array order (1.7): `W3`.
5. **Pack id.** The effective world keeps the base `packId`. [Inference] The three-tier career refuses any other pack id at creation (`packages/simulation/src/tiered-world-state.ts:725`), and a career's `lifecycle.activeWorld` already changes content every season under the same pack id; the effective world is told apart by its canonical hash, which the career identity records (3.2).

**Deviation from the options page.** Its sketch applied swaps before the player edits (options page 3.1). This page applies them last so that the embedded player set is checked by E2a's own checker against the pinned base exactly as E2a stores it, and so that every id in the set means one thing: the base world's club, ground or player. A transfer to `team-05` is a transfer to the shipped team-05's squad, which then moves with team-05's content if team-05 is swapped. The editor shows clubs by their effective tier and name and translates to base ids [Inference: a screen concern for 10C].

**Effective nationality** (three-tier base only), a pure function used by validation and by the career: the base nation pack's `nationality` map (`fictional-nations-08-01`, unchanged and still pinned), minus every player a created player replaces, plus each created player's nation: his `createdNationality` entry if present, otherwise the nation of the player he replaces. `clubHomeNation` is unchanged, because a swap only exchanges clubs of the same home nation.

### 1.7 Same-nation tier swaps

A swap `{ teamIdA, teamIdB }` exchanges the **content** of two clubs between their ids:

- the two team records exchange `name`, `colours` and `squadIds`;
- their home grounds (`ground-NN` for `team-NN`, `packages/data/src/tiered-world.ts:65`) exchange `name`, `pitchPrior`, `sectorRadiiCm` and `outfieldSpeedBp`;
- ids, the id order and `clubHomeNation` do not change.

So the club the user knows as "team-13's content" starts in tier 1 at id `team-05`, with its squad and its ground, and every rule that reads ids (initial tiers `team-01..08`, `09..16`, `17..24`; schedules from ids; `team-NN` at home at `ground-NN`; history rows by id) stays as it is.

Rules (refused otherwise): three-tier base only; both ids exist; the two clubs have the same home nation in the base nation pack; they start in different tiers; each club appears in at most one swap (so at most one swap a nation, at most 8). A three-way rotation of a nation's three clubs cannot be written (Q6).

Two consequences for the build [Inference]: a swapped club takes the starting budget and economy figures of the tier it now starts in, because the tiered economy reads tiers by id; and a career with the Australian name layer shows names by id, so the layer's two club entries (club and ground display names) are exchanged by the same swap, as Q5 recommends.

### 1.8 How the player edit set is carried

- `players` is a complete `LC_PLAYER_EDIT_SET_V1` with its own `editSetSha256`, byte for byte what the Player Editor saves. No field is added, removed or reinterpreted.
- It is checked first with E2a's `checkPlayerEditSet(base, set.players)` and its declared mode; any error there is an error of the world set, reported with the player id and field as E2a reports it.
- E2a does not check the three-tier nation rules (options page 1.3); this format adds them on the effective world (2.1, R17).
- The player set's `traits` field (8B traits, item 175 Q11) is carried as is and refused on the eight-team base as E2a refuses it.
- Item 175 Q13: names from the world set (clubs, grounds) and from the player set (players) win over the name layer where both name the same club, ground or player.

### 1.9 Seal and hash scheme

The same scheme as the player edit set, with the same hasher (`createStateHasher`, `LC_CANONICAL_JSON_V1_SHA256`: SHA-256 of the canonical JSON, `packages/contracts/src/determinism.ts:9`, `:96`; `packages/simulation/src/determinism.ts:54-66`):

- `players.editSetSha256 = hash(players without editSetSha256)` (E2a, unchanged);
- `worldEditSetSha256 = hash(every field of the world set except worldEditSetSha256)`, the embedded player set **including** its own seal.

Verification order: strict schema; the player set's seal; the world set's seal; then the rules of section 2. Any change to a player edit therefore changes both seals. Created player ids stay E2a's `ed-` plus 12 hex of `hash(["LC_PLAYER_EDIT_ID_V1", editSetId, ordinal])`; the world set adds no new id kind except `ws-` set ids.

**Derived set ids** (no randomness): a wrapped player set gets `"ws-" + hash(["LC_WORLD_EDIT_WRAP_V1", players.editSetSha256]).slice(0, 16)` (3.5); a shipped preset gets `"ws-" + hash(["LC_WORLD_EDIT_PRESET_V1", presetName]).slice(0, 16)`, with the preset file pinned by file and canonical hash in `packages/data` as the packs are.

### 1.10 Base world pin

`baseWorldCanonicalSha256` must equal `FROZEN_WORLD_PINS.worldCanonicalSha256` for `fictional-eight-01` or `TIERED_WORLD_PINS.worldCanonicalSha256` for `fictional-tiers-24-01` (`packages/data/src/world-pins.ts:2-30`), and the loaded base must be the pinned bytes (`packages/simulation/src/tiered-world-bytes.ts:21-41` for three-tier; the bundled check of `validateDefaultWorld` for eight-team). A set over any other base is refused. A future pack (for example a `fictional-tiers-24-02`) would need a new enum value, so a new format version; item 190 chose a preset, so none is planned.

### 1.11 Storage

As E2a chose for player sets (build note, deviation 2): rows in the existing `settings` object store, keys `world-edit-set:v1:<worldEditSetId>` and backups `world-edit-set-backup:v1:<worldEditSetId>:<worldEditSetSha256>`, five backups a set, damaged rows listed rather than dropped. The database stays at version 1. A career keeps its own copy (3.2), so deleting or changing a set in the editor never reaches a career.

### 1.12 Exhibitions

Over either base, an edited world plays exhibitions through the roster import path of items 182 and 193: `W3` converted to `LC_ROSTER_IMPORT_V1`, which carries whole grounds, so pitch edits reach the match (options page 5); every player marked user supplied; T20 on the roster calibration. A set with only names and colours on the eight-team base may still use `LC_NEW_GAME_WORLD_COPY_V1`, as E2a does for names-only player sets. No exhibition format changes.

## 2. Validation

### 2.1 Refused (the set cannot be saved, imported or used)

Every refusal names the set, the club, ground or player id and the field.

| Code | Rule | Modes |
| --- | --- | --- |
| R1 | Strict schema (1.3); unknown fields refused; strict UTF-8; at most 2,000,000 bytes | All |
| R2 | The player set's seal, then the world set's seal, match their contents (1.9) | All |
| R3 | Base pack id and canonical hash equal the pin; the player set's base equals the world set's (1.10) | All |
| R4 | Every `teamId`, `groundId` and `playerId` exists in the base (a `createdNationality` id in the player set's `created`); keys unique; arrays sorted by key | All |
| R5 | Each club or ground entry changes at least one field; each `pitchPrior` at least one value | All |
| R6 | Names: 1 to 80 code points, no control characters, no surrounding spaces | All |
| R7 | Three-tier base: club, ground and player names unique on the effective world. Eight-team base: club and ground names unique | All |
| R8 | Colours: two, each `^#[0-9A-F]{6}$` | All |
| R9 | Name Correction: no pitch values, no tier swaps, no created nationality, and the player set in Name Correction | NAME_CORRECTION |
| R10 | Pitch values inside the Realism range of 1.5 | REALISM |
| R11 | Pitch values 0 to 10,000 | UNRESTRICTED |
| R12 | Declared mode at least as permissive as every part needs, and at least the player set's declared mode | All |
| R13 | The player set passes E2a's `checkPlayerEditSet` under its own declared mode, unchanged (ratings, spread, total 810, keeper, ages, sectors, roles and styles, squad rules, traits) | As the player set |
| R14 | Tier swaps: three-tier base; same home nation; different starting tiers; a club in at most one swap; `teamIdA` before `teamIdB` | REALISM, UNRESTRICTED |
| R15 | Eight-team base: no tier swaps, no created nationality, no traits | All |
| R16 | The effective world passes `validateWorldReferences` and the squad rules on every club: 20 players, two keepers, six who can bowl, three roles, every player in exactly one squad; both batting and both bowling hands (a warning only in Unrestricted, as E2a) | All |
| R17 | Three-tier nation rules on the effective world and effective nationality (item 192 Q6: hard in every mode): every player has one nation; every club has 14 players of its home nation and 6 foreign players from 6 different nations; 60 players a nation; one club of each nation in each starting tier (kept by R14) | All, three-tier |

The base pack's own provenance rules (carried clubs hold `p001` to `p160`, fictional provenance, generator manifest fields, `packages/data/src/tiered-world.ts:90-96`) describe the shipped file and are not re-run on the effective world; created players carry the provenance E2a gives them.

### 2.2 Warned (shown, never refuses)

| Code | Warning |
| --- | --- |
| W1 | A pitch value outside the Realism range (Unrestricted only) |
| W2 | A rating above 86, outside the range the calibrated match models were fitted on (E2a's warning, unchanged) |
| W3 | Duplicate player names on the eight-team base (E2a) |
| W4 | A club's two colours identical |
| W5 | The set is Unrestricted: careers and exhibitions from it are marked Unrestricted for good (item 175 Q9) |
| W6 | A swapped club starts with the budget of its new starting tier [Inference, 1.7] |
| W7 | The development line (item 189: one line): "In a career, edited players' ratings can rise to 95 (100 in Unrestricted) and fall with age from about 31; ratings below 18 rise to 18." Shown when the player set has rating edits (section 4; the last clause depends on Q4) |
| B1 | Balance: a club leads its starting tier's second club by more than 75 on the top 11 T20 skill sum **and** its top 15 is more than 3 years younger than the tier's mean top 15 age |
| B2 | Balance: a club's "five seasons on" top 11 lead over the second club exceeds 100 |
| B3 | Balance: tier means of the top 11 sums do not fall from tier 1 to tier 2 to tier 3 |

Balance measures, as the options page defines them (section 4.2, item 192 Q4): a player's T20 skill sum is timing, power, defence, rotation, control, movement and variation; a club's top 11 (top 15) is the sum of its 11 (15) best players by that sum; ages are taken in 2027, the three-tier start year (`apps/web/src/tiered/tiered-runtime.ts:92`), by birth year; the "five seasons on" column is stage 10B's expectation by age band, not a simulation. Tiers are the starting tiers after swaps. B1 to B3 are computed on the effective world for the three-tier base (B1 per tier of eight on the eight-team base; B3 not applicable). On the shipped pack B1 flags team-05 only (lead 90, 4.1 years younger, options page 1.5). A shipped preset (item 190) must raise none of B1 to B3 and passes the offline round robin and six-seed 20-season soak before it ships (item 192 Q5).

### 2.3 Where the checks run

| When | Checks |
| --- | --- |
| Saving in the editor | R1 to R17; warnings shown |
| Importing JSON or the three CSV files (10E) | R1 to R17 after conversion, then a preview with every change, the warnings and the balance report, then one all-or-nothing apply (options page 5) |
| Starting a three-tier career | R1 to R17 again on the stored set (the set may predate a newer build), then the career's own creation checks (3.7) |
| Loading or importing an edited career | 3.7 |

## 3. The shared career identity and version plan (item 191)

### 3.1 Where the chain stands

| Version | What it is | Where |
| --- | --- | --- |
| Identity V2 `LC_PERSISTENT_WORLD_IDENTITY_V2` | Pins `fictional-tiers-24-01`, `fictional-nations-08-01` and the competition literally | `packages/contracts/src/tiered-world-state.ts:155-165` |
| Lifecycle model V1 `LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V1` | `maxPermanentSkill` 86, floor 18; the version is a literal | `packages/contracts/src/player-lifecycle.ts:32`, `:73-87`; `packages/simulation/src/player-lifecycle.ts:119-143` |
| Lifecycle state V3 `LC_PLAYER_LIFECYCLE_STATE_V3_TIERED` | V2 core (which holds `model: FictionalPlayerLifecycleModelSchema`) with V2 retired records | `packages/contracts/src/tiered-lifecycle.ts:16`, `:32-35`; `player-lifecycle.ts:188` |
| World state V16 `LC_PERSISTENT_WORLD_STATE_V16_NAME_LAYER` | On `main`: V15 with the name layer; match-day V16, stored opening V7, export V17 | `packages/contracts/src/tiered-name-layer.ts:30-33` |
| World state V17 `LC_PERSISTENT_WORLD_STATE_V17_TRAITS` | Draft pull request 318: `nameLayer` nullable, so V17 serves careers with and without the layer; match-day V17, opening V8, export V18 | `origin/step8/traits:packages/contracts/src/tiered-traits.ts` lines 118-124 |
| World state V18 `..._V18_PRESS` | Stage 8C design, not built: from V17, opening V9, export V19 | `docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md` section 8.1 |
| Stage 9B | Options accepted (item 171), not designed in detail: the next world state, export and a tier match completion V3 | `docs/pavilion/step9/STEP9_WEATHER_PITCH_OPTIONS.md:173` |

### 3.2 The new versions

Called V(n) below: the next free world state number when E2b and 10D are built (V19 if 8C's V18 is merged first [Inference]). The numbers are fixed only at build time; the names are working names for the owner.

| New version | Content | Needed because |
| --- | --- | --- |
| `LC_WORLD_EDIT_SET_V1` | Section 1 | The format itself |
| Identity V3 `LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED` | Identity V2's fields unchanged (base pack, base hash, nation pack and competition still pinned literally, `baseSeed`, `originKind: "NEW_PERSISTENT_CAREER"`), plus `worldEdit: { worldEditSetId, worldEditSetSha256, origin, mode, ratingEdited (boolean), effectiveWorldCanonicalSha256, createdNationality: [{ playerId, nationId }] (at most 200, resolved, sorted) }` | Identity V2 pins the base world literally and has no place for an edit; the lifecycle reads a V1 view of the identity (`tiered-world-state.ts:115-121`), which stays as it is |
| Lifecycle model V2 `LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED` | Model V1's fields with the model V1 values, plus `ceilingRule: "EDITED_PLAYERS_MODE_MAX"`, `editedPlayerCeiling: 95 \| 100`, `editedPlayerIds: ID[]` (1 to 680: at most 480 base players and 200 created, sorted, unique) | Rule B (section 4); the model version is a literal stored in every lifecycle state (`player-lifecycle.ts:75`, `:188`) |
| Lifecycle state V4 `LC_PLAYER_LIFECYCLE_STATE_V4_TIERED_EDITED` | Lifecycle state V3's fields with `model` accepting model V2 only | Item 189; lifecycle V3 accepts model V1 only |
| World state V(n) `LC_PERSISTENT_WORLD_STATE_V{n}_WORLD_EDIT` | The chain head's fields at build time, with `worldIdentity` identity V2 **or** V3 and `lifecycle` lifecycle V3 **or** V4 (discriminated by their version fields) | The one world state that "takes a world edit set" (item 191) |
| Match-day V(n) `LC_PERSISTENT_WORLD_STATE_V{n}_WORLD_EDIT_MATCH_DAY` | As the head's match-day, with the V(n) opening | Every world state has one |
| Stored opening `LC_TIERED_STORED_OPENING_V{k}` | As the head's, with the lifecycle union (minus retired players, as V7 does) | As above (`tiered-name-layer.ts:105-113`) |
| Export `LC_PERSISTENT_WORLD_PORTABLE_V{n+1}_WORLD_V{n}` | The head's layout, `stateVersion` the V(n) pair, plus `worldEditSetSha256: hash \| null` and, when not null, one gzip entry `world-edit-set.json` holding the career's set | The export must carry the set (E1 design 4.3) |

**Where the set lives in a career.** The full set is stored once per career, unchanged, in its own row keyed by the career's save id and the set's hash (in the same store as the career's other immutable rows [Inference: the build picks the store E2b's persistence uses]), and once in the export. The world state carries only identity V3's reference and the resolved created nationalities, so a checkpoint never re-hashes up to 2,000,000 bytes of edit history. `stateSha256` covers the identity, and so the set by its hash.

**What does not change for an edited career.** Season seeds, tier schedules and the international calendar stay keyed on the base pins (`packages/simulation/src/tiered-season.ts:417`, `tiered-season-schedule.ts:59`, `tiered-international-calendar.ts:53`), so an edited and an unedited career with the same base seed draw from the same addresses [Inference: useful for paired soaks]. The nation pack stays the pinned one; created players' nations come from identity V3 and are read wherever the ledger's are merged today (`tiered-world-state.ts:824`, `:909`) [Inference: the build must add that one source]. The nationality ledger keeps `LC_NATIONALITY_LEDGER_ENTRY_V1` (its `reason` enum is not extended).

### 3.3 What selects them

| A new three-tier career started... | Identity | Lifecycle state and model | World state |
| --- | --- | --- | --- |
| with no edit set | V2 | V3, model V1 | V(n) under Q3 (a); the chain head before V(n) under Q3 (b) |
| from a world or player edit set with no rating edits (names, colours, grounds, pitch, tier swaps, transfers, roles, hands, styles, sectors, birth dates, traits) | V3, `ratingEdited: false` | V3, model V1: today's rule, byte for byte | V(n) |
| from a world or player edit set with rating edits (at least one of a player's 42 ratings different from the base, or any created player; Q2) | V3, `ratingEdited: true` | **V4, model V2** (rule B) | V(n) |
| eight-team career, exhibitions, scenarios, any existing career | unchanged | unchanged | unchanged |

Item 189 says the rule applies to "every new three-tier career started from an edit set with ability edits, and only those". This page reads "ability edits" as rating edits and created players (Q2): those are the only edits a ceiling acts on, and giving the 95 ceiling to a player whose only edit is a transfer or a role would change the development of ratings nobody edited, which the proposal measured as the career-wide 95 problem (51 of 3,308 player closes changed, `docs/pavilion/editor/EDITOR_DEVELOPMENT_RULE_PROPOSAL.md` section 3.4). Every edit set career, rating edits or not, needs identity V3, because its world differs from the pinned one.

### 3.4 One chain

Under Q3 (a), V(n) becomes the head for **every** new three-tier career, as V17 does for careers with and without the name layer (`nameLayer` nullable). An unedited career on V(n) holds identity V2 and lifecycle V3 with model V1, so it develops, plays and hashes its contents exactly as on the previous head; only the version labels differ. Later steps (8C press, 9B wash-outs, anything after) extend V(n) once and inherit both unions, instead of each adding an edited and an unedited version.

- If 8C (V18) is built first, V(n) = V19 extends V18. If E2b and 10D come first, V(n) = V18 and 8C's press version becomes V19 extending it; 8C's design then changes only its number and its parent [Inference].
- Existing careers are never offered an edited world: a world cannot change under a running career (options page 6). A label-only step from the previous head to V(n) (identity and lifecycle copied unchanged) is needed only as a link in the next feature's one-way upgrade chain, as V15 and V16 careers pass through 8B's upgrade (`STAGE8C_PRESS_DESIGN.md` section 8.2). It is not offered on its own.
- Older builds refuse V(n), identity V3, lifecycle V4 and model V2 as they refuse every newer literal.

### 3.5 A player-only set as a world edit set

E2b starts careers from player edit sets; under item 191 it does so through this format, so E2b and 10D are one path. `wrapPlayerEditSet(playerSet)` is pure and deterministic:

| Field | Value |
| --- | --- |
| `worldEditSetVersion` | `"LC_WORLD_EDIT_SET_V1"` |
| `worldEditSetId` | `"ws-" + hash(["LC_WORLD_EDIT_WRAP_V1", playerSet.editSetSha256]).slice(0, 16)` |
| `origin` | `"PLAYER_SET_WRAP"` |
| `label`, `baseWorldPackId`, `baseWorldCanonicalSha256`, `mode`, `createdAt`, `modifiedAt` | The player set's |
| `clubs`, `grounds`, `tierSwaps`, `createdNationality`, `history` | Empty (created players take the nation of the players they replace, 1.6) |
| `players` | The player set, unchanged |
| `worldEditSetSha256` | The seal (1.9) |

The same player set always wraps to the same bytes, so two careers from it record the same set hash. A wrapped set passes the same checks (2.1), including the nation rules E2a does not run: a player set whose transfers break the 14 home and 6 foreign rule is refused at career start with the club and the rule named. The player set itself is not changed or re-saved by wrapping.

### 3.6 Proof that no existing persisted format is widened

| Existing format | After E2b and 10D | Why it is not widened |
| --- | --- | --- |
| `WorldPackSchema`, `fictional-eight-01`, `fictional-tiers-24-01`, their manifests and pins | Unchanged | The effective world is computed, never written as a pack; the pins are read, not changed |
| `LC_NATION_PACK_V1` `fictional-nations-08-01` | Unchanged | Swaps keep home nations; created nations live in identity V3 |
| `LC_PLAYER_EDIT_SET_V1` | Unchanged | Embedded by reference to its own schema |
| `LC_NEW_GAME_WORLD_COPY_V1`, `LC_ROSTER_IMPORT_V1` | Unchanged | Exhibitions use them as items 182 and 193 decided |
| `LC_TIERED_NAME_LAYER_V1` and its reference | Unchanged | The swap permutation of Q5 is applied when names are shown, not stored |
| Identity V1 and V2 | Unchanged | Identity V3 is new; V(n) accepts V2 or V3 |
| Lifecycle model V1, lifecycle states V1 to V3 | Unchanged | Model V2 and state V4 are new; unedited careers keep V3 and model V1 byte for byte |
| World states V1 to V17 (and 8C's V18), their match-day, stored-opening and export versions | Unchanged | V(n) is a new literal; no reader of an existing version can meet identity V3 or lifecycle V4 |
| `LC_NATIONALITY_LEDGER_ENTRY_V1`, completed season records, rollover receipts, roster pack rows | Unchanged | [Inference] They hold ids, hashes and players, whose ratings may now be above 86 in an edited career; `RatingSchema` already bounds a rating, not 86. To be confirmed in the build by a contract test that parses an edited career's records with the existing schemas |
| `settings` store rows, database version 1 | Unchanged | New keys only (1.11), as E2a |

A union inside a new version (identity V2 or V3, lifecycle V3 or V4) is not a widening: the union exists only under the new world state literal, and every earlier literal keeps its exact schema.

### 3.7 Checks when an edited career is created, loaded or imported

- **Creation**: the set passes 2.1 on this build; identity V3's `effectiveWorldCanonicalSha256` equals `hash(applyWorldEditSet(base, set))`; the season 1 lifecycle's `activeWorld` hashes to it; `ratingEdited` and the lifecycle choice agree with 3.3; model V2's `editedPlayerIds` equal the set's rating-edited players and `editedPlayerCeiling` is 100 for an Unrestricted player set, otherwise 95.
- **Every load and import** (new error codes): the stored set's hash equals identity V3's (`WORLD_EDIT_SET_HASH`); re-applying it to the pinned base gives `effectiveWorldCanonicalSha256` (`WORLD_EDIT_EFFECTIVE_WORLD`); identity V2 with lifecycle V4, or identity V3 with a lifecycle that disagrees with `ratingEdited`, is refused (`WORLD_EDIT_LIFECYCLE_MISMATCH`); model V2's ids and ceiling equal what the set gives (`WORLD_EDIT_CEILING_MISMATCH`); the export's `world-edit-set.json` equals the stored set.
- **Marking** (E1 design 4.6): "Custom world" (and "Unrestricted" when so) on the continue card, the save lists, the season review, the honours board and the export file name; a shipped preset per Q7.

### 3.8 Tests the build must add (not run for this page)

Schema pins move in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts`. Round trip and seal of the format; every refusal R1 to R17 and warning W1 to B3 by fixture; apply order (a transfer to a swapped club); the wrap is deterministic and its set id stable; the Realism pitch range constant equals the range recomputed from the pinned pack; the shipped pack raises B1 for team-05 only; an empty world set gives the base world and an unedited career that develops identically to today's; model V2 with no edited player above 86 gives today's results for every player over several closes (the proposal's port-fidelity check as a unit test); boundary tests at 86, 87, 95 and 100 and at the floor 18; an edited career's world state hash fixture; export and import byte-stable; the 20-season soak with one edited and one unedited career, and the 21-season import within 768 MiB (`docs/PERFORMANCE_BUDGETS.md:26`).

## 4. Rule B as lifecycle model V2

Owner items 188 and 189; the measured rule is `EDITOR_DEVELOPMENT_RULE_PROPOSAL.md` section 3.2.

**Who is edited.** `editedPlayerIds` is fixed when the career is created: every player of the embedded player set who has an override in which at least one of his 42 ratings (14 ratings in each of T20, ODI and red ball) differs from the base value, and every created player (Q2). The list never changes during the career: a player keeps his place in it whatever club he moves to, and leaves it only by retiring. Youth prospects, generated free agents and every other player made during the career are not in it.

**The ceiling.** `editedPlayerCeiling` is 95 when the embedded player set's declared mode is Realism and 100 when it is Unrestricted (item 189: "Unrestricted values up to 100 follow the same rule"). A set in Name Correction has no rating edits, so no career with model V2 has one.

**The rule, at each season close.** For every active player P, every format and every one of the 14 ratings:

```
new rating = max(18, min(U(P), round(old rating + step)))
U(P) = editedPlayerCeiling   if P is in editedPlayerIds
U(P) = 86                    otherwise (model.maxPermanentSkill, as in model V1)
```

- It applies to **all 42 ratings** of an edited player, not only those that were edited (rule B as measured: "Upper bound = 95 for every player with an ability edit").
- The floor stays 18 for everyone (the proposal changes only the upper bound; Q4 asks about edited ratings set below 18).
- The step, the growth gates by age and T20 summary, ageing from 31, the seeded draws in the same order, and retirement are model V1's, unchanged (`packages/simulation/src/player-lifecycle.ts:840-1032`, `:1034-1075`).
- Players created by the career keep 86 at creation and in the academy's training bump (`player-lifecycle.ts:444`, `:460`, `:1170`; `squad-economy.ts:536-540`).
- Career creation does not clamp: an edited 95 starts the career at 95. [Unverified: the build must test that `createInitialTieredLifecycleState` leaves ratings as given; nothing in `packages/simulation/src/tiered-lifecycle.ts:121-135` clamps on the path read for this page.]

**What it does (measured in the proposal).** An edited 95 stays 95 until age takes it; a young player with one high rating grows past his edit (87 at 20 reaches 92 within eight closes, 90 at 20 reaches 95 in three); a player in the list edited at 86 or below can grow above 86 [Inference from the rule; not measured]. No unedited player changes: 0 of 3,308 player closes, on an unedited world and on an edited one.

**Unedited players in an edited career keep the ceiling of 86.** This page recommends it (Q1). The owner approved rule B for edited players; giving every player of an edited career the higher ceiling is the career-wide 95 the proposal rejected, which changed 51 of 3,308 unedited player closes (75 ratings, up to 89) and would mean the shipped players of an edited career develop differently from the same players in an unedited one.

**Code shape [Inference].** `clampSkill` takes its upper bound from the model and the player id; under model V1 the code path, draws and results stay exactly as now. Model V2's `maxPermanentSkill` stays 86 and is still what every other use of the ceiling reads.

## 5. Owner questions

**Q1. Do unedited players in an edited career keep the ceiling of 86?**
- (a) Yes: only players in `editedPlayerIds` get 95 (100). **(Recommended)** Matches rule B as approved ("edited players' ratings"); shipped players develop exactly as in an unedited career (0 of 3,308 closes changed).
- (b) No: every player of the career gets 95 (100). Trade-off: one ceiling for the career, but unedited players change (51 of 3,308 closes, up to 89), which item 174 set out to avoid.

**Q2. Which players count as "edited" for rule B, and which careers use model V2?**
- (a) Players with at least one rating different from the base, and every created player; a career uses model V2 when it has at least one such player. **(Recommended)** The ceiling acts only on ratings, so only rating edits need it.
- (b) Every player with any non-name edit (transfer, role, hands, style, sectors, birth date), as E2a's "ability edits" in exhibitions. Trade-off: closer to E2a's word, but a transferred player's unedited ratings then grow past 86.
- (c) Every player of any career started from an edit set. Trade-off: the same as Q1 (b).

**Q3. Do new careers without an edit set also start on V(n)?**
- (a) Yes: V(n) holds identity V2 or V3 and lifecycle V3 or V4, and every new three-tier career starts on it, as V17 does with the name layer. **(Recommended)** One chain; unedited careers keep today's rule and contents, only the version label changes; later steps add one version each, not two.
- (b) No: V(n) only for edit set careers; unedited careers stay on the previous head. Trade-off: unedited new careers keep today's label, but every later step (8C, 9B) needs an edited and an unedited version.

**Q4. Edited ratings below 18.** Realism allows 10 and Unrestricted 0; the floor of 18 lifts them to 18 at the first close.
- (a) Keep the floor of 18, as the approved proposal does, and say so in the editor's one line (W7). **(Recommended)** No rule beyond what item 189 approved; a weak player is still weak.
- (b) For edited players, a floor at the mode's minimum (10 or 0). Trade-off: keeps a deliberately weak edit, but is a second change to the rule.

**Q5. A tier swap in a career that also uses the Australian name layer.**
- (a) Exchange the two clubs' layer entries (club and ground display names) with the swap, so a club keeps its displayed name in its new tier. **(Recommended)** What the user sees follows the club they moved.
- (b) Refuse tier swaps when the layer is chosen. Trade-off: simpler, but the two choices cannot be combined.

**Q6. Tier swaps as pairs only?**
- (a) Yes: a club in at most one swap, so at most one swap a nation. **(Recommended)** Matches the CSV column `tierSwapWith` (options page 5) and item 192 Q1's "same-nation tier swaps".
- (b) Also three-way rotations of a nation's three clubs. Trade-off: every start order possible, but the CSV needs a different column and the editor a different control.

**Q7. The shipped preset (item 190).**
- (a) The preset uses only tier swaps and transfers, no rating edits (so model V1, today's rule), and a career from it is labelled with the preset's name instead of "Custom world". **(Recommended)** It is shipped content held to the balance checks, not the owner's private edit.
- (b) The preset may edit ratings and is marked "Custom world" like any edit set. Trade-off: more freedom to rebalance, but rule B then applies to the edited players and the career is marked custom.

**Q8. Duplicate names.**
- (a) Refused on the three-tier base (club, ground and player names), as the three-tier world validator and the name swapper require; on the eight-team base, club and ground names refused and player names warned, as E2a. **(Recommended)**
- (b) Warn everywhere. Trade-off: freer, but display names could no longer tell two players apart (`apps/web/src/tiered/display-names.ts:8-9`).

**Q9. A created player's nationality when none is given.**
- (a) The nationality of the player he replaces. **(Recommended)** A created player always stays in the replaced player's club, so every nation count is kept and a player-only set needs no new field.
- (b) Always required. Trade-off: explicit, but every player set with created players would need a world set to start a career.

**Q10. Apply order (a change from the options page's sketch).**
- (a) Player edits, then clubs and grounds, then tier swaps, every id naming the base world's thing (1.6). **(Recommended)** The embedded player set is checked by E2a's checker exactly as stored, and a swap moves the edited club whole.
- (b) Swaps first, as the options page sketched. Trade-off: ids in the player set would name post-swap clubs, so the same player set means different things over different swaps.

## 6. Evidence for this page

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Shipped pitch ranges (1.5) | `python3 -I` read-only script in the session's scratch area over `packages/data/worlds/fictional-tiers-24-01.json` and `fictional-eight-01.json`: minimum and maximum of each `pitchPrior` value; also the colour spelling, the longest names and `wearPoints` | `d1c6f62` | PASS (exit 0): values as in 1.5; colours uppercase; `wearPoints` 0 on all 24 grounds |
| No en or em dashes in this page | `python3 -I -c` check for U+2013 and U+2014 | branch head | PASS (exit 0) |
| `pr-gate` | Runs on push | branch head | See the pull request |
| Build, unit, browser, schema generation | | | NOT RUN: documentation only; no schema or code was added |
| Measurements of rule B | | | NOT RUN here; quoted from `EDITOR_DEVELOPMENT_RULE_PROPOSAL.md` sections 1 to 3 (`af395bd`) |
