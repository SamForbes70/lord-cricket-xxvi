# Plan step 7, stage 7B: closing the places where true ratings reached the page

Branch `step7/close-leaks`, from `main` at `9b65433`. Inputs: owner items 54 to 66 and 85 to 86 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md) (items 85 and 86 are on the branch `decisions/cash-rerun-answers`, pull request #294). This stage is part (a) of item 85 only: it closes the places listed under "Known and deferred under item 65" in [STAGE7A_SCOUTED_ESTIMATES.md](STAGE7A_SCOUTED_ESTIMATES.md). It adds no save data (item 86). Targeted scouting, the item 68 memory work, the auction drop-out control and the renewal screen are not here.

**Headline.** In a three-tier career the page (main thread, session storage, the IndexedDB records the page reads, every message a worker posts to the page, and the match screens) no longer holds the true skills of other clubs' players. The match engine still plays on true ratings inside the match worker, and the career worker still holds the career (item 65). A club still knows its own players exactly (item 61). Six of the eight places are closed, one (the delivery inspector's chances, place 7) goes to the owner, and one (the career's own export, place 8) stays as every save must. One further place found on the way (a finished three-tier match opened from Saved games) is closed too.

## 1. How

**Two forms of a three-tier launch.** The full launch, `LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED`, holds the season's roster pack (every player's true skills). It now lives only inside the workers. The page holds a new form, `LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE`: V6's fields without `rosterPack`, with `rosterPackSha256` (SHA-256 of the pack's canonical JSON) in its place (`apps/web/src/match/protocol.ts`, `apps/web/src/match/tiered-launch.ts`). V7 is narrower than V6, not wider; V6 still parses and is still read everywhere it was.

**Launch.** "Play match" makes a `MessageChannel` on the page and sends one end with the career worker's `PREPARE`. The career worker posts the full launch into that port and hands the port back to the page with the page's copy (Firefox drops a message still queued from a port whose worker has ended, and the career worker ends when the career screen closes). The page records the copy as the durable binding (the same `LC_MANAGED_MATCH_BINDING_V1` record, its opaque `launch` now V7), keeps the copy in session storage, and holds the receiving end, never started, until the match screen sends it, unread, with the match worker's first `BOOT` (`apps/web/src/match/launch-port.ts`). The match worker reads the full launch from the port and takes it only if its page copy is exactly the copy the page sent; it then binds and starts the match on the full launch as before (`resolveTieredLaunch` in `apps/web/src/match/match.worker.ts`).

**A match already saved.** On a reload, a new tab or a resume, the match worker takes the roster pack from the match's own save and checks it against the copy's hash (`fullLaunch`). The same check rebinds a restored match to its V7 binding (`rebindManaged`). A binding still pending from an earlier "Play match" wins, as it always has; its copy may name another eleven on the same roster pack, which the hash checks.

**Replies.** A reply that carries the launch carries the page's copy (`withLaunch`), and `scoutMatchReply` removes any full three-tier launch from any reply. The filter for the other eleven (stage 7A) now also applies when the open match is a three-tier match that is not, not yet or no longer bound: the worker looks the match's binding up once, whatever its status (`refreshTieredGuard`).

**Settling a finished match.** The page no longer loads the match or its session. `settleTieredMatches` (`apps/web/src/career/managed-match.ts`) lists the career's pending bindings (V7 copies), and only if there is one starts a match worker for the purpose (the same `match.worker.js` file, no new chunk). For each binding it sends `TIERED_SETTLE` with one end of a new channel; the match worker rebuilds the finished match from its save, as the page did, and posts the completed session into the port; the page sends the other end with the career worker's `APPLY`, and the career worker reads the session from it. The page sees only "complete" or not, and the career's answer.

**Formats.** No persisted format is wider. The binding record and its version are unchanged; its opaque launch is the narrower V7 for new bindings. Session storage `lcxxvi-career-match-launch` holds V7 for new launches and still reads V6. No world state, opening, export, IndexedDB store or JSON schema changes (`npm run schemas:check`: 607 verified, none added). Nothing is added to a save. Old saves load: a V6 binding left pending by an earlier build is settled and rebound as before.

## 2. The eight places

