/** Checks evidence freshness and preserves failed verification when artifact uploads are unavailable. */
import { describe, it, expect, vi } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { collectCiEvidence, combineCiEvidence, combinePass07a, legSummary, publishCiEvidence } from "../../scripts/ci-evidence.mjs";
function setup(kind = "windows", scope = "all") {
  const root = mkdtempSync(join(tmpdir(), "lc-ci-evidence-")), startedAfterMs = Date.now() - 2000;
  const directory = kind === "windows" ? "test-results/owner-acceptance-test" : "docs/verification-pass07a";
  const path = `${directory}/${kind === "windows" ? "acceptance.json" : "pass07a-results.json"}`;
  const report = kind === "windows" ? { ...scope === "all" ? {} : { scope }, startedAtUtc: new Date().toISOString(), source: { commit: "test-commit" }, status: "PASS", commands: [{ status: "PASS", exitCode: 0 }] }
    : { startedAtUTC: new Date().toISOString(), status: "PASS", gates: [{ status: "PASS", exitCode: 0 }] };
  const put = (name: string, value: unknown) => { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), JSON.stringify(value)); };
  put(path, report);
  const base = kind === "windows" ? directory : "test-results/acceptance-observations";
  for (const name of ["chromium-performance.json", "chromium-engine-performance.json", "firefox-performance.json", "firefox-engine-performance.json"]) {
    if (scope === "all" || (scope.endsWith("-4") && name.startsWith(`${scope.slice(0, -2)}-`))) put(`${base}/${name}`, { browser: name, referenceHardwareAccepted: false });
  }
  return { root, path, report, put, options: { root, kind, startedAfterMs, commit: "test-commit", scope }, clean: () => rmSync(root, { recursive: true, force: true }) };
}
describe("CI evidence retention", () => {
  it.each(["linux", "windows"])("retains fresh %s evidence without artifact service access", kind => {
    const s = setup(kind);
    try { const result = collectCiEvidence(s.options); expect(result.status).toBe("PASS"); expect(result.observations).toHaveLength(4); expect(result.primary.sha256).toMatch(/^[a-f0-9]{64}$/); }
    finally { s.clean(); }
  });
  it("rejects a historical report even when the copied file is fresh", () => {
    const s = setup();
    try { s.put(s.path, { ...s.report, startedAtUtc: "2020-01-01T00:00:00Z" }); expect(() => collectCiEvidence(s.options)).toThrow("STALE_RUN"); }
    finally { s.clean(); }
  });
  it("rejects a report from another source commit", () => {
    const s = setup();
    try { expect(() => collectCiEvidence({ ...s.options, commit: "different" })).toThrow("COMMIT"); }
    finally { s.clean(); }
  });
  it("retains failed commands and upstream failures as failures", () => {
    const s = setup();
    try {
      expect(collectCiEvidence({ ...s.options, upstreamStatus: "failure" }).status).toBe("FAIL");
      s.put(s.path, { ...s.report, commands: [{ status: "FAIL", exitCode: 1 }] });
      expect(collectCiEvidence(s.options).status).toBe("FAIL");
    } finally { s.clean(); }
  });
  it("does not accept incomplete browser observations", () => {
    const s = setup();
    try { rmSync(join(s.root, "test-results/owner-acceptance-test/firefox-performance.json")); expect(collectCiEvidence(s.options).status).toBe("FAIL"); }
    finally { s.clean(); }
  });
  it("writes structured evidence to the job summary and logs", () => {
    const s = setup(), log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      const result = collectCiEvidence(s.options), summary = join(s.root, "summary.md"); publishCiEvidence(result, summary);
      expect(readFileSync(summary, "utf8")).toContain('"status":"PASS"');
      expect(readFileSync(summary, "utf8")).toContain("best-effort"); expect(log).toHaveBeenCalledWith(expect.stringContaining("LCXXVI_CI_EVIDENCE_BEGIN"));
      const chunks = log.mock.calls.map(call => call[0] as string).filter(line => line.startsWith("LCXXVI_CI_EVIDENCE_CHUNK "));
      const restored = chunks.map(line => JSON.parse(line.replace(/^LCXXVI_CI_EVIDENCE_CHUNK \d+\/\d+ /, ""))).join("");
      expect(JSON.parse(restored)).toEqual(result);
      expect(() => publishCiEvidence(result, "")).toThrow("SUMMARY_PATH");
    } finally { log.mockRestore(); s.clean(); }
  });
  it("keeps the full Windows run in the version 1 shape", () => {
    const s = setup();
    try { const result = collectCiEvidence(s.options); expect(result.version).toBe("LC_CI_EVIDENCE_V1"); expect(result).not.toHaveProperty("scope"); }
    finally { s.clean(); }
  });
  it.each([["core", 0], ["chromium-1", 0], ["chromium-2", 0], ["chromium-4", 2], ["firefox-1", 0], ["firefox-3", 0], ["firefox-4", 2]] as const)("retains the %s leg with only its own observations", (scope, count) => {
    const s = setup("windows", scope);
    try {
      const result = collectCiEvidence(s.options);
      expect(result).toMatchObject({ version: "LC_CI_EVIDENCE_V2", scope, status: "PASS" });
      expect(result.observations).toHaveLength(count);
      expect(result.observations.every(observation => observation.path.split("/").pop()!.startsWith(`${scope.slice(0, -2)}-`))).toBe(true);
    } finally { s.clean(); }
  });
  it("rejects a leg report attributed to another leg, and a leg claimed as a full run", () => {
    const s = setup("windows", "chromium-4");
    try {
      expect(() => collectCiEvidence({ ...s.options, scope: "firefox-4" })).toThrow("SCOPE");
      expect(() => collectCiEvidence({ ...s.options, scope: "all" })).toThrow("SCOPE");
      expect(() => collectCiEvidence({ ...s.options, kind: "linux", scope: "chromium-4" })).toThrow("ARGUMENT");
    } finally { s.clean(); }
  });
  it("accepts a SHARDED unit gate only in a V2 pass07a record, and only that gate", () => {
    const s = setup("linux");
    const gates = [{ gate: "build", status: "PASS", exitCode: 0 }, { gate: "unit", status: "SHARDED", exitCode: null }];
    try {
      s.put("docs/verification-pass07a/pass07a-results.json", { ...s.report, version: "LC_PASS_07A_VERIFICATION_V2", unitGate: "SHARDED", gates });
      expect(collectCiEvidence(s.options).status).toBe("PASS");
      s.put("docs/verification-pass07a/pass07a-results.json", { ...s.report, version: "LC_PASS_07A_VERIFICATION_V1", gates });
      expect(collectCiEvidence(s.options).status).toBe("FAIL");
      s.put("docs/verification-pass07a/pass07a-results.json", { ...s.report, version: "LC_PASS_07A_VERIFICATION_V2", unitGate: "SHARDED", gates: [{ gate: "lint", status: "SHARDED", exitCode: null }, ...gates] });
      expect(collectCiEvidence(s.options).status).toBe("FAIL");
    } finally { s.clean(); }
  });
  it.each(["unit-1", "unit-5"])("retains the %s leg with no observations", scope => {
    const s = setup("windows", scope);
    try { expect(collectCiEvidence(s.options)).toMatchObject({ version: "LC_CI_EVIDENCE_V2", scope, status: "PASS", observations: [] }); }
    finally { s.clean(); }
  });
  it("fails a browser leg that lacks its own observation", () => {
    const s = setup("windows", "firefox-4");
    try { rmSync(join(s.root, "test-results/owner-acceptance-test/firefox-engine-performance.json")); expect(collectCiEvidence(s.options).status).toBe("FAIL"); }
    finally { s.clean(); }
  });
});

