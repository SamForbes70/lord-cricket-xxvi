# Plan step 10: a world pack editor. Options for the owner

Research paper only, read from `main` at `af395bd` (18 December 2026), with the Player Editor stage E2a read from branch `origin/editor/e2a` at `6fb17fb` (draft pull request #331, not merged) and stage 8B's world state V17 known only from draft pull request #318 (not merged). Nothing is built, decided or changed, and no build, test or simulation was run for this paper; the one set of numbers computed for it (section 1.5) is read from the committed world files with a read-only script. The owner decides; this paper brings evidence and recommendations. Anything not checked in code or in a cited source is marked [Inference] or [Unverified].

**Headline.** Today nobody can change a club's strength, a ground or which clubs start in which tier: the World Editor changes names and colours only, and the three-tier career has no editor at all. The cheapest sound path is a new, small, versioned **world edit set** that sits beside the pinned world (as the Player Editor's `LC_PLAYER_EDIT_SET_V1` does), carries that player edit set unchanged inside it, and adds club, ground and tier-start edits; a **strength and age report** runs on every edited world, because the team-05 imbalance came from youth as much as from strength and a strength-only check would not have singled it out. Existing careers, packs and formats stay as they are; new careers started from an edit set get one new identity version, shared with Player Editor stage E2b if the two are sequenced together. Eleven owner questions close the page (section 8).

## 1. What step 10 covers and what exists now

### 1.1 What the plan and the owner have said