| # | Place (stage 7A list) | Outcome | How | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Launch V6 sent to the page, kept in session storage and in the IndexedDB binding, posted to the match worker | Closed for every new launch | Page copy V7; full launch through a port the page never starts | UI spec 7B: session storage and every binding hold no `rosterPack`, `skills` or `completedSession`, and the binding's launch is V7; unit test: V7 holds no pack, equals V6 field for field otherwise, and is turned back only with the pack it names |
| 2 | `RECOVER_MANAGED` replies carry the fixture with its pack | Closed | `withLaunch` gives the page copy; `scoutMatchReply` drops a full launch from any reply | UI spec 7B: the tab reloaded with the link removed from session storage, the restored link is V7; no worker message holds a pack; unit test of `scoutMatchReply` |
| 3 | The page loads whole sessions in `settleTieredMatches`, `loadMatchFor` and `regenerateManagedResult` | Closed for three-tier careers | A match worker started for the purpose rebuilds the match and sends the session through a port to the career worker | UI spec 7B: the match is applied ("Saved after the matches of 2027-03-01."), the binding is `APPLIED`, and no message to the page holds a session; unit test: the rebuilt session holds skills, the reply to the page none |
| 4 | Match save export (`EXPORT_SAVE`) and diagnostic export | Closed | `EXPORT_SAVE` of a three-tier career match is refused ("kept in its career's export"); the diagnostic export holds the events and the engine manifest, never the setup or roster, so it held no skills | Unit test: the diagnostic of a finished three-tier match has no `rosterPack`, `skills`, setup or rating key |
| 5 | Session storage `lcxxvi-career-match-result` | Closed (already by stage 7A, now also for an unbound match) | The reply's career result has no `completedSession` (stage 7A), and the filter now covers an unbound three-tier match | UI spec 7B: after the match, every session storage value is free of `rosterPack`, `skills` and `completedSession`; unit test |
| 6 | The short window before the match worker is bound | Closed | Every reply of a three-tier match is filtered by its binding, bound or not | UI spec 7B: two reloads mid-match, one as a new tab would be, with every worker message checked |
| 7 | The delivery inspector's chances are worked out from true ratings | Not changed: owner question 1 | | |
| 8 | The career's own exports (V9 to V13) hold true skills | Stays | Every save must hold true skills to play on; the file is the player's own | |

**Found and closed on the way.** A finished three-tier match opened from Saved games was not bound (its binding is `APPLIED`), so stage 7A's filter did not apply and the match screen showed the other club's batting ratings, styles and inspector ratings. The binding lookup in place 6 covers it.

**What still holds true skills, by design.** The career save in IndexedDB, the match's own save (`games`, `events` and the `worldPacks` row the match worker writes), the career worker and the match worker (the engine and the computer captain play on true ratings, item 65). The page never reads those records [Inference: a person using the browser's developer tools can always read any IndexedDB record or start a port the page holds; this stage is about what the game's page code holds and shows]. Residual, transitional: a binding an earlier build left pending holds V6, so the page reads it until that one match is settled (`recordManagedLaunch` and the eight-team screens list every binding). The eight-team careers are unchanged (no scouting there).

## 3. Budgets

`npm run build` then `node scripts/bundle-budgets.mjs --measure` (bytes). No budget changed.

| File | `main` at `9b65433` | This branch | Budget |
| --- | --- | --- | --- |
| `tiered-career.worker.js` raw | 539,807 | 539,768 | 540,000 |
| `tiered-career.worker.js` gzip | 160,934 | 161,117 | 162,000 |
| `TieredCareerApp.js` raw / gzip | 34,899 / 8,783 | 34,785 / 8,755 | 35,000 / 9,000 |
| `managed-match.js` raw / gzip | 60,880 / 20,526 | 61,789 / 20,899 | 66,000 / 22,000 |
| `match.worker.js` raw / gzip | 1,011,744 / 224,290 | 1,016,890 / 225,621 | 1,090,000 / 235,000 |
| `total:script` raw / gzip | 2,175,351 / 567,683 | 2,176,647 / 568,114 | 2,250,000 / 580,000 |
| `total:script files` | 13 | 13 | 13 |