describe("Windows leg aggregation", () => {
  const unitLegs = ["unit-1", "unit-2", "unit-3", "unit-4", "unit-5"], browserLegs = ["chromium-1", "chromium-2", "chromium-3", "chromium-4", "firefox-1", "firefox-2", "firefox-3", "firefox-4"];
  const plans: Record<string, string[]> = { all: ["browser-installation", "build", "unit", "match-ui", "career"], core: ["browser-installation", "build"],
    ...Object.fromEntries(unitLegs.map(scope => [scope, ["build", "unit"]])),
    ...Object.fromEntries(["chromium", "firefox"].flatMap(browser => [1, 2, 3, 4].map(index => [`${browser}-${index}`, ["browser-installation", "build", "match-ui", ...index === 4 ? ["career"] : []]]))) };
  // Ten unit files in all: 3, 3, 2, 1 and 1 per leg.
  const unitFiles: Record<string, number> = { "unit-1": 3, "unit-2": 3, "unit-3": 2, "unit-4": 1, "unit-5": 1 };
  // Seven UI spec files in all: three in each browser's first leg, two in its second and one in each of the others.
  const uiFiles = ["a", "b", "c", "d", "e", "f", "g"].map(name => `tests/ui/${name}.spec.ts`);
  const uiShard = (scope: string) => ({ "1": uiFiles.slice(0, 3), "2": uiFiles.slice(3, 5), "3": uiFiles.slice(5, 6), "4": uiFiles.slice(6) })[scope.slice(-1)] ?? [];
  const leg = (scope: string, overrides: Record<string, unknown> = {}, counts: Record<string, number> = { "match-ui": 63, career: 12, unit: 50 }, ranFiles = uiShard(scope), plannedFiles = ranFiles.length) => JSON.stringify({
    version: "LC_CI_LEG_SUMMARY_V3", scope, commit: "c", status: "PASS", upstreamStatus: "success", primary: { path: "p", sha256: "0".repeat(64) }, evidenceSha256: "0".repeat(64),
    commands: plans[scope]!.map(name => ({ name, status: "PASS", exitCode: 0, elapsedMs: 1, passed: counts[name] ?? null,
      files: name === "unit" ? unitFiles[scope] : name === "match-ui" ? ranFiles.length : null, plannedFiles: name === "unit" ? unitFiles[scope] : name === "match-ui" ? plannedFiles : null,
      ranFiles: name === "match-ui" ? ranFiles : null })),
    observations: ["chromium-4", "firefox-4"].includes(scope) ? [`${scope.slice(0, -2)}-performance.json`, `${scope.slice(0, -2)}-engine-performance.json`] : [], missing: [], ...overrides });
  const legs = () => Object.fromEntries(["core", ...unitLegs, ...browserLegs].map(scope => [scope, leg(scope)]));
  const combine = (changes: Record<string, string | undefined> = {}, legsResult = "success") => combineCiEvidence({ legs: { ...legs(), ...changes }, legsResult, commit: "c", plans, expectedUnitFiles: 10, expectedUiFiles: uiFiles });
  it("passes every complete leg from this commit", () => {
    const result = combine();
    expect(result).toMatchObject({ version: "LC_CI_EVIDENCE_AGGREGATE_V3", status: "PASS", problems: [] });
    expect(result.browserCounts["match-ui"]).toEqual({ chromium: 252, firefox: 252 });
    expect(result.unit).toMatchObject({ files: 10, expectedFiles: 10, tests: 250 });
    expect(result.ui).toMatchObject({ files: { chromium: 7, firefox: 7 }, expectedFiles: 7, legs: { "firefox-1": { files: 3, plannedFiles: 3, tests: 63 } } });
  });
  const uiCounts = { "match-ui": 63, career: 12 };
  it.each([
    ["a UI spec file no leg ran", { "firefox-2": leg("firefox-2", {}, uiCounts, uiFiles.slice(4, 5)) }, "firefox legs: missing UI spec files [tests/ui/d.spec.ts]"],
    ["a UI spec file two legs ran", { "firefox-2": leg("firefox-2", {}, uiCounts, uiFiles.slice(2, 5)) }, "firefox legs: duplicated UI spec files [tests/ui/c.spec.ts]"],
    ["a UI spec file the suite does not have", { "chromium-1": leg("chromium-1", {}, uiCounts, [...uiFiles.slice(0, 3), "tests/ui/z.spec.ts"]) }, "chromium legs: unknown UI spec files [tests/ui/z.spec.ts]"],
    ["a duplicate that hides a missing file in the count", { "firefox-2": leg("firefox-2", {}, uiCounts, uiFiles.slice(2, 4)) }, "firefox legs: missing UI spec files [tests/ui/e.spec.ts]"],
    ["a browser leg that ran fewer files than it planned", { "firefox-1": leg("firefox-1", {}, uiCounts, uiFiles.slice(0, 2), 3) }, "firefox-1: match-ui files 2 of 3 planned, tests 63"],
    ["a browser leg that does not name its files", { "chromium-2": leg("chromium-2", {}, uiCounts, [], 2) }, "chromium-2: match-ui files 0 of 2 planned, tests 63"],
    ["a missing browser leg", { "firefox-1": undefined }, "firefox legs: missing UI spec files [tests/ui/a.spec.ts,tests/ui/b.spec.ts,tests/ui/c.spec.ts]"],
    ["legs whose counts differ but add up", { "firefox-1": leg("firefox-1", {}, { "match-ui": 62 }), "firefox-2": leg("firefox-2", {}, { "match-ui": 64 }) }, "match-ui: chromium-1 passed 63, firefox-1 passed 62"],
  ] as const)("fails on %s", (_label, changes, problem) => {
    const result = combine(changes as Record<string, string | undefined>);
    expect(result.status).toBe("FAIL"); expect(result.problems).toContain(problem);
  });
  it("fails when a new spec file is in the suite but in no leg", () => {
    const result = combineCiEvidence({ legs: legs(), legsResult: "success", commit: "c", plans, expectedUnitFiles: 10, expectedUiFiles: [...uiFiles, "tests/ui/new.spec.ts"] });
    expect(result.status).toBe("FAIL");
    expect(result.problems).toEqual(["chromium legs: missing UI spec files [tests/ui/new.spec.ts]", "firefox legs: missing UI spec files [tests/ui/new.spec.ts]"]);
  });
  it("fails when a later suite runs in two legs of a browser", () => {
    const both = { ...plans, "firefox-1": plans["firefox-4"]! };
    const record = JSON.parse(leg("firefox-4")); record.scope = "firefox-1"; record.observations = [];
    record.commands.find((command: { name: string }) => command.name === "match-ui").ranFiles = uiShard("firefox-1");
    record.commands.find((command: { name: string }) => command.name === "match-ui").plannedFiles = 3;
    const result = combineCiEvidence({ legs: { ...legs(), "firefox-1": JSON.stringify(record) }, legsResult: "success", commit: "c", plans: both, expectedUnitFiles: 10, expectedUiFiles: uiFiles });
    expect(result.problems).toEqual(['career: browser test counts {"chromium":12,"firefox":null}']);
  });
  it.each([
    ["a missing unit leg", { "unit-3": undefined }, "unit-3: no leg evidence"],
    ["a unit leg that ran fewer files than it planned", { "unit-2": leg("unit-2", { commands: [{ name: "build", status: "PASS", exitCode: 0 }, { name: "unit", status: "PASS", exitCode: 0, passed: 9, files: 2, plannedFiles: 3 }] }) }, "unit-2: unit files 2 of 3 planned, tests 9"],
    ["unit legs that together miss a file", { "unit-3": leg("unit-3", { commands: [{ name: "build", status: "PASS", exitCode: 0 }, { name: "unit", status: "PASS", exitCode: 0, passed: 9, files: 1, plannedFiles: 1 }] }) }, "unit legs ran 9 files, the suite has 10"],
    ["a version 1 leg record", { "unit-1": leg("unit-1", { version: "LC_CI_LEG_SUMMARY_V1" }) }, "unit-1: wrong leg record"],
  ] as const)("fails on %s", (_label, changes, problem) => {
    const result = combine(changes as Record<string, string | undefined>);
    expect(result.status).toBe("FAIL"); expect(result.problems).toContain(problem);
  });
  it("builds leg records from collected evidence", () => {
    const s = setup("windows", "core");
    try {
      s.put(s.path, { ...s.report, commands: [{ name: "lint", status: "PASS", exitCode: 0, elapsedMs: 5 }] });
      const summary = legSummary(collectCiEvidence(s.options));
      expect(summary).toMatchObject({ version: "LC_CI_LEG_SUMMARY_V3", scope: "core", commit: "test-commit", status: "PASS", commands: [{ name: "lint", passed: null, files: null, plannedFiles: null }], observations: [] });
      const u = setup("windows", "unit-2");
      try {
        u.put(u.path, { ...u.report, commands: [{ name: "unit", plannedFiles: 57, status: "PASS", exitCode: 0, elapsedMs: 5, evidence: { passed: 900, files: 57 } }] });
        expect(legSummary(collectCiEvidence(u.options))).toMatchObject({ scope: "unit-2", commands: [{ name: "unit", passed: 900, files: 57, plannedFiles: 57 }] });
      } finally { u.clean(); }
      const b = setup("windows", "firefox-1");
      try {
        b.put(b.path, { ...b.report, commands: [{ name: "match-ui", plannedFiles: 2, ranFiles: uiFiles.slice(0, 2), status: "PASS", exitCode: 0, elapsedMs: 5, evidence: { passed: 7 } }] });
        expect(legSummary(collectCiEvidence(b.options))).toMatchObject({ scope: "firefox-1", observations: [], commands: [{ name: "match-ui", passed: 7, files: 2, plannedFiles: 2, ranFiles: uiFiles.slice(0, 2) }] });
      } finally { b.clean(); }
      expect(() => legSummary(collectCiEvidence(setup().options))).toThrow("ARGUMENT");
    } finally { s.clean(); }
  });
  it.each([
    ["a failed leg job", {}, "failure"],
    ["a missing leg", { "firefox-2": undefined }, "success"],
    ["a leg from another commit", { core: leg("core", { commit: "other" }) }, "success"],
    ["a failed leg", { "chromium-1": leg("chromium-1", { status: "FAIL" }) }, "success"],
    ["a leg recorded as another leg", { "firefox-1": leg("chromium-1") }, "success"],
    ["a leg that skipped a planned step", { core: leg("core", { commands: [] }) }, "success"],
    ["a leg without its observations", { "chromium-4": leg("chromium-4", { observations: [] }) }, "success"],
    ["browsers that ran different numbers of tests", { "firefox-2": leg("firefox-2", {}, { "match-ui": 60, career: 12 }) }, "success"],
    ["a browser suite with no tests", { "chromium-4": leg("chromium-4", {}, { "match-ui": 63, career: 0 }), "firefox-4": leg("firefox-4", {}, { "match-ui": 63, career: 0 }) }, "success"],
  ] as const)("fails on %s", (_label, changes, legsResult) => {
    const result = combine(changes as Record<string, string | undefined>, legsResult);
    expect(result.status).toBe("FAIL"); expect(result.problems.length).toBeGreaterThan(0);
  });
  it("fails when no leg ran a step of the full plan", () => {
    const result = combineCiEvidence({ legs: legs(), legsResult: "success", commit: "c", plans: { ...plans, all: [...plans.all!, "lint"] }, expectedUnitFiles: 10, expectedUiFiles: uiFiles });
    expect(result.problems).toContain("no leg ran lint");
    expect(() => combineCiEvidence({ legs: legs(), legsResult: "success", commit: "c", plans, expectedUnitFiles: 0, expectedUiFiles: uiFiles })).toThrow("ARGUMENT");
    expect(() => combineCiEvidence({ legs: legs(), legsResult: "success", commit: "c", plans, expectedUnitFiles: 10, expectedUiFiles: [] })).toThrow("ARGUMENT");
  });
});

