# Windows unit step: `Timeout calling "onTaskUpdate"`, 5 December 2026

The `unit` step of the hosted Windows core leg (`scripts/owner-acceptance.mjs --scope=core`: `npm test -- --maxWorkers=2`) failed four times on 4 December 2026 with every test passing. Vitest printed one unhandled error, `[vitest-worker]: Timeout calling "onTaskUpdate"`, and exited with code 1. The owner approved a tooling fix on 5 December 2026. This record gives the evidence, the cause and the change.

## Runs

From each run's `windows-browser-acceptance-core` artifact (`unit.log`, `unit.json`, `acceptance.json`):

| Run, attempt | Commit | Runner CPU | Unit step | Tests | Unhandled error |
| --- | --- | --- | --- | --- | --- |
| 47250068522, 1 | `59a7112` (#252 branch) | AMD EPYC 7763 | 1,876 s, exit 1 | 1,687 of 1,687 passed | yes |
| 47326080282, 1 | `1de5bb5` (#252 branch) | Intel Xeon 8370C | 1,917 s, exit 1 | 1,690 of 1,690 passed | yes |
| 47326080282, 2 | `1de5bb5` | AMD EPYC 9V45 | 1,171 s, exit 0 | 1,690 passed | no |
| 47345472430, 1 | `5c81b05` (`main`, #252 merged) | AMD EPYC 9V74 | 1,831 s, exit 1 | 1,709 of 1,709 passed | yes |
| 47349585353, 1 | `b289243` (`main`) | AMD EPYC 9V74 | 1,445 s, exit 0 | 1,712 passed | no |
| 47357906962, 1 | `f148710` (#258 branch) | AMD EPYC 7763 | 1,897 s, exit 1 | 1,721 of 1,721 passed | yes |
| 47357906962, 2 | `f148710` | AMD EPYC 7763 | 1,878 s, exit 0 | 1,721 passed | no |
| 47391761311, 1 | `a381ff9` (`main`) | AMD EPYC 9V74 | 1,517 s, exit 0 | 1,729 passed | no |
| 47445025890, 1 | `a381ff9` (`main`, nightly) | AMD EPYC 9V45 | 1,142 s, exit 0 | 1,729 passed | no |

Every failure was on one of the slowest runs (1,831 to 1,917 s). One run that slow passed (47357906962 attempt 2); no faster run failed. No core run before 4 December had this error. The error names no test file.

## Cause

1. **The limit is fixed.** A Vitest 3.2.4 worker reports each test's start and finish to the main process over RPC (`birpc`). Each call starts a 60 s timer in the worker (`DEFAULT_TIMEOUT = 6e4` in `node_modules/vitest/dist/chunks/index.B521nVV-.js`; `createRuntimeRpc` in `rpc.-pEldfrD.js` passes no other value, and no configuration option changes it). Changing the pool cannot help: the default pool is already `forks`, and the threads pool has the same limit.
2. **A reply is read only when the worker's event loop turns.** When a synchronous stretch ends, Node runs due timers before it reads incoming messages, so if 60 s have passed since the call, the timer fires first even when the main process answered at once.
3. **Synchronous tests in a row are one stretch.** `@vitest/runner` starts the next test in the same chain of promises as the last one, with no turn of the event loop between them (`node_modules/@vitest/runner/dist/chunk-hooks.js`, `runTest` and `updateTask`). A `start` update sent before a run of synchronous tests waits until the whole run ends. `async` code that awaits only other promises (the in-memory repositories in the career tests) does not turn the loop either; a timer, I/O or `crypto.subtle` does.

A minimal reproduction shows this: a file with two passing tests, each 35 s of synchronous work (neither near 60 s alone), fails with exactly this error under Vitest 3.2.4 (local Linux, exit 1, `Timeout calling "onTaskUpdate"`); with the change below it passes with exit 0.

## The long stretches

A local probe (a temporary set-up file, not committed, timing every gap in a 100 ms interval timer and naming the tests around it) on Linux at two workers, with another agent's simulations sharing the 4 CPUs, measured these stretches without a turn on `main` at `a381ff9`:

| File | Longest stretch (s) | Where |
| --- | --- | --- |
| `rollout-odi-tournaments.test.ts` (#242, ADR 046) | 30.9 | the tail of "between the world's clubs" and five whole one-day matches and part of a sixth at the start of "on a tour's generated roster" |
| `season-persistence.test.ts` | 25.8 | `beforeAll`: a whole 14-round season simulated before the first await |
| `tactical-directives-stage1.test.ts` | 25.3 to 26.5 | collection, ten quick tests and the first three match tests in a row |
| `roster-red5-match.test.ts` | 18.8 | across its first two tests |
| `squad-economy-stage4.test.ts` | 13.8 to 14.1 | across two horizon tests |

Hosted Windows takes about 1.5 times as long as this machine on these files (`rollout-odi-tournaments.test.ts`: 53 s here, 75 to 80 s on the failing runs), and on the failing runs the tour test alone took 47.8 to 50.0 s, against 29.1 to 39.1 s on the faster passing runs. A stretch that is the tail of one test plus most of the next therefore reached about a minute on the slowest runners. Which stretch crossed 60 s in each failing run cannot be read from the logs, because the error names no test; these are the longest found.

## Change

- **A turn between tests** (`tests/unit/event-loop-turns.ts`, loaded by `setupFiles` in `vitest.config.ts`). Before a test that follows at least 1 s without a turn, it waits 50 ms on a real timer, so the replies already sent are read and the test starts a fresh stretch. Tests that run close together after a turn pay nothing. The limit then applies to one test's own synchronous stretch, not to a run of tests. It also prints `[event-loop] N s without an event-loop turn, ending in "<test>"` for any stretch of 20 s or more, so the next one is easy to find in a log.
- **Turns inside the longest single stretches.** The tour test in `rollout-odi-tournaments.test.ts` now awaits a timer between its whole simulated matches; `season-persistence.test.ts` awaits one after each simulated round in `buildState`; "every challenge reaches exactly its pinned checkpoint" in `scenario-mode-stage12.test.ts` awaits one between challenges (it was 21.7 s in one stretch locally). This is the pattern `rollout-odi-remaining.test.ts`, `roster-red5-match.test.ts` and `unified-advance-harness.ts` already use.

Not changed: no test is skipped, moved or quarantined; no assertion, time limit, worker count or pool changed; `dangerouslyIgnoreUnhandledErrors` is not used, so a real unhandled error still fails the step. No game, engine, contract or persisted data changed.

## Verification

See the pull request description for the commands, revision and results, and the dispatched full-suite run.
