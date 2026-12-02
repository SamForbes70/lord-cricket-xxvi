/** The fast pull request gate fails closed and the full suite still runs on main (docs/VERIFICATION_GUIDE.md). */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { combinePrGate, GATE_JOBS, orderUnitFilesHeaviestFirst, partitionUnitFiles, UNIT_SHARDS, unitFileSeconds, unitTestFiles } from "../../scripts/ci-pr-gate.mjs";

const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF
const passed = Object.fromEntries(GATE_JOBS.map(job => [job, { result: "success" }]));
const shards = (counts: number[]) => Object.fromEntries(counts.map((count, index) => [`shard-${index + 1}-files`, String(count)]));

describe("PR gate", () => {
  it("passes only when every job passed and the shards ran every unit file", () => {
    expect(combinePrGate({ needs: passed, shardOutputs: shards([3, 3, 2, 2]), expectedFiles: 10 }).status).toBe("PASS");
    expect(combinePrGate({ needs: passed, shardOutputs: shards([3, 3, 2, 1]), expectedFiles: 10 }).problems).toEqual(["unit shards ran 9 files, the suite has 10"]);
    expect(combinePrGate({ needs: passed, shardOutputs: shards([3, 3, 4]), expectedFiles: 10 }).problems).toContain("unit shard 4: no file count");
    for (const job of GATE_JOBS) {
      const result = combinePrGate({ needs: { ...passed, [job]: { result: "skipped" } }, shardOutputs: shards([3, 3, 2, 2]), expectedFiles: 10 });
      expect(result.status).toBe("FAIL");
      expect(result.problems).toEqual([`${job}: skipped`]);
    }
    expect(combinePrGate({ needs: {}, shardOutputs: {}, expectedFiles: 10 }).status).toBe("FAIL");
  });
  it("splits every unit file into exactly one shard of similar measured time", () => {
    const weights = JSON.parse(read("scripts/ci-unit-weights.json"));
    const files = unitTestFiles();
    const groups = partitionUnitFiles(files, weights);
    expect(groups).toHaveLength(UNIT_SHARDS);
    expect(groups.flatMap(group => group.files).sort()).toEqual(files);
    const times = groups.map(group => group.seconds);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThanOrEqual(Math.max(...Object.values(weights.seconds as Record<string, number>)));
    expect(partitionUnitFiles([...files].reverse(), weights)).toEqual(groups);
    for (const file of Object.keys(weights.seconds)) expect(files, `${file} in ci-unit-weights.json no longer exists`).toContain(file);
  });
  it("starts the whole unit suite longest file first, and loses no file", () => {
    const weights = JSON.parse(read("scripts/ci-unit-weights.json"));
    const files = unitTestFiles();
    const ordered = orderUnitFilesHeaviestFirst(files, weights);
    expect([...ordered].sort()).toEqual(files);
    const seconds = ordered.map(file => unitFileSeconds(file, weights));
    expect(seconds).toEqual([...seconds].sort((a, b) => b - a));
    expect(orderUnitFilesHeaviestFirst([...files].reverse(), weights)).toEqual(ordered);
    // vitest.config.ts runs every unit file in this order, wherever the suite runs.
    expect(read("vitest.config.ts")).toContain("sequence: { sequencer: HeaviestFirstSequencer }");
  });
  it("counts this suite's own files", () => {
    expect(unitTestFiles()).toContain("tests/unit/ci-pr-gate.test.ts");
  });
  it("runs every gate job and shard in the workflow", () => {
    const workflow = read(".github/workflows/pr-gate.yml");
    expect(workflow).toMatch(/\non:\n {2}pull_request:\n/);
    expect(workflow).toContain(`shard: [${Array.from({ length: UNIT_SHARDS }, (_, i) => i + 1).join(", ")}]`);
    expect(workflow).toContain("files=$(node scripts/ci-pr-gate.mjs --unit-files=${{ matrix.shard }})");
    expect(workflow).toContain("npx vitest run $files --maxWorkers=2");
    for (let shard = 1; shard <= UNIT_SHARDS; shard++) expect(workflow).toContain(`shard-${shard}-files: \${{ steps.evidence.outputs.shard-${shard}-files }}`);
    expect(workflow).toContain(`  pr-gate:\n    needs: [${GATE_JOBS.join(", ")}]\n    if: always()\n`);
    for (const job of GATE_JOBS) expect(workflow).toContain(`\n  ${job}:\n`);
    for (const command of ["npm run typecheck", "npm run lint", "npm run budgets:check", "npm run schemas:check", "npm run world:check"]) expect(workflow).toContain(command);
  });
  it("keeps the full suite on pushes to main, nightly and on demand, and off pull requests", () => {
    const workflow = read(".github/workflows/verify.yml");
    expect(workflow).toMatch(/\non:\n {2}push:\n {4}branches: \[main\]\n {2}schedule:\n/);
    expect(workflow).toContain("  workflow_dispatch:\n");
    expect(workflow).not.toMatch(/\n {2}pull_request:/);
    expect(workflow).toContain("name: windows-game");
  });
});
