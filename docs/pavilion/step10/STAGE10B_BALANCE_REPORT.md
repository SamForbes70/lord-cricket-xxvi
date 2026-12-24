# Stage 10B: the strength and age report

Build note, 24 December 2026. Branch `step10/balance-report` from `main` at `a062371`; code at `306c012`. Scope: [options page](STEP10_WORLD_PACK_EDITOR_OPTIONS.md) sections 1.5, 4.2, 4.3 and 7, [format page](STAGE10A_WORLD_EDIT_FORMAT.md) section 2.2, owner items 176, 190, 192 and 211.

## What was built

- **A pure function**, `strengthAndAgeReport` (`packages/simulation/src/balance-report.ts`, own entry `@lcxxvi/simulation/balance`). It takes an effective world, the starting tiers' club ids and the season-close rating ceiling. Stage 10C can pass it `applyWorldEditSet`'s world, tier swaps included; a unit test does.
- **A read-only panel in the Player Editor**, in its own lazy chunk, loaded when "Show the report" is pressed. It shows the edit set as it stands or the original world. Warnings are in words, in a list and in each club's row.
- **An offline script**: `node --import tsx scripts/step10/strength-age-report.ts [--base tiers|eight] [--set <edit set.json>] [--json]`. It takes a player edit set or a world edit set and writes no files.

No persisted format, schema, match engine or existing result changes. No warning is added to saving a set or starting a career (item 211 leaves those to stage 10D).

## Measures

- **Skill sum:** T20 timing, power, defence, rotation, control, movement and variation.
- **Top 11 and top 15:** the club's best players by that sum, equal sums in player id order.
- **Ages:** at 2027 by birth year, over the top 15. SD is the population standard deviation.
- **Keepers and bowlers:** counted over the whole squad. The options page does not say which group; only three of the 24 clubs have a keeper in the top 15 by this sum, so a top 15 count would read as "no keeper".
- **Five seasons on:** at each of five season closes a player's ratings move by the lifecycle's average change at the player's expected rating, then the best 11 are chosen again. This is not the exact average over every random path, because growth slows in steps as ratings rise. It assumes a regular on a computer club's training. It leaves out retirement, transfers, auctions and youth. It is an expectation by age, not a simulation, and the screen says so.

Expected change of one rating at one close, for the player's own discipline (batting for a batter or keeper, bowling for a bowler, both for an all-rounder) and for the other:

| Age after the close | Own discipline | Other discipline |
| --- | --- | --- |
| 21 or under | +2.66 (+0.8 at an average of 74, 0 at 80) | +0.2 (0 at 80) |
| 22 to 25 | +1.58 (+0.8 at 73, 0 at 79) | 0 |
| 26 to 28 | +0.32 (0 at 77) | 0 |
| 29 to 30 | +0.3 (-0.1 at 76) | -0.2 |
| 31 to 32 | -0.44 | -0.44 |
| 33 to 35 | -1.35 | -1.35 |
| 36 or over | -2.4 | -2.4 |

A unit test compares this with one real season close of the three-tier world (372 players still active). Mean change in the skill sum a player:

| Age after the close | Players | Real close | Expected |
| --- | --- | --- | --- |
| 21 or under | 34 | 12.2 | 12.3 |
| 22 to 25 | 76 | 8.0 | 7.6 |
| 26 to 30 | 109 | 1.8 | 1.7 |
| 31 to 32 | 54 | -2.0 | -2.3 |
| 33 to 35 | 56 | -8.5 | -7.8 |
| 36 or over | 43 | -14.3 | -14.4 |

## Warnings

They warn only and never stop a save. Each needs more than its threshold; a figure equal to it raises nothing.

- **B1:** a club leads its tier's second club by more than 75 on the top 11, and its top 15 is more than 3 years younger than the tier's mean.
- **B2:** a club's expected top 11 lead five seasons on is more than 100.
- **B3:** a tier's mean top 11 is not above the next tier's. Not applicable to the eight-team world.

## Results for the shipped worlds

