# Plan step 7, stage 7D: targeted scouting

Branch `step7/targeted-scouting`, from `main` at `2c50824` (stage 7C, pull request #297), with `main` at `838c98f` merged in (the owner's items 93 to 96, pull request #298; documents only). Inputs: owner items 5, 44, 53 to 55, 58, 59, 61, 63, 64, 68, 69, 79, 83, 85 to 87 and 92 to 96 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md).

**Headline.** A three-tier career started from now on (world state V13) lets each club assign its scouts to named players for a season, on top of its scouting level: Basic 1 slot, Good 2, Elite 4, 50k a target from club cash. At the next rollover a target's range narrows by 1 point for each of the season's 14 rounds, drawn inside the old range, down to half the level's floor (Basic 4, Good 3, Elite 2). The user's club picks targets on the Scouting screen at a season opening; computer clubs buy theirs by the same rules, on what they believe. Every assignment ends at the rollover. Nothing older changes: a V12 career can be upgraded at a season opening when the user asks. The worker and the page chunk need a raise of their budgets, proposed in its own commit for the owner (section 6). The import peak is unchanged (629 MiB against 768).

## 1. The rules (owner items 93 to 96)

The numbers are in a new config, `TIERED_SCOUTING_CONFIG_V2` (`packages/data/src/tiered-scouting.ts`, `LC_TIERED_SCOUTING_CONFIG_V2`). It holds every item 63 number of config V1 unchanged (a unit test compares them) and adds:

| Level | Target slots | Fee a target | Narrowing | Floor of a target |
| --- | --- | --- | --- | --- |
| Basic | 1 | 50k | 1 point a round assigned | 4 (half of 8) |
| Good | 2 | 50k | 1 point a round assigned | 3 (half of 6) |
| Elite | 4 | 50k | 1 point a round assigned | 2 (half of 4, never below 2) |

- **Who (item 95).** Any player in the game outside the club's own squad: at a club in any tier, or a free agent in the pool. Each once a season.
- **When it is bought.** The user's club buys at a season opening, before any match (so every target has all 14 rounds, and the targets are fixed long before the next auction starts: items 53, 55 and 79). Computer clubs buy at the end of the rollover, once the auction has run and the squads and the pool are formed, so the auction, its decisions and its replay are exactly as before.
- **The computer's rule (item 93).** A computer club's level and its targets together cost at most 10% of its cash when it bought its level, within its slots and its cash now: targets = min(slots, floor((cash x 10% - level fee) / 50k), floor(cash now / 50k)). It chooses the players it believes best: the role rating on the middle of its own ranges for the new season (`estimatedRoleRating`, as the auction uses), never a true rating; it skips players whose ranges are already at its target floor; ties go by player id.
- **The fee.** A `SCOUTING_FEE` debit (cash ledger entry V3), "Targeted scouting for season N: name ($50k)". The scouting state records the level and the targets, so the season's scouting fees in the ledger must equal the level's fee plus 50k for each target (checked on every load and import).
- **The narrowing (item 94).** At the rollover, for each rating of a targeted player whose old range still holds the true value: base = the narrower of the old range's width and the width the club's new level and matches seen give; the new width is max(target floor, base - rounds x 1), never wider than base; the range is placed by the item 64 draw inside the old range. The floor is that of the level the target was bought at.
- **How long (item 96).** The narrowed range is then ordinary knowledge: kept while it holds the true value. When development moves the true value outside it, the club gets a fresh range at its level's width, targeted or not (item 69). Targets are not carried over: the new season's scouting state holds only what was bought for it, and the user's club holds none until it buys again.
- **Never the true value (item 59).** The page gets names and range text only, as stage 7A's screens do.

All clubs start a career with no cash, so in practice targets are first bought at season 2's opening, and only by clubs that earned a title bonus or an assisting fee. In the soak below the 23 computer clubs bought 8 to 12 targets a season in all.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Scouting config V2 | The owner's new numbers (items 93 and 94), beside config V1 unchanged |
| Scouting state V2 | Each club's `targets` (`[playerId, rounds]`), on config V2 |
| World state V13 (opening, and its match-day save: core, stored, in memory) | Holds scouting state V2 |
| Stored opening V4 | The opening row of a V13 save |
| Export V14 | Carries a V13 save |

No new cash ledger entry, cash state or economy version: a target fee is a scouting fee, a type ledger entry V3 already has, and the scouting state V2 says how the season's fee splits between the level and the targets, so the ledger check stays exact. A V12 save keeps scouting state V1 and its checks are unchanged (the new lower bound on range width applies to state V2 only). Earlier careers stay as they are (item 5). A V12 career at a season opening is offered "Add targeted scouting" (one-way, as item 78): every field and range kept, no target yet; the V12 state is never changed and upgrading twice gives the same V13 state. 13 new JSON schemas (620 in all); every earlier schema file is byte-identical.

**Correction to the brief.** The stage 7A validator only refused ranges wider than the level and matches seen allow; a narrower range was already accepted. So targeted ranges needed no change to the V1 checks. State V2 adds a lower bound: no range narrower than the lowest target floor (2).

## 3. What the user sees

The Scouting screen has a "Targeted scouting" panel (heading level 3): the club's slots left, the fee, its cash and the rule in words; the players targeted this season with their club ("Free agent" for the pool) and their ranges; and at an opening with slots and cash, a "Players from" select (Free agents, then each other club by tier), a fieldset of checkboxes (boxes disable once the picks fill the slots) and "Buy N targets for $Xk". It is saved at once at the same revision, as the scouting order is. The refusals are in words ("The club's cash does not cover those targets.", "That is more targets than this season's scouting level allows."). A V12 career at an opening gets the upgrade offer in the same place.

## 4. Determinism and the soak

`scripts/step7/stage7d-targets-soak.ts`: a new V13 career (`lcxxvi-stage7d-targets-soak-v1`, `team-12`), three seasons on auto, the user buying as many targets as slots and cash allow at each opening, dropping out of every auction lot. Each season is closed twice from the same decisions; the two openings must match, and the checks in the script's header must hold.

| Season | Played (s) | User cash at opening | User targets | Ratings narrowed / fresh | Computer targets | Replay identical |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 85 | 0k | 0 | 0 / 0 | 8 | yes |
| 2 | 85 | 3,875k | 1 | 4 / 0 | 12 | yes |
| 3 | 93 | 3,200k | 1 | 4 / 0 | 12 | yes |

Opening hashes: `ac3cbe3f...`, `dbbf3acf...`, `52b02ed5...`. A second run of the script (section 7) gave the same three hashes.

## 5. Import memory (items 44, 68 and 83; the 768 MiB budget is not raised)

`scripts/step5/tiered-proof-browser-import.ts`, Chromium 141, on stage 7C's file (run A's season 21 export, export V13 of world state V12, 64,273,705 bytes, SHA-256 `10f9eb99...`). For the V14 run that file was imported in Node, upgraded to V13 at its opening with the game's migration and exported as V14 (64,273,794 bytes, SHA-256 `c0742d5d...`; not committed).

