# Item 139: the rollover receipt after a legacy economy upgrade

Design note for the owner. Docs only: nothing is built, no save format changes. Code read at `main` `ef1f669` (18 December 2026). Code claims cite `file:line` on `ef1f669`; anything not checked is marked [Inference] or [Unverified].

**Headline.** Item 139 is real, and slightly wider than recorded. The "Create V3 contracts & economy copy" upgrade gives the copy a new world id, and a season's id is the world id plus the season number. So when the copy's current season is rebuilt before its first match, the rebuilt season has a new id, and the rollover receipt carried over from the old save still names the old id. The validators refuse that world with `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH`. This happens in two places: (a) the upgrade itself, for a Stage 2 save (`LC_PERSISTENT_WORLD_STATE_V1`) at season 2 or later with no match played yet in the current season; (b) every pre-season squad change (signing, youth promotion, release, accepted counter offer) in the first season of a copy made from a Stage 3 save (`LC_PERSISTENT_WORLD_STATE_V2`), or from a Stage 2 save copied through Stage 3 first. Nothing invalid is ever written; the action is refused and the save is unchanged. Only careers started in builds from 14 and 15 November 2026 (before the first release) can reach it. The recommendation is a small fix that re-binds the receipt to the rebuilt season, in the same way as item 138, with no save format change.

## 1. What goes wrong

### 1.1 The pieces

- **Season ids come from the world id.** `packages/simulation/src/persistent-world.ts:147` (fixed-world season) and `:219` (roster-pack season) both build `seasonId = ${worldId}-s${NNN}`.
- **The economy upgrade mints a new world id.** `upgradeToStage4EconomyV3` (`apps/web/src/career/service.ts:1938`) sets `worldId = world-${key}` from a fresh random key (`service.ts:1951`) and derives a new world identity. The Stage 2 to Stage 3 copy does the same (`service.ts:1770`). The V3 or V4 to V5 copy keeps the world identity (`apps/web/src/career/world-state.ts:1236`) and is not affected.
- **The upgrade carries the old receipt unchanged** (`service.ts:2026`; the Stage 3 copy at `service.ts:1806`).
- **For a Stage 2 source with no match played, the upgrade rebuilds the current season** as a roster-pack season under the new world identity (`service.ts:1987-2005`, the lifecycle being created with `useRosterPackImmediately` true at `service.ts:1970`). That season gets a new id and a new schedule hash.
- **Every pre-season squad change rebuilds the current season under the world's identity:** youth promotion at `service.ts:1411`, and signings, releases and counter offers through `service.ts:2123` (refused once a match is played, `service.ts:2119`).
- **The validators require the receipt to name the current season exactly:** `nextSeasonId`, `nextStartDate` and `nextScheduleSha256` (`packages/persistence/src/persistent-world.ts:780-791`, used for world states V2 to V7). A world with a finished season and no receipt is refused too (`persistent-world.ts:780`).
- **The item 138 fix does not cover a changed id.** `rolloverReceiptForRebuiltSeason` (`world-state.ts:646`) re-binds only the schedule hash, and only when the season keeps its id (`world-state.ts:653`). Here the id changes, so the receipt is returned unchanged and sealing throws.

### 1.2 The two failing paths

**Path A: Stage 2 save, upgraded before the season's first match.** The world is `LC_PERSISTENT_WORLD_STATE_V1` with a finished season (so it has a receipt) and a current season `LC_T20_SEASON_STATE_V1` with no match played. The upgrade rebuilds the season as `${newWorldId}-s002` while the receipt names `${oldWorldId}-s002`; sealing the copy (`service.ts:2014`) throws before any lease or commit (`service.ts:2030`). The copy is never made.

**Path B: Stage 3 save, upgraded before the season's first match, then a pre-season change.** The world is `LC_PERSISTENT_WORLD_STATE_V2` with a finished season and a current season `LC_T20_LIFECYCLE_SEASON_STATE_V1` (a lifecycle season state V1, the "V1 current season" of item 139) with no match played. The upgrade does not rebuild a lifecycle season, so the copy keeps `${oldWorldId}-s002` and its receipt is valid: the copy is made. But the copy's first pre-season squad change rebuilds the season as `${newWorldId}-s002`, and sealing throws. The same happens to a Stage 2 save copied to Stage 3 first and then to Stage 4 (the two-step route): that copy keeps a fixed-world season under the old id, and the first pre-season change rebuilds it under the new one.

[Inference, not run] The Stage 2 to Stage 3 copy on its own has the same weakness: its first pre-season youth promotion rebuilds the season through `rebuildPersistentWorldStateV2` under the new world id.

### 1.3 Reproduced

A scratch test, not committed (this is a design pull request), built each state from one played season and tried each step. Run in a worktree of `ef1f669` with `node_modules` linked to the main checkout (its compiled packages were built there; [Unverified] that they match `ef1f669` exactly), one worker:

