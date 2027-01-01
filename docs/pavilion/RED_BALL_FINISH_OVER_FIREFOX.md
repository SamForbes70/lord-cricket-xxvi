# The five-day analytics test stalling in hosted Windows Firefox

Written 18 December 2026. Branch `fix/redball-finish-over-firefox`, from `main` at `af395bd`.

## The fault

`tests/ui/analytics-formats.spec.ts:7` "RED_BALL completed match exposes reconciled event analytics" plays a manual five-day exhibition step by step and, after every click, waits up to 10 seconds for `#decision` to report `aria-busy="false"`. On the hosted Windows Firefox leg of `verify.yml` that wait ran out three times in two days, on three different heads, and passed on re-run each time.

| Run, job | Head | Revision and phase when the wait ran out | Click before it |
| --- | --- | --- | --- |
| 50115470476, 154523341471 | `main` at `585464b` | 230, `AWAITING_BOWLER` | a bowler pick |
| 50230199524 attempt 1, 154918201929 | PR 329 at `c1fa52a` | 379, `AWAITING_BOWLER` | a bowler pick |
| 50230779989, 154920028555 | PR 331 at `6180a3a` | 236, `READY` (innings 3, 13.0 overs) | Finish over |

The suspicion was that "Finish over" does more work each over as a five-day match goes on, until one over takes longer than 10 seconds.

## What the evidence shows