- The repository does not hold the step list of the directive "Path to 85%+"; the 1 December record lists the owner's decisions on it, not its steps (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:1-41`). The name "world pack editor" for step 10 appears only in the Player Editor brief (`docs/pavilion/editor/PLAYER_EDITOR_BRIEF.md:53`, `:77`) and the E1 design (`docs/pavilion/editor/PLAYER_EDITOR_E1_DESIGN.md:359`), which itself marks it [Unverified] against a written source.
- Item 175, Q1: the Player Editor is "its own E2 and E3 track now, step 10 building on the same edit set later" (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:488`). Same item: CSV and JSON import and export are allowed (Q2); ratings and roles are edited for new games only, Name Correction at any time (Q4); exhibitions and new three-tier careers take edits, the eight-team career keeps its names-only copy, scenarios are never edited (Q6); Unrestricted is allowed in careers, marked for good (Q9); the name layer and an edit set combine, the edit set's names winning (Q13).
- Item 174: Realism allows ratings up to 95; a rating above the shipped ceiling of 86 must not be pulled back at the first season close, so careers with edited players need a new, versioned development rule, which "comes back to the owner with numbers before it is built" (`:487`; still open, `:521`).
- Item 176: team-05's title share comes from the world pack; "Whether a new career should open with one tier 1 club this far ahead is a later question for the owner, needing a new world pack version" (`:489`).
- Item 182: edited abilities reach exhibition matches through the existing roster import (`LC_ROSTER_IMPORT_V1`); no new save or match format; edited players are marked user supplied and T20 uses the roster calibration (`:505`).
- Standing rules: never widen a persisted format, add a new version (`AGENTS.md:51`); never migrate a save silently (`AGENTS.md:30`); a new persisted format goes to the owner first; the 768 MiB import memory budget is not raised (`docs/PERFORMANCE_BUDGETS.md:26`).

### 1.2 How world packs are defined, validated and loaded

| Part | What is there | Where |
| --- | --- | --- |
| Generic pack | `WorldPackSchema`: `packId`, `schemaVersion` literal `1.0.0`, players (1 to 10,000), teams (2 to 500), grounds, rule ids, provenance. Zod, with generated AJV 2020-12 JSON Schemas | `packages/contracts/src/configuration.ts:113-121` |
| Club | `TeamSchema`: id, name, squad ids (11 to 100), two colours. No short name, home ground or tier on the club | `configuration.ts:34-42` |
| Ground | `GroundSchema`: id, name, pitch prior (seam, turn, variability, moisture, wear), eight sector radii, outfield speed | `configuration.ts:43-49` |
| Player | `PlayerSchema`: id, name, birth date, hands, bowling style, role, 14 ratings per format, variations, shot sectors, exposure, provenance | `packages/contracts/src/core.ts:35-64` |
| Eight-team world | `fictional-eight-01`, 8 clubs, 8 grounds, 160 players, generator V1 from a recorded seed; pinned by file and canonical hash | `packages/data/src/world-pins.ts:2-11`; `packages/data/worlds/fictional-eight-01.json` (310,033 bytes) |
| Its validator | `validateDefaultWorld`: pins, exact counts and id order, home grounds from the manifest, 20 a squad, two keepers, six bowling-capable, three roles, both batting and bowling hands, fictional provenance, zero exposure | `packages/data/src/world.ts:24-75` |
| Three-tier world | `fictional-tiers-24-01`, 24 clubs, 24 grounds, 480 players, generator V2; tier 1 is the eight-team world unchanged, tiers 2 and 3 generated with skill offsets 1 and 3; pinned with the nation pack `fictional-nations-08-01` | `world-pins.ts:17-30`; `packages/data/worlds/fictional-tiers-24-01.manifest.json`; pack provenance line |
| Its validator | `validateTieredWorld`: the same squad rules, fixed ids `team-01..24`, `ground-01..24`, `p001..p480`, `team-NN` at home at `ground-NN`, initial tiers `team-01..08`, `09..16`, `17..24`, unique club, ground and player names, carried provenance; nation pack bound by canonical hash, one club of each nation in each tier, 14 home and 6 foreign players a club from six nations, 60 players a nation | `packages/data/src/tiered-world.ts:40-121` |
| Tiers | Held in the manifest (`initialTiers`, `tierSkillOffsets`) and the competition manifest, not in the pack | `packages/contracts/src/tiered-world.ts:81-127`; `packages/data/src/tiered-competition.ts:15-48` |
| Loading | Eight-team: the world text is bundled and checked by `validateDefaultWorld` when the module loads (`apps/web/src/career/world-state.ts:5-6`, `:98`, `:103`). Three-tier: the career worker fetches the pack, the manifest and the nation pack and checks bytes and hashes against the pins (`apps/web/src/tiered/tiered-career.worker.ts:1-4`, `:80-83`; `packages/simulation/src/tiered-world-bytes.ts:21-41`) |
| Literal pins | 18 schema fields fix the three-tier world, nation pack or competition id as literals, including the career identity V2 (`packages/contracts/src/tiered-world-state.ts:155-165`), the nation pack (`tiered-world.ts:69-78`) and the name layer (`tiered-name-layer.ts:70`); six simulation modules read `TIERED_WORLD_PINS` | grep over `packages/contracts/src` and `packages/simulation/src` |
| Audits | Offline scripts regenerate each pack byte for byte and check it, including a real-name check against a recorded list | `scripts/generate-fictional-world-v2.py`; `scripts/audit-fictional-world-v2.py:7-8`, `:174-179` |

### 1.3 What can already be edited

| Tool | What it changes | Limits | Where |
| --- | --- | --- | --- |
| World Editor | Club, ground and player names and club colours, for a new eight-team career or an exhibition; saved as `LC_NEW_GAME_WORLD_COPY_V1` (up to 2 MB) | Refuses any other change, including counts (`new-game-world.ts:19-27`); bound to the eight-team pin only (`:10`, `:47`); not offered for three-tier careers (used only at `apps/web/src/main.tsx:1717` and `apps/web/src/career/CareerApp.tsx:1410`, which shows a link to the three-tier screen instead, `:1400-1403`) | `apps/web/src/world/WorldEditor.tsx:5`, `:43`, `:69`; `apps/web/src/world/new-game-world.ts:9-52`; `packages/contracts/src/new-game-world.ts:5-10` |
| World copy in careers | The eight-team career plays its copy whole (`applyWorldCopyOverlay` returns the copy's world) | Names and colours only, as above | `packages/simulation/src/player-lifecycle.ts:183-186`, `:592` |
| Roster import | A whole user-supplied world (players, clubs, grounds) for imported-roster exhibitions and a one-season roster career; missing ratings filled with 50; provenance `USER_SUPPLIED`; 25 MB source limit | A roster career needs exactly 8 clubs and 8 grounds (`packages/simulation/src/roster-season-schedule.ts:25`); one season only (`apps/web/src/career/RosterCareerApp.tsx:164`); a squad needs a keeper and five bowlers (`packages/simulation/src/roster-import.ts:42`) | `packages/contracts/src/roster-import.ts:14-25`; `packages/simulation/src/roster-import.ts:17-53` |
| Player Editor E2a (draft #331) | `LC_PLAYER_EDIT_SET_V1`: per-player overrides (identity, hands, style, role, the 14 ratings per format, shot sectors, `teamId` for a transfer), created players replacing a squad player, identity text, reserved 8B traits, history; sealed by SHA-256; base `fictional-eight-01` or `fictional-tiers-24-01` | Players only: no club, ground or tier fields. Ability edits held back from matches until item 182's follow-up. Transfers have no screen control yet (build note, deviation 6). Its squad check applies the eight-team rules and does not check the three-tier nation rules | On branch `editor/e2a` only (read with `git show origin/editor/e2a:<path>`): `packages/contracts/src/player-edit-set.ts` lines 29-100; `packages/simulation/src/player-edit-set.ts` lines 142-177, 235-254; `docs/pavilion/editor/STAGE_E2A_BUILD.md` |
| Name layer | `LC_TIERED_NAME_LAYER_V1`: display names of the 24 clubs, their grounds and the 480 starting players, swapped after the simulation; one pinned layer, `australian-domestic-names-24-01`, bound to the three-tier world by canonical hash; a career started with it is world state V16 | Display only; accepts only the pinned layer | `packages/contracts/src/tiered-name-layer.ts:12-81`; `packages/data/src/tiered-name-layer.ts:11-14`, `:40` |

### 1.4 How the careers use their worlds

- **Eight-team career:** 14 rounds, 56 fixtures, scheduled by `CIRCLE_REVERSE_VENUES_V1` from the club ids (`packages/data/src/competition.ts:5`, `:24`). Fixtures are generated, never stored in the pack. Item 175 keeps it on names-only copies.
- **Three-tier career:** three tiers of eight, each a double round robin on the same algorithm with its own seed, two up and two down, two international windows (`packages/data/src/tiered-competition.ts:15-60`; `docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md:22`). Its identity V2 names `fictional-tiers-24-01` literally (`tiered-world-state.ts:155-165`; created at `packages/simulation/src/tiered-world-state.ts:108`). Internationals pick from each nation's players (60 a nation).
- **Scenarios** read the fixed base world (`apps/web/src/scenario/ScenariosApp.tsx:8`) and stay unedited (item 175 Q6).
- **What reaches the engines from a ground:** the pitch prior seeds every match (`packages/simulation/src/t20-match.ts:102`; `odi-match.ts:324`; `red-ball-match.ts:306`); the model manifests fix `geometryEffects` and `outfieldSpeed` to false (`packages/contracts/src/configuration.ts:108-110`), so sector radii and outfield speed have no effect on results today [Inference from the flags]. The calibrated pitch term was tuned only over the shipped grounds' range (seam 3,592 to 7,483, turn 3,602 to 7,403; `docs/pavilion/step9/STEP9_WEATHER_PITCH_OPTIONS.md:21-25`).

### 1.5 The team-05 imbalance, and what a balance check must see

The analysis note found team-05 strongest **and** youngest in tier 1: top 11 T20 skill sum 4,145 against a tier mean of 4,003, top 15 mean age 25.1 against 29.2, so it grows for about five seasons and wins 63% of tier 1 titles in seasons 1 to 5, then fades (`docs/pavilion/step8/TEAM05_TITLE_SHARE_NOTE.md:8-9`, `:56-72`). Recomputed for this paper from the committed pack, with the note's measure (sum of timing, power, defence, rotation, control, movement and variation, ages at 2027):

| Tier | Top 11 mean | SD | Leader | Leader's lead over second | Over mean, in SDs | Tier top 15 mean age | Leader's top 15 mean age |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4,002 | 87 | team-05, 4,145 | 90 | 1.63 | 29.2 | 25.1 |
| 2 | 3,939 | 63 | team-16, 4,040 | 51 | 1.59 | 30.6 | 29.1 |
| 3 | 3,804 | 64 | team-17, 3,903 | 37 | 1.54 | 30.7 | 32.3 |

Every tier has a leader about 1.6 standard deviations above its mean; what sets team-05 apart is the largest lead over the second club combined with being three to four years younger than its tier. **A strength-only spread check would not have flagged team-05; the check must combine strength with age.** Seed noise is also large: team-05's 20-season titles ranged 2 to 13 across six seeds (`TEAM05_TITLE_SHARE_NOTE.md:83-98`), so only a multi-seed soak can confirm a new world is balanced. The step 5 strength-gradient round robin (`scripts/step5/tier-gradient-round-robin.ts`, which takes `--world`) measured tier 1 beating tier 3 in 64.1 of 100 decided matches, tier 2 against tier 3 near even (`docs/pavilion/step5/STAGE2_CONTRACTS_AND_DATA.md:41-47`, `:60`).

## 2. What a world pack editor would let the owner change

| Thing | Today | Proposed in step 10 | Why, or why not |
| --- | --- | --- | --- |
| Club names, colours | World Editor (eight-team, exhibitions) | Yes, for both worlds, three-tier included | Already safe: display data in the hash only |
| Club short name, crest | Not in `TeamSchema` | Not in step 10 | Needs a widened club record; crests have their own Stage 15 path with image imports off |
| Ground names | World Editor | Yes | As club names |
| Ground pitch prior (seam, turn, variability, moisture) | Fixed | Yes, inside the shipped range in Realism | Reaches every engine (1.4); outside the shipped range the calibrated pitch term is untested |
| Sector radii, outfield speed | Fixed | No | No effect on results today (1.4) [Inference]; editing them would mislead |
| Which clubs start in which tier | Fixed by id (`team-01..08` tier 1) | Yes, as a swap of two clubs of the same home nation | Keeps the one-club-per-nation-per-tier rule (`tiered-world.ts:107-110`); an arbitrary move needs a new nation pack |
| Squads (transfers, created players) | E2a core only | Yes, through the player edit set's `teamId` and `created`, with the three-tier nation rules checked | E2a does not check nationality today (1.3) |
| Ratings, roles, identity | Player Editor | Yes, through the player edit set, unchanged | Item 175 Q1: "building on the same edit set" |
| Nationality of a player | Nation pack, fixed | Only for created players, which need one in a three-tier world [Inference: the E2a contract has no nationality field] | Every player needs exactly one nation (`tiered-world.ts:111`) |
| Number of clubs, tiers, players, grounds | Fixed by validators and literals | No | Every three-tier schedule, table, call-up and save rule assumes 3 x 8 and 480 (`tiered-world.ts:41-50`) |
| Fixtures | Generated from ids and the season seed; never stored | No | Fixtures are not pack data; changing the scheduler or league rules is a new competition version, a separate step |
| Rules, model, points, promotion | Fixed by rule and competition manifests | No | Game rules are the owner's and belong to their own versioned steps |

## 3. Options for the persisted format

| | A. World edit set layered on the player edit set | B. A new pinned world pack version | C. User-made full world packs |
| --- | --- | --- | --- |
| What it is | New `LC_WORLD_EDIT_SET_V1` [Inference: name]: base world id and canonical hash, mode, club edits, ground edits, same-nation tier swaps, nationality of created players, and one embedded `LC_PLAYER_EDIT_SET_V1` unchanged. The effective world is a pure function of base and set | A new committed pack (for example `fictional-tiers-24-02` [Inference: name]) made offline, with its own pins, nation pack, manifest, audit and validator | A new stored record holding any world the player makes or imports, of any size, as the roster import does for one season |
| Who makes it | The owner in the game | An agent, through a pull request | The owner in the game |
| New formats | One edit set; then one career identity and world state version for careers (shared with E2b, Q7) | A new manifest and nation pack, a new validator, and new versions of every schema that names the world literally (18 fields, 1.2), plus new identity, world state, match-day, opening and export versions | A generalised pack store and validators; the three-tier code assumes fixed ids, so most of it would need new versions |
| Existing careers | Untouched | Untouched | Untouched |
| Restore to the original | Delete an entry | Not applicable | Keep a copy |
| File size | Small: only what changed; E2a limits of 2,000 overrides and 200 created players | About 0.9 MB a pack, in the download | Up to the pack's size |
| Fits item 176 | Yes, as a shipped preset edit set (Q3a) | Yes, as written in item 176 | No: a user world is not the default |
| Rough size [Inference] | 1,500 to 2,500 lines with tests over stages 10B to 10E | 1,500 to 3,000 lines per pack, mostly version plumbing, plus a 6-seed by 20-season soak | 4,000 lines or more |

**Assessment [Inference].**
- **A** keeps the base packs, their pins and every existing format untouched, reuses the E2a contract as it stands, and gives the owner restore-to-original for free. It cannot change counts or the scheduler, which section 2 recommends leaving alone anyway.
- **B** is the right tool only when the shipped default itself should change. Its cost is almost all in version plumbing, because the three-tier world is named literally in 18 places.
- **C** suits a modding platform, not this game's fixed three-tier rules.

**Recommendation: A**, with B kept available for item 176 if the owner prefers a new pack to a preset (Q3).

### 3.1 Sketch of the recommended format (proposal for the owner, not built)

```ts
// LC_WORLD_EDIT_SET_V1, hash-sealed like the player edit set
{
  worldEditSetVersion: "LC_WORLD_EDIT_SET_V1",
  worldEditSetId: "ws-" + 16 hex,             // made once, never changes
  label, createdAt, modifiedAt,
  baseWorldPackId: "fictional-eight-01" | "fictional-tiers-24-01",
  baseWorldCanonicalSha256,                   // must equal the pinned base
  mode: "NAME_CORRECTION" | "REALISM" | "UNRESTRICTED",   // the most permissive any part needs
  clubs:   [{ teamId, name?, colours? }],                  // one entry a club
  grounds: [{ groundId, name?, pitchPrior?: { seamBp?, turnBp?, variabilityBp?, moistureBp? } }],
  tierSwaps: [{ teamIdA, teamIdB }],          // three-tier only; same home nation; applied in order
  createdNationality: [{ playerId, nationId }],// three-tier only; one per created player
  players: <LC_PLAYER_EDIT_SET_V1, unchanged, same base>,
  worldEditSetSha256
}
```

- **Tier swap** exchanges two clubs' whole content (name, colours, squad, and the ground content of their home grounds) between their ids, so every id convention, schedule and save rule stays as it is [Inference]. It is applied before the player edits.
- **Effective world:** `applyWorldEditSet(base, set)` = player edit set applied, then clubs, grounds and swaps; validated by a new validator per base (the existing squad rules; for three-tier, the nation rules re-checked on the effective world with the nation pack derived from the base and the swaps). `validateDefaultWorld` and `validateTieredWorld` are not touched.
- **Storage:** rows in the existing `settings` object store, as E2a chose (its build note on branch `editor/e2a`, deviation 2), so the database stays at version 1, with the same five backups a set.
- **Exhibitions:** an edited world plays through the roster import path of item 182; ground edits travel with it, since a roster import carries whole grounds (`roster-import.ts:22-25`).
- **New three-tier careers:** one new identity version naming the base pack, the world edit set id and hash and the effective world hash, and the next free world state version with its match-day, opening and export versions (the E1 design's pattern, `PLAYER_EDITOR_E1_DESIGN.md:321`). The set travels inside the export. Shared with E2b (Q7).

## 4. Validation and balance checks

### 4.1 Validation (refuses to save, in every mode unless stated)

- Strict schema; base hash equals the pin; every id exists; no duplicate entries; file within its size limit.
- Names: 1 to 80 characters, no control characters or surrounding spaces (`new-game-world.ts:12-18`); club, ground and player names unique on a three-tier base (`tiered-world.ts:72`).
- Squad rules as today; three-tier nation rules on the effective world: one club a nation a tier, 14 home and 6 foreign a club from six nations, 60 a nation, every created player given a nation.
- Pitch prior: Realism inside the shipped range (1.4); Unrestricted 0 to 10,000 basis points with a warning outside the range.
- Ratings: the player edit set's own rules, unchanged (Realism 10 to 95, item 174).
- Every refusal names the club, ground or player id and the field.

### 4.2 The strength and age report (warns, never refuses)

A pure function over the effective world, shown in the editor and written into the export, with no persisted state of its own:

- Per club: top 11 and top 15 T20 skill sums (the soak measure of 1.5), mean age of the top 15, players aged 25 or under and 31 or over in the top 15, keepers and bowlers.
- Per tier: mean and standard deviation of the top 11 sums, the leader's lead over the second club and over the mean, mean top 15 age; for three-tier worlds, whether tier means fall from tier 1 to tier 3.
- A "five seasons on" column that ages every player by the lifecycle's expected growth by age band (`player-lifecycle.ts` growth by age, as quoted in `TEAM05_TITLE_SHARE_NOTE.md:70`), without simulation [Inference: an expectation, not a forecast].
- Flags (thresholds are proposals for the owner, Q4): a club leads its tier's second by more than 75 on the top 11 **and** its top 15 is more than 3 years younger than the tier mean (on the shipped pack this flags team-05 only: lead 90, 4.1 years younger); a club's "five seasons on" lead over the second exceeds 100; tier means not falling.
- Base worlds show their own report, so the owner can see team-05's flag before editing.

### 4.3 Measured checks (offline, not in the game)

- The existing round robin, `node --import tsx scripts/step5/tier-gradient-round-robin.ts --world <effective world>`, 384 matches, for any world that is to be shipped.
- For a shipped preset or pack (item 176): the stage 8B style soak, six seeds of 20 seasons, reporting the leading club's title share by window (seasons 1 to 5, 6 to 10, 11 to 20) against the current pack on the same seeds, as the team-05 note recommends (`:113`). Item 165 used the same shape.
- An in-game "test a season" button is possible but slow: the owner's budget is 150,000 ms for a 192-match season (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:58`), and one seed proves little given the seed spread above [Inference]. Not recommended for step 10.

