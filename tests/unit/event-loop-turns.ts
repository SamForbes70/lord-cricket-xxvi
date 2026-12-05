import { afterEach, beforeEach, expect } from "vitest";

/**
 * Lets the worker's event loop turn between tests (vitest.config.ts `setupFiles`).
 *
 * A Vitest 3.2.4 worker reports each test's start and finish to the main process over RPC and fails the whole run with
 * the unhandled error `Timeout calling "onTaskUpdate"` when a reply has not been read within 60 s. That limit is fixed
 * in Vitest (birpc's default; no option changes it). A reply is read only when the worker's event loop turns, and
 * Vitest starts the next test in the same chain of promises as the last one, so synchronous tests in a row are one
 * long stretch without a turn. On a slow hosted Windows runner such stretches reached the limit while every test
 * passed (docs/verification-pass07a/WINDOWS_RPC_TIMEOUT_2026-12-05.md).
 *
 * Before a test that follows at least STRETCH_MS without a turn, this waits TURN_MS on a real timer, so the replies
 * already sent are read and the next test starts a fresh stretch. It changes no test and no assertion; tests that run
 * close together after a turn pay nothing. A stretch of WARN_MS or more is printed with the test it ended in, so the
 * next one is easy to find.
 */
const STRETCH_MS = 1_000;
const TURN_MS = 50;
const WARN_MS = 20_000;

// Captured when this file loads, before any test file can install fake timers.
const realSetTimeout = globalThis.setTimeout;
const realSetInterval = globalThis.setInterval;
const nowMs = () => Number(process.hrtime.bigint() / 1_000_000n);

let lastTurn = nowMs();
let longest = 0;
realSetInterval(() => {
  const now = nowMs();
  longest = Math.max(longest, now - lastTurn);
  lastTurn = now;
}, 100).unref();

beforeEach(async () => {
  if (nowMs() - lastTurn >= STRETCH_MS) await new Promise<void>(resolve => realSetTimeout(resolve, TURN_MS));
  // A stretch that ended before this test was reported by the last test's afterEach.
  longest = 0;
});

afterEach(() => {
  const stretch = Math.max(longest, nowMs() - lastTurn);
  longest = 0;
  if (stretch >= WARN_MS) {
    const name = expect.getState().currentTestName ?? "(unknown test)";
    console.warn(`[event-loop] ${(stretch / 1000).toFixed(1)} s without an event-loop turn, ending in "${name}" (Vitest's worker RPC limit is 60 s)`);
  }
});