`npx vitest run tests/unit/zz-item139-scratch.test.ts --maxWorkers=1 --minWorkers=1`: PASS as a reproduction (2 tests, about 37 s each).

| Step | Result |
| --- | --- |
| Stage 2 career (`LC_PERSISTENT_WORLD_STATE_V1`), season 1 played and rolled; season 2 has 0 matches | receipt `nextSeasonId` `world-item139-s002` |
| Path A: "Create V3 contracts & economy copy" | refused: `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH`; save id and state hash unchanged |
| Two-step route: Stage 3 copy, then Stage 4 copy | both made; current season still `LC_T20_SEASON_STATE_V1`, id `world-item139-s002` |
| ...then a free agent signing round in pre-season | refused: `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH` |
| ...then a pre-season youth promotion | refused: same code |
| ...then play the first match | works (4 matches on the day) |
| Stage 3 career (`LC_PERSISTENT_WORLD_STATE_V2`), season 1 played and rolled; season 2 `LC_T20_LIFECYCLE_SEASON_STATE_V1`, 0 matches | |
| Path B: Stage 4 copy | made; new world id, season still `world-item139b-s002`, negotiation window open |
| ...then a free agent signing round | refused: `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH` |
| ...then a pre-season youth promotion | refused: same code |
| ...then play the first match | works |

NOT RUN: `npx tsc -b`, lint and any suite (the machine was busy with the stage 8B soak, and no code changes here). Season 3 after either path was not played: [Inference] the next rollover writes a fresh receipt under the new world id (`world-state.ts:1087`), so the problem ends with that season.

### 1.4 Who can reach it, and how likely

- **Which saves.** Only eight-team careers in `LC_PERSISTENT_WORLD_STATE_V1` (Stage 2) or `LC_PERSISTENT_WORLD_STATE_V2` (Stage 3). Three-tier careers, and eight-team careers in V3 to V7, never take this copy and use their own receipts.
- **When those saves were made.** New careers were V1 from the Stage 2 commit `161e781` (14 November 2026, 06:30 +10:00) and V2 from the Stage 3 commit `1fc2175` (14 November, 16:42) until the Stage 4 commit `cf24121` (15 November, 14:00). [Inference] Since then the app starts every new career on V7 (`service.ts:849-859`); V1 and V2 are only reachable through a test option, and the single-season copies make V6 worlds (`service.ts:1674-1700`). The first release was 19 November. A V1 or V2 `.lcxxvi` file can still be imported (`service.ts:3253-3288`), but only a save from those builds could have produced one.
- **What the player must do.** Finish at least one full season in such a save, then make the Stage 4 copy at a season opening (Path A or B), and for Path B try a pre-season squad change. The copy button is offered on the Career screen of every V1 or V2 save (`apps/web/src/career/CareerApp.tsx:1652`), and a season opening is the natural moment to press it.
- **Likelihood.** Very low. [Inference] The only people who could hold such a save are the owner and anyone who ran a development build on 14 or 15 November. No soak, CI job or released build creates one.

## 2. What the player sees

- **Path A.** After pressing "Create V3 contracts & economy copy", the Career screen shows the raw error text `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH` (the action handler shows `error.message`, `CareerApp.tsx:506`). No copy appears; the old save plays on unchanged. Playing one match first and then copying works [Inference: with a match played the season is not rebuilt, `service.ts:1987-1992`], but the copy's negotiation window is then closed for that season (`service.ts:1980-1986`).
- **Path B.** The copy is made and looks fine. Every pre-season signing round, youth promotion, release or accepted counter offer then fails with the same raw text. Once the player plays the first match, the season goes on normally and the window closes as usual; the player has lost that one pre-season's squad business. From the next season on everything works [Inference, 1.3].
- **Data.** Nothing mismatched is written: sealing refuses the state before any commit, as with item 138.

## 3. Options

The rule from `docs/AI_CONTINUATION.md` item 4 holds for every option: no persisted format is widened; a new format needs a new version.

### Option 1: re-bind the receipt to the rebuilt season (recommended)

Treat a changed season id the way item 138 treats a changed schedule hash: the receipt says what the rollover closed and which season it opened; when that same season (same number, same start date, no match played) is rebuilt under the copy's world id, the receipt's `nextSeasonId` and `nextScheduleSha256` are re-bound to the rebuilt season. Everything it says about the closed season is unchanged.

