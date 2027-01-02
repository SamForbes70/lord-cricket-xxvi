# Verification and evidence guide

## Select the correct layer

| Change | Starting evidence | Integration evidence |
| --- | --- | --- |
| Contracts or schema dispatch | `npm run schemas:check`, relevant unit tests | Core gates and supported save fixtures |
| Scoring, RNG or generator | Fixture and independent Python vector checks | Core gates, deterministic replay and cross-format browser checks |
| Career orchestration | Career service and roster-season unit tests | `npm run management:acceptance` and management browser suites |
| IndexedDB or portable archives | Persistence validation unit tests | Real Chromium/Firefox persistence, archive and interruption cases |
| Match presentation or controls | Relevant UI checks | Both browsers, keyboard, narrow viewport, terminal state and replay |
| Analytics | Accepted-event reconciliation | All formats, completed matches, rebuild/cancellation and replay |
| Documentation only | Source review, relative-link checks, whitespace/diff review | Required hosted PR checks; do not claim local application tests were rerun |

## Core command

Run `npm ci` using Node >=22.12 and the committed lockfile, then `npm run verify:09:core`. This includes schema checks, build, type checking, lint and dependency boundaries, scoring fixtures, RNG/probability/generator reference vectors and Vitest. Python 3 is required for the independent reference checks.

`npm run management:acceptance` exercises the complete fictional 56-fixture season. Its successful result does not establish multi-season progression, which remains future scope.

## Browser suites

Install Chromium and Firefox with `npx playwright install chromium firefox`; Linux hosts may also require the browser system dependencies. Do not reinterpret a launch or missing-library error as a product assertion failure.

`npm run test:ui` uses `playwright.ui.config.ts`, built Vite output, both browsers and a preview server on port 4180. Run `npm run build` first. The configuration does not reuse an existing server. It retains traces on failure and writes JSON evidence under `docs/verification-pass09/`; review generated changes before committing.

`npm run smoke -- --workers=1` runs the default smoke configuration. Format and milestone scripts such as `test:m4`, `test:m5a`, `test:m5b`, `test:m6f` and `test:m6g` use separate configurations. Inspect each configuration's web server/build command before assuming the main build supplies its fixture bundle.

A reload, replacement tab, new context and browser process restart are distinct tests. Session-storage loss can be shown with a new tab in a retained context. Full restart acceptance needs retained IndexedDB and the intended browser profile/origin. Record which boundary was actually exercised.

## Hosted checks

Hosted CI is split in two ([split record](verification-pass07a/CI_PR_GATE_SPLIT_2026-12-01.md)).

**Pull requests** run [the fast gate](../.github/workflows/pr-gate.yml), all on Ubuntu 24.04 with Node 22, in parallel:

- `static-checks`: synthetic diagnostic and M7K provenance tests, schemas, build, typecheck, lint and package boundaries, scoring fixtures and engine, determinism, probability and generator vectors, the fictional world audit and the bundle budgets.
- `unit (1/5)` to `unit (5/5)`: the whole Vitest unit and contract suite in five shards of similar run time (`scripts/ci-pr-gate.mjs --unit-files=<i>` splits the files by the measured seconds in `scripts/ci-unit-weights.json`; a file not listed counts as 2 s); each fails on any failed or skipped test. Refresh the weights from the per-file seconds that Vitest's console reporter prints in the `unit (i/4)` job logs when a shard grows much slower than the others; the JSON report leaves out `beforeAll` set-up. `vitest.config.ts` also starts the longest files first by the same weights ([unit budget record](verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md)).
- `browser-smoke`: Chromium only. The smoke suite (`tests/smoke`), the M4 IndexedDB persistence suite, the "desktop essential" layout regression and nine critical UI specs (boot, first-load budget, clubhouse navigation, command acknowledgement, quick match, match report, recovery notice, offline assets, accessibility audit); each run fails on any skipped or flaky test.
- `pr-gate`: the one check to require on pull requests. It fails unless every job above passed and the five shards together ran every unit test file.