The career worker shrank by writing its replies through one helper, which paid for the port code. The settling match worker is the existing `match.worker.js` asset.

## 4. Checks

Code revision `4a16277` (this document is added on top of it; no code changed after). Linux container, 4 CPUs, Node 22, the Playwright Chromium and Firefox builds installed in the container.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `4a16277` | PASS (exit 0) |
| Type check with tools and tests | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | working tree before `4a16277` (same code but the port fallback in `resolveTieredLaunch`) | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `4a16277` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | working tree before `4a16277` (no schema touched after) | PASS (607 verified, none added) |
| Build | `npm run build` | `4a16277` | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` (no `--update`) | `4a16277` | PASS (85 metrics) |
| Stage 7B unit test and neighbours | `npx vitest run tests/unit/tiered-close-leaks.test.ts tests/unit/managed-binding.test.ts tests/unit/request-queue.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts tests/unit/bundle-budgets.test.ts tests/unit/delivery-inspector.test.ts tests/unit/v01-career-event-archive-recovery.test.ts tests/unit/rollout-careers-slice2.test.ts tests/unit/match-ui.test.ts --maxWorkers=2` | `4a16277` | PASS (10 files, 175 tests) |
| Three-tier unit tests (7A season checks, screens) | `npx vitest run tests/unit/tiered-user-match.test.ts tests/unit/tiered-screens.test.ts --maxWorkers=2` | `4a16277` | PASS (2 files, 29 tests) |
| UI, Chromium: three-tier specs, managed recovery, career replay | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts tests/ui/tiered-career-stage7a-scouting.spec.ts tests/ui/tiered-career-stage7b-close-leaks.spec.ts tests/ui/tiered-career-step6-auction.spec.ts tests/ui/tiered-career-step6-upgrade.spec.ts tests/ui/managed-recovery.spec.ts tests/ui/career-replay-and-recovery.spec.ts` | build of the tree before `4a16277` (without the port fallback) | PASS (22 tests, 21.2 min) |
| UI, Chromium: 7A and 7B specs again | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage7b-close-leaks.spec.ts tests/ui/tiered-career-stage7a-scouting.spec.ts` | `4a16277` | PASS (2 tests) |
| UI, Firefox: three-tier specs | `npx playwright test -c playwright.ui.config.ts --project=firefox tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts tests/ui/tiered-career-stage7a-scouting.spec.ts tests/ui/tiered-career-stage7b-close-leaks.spec.ts` | `4a16277` | PASS (6 tests, 9.2 min) |
| Full unit suite | | | NOT RUN locally (the full suite runs in `verify.yml` on the branch) |
| Full workflow | `gh workflow run verify.yml --ref step7/close-leaks` | branch head | dispatched; result in the pull request |

Firefox on the first try: the match screen waited for ever, because Firefox drops a message still queued from a port whose worker has ended (checked in a small Playwright script: Chromium delivers it, Firefox does not, unless the sending end is moved back to the page first). The career worker now hands its end back, and the settling match worker no longer closes its end. Both browsers then passed.

## 5. Owner questions

1. **The delivery inspector's chances (place 7).** On a three-tier match the inspector still shows each ball's chances, worked out from true ratings (the ratings themselves are hidden). [Inference] A patient player could estimate a rating from many balls' chances, because the chances also depend on the plans, pitch, fatigue and the player's own side. Options: (a) keep the chances as now (recommended: the ratings stay hidden, the inspector stays useful, and the estimate needs many balls); (b) hide the chances on every ball of a three-tier match (every ball has a player of the other club as batter or bowler, so "Why?" would show only plans, field and outcome); (c) show the chances in coarse bands (for example to the nearest 5 per cent); (d) work the shown chances out from the club's scouted midpoints instead of true ratings (a new explainer path; the shown chances would then differ from the ones the engine drew on).
2. **Exporting a three-tier career match on its own (place 4).** This branch refuses `EXPORT_SAVE` for a three-tier career match, because the file holds every player's true skills; the career's own export keeps its kept matches. Options: (a) keep the refusal (recommended); (b) allow it as before, accepting that the file holds true skills; (c) allow it only after the match's result is applied to the career.