| Tier | Top 11 mean | SD | Leader | Lead over second | Over mean, in SDs | Mean age | Leader's age | Expected leader and lead, five seasons on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4,002.5 | 87 | team-05, 4,145 | 90 | 1.63 | 29.2 | 25.1 | team-05, 245 |
| 2 | 3,939 | 63 | team-16, 4,040 | 51 | 1.59 | 30.6 | 29.1 | team-14, 104 |
| 3 | 3,804 | 64 | team-17, 3,903 | 37 | 1.54 | 30.7 | 32.3 | team-24, 34 |

**The options page's figures are reproduced.** Its tier 1 mean of 4,002 and the team-05 note's 4,003 are the same 4,002.5 rounded two ways.

- **Three-tier world:** B1 for team-05 only (lead 90, 4.1 years younger), as the page says. B2 for team-05 (244.6) and for team-14 (104.1). The page published no "five seasons on" figures, so B2 is a new result. No B3.
- **Eight-team world:** one tier, the same clubs and figures as tier 1. B1 and B2 for team-05.

## Hidden ratings (items 59, 65 and 85)

The report is computed in the Player Editor from a shipped world and an edit set. It reads no career. A unit test fails if any file in `apps/web/src` other than the two editor files imports it.

## Checks

Local, Linux, on the code at `306c012`.

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc -b`, `npm run typecheck` | PASS |
| Lint and boundaries | `npm run lint` | PASS |
| Schemas unchanged | `npm run schemas:check` | PASS |
| Unit tests (about 2 s) | `npx vitest run tests/unit/balance-report.test.ts` | PASS (11) |
| Browser, new spec | `npx playwright test tests/ui/balance-report.spec.ts --config playwright.ui.config.ts --project=chromium`, then `--project=firefox` | PASS (1 each) |
| Browser, existing editor spec | same with `player-editor-e2a.spec.ts`, Chromium | PASS (1) |
| Build | `npm run build` | PASS |
| Budgets | `npm run budgets:check`, at `ea2bac9` (merged with `main`) | FAIL (8 problems) before the approved raise; PASS after it |
| Script on edit set files | `strength-age-report.ts --set` on a scratch player edit set and a scratch world edit set with one tier swap | PASS (exit 0; the swap moved team-05 to tier 2) |
| Full suite before the raise | [`verify.yml` run](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/51499009334) at `a785467` | FAIL on the budgets step only when last read; every unit shard and the Windows core leg passed, the Windows browser legs were still running, and the Linux steps after the budgets step were skipped |
| Full suite on the final head | `verify.yml` | See the pull request |
| Round robin and 20-season soak | Not part of 10B (stage 10F) | NOT RUN |
| Screen reader | Owner only | NOT RUN |

## Bundle budgets

The owner approved these limits for this pull request only (item 224). They are the measured sizes rounded up to the next 100 (file counts as measured), measured again after merging `main` at `ea2bac9` with no change. The raise is in its own commit.

| Metric | Old limit | Measured | New limit |
| --- | --- | --- | --- |
| `assets/BalanceReport.js` raw | none (new file) | 8,995 | 9,000 |
| `assets/BalanceReport.js` gzip | none (new file) | 3,508 | 3,600 |
| `assets/PlayerEditorApp.js` raw | 27,600 | 28,369 | 28,400 |
| `assets/PlayerEditorApp.js` gzip | 9,100 | 9,325 | 9,400 |
| `total:script` raw | 2,392,700 | 2,402,508 | 2,402,600 |
| `total:script` gzip | 643,500 | 647,229 | 647,300 |
| `total:script` files | 24 | 25 | 25 |
| `total:precache` files | 51 | 52 | 52 |

## Owner decisions

- **Item 224:** the eight limits above are approved, for this pull request only.
- **Item 225:** B2 keeps its threshold although team-14 raises it on the shipped world by 4.1 points. The stage 10F preset must even out every flagged club, not team-05 alone: with team-05 swapped into tier 2 in a scratch set, B2 rose for team-06 in tier 1 (146.9).
- **Item 226:** keepers and bowlers are counted over the whole squad, not the top 15.
