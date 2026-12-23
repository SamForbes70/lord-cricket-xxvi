# A match frozen on "Finish over", and a way out of any stuck screen

Written 30 November 2026. Branch `pavilion/stuck-match-break-glass`, from `main` at `c0a40bb`.

## The owner's report

"When loading the game, it finds an old game which had frozen on play the next over, and we are stuck there." The owner runs the Windows build of `main` at `c0a40bb` (launcher on `http://127.0.0.1:4180`, saves in the browser). We do not have the save. Everything below was reproduced in Chromium and Firefox in the agent's Linux container, with the builds served on one address and one browser profile kept across "installs", as on the owner's PC. The scripts are in `scripts/stuck-match/` (each says how to run it at its top: `node scripts/stuck-match/<script> <build folder> ...`).

## What was found

### 1. The freeze itself: the alpha build ignores the reply to a refused computer command

Reproduced on the `alpha-2026-11-19` release (`main` at `ff8284a`) with `scripts/stuck-match/monkey.mjs` (exhibition T20 against the computer captain, match-aware opposition and captain's highlights on, pressing "Next delivery" or "Finish over"): 3 of 5 matches froze, each part way through an over in which the computer had already changed its bowling plan. With the standard opposition and without highlights, 8 of 8 matches finished.

The worker log of one freeze (the page's messages `>>`, the worker's replies `<<`):

```
>> {"t":"AI_STEP","id":"ui-10322","rev":172,"team":"team-02"}
<< {"id":"invalid","rev":172,"err":"Invalid request. Check selections, required fields and supported settings."}
```

The computer captain's second bowling-plan change in one over copied the engine's stored plan, which carries an extra `type` field, and the command schema refused it (found and fixed on `main` on 25 November by `819f646`, after the alpha). The controller could not read the request's id from a request it could not parse, so it answered under the id `invalid`. The page drops every reply that is not for the request in flight, so the request stayed in flight for ever: "Applying…" on the decision panel, every advance button disabled, no message (screenshot taken by the script).

It freezes again after a reload. The page asks the computer for its step as soon as the match is drawn, the computer proposes the same refused change, and the page waits again. Revision 18 before and after a reload in `scripts/stuck-match/owner-story.mjs` step 2. In a career, scenario or tournament match the computer opponent, the match-aware setting and the match's highlights pace all come back on their own, so every start of the game reopened the match frozen. That is the owner's report.

### 2. Why the newer build did not help: the offline copy served the older build

The game installs a service worker that keeps an offline copy of each build in a cache named after it, and keeps up to two of them. It answered every request with `caches.match()`, which searches every cache, oldest first. After an update, the older build's page was still found first, so the older build kept running.

`scripts/stuck-match/swexp.mjs`, the alpha build first, then `c0a40bb` on the same address and profile:

| Step | Page served, Chromium | Page served, Firefox |
| --- | --- | --- |
| Alpha installed | `main-O7K-xtjw.js` (alpha) | same |
| `c0a40bb` installed, page reloaded | alpha (new worker waiting) | alpha |
| Browser closed and opened again (new worker now active) | alpha | alpha |
| Reloaded again | alpha | alpha |

`scripts/stuck-match/owner-story.mjs` plays the whole report: the match freezes on the alpha (1), freezes again after a reload (2), a newer build is installed on the same address and the game started again (3), then the game window is closed and opened once more (4). At 3 and 4 the computer opponent is chosen again, as a career, scenario or tournament match restores it, and Finish over is pressed six times.

| Step | `c0a40bb` installed, Chromium | `c0a40bb`, Firefox | This branch installed, Chromium | This branch, Firefox |
| --- | --- | --- | --- | --- |
| 1, 2 | frozen ("Applying…", no message) | frozen | frozen | frozen |
| 3 | alpha served, 0 of 6 moved | alpha served, 0 of 6 moved | alpha served, 0 of 6 moved | this branch served, 6 of 6 moved |
| 4 | alpha served, 0 of 6 moved | alpha served, 0 of 6 moved | this branch served, 6 of 6 moved | this branch served, 6 of 6 moved |

"This branch" is the build of `394c559` (its page script `main-DMRlAtYl.js`); the alpha's is `main-O7K-xtjw.js`.
 The "Application update staged" banner was on screen, but its "Apply update safely" button is disabled while a match is busy, and the frozen match is busy for ever. So the owner was, as far as we can tell, still running the alpha's code, whatever build was installed. [Inference] We cannot see the owner's browser, so this is the most likely explanation, not a certainty; the build's own name for its script, shown by the browser's developer tools as `assets/main-*.js`, would settle it.

When `c0a40bb` is really loaded (its offline copy cleared by the script), the frozen alpha save plays on: 6 of 6 presses moved it.

### 3. In `c0a40bb` itself: silent no-ops after importing or resuming an older match

`tests/fixtures/stuck-match/alpha-2026-11-19-frozen-t20.lcxxvi` is the frozen alpha match, exported from its stuck worker (SHA-256 `addce177c83ba6795f74b5d2c00ba208bdb4defae80cc00753be5e966ffec95c`). Imported into `c0a40bb`, the first "Finish over" did nothing and said nothing:

```
<< {"id":"ui-10001","rev":18}                      IMPORT_SAVE
>> {"t":"AI_STEP","id":"ui-10020","rev":19}  <<  {"id":"ui-10020","rev":19}   (no step taken)
>> {"t":"ADVANCE_WITH_CAPTAINS","id":"ui-10022","rev":19,"scope":"OVER"}  <<  {"id":"ui-10022","rev":19}   (no ball)
```

The page numbers its commands `ui-(10000 + revision + 1)` onwards, and only the replies that open a match (boot, load, retry) moved that number past the ids the match had already committed. Older builds used up ids faster than revisions (the alpha's save at revision 18 already held `ui-10032`), so after an import, or a match resumed by a career, scenario or tournament start, the page reused committed ids. The worker treats a request whose id is already committed as done and answers with nothing changed. One press was lost here; a computer decision lost the same way (a bowler to choose) would leave the match waiting for good, because the page asks the computer only once per revision.

### 4. In `c0a40bb`: other ways the screen could hang without a word

- **The worker's queue could die.** Requests were chained `queue = queue.then(handler)`. When a request failed and its error reply failed too (both read the save list), the chain rejected, every later request was skipped, and the worker never answered again, while its lease timer kept the match locked to that tab. Reproduced in `tests/ui/break-glass.spec.ts` ("a reply the worker cannot build…") with two save rows the save list cannot sort: on `c0a40bb` the match screen never finished loading.
- **No limit on waiting.** The page waits for each reply with every match control disabled and shows "Applying…" for as long as it takes, with nothing else said.
- **A reply the page fails to handle** left the controls disabled, because the busy flag was cleared only at the end of the handler.
- **Read only.** A match open in another tab or window is read only; the page retried for 30 seconds, then still said "(retrying)", and "Retry write access" was at the bottom of the page among the saved games.
- **A refused computer command stopped every advance.** Since the unified advance (`UNIFIED_ADVANCE.md`), the worker asks the computer before every ball; a command the engine refused stopped the advance before its first ball, every time, so such a match could never move again. Not seen with today's captain policies (below), but it was the same shape of fault as the alpha's.

### Checked and not at fault

- **Batch state is not saved.** `batchState`, `advanceBatch`, `inflight`, `busy`, `aiStepPending`, `heldPanelClick`, `advanceInFlight` and the computer's step stamps live only in the page's memory; a reload starts them afresh. The saved match holds only the engine's state, events and commands, so a save made in the middle of "Finish over" or "Finish match" resumes at its last committed ball. Checked in Chromium with `scripts/stuck-match/interrupt.mjs`: the browser closed 60 ms into a "Finish over" on the alpha, then the save resumed on `c0a40bb` from the title's Continue and played on (3 of 3 presses moved it).
- **No phase without an action.** 96 matches played through the worker's own advance loop on `c0a40bb` (T20 and one-day, 12 seeds, the computer on each side, ball by ball and over by over, the player's choices made by the fixture autopilot): no refused computer command, no decision the computer failed to take, no blocked advance (for example a field illegal for a new batter that only the computer may change). The run is not kept as a test.
- **Older save formats.** The alpha's save resumes on `c0a40bb` and on this branch on its own engine (synthetic-alpha-01).

## What changed

All in `apps/web`. No engine, rules, generator, random stream, probability table or captain policy changed, and no persisted format changed.

| Fault | Change |
| --- | --- |
| 2. Older build served after an update | `apps/web/vite.config.ts` (the generated `sw.js`): each build answers from its own cache first, then the network; an older retained copy is used only when offline. The first start after installing this build may still show the older build (its worker is still in charge); the next start, or "Apply update safely" on the title screen, runs this one. Confirmed with `owner-story.mjs` (table above): this build is served from the next start in Chromium and from the first in Firefox, and Finish over moves 6 of 6 times. |
| 1 and the same shape today: a reply under another id | `apps/web/src/match/request-queue.ts`: every reply carries the request's own id. |
| 4. Dead queue | `request-queue.ts`: every request is answered: the full reply, or an error reply, or a last-resort reply built from the id alone; the queue never rejects. Used by `match.worker.ts`. |
| 3. Reused command ids | `match.worker.ts`: every reply carries `commandIdFloor`, the highest id the open match has committed, as the launch replies already did. |
| 4. Refused computer command | `advance-with-captains.ts`: a refused computer command (nothing applied, nothing saved) is skipped and play goes on; the reply lists it (`captainRefusals`) and the match screen says so. A save failure still stops the advance. Matches with no refusal play exactly as before. |
| 4. No limit on waiting | `main.tsx`: after 30 seconds without a reply the match screen says the match engine has not answered, that it may still be working, and points to Leave and go to title (and Reload). It changes nothing by itself. |
| 4. Reply handler failure | `main.tsx`: the controls are released and the failure is shown. |
| 4. Read only | `main.tsx`: a notice at the top of the match screen says the match is open in another tab or window, what to do, and holds the one "Retry write access" button; after the retries it no longer says "retrying". |
| A screen that throws | `main.tsx`: a screen that fails while drawing shows what happened, Leave and go to title, and Reload, instead of a blank page. |

## Leave and go to title

`apps/web/src/LeaveToTitle.tsx` and `apps/web/src/break-glass.ts`.

**Where.** On every screen but the title: at the end of the masthead on the match screen (setup and live), Scenarios, Tournaments, Rain and reviews and Settings (with no career open), and in a slim strip above the career screens (career, Settings inside a career, imported roster career). It is a button, reachable with Tab, named "Leave and go to title". The recovery build (`engineering.html`) is a separate page with its own link back to the game and is unchanged.

**What it does.** Pressing it opens a short panel that says what will happen; Stay here or Escape closes it with nothing changed. Leave now:

1. stops the match worker at once (the worker is terminated, so one that has stopped answering cannot hold the match, and no write of its can follow);
2. gives back this tab's writer lease (it would expire on its own within 12 seconds);
3. moves the active match pointer off an unfinished match, exactly as New exhibition and the title's new match already do, so the title's Continue no longer opens it;
4. goes to the title screen, which says what happened.

On any other screen it only goes to the title screen.

**Career matches** keep the career rules. The panel offers "Leave and keep the career match" (nothing changes; it stays the active match and still pending in the career) and "Abandon the career match", which is the Abandon career match path: its binding is resolved as abandoned by the player, the match is kept in Saved games as an exhibition and the fixture stays unplayed; playing the fixture again from the career resumes it, as before. Both steps run from the page, so they work when the worker does not answer.

**It never deletes** a save, a career, a binding, a tournament, a scenario record or a setting. Nothing new is stored: the title's notice lives in the page's memory.

## Reset game data (Settings)

`apps/web/src/ResetGameData.tsx`, `apps/web/src/reset-game-data.ts`. At the foot of Settings, for when leaving is not enough.

- Two deliberate steps: type RESET, then press Reset game data.
- It draws before the rest of Settings, which loads in pieces above it, and it stays when one of those pieces cannot be loaded. While the focus is in it, everything above keeps its height, so nothing that arrives late moves the button during a press; what arrived is shown once the focus moves elsewhere.
- **Backup first, on by default:** a download, `lord-cricket-backup-<date>.json` (`LC_BROWSER_DATA_BACKUP_V1`), a plain copy of every row in the game's IndexedDB database and of its local storage. The game does not import it; it is for recovery by hand. A match or career is still exported for play from its own screen. If the backup fails, nothing is cleared.
- **Then it clears** this game's IndexedDB database (every match save, career, tournament, scenario record and binding), local and session storage, and the offline copy (its caches and service worker), and starts again at the title screen. The deletion runs first thing after a reload, before anything opens the database; if another window of the game holds it open, the title says to close it and the reset finishes when it closes.

## Tests

| Test | What it shows | Before the change |
| --- | --- | --- |
| `tests/unit/request-queue.test.ts` (7) | The old chained queue went silent after one failed error reply; every request is now answered, in order, under its own id, including one labelled `invalid` | The first test is the old shape |
| `tests/unit/advance-captain-refusal.test.ts` (3) | A refused computer command is skipped and the over is bowled; a save failure still stops | FAIL on `c0a40bb`: stop `ERROR`, no ball |
| `tests/ui/offline-update-own-cache.spec.ts` | With an older build's cache ahead of this one's, the page served is this build's | FAIL on `c0a40bb` |
| `tests/ui/stuck-match-alpha-save.spec.ts` | The frozen alpha save is imported, the computer captain set as it was, and every "Finish over" moves the match | FAIL on `c0a40bb`: the first press does nothing |
| `tests/ui/break-glass.spec.ts` (6) | The way out on every screen once, reachable with Tab, Escape closes it; leaving a match whose worker never answers (messages to the worker cut off by the test) after the 30-second notice keeps it in Saved games and Continue does not reopen it, after a reload too; a read-only tab says so and leaving it leaves the other tab's match playable; a career match abandoned through the panel has its binding abandoned and the fixture still to play; Reset game data needs RESET, downloads the backup and clears the data; a reply the worker cannot build is still answered | The control did not exist; the last test FAILs on `c0a40bb` (no reply, stuck on loading) |

No existing test was changed.

## What we could not determine without the owner's save

- Which build the owner's browser actually runs, and whether the frozen match is a career, scenario, tournament or exhibition match. The alpha freeze needs the computer captain in match-aware mode or captain's highlights; any other cause of a frozen "Finish over" in the build they run is not ruled out.
- Whether the save holds anything else an older build wrote that this build reads differently. The alpha save we made resumes and plays on.

**What the owner should do:** install this build, close the game window and open it again (or press Apply update safely on the title screen), then open the match. If it still does not move, press Leave and go to title: the match is kept in Saved games. Settings, Reset game data is the last resort, and keeps a backup file.

## Validation

See the pull request description for the commands, the revision and each result.