- **Where.** (a) `upgradeToStage4EconomyV3`: when it rebuilds the season, re-bind the carried receipt to `upgradedSeason` (fixes Path A). (b) `rolloverReceiptForRebuiltSeason`: also accept a changed id when the receipt's `nextSeasonId` named the season being replaced and its season number and start date match (fixes Path B, the two-step route and the Stage 3 copy, through both `rebuildPersistentWorldStateV2` and `rebuildPersistentWorldStateV3`). The helper would take the season before the rebuild as well as after, so it never re-binds a receipt to an unrelated season.
- **Persisted format.** None. The receipt keeps `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_V1` and every world keeps its version; the validators are not changed; the re-bound receipt passes the existing rule. As with item 138, the first-drawn season id is not kept. Copies already made through Path B heal on their next pre-season change with no migration, because nothing stored changes shape.
- **Test plan.** A new unit file (it plays seasons, so it gets its own file and a measured `scripts/ci-unit-weights.json` entry): a Stage 2 save at season 2 with no match is copied to Stage 4, the copy's receipt names the rebuilt season and keeps the closed-season fields; a Stage 3 save the same way, then a pre-season signing round and a youth promotion succeed; the two-step route likewise; each copy plays three matches, is reloaded from the repository and plays on; the source saves stay byte-identical. A cheap test of the helper on hand-built receipts (re-binds only for the same number, start date and replaced id; leaves any other receipt alone). Then the existing `tests/unit/rollover-receipt-preseason-rebuild.test.ts` and `tests/unit/squad-economy-stage4.test.ts`, `npx tsc -b`, lint, `pr-gate`, and the full suite on the branch (it changes persisted data handling, so the 2 December rule applies).
- **Size.** About 20 to 30 lines in `service.ts` and `world-state.ts`, a test file of about 120 lines (about 75 s: two single seasons), one weights entry. [Inference] A few hundred bytes in the eight-team career bundle; its size budget is re-measured.

### Option 2: refuse the upgrade before the season's first match, with a message

When the source has a finished season and the current season has no match played, refuse with a plain line such as "Play this season's first match, then make the copy. Your save is unchanged."

- **Persisted format.** None.
- **Effect.** Path A becomes a clear message instead of a code. Path B is avoided because the copy is only made after a match, when no pre-season rebuild is possible. But the copy then loses that season's negotiation window, and copies already made through Path B and the two-step route still fail on pre-season changes (the guard would also be needed on the Stage 3 copy).
- **Test plan.** The same seasons as option 1, asserting the refusal and that the copy after one match plays and reloads. Same checks.
- **Size.** About 10 lines and one message; similar test cost.

### Option 3: keep the source world id in the copy

Make the copy under the source's world id (in a new slot id, as the V5 copy-forward does), so rebuilt seasons keep their ids and the item 138 re-bind already covers them.

- **Persisted format.** None, but it changes every future Stage 2 and Stage 3 copy: their later seasons draw from the old world id's seeds, so a copy and its source would play the same future seasons. [Inference] Anything keyed by world id (stored archives, roster pack rows, the career list) would need checking for two live slots with one world id; the V5 copy-forward does this for V3 and V4 worlds, but not for these paths.
- **Effect.** Fixes new copies; copies already made under a new id still fail (needs option 1 (b) as well).
- **Size.** Small in code, larger in review and testing. Not recommended.

### Option 4: drop the receipt on upgrade

Not possible without a new format: a world with a finished season and no receipt is refused (`persistent-world.ts:780`), so allowing it would widen what a valid V2 to V7 world is. That needs new world state versions for a case almost nobody can reach. Not recommended.

### Option 5: leave as is

Document the workaround (play one match before copying a Stage 2 save; after copying a Stage 3 save, do no squad business until the first match, or copy after the first match). No code, no tests. The raw error code stays, and the copied career loses one pre-season of squad business.

## 4. Recommendation and owner questions

**Recommendation: option 1, as a small fix pull request after stage 8B merges.** It is item 138's rule applied to the case 138 left out, it changes no format, it heals copies already made, and it keeps the season opening the player chose for the copy. The affected saves are rare enough that it need not interrupt stage 8B.

- **Q1. How should item 139 be fixed?** Options: "Re-bind the receipt (Recommended)", "Refuse before the first match, with a message", "Keep the old world id in the copy", "Leave as is and document the workaround".
- **Q2. Does the fix also cover pre-season changes in copies already made (Path B, the two-step route and the Stage 3 copy)?** Options: "Yes, same rule (Recommended)", "No, the upgrade only". With option 1 this costs nothing extra; with option 2 those copies stay as they are.
- **Q3. When?** Options: "After stage 8B merges, as its own small pull request (Recommended)", "Now, alongside stage 8B", "Park it until someone reports it".
- **Q4. Should the raw error code be replaced by a plain message for players in general** (for example "This change could not be saved. Your career is unchanged.", with the code kept under "About")? Options: "Not now, separate item (Recommended)", "Yes, in the same pull request". It would touch every action that can fail sealing, so it is a wider change than item 139.