## 5. Import and export (item 175 allows JSON and CSV)

- **JSON** is the full file: the world edit set with its embedded player edit set, up to 2 MB as world copies are (`WorldEditor.tsx:5`). Templates generated from the base: "full" and "names only".
- **CSV** is for spreadsheet editing, as three files with fixed columns: `clubs.csv` (`teamId`, `name`, `colour1`, `colour2`, `tierSwapWith`), `grounds.csv` (`groundId`, `name`, `seamBp`, `turnBp`, `variabilityBp`, `moistureBp`) and `players.csv` (the Player Editor E3 columns plus `nationId` for created players). Each is converted to the JSON model and passed through the same pipeline: size, strict UTF-8, schema, base hash, ids, ranges by mode, effective world, nation and squad rules, then a preview of every change and the balance report before one all-or-nothing apply.
- **Matching** is by id only, never by name (E1 design 4.7).
- **Spreadsheet safety:** an exported cell beginning with `=`, `+`, `-` or `@` is prefixed so a spreadsheet does not run it as a formula [Inference: standard CSV injection guard; numbers are written unprefixed].
- **Roster export:** the effective world can also be saved as an `LC_ROSTER_IMPORT_V1` file, which already plays in exhibitions and, for an eight-club world, in the one-season roster career.
- Nothing generated by the editor is committed to the repository (common rules); the Australian name layer stays the one pinned layer, and an edit set's names win over it where both name a club or player (item 175 Q13).

