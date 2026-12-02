# The career screen stuck on "Loading" in hosted Windows Firefox

Written 30 November 2026. Branch `pavilion/firefox-career-boot-stall`, from `main` at `3b54e09`.

## The fault

Twice, on hosted Windows Firefox only, a browser test opened `#career` in a new browser context and the screen stayed on "Loading Lord Cricket XXVI…" for more than 10 seconds, so clicking the club button timed out. Every request was answered 200 and nothing was logged. A re-run passed each time.

| Run | Revision | Test | Test before it in the same browser |
| --- | --- | --- | --- |
| 46167285341, attempt 1, `windows-acceptance (firefox)` | `main` at `543ec4a` | `tests/ui/career-replay-and-recovery.spec.ts:100` | `career-replay-and-recovery.spec.ts:3` (career, replay, export and import) |
| 46413680680, attempt 1, `windows-acceptance (firefox)` | #206's head `f8977d8` | `tests/ui/awards-stage10.spec.ts:60` | `awards-stage10.spec.ts:3` (an exhibition match) |

## What the traces show

From the first attempts' `windows-browser-acceptance-firefox` artifacts (trace, `error-context.md`, `match-ui.json`):

- Both failures are the first action of a new context with no saves: go to `#career`, then click the club button. The writer lease, the read-only retry loop and the size of a save play no part (the career start-up stops at "no active career" before any of them).
- The page and the lazily loaded career code arrived quickly: `load` 264 ms and 316 ms after navigation started, the `CareerApp` chunk 30 ms and 34 ms after it was asked for. The lazy loading did not race the start-up: "Loading" is drawn by `CareerApp` itself, so its code had run.
- **The page then drew nothing for a while.** The DOM snapshot at `load` holds an empty `#root`, and the screencast stays blank until 1.7 seconds (run 1) and 2.8 seconds (run 2) after the career code arrived, when "Loading" first appears. Then nothing changes until the click times out 10 seconds after `load`.
- Both failures came in the first browser of the step, after 17 and 9 tests. Closing that browser afterwards took 3.9 and 19.6 seconds (the "Worker Cleanup" step of `test.trace`).

## Cause

**Playwright's Firefox deletes each closed context's site data, and the next context's storage waits until that deletion has finished. Most of the files to delete are the game's offline copy, which the service worker stores again in every test context. On the hosted Windows runner the deletion is slow enough to keep the next career screen waiting for more than 10 seconds.**

The pieces, with the evidence for each:

