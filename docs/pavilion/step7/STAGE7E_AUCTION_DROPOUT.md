# Plan step 7, stage 7E: the auction drop-out control

Branch `step7/auction-dropout`, from `main` at `695cde5` (stage 7D, pull request #299). Inputs: owner items 100 to 103, recorded on branch `decisions/stage7e-answers` in `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, with items 53 to 55, 59, 72, 75, 77, 79 and 92 of the same record on `main` ([OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md)). Background: the stage 6 cash rerun found the player asked about 97 to 99 lots an auction ([STAGE6_CASH_RERUN.md](../step6/STAGE6_CASH_RERUN.md), section 7, item 2).

**Headline.** The auction room can now drop out for the player. A threshold (Off by default; 40, 50, 55, 60 or 65) drops out of a lot whose player the managed club's scouts rate below it; once the squad has 20 players the room drops out of every lot except a keeper or bowler the squad still needs; and "Drop out of the rest" drops out of every decision left. Each automatic answer is an ordinary D, sent as the Drop out button sends it, so the engine, the replay, the progress row and the sealed record are unchanged. The settings last for the current auction only. No persisted format, contract, schema, engine, runtime or worker changed.

## 1. The rules (owner items 100 to 103)

The rule is one pure function, `autoDropReason` in [`apps/web/src/tiered/auction-dropout.ts`](../../../apps/web/src/tiered/auction-dropout.ts), checked in this order at each decision the auction asks for:

1. **Drop out of the rest (item 100).** A toggle button (`aria-pressed`) under the lot. While it is on, every decision is answered D. Pressing it again stops it.
2. **Squad stop (item 102).** Once the managed club has 20 players (`DROPOUT_SQUAD_STOP`, the computer clubs' target `computerSquadTarget` of item 75; a unit test keeps them equal), every decision is answered D, except on a player the squad still needs. "Needs" is the computer clubs' own rule in `computerMaxBidK` (item 75): a keeper while the club has none, or a bowling-capable player while it has fewer than six. Such a player is still asked about. The rule is always on; there is no setting for it.
3. **Threshold (item 101).** Off, 40, 50, 55, 60 or 65. A lot whose player the managed club believes is rated below the threshold is answered D. "Believes" is `estimatedRoleRating` (`packages/simulation/src/tiered-scouting.ts`): the role rating on the middle of the club's own scouted ranges, the estimate the computer clubs bid on (`lot.believed[]` in the auction set-up). Never a true rating.

The squad stop's exception covers the squad stop only: a needed player the player's own threshold rates below its level is still dropped, because the player chose that threshold. Owner question 2 asks whether that is right.

No maximum price (item 100).

## 2. How it is built

- **The view (worker side).** `auctionRoomView` ([`tiered-auction.ts`](../../../apps/web/src/tiered/tiered-auction.ts)) adds two fields to the lot: `yourEstimate`, the managed club's entry of `lot.believed[]` (item 101), and `needed`, the item 75 need from the managed club's live squad shape. Only the managed club's own belief leaves the worker; no other club's belief and no true rating does (item 54). The field is not called `believed`, so the stage 6 browser check that no `"believed"` key reaches the page (other clubs' beliefs) still holds unchanged.
- **The room (page side).** [`TieredAuctionRoom.tsx`](../../../apps/web/src/tiered/TieredAuctionRoom.tsx) shows "Your scouts' role rating: N" for each lot (with "Your squad needs this player" when it does), a labelled select for the threshold, one line explaining the squad stop and that the settings last for this auction only, and the "Drop out of the rest" button. An effect runs at each new decision point (and when a setting changes): if `autoDropReason` gives a reason, it calls the room's existing `send("D")` at once. That is the same `{ type: "AUCTION", decision: "D" }` worker message as the Drop out button and the clock, so the runtime records it in the same progress row (`LC_TIERED_AUCTION_PROGRESS_V1`) and the rollover seals it in the same auction record. A ref holds the last decision point answered, so a failed reply is never answered twice.
- **The clock (items 72 and 77).** Unchanged. An automatic D is sent on the first render of the decision, before the clock's first second; the clock then stands still while the worker is busy, as before, and restarts at the next decision.
- **Visible and accessible.** Each automatic drop-out is announced in the room's polite status line ("Dropped out automatically: below your threshold.", "... your squad has 20 players.", "... you chose to drop out of the rest.") and added to that lot's line in "Lots settled". The controls are a native select and a native button, reachable and operable with the keyboard (the browser spec uses only the keyboard for them).
- **How long it lasts (item 103).** Component state only (`useState`): no `localStorage`, no save data. A reload resets the threshold to Off and the rest button to off; the decisions already made stay, because they are in the progress row. The "Dropped out automatically" notes on earlier lots are also component state, so after a reload those lots show their outcome without the note.

Nothing in `packages/simulation/src/tiered-auction.ts`, the contracts, the runtime or the worker changed. No new version identifier; the contract schema counts are unchanged (`tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` pass as they are).

## 3. Decisions asked: today and with the control

Measured with a scratch script (not committed; raw rows not committed), modelled on [`scripts/step6/stage6-cash-rerun.ts`](../../../scripts/step6/stage6-cash-rerun.ts): a fresh world state V12 career, seed `lcxxvi-step5-proof-v1`, managed club `team-12`, every match on auto, four seasons. After each season the auction set-up is taken once from the rollover (`previewTieredAuction`), and the same set-up is run under each policy, applying `autoDropReason` to the same `auctionRoomView` the room uses. "Asked" counts the decisions left to the player; automatic answers are not counted. The season was then closed with the all-D decisions, as in the stage 6 rerun. Two scripted players:

- **Drop-all**: drops out of every lot it is asked about (the stage 6 rerun's player, and a player who lets every clock run).
- **Bidder**: bids while the club believes the player 55 or better and the next bid is 400k or less, otherwise drops out.

| Season | Lots | Drop-all today | Drop-all, threshold 55 + squad stop | Bidder today | Bidder, squad stop only | Bidder, threshold 55 + squad stop |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 114 | 23 | 19 | 5 | 3 | 3 |
| 2 | 87 | 87 | 68 | 31 | 25 | 21 |
| 3 | 89 | 89 | 71 | 20 | 16 | 12 |
| 4 | 85 | 85 | 68 | 16 | 14 | 11 |
| **Total (mean)** | | **284 (71.0)** | **226 (56.5)** | **72 (18.0)** | **58 (14.5)** | **47 (11.75)** |

- For the drop-all player, threshold 55 with the squad stop removes about 20% of the questions (284 to 226). The squad stop never acts for this player, whose squad stays at 17 or 18. [Inference] Most lots are believed 55 or better by this club's scouts, so a threshold of 55 removes only the weaker fifth; "Drop out of the rest" is the control that ends a long auction outright (one press; every remaining decision answered at once).
- For the bidder, threshold 55 with the squad stop removes about 35% (72 to 47). The squad stop changes the outcome as item 102 intends: today the bidder fills to 22 players; with the squad stop it stops at 20, and the room answers the remaining 73 to 79 decisions a season itself.
- The engine asks only while the club may bid and is not leading (`runTieredAuction`), so automatic answers can raise the number of decision points (the bidder at 20 players can still bid up to 22), but none of them reaches the player.
- Each season took about 110 s to play and measure on the container below.

Environment: Linux container, Node 22, revision `b784738` (the code commit on this branch).

## 4. Bundle budgets

Measured with `npm run build` then `npm run budgets:check` (and Node's `gzipSync` for the files below).

| File | Before (main `695cde5`) | After | Budget before | Budget after |
| --- | --- | --- | --- | --- |
| `TieredAuctionRoom.js` raw / gzip | 5,303 / 2,066 (baseline file; 2,068 in a local build) | 6,786 / 2,587 | 5,900 / 2,300 | **6,800 / 2,600** |
| `tiered-auction.js` raw / gzip | 4,843 / 2,294 | 4,970 / 2,338 | 5,400 / 2,550 | unchanged |
| `tiered-career.worker.js` raw | 550,398 | 550,398 | 550,500 | unchanged |
| `TieredCareerApp.js` raw | 36,814 | 36,814 | 36,900 | unchanged |

The auction room chunk grew by 1,483 raw and about 520 gzip bytes (the rule module, the select, the button, the estimate line, the notes). The copy was shortened once; the rest is markup the controls need. Under item 92's process the raise is in its own commit (`42edbaa`), touching only `docs/BUNDLE_BUDGETS.json`: the smallest round values that pass. It needs the owner's approval in the pull request (owner question 1). The worker and the career app did not change.

## 5. Checks

Revision: code at `b784738`, budget at `42edbaa`, Linux container, Node 22, local Chromium and Firefox from `npx playwright install chromium firefox`.

| Check | Command | Result |
| --- | --- | --- |
| Compile | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Typecheck with tools and tests | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Build | `npm run build` | PASS (exit 0) |
| Bundle budgets, without `--update` | `npm run budgets:check` | FAIL before the raise (`TieredAuctionRoom.js` 6,786 / 2,587 against 5,900 / 2,300); PASS after `42edbaa` (85 metrics) |
| Unit: auction, targeting, budgets, contract and scoring counts | `npx vitest run --maxWorkers=2 tests/unit/tiered-targeting.test.ts tests/unit/tiered-auction.test.ts tests/unit/bundle-budgets.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | PASS (5 files, 163 tests) |
| Browser, Chromium: the new spec and the stage 6 auction spec | `npx playwright test --config playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage7e-dropout.spec.ts tests/ui/tiered-career-step6-auction.spec.ts` | PASS (2 of 2) |
| Browser, Firefox: the same two specs | `npx playwright test --config playwright.ui.config.ts --project=firefox tests/ui/tiered-career-stage7e-dropout.spec.ts tests/ui/tiered-career-step6-auction.spec.ts` | PASS (2 of 2) |
| Full unit suite, full browser suites, Windows legs | `gh workflow run verify.yml --ref step7/auction-dropout` (dispatched) and the pull request's `pr-gate` | NOT RUN locally; hosted results on the pull request |
| Decisions-asked measurement | scratch script, section 3 | Ran (4 seasons); raw rows not committed |

The unit tests added to [`tests/unit/tiered-auction.test.ts`](../../../tests/unit/tiered-auction.test.ts) cover: the threshold choices and the squad stop's equality with the computer target; D below the threshold and asked at or above it; the squad stop with its keeper and bowler exception (first keeper, fewer than six bowlers); "the rest" on every decision; the view's `yourEstimate` equal to the managed club's `believed` entry and to `estimatedRoleRating` of its own scouted ranges, and not equal to the true role rating for some players; and, on a synthetic rollover, the automatic decisions giving the same decision list, run, sealed record hash and economy hash as a player pressing D at the same points. The browser spec [`tests/ui/tiered-career-stage7e-dropout.spec.ts`](../../../tests/ui/tiered-career-stage7e-dropout.spec.ts) shows the believed rating, threshold 55 dropping out at once with the clock at 200 seconds (and never "Time is up"), a reload resetting the settings while the lot and the lots settled stay, no setting in `localStorage`, "Drop out of the rest" running to the results, and no rating field or other club's belief in any worker reply.

## 6. Owner questions

1. **The auction room chunk budget (item 92 process).** `TieredAuctionRoom.js` needs 6,786 / 2,587 bytes against 5,900 / 2,300.
   - A: approve the raise to 6,800 raw and 2,600 gzip, as in commit `42edbaa`. **Recommended**: the smallest round raise; the rest of the app is unchanged.
   - B: approve a raise with about 10% headroom (7,500 / 2,850), like the other budgets, so the next auction change needs no raise.
   - C: refuse, and the room's copy and markup are cut further (the explanation line and the per-lot notes are the largest parts).
2. **A needed player below the threshold.** At 20 players a keeper or bowler the squad needs is still asked about, unless the player's own threshold rates him below its level, when he is dropped.
   - A: keep it so: the threshold always applies. **Recommended**: the player chose the threshold, and the engine and the rollover already keep every squad legal.
   - B: a needed player is always asked about, whatever the threshold.
3. **Bowler need: five or six.** The squad stop's exception uses the computer clubs' need (item 75: a sixth bowler, fewer than six), while the clubs table's "Needs" text counts to the legal five (B4a).
   - A: keep six, the computer clubs' rule. **Recommended**: it is the rule item 102 names.
   - B: use five, the legal minimum.