## 6. How it meets existing careers and saves

- **Nothing existing changes.** `WorldPackSchema`, both packs and their pins, `LC_NEW_GAME_WORLD_COPY_V1`, `LC_PLAYER_EDIT_SET_V1`, the name layer, every world state, match-day, opening and export version stay as they are.
- **A career keeps the set it started with.** Later edits to the set never reach it, as world copies behave today; the set is copied into the career and its export.
- **Eight-team career:** keeps names and colours only (item 175 Q6). A custom eight-club world is already playable for one season through the roster career.
- **Three-tier careers:** new careers only, through the one new identity and world state version; existing V15, V16 and (once merged) V17 careers are never offered an upgrade to an edited world, since a world cannot change under a running career [Inference]. The development rule for ratings above 86 (item 174) must be decided before edited careers ship.
- **Marking:** a career from a non-empty world edit set shows "Custom world" (and "Unrestricted" when so) wherever the E1 design marks "Custom players" (`PLAYER_EDITOR_E1_DESIGN.md:334`); every match already records its world hash.
- **Scenarios** stay on the base world.

## 7. Suggested stages

| Stage | Content | Depends on | Rough size [Inference] |
| --- | --- | --- | --- |
| 10A Format to the owner | The `LC_WORLD_EDIT_SET_V1` schema written out with its limits, and the shared career identity plan with E2b; docs only | This paper's answers | A design page |
| 10B Strength and age report | The pure report of 4.2 for the two shipped worlds and any player edit set, shown read-only in the Player Editor; an offline script form for agents. No persisted format | E2a merged | 300 to 500 lines with tests; a small lazy chunk and a measured budget raise in its own commit |
| 10C World edit set for exhibitions | Contract, apply and validate, club and ground screens, same-nation tier swap (shown but used only in careers), exhibitions through the roster import of item 182 | 10A approved; item 182's follow-up | 900 to 1,400 lines with tests; budget raise |
| 10D New three-tier careers | The shared identity and world state version, match-day, opening and export versions; the item 174 development rule; marking | 10C; E2b (Q7); item 174's rule; 8B merged | 1,000 to 1,800 lines; full suite on the branch; a soak with an edited and an unedited career |
| 10E Import and export | JSON and the three CSV files, preview, templates, roster export | 10C; Player Editor E3 | 400 to 700 lines |
| 10F Rebalanced start (item 176, optional) | A shipped preset (or a new pack, Q3), checked by the report, the round robin and a six-seed 20-season soak, offered as a choice for new three-tier careers | 10D, or B's plumbing | 200 to 400 lines plus the soak for a preset; 1,500 to 3,000 lines for a new pack |

