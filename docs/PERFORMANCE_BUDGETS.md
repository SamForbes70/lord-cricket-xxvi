# Reference-hardware performance budgets

The owner confirmed Budgets 1 to 7 on 12 November 2026 (Australia/Brisbane). They gate V01-028, which stays `BLOCKED_EXTERNAL` until Budget 8's numeric threshold is confirmed by the owner and all eight budgets are measured on a recorded qualifying host.

## Reference hardware

A four-core, 8 GB laptop running a supported browser. The repository defines nothing more specific: no CPU model, operating system or browser version. Record the exact host (CPU, memory, operating system, browser name and version) with every measurement. A host that does not meet four cores and 8 GB does not qualify.

## Confirmed budgets and automated harness

`tests/acceptance/performance.spec.ts` and `tests/acceptance/memory-probe.ts` measure all eight metrics automatically across Chromium and Firefox (`npx playwright test --config playwright.acceptance.config.ts`):

| # | Budget | Threshold | Measured by |
| --- | --- | --- | --- |
| 1 | Command acknowledgement, p95 | under 100 ms | 30 samples per browser; click dispatch to committed revision rendered |
| 2 | Long tasks overlapping measured commands, maximum | 50 ms | Long Tasks API; Firefox can omit it, which the report records |
| 3 | T20 engine-only match, p95 | 1000 ms | 20 matches in a worker |
| 4 | Five-day match, p95 | 5000 ms | 20 matches in a worker |
| 5 | 56-match league, elapsed | 60,000 ms | Full default-world league in a worker |
| 6 | IndexedDB save, p95 | 500 ms | 20 commits of a completed 56-fixture season |
| 7 | Active-game load, p95 | 2000 ms | 20 validated loads of the completed season |
| 8 | Total application memory, including workers and native allocations | 768 MiB (confirmed 13 November 2026) | OS browser process-tree PSS/RSS (Linux `/proc/<pid>/smaps_rollup` + `ps`) or PrivatePageCount/WorkingSetSize (Windows `Get-CimInstance Win32_Process`) plus `measureUserAgentSpecificMemory` and main-thread JS heap |

## Memory budget (Budget 8), confirmed

The owner set this at **768 MiB** on 13 November 2026 (see [OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md)), measured as process-tree PSS on Linux and private bytes on Windows, including workers and native allocations. It is the default in `tests/acceptance/memory-probe.ts`; `LCXXVI_MEMORY_BUDGET_MB` overrides it. Stage 11C: for the game's own window (`LordCricketXXVI.exe`, stage 11B) the probe sums the `msedgewebview2` processes (browser name `webview2`); the Windows CI smoke test records that figure but does not gate on it ([build note](pavilion/step11/STAGE11B_WEBVIEW2_WINDOW.md)).

## Observation on a Linux container (not reference hardware)

Chromium 1243 headless on Linux, 13 November 2026, `tests/acceptance/performance.spec.ts`. These show the budgets are not obviously unreachable; they do not accept V01-028.

| Budget | Budget value | Observed |
| --- | --- | --- |
| Command acknowledgement p95 | under 100 ms | 21 ms |
| Longest task overlapping a measured command | 50 ms | none recorded (page-lifetime maximum 99 ms) |
| T20 engine-only match p95 | 1000 ms | 372 ms |
| Five-day match p95 | 5000 ms | 1746 ms |
| 56-match league | 60,000 ms | 20,866 ms |
| IndexedDB save p95 | 500 ms | 38 ms |
| Active-game load p95 | 2000 ms | 36 ms |
| Total application memory (PSS, 17 processes) | 768 MiB | about 596 MiB |

The page-lifetime long task of 99 ms is outside any measured command, so it is not counted against budget 2; it is worth watching on a slower machine.

## Status

The owner declared V01-028 complete on 13 November 2026. No reference-laptop measurement is stored in this repository. If one is taken, record it under `docs/verification-*` and link it here; a miss reopens the item.

## Bundle and first-load budgets

These are separate from Budgets 1 to 8 above. They do not measure the reference laptop and accept nothing; they stop the production build from growing unnoticed. Owner direction, 1 December 2026: "go with your recommendations".