**From the hosted trace** (`windows-browser-acceptance-firefox` artifact of run 50230779989, the failing test's `trace.zip`), click to `aria-busy="false"`:

- Every Finish over and every pick took between 0.35 and 0.74 seconds through innings 1 to 3, rising slowly.
- From about 112 seconds into the test, some steps took 1.1 to 1.2 seconds and one took 3.2 seconds.
- The failing Finish over then made no progress at all for 10 seconds: `data-revision` stayed at 236 and no ball of the over was shown, so the worker had not answered. The steps either side of it were under 1.3 seconds.
- Closing the test's browser context afterwards took 13.9 seconds (`Fixture "context"` in `test.trace`).

So the failing step was **not** the slow end of a smooth growth curve: it was a stall roughly ten times longer than its neighbours, and twice of three it came after a bowler pick, not a Finish over. The 10-second wait is not too short for the work; something held the match worker for more than 10 seconds.

**Measured locally** (Linux container, 4 shared cores, Playwright 1.56 browsers, the throwaway scripts described under Validation), a five-day manual exhibition played as the test plays it:

| What grows with the match | At the start | Late in the match (about revision 350) | Kind of growth |
| --- | --- | --- | --- |
| Heap the red-ball match controller keeps after garbage collection (Node, seed `probe-seed-1`) | 40 MB | 491 MB | with the square of the match length |
| Firefox content process resident memory (holds the match worker) | 395 MB | 869 MB (revision 377) | same |
| Work per commit spent serialising and hashing every event of the match, although only the new events are written (Firefox) | about 5 ms | 50 to 140 ms, once 475 ms | with the match length |
| Size of each saved command's `responseJson` (the whole reply, including the match view) | 11,789 characters | 1,606,198 characters | with the match length |
| IndexedDB `commands` store (Chromium, after 261 commits) | | 175.5 MB | with the square of the match length |
| Firefox IndexedDB files outside the database (one per commit from about revision 200, none removed during the match) | 0 | 93 to 217 | one per commit |

Three findings:

1. **The match controllers kept every reply they had ever given.** `controller.ts`, `controller-odi.ts` and `controller-red5.ts` stored a `structuredClone` of each successful response in a map keyed by request id, so that a repeated request id is answered and not applied twice. Each response holds the whole match view (scorecard, analytics, commentary), which grows with the match, so the kept copies grow with the square of the match length: about 450 MB of old replies in the worker by the end of a five-day match, and about 200 to 540 MB at the revisions where the hosted runs failed (230 to 379). Only the latest reply can usefully be repeated: the worker checks its saved command log before a command reaches the controller.
2. **Every durable commit serialised and hashed every event of the match** (`IndexedDbRepository.commit` in `packages/persistence/src/index.ts`), then wrote only the rows after the stored event count. The rows it threw away were the whole match.
3. **Every saved command record keeps the whole reply** (`responseJson`), about 1.2 MB per command by revision 250, so the commands store grows with the square of the match length. In Firefox each of those values is large enough to be written as its own file outside the database. Nothing reads `responseJson` back (the worker's duplicate check reads only `requestCanonical`; recovered and cloned slots copy it unread; imported history stores an empty string). This is left alone here: see the owner question below.

**The cause, as far as it can be shown here.** [Inference] The 10-second stall is a pause of the Firefox content process on the hosted Windows runner, made more likely as the match goes on by what the match worker holds and writes: a heap that grows with the square of the match length (finding 1), so each full garbage collection has more to trace and the process more memory to page, and IndexedDB writes of more than 1 MB with a new file per commit (finding 3), on a runner where an earlier investigation found Firefox's file handling slow (`docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md`). The stall itself was not reproduced locally: with every storage deletion and fsync slowed (the `scripts/firefox-boot-stall/slowfs.c` shim at 150 ms and 10 ms) late steps rose to about 1.2 to 1.7 seconds but never to 10. Neither the garbage collection pauses nor the file timings could be measured on the hosted runner.

## What changed

No engine, rule, model, random stream, event, snapshot, command record or other persisted format is changed. The same seed plays the same match: the fixed-seed check below gives identical final state, event chain and last reply before and after.

- **The controllers keep the latest reply only** (`apps/web/src/match/request-dedupe.ts`, used by the three match controllers). They still remember the content of every request they have handled, so an id reused with different content is refused however long ago it was used, and the latest request repeated is answered with the same reply as before. An identical repeat of an earlier request is no longer answered with a kept copy of its old reply; it is answered with the current state and changes nothing, which is how the worker already answers a command it finds in its saved command log.
- **A commit hashes only the events it writes** (`eventRowsAfter` in `packages/persistence/src/index.ts`). It reads the stored event count first, because hashing cannot wait inside the write transaction, and the transaction refuses the commit (`SAVE_STALE_REVISION`, nothing written) if the stored count went down in between, which only a concurrent replacement of the save could do. The rows written are the same rows as before.
- **The worker reads the live session to find the next command id** (`commandIdFloor` in `match.worker.ts`) instead of copying the whole match for every reply.

## Measured after the change

Same scripts, same machine, each match a new random seed (so lengths differ), click to `aria-busy="false"`, median and largest step:

| Browser | Steps | Before | After |
| --- | --- | --- | --- |
| Chromium | Finish over, revisions 250 to 299 | 460 ms (largest 660) | 268 ms (largest 337) |
| Chromium | Finish over, revisions 300 to 349 | 443 ms (largest 764) | 267 ms (largest 402) |
| Chromium | Bowler pick, revisions 250 to 299 | 448 ms (largest 1,035) | 256 ms (largest 370) |
| Firefox | Finish over, revisions 250 to 299 | 507 ms (largest 794) | 414 ms (largest 582) |
| Firefox | Bowler pick, revisions 250 to 299 | 453 ms (largest 637) | 376 ms (largest 598) |

| Memory | Before | After |
| --- | --- | --- |
| Red-ball controller heap after GC, Node, revision 352 | 491 MB | 50 MB |
| Firefox content process resident memory, late in the match | 869 MB (revision 377) | 424 to 517 MB (revisions 200 to 302) |

The time per step still grows slowly, because the whole match is still serialised for the snapshot and the reply on every commit. That is the persisted format and is not changed here.

## Owner question

**Q1. Should a saved match command keep the whole reply?** Each saved command's `responseJson` holds the full reply, including the match view: about 1.2 MB per command by revision 250 of a five-day match, 175.5 MB for the commands of one match by revision 262, and a new file per commit in Firefox. Nothing reads it back. Options:

- **A (recommended):** new commands store the reply without its `view` and `catalog` (the identifying fields, the revision, the error and the verification stay), under a new version identifier for the command record's content, so a reader can tell the two apart. Existing saves are untouched. Expected effect [Inference]: the commands store grows with the match length instead of its square, and Firefox stops writing a file per commit.
- **B:** keep the whole reply. If the stall comes back, the next step would be to look at this write.

`docs/pavilion/UNIFIED_ADVANCE.md` already lists the stored `responseJson` as left for a decision.

Decided 18 December 2026 (owner decision 198): option A, built in `docs/pavilion/SLIM_SAVED_REPLIES.md`.

## If it fails again

The failing step's trace will show the revision and the time of every step. A stall with no revision change after steps of under 1.5 seconds points at the content process, as before. A smooth climb to 10 seconds would instead be growth this change did not remove.

## 31 December 2026: a five-minute slow stretch, not one stall

Run 52995870822 (`main` at `d2436a1`), job 164089688582 `windows-acceptance (firefox-2)`: `scorecard-export.spec.ts:7` "RED_BALL" ran out of its 600 seconds. The nightly run on the same revision, 53044017007, passed every check. Times from the failing test's `trace.zip`, click to next click:

| Seconds into the test | Steps | Median step | Longest step |
| --- | --- | --- | --- |
| 2 to 245 | about 375 | 0.46 s rising to 0.78 s | 1.1 s |
| 245 to about 560 | about 65 | 4.4 to 5.4 s | 6.4 s |
| 560 to 600 | about 40 | 1.0 s | 1.2 s |

- It began between two neighbouring steps and ended by itself. That is not growth with the length of the match.
- Bowler picks and Finish over slowed alike, although a pick does far less work.
- The page stayed quick. Reading an attribute took about 20 ms in the slow stretch and about 35 ms before it. Only the wait for `aria-busy="false"`, which needs the match worker's reply, was long.
- The test looks once a second at most while it waits, so a step shown as 4.0 or 5.0 s took up to a second less. The even figures are not a timer in the game.
- No step reached the 10 seconds that failed the analytics test. Here many slow steps added up.

[Inference] Something every command shares was slow for five minutes: saving to IndexedDB, or the worker itself being held. The trace does not record inside the worker, so it cannot say which. **The cause is unknown.** Timing the save and the calculation separately in the worker, as a diagnostic, would tell them apart.

In the same run `windows-acceptance (firefox-1)` (job 164089688928) lost `persistent-world-stage2.spec.ts:7` to its 240 second limit. That test was still moving and close to its end, with no step over 12 seconds, on a different machine about 40 minutes earlier. Nothing shows the two are connected.

## Validation

See the pull request description for each command, revision and result. The throwaway measurement scripts were kept outside the repository: a Playwright script that plays the test's loop against `vite preview` and records every step's time, the stored snapshot size, the Firefox IndexedDB files and the browser's resident memory; and a Node script that plays a fixed-seed five-day match through the red-ball controller, recording heap after GC, the reply size and the final hashes.