Each stage goes through its own draft pull request. 10B to 10F change the game, so each needs a green full suite on its branch before merging (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:39`). 10C and 10D bring their formats to the owner first.

## 8. Owner questions

**Q1. What may the world editor change?**
- (a) Club names and colours, ground names and pitch priors, same-nation tier swaps, squads and ratings through the player edit set; not counts, fixtures, rules, sector radii or outfield speed. **(Recommended)** Everything here either reaches the game safely or is display only.
- (b) As (a) without tier swaps. Trade-off: simpler; tier starts stay as shipped.
- (c) As (a) plus arbitrary tier moves. Trade-off: needs a new nation pack per world and breaks the one-club-per-nation-per-tier rule that call-ups rely on.

**Q2. Which persisted format?**
- (a) `LC_WORLD_EDIT_SET_V1` layered over the pinned base, carrying `LC_PLAYER_EDIT_SET_V1` unchanged. **(Recommended)** No existing format changes; restore-to-original built in.
- (b) Widen the player edit set into a V2 with clubs and grounds. Trade-off: one record instead of two, but two player set versions to read for ever.
- (c) User-made full world packs. Trade-off: the largest change, against fixed three-tier rules.

**Q3. Item 176: how should a new career's tier 1 be rebalanced, if at all?**
- (a) A shipped preset world edit set over `fictional-tiers-24-01` (for example spreading team-05's young players across tier 1 in same-nation swaps), offered beside the unedited world for new careers. **(Recommended)** Reuses 10C and 10D; the base pack and its 18 literal pins stay. This differs from item 176's wording ("a new world pack version"), so the owner chooses.
- (b) A new pinned pack, `fictional-tiers-24-02`. Trade-off: the cleanest content, but new versions of every literal schema and a second pack in the download.
- (c) Leave the start as it is. Trade-off: no work; team-05 keeps about 63% of titles in seasons 1 to 5.

**Q4. Balance flags: warn or block, and at what numbers?**
- (a) Warn only, in every mode, with the proposed thresholds (lead over the second above 75 on the top 11 together with a top 15 more than 3 years under the tier mean; a five-season lead above 100; tier means not falling); a shipped preset or pack must raise no flag. **(Recommended)** The owner's world is the owner's; shipped content is held to the check.
- (b) Block saving in Realism when a flag is raised. Trade-off: protects against a lopsided world, but refuses worlds the owner may want.
- (c) Strength spread only. Trade-off: simpler, but would not have flagged team-05 (1.5).

**Q5. Measured balance checks?**
- (a) Offline only: the round robin for any world to be shipped, and the six-seed 20-season soak for 10F. **(Recommended)** One in-game seed proves little.
- (b) Also an in-game "test a season" button. Trade-off: about 150 seconds a season on the budget, and a single-seed answer.

**Q6. Three-tier nation rules in edited worlds?**
- (a) Hard in every mode: 14 home and 6 foreign a club, 60 a nation, one club a nation a tier; created players need a nation. **(Recommended)** Call-ups and the nation pack stay valid with no new rule.
- (b) Relax in Unrestricted to warnings. Trade-off: freer squads, but internationals would need a new call-up rule version [Inference].

**Q7. Sequencing with Player Editor E2b (new three-tier careers from a player edit set)?**
- (a) Write 10A before E2b builds its career version, so E2b and 10D share one identity and one world state version that takes a world edit set (a player-only set being a world edit set with no club or ground entries). **(Recommended)** One version chain instead of two.
- (b) E2b first with its own version, step 10 adding another later. Trade-off: E2b ships sooner; two more versions to support for ever.

**Q8. The eight-team career?**
- (a) Stays names and colours only, as item 175 decided; a custom eight-club world plays through the one-season roster career. **(Recommended)** Its states and fixtures are frozen and pinned.
- (b) Open it to world edit sets. Trade-off: a new eight-team world state chain for a career the three-tier world has largely replaced [Inference].

**Q9. CSV layout?**
- (a) Three fixed-column files (clubs, grounds, players) beside the full JSON, with the formula guard on export. **(Recommended)** Each opens cleanly in a spreadsheet.
- (b) One wide CSV. Trade-off: one file, but most cells empty and harder to read.
- (c) JSON only. Trade-off: less code, against item 175's choice to allow CSV.

**Q10. Real names in the owner's own worlds?**
- (a) No real-name check on worlds the owner makes; they stay in the browser and are never committed; shipped presets and packs keep the fictional-name audit and the existing Australian data rules. **(Recommended)** The checks protect what the project ships, not the owner's private files.
- (b) Run the real-name list as a warning in the editor. Trade-off: shows clashes, but the list covers only nations and professional team names (`audit-fictional-world-v2.py:175`).

**Q11. Ground pitch limits?**
- (a) Realism inside the shipped range (seam 3,592 to 7,483, turn 3,602 to 7,403, and the shipped ranges of variability and moisture); Unrestricted 0 to 10,000 with a warning. **(Recommended)** The calibrated pitch term was tuned over the shipped range only.
- (b) Names only for grounds in step 10. Trade-off: no engine effect to test, but the owner cannot make a spinning or seaming ground.

## 9. Risks

- **Version chain growth.** Each career version brings match-day, opening and export versions (the pattern each earlier career step followed). Q7a keeps step 10 and E2b to one chain.
- **Hidden rule breaks in three-tier worlds.** E2a's checks do not include the nation rules (1.3); an edited three-tier world must be validated on the effective world, or call-ups could fail mid-season [Inference].
- **A balance report that looks precise.** It is a static measure; titles also depend on the seed (2 to 13 for team-05 across six seeds). Shipped content needs the soak, not only the report.
- **Ratings above 86** are pulled back at the first season close until the item 174 rule exists; 10D must not ship before it.
- **Exhibitions through roster import** use the roster calibration for T20 (item 182), so an edited exhibition plays slightly differently from an unedited one even with no rating changes [Inference].
- **Bundle growth.** The three-tier worker was about 601 KB raw at E2a (its build note on branch `editor/e2a`, budgets table: 601,225 measured); apply and validate add a few KB [Inference]. Raises go in their own budget-only commit for the owner.
- **Import memory.** A world edit set is small next to a career export; restoring an edited career is bounded by today's 658 MiB measured peak against 768 MiB (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:388`) [Inference].
- **CSV from spreadsheets** may change number formats or encodings; the strict parser refuses rather than guesses, and the preview shows every change before apply.

## 10. How the figures in 1.5 were made

A read-only Python script in the session's scratch area, run with `python3 -I` over `packages/data/worlds/fictional-tiers-24-01.json` and `fictional-eight-01.json` at `af395bd`: for each club, players sorted by the T20 sum of timing, power, defence, rotation, control, movement and variation; top 11 and top 15 sums; mean age of the top 15 at 2027 by birth year; per tier mean and population standard deviation. The tier 1 figures match the team-05 note's table (`TEAM05_TITLE_SHARE_NOTE.md:58-68`). No simulation, build or test was run.