describe("pass07a aggregation (gates job and unit shards)", () => {
  const counts = [3, 3, 2, 1, 1];
  const shard = (index: number, overrides: Record<string, unknown> = {}) => JSON.stringify({ version: "LC_PASS_07A_UNIT_SHARD_V1", shard: index, shards: 5, commit: "c",
    status: "PASS", timeoutMs: 2_400_000, elapsedMs: 600_000, plannedFiles: counts[index - 1], files: counts[index - 1], tests: 100, skipped: 0, ...overrides });
  const outputs = () => Object.fromEntries([1, 2, 3, 4, 5].map(index => [`unit-shard-${index}`, shard(index)]));
  const needs = { "pass07a-gates": { result: "success" }, "pass07a-unit": { result: "success" } };
  const combine = (changes: Record<string, string | undefined> = {}, jobs: Record<string, { result?: string }> = needs) =>
    combinePass07a({ needs: jobs, shardOutputs: { ...outputs(), ...changes } as Record<string, string>, commit: "c", expectedUnitFiles: 10 });
  it("passes when the gates job and all five shards passed and the shards ran every unit file", () => {
    expect(combine()).toMatchObject({ version: "LC_CI_PASS07A_AGGREGATE_V1", status: "PASS", problems: [], unit: { files: 10, expectedFiles: 10, tests: 500, timeoutMs: 2_400_000 } });
  });
  it.each([
    ["a failed gates job", {}, { ...needs, "pass07a-gates": { result: "failure" } }, "pass07a-gates: failure"],
    ["a cancelled shard job", {}, { ...needs, "pass07a-unit": { result: "cancelled" } }, "pass07a-unit: cancelled"],
    ["a missing shard", { "unit-shard-2": undefined }, needs, "unit shard 2: no record"],
    ["a shard from another commit", { "unit-shard-1": shard(1, { commit: "old" }) }, needs, "unit shard 1: commit old"],
    ["a failed shard", { "unit-shard-3": shard(3, { status: "FAIL" }) }, needs, "unit shard 3: status FAIL"],
    ["a shard with a raised time limit", { "unit-shard-4": shard(4, { timeoutMs: 3_000_000 }) }, needs, "unit shard 4: time limit 3000000 ms, not 2400000 ms"],
    ["a shard that skipped a test", { "unit-shard-1": shard(1, { skipped: 1 }) }, needs, "unit shard 1: 3 files of 3 planned, 100 tests, 1 skipped"],
    ["a shard recorded as another", { "unit-shard-2": shard(3) }, needs, "unit shard 2: wrong record"],
  ] as const)("fails on %s", (_label, changes, jobs, problem) => {
    const result = combine(changes as Record<string, string | undefined>, jobs as Record<string, { result?: string }>);
    expect(result.status).toBe("FAIL"); expect(result.problems).toContain(problem);
  });
  it("fails when the shards together miss a unit file", () => {
    const result = combine({ "unit-shard-3": shard(3, { files: 1, plannedFiles: 1 }) });
    expect(result.problems).toEqual(["unit shards ran 9 files, the suite has 10"]);
  });
});
