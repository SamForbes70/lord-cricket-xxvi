# Hosted Windows `net::ERR_CONNECTION_FAILED` on the browser suite (Directive 02, item E1)

Date: 26 November 2026. Base revision: `main` at `4558fdb`. Status: **cause found and measured on 31 December 2026 (see The cause); the tests now avoid it.**

## Summary

The `windows-browser-acceptance` job sometimes fails one Chromium test with `net::ERR_CONNECTION_FAILED` on `http://127.0.0.1:4180`, the `vite preview` server that `playwright.ui.config.ts` starts. The evidence below rules out the preview server dying, being restarted or being replaced, and rules out a link with run length or memory. What is left is a single TCP connection from Chromium that failed within a few milliseconds while the server was serving other connections. Chromium's error name does not say why, and the retained traces do not keep the operating-system error. This change records that error, and the server's own life, so that the next occurrence names its cause. It does not retry, skip or otherwise hide a failure.

## The cause (31 December 2026)

Chromium's feature `TcpPortRandomizationWin` asks Windows for a random local port on every connection. Windows Server 2025, which the hosted runner uses, now and then refuses such a connection with error 10055 (`WSAENOBUFS`), however few ports are in use. Chromium shows that as `net::ERR_CONNECTION_FAILED`. Earlier notes below that call it a passing shortage of resources on the runner are wrong.

Measured on `windows-latest` with the same Chromium as the tests (141.0.7390.37), three machines each way, ten minutes each, every request on a connection of its own (run 52954435318, from the temporary branch `probe/windows-local-ports`):

| Random local ports | Connections | `ERR_CONNECTION_FAILED` |
| --- | --- | --- |
| On, Chromium's default | 1,094,253 | 55 (19, 17 and 19) |
| Off | 1,087,309 | 0 |

Both ways also show `ERR_CONNECTION_RESET` (345 on, 397 off). [Inference] That is the measurement's own server closing connections while they are being used again; it does not depend on the setting. At most 6 ports were waiting to be freed at the end of any run.

Other projects report the same cause: https://github.com/clast-dev/browser/pull/703 and https://github.com/mippbipp/axonometric/pull/319. The latter says that Playwright turns the feature off itself from version 1.65; this project uses 1.56.

The browser tests now turn it off on Windows (`scripts/chromium-local-ports-args.mjs`). Chromium obeys only the last `--disable-features` it is given, so the argument repeats Playwright's own list with this one added. It is not a retry, and any other connection error still fails the test. The diagnostics stay on.

Not covered: a player's own Chrome or Edge on Windows 11 may do the same. That was not measured. A file that fails to load leaves a broken page, and reloading loads it again.

## Occurrences

All `verify` workflow runs listed by the REST API from 10 to 26 November 2026 (389 runs, main and pull request branches) were checked. 107 concluded `failure`, with 136 failed jobs (105 `windows-browser-acceptance`, 31 `pass07a`). The logs of all 136 were fetched and searched for `ERR_CONNECTION`, `ERR_ADDRESS`, `ERR_NO_BUFFER`, `ERR_FAILED`, `ECONNRESET` and `ERR_EMPTY_RESPONSE`. Three jobs match, all `windows-browser-acceptance`, all Chromium, all on `main`:

| Date (UTC) | Commit | Run / job | Test | Position | Signature |
| --- | --- | --- | --- | --- | --- |
| 16 Nov 22:33 (end of run) | `dcc71dd` | 43959691703 / 133623454176 | `tests\ui\match.spec.ts:67` cancellation waits for the current command to commit | Chromium half; artifacts no longer listed | `page.goto: net::ERR_CONNECTION_FAILED at http://127.0.0.1:4180/#exhibition` |
| 25 Nov 07:11:46 | `b564908` | 45563229102 / 139031701984 | `tests\ui\audio-stage8.spec.ts:3` | test 5 of 228, about 4 minutes into `match-ui` (step started 07:07:27) | console `Failed to load resource: net::ERR_CONNECTION_FAILED` |
| 26 Nov 04:23:40 | `2c15c95` | 45750418506 / 139676582966 | `tests\ui\pavilion-opposition-watch.spec.ts:4` | test 65 of 234, about 21 minutes into `match-ui` (step started 04:02:25) | `page.goto: net::ERR_CONNECTION_FAILED at http://127.0.0.1:4180/#title` |
| 28 Nov 14:04:51 | `412f19c` | 46150358986 / 140995434925 | `tests\ui\roster-career.spec.ts:4` | about 28 minutes into `match-ui` (preview server started 13:36:37) | console `Failed to load resource: net::ERR_CONNECTION_FAILED` for `/assets/reviews-Ds4KmCho.js`; the page never rendered and `setInputFiles` on `Roster JSON` timed out |
| 22 Dec 10:58:03 | `50ff1bb` | 51037542889 / 157577099913 | `tests\m4\slim-saved-replies.spec.ts` new saves keep slim replies | `persistence-m4`, 51 seconds into the step; artifact 17539237963 | console `Failed to load resource: net::ERR_CONNECTION_FAILED` for `/src/match/DeliveryInspector.tsx`; `os_error` 10055 captured (see "Occurrence of 22 December 2026") |

