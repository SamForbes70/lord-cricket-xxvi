import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";
import { orderUnitFilesHeaviestFirst } from "./scripts/ci-pr-gate.mjs";

const weights = JSON.parse(readFileSync(new URL("./scripts/ci-unit-weights.json", import.meta.url), "utf8"));

/**
 * Starts the longest unit files first, by the measured seconds in scripts/ci-unit-weights.json, so the last file to
 * finish is a short one and no worker sits idle at the end. Vitest's default order on a fresh checkout (no results
 * cache, as in CI) is largest file first, which ran the 3.5-minute long-career soak last on hosted Windows. The order
 * changes nothing else: every file still runs (docs/verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md).
 */
class HeaviestFirstSequencer extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const key = (file: TestSpecification) => relative(this.ctx.config.root, file.moduleId).replace(/\\/g, "/");
    const byKey = new Map<string, TestSpecification[]>();
    for (const file of files) byKey.set(key(file), [...(byKey.get(key(file)) ?? []), file]);
    return orderUnitFilesHeaviestFirst([...byKey.keys()], weights).flatMap(name => byKey.get(name)!);
  }
}

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    sequence: { sequencer: HeaviestFirstSequencer },
    // Lets the worker's event loop turn between tests, so Vitest's fixed 60 s worker RPC limit applies to one test's
    // synchronous stretch, not to a run of synchronous tests in a row (docs/verification-pass07a/WINDOWS_RPC_TIMEOUT_2026-12-05.md).
    setupFiles: ["./tests/unit/event-loop-turns.ts"],
    // Vitest's default is 5 s. On hosted Windows (2 December 2026) eleven tests without their own limit took 2.6 to 5.0 s
    // and one of them timed out on a slower runner; 20 s gives them at least the 2.5 times headroom the long tests have.
    testTimeout: 20_000,
  },
});
