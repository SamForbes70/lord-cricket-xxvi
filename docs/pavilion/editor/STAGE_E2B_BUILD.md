# Player Editor stage E2b: build note

**Headline.** Every new three-tier career now starts on world state V19 (owner item 196). It can start from the game's world, exactly as before but with a new version label, or from a player edit set saved on the three-tier world. The set is wrapped in the world edit format `LC_WORLD_EDIT_SET_V1` of stage 10A (`docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md`), checked, applied to the pinned base world by the pure `applyWorldEditSet` (player edits first, tier swaps last, item 197), and stored beside the save. On every load and import the stored set is checked against its hash and re-applied to the pinned base. The result must match the career's identity. A career from a set exports as V20. In a career from a Realism or Unrestricted set that changes a rating or adds a player, every player may develop up to the mode's maximum at each season close: 95 for Realism, 100 for Unrestricted (item 194, as the owner narrowed it on 22 December 2026 in answer to Q1). Every other career keeps 86, including one from a set that changes no rating. The floor stays 18. Section 4 measures the effect, as item 194 asks.

Decisions applied: items 174 and 175, 188 to 197 and 201 of `docs/decisions/OWNER_DECISIONS_2026-12-07.md`. Built on `main` `1e957d7`, branch `editor/e2b-careers`, then merged with `main` at `10896e9` (pull request 349, docs only; owner decisions 206 and 207).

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