About three in 380 hosted Windows runs. The run after each one passed. The brief described the 26 November failure as about 1.5 hours into the run; that is when Playwright printed its summary. The failure itself was test 65, 21 minutes in, as `match-ui.json` (`startTime` 04:23:40.863Z, duration 195 ms) and `match-ui.log` in the run's `windows-browser-acceptance` artifact show.

## Evidence

From the two artifacts still available (downloaded through `gh api repos/SamForbes70/lord-cricket-xxvi/actions/artifacts/<id>/zip`):

1. **The server was alive at the moment of failure.** In the 25 November trace (`0-trace.network`), five font requests were issued in the same millisecond (07:11:46.379Z to 46.380Z). Four completed with HTTP 200, one of them over a *new* connection (`inter-latin-600`, connect 1.5 ms). Only `barlow-condensed-latin-600-normal-DepVgxBB.woff2` failed, with `net::ERR_CONNECTION_FAILED`. The server was accepting connections at that instant.
2. **The failure was immediate.** In the 26 November trace the navigation started at monotonic 1276999.5 ms and failed at 1277005.1 ms: 5.6 ms, on the test's first request in a new browser context.
3. **The server was not restarted.** Playwright starts the `webServer` once per run. After each failure the remaining tests of both browsers passed against the same server (233 of 234 on 26 November, 227 of 228 on 25 November), and `match-ui.log` contains no server output at all (Playwright prints the server's standard error).
4. **Only Chromium.** Firefox was never affected, although it runs the same tests against the same server. With three occurrences this is suggestive, not conclusive.
5. **Not tied to run length.** The two timed occurrences were 4 and 21 minutes into a step of about 95 minutes.

## Hypotheses

| Hypothesis | Verdict | Why |
| --- | --- | --- |
| `vite preview` crashes, exits or is killed (for example under memory pressure) | Ruled out | Evidence 1, 3 and 5. |
| Server idle timeout or keep-alive closing | Ruled out | A closed idle socket is retried by Chromium; a new connection opened in the same millisecond succeeded (evidence 1). |
| Another server reusing 4180, or a test stopping and restarting the server | Ruled out | `--strictPort`; no test starts or stops a server on 4180; any other server would answer HTTP, not fail the connect. |
| IPv4 or IPv6 resolution | Ruled out | The URL is the IPv4 literal `127.0.0.1`; no name is resolved. |
| Nothing listening (refused connect) | Ruled out | Chromium would report `ERR_CONNECTION_REFUSED`. [Inference] On Windows a refused loopback connect also takes about 2 seconds, because Windows retries the SYN; these failed in under 6 ms. |
| One Chromium TCP connect failing with an operating-system error that Chromium has no name for | **Most likely, not proven** | [Inference] Chromium's Windows socket code maps any connect error it does not recognise to `ERR_CONNECTION_FAILED`. The error code itself is in Chromium's NetLog but not in Playwright traces. Candidates for that code include a Windows Filtering Platform or Defender filter on the hosted image, an ephemeral-port collision, and a race in Chromium's socket set-up when a new context starts. None can be told apart from the existing logs. |

Not reproduced on Linux: nine Chromium tests including the two affected specs passed three times locally with the diagnostics on, and a deliberately refused connect produced `ERR_CONNECTION_REFUSED` with `os_error=111`, not `ERR_CONNECTION_FAILED`. The fault appears specific to the hosted Windows runner.

## Change (diagnostics only)

- `playwright.ui.config.ts`: when `LCXXVI_CHROMIUM_NETLOG_DIR` is set, Chromium is launched with `--log-net-log=<dir>/chromium-<pid>-<time>.netlog.json --net-log-capture-mode=Default`. Each worker loads the config afresh, so a browser restarted after a failure writes a new file. When the variable is unset (the Linux job, local runs) nothing changes. The two browsers that `managed-recovery.spec.ts` launches itself for its retained-profile test were said here not to be logged; that was wrong, and it cost the NetLog of the 28 November occurrence (see "Why the 28 November NetLog was missing" below). The `webServer` command is now `node scripts/ui-preview-server.mjs`, which runs the same `vite preview --config apps/web/vite.config.ts --host 127.0.0.1 --port 4180 --strictPort`, directly under Node rather than through `npx`.
- `scripts/ui-preview-server.mjs`: when `LCXXVI_PREVIEW_SERVER_LOG` is set, appends JSON lines for the server's start and process id, its output, any exit code or signal, every failed 15-second liveness probe (with the Node error code), and a probe count every 5 minutes. Lines are written as they happen because Playwright ends the server with a forced process-tree kill on Windows.
- `scripts/chromium-netlog-summary.mjs`: reads every NetLog line by line (a killed browser leaves an unterminated file), keeps every failed network event that is not routine (cancelled loads, cache misses, cache lookups and Chromium's UDP network probe are left out) with its `net_error` name and `os_error` code, plus all events of each failing source, and writes one small JSON file. It then deletes the raw logs, which reach tens of megabytes. Tested by `tests/unit/chromium-netlog-summary.test.ts`.
- `scripts/owner-acceptance.mjs`: the `match-ui` step now sets those two variables (the NetLog only on Windows) and writes beside its log:
  - `match-ui-preview-server.jsonl`
  - `match-ui-chromium-netlog-summary.json`
  - `match-ui-network-diagnostics.json`, which on Windows includes `netstat -s -p tcp`, TCP connection-state counts, connections on port 4180 and `netsh int ipv4 show dynamicport tcp`, taken before and after the step.
  Step status, exit codes, `acceptance.json` and its version are unchanged; a failure to collect diagnostics is recorded in that file, not thrown.

Measured cost (Linux, Chromium, the same nine tests): 3.2 minutes with the NetLog against 3.1 minutes without; a second pair gave 3.4 and 2.8 minutes, within run-to-run noise. The summary of a clean run is under 1 KB.

## How to tell if it recurs, and what it means

Download the failing leg's artifact (`windows-browser-acceptance-chromium` for `match-ui` and `career`, `windows-browser-acceptance-core` for `persistence-m4`) and open `test-results/owner-acceptance-*/`. The file names below are for `match-ui`; the other two steps write the same files with their own step name in front (`persistence-m4-*`, `career-*`).

0. In `match-ui-chromium-netlog-summary.json`, first read `coverage`: `uncoveredRanges` lists stretches of the step of 60 seconds or more with no NetLog event from any browser, and `filesWithOverlappingWriters` lists logs that more than one browser wrote. If the failing test's time falls in an uncovered stretch or in an overwritten file, the NetLog of that browser is missing and the steps below cannot name the error; record that instead of guessing.
1. `match-ui-chromium-netlog-summary.json`: find the `TCP_CONNECT_ATTEMPT` failure at the failing test's time (`wallTimeUtc`) and read `osError`. [Inference] 10061 (refused) would mean the server was not listening; 10048, 10055 or 10049 would point at local ports (compare `TIME_WAIT` counts in `match-ui-network-diagnostics.json`); 10013 would point at a firewall or filter; any other value names the next thing to investigate.
2. `match-ui-preview-server.jsonl`: a `server-exit` line, or `probe-error` lines near the failure, would mean the server side after all.
3. If the summary shows no failure at the failing time, the error arose before any socket was opened, inside Chromium, and the `failingSourceEvents` of the `URL_REQUEST` show where.

Once the error is known, fix that cause in its own pull request and record it here. Do not add retries to hide it.

## Occurrence of 28 November 2026 (after the diagnostics)

Run 46150358986 on `main` at `412f19c` (the merge of #192), job `windows-acceptance (chromium)`: 140 passed, 1 failed. Evidence from the run's `windows-browser-acceptance-chromium` artifact:

- The trace shows one module request, `http://127.0.0.1:4180/assets/reviews-Ds4KmCho.js`, failing with `net::ERR_CONNECTION_FAILED` 14 ms after navigation started (14:04:51 UTC). The app's module graph did not load, so the `Roster JSON` field never appeared.
- `match-ui-preview-server.jsonl` shows one server start (13:36:37) and no exit; its probe summaries report 159 probes and 0 probe failures up to 14:16:37. The server was alive.
- `match-ui-chromium-netlog-summary.json` holds two NetLog files, covering 13:50:45 to 13:51:39 and 14:05:05 to 14:17:18. Neither covers 14:04:51, so the operating-system error for this occurrence was **not captured**. Both files record only Chromium's routine UDP probe failures. [Inference] The browser instance that failed either wrote no NetLog the summary could keep, or its file was lost when the worker restarted after the failure; the summary script should be checked for that case before the next occurrence.
- The same tree passed every job on the pull request head (`cca1858`) and on #193's head (`e6d8c33`), which contains it.

This is the fourth occurrence, all on hosted Windows Chromium. The cause is still not proven. No retry was added.

### Why the 28 November NetLog was missing

Found on 28 November 2026 from the same artifact and a reproduction on Linux. **Two other browsers wrote into the failing browser's NetLog file and overwrote it.**

- `playwright.ui.config.ts` chose one NetLog path per test worker and passed it in the project's `launchOptions.args`. Playwright's `_browserOptions` fixture (`node_modules/playwright/lib/index.js`, Playwright 1.56.0) stores those launch options as the default for every launch in the worker, and `launchPersistentContext` spreads that default into its own options (`node_modules/playwright-core/lib/client/browserType.js`). So the two browsers that `managed-recovery.spec.ts:275` ("a match survives closing the whole browser with a retained profile") launches itself were started with `--log-net-log=` pointing at the worker browser's file.
- Each of them created that file afresh (truncating it) while the worker's browser, still open, kept writing at its own offset. The summary then read the newest writer's header and events and stopped at that writer's closing bracket, so it never read the worker browser's later events, and it deleted the raw file.
- Evidence in the artifact: the file `chromium-9680-1795873003741.netlog.json` was named at 13:36:43 UTC (the worker's start; the first test began at 13:36:43.763Z) and was 68,092,649 bytes, yet the summary read only 1,019 events, from 13:50:45 to 13:51:39. `match-ui.json` shows `managed-recovery.spec.ts:275` ran from 13:50:36.060Z for 63.7 seconds, in worker 0, the same worker that later failed at 14:04:51. For comparison, the other file held 263,060 events in 35,631,122 bytes. [Inference] The worker browser's events from 13:51:39 to the failure, including the operating-system error, were most likely in that file beyond the closing bracket the summary stopped at; the raw file no longer exists, so this cannot be checked.
- Reproduced on Linux at `8185c61` (Chromium, `LCXXVI_CHROMIUM_NETLOG_DIR` set, `managed-recovery.spec.ts:254`, `:275` and `:317`, all passed): three browsers produced one file, which held a run of 1,127,604 zero bytes where the worker browser's earlier data had been cut away, and the summary's first event was the retained-profile test's start, not the worker's. With the change below the same three tests produce three files, one per browser, none overwritten, and the worker browser's log covers the whole run.

The fix (diagnostics only, no test outcome changes): every Chromium launch now gets its own NetLog path from `scripts/chromium-netlog-args.mjs`, and the retained-profile test passes its own arguments to its two launches; the summary reads every file to its end, marks a file that more than one browser wrote, and reports per-browser and per-step coverage, so a missing log shows as a gap instead of passing unnoticed.

## Fifth occurrence: `persistence-m4`, pull request #194 (28 November 2026)

Run 46167972728, first attempt, on #194's head `d1cffc8` (merge commit `e2eb766`), job `windows-acceptance (core)` 141049682733. In the `persistence-m4` step (`playwright.m4.config.ts`, the Vite development server on `http://127.0.0.1:4190`, step 17:13:03 to 17:13:39 UTC), 16 tests passed and the last, `tests\m4\world-state-v4-roster-packs.spec.ts:10` ("a new world state V4 save stores its roster packs as rows and reloads as V4"), failed after 110 ms: `page.goto: net::ERR_CONNECTION_FAILED at http://127.0.0.1:4190/#exhibition`. The re-run of the run (attempt 2) passed every job.

What it adds: the fault is not specific to `vite preview` or to port 4180; it also struck the development server on 4190, again in hosted Windows Chromium, again immediately, with earlier tests in the same step passing against the same server. The step had no NetLog or server log, so nothing more can be said. The `persistence-m4` and `career` steps now record the same diagnostics as `match-ui` (see "Extended diagnostics" below). The cause is still not proven. No retry was added.

## Sixth occurrence: first operating-system error captured, pull request #206 (30 November 2026)

Run 46413680680, first attempt, on #206's head `f8977d8`, job `windows-acceptance (chromium)` 141830821352, artifact `windows-browser-acceptance-chromium` 15380161115. In `match-ui` (step 11:56:38 to 12:50:45 UTC), 155 tests passed and `tests\ui\edited-world.spec.ts:3` failed: the second tab's "Import saved game" never appeared. The trace shows `http://127.0.0.1:4180/assets/reviews-J7HYA2VD.js` failing with `net::ERR_CONNECTION_FAILED`, so that page's module graph did not finish loading. The re-run of the failed job (attempt 2, job 141868704181) passed.

What the diagnostics recorded:

- **The operating-system error is 10055.** `match-ui-chromium-netlog-summary.json` holds, at 12:07:12.259Z (inside the test, which started at 12:07:01), `TCP_CONNECT_ATTEMPT` with `os_error` 10055, then 1 ms later `TCP_CONNECT`, `TRANSPORT_CONNECT_JOB_CONNECT`, `SOCKET_POOL`, `URL_REQUEST_START_JOB` and `REQUEST_ALIVE` all ending `ERR_CONNECTION_FAILED` (`net_error` -104). This is the first occurrence with the error captured. 10055 is `WSAENOBUFS`, "no buffer space available" (Windows Sockets error codes, Microsoft documentation). The rest of the summary holds only Chromium's routine UDP probe failures (`ERR_ADDRESS_UNREACHABLE`).
- **The log covers the failure.** `coverage.uncoveredRanges` is empty and `filesWithOverlappingWriters` is empty; the NetLog covers 11:56:47 to 12:50:40 continuously.
- **The server was alive.** `match-ui-preview-server.jsonl` has one start, no exit and no `probe-error` lines; its last summary at 12:46:41 reports 199 probes and 0 failures.
- **Local ports were not exhausted.** `match-ui-network-diagnostics.json` (`LC_NETWORK_DIAGNOSTICS_V2`): the dynamic port range is 49152 plus 16,384 ports; before the step there were 14 connections in `TIME_WAIT` and 20 established, after it 47 in `TIME_WAIT` (all on port 4180) and 10 established. Over the step `netstat -s -p tcp` counted 2,539 active opens and 4 failed connection attempts. These counts are taken before and after the step, not at 12:07:12, so a short spike cannot be ruled out, but nothing suggests one.

What it means. [Inference] `WSAENOBUFS` on a connect with a few dozen sockets in use points away from the game, the preview server and ephemeral-port exhaustion, and towards a transient shortage of a kernel resource on the hosted runner (non-paged memory for socket buffers, or a limit imposed by a network filter driver on the image). That is outside this repository's control. It fits the earlier findings: one connect fails within milliseconds while connections opened in the same millisecond succeed, only on hosted Windows, about once in a hundred runs.

Decision for now: keep treating it as a known infrastructure fault. One re-run of the failed job is allowed after the failure has been shown to be this signature (the failing request's `TCP_CONNECT_ATTEMPT` has `os_error` 10055, or the NetLog does not cover it). Still no retry inside the tests, so a different cause cannot hide behind it. If the rate rises, the next step is to record the runner's non-paged pool and socket counts at the moment of failure, not only before and after the step.

## Occurrence of 22 December 2026: 10055 again, in `persistence-m4`

Run 51037542889 on `main` at `50ff1bb`, first attempt, job `windows-acceptance (core)` 157577099913, artifact 17539237963. In the `persistence-m4` step (10:57:12 to 10:58:21 UTC, the development server on 4190) 18 tests passed and `tests\m4\slim-saved-replies.spec.ts` ("new saves keep slim replies") failed: "Confirm XIs and start" never appeared, because one module of the page, `/src/match/DeliveryInspector.tsx`, failed to load with `net::ERR_CONNECTION_FAILED`.

- **The operating-system error is 10055 (`WSAENOBUFS`), as in the sixth occurrence.** `persistence-m4-chromium-netlog-summary.json` holds, at 10:58:03.274Z, `TCP_CONNECT_ATTEMPT` with `os_error` 10055, then `TCP_CONNECT`, `TRANSPORT_CONNECT_JOB_CONNECT`, `SOCKET_POOL`, `URL_REQUEST_START_JOB` and `REQUEST_ALIVE`, all `ERR_CONNECTION_FAILED` (`net_error` -104), within 3 ms. It is the only connect failure in the step. `uncoveredRanges` and `filesWithOverlappingWriters` are empty.
- **The server was alive.** `persistence-m4-preview-server.jsonl` has one start, no exit and no `probe-error` line, and the next test passed against the same server.
- **Local ports were not exhausted.** Connections in `TIME_WAIT` went from 11 before the step to 130 after it, of a dynamic range of 16,384; active opens went from 308 to 495. These are taken before and after the step, not at the failure.

This is the first occurrence with the error captured on the development server. It supports the reading above: [Inference] a transient resource shortage on the hosted runner, not a fault in the game or its servers. No retry was added.

## Not this fault: a Firefox stall on `main` at `543ec4a` (28 November 2026)

Recorded here so that it is not confused with the connection fault. Run 46167285341, first attempt, job `windows-acceptance (firefox)` 141047522534: `tests\ui\career-replay-and-recovery.spec.ts:100` (V01-019 checkpoint inspector) failed with `locator.click: Timeout 10000ms exceeded` waiting for the `Aster Harbour` button. `CareerApp` stayed on "Loading Lord Cricket XXVI…" (shown while it is busy, before `service.boot` has given it a state) for more than 10 seconds: the page snapshot in the first attempt's `windows-browser-acceptance-firefox` artifact (`error-context.md`) holds only that text, and the trace's network log holds 8 requests, all answered 200. The re-run of that job passed, and the same code passed Firefox on the CP13 head and on #194's heads `4d77418` and `d1cffc8`. It is not the connection fault (Firefox, and no failed request). Cause unknown; seen once. The test was not changed.

Seen again on 30 November 2026 (run 46413680680, first attempt, #206's head `f8977d8`, `tests\ui\awards-stage10.spec.ts:60`) and explained the same day in [FIREFOX_CAREER_BOOT_STALL.md](../pavilion/FIREFOX_CAREER_BOOT_STALL.md): Playwright's Firefox deletes each closed test context's site data, mostly the game's offline copy, and the next context's storage waits for that deletion, which is slow on the hosted Windows runner ([Inference], reproduced on Linux by slowing file deletion). The career screen now says what it is waiting for, and Firefox test contexts no longer install the offline copy unless the spec tests it.

## Extended diagnostics (28 November 2026)

- `scripts/chromium-netlog-args.mjs` gives every Chromium launch its own file, `chromium-<label>-<pid>-<epoch ms>-<launch number>.netlog.json`, and gives nothing when `LCXXVI_CHROMIUM_NETLOG_DIR` is unset. `playwright.ui.config.ts` (label `worker`), `playwright.m4.config.ts` (`m4-worker`) and `playwright.m6g.portable.config.ts` (`career-worker`, Chromium project only) use it, and `managed-recovery.spec.ts` passes `retained-profile` arguments to the two browsers it launches. A test that launches Chromium itself must do the same.
- `scripts/ui-preview-server.mjs` takes `--port=<port>` and `--dev` (parsed in `scripts/preview-server-arguments.mjs`). `playwright.m4.config.ts` now runs `node scripts/ui-preview-server.mjs --dev --port=4190`, the same `vite --config apps/web/vite.config.ts --host 127.0.0.1 --port 4190 --strictPort` as before; `playwright.m6g.portable.config.ts` runs `node scripts/ui-preview-server.mjs --port=4173`, the same `vite preview` on 4173 as before. Both now run directly under Node rather than through `npx`, as `match-ui` has since 26 November.
- `scripts/chromium-netlog-summary.mjs` (summary version `LC_CHROMIUM_NETLOG_SUMMARY_V2`) reads every file to its end, even past a closing bracket, splits it into segments at a second header, a run of zero bytes or a closing bracket, sets `writersOverlapped` with the evidence, reads the label, process id and launch time from the file name, and writes a `coverage` section: each browser's first and last event, the covered stretches, and the stretches of the step of 60 seconds or more with no event (`uncoveredRanges`). An uncovered stretch is either an idle browser, Firefox's half of an unsplit run, or a missing log; compare it with the test start times in the step's Playwright report.
- `scripts/owner-acceptance.mjs` runs the diagnostics on `persistence-m4` (port 4190), `match-ui` (4180) and `career` (4173). `<step>-network-diagnostics.json` is now `LC_NETWORK_DIAGNOSTICS_V2`: it adds the step's `port`, `startedAtUtc` and `endedAtUtc`, and counts connections on the step's own port (`connectionsOnPort`, replacing `connectionsOnPort4180`). The NetLog is still written on Windows only. Step status, exit codes, `acceptance.json` and its version are unchanged.
- Measured cost on Linux (Chromium, revision in the pull request): full `tests/m4`, 17 tests, 44 seconds with the configuration from `main`, 44 and 44 seconds with the new one, and 44 and 43 seconds with the NetLog and server log switched on. `tests/m6g` Chromium, 12 tests: 171 seconds from `main`, 161 seconds new, 160 seconds with the diagnostics on. The `tests/m4` NetLog reached 102.7 MB in 43 seconds (the development server serves every module separately); summarising it took about 2 seconds and gave a 274 KB summary, and the raw log is deleted as before.

## Verification

Recorded in the pull request description, with commands and revision.

## Two occurrences of 29 December 2026

Both are on `main`, in job `windows-acceptance (chromium-2)`, with 154 passed and 1 failed. In both, the NetLog summary records one `TCP_CONNECT_ATTEMPT` with `os_error` 10055 (`WSAENOBUFS`).

| Commit | Run | Test | The request that failed |
| --- | --- | --- | --- |
| `7be04fd` (scheduled run) | 52418321522 | `tests\ui\player-cards.spec.ts:114`, three-tier career at 390 by 844 | `/assets/TieredSquad-WJkfz2jL.js`, 01:18:28 UTC; the career page then had no selection room |
| `ea15d3e` (the merge of #418) | 52419300272 | `tests\ui\tiered-career-stage7a-scouting.spec.ts:150` | `/assets/reviews-DJtfArCR.js`, 01:57:54 UTC; the page never rendered |

On `ea15d3e` the server's own record shows no failed probe. The failed jobs of that run were run again once. Nothing in the game or the tests was changed.

## Occurrence of 31 December 2026

Run 52925360984 (job 163855074165, `windows-acceptance (chromium-1)`) on pull request 429 at `4495bec`: 168 passed, 1 failed. `super-over-stage14.spec.ts:74` stopped at 08:31:03 UTC with `page.goto: net::ERR_CONNECTION_FAILED` on the first request of a new browser context. That browser's NetLog has exactly one `TCP_CONNECT_ATTEMPT` failure, `os_error=10055`, and one failed page load; no stretch of the step was uncovered. The preview server answered all 259 liveness probes. The pull request redraws one badge. The error is the same as on 30 November and 22 December; nothing here fixes it.

A second one the same morning: run 52934928648 (job 163886616159, `windows-acceptance (chromium-2)`) on `playtest/january-2027-badge` at `dffb4b5`: 173 passed, 1 failed. In `abandon-career.spec.ts:81` one file, `commentary-DuSk91_h.js`, failed to load at 08:55:58 UTC with `net::ERR_CONNECTION_FAILED`; the career screen showed its "This screen stopped working" page with a reload button, and the test waited for the club cards. The NetLog again has one `TCP_CONNECT_ATTEMPT` failure, `os_error=10055`. Two in one morning is more often than the three in 380 runs first counted.
