# Batting order, keeper and captain for your own tier matches: stage 1

Branch `step5/tier-batting-order`, from `main` at `4a6099e`. Design: [TIER_BATTING_ORDER_DESIGN.md](TIER_BATTING_ORDER_DESIGN.md). Built to the owner's answers of 24 December 2026 (items 230 to 234).

## What the player gets

- **Set batting order** under the squad list opens a numbered list, filled with the computer's order, keeper and captain for the 11 ticked. **Up** and **Down** move a player. Each button names its player to a screen reader, keeps the focus after a move, and a status line says the new place. At the ends a button can be focused but does nothing.
- The keeper menu shows only when both specialist keepers are picked. Anyone in the eleven can captain, with a note that it is for the record.
- Changing the ticks refills the list. **Use the suggested order** and **Pick for me** go back to the suggestion.
- A match already started keeps its eleven. The page says so, shows its order, keeper and captain, and locks the ticks. This includes a match the player abandoned, while its saved game is still here, because "Play match" goes on with that game.
- Matches left to the computer keep the computer's eleven (item 230). Nothing is remembered for the next match: that is stage 2, in the career save (items 231 and 233).

## The openers (item 232)

| Case | What happens |
|---|---|
| Suggested order untouched, or only the keeper or captain changed | As before: the player is asked for both openers |
| Order changed, routine picks on | Both openers go in, each sent as the command a click sends. The game still asks after the fifth wicket, in the last five overs and in a tight chase |
| Order changed, routine picks off | Asked every time |
| Order changed, whenever asked for a batter | The next player is marked "Next in your order" instead of "Recommended" |

**A chase that is tight from the first ball** (180 or more to win) still asks for the openers. The answer says both that openers go in and that a tight chase asks; the owner chose to keep asking (item 241).

**How the match screen knows.** No save, link or hash holds it. On "Play match" the career page compares the order the match starts with against the suggestion for the same 11, and leaves a note in the tab's session storage, keyed by the match (`apps/web/src/match/own-order.ts`). The note survives a reload. If it is lost (the tab was closed), the match asks for the openers as it does today, and "Play match" from the career page writes it again.

**After a reload.** The page never sends a pick until the player acts on that page: starts the match with "Play match", calls the toss, chooses an innings, picks a player or plays on. So a reload at the toss waits at the toss, and a reload at the choice of openers asks for them. If the player then picks one opener, the other follows.

## Checks on the match

`playUserTierFixture` accepts the policy's eleven, as before, or the same legal 11 in another order with a specialist keeper and a captain from the eleven. Every other check stays, including the opposition's eleven. A changed order, keeper or captain is labelled `LC_TIER_USER_ORDER_V1` inside the hashed outcome; an accepted suggestion keeps today's label. An untouched list sends only the names, as before.

The unit test pins two hashes taken on `4a6099e`: the setup of a match in the suggested order, and the finished season state holding its completion. No engine, generator, probability, other-club selection, schema or save version changed.

The suggested order is worked out by the code that checks the eleven. It looks at no weather, so it says nothing about a wash-out.

## For stage 2

`TieredCareerApp.tsx` holds the player's eleven as `own`; null means the suggestion. A starting order from the save would be put there when the fixture changes.

## Bundle size

Measured with `npm run build && npm run budgets:check` on this branch with `main` (`cf3dae8`, the balance report) merged in. The owner approved the limits on 24 December (item 240); they are set in their own commit.

| Metric | Measured | Old limit | New limit |
|---|---:|---:|---:|
| `assets/TieredBattingOrder.js` raw (new) | 3,209 | none | 3,300 |
| `assets/TieredBattingOrder.js` gzip (new) | 1,439 | none | 1,500 |
| `assets/TieredCareerApp.js` raw | 57,998 | 57,000 | 58,000 |
| `assets/TieredCareerApp.js` gzip | 15,804 | 15,500 | 15,900 |
| `assets/tiered-career.worker.js` raw | 688,831 | 688,200 | 688,900 |
| `assets/tiered-career.worker.js` gzip | 208,026 | 207,900 | 208,100 |
| `offline-manifest.json` raw | 2,520 | 2,500 | 2,600 |
| `total:script` raw | 2,408,043 | 2,402,600 | 2,408,100 |
| `total:script` gzip | 649,514 | 647,300 | 649,600 |
| `total:script` files | 26 | 25 | 26 |
| `total:other` raw | 1,084,330 | 1,084,300 | 1,084,400 |
| `total:precache` files | 53 | 52 | 53 |

## Checks

Run in a shared Linux container on this branch's working tree before its first commit. Hosted runs are on the pull request.

| Check | Result |
|---|---|
| `npx tsc -b`, `npm run typecheck`, `npm run lint`, `npm run schemas:check` | PASS |
| `npx vitest run tests/unit/tiered-user-match.test.ts tests/unit/stage9b-washouts.test.ts --maxWorkers=1` | PASS, 51 tests |
| `npx vitest run tests/unit/pavilion-routine-picks.test.ts` | PASS, 8 tests |
| `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage4c.spec.ts`, Chromium and Firefox | PASS, 1.9 and 2.9 minutes |
| `npx vitest run tests/unit/tiered-close-leaks.test.ts tests/unit/managed-binding.test.ts tests/unit/tiered-recovery.test.ts --maxWorkers=1` | PASS |
| The wash-out, name layer, close-leak and pitch specs that use the same screen, Chromium | PASS, 9 tests |
| `npm run budgets:check` | FAIL before the raise, on size limits only; PASS after it |
| Abandoning a started match and coming back, by hand-written script in Chromium | PASS: the page shows and keeps the eleven it started with |
| A real screen reader | NOT RUN (the owner's) |
