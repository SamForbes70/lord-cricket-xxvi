# CP13 accessibility and performance

Studio Production Directive 05, pass CP13 (accessibility and performance), first slice. Branch `pavilion/cp13-a11y-perf`, draft pull request. This is a **self-assessment by the agent that built it: not acceptance, not a playtest, and not a screen-reader walkthrough**. Every finding below comes from automated checks in headless Chromium (and the Firefox runs listed under Checks); no person has used the changed screens and no screen reader (NVDA, JAWS, VoiceOver, Orca) has been run over them. What a screen reader would say is inferred from the live regions and focus in the page and is labelled [Inference].

Baseline: `main` at `412f19c` (CP12B merged). Defect addressed from [CREATIVE_DEFECT_REGISTER.md](CREATIVE_DEFECT_REGISTER.md): CD-051 (main bundle size, P3), in part. The other findings are new, measured in this pass.

## How it was measured

- `scripts/cp13-audit.mjs` (new) walks 17 screens of a served build (title on first launch and after the sound question, exhibition setup, a quick match at the toss, after 14 decisions and at full time, the career start, Clubhouse, Squad, Office, Season and Settings, Scenarios, Tournaments, Rain, Settings without a career, and the engineering recovery page). On each it records the `h1` elements, heading levels that skip, landmarks, the document title, interactive controls without an accessible name (read from Chromium's own accessibility tree), contrast of every visible text element against its effective background, the boundary contrast of every enabled form field, every Tab stop that shows no focus indicator, and every element that still has an animation or transition with a duration. Each screen is measured with the colour scheme emulated as dark and as light. Motion is measured with the system's reduced motion request, and again with the system not asking but the game's own settings set.
- `scripts/cp13-load.mjs` (new) opens four routes of the production build in a new browser context each time (empty cache) and records navigation timing, first contentful paint, the time until the screen's first usable control is ready, and the bytes of script fetched.
- Live-region and focus behaviour during play was measured with a page script that records every change inside a live region (`aria-live`, `role="status"`, `role="alert"`) and the focused element after each key press, while a quick match is played by keyboard. That probe was a scratch script and is not in the repository; the new spec below checks the same behaviour.
- Results: [`cp13/cp13-a11y-before.json`](cp13/cp13-a11y-before.json) and [`cp13/cp13-a11y-after.json`](cp13/cp13-a11y-after.json); [`cp13/cp13-load-before.json`](cp13/cp13-load-before.json) and [`cp13/cp13-load-after.json`](cp13/cp13-load-after.json) (15 runs a route). "Before" is a build of `412f19c`, "after" a build of this branch, both served by `vite preview` on the same machine.
- axe-core is not a dependency of this repository, so it was not used, and none was added.

Environment: Linux container (4 cores, 16 GB), Node 22, Chromium 1243 headless from `/opt/pw-browsers`, loopback network. This is not the owner's reference hardware ([PERFORMANCE_BUDGETS.md](../../PERFORMANCE_BUDGETS.md)) and the timings do not stand for a player's machine.

## Findings

### 1. Structure, names and focus

| Check | Before (`412f19c`) | After |
| --- | --- | --- |
| Screens with exactly one visible `h1` | 17 of 17 | 17 of 17 |
| Heading levels that skip (for example `h2` to `h4`) | 0 on every screen | 0 |
| `main` landmark | one on every screen | one |
| Interactive controls with no accessible name (accessibility tree) | 0 of 607 across the 17 screens | 0 |
| Tab stops with no visible focus indicator | 0 (of 580 stops walked) | 0 |
| Document title | "Lord Cricket XXVI \| Management Career" on every screen, the title and the match included | names the screen (below) |
| Focus after following a link to another screen | the page body: the link went with the old screen | the new screen's `h1` |
| Focus after Next delivery, and after picking the first opening batter | the page body; Next delivery was about 65 Tab presses away again (measured 62 to 70) | stays on the control used |

- **Document title (WCAG 2.4.2).** Every screen had the same title, so a screen-reader user or a person with several tabs could not tell the screens apart. Fixed.
- **Focus on a route change (WCAG 2.4.3).** Following a mode card or a back link replaced the screen and dropped focus to the body, so nothing was announced and the next Tab started from the top. Fixed.
- **Focus lost on every ball (WCAG 2.4.3, 2.1.1).** The decision controls sit in a fieldset that is disabled while a command is applied; Chromium drops focus from a focused control that becomes disabled. A keyboard player pressing Enter on Next delivery was sent to the top of the page each ball and needed 62 to 70 Tab presses to bowl the next one. A pick that keeps the same decision (the first of two openers) did the same. Only a change of decision moved focus back to the panel's heading. Fixed. [Inference: Firefox keeps focus on a disabled control, so it was likely less affected; the Firefox run of the new spec passes.]
- The crest inside the Clubhouse `h1` is already `aria-hidden`, so the heading's accessible name is the club name alone (checked in the accessibility tree), though its text content starts with the crest's initials.

### 2. Live regions during play

Measured by recording every change inside a live region over one quick match played by keyboard with Finish match. Each run plays a different match (a quick match has a new seed), so the counts are per game, not a paired comparison.

| Live region | Before: changes in one game | After: changes in one game |
| --- | --- | --- |
| Field legality card (`role="status"` on the whole card) | 208 | not a live region |
| Field legality verdict (new, settled for half a second) | none | 3 |
| Decision panel "Applying…" / "Up to date" | 28 (two a ball when played ball by ball) | not a live region |
| "Saved match events N to M." during a run | 47 | not a live region |
| Audio caption | 35 | 5 (quiet during a run) |
| Match moment line (new) | none | 4 |
| All | 318 | 12 |

- The **field legality card** was one live region holding its heading, the striker's hand, the phase rule and the counts, so it was re-read whenever the batter or the field changed: several times a ball, and once at each over break it briefly read "Every active outfielder must be assigned to exactly one field position." while the field was reset, then flipped back to legal. [Inference: a screen reader would have read that false problem aloud.]
- "Applying…" then "Up to date" was announced around every ball, and "Saved match events" once per saved chunk of a run.
- **No match moment was announced.** The CP04 moment banner (four, six, wicket, fifty, hundred, maiden, five wickets, hat-trick, result) is visual and leaves after a few seconds; it was not in a live region, so a screen-reader player heard the terse ball caption ("0.3 · 1") and nothing for a wicket or the result.

### 3. Contrast (WCAG 2.2 AA)

The game has one theme, Floodlit (dark, `color-scheme: dark`), and nothing in `apps/web/src` reads `prefers-color-scheme`, so emulating a light scheme changes nothing: on every screen the light and dark measurements were identical. The only light screen is the engineering recovery page (`engineering.html`), measured separately.

| Check | Before | After |
| --- | --- | --- |
| Text elements measured (dark, 17 screens) | 5,163 | 5,125 (the match screens differ run to run) |
| Text below 4.5:1 (3:1 for large text), disabled controls exempt | 0 | 0 |
| Lowest text ratio, game screens | 4.64:1 (Scenarios, the difficulty label) | 4.64:1 |
| Lowest text ratio, engineering recovery page (light) | 5.20:1 | 5.20:1 |
| Form fields (select, text and number inputs) whose boundary is below 3:1 (WCAG 1.4.11) | 162 of 162 on screens with fields; 1.89:1 to 2.59:1 | 0; lowest 5.19:1 |
| Focus ring (`#f6d58d`) against the surfaces it sits on | 6.37:1 (most raised surface) to 12.91:1 (page) | unchanged |

- **Form field boundaries failed 1.4.11.** A select or input's fill is within 1.3:1 of the surface round it, so its 1 px border is its only visible edge, and that border was 30% white: 2.59:1 on the page and panels, 2.16:1 on raised panels, 1.89:1 on the most raised. Fixed with the existing `--fl-faint` colour, which is at least 3.51:1 on every surface in the palette (7.12:1 on the page).
- **Measurement limits.** Text over the ground painting or a gradient (1,462 elements across the screens before, mostly on the match and career screens) is measured against the solid colour under the wash and flagged `overImage`; SVG text (field diagram, charts) is measured against the marker or bar it sits on when there is one, otherwise against the page. Both are reported in the JSON and need a look by eye: CD-054 (Players to watch over the painting) is outside what the walk can measure. Native checkboxes, radios and range sliders are drawn by the browser (`accent-color` gold) and were not measured.

### 4. Reduced motion

| Setting | Before: elements still moving | After |
| --- | --- | --- |
| System reduced motion, every screen | 0 | 0 |
| Match "Highlight motion: Reduced motion", system not asking | 12: the score pulse, the stage fade, the ball call pop and stage glow (when a boundary or wicket was on the stage), and button transitions with a press movement | 0 |
| Career "Reduced motion", Clubhouse | 1: the career screen itself faded in | 0 |
| Career "Reduced motion", Settings page without a career | 2: the screen faded in (the page lacked the setting's class), a link's transition | 0 |

The system request already stopped everything (a global rule in `styles.css`). The game's two settings did not: the match setting stopped the moment banner, the field reel and the commentary flash, but not the rest; the career setting's rule covered what was inside the career screen but not the screen's own fade, and two career pages (Settings without a career, and the club selection) did not carry the setting at all. The dugout jump bar's smooth scroll followed only the system setting. The title, Scenarios, Tournaments and Rain screens have a 0.3 s fade and the auction lot cards a short slide; these follow the system setting only, because the career setting is described on the Settings page as applying to the career screens (recorded under remaining work).

### 5. Keyboard-only full match

A Quick match T20 is now played from the bare address to the result with Tab and Enter only, on Chromium and Firefox, by `tests/ui/keyboard-quick-match-cp13.spec.ts` (new): answer the sound question, Quick match, the toss, bat or bowl, every batter and bowler pick, and Finish match (which stops at the player's own decisions) until full time. A recorder in the page fails the test on any mouse, pointer or touch event. After every action focus must be on a control or the decision heading. Measured on Chromium: 18 actions, at most 7 Tab presses before an action, about 20 s for the whole match.

On `412f19c` the same spec fails (run against a build of `412f19c`: all three tests failed, on the document title and on focus after Next delivery); the scratch probe showed focus at the body after picking an opener and after each Next delivery.

The existing `tests/ui/match.spec.ts` already proves a custom match (both sides human) can be finished by keyboard; this adds the computer-opponent Quick match from the title, which is what a new player meets first.

### 6. Load time and bundle size

**Budgets.** The repository has no bundle-size or page-load budget. [PERFORMANCE_BUDGETS.md](../../PERFORMANCE_BUDGETS.md) sets eight owner-confirmed budgets (command acknowledgement, long tasks, engine and league simulation time, IndexedDB save and active-game load, memory); none is for script size or first load, and none was re-measured here (the active-game load budget is a validated IndexedDB load, not a page load). The only size threshold anywhere is Vite's default warning for a chunk over 500 kB, which is a tool default, not a project budget. CP01 recorded the main bundle as a P3 defect (CD-051) without a target. So the numbers below are measurements, not passes or fails.

Production build (`npm run build`), sizes from the build log:

| Asset | Before | After |
| --- | --- | --- |
| `main` script | 1,578.49 kB (385.08 kB gzip) | 1,199.18 kB (287.62 kB gzip) |
| Career screens (`CareerApp`, loaded when the career is first opened) | in `main` | 300.55 kB (76.04 kB gzip) |
| Roster career and Rain screens (loaded when opened) | in `main` | 18.42 kB and 10.16 kB |
| Shared `managed-match` chunk (career and match) | in `main` | 58.04 kB (19.42 kB gzip) |
| `reviews` chunk (loaded with `main`) | 329.62 kB (98.11 kB gzip) | 329.62 kB (98.10 kB gzip) |
| Main stylesheet | 123.39 kB (25.11 kB gzip) | 111.90 kB (23.05 kB gzip), plus 11.90 kB with the career screens |
| Workers: match, tournament, rain | 929.96, 791.54, 767.74 kB | unchanged |
| Engineering page script, runtime workers | unchanged | unchanged |
| `dist` total | 5,066,523 bytes | 5,075,152 bytes |

Cold load in Chromium, median of 15 runs, empty cache each run, milliseconds from navigation start; script bytes as fetched (the preview server compresses with gzip):

| Route (ready when) | Before: ready / first paint / script fetched | After |
| --- | --- | --- |
| Title (Quick match shown) | 432 / 488 / 483 KB | 411 / 476 / 386 KB |
| Exhibition (Confirm XIs and start enabled) | 718 / 396 / 686 KB | 697 / 384 / 588 KB |
| Career (first club card shown) | 463 / 332 / 483 KB | 456 / 352 / 481 KB |
| Tournaments (first tournament heading) | 433 / 360 / 654 KB | 421 / 336 / 556 KB |

- The title, exhibition and tournament routes fetch about 97 KB less compressed script (about 380 KB less to parse). The career route fetches about the same, in one more request. On this machine the time differences are within run-to-run noise (single runs ranged over roughly 100 ms); the saving is in what a slower machine has to download and compile before the title appears [Inference: not measured on slower hardware].
- CP01 measured the title ready in 639 ms (median of 3, at `976ee76`); this pass's 432 ms baseline is a different build and method (15 runs, ready when Quick match shows), so the two are not compared.

## What changed

Presentation only. No change to the engines, simulation, random stream, outcomes, worker protocol, commands, contracts, persisted formats or preference schema; no new stored key; no new dependency; no network use; nothing new in a simulation path. Settings are read exactly as before; two existing settings now reach parts of their screens they missed.

1. **Screen titles and focus on route change** (`apps/web/src/route-focus.ts`, new; `RootApp` in `apps/web/src/main.tsx`). The tab is titled "Lord Cricket XXVI" on the title screen and "Match", "Career", "Scenario challenges", "Tournaments", "Rain and player reviews", "Settings" or "Imported roster career", then " | Lord Cricket XXVI", elsewhere. After a route change (not the first load), if focus was lost, it moves to the new screen's `h1`; a screen that placed focus itself (the match's decision heading) keeps it. Each screen `h1` gains `tabindex="-1"` (programmatic focus only, not a Tab stop); the existing token rule draws a gold underline, not a box, on a focused heading.
2. **Focus kept in the decision panel** (`MatchApp`). The last control focused inside the decision panel is remembered; when the panel settles and focus was lost, focus returns to it, or to the decision heading if it has gone or is disabled. A change of decision still moves focus to the heading first, so the new decision is read.
3. **Quieter, more useful live regions.** The "Applying…" / "Up to date" text and the "Saved match events" progress are shown but no longer live. The field legality card is no longer live; a hidden line speaks the verdict only when it has changed and held for half a second, never on first display, and clears itself after four seconds so it is not read again when browsing (`useSettledChange` in `LiveFieldPanel.tsx`). The audio caption is not announced while a run of balls plays (Finish over, innings or match); it still shows. A hidden polite line, always in the page, speaks each match moment once ("Wicket. Vero Jorcroft c Halen Normere b Nerin Orinbridge, 0 (3)", "Full time. Aster Harbour won by 10 wickets"), and a run announces only its most significant moment, as the banner shows. It follows the Match moments setting (Off announces nothing).
4. **Form field boundaries** (`floodlit.css`): `var(--fl-faint)` instead of 30% white.
5. **Reduced motion settings reach everything on their screens.** `match-broadcast.css`: Highlight motion "Reduced motion" (`data-motion="REDUCED"`) stops every animation and transition in the match screen and the press movement of buttons; the dugout jump scroll honours it. `career.css`: the career setting covers the screen element itself and the press movement; `CareerApp.tsx`: the Settings page without a career and the club selection carry the setting's class.
6. **Code splitting (CD-051, in part)** (`main.tsx`). `CareerApp`, `RosterCareerApp` and `RainApp` load through `React.lazy` when their route is first opened. The Scenarios and Tournaments screens stay in `main` because the match screen imports constants from them, and because `career.css`, which they import, must keep its place in the cascade. Checked: the stylesheet split moves only `clubhouse.css` and `settings.css` into the career chunk; the one rule set that used to sit between them in the cascade (`pitch-inspection.css`) shares no selector with them, so no rule changes precedence. The offline service worker's precache list is built from the files in `dist`, so the new chunks are cached as before.

## Evidence

- `tests/ui/keyboard-quick-match-cp13.spec.ts` (new, three tests): the keyboard-only Quick match above; Next delivery keeps focus on itself with the busy text and legality card not live and the verdict line live; following Tournaments, the back link and Scenarios by keyboard titles the tab and focuses each screen's `h1`, Shift+Tab reaches the back link and Tab moves on into the screen. All three fail on a build of `412f19c`.
- `tests/unit/route-focus-cp13.test.ts` (new): the title for every route, no en or em dash.
- `scripts/cp13-audit.mjs`, `scripts/cp13-load.mjs` (new) and the four JSON files in [`cp13/`](cp13/).

## Checks

Linux container, Node 22, Chromium 1243 and Firefox 1495 from `/opt/pw-browsers`. Browser runs used untracked copies of `playwright.ui.config.ts`, `playwright.m4.config.ts` and `playwright.m6g.config.ts` on ports 4241 to 4244 with `--trace off`; the audits used a preview server on port 4245.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Build of compiled packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `aa69dbb` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `aa69dbb` | PASS (exit 0). At `509915b` it failed (exit 2: a `NodeListOf` spread in `route-focus.ts` under the tools configuration); `aa69dbb` fixes that |
| Lint and package boundaries | `npm run lint` | `aa69dbb` | PASS (exit 0) |
| Build | `npm run build` | `aa69dbb` | PASS (exit 0); Vite's 500 kB chunk warning is still printed |
| Unit suite | `npx vitest run --maxWorkers=2` | `aa69dbb` | PASS (exit 0): 151 files, 1,295 tests |
| Chromium, full `tests/ui` | `npx playwright test --config <local ui copy> --project chromium --trace off` | `aa69dbb` | PASS (exit 0): 144 passed (43.6 min) |
| Chromium, full `tests/m4` | `npx playwright test --config <local m4 copy> --trace off` | `aa69dbb` | PASS (exit 0): 17 passed |
| Chromium, full `tests/m6g` | `npx playwright test --config <local m6g copy> --trace off` | `aa69dbb` | PASS (exit 0): 12 passed |
| Firefox, full `tests/m6g` | `npx playwright test --config <local m6g copy, Firefox project> --trace off` | `aa69dbb` | PASS (exit 0): 12 passed |
| Firefox, the new spec and 17 specs on the changed screens | `npx playwright test --config <local ui copy> --project firefox --trace off <specs>` | `aa69dbb` | PASS (exit 0): 40 passed |
| Merge with `origin/main` | `git merge-tree --write-tree origin/main HEAD` | `aa69dbb` on `412f19c` | PASS (exit 0, no conflicts); `origin/main` was still `412f19c`, so the tested tree is the merged tree |
| Firefox, full `tests/ui` and `tests/m4` | | | NOT RUN |
| Hosted CI (Linux, Windows core, Chromium, Firefox) | | | NOT RUN locally; see the pull request |
| Screen-reader walkthrough, playtest | | | NOT RUN (no person, no screen reader) |

`aa69dbb` is the code commit; the commit after it adds only this record, the measurement files, the ledger row and the register note. The new spec was also run against a build of `412f19c`: all three tests failed, as expected. The 17 Firefox specs besides the new one: `match`, `accessibility-release-audit`, `field-presentation-stage6`, `audio-stage8`, `audio-cp09`, `finish-over-per-ball`, `title-front-door-cp12`, `title-new-match-cp12b`, `title-guided`, `clubhouse-navigation`, `settings-scale`, `rain-stage14`, `roster-career`, `pavilion-result-settings`, `match-navigation`, `dugout-view`, `offline-assets`.

Specs changed: none. No existing spec asserted the removed live roles: the one that reads the busy text (`finish-over-per-ball.spec.ts`) uses the `.working` class, and the field spec uses the legality card's test id and `data-legal`.

## Self-critique (as an independent accessibility reviewer)

- Nothing here was heard. The live-region design (a moment line, a settled verdict, a quiet caption during runs) is reasoned from the page, not from NVDA, JAWS, VoiceOver or Orca, which differ in how they queue polite announcements [Inference]. A walkthrough with at least one screen reader is the next step and is not something an automated pass can replace.
- The per-ball announcement is still the audio caption ("0.3 · 1", "FOUR!"), which is terse; a ball-by-ball sentence (bowler, batter, runs, score) would serve a screen-reader player better, but it would add a second announcement per ball beside the caption, and choosing between them is a design decision. Done after the owner's direction of 1 December 2026: the ball is announced as a sentence and the caption is no longer announced ([CP13C](CP13C_SPOKEN_BALL_CAPTION.md)).
- Moving focus to the screen heading on a route change is the common pattern, but some players prefer focus to stay at the top of the page; it applies only when focus was already lost.
- The contrast walk measures computed colours. It cannot see text over the painting accurately, anti-aliasing, or the browser's own checkbox drawing; a pixel-sampled check would be stronger.
- The code split is the low-risk part of CD-051. `main` is still 1.2 MB, with Vite's 500 kB warning still printed.

## Remaining work

- **Screen-reader walkthrough** with at least NVDA and VoiceOver, by a person, over the title, a quick match to the result and the Clubhouse. Not run; the owner's earlier screen-reader gate remains owner declared with no measurement stored.
- **Per-ball spoken summary:** done (pull request #216, [CP13C](CP13C_SPOKEN_BALL_CAPTION.md)): each ball is announced once as a sentence and the caption is no longer a live region. Still to be heard with a screen reader (see the walkthrough item).
- **Motion on the title, Scenarios, Tournaments and Rain** followed only the system setting. Done after the owner's direction of 1 December 2026: the Settings page's Reduced motion now reaches those screens and the page says so ([CP13B](CP13B_MOTION_SETTING_REACH.md)).
- **CD-051 further splitting.** Scenarios and Tournaments could load on demand once their launch-key constants move to small modules and `career.css` is imported from `main` itself to keep its cascade place; the `reviews` chunk (330 kB, loaded with `main`) and the workers (768 to 930 kB each) were not examined. Any of these needs its own measured before and after.
- **No bundle or load budget exists.** If the owner wants one, the measurements above are a starting point; setting it is the owner's decision.
- **Firefox full `tests/ui` and `tests/m4`** were not run (see Checks), and hosted CI is in the pull request.

## Follow-up, 29 November 2026: focus lost after an opener pick on Firefox

Branch `pavilion/cp13-focus-race`, draft pull request, from `main` at `4eb05fb`.

**Symptom.** Hosted run 46288979981, attempt 1, job windows-acceptance (firefox), head `6f6468e` (pull request #199): `keyboard-quick-match-cp13.spec.ts:42` failed with "focus after AWAITING_BATTER": after the first opener was picked, focus was on the page body. The re-run passed. The attempt 1 artifact (`windows-browser-acceptance-firefox`, created 18:37 UTC, before attempt 2 started) was still available. Its trace shows the pick (Enter at 1100920 ms) settled at revision 4 within about 150 ms, with the phase still AWAITING_BATTER for the same side. Its page snapshot shows the picked button, "Nave Elmford", now disabled ("Already batting").

**Cause.** Browsers drop focus from a control that becomes disabled at different times. A probe page (a focused button, then disabled) in the container's browsers measured:

| Browser | Fieldset disabled | Button's own `disabled` |
| --- | --- | --- |
| Chromium 141 | focus on the body at once (synchronous, with blur and focusout) | the same |
| Firefox 142 | the button keeps focus through a microtask and moves to the body a task later | the disabled button stays `document.activeElement` until the next rendering update (after the first animation frame), then blur and focusout fire |

Picking the first opener does not change the decision (a second opener is still needed), so the phase-change effect does not move focus to the heading, and the button used becomes disabled for good. The settle effect returns focus only when `focusIsLost()` is true. A probe in the real page (focus events, `aria-busy` and `disabled` changes and animation frames, with timestamps) recorded both orders on Firefox. Usually a frame fell inside the command, Firefox moved focus to the body before the panel settled, and the effect put focus on the heading. Sometimes the whole command ran inside one frame (busy at 3037 ms, settled at 3085 ms, no frame between): when the effect ran, the disabled button still held focus, so focus was not "lost" and nothing happened; at the next frame (3108 ms) Firefox moved focus to the body and no effect ran again. Chromium never shows the late drop, which is why only Firefox failed, and only sometimes. Of the candidate mechanisms in the brief, effect ordering, `lastDecisionControl` being cleared, an unmounted control, `getClientRects()` and React batching were not involved: the remembered control was the right one and the effects ran in order. The late `blur` on Firefox was the cause.

**Fix** (presentation only, `apps/web/src`). `focusIsLost` (`route-focus.ts`) now also counts a disabled active element as lost, since every browser drops focus from it sooner or later. The settle logic moves into `restoreDecisionFocus` in the same file and behaves as before otherwise: back to the control used if it is still enabled and shown, else to the decision heading. As a second guard, `MatchApp` listens for `focusout` from a disabled decision control to nowhere and, on the next frame, restores focus if the panel has settled; a click elsewhere on the page (an enabled control losing focus) is left alone. No engine, worker protocol, command, persisted format or outcome changes.

**Repeat runs** of the whole spec: three tests, `--repeat-each=30` (90 tests a run), one worker, `--trace off`, local untracked copies of `playwright.ui.config.ts` on ports 4271 to 4275, Firefox 142 (Playwright 1495) and Chromium 141 (1243) from `/opt/pw-browsers`. Two runs went at a time on the 4-core container, so the timing is under load. "Before" is a build of `4eb05fb` (`main`), "after" a build of this branch. Test 1 is the one that failed on hosted Firefox; test 2 is "Next delivery keeps keyboard focus".

| Run | Spec | Firefox: failed of 90 | Chromium: failed of 90 |
| --- | --- | --- | --- |
| Before, first run | as on `main` | 6: test 1 four times ("focus after AWAITING_BATTER"), test 2 twice (first-ball wicket, below) | 1: test 2 (first-ball wicket) |
| Before, second run | with the test 2 correction | 2: test 1 twice ("focus after AWAITING_BATTER") | 0 |
| After (`6a51882`) | as on `main` | 0 | not run |
| After (`d239b09`) | with the test 2 correction | 0 | 0 |

Before the fix, test 1 failed in 6 of 60 Firefox repetitions (10%) and never on Chromium; after it, in none of 60 on Firefox and none of 30 on Chromium. [Inference: with a 10% rate before, 60 clean repetitions after would happen by chance about once in 550 tries (0.9 to the power 60), so the fix very likely removes the failure, but repeat runs cannot prove a race is gone.] The first Firefox "before" run wrote its log to a scratch folder another agent also used; its line numbers and failure folders match this branch's spec, so it is counted, but the second Firefox run is the clean comparison. A further Chromium "before" log in that shared folder, whose line numbers matched neither worktree, was discarded and is not counted.

**A second, test-side intermittent failure.** The repeat runs also showed the spec's second test ("Next delivery keeps keyboard focus") failing now and then on both browsers before the fix (Firefox 2 of 30, Chromium 1 of 30, in the first "before" runs in the table above). In each case a wicket fell on the first ball (0/1 after 0.1 overs): the decision went to the next batter's pick (made by the computer) and back to READY, so focus moved to the decision heading, which is the designed behaviour for a change of decision. The test looked only at the final phase, saw READY and expected focus on Next delivery. The test now records every decision the panel shows while the ball is applied and expects Next delivery only when the decision never changed, and the heading otherwise. Both expectations stay exact; this is not a focus fault and the app is unchanged for it.

**Tests.** `tests/unit/route-focus-cp13.test.ts` gains five tests of `restoreDecisionFocus` that put the page in each browser's state at the moment the panel settles. The Firefox-order test (the disabled opener still focused) fails without the `focusIsLost` change and passes with it. `tests/ui/keyboard-quick-match-cp13.spec.ts`: the second test's expectation as above; the first test, the one that failed on hosted Firefox, is unchanged.

**Checks** (Linux container, Node 22, Chromium 141 and Firefox 142 from `/opt/pw-browsers`; browser runs used untracked local config copies with `--trace off`):

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Compiled packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `d239b09` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `d239b09` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `d239b09` | PASS (exit 0) |
| Build | `npm run build` | `d239b09` | PASS (exit 0) |
| Unit suite | `npx vitest run --maxWorkers=2` | `d239b09` | PASS (exit 0): 156 files, 1,346 tests |
| CP13 spec, 30 repeats | `npx playwright test --config <local ui copy> --project <browser> --trace off --repeat-each=30 tests/ui/keyboard-quick-match-cp13.spec.ts` | `4eb05fb`, `6a51882`, `d239b09` | see the table above |
| Chromium, full `tests/ui` | `npx playwright test --config <local ui copy> --project chromium --trace off` | `d239b09` | PASS (exit 0): 147 passed |
| Chromium, full `tests/m4` | `npx playwright test --config <local m4 copy> --trace off` | `d239b09` | PASS (exit 0): 17 passed |
| Chromium and Firefox, full `tests/m6g` | `npx playwright test --config <local m6g copy with a Firefox project> --trace off` | `d239b09` | PASS (exit 0): 24 passed (12 a browser) |
| Firefox, the CP13 spec and nine specs on the match and title screens | `npx playwright test --config <local ui copy> --project firefox --trace off <specs>` | `d239b09` | PASS (exit 0): 24 passed |
| Merge with `origin/main` | `git merge-tree --write-tree origin/main HEAD` | `d239b09` on `4eb05fb` | PASS (exit 0, no conflicts) |
| Firefox, full `tests/ui` and `tests/m4` | | | NOT RUN |
| Hosted CI | | | NOT RUN locally; see the pull request |

The nine Firefox specs: `accessibility-release-audit`, `match`, `finish-over-per-ball`, `match-navigation`, `dugout-view`, `title-front-door-cp12`, `title-new-match-cp12b`, `field-presentation-stage6`, `audio-cp09`.

**Remaining.** Whether hosted Windows Firefox stays clean can only be seen over later runs. A focused control removed from the page (rather than disabled) is still handled only by the settle check, which already counts a disconnected element as lost. No screen reader was used.