1. When a test context closes, Playwright's Firefox removes the context's container and with it all of its site data: `BrowserContext.destroy()` in Juggler (`chrome/juggler/content/TargetRegistry.js` in the Firefox build's `omni.ja`) calls `ContextualIdentityService.remove()`, which calls `Services.clearData.deleteDataFromOriginAttributesPattern({ userContextId })`. Chromium contexts are kept in memory and nothing is deleted from disk, which fits the fault being Firefox only.
2. The game's service worker stores the whole build (30 addresses, about 5 MB) in Cache storage when it installs, which it does in every new context on its first page. Counted in a Firefox profile after a new career: the site's storage held 40 files in 35 folders, of which 31 were Cache body files (in 29 folders) and 3 were IndexedDB files.
3. [Inference] Firefox handles that deletion and a new page's first local storage and IndexedDB access in turn, in its storage manager, so a slow deletion holds the next page's storage. Seen directly below; the internal reason is not checked against Firefox's source.
4. In Firefox the first `localStorage` read of a page is synchronous: while the storage is held, the page's whole main thread stops. The career screens read their settings from local storage while they draw, so the page stays blank. That is the blank stretch in both traces.
5. [Inference] Deleting files is much slower on the hosted Windows runner than in the Linux container (for example through real-time scanning). Not measured on Windows.

### Reproduced on Linux

`scripts/firefox-boot-stall/slowfs.c`, preloaded into Firefox, makes every deletion under the profile's `storage` folder take a set time (and each `fsync` there 10 or 20 ms), standing in for a slow disk. Everything else is the real build and the real browser (Playwright 1.56.0, Firefox build 1495).

**The hosted failure, reproduced exactly.** `tests/ui/career-replay-and-recovery.spec.ts` in Firefox, `--repeat-each 5`, each deletion 150 ms, build of `3b54e09`: the test at line 100 failed 5 of 5 with the hosted error (`locator.click: Timeout 10000ms exceeded` waiting for the club button) and the hosted snapshot (`main`, one paragraph, "Loading Lord Cricket XXVI…"); the test before it passed 5 of 5. Without the slow deletions the same spec passed 40 of 40 (below).

**The blank page is a frozen local storage read.** The same probe, timing every storage call in the new page (deletions 300 ms, a career created in the closed context): the first `localStorage.getItem` took 22,744 ms; the page drew "Loading" only after it returned. In other runs the wait fell on the first IndexedDB request instead (an open answered after 22 seconds).

**The offline copy is most of the wait.** A probe (not kept as a test), deletions 300 ms, a context closed before each measurement, time from navigation to the club buttons:

| Service worker in the test contexts | Five measurements |
| --- | --- |
| Allowed (as in the suite before this change) | 1.9 s (first, nothing deleted yet), 24.3, 24.8, 24.5, 24.3 s |
| Blocked | 4.5, 4.9, 5.4, 4.5, 5.4 s |

`scripts/firefox-boot-stall/repro.mjs` (deletions 150 ms, three rounds each): build of `3b54e09`, offline copy allowed, 13.4, 13.4 and 12.9 seconds, none within 10; this branch's build, allowed, 13.2, 13.0 and 13.4 seconds (still slow, now saying why, below); this branch's build with the offline copy blocked, 3.1, 3.0 and 3.3 seconds. Without the preload: 1.5 and 0.9 seconds.

### Ruled out

| Candidate | Verdict | Evidence |
| --- | --- | --- |
| IndexedDB open blocked by a previous test's open connection | Ruled out | Each test context is its own Firefox container with its own storage, so no other connection to its database exists. A blocked open would also have been reported: every repository rejects on `blocked` ("IndexedDB upgrade blocked by another tab") and the screen shows the error. |
| Writer lease (another tab, a stale lease, the read-only retry loop) | Ruled out | A new context has no saves; `boot()` returns at "no active career" before any lease is taken, and the retry loop runs only for an open career. |
| A large save making start-up slow | Ruled out | No save exists in a new context. Locally the whole start-up of an empty profile takes 140 ms (instrumented: open, upgrade, read the active slot, list the careers). |
| The CP13 lazy `CareerApp` racing the start-up | Ruled out | "Loading" is drawn by `CareerApp`, so it had loaded and mounted; its chunk arrived within 35 ms. |
| The service worker change in #206 | Ruled out as the cause | Run 1 was on `543ec4a`, before #206. The service worker matters through the files it stores, not through how it answers requests. |
| CPU load alone | Ruled out | Six busy processes beside a Firefox run: 10 measurements between 1.4 and 2.2 seconds. |

## What changed

### In the game: the career screen never waits silently, and is drawn while it waits

`apps/web/src/career/CareerApp.tsx`, `apps/web/src/career/CareerBootStatus.tsx`, `apps/web/src/career/service.ts`.

- **Storage first, then the screens.** `CareerApp` now opens this browser's saved game storage (IndexedDB, which never stops the page) before the career screens draw, and only then draws them and lets them read their settings from local storage. While the browser holds its storage the page is no longer frozen and blank: the loading screen is drawn and stays responsive. `service.openStorage()` reads only which career is active and changes nothing.
- **Progress and the possible cause.** After 3 seconds the loading screen says which step it is waiting for ("Waiting for this browser's saved game storage to open", "Loading your career from this browser's storage" or "Reading the list of saved careers") and how many seconds so far. After 15 seconds it adds: "This is taking longer than it should. A browser can hold its storage while it clears or writes other site data, and a long career takes longer to load. This screen changes nothing itself. You can keep waiting, or reload the page." and a Reload button. The plain "Loading Lord Cricket XXVI…" line is unchanged.
- Nothing is stored and no persisted format, engine, rule or outcome changed.

### In the browser test set-up: Firefox test contexts do not install the offline copy

`playwright.ui.config.ts` and `playwright.m6g.portable.config.ts`: the Firefox project sets Playwright's `serviceWorkers: "block"`, so a Firefox test context no longer stores the 31 Cache files (and their folders) that its closing would then have to delete. `tests/ui/offline-assets.spec.ts`, the spec that tests the offline copy, opts back in with `test.use({ serviceWorkers: "allow" })`. Chromium is unchanged. A spec added later that tests the offline copy needs the same line (for example the offline update spec that #206 adds).

The game itself is unchanged by this: players still get the offline copy. It is the test harness that deletes a context's data after every test; a player's browser does that only when told to clear site data.

## Tests

| Test | What it shows | Before the change |
| --- | --- | --- |
| `tests/ui/career-boot-status.spec.ts` | Every IndexedDB open is held (the browser holding its storage) under a test clock: the loading screen is drawn, says after 3 seconds what it waits for and for how long, after 15 seconds the possible cause and Reload; no local storage call is made while storage is held; once released, the club buttons appear | FAIL on `3b54e09` in Chromium and Firefox: no step is shown, and the screens read local storage while storage is held |

No existing test was changed apart from the opt-in line in `tests/ui/offline-assets.spec.ts`.

## Repeat counts

Firefox, Linux container, `--repeat-each 20`, the build served by `vite preview` on its own port, trace off.

| Spec | Build and set-up | Result |
| --- | --- | --- |
| `career-replay-and-recovery.spec.ts` | `3b54e09` | 40 of 40 passed |
| `awards-stage10.spec.ts` | `3b54e09` | 40 of 40 passed |
| `career-replay-and-recovery.spec.ts` | this branch, Firefox offline copy blocked | 40 of 40 passed |
| `awards-stage10.spec.ts` | this branch, Firefox offline copy blocked | 41 of 41 passed (a run of `--repeat-each 20` stopped by the agent's 30 minute limit after 13 passes, then `--repeat-each 14`, 28 of 28) |

With deletions slowed to 150 ms (the reproduction above), `career-replay-and-recovery.spec.ts` `--repeat-each 5`: 5 of 10 passed on `3b54e09` (every test at line 100 failed as on hosted Windows); 10 of 10 on this branch. Attribution, `--repeat-each 3`: the offline copy blocked with the old build, 6 of 6; this branch's build with the offline copy allowed, 3 of 6, each failure now showing "Waiting for this browser's saved game storage to open. 9 seconds so far."

The fault was never seen locally without the slowed deletions, so the plain repeat counts show no regression rather than a fix; the fix is shown by the reproduction.

## Limits

- [Inference] That file deletion is what is slow on the hosted Windows runner is inferred from the reproduction and the traces, not measured there. If it fails again the same way, the error context now names the step it was waiting for and how long it had waited.
- The blocked offline copy shortens the wait but does not remove it: deleting the context's own saves still holds the next context (about 4 to 5 seconds at 300 ms per deletion). Tests that store much more per context would wait longer.
- The roster career (`RosterCareerApp`) has the same plain loading screen and was not changed.

## Validation

See the pull request description for the commands, the revision and each result.

## Addendum, 2 December 2026: the stall again, after this change

Main verify run 46853503001 at `0195be4` (hosted Windows Firefox) failed `tests/ui/awards-stage10.spec.ts:60` the same way: `locator.click: Timeout 10000ms exceeded` on the club button straight after `page.goto("/#career")`. The trace (artifact `windows-browser-acceptance-firefox`) shows the change above working as designed and the wait still happening: the page drew at once and stayed responsive, the screen read "Waiting for this browser's saved game storage to open. 8 seconds so far.", and the club buttons appeared 9.9 seconds after the career code arrived, 18 ms before the click's 10 second action timeout ran out. The test before it in the same browser, `awards-stage10.spec.ts:3`, plays a whole exhibition match; with the offline copy blocked, its context still holds about 12 MB of IndexedDB (counted in a local Firefox profile: a 6.2 MB database, a 5.1 MB write-ahead log and a 183 KB stored file), which Firefox deletes when the context closes. Closing that browser after the failure took 11.8 seconds. The delivery inspector merged in `0195be4` plays no part: it stores nothing, and the same test failed the same way at `f8977d8` before it existed.

The game is not at fault: it is waiting on the browser, and says so. The test treated page load as part of a click. `awards-stage10.spec.ts` now waits for the club buttons with a 30 second load allowance, as it already does for the exhibition team screen, before clicking. With every storage deletion slowed to 900 ms (`slowfs.so` above), the old test failed 3 of 3 at the click (test 2 cut short after the career opened, to time only this step) and the new one passed 3 of 3, reaching the career in about 16 seconds. With deletions slowed to 2 seconds the club buttons took 26 seconds, still inside the allowance. Other specs that click a club straight after opening `#career` have the same exposure when they follow a test that stores a lot; they were not changed here.