**What is budgeted.** [BUNDLE_BUDGETS.json](BUNDLE_BUDGETS.json) holds the measured baseline, the revision and date it was measured at, and one budget for each metric, about 10 per cent above the baseline and rounded up (100 bytes under 10 kB, 1 kB under 100 kB, 5 kB under 1 MB, 10 kB above; one extra file for a file count). Metrics are taken from `apps/web/dist` after `npm run build`, with Vite's content hash removed from each file name so a budget survives a rebuild:

- every built file's raw size, and its gzip size (level 9) for scripts, styles, HTML and JSON: the entry chunk `assets/main.js`, each lazy chunk (`CareerApp`, `RosterCareerApp`, `RainApp`, `reviews`, `managed-match`), the match, tournament and rain workers, the style sheets, fonts, images, `sw.js` and `offline-manifest.json`;
- group totals (`total:script`, `total:worker`, `total:style`, `total:font`, `total:image`, `total:html`) in bytes and files;
- `total:precache`: what the service worker downloads to install the offline copy, which is `offline-manifest.json` plus every asset it lists (`/` and `/index.html` are both fetched, so both count).

Baseline at `4995e8b` (1 December 2026, Linux, Node 22), bytes:

| Metric | Raw | Raw budget | Gzip | Gzip budget |
| --- | --- | --- | --- | --- |
| Entry chunk `assets/main.js` | 1,246,489 | 1,380,000 | 297,636 | 330,000 |
| `assets/CareerApp.js` | 303,752 | 335,000 | 76,853 | 85,000 |
| `assets/reviews.js` | 332,183 | 370,000 | 98,431 | 110,000 |
| `assets/managed-match.js` | 52,228 | 58,000 | 17,763 | 20,000 |
| `assets/RosterCareerApp.js` | 18,415 | 21,000 | 6,136 | 6,800 |
| `assets/RainApp.js` | 10,574 | 12,000 | 3,613 | 4,000 |
| `assets/match.worker.js` | 948,024 | 1,050,000 | 202,829 | 225,000 |
| `assets/tournament.worker.js` | 806,328 | 890,000 | 169,888 | 190,000 |
| `assets/rain.worker.js` | 782,217 | 865,000 | 169,700 | 190,000 |
| `assets/main.css` | 113,471 | 125,000 | 23,136 | 26,000 |
| Offline copy (`total:precache`, 30 files) | 5,169,336 | 5,690,000 (33 files) | 1,608,051 | 1,770,000 |

The JSON file has the rest (71 metrics). Tournaments have no route chunk of their own: their screens are in `main.js` and their matches run in `tournament.worker.js`.

**First load.** `tests/ui/first-load-budget.spec.ts` opens `/#title` in a fresh browser context and records every same-origin file the page requests, then sums those files' sizes on disk. It checks the count and the bytes against `firstLoad` in the JSON file. Both depend only on which files are requested, not on timing, compression or the cache, so they do not flake; no wall-clock threshold is checked. Baseline at `4995e8b`, identical in Chromium and Firefox: 8 files, 2,008,467 bytes (`index.html`, `main.js`, `main.css`, `reviews.js`, the title image `aster-quay.webp` and three font files). Budget: 9 files, 2,210,000 bytes. The service worker's own precache downloads are not page requests and are covered by `total:precache` instead.

**Where it runs.** `npm run budgets:check` (`scripts/bundle-budgets.mjs`) runs in the pull request gate's `static-checks` job after `npm run build`, and in the full suite's Linux `pass07a` job straight after `npm run verify:07a`, which builds the app; it takes under a second. It fails, exit 1, naming each metric and both numbers, when a metric is over budget, when a built file has no budget (a new or renamed chunk), or when a budget has no built file. The first-load spec is in the UI suite, so hosted Windows runs it in both browsers, and the pull request gate runs it in Chromium on Linux. `tests/unit/bundle-budgets.test.ts` covers the comparison logic.

**Raising a budget deliberately.** Growth is allowed when it is chosen. Build, then run `node scripts/bundle-budgets.mjs --update`: it rewrites the baseline, revision, date and every budget at 10 per cent over the new build, and keeps `firstLoad`, which is edited by hand (a raise there takes the counts from the spec's failure message). Commit the JSON file in the same pull request as the change that grew the build, and say in the pull request which metric grew, by how much, and why. Do not raise a budget only to make a red check green.

## Evidence rules

- Hosted CI, cloud and Linux-container runs are observations only and never count as reference acceptance.
- Each measurement must name the host and the tested revision.
- Passing all budgets on a qualifying host does not by itself accept V01-028; the owner accepts it.
