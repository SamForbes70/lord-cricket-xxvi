# Windows unit step time budget, 2 December 2026

The `unit` step of the hosted Windows core leg (`scripts/owner-acceptance.mjs --scope=core`: `npm test -- --maxWorkers=2`) had a 30-minute budget. It took 1,653 s on `main` and was stopped at 1,800 s on pull request #229's branch. This record gives the measurements, the cause and the change.

## Measurements

Per-file seconds come from Vitest's console reporter in each run's `unit.log` (artifact `windows-browser-acceptance-core`). The JSON report (`unit.json`) leaves out `beforeAll` set-up, so it under-counts files that build a career once: `world-state-v5.test.ts` is 11.6 s in the JSON and 198.8 s in the log.

| Run | Commit | Runner CPU (4 logical CPUs, 16 GB) | Unit step | Files | Sum of file seconds |
| --- | --- | --- | --- | --- | --- |
| 46862469613 | `e8b7404` (`main`) | AMD EPYC 9V74 | 1,652,835 ms, PASS | 180 | 3,068 s |
| 46863167770 | `ea7934b` (`p1/match-audio`) | AMD EPYC 9V74 | 1,284,639 ms, PASS | 180 | 2,380 s |
| 46904235800 | `7fb1824` (#229) | Intel Xeon 8370C | 1,800,007 ms, BLOCKED (SIGTERM) | 181 of 182 finished | 3,205 s finished |

The 15 most expensive files on Windows (seconds):

| File | 46862469613 | 46863167770 | 46904235800 |
| --- | --- | --- | --- |
| `world-state-copy-forward.test.ts` | 282.4 | 220.8 | 323.5 |
| `squad-economy-stage4.test.ts` | 252.2 | 190.1 | 277.2 |
| `long-career-soak.test.ts` | 217.3 | 172.3 | running when stopped |
| `persistent-world-stage2.test.ts` | 210.2 | 159.4 | 245.0 |
| `world-state-v5.test.ts` | 198.8 | 156.5 | 220.3 |
| `player-lifecycle-stage3.test.ts` | 168.3 | 123.6 | 186.6 (one test timed out) |
| `historical-stats-stage9.test.ts` | 154.6 | 106.9 | 172.6 |
| `unified-advance-red-ball.test.ts` | 140.6 | 113.0 | 152.1 |
| `career-fixture-policy-v2-rollover.test.ts` | 117.6 | 93.7 | 137.2 |
| `rollout-careers-v7-rollover.test.ts` | 105.6 | 82.5 | 119.2 |
| `unified-advance.test.ts` | 105.0 | 84.4 | 115.3 |
| `career-stories-stage11.test.ts` | 102.6 | 89.1 | 110.0 |
| `delivery-inspector.test.ts` | 101.5 | 82.5 | 118.0 |
| `completed-season-validation.test.ts` | 100.1 | 78.9 | 114.5 |
| `rollout-careers-compat.test.ts` | 61.4 | 46.4 | 66.5 |

These 15 files are 2,318 of the 3,068 file-seconds on `main`. Windows takes about 1.4 times as long per file as the Linux `pr-gate` shards (2,211 file-seconds in run 46907773279).

Pull request #229's two new files took 12.8 s each on Windows (7.6 s and 6.8 s on Linux), about 13 s of the step at two workers. On the same files the 8370C runner was about 1.12 times slower than the 9V74 runners. Counting the soak at that rate, run 46904235800 had about 3,450 file-seconds of work, about 1,725 s for two workers before start-up overhead (about 70 to 85 s on the two complete runs).

## Cause

1. **The suite outgrew the budget.** At two workers, the step is about half the sum of the file seconds plus start-up. The suite reached 3,068 file-seconds, so `main` needed 1,653 s of its 1,800 s (92 per cent). Run-to-run variation on the same CPU model was 29 per cent (1,285 s and 1,653 s). On the slower runner, the work needed about 1,800 s or more.
2. **Some tests had no Windows headroom in their own time limits.** Run 46904235800 would have failed even with no step budget. Two tests timed out:
   - `player-lifecycle-stage3.test.ts`, "supports pre-season youth promotion": over its 120 s limit, after 103 s on `main`;
   - `rollout-careers-v7.test.ts`, "launches its own fixture": over Vitest's default 5 s, after 4.96 s on `main`.

   Seventeen more tests used 55 to 90 per cent of their limits on Windows: ten with their own limits and seven on the 5 s default.
3. **Order.** On a fresh checkout Vitest has no results cache, so it starts the largest files first. The soak test is a short file, so it started last, at 1,434 s, and ran alone for its last 72 s. This was a small cost.

`maxWorkers` was not the cause. The runner reports 4 logical CPUs (`acceptance.json`, `host.logicalCpus`), not how many physical cores it has, and no run has measured more than two workers there.

## Change

- **Longest files first.** `vitest.config.ts` has a sequencer that orders files by the seconds in `scripts/ci-unit-weights.json` (`orderUnitFilesHeaviestFirst` in `scripts/ci-pr-gate.mjs`), so the last file to finish is a short one. It applies to every Vitest run, including the Linux `pass07a` gate and the `pr-gate` shards. It changes only the order: every file runs, and `tests/unit/ci-pr-gate.test.ts` checks that the order loses no file.
- **Time limits with headroom.** Every test with its own limit now has at least 2.5 times its slowest Windows time across the three runs. Eleven limits were raised:

  | File | Raised from, to (s) |
  | --- | --- |
  | `player-lifecycle-stage3.test.ts` | 120 to 360; 30 to 90; 60 to 150 |
  | `historical-stats-stage9.test.ts` | 180 to 420 |
  | `persistent-world-stage2.test.ts` | 180 to 420; 90 to 180, twice |
  | `squad-economy-stage4.test.ts` | 120 to 300; 180 to 300 |
  | `field-presentation-stage6.test.ts` | 30 to 60 |
  | `tactical-captains-v01.test.ts` | 30 to 60 |

  The default limit for tests without their own is now 20 s (`testTimeout` in `vitest.config.ts`). No assertion changed.
- **Weights refreshed.** `scripts/ci-unit-weights.json` now holds the console-reporter seconds of the 58 files at 3 s or more in the `pr-gate` shards of run 46907773279 (`b616b73`, on `e8b7404`). The old weights came from the JSON report, which left out `beforeAll` set-up: `world-state-v5.test.ts` was 6 s and is 115 s. On the current 180 files the four shards are now 597 to 599 weighted seconds each. Before, they were 408 to 410 weighted seconds but 488 to 706 measured seconds. In run 46907773279 the shard jobs took 4 min 45 s to 7 min 13 s. With the new weights, each shard is about 600 measured seconds, about 5 to 6 minutes at two workers. That is within the 10-minute target. The all-files-ran check in `scripts/ci-pr-gate.mjs --combine` is unchanged.
- **Budgets.** The Windows `unit` step is now 45 minutes (2,700,000 ms). The slowest expected run is about 1,725 s plus start-up, about 1,800 s (8370C, #229), so 45 minutes is about 1.5 times that. The core leg took 24 to 33 minutes against the Firefox leg's 92, so the larger budget does not lengthen the full suite. The Linux `pass07a` unit gate in `scripts/verify.mjs` had the same problem: it took 1,481 s of its 1,500 s on `main` (run 46862469613) and 994 s on run 46904235800. It is now 40 minutes. The wrappers that hold it were raised so they stay longer than what they wrap: `verify-pass07a.mjs`'s orchestrator to 60 minutes and `verify-pass07b.mjs`'s to 65 minutes.

Not changed:

- `--maxWorkers=2`. No run has measured more workers on the hosted runner, and its 4 logical CPUs may be 2 cores with two threads each. More workers would slow every file, and before this change some tests were at 100 per cent of their limits. Now that the limits have headroom, a dispatched full-suite run with `--maxWorkers=3` or `4` would measure the gain. That is the next step if the suite keeps growing.
- No test was moved, skipped or quarantined. The soak test still runs on Windows, in `pass07a` and in the `pr-gate` shards. No scheduled soak job exists to move it to.

## Expected time

The suite stays at two workers and runs longest file first. Simulated from the per-file times above, before start-up:

| Run | Before (largest file first) | Now (longest first) |
| --- | --- | --- |
| 46862469613 | 1,570 s (observed 1,653 s) | 1,534 s |
| 46863167770 | 1,216 s (observed 1,285 s) | 1,191 s |
| 46904235800 | 1,755 s | 1,725 s |

With start-up, expect about 1,270 to 1,620 s on the EPYC runners and about 1,800 s on the 8370C, within the 2,700 s budget.

## Verification

See the pull request description for the commands, revision and results.