- **Item 194, whose ceiling (owner's answer to Q1, option (b), 22 December 2026).** The ceiling applies only when the set changes a rating or adds a player (`ratingEdited`, item 195): then every player may reach the mode's maximum, Realism 95 and Unrestricted 100. An empty set, a set that only renames or sets traits, and any Name Correction set keep lifecycle V3 and model V1, the lifecycle a career from the game's world has, with today's rule and 86. Such a career is still identity V3 and marked ("Custom world (no ratings changed)" or "Custom names"). The rule lives in one function, `worldEditSeasonCloseCeiling` in `packages/simulation/src/world-edit-set.ts`, which creation, the lifecycle check on load and import, the editor's development line and the new-career page all use. No format changed: model V2 already records the edited players, and `ceilingRule: "ALL_PLAYERS_MODE_MAX"` still describes the rule once it applies. The shipped preset (item 190, no rating edits) will therefore develop as the game's world does.
- **The development line.** With the ceiling, the editor and the new-career page say ratings can rise to 95 (or 100); without it, that ratings develop as in the game's world (86), and, for Realism and Unrestricted, that changing a rating or adding a player raises the limit. Both lines state the floor of 18 (item 197).
- **Item 195.** `editedPlayerIds` (ratings changed, or created) is fixed at creation and kept in model V2. It decides `ratingEdited`, the "Custom world" marking and, after the owner's Q1 answer, whether the ceiling applies.
- **Item 196.** An unedited new career is V19 with lifecycle V3: the unit test shows it is the V18 career byte for byte apart from the version label and the hash over it.
- **Item 197.** Floor 18, stated in the editor's line; layer club entries swap with the clubs; swaps in pairs of clubs with the same home nation in different starting tiers; duplicate names refused on the three-tier base; a created player without a nation takes the replaced player's; player edits first, swaps last.
- **Model V2 field names.** The stage 10A sketch had `EDITED_PLAYERS_MODE_MAX` and `editedPlayerCeiling`. Item 194 makes the ceiling apply to every player, so the build names them `ALL_PLAYERS_MODE_MAX` and `seasonCloseCeiling`. Q2 asks.

## 3. Tests

`tests/unit/world-edit-set.test.ts` (new, 18 tests in 6 groups):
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
- the owner's Q1 answer: an empty set and a set that only renames and sets traits leave the lifecycle exactly as a career from the game's world has it (V3, model V1, 86), and still verify; one changed rating, or one created player, gives lifecycle V4 at 95 (100 for Unrestricted) with that player as the edited one; the development lines;
- save, load, play a day, export V20 and import, byte-stable from the first import on;
- the page's runtime: the choices, the club names, marking, reopening, export and import, and the layer swap with the set's names winning;
- after merging pull request 355: an edited career opened through `openCareer` (the saved list) is verified and marked; edit set errors have plain words for opening, importing and starting a career, with the code kept;
- the editor's trait words match the career's.

`tests/ui/player-editor-e2b-careers.spec.ts` (new, one test, Chromium and Firefox): in the editor, a new set on the three-tier world with one player renamed, one T20 rating changed and traits set, saved with the development line shown; a stored set with two players of one name listed on the new-career page with its reason and disabled; a career from the saved set with its marking and development line, kept after a reload; export, and import into a fresh profile with the marking and the new name. It checks for visible controls with no accessible name, the rule the neighbouring three-tier specs use (`tiered-career-stage4b.spec.ts`); the repository has no axe-core dependency, so no axe scan was added. Locally (Linux container, `vite preview` on port 4191 through a temporary config, not committed) it took 23.4 s in Chromium and 31.0 s in Firefox.

## 4. Item 194 measured

Script: `scripts/editor/e2b-ceiling-soak.ts` (run with `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/editor/e2b-ceiling-soak.ts --seasons 10 --seed lcxxvi-e2b-soak-a --managed team-12 --output <file>` at revision `6b9f2b0`, one process). It plays three careers from the same seed, managing `team-12`, with the assistant answering the press:

- **unedited**: the game's world (lifecycle V3, ceiling 86);
- **empty**: an empty Realism set (lifecycle V4, ceiling 95 for every player, no rating changed). After the owner's Q1 answer this career would now start on lifecycle V3 and match **unedited**; the readings below describe the behaviour as built at `6b9f2b0`, before that change;
- **edited**: a Realism set with the base world's best batter at timing 95 and power 92, its best bowler at control 95 and movement 90 with traits 22222, its youngest batter at timing 90, a copy of the best batter replacing `team-20`'s last squad player, and `team-03` swapped with `team-16`.

The run was stopped by a container restart after the season 7 close; seasons 8 to 10 were NOT RUN. The script cannot resume, and a fresh run would take about two hours on this shared machine, so the measurement reports seasons 0 (the opening) to 7. "Unedited players" are players outside the set's edited list.

Ratings above 86 (all players / unedited players only), the number of unedited players above 86, and the highest rating:

| Season | unedited | empty | edited | unedited players above 86 (empty / edited) | highest (empty / edited) |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 21 / 0 | 0 / 0 | 86 / 95 |
| 1 | 0 | 2 | 23 / 2 | 2 / 2 | 89 / 95 |
| 2 | 0 | 2 | 11 / 2 | 2 / 2 | 91 / 95 |
| 3 | 0 | 4 | 13 / 4 | 4 / 4 | 93 / 95 |
| 4 | 0 | 12 | 21 / 12 | 10 / 10 | 94 / 95 |
| 5 | 0 | 21 | 28 / 19 | 16 / 15 | 95 / 95 |
| 6 | 0 | 22 | 31 / 22 | 15 / 16 | 95 / 95 |
| 7 | 0 | 24 | 33 / 24 | 17 / 18 | 95 / 95 |

How far each world drifts from the unedited career (players present in both, players with any rating different, ratings different, largest gap on one rating):

| Season | empty: same players | empty: players differing | empty: ratings differing | empty: largest gap | edited: same players | edited: players differing | edited: ratings differing | edited: largest gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 478 | 2 | 2 | 3 | 473 | 21 | 372 | 43 |
| 2 | 478 | 2 | 2 | 5 | 464 | 91 | 1476 | 44 |
| 3 | 477 | 43 | 813 | 7 | 455 | 130 | 2357 | 50 |
| 4 | 462 | 108 | 1863 | 8 | 444 | 178 | 3293 | 53 |
| 5 | 455 | 171 | 3107 | 43 | 429 | 212 | 4083 | 56 |
| 6 | 440 | 193 | 3646 | 46 | 412 | 226 | 4646 | 59 |
| 7 | 434 | 233 | 4531 | 49 | 404 | 252 | 5256 | 60 |

Champions of tiers 1, 2 and 3, and the tier means of each club's best 11 by summed T20 ratings (seven ratings a player):

| Season | unedited champions | empty champions | edited champions | top-11 means unedited | empty | edited |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | (opening) | (opening) | (opening) | 4003 / 3939 / 3804 | 4003 / 3939 / 3804 | 4009 / 3942 / 3821 |
| 1 | team-01, team-15, team-21 | team-01, team-15, team-21 | team-05, team-16, team-21 | 3962 / 3922 / 3858 | 3962 / 3922 / 3858 | 4011 / 3905 / 3859 |
| 2 | team-05, team-21, team-19 | team-05, team-21, team-19 | team-05, team-21, team-19 | 3988 / 3965 / 3859 | 3988 / 3965 / 3859 | 4010 / 3992 / 3838 |
| 3 | team-05, team-12, team-17 | team-05, team-14, team-17 | team-05, team-19, team-17 | 4015 / 4006 / 3863 | 4031 / 3976 / 3876 | 4033 / 3974 / 3903 |
| 4 | team-05, team-17, team-09 | team-05, team-17, team-13 | team-05, team-08, team-22 | 4073 / 4030 / 3893 | 4040 / 4044 / 3889 | 4067 / 3985 / 3962 |
| 5 | team-05, team-23, team-22 | team-05, team-16, team-22 | team-05, team-22, team-07 | 4096 / 4023 / 3936 | 4087 / 3988 / 3958 | 4071 / 4024 / 3992 |
| 6 | team-01, team-09, team-16 | team-01, team-09, team-24 | team-05, team-04, team-24 | 4089 / 4048 / 3990 | 4052 / 4061 / 4010 | 4117 / 3961 / 4085 |
| 7 | team-05, team-14, team-22 | team-05, team-24, team-08 | team-05, team-24, team-02 | 4149 / 4012 / 4009 | 4087 / 4017 / 4070 | 4105 / 4077 / 4044 |

Readings:

- The ceiling reaches the season close: in the unedited career no rating ever passes 86; in the edited career the edited players keep their 90 to 95 ratings through seven closes.
- The 95 ceiling alone changes unedited players. With no rating edited (the empty set), 2 players pass 86 after the first close, 10 after the fourth and 17 after the seventh, with 24 ratings above 86, the highest 95. By season 7 the empty world differs from the game's world in 233 of 434 shared players and 4,531 ratings. This was item 194 as first built; it is why Q1 recommended (b), which the owner chose and which is now built: an empty or name-only set no longer gets the ceiling.
- The edited world's own edits add little on top: by season 7 it has 33 ratings above 86, of which 24 belong to unedited players, the same count as the empty world.
- Strength by tier stays close: in any season the three careers' tier top-11 means differ by at most 2.5 per cent. The tiers are not always in order of strength: in the empty and edited worlds a lower tier's mean passes a higher one's in four readings (empty seasons 4, 6 and 7, edited season 6); the unedited world stays in order. Promotion and relegation are by results, not ratings, so this is allowed, but [Inference] the raised ceiling may let strong clubs in lower tiers grow faster than the tier above. Seven seasons are not enough to see whether this compounds; Q7 proposes the 20-season run.
- Champions diverge once ratings differ: from season 3 the empty world's tier 2 champions differ from the unedited career's, through the match draws, not through a different rule.

## 5. Checks

Run locally in a Linux container (4 cores, shared with other work). Revisions: `57b6612` is the merge of `main` at `10896e9`; `85e55fa` adds the budget-only commit; `8954164` drops two unused imports and adds the CI weight.

| Command | Revision | Exit | Result |
| --- | --- | --- | --- |
| `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `57b6612`, again on the tree of `8954164` | 0, 0 | PASS |
| `npm run typecheck` (`tsc -b`, then `tsc -p tsconfig.tools.json --noEmit`, which covers `tests/` and `scripts/`) | `8b7959f`, in the pull request's `static-checks` job | 2 | FAIL: TS2322 in `tests/unit/tiered-economy.test.ts` and TS2345 in `tests/unit/tiered-targeting.test.ts`; the rollover's lifecycle is now V3 or V4, and both tests declared V3. The earlier local runs above were `tsc -b` only |
| `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | tree of the fix commit (the two tests declare the union) | 0 | PASS |
| VITEST `tests/unit/tiered-economy.test.ts` (12 tests), `tests/unit/tiered-targeting.test.ts` (17 tests), one process each | tree of the fix commit | 0, 0 | PASS |
| `npx playwright test tests/ui/player-editor-e2b-careers.spec.ts --trace off`, Chromium, then Firefox (temporary config on port 4191, not committed) | `d54d273` | 0, 0 | PASS (23.4 s, 31.0 s) |
| `npm run schemas:check` (727 JSON Schemas verified) | `57b6612` | 0 | PASS |
| `npm run build` | `57b6612` | 0 | PASS |
| `npm run budgets:check` | `57b6612` | 1 | FAIL (25 problems: growth and new files, section 6) |
| `npm run budgets:check` (113 metrics within budget) | `85e55fa` | 0 | PASS |
| `node scripts/check-boundaries.mjs` | `57b6612` | 0 | PASS |
| `npx eslint` on the 28 added or changed `.ts`, `.tsx` and `.mjs` files | `85e55fa` | 1 | FAIL (two unused imports in `tiered-world-state.ts`) |
| the same | tree of `8954164` | 0 | PASS |
| VITEST `tests/unit/world-edit-set.test.ts` (16 tests, 67 s) | `57b6612` | 0 | PASS |
| `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | tree of the Q1 commit | 0 | PASS |
| `npx eslint` on the six files the Q1 commit changes | tree of the Q1 commit | 0 | PASS |
| `npm run build` | tree of the Q1 commit | 0 | PASS |
| VITEST `tests/unit/world-edit-set.test.ts` (17 tests, 54 s) | tree of the Q1 commit | 0 | PASS |
| the browser spec, Chromium then Firefox (temporary config on port 4191, not committed) | tree of the Q1 commit | 0, 0 | PASS (17.2 s, 24.4 s) |
| `npm run budgets:check` | tree of the Q1 commit | 1 | FAIL: 6 problems, `tiered-base.js` 59,899 raw / 19,074 gzip against 59,000 / 18,800, the worker 673,069 / 203,767 against 672,700 / 203,700, total script 2,371,665 / 636,422 against 2,370,800 / 636,200. No further raise is committed: the raise in section 6 is not yet approved, and the numbers are to be measured again after pull request 355 merges |
| VITEST `tests/unit/contracts.test.ts`, `scoring-fixtures.test.ts`, `tiered-world-contracts.test.ts` | `85e55fa` | 1 | FAIL: 29 passed, 1 timed out |
| VITEST `tests/unit/contracts.test.ts` alone | tree of `8954164` | 1 | FAIL: the same test timed out (62 s) |
| VITEST `tests/unit/tiered-close-leaks.test.ts`, `player-edit-set.test.ts` (114 tests) | tree of `8954164` | 0 | PASS |
| VITEST `tests/unit/tiered-press.test.ts`, `tiered-world-names.test.ts` (28 tests) | tree of `8954164` | 0 | PASS |
| VITEST `tests/unit/contracts.test.ts` after splitting the schema compile into eight size-balanced tests (39 tests, verbose reporter) | tree of the split commit | 0 | PASS: groups took 5.95, 5.36, 6.11, 6.83, 6.86, 6.13, 6.71 and 6.40 s; with an unknown keyword added to `WorldEditSetV1Schema.json` (not committed) group 4 failed with `strict mode: unknown keyword` |
| CI `windows-acceptance (unit-4)` | `29047b3` | 1 | FAIL: the single compile-all test timed out (60,965 ms), now split as above |
| `git merge origin/main` (`5382ef4`), then `git merge origin/fix/tiered-saves` (`41c8088`), conflicts read and resolved by keeping both sides | `6dc98f9`, `6cf8730` | 0 | PASS |
| `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | tree of `d8cee1c` | 0 | PASS |
| `npm run build` | `d8cee1c` | 0 | PASS |
| `npm run budgets:check` | `d8cee1c` | 1 | FAIL: 9 problems, raised in `b49d536` |
| `npm run budgets:check` (113 metrics) | `b49d536` | 0 | PASS |
| `npm run lint` | `b49d536` | 0 | PASS |
| VITEST `tests/unit/world-edit-set.test.ts` (18 tests: an edited career opened through `openCareer`, and the plain words for edit set errors) | `b49d536` | 0 | PASS |
| VITEST `tests/unit/tiered-saves.test.ts`, `title-continue.test.ts` (11 tests); `tiered-close-leaks.test.ts` (5 tests) | `b49d536` | 0, 0 | PASS |
| the browser specs `player-editor-e2b-careers` and `tiered-career-saves`, Chromium then Firefox (temporary config on port 4191, not committed) | `b49d536` | 0, 0, 0, 0 | PASS (27.6 s, 35.2 s, 20.3 s, 30.1 s) |
| Other browser specs | | | NOT RUN locally (left to `verify.yml`) |
| Full unit suite | | | NOT RUN locally (machine rule; left to `verify.yml`) |

VITEST stands for `npx vitest run <files> --pool=forks --poolOptions.forks.singleFork=true`. The one local failure is "every generated schema compiles with strict AJV 2020-12", which compiles all 727 schemas inside a 60 s test limit. On this machine (load average about 5.5 on 4 cores, from other work) compiling the 727 schemas one by one took 64 s, of which the 24 new schemas took 4.5 s; the 703 schemas already on `main` took about 59 s. [Inference] The test sits at its limit on a loaded machine with or without this build; `scripts/ci-unit-weights.json` lists the whole file at 9 s in CI. The test limit was not raised (agent rules). `verify.yml` then showed it was not only load: on a hosted Windows runner the test took 60,965 ms at `29047b3`. The compile now runs in eight tests (section 5 table).

## 6. Bundle budgets

Decision 201: the limits are the size measured on this branch merged with `main` at `10896e9` (`node scripts/bundle-budgets.mjs --measure` on `57b6612`), rounded up to the next 100, in the budget-only commit `85e55fa`. File counts are the measured count. New files get a baseline entry at the measured size.

| Entry | Old budget | Measured | New budget |
| --- | --- | --- | --- |
| `assets/PlayerEditorApp.js` raw / gzip | 24,400 / 8,000 | 27,589 / 9,086 | 27,600 / 9,100 |
| `assets/TieredCareerApp.js` raw / gzip | 43,300 / 10,800 | 45,103 / 11,334 | 45,200 / 11,400 |
| `assets/tiered-career.worker.js` raw / gzip | 640,900 / 194,100 | 672,647 / 203,652 | 672,700 / 203,700 |
| `assets/tiered-base.js` (new: the editor's three-tier base, loaded on first use) | none | 58,997 / 18,793 | 59,000 / 18,800 |
| `assets/fictional-nations-08-01.json` (new: fetched by the editor) | none | 14,039 / 1,859 | 14,100 / 1,900 |
| `assets/index.js` (new: the worker's lazily loaded edit set store) | none | 4,799 / 1,937 | 4,800 / 2,000 |
| `assets/zip.js` (new: split out, shared by `index.js` and `tiered-portable.js`) | none | 6,335 / 2,974 | 6,400 / 3,000 |
| `offline-manifest.json` raw / gzip | 2,300 / 900 | 2,433 / 919 | 2,500 / 1,000 |
| `sw.js` raw / gzip | 4,300 / 1,800 | 4,408 / 1,820 | 4,500 / 1,900 |
| `total:script` raw / gzip / files | 2,299,300 / 612,500 / 21 | 2,370,759 / 636,145 / 24 | 2,370,800 / 636,200 / 24 |
| `total:other` raw / gzip / files | 1,070,100 / 85,100 / 3 | 1,084,243 / 87,002 / 4 | 1,084,300 / 87,100 / 4 |
| `total:precache` files | 47 | 51 | 51 |

The worker grows by about 9.5 KB gzip: the world edit checks, `applyWorldEditSet`, and the V19, identity V3 and lifecycle V4 schemas. The first page load does not change: every changed file is loaded on the three-tier or editor pages only. [Inference] from the file list; the first-load metric passed unchanged.


### After merging `main` at `5382ef4` and pull request 355 at `41c8088` (owner approval, to be item 220)

The owner approved the raise on 22 December 2026 (in the owner's words, "raise the limits to accomidate"). The merge took pull request 355's limits where both branches had changed one; the budget-only commit `b49d536` then raised only the limits that needed it, measured on `d8cee1c` (`node scripts/bundle-budgets.mjs --measure`), rounded up to the next 100, file counts exact. Total script gzip is 639,756, under the 640,300 the coordinator set aside for this branch.

| Entry | Old budget (after the merge) | Measured | New budget |
| --- | --- | --- | --- |
| `assets/TieredCareerApp.js` raw / gzip | 49,700 / 13,100 | 52,240 / 13,861 | 52,300 / 13,900 |
| `assets/tiered-base.js` raw / gzip | 59,000 / 18,800 | 59,899 / 19,073 | 59,900 / 19,100 |
| `assets/tiered-career.worker.js` raw / gzip | 641,500 / 194,200 | 673,577 / 203,908 | 673,600 / 204,000 |
| `total:script` raw / gzip / files | 2,307,700 / 615,700 / 21 | 2,380,793 / 639,756 / 24 | 2,380,800 / 639,800 / 24 |

The other E2b entries of `85e55fa` that the merge kept still hold. `npm run budgets:check` passes (113 metrics).

## 7. Questions for the owner

Each question has options and a recommendation. The owner answered Q1, Q3, Q4, Q5 and Q6 on 22 December 2026 (being recorded as items 209 to 211 in a separate pull request) and approved the budget raise of Q8 (item 220); Q2 and Q7 are open.

- **Q1. Item 194 for sets without rating edits, and for Name Correction.** **Answered 22 December 2026: (b).** The ceiling applies only when the set changes a rating or adds a player; built as described in section 2.
- **Q2. Model V2's field names.** The build has `ceilingRule: "ALL_PLAYERS_MODE_MAX"` and `seasonCloseCeiling`, where stage 10A sketched `EDITED_PLAYERS_MODE_MAX` and `editedPlayerCeiling`. **Recommended: accept the built names.** They describe item 194's rule, and the format is not yet released.
- **Q3. Approval of the new formats** in section 1: world edit set V1, wrap V1, identity V3, lifecycle model V2, lifecycle state V4, world state V19 with its match day, stored opening V10, export V20, and the stored set row. **Answered 22 December 2026: approved as built.** No existing format is widened, every version is new, and old saves load as before (the V18 and earlier load paths are unchanged).
- **Q4. Offer the V18 to V19 upgrade on the page?** It changes only the label, so it adds nothing a V18 player can use until world editing of an existing career exists. **Answered 22 December 2026: no upgrade button yet.** Keep the tested function for a later stage. Note: decision 206 (stage 9B, Q9) says every earlier three-tier career upgrades through the chain at a season opening; [Inference] 9B, which merges after E2b, can call `migrateTieredWorldStateV18ToV19` as that chain's V18 to V19 step.
- **Q5. Youth and the academy under item 194.** **Answered 22 December 2026: (a).** Youth prospects are generated and bumped within 18 to 86 in every career, and can pass 86 only after promotion, at season closes.
- **Q6. Balance flags B1 to B3** are not computed in this stage. **Answered 22 December 2026: they wait for stage 10D**, when clubs and swaps can be edited in the UI. A player-only set cannot move a club's top 11 much. [Unverified]
- **Q7. The 20-season soak and the 21-season import within 768 MiB** (stage 10A test list). This build measured 7 seasons of three careers (section 4; a container restart stopped the 10-season run after season 7). **Recommended: run the 20-season pair in CI or on a quiet machine before the shipped preset, not before this merge.**
- **Q8. Budget raise.** See section 6 (decision 201): the measured sizes, rounded up to the next 100, in a budget-only commit. **Answered 22 December 2026: approved** (to be item 220). Measured again after merging `main` and pull request 355; see the end of section 6.