**The full suite** ([verify.yml](../.github/workflows/verify.yml)) runs on every push to `main`, nightly against `main` (16:17 UTC) and on demand (`gh workflow run verify.yml --ref <branch>`, which also runs it on a pull request's branch before merge):

- `pass07a-gates`: Ubuntu 24.04, Node 22, synthetic diagnostic tests, research review provenance, core verification (`npm run verify:07a` with `LCXXVI_UNIT_GATE=sharded`: every pass07a gate but the unit gate, which it records as `SHARDED`), research archive browser acceptance, production performance observations and layout regressions.
- `pass07a-unit (1/5)` to `(5/5)`: the pass07a unit gate in five parallel shards (`node scripts/verify.mjs --unit-shard=<i>`), on the same file groups as pr-gate's unit shards, each under the unit gate's own 2,400 s limit; each fails unless it ran exactly its planned files and every test in them passed, none skipped.
- `pass07a`: keeps the check name. It fails unless `pass07a-gates` and every shard passed, from this commit, and the shards together ran every unit test file (`scripts/ci-evidence.mjs --combine-pass07a`; owner decision 70, [record](pavilion/ci/CI_SPLIT_UNIT_GATES.md)).
- `windows-acceptance (core)`, `(unit-1)` to `(unit-5)`, `(chromium-1)` to `(chromium-4)` and `(firefox-1)` to `(firefox-4)`: Windows, Node 22 and `scripts/owner-acceptance.mjs --skip-install --scope=<leg>` in parallel, with a 200-minute job timeout each; the core leg also builds and smoke-tests the EXE; the five unit legs run the unit step in pr-gate's five shards, each under the unit step's own 2,700 s limit; each browser's four legs split the UI spec files by the measured seconds in `scripts/ci-ui-weights.json`, each under the UI step's own 140-minute limit, and the last also runs the career, research and performance suites ([record](pavilion/ci/CI_SPLIT_BROWSER_LEGS.md)).
- `windows-browser-acceptance`: fails unless every Windows leg passed and together they ran the whole acceptance plan with matching Chromium and Firefox test counts, every UI spec file exactly once per browser and every unit test file ([split record](verification-pass07a/WINDOWS_CI_SPLIT_2026-11-26.md)).

Run on the owner's PC or locally, `npm run verify:07a` and `node scripts/owner-acceptance.mjs` still run the whole unit suite in one step; only hosted CI splits it.

Firefox, Windows, the EXE build and smoke test, the research archive and performance observations run only in the full suite, so a pull request can merge before they have run on its code. A failure there shows on the `main` commit or the next nightly run; treat it as a regression to fix first. Run the full suite on the branch first when a change touches Windows, Firefox, the launcher, packaging or the acceptance scripts. Every push to `main` still uploads the `windows-game` artifact.

The full suite's jobs collect structured evidence even on failure. Uploaded artifacts have seven-day retention. Retain durable release evidence in the approved repository/report process before expiry; a temporary artifact URL is not a permanent acceptance record.

Check names alone do not describe every assertion. Inspect the workflow and collector on the tested revision. Record the PR head, tested merge revision when applicable, base and conclusion. Rerun when integration changes the relevant code; never borrow another branch's green badge.

## Evidence record

For each meaningful run, record:

1. Source revision, branch/base, working-tree changes and date.
2. OS, Node/Python/browser versions and relevant configuration.
3. Exact command, exit status, assertion totals and elapsed time where useful.
4. PASS, FAIL, BLOCKED or NOT RUN, with the actual diagnostic.
5. Logs, traces or report location and hashes for distributables when required.
6. What remains untested and the next action.

Do not combine overlapping suite counts into a misleading total. Hosted Windows is not the owner's PC; performance observations are not automatically reference-hardware acceptance. Synthetic model checks are not empirical calibration.

## Release and owner acceptance

[Acceptance reconciliation](ACCEPTANCE_RECONCILIATION.md) retains the successful owner observations and outstanding checklist. [Issue #1](https://github.com/SamForbes70/lord-cricket-xxvi/issues/1) remains open for residual local evidence. Use the [local collector](LOCAL_ACCEPTANCE_COLLECTOR.md) and [Windows handoff](codex-migration/WINDOWS_ACCEPTANCE_HANDOFF.md) for that evidence.

Release readiness also requires supported import/update/offline behaviour, accessibility, hardware budgets, packaging and capability reconciliation from the backlog. Passing a development suite does not by itself close those gates.