| Build | File | Peak PSS | At | Import |
| --- | --- | --- | --- | --- |
| `main` (`838c98f`, the same code as `2c50824`) | V13 | 630 MiB | 49.3 s | 49.6 s |
| Branch (`f4d2a2b`) | V13 | 629 MiB | 13.2 s | 47.9 s |
| Branch (`f4d2a2b`) | V14 | 629 MiB | 24.0 s | 48.1 s |

All PASS, at least 138 MiB under the budget. The upgraded V13 save's export is 89 bytes larger (no targets yet).

## 6. Bundle budgets (owner item 92): a measured raise for the owner

`npm run build` then `node scripts/bundle-budgets.mjs --measure`; `npm run budgets:check` against the budget file on `main`:

| Metric | `main` `2c50824` | Branch `f4d2a2b` | Budget on `main` | Proposed |
| --- | --- | --- | --- | --- |
| tiered-career.worker.js raw | 539,886 | 550,398 | 540,000 | 550,500 |
| tiered-career.worker.js gzip | 161,191 | 164,378 | 162,000 | 164,400 |
| TieredCareerApp.js raw | 34,785 | 36,814 | 35,000 | 36,900 |
| TieredCareerApp.js gzip | 8,758 | 9,257 | 9,000 | 9,300 |
| tiered-portable.js raw | 17,810 | 17,646 | 18,000 | unchanged |
| tiered-portable.js gzip | 7,250 | 7,292 | 7,300 | unchanged |
| total:script raw | 2,177,990 | 2,179,855 | 2,250,000 | unchanged |

Without the raise, `budgets:check` fails on the four metrics above. The export chunk stays within its budget because its six format chains became one table (the same checks and refusal codes). The raise is commit `fbc93e2`, which touches only `docs/BUNDLE_BUDGETS.json`; it is an owner question and can be dropped.

## 7. Checks

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check after the merge of `main` | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `88aebb3` | PASS (exit 0) |
| Type check with tools and tests | `npm run typecheck` | `f4d2a2b` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `fbc93e2` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `88aebb3` | PASS (620 files) |
| New unit tests and the pinned schema counts | `npx vitest run tests/unit/tiered-targeting.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | `fbc93e2` | PASS (3 files, 131 tests) |
| Earlier tiered unit tests | `npx vitest run tests/unit/tiered-scouting.test.ts tests/unit/tiered-auction.test.ts tests/unit/tiered-persistence.test.ts tests/unit/tiered-economy.test.ts tests/unit/tiered-screens.test.ts tests/unit/tiered-world-contracts.test.ts` | `f4d2a2b` (working tree) | PASS (6 files, 274 tests) |
| Earlier tiered unit tests, long | `npx vitest run tests/unit/tiered-close-leaks.test.ts tests/unit/tiered-user-match.test.ts tests/unit/tiered-match-day.test.ts --maxWorkers=1` | `f4d2a2b` (working tree) | PASS (3 files, 40 tests, 640 s) |
| Full unit suite | `npm test` | | NOT RUN locally (left to the verify workflow) |
| Browser, Chromium | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage7d-targets.spec.ts --project chromium` | `7f6aeae` | PASS (3.0 min) |
| Browser, Firefox | the same with `--project firefox` | `7f6aeae` | PASS (2.9 min) |
| Other browser specs | `npm run test:ui` | | NOT RUN locally (left to the verify workflow) |
| Bundle budgets, without the raise | `npm run build && npm run budgets:check` | `88aebb3` | FAIL (4 metrics, section 6) |
| Bundle budgets, with the proposed raise | `npm run budgets:check` | `fbc93e2` | PASS (85 metrics) |
| Import memory | section 5 | `838c98f`, `f4d2a2b` | PASS (3 runs) |
| Soak, twice | `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step7/stage7d-targets-soak.ts --seasons 3` | `f4d2a2b`, `fbc93e2` | PASS, see section 4 |

The unit tests (`tests/unit/tiered-targeting.test.ts`, about 15 s) cover: the config V2 numbers and V1's unchanged; slots, fee and floors; the narrowing rate and floor; nesting inside the old range and holding the true value; a fresh range once the true value has left (item 96); the computer's 10% rule over level and targets; its choice on believed ratings set against the truth; the state V2 refusals (slots, own squad, rounds, unpaid fee, a range below the lowest floor); the user's purchase and its refusals; the V12 to V13 upgrade; an export V14 that imports byte-stable; and one synthetic rollover with the auction, run twice. The new file has no entry in `scripts/ci-unit-weights.json`, so it counts at the default weight; that file is unchanged.

## 8. Owner questions

1. **The budget raise (item 92).** A. Approve commit `fbc93e2` as measured (Recommended: the growth is the new contracts and checks the rules need). B. Approve a rounder raise (worker 552,000 and 165,000; page 37,000 and 9,400) to leave room for the next small change. C. Decline; the stage then moves code out of the worker first (for example the V8 to V11 load paths into an on-demand chunk).
2. **Clubs without cash cannot target.** Every club starts with 0k, and only title bonuses and assisting fees add cash, so in season 1 nobody targets and later most clubs cannot. A. Keep the rule as decided (Recommended: it is what item 93 says, and targets stay a reward for success). B. Give each club a small scouting allowance. C. Let Basic's one slot be free.
3. **When the user buys.** Targets are bought only at a season opening, before the first match. A. Keep (Recommended: every target then has all 14 rounds and is fixed before the auction). B. Allow buying mid-season for the rounds left.
