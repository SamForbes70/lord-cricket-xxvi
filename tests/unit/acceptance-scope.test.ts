/** Checks that the hosted Windows legs together run every acceptance step, each browser suite once per browser. */
import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { ACCEPTANCE_SCOPES, BROWSER_LEGS, BROWSER_SCOPES, BROWSER_SUITES, SPLIT_SCOPES, UI_SHARDS, UNIT_SCOPES, compareFileLists, parseAcceptanceArguments, partitionUiFiles, reportSpecFiles, scopeSteps, uiScopeFiles, uiSpecFiles, unitScopeFiles } from "../../scripts/acceptance-scope.mjs";
import { UNIT_SHARDS, partitionUnitFiles, unitTestFiles } from "../../scripts/ci-pr-gate.mjs";

type Step = { name: string; args: string[]; timeoutMs?: number; report?: string; shardFiles?: string[] };
const plan = (...args: string[]) => JSON.parse(execFileSync(process.execPath, ["scripts/owner-acceptance.mjs", "--plan", ...args], { encoding: "utf8" })) as { version: string; scope?: string; steps: Step[] };
const full = plan().steps;

describe("acceptance scopes", () => {
  it("keeps the default full run unchanged", () => {
    const all = plan();
    expect(all.version).toBe("LC_OWNER_ACCEPTANCE_PLAN_V1"); expect(all).not.toHaveProperty("scope");
    expect(scopeSteps(full, "all")).toBe(full);
    expect(plan("--scope=all").steps.map(step => step.name)).toEqual(full.map(step => step.name));
  });
  it("runs every step of the full plan in at least one leg, with no new step", () => {
    const legs = Object.fromEntries(SPLIT_SCOPES.map(scope => [scope, plan(`--scope=${scope}`)]));
    for (const scope of SPLIT_SCOPES) { expect(legs[scope]!.version).toBe("LC_OWNER_ACCEPTANCE_PLAN_V2"); expect(legs[scope]!.scope).toBe(scope); }
    const covered = new Set(SPLIT_SCOPES.flatMap(scope => legs[scope]!.steps.map(step => step.name)));
    expect([...covered].sort()).toEqual(full.map(step => step.name).sort());
  });
  it("runs the non-browser checks once, in the core leg", () => {
    const core = scopeSteps(full, "core").map(step => step.name);
    for (const name of ["schemas-check", "typecheck", "lint", "fixtures-engine", "frozen-world", "persistence-m4"]) {
      expect(core).toContain(name);
      for (const scope of SPLIT_SCOPES.filter(other => other !== "core")) expect(scopeSteps(full, scope).map(step => step.name)).not.toContain(name);
    }
    expect(core).not.toContain("unit");
    for (const name of BROWSER_SUITES) expect(core).not.toContain(name);
    expect(scopeSteps(full, "core").find(step => step.name === "browser-installation")!.args.slice(-1)).toEqual(["chromium"]);
  });
  it("runs the unit suite in five legs, pr-gate's shards, every file exactly once, with the unit limit and arguments unchanged", () => {
    expect(UNIT_SCOPES).toEqual(Array.from({ length: UNIT_SHARDS }, (_, index) => `unit-${index + 1}`));
    expect(UNIT_SHARDS).toBe(5);
    const original = full.find(step => step.name === "unit")!;
    expect(original.timeoutMs).toBe(2_700_000);
    const weights = JSON.parse(readFileSync("scripts/ci-unit-weights.json", "utf8"));
    const groups = partitionUnitFiles(unitTestFiles(), weights);
    const seen: string[] = [];
    for (const [index, scope] of UNIT_SCOPES.entries()) {
      expect(plan(`--scope=${scope}`).steps.map(step => step.name)).toEqual(["installation", "build", "unit"]);
      const steps = plan("--skip-install", `--scope=${scope}`).steps;
      expect(steps.map(step => step.name)).toEqual(["build", "unit"]);
      const unit = steps.find(step => step.name === "unit")!;
      expect(unit.timeoutMs).toBe(original.timeoutMs); expect(unit.report).toBe(original.report);
      expect(unit.shardFiles).toEqual(groups[index]!.files);
      expect(unitScopeFiles(scope)).toEqual(groups[index]!.files);
      // The same Vitest arguments as the whole run (bar the run's own output folder), then the shard's files.
      const fixed = (args: string[]) => args.map(arg => arg.replace(/owner-acceptance-[^/]+/, "owner-acceptance-X"));
      expect(fixed(unit.args.slice(0, original.args.length))).toEqual(fixed(original.args));
      expect(unit.args.slice(original.args.length)).toEqual(groups[index]!.files);
      seen.push(...unit.shardFiles!);
    }
    expect(seen.sort()).toEqual(unitTestFiles());
    expect(() => scopeSteps(full, "unit-1", [])).toThrow("ACCEPTANCE_UNIT_FILES");
    expect(() => unitScopeFiles("core")).toThrow("NOT_A_UNIT_SCOPE");
  });
  it("runs every UI spec file once per browser in whole-file legs, and each later suite once, with unchanged limits", () => {
    expect(BROWSER_LEGS).toEqual({ chromium: ["chromium-1", "chromium-2", "chromium-3", "chromium-4"], firefox: ["firefox-1", "firefox-2", "firefox-3", "firefox-4"] });
    expect(full.find(step => step.name === "match-ui")!.timeoutMs).toBe(8_400_000);
    for (const browser of ["chromium", "firefox"]) {
      const other = browser === "chromium" ? "firefox" : "chromium", seen: string[] = [], later: string[] = [];
      for (const [index, scope] of BROWSER_LEGS[browser]!.entries()) {
        const steps = scopeSteps(full, scope), last = index === UI_SHARDS - 1;
        const installation = steps.find(step => step.name === "browser-installation")!.args;
        expect(installation).toContain(browser); expect(installation).not.toContain(other);
        expect(steps.map(step => step.name)).toEqual(["installation", "browser-installation", "build", "match-ui",
          ...last ? ["career", "research-browser-build", "research-browser", "performance-build", "performance-observations"] : []]);
        for (const step of steps.filter(candidate => BROWSER_SUITES.has(candidate.name))) {
          const original = full.find(candidate => candidate.name === step.name)!, files = step.name === "match-ui" ? uiScopeFiles(scope) : [];
          expect(step.args).toEqual([...original.args, `--project=${browser}`, ...files]);
          expect(step.timeoutMs).toBe(original.timeoutMs); expect(step.report).toBe(original.report);
          if (step.name === "match-ui") { expect(step.shardFiles).toEqual(files); seen.push(...files); } else later.push(step.name);
        }
        // Windows runs npm through cmd.exe, whose command line holds 8,191 characters.
        expect(steps.find(step => step.name === "match-ui")!.args.join(" ").length).toBeLessThan(7_500);
      }
      expect(seen).toHaveLength(uiSpecFiles().length); expect(seen.sort()).toEqual(uiSpecFiles());
      expect(later).toEqual([...BROWSER_SUITES].filter(name => name !== "match-ui"));
    }
    for (let index = 0; index < UI_SHARDS; index++) expect(uiScopeFiles(BROWSER_LEGS["firefox"]![index]!)).toEqual(uiScopeFiles(BROWSER_LEGS["chromium"]![index]!));
    expect(() => scopeSteps(full, "firefox-1", [])).toThrow("ACCEPTANCE_UI_FILES");
    expect(() => uiScopeFiles("core")).toThrow("NOT_A_BROWSER_SCOPE");
  });
  it("finds the spec files Playwright runs, and gives a file with no weight to exactly one leg", () => {
    // uiSpecFiles repeats Playwright's default file names, so the configuration must not narrow or widen them.
    const config = readFileSync("playwright.ui.config.ts", "utf8");
    expect(config).toContain('testDir: "./tests/ui"'); expect(config).not.toMatch(/testMatch|testIgnore|grep/);
    const weights = JSON.parse(readFileSync("scripts/ci-ui-weights.json", "utf8"));
    const added = "tests/ui/brand-new.spec.ts"; expect(weights.seconds).not.toHaveProperty([added]);
    const groups = partitionUiFiles([...uiSpecFiles(), added], weights);
    expect(groups.filter(group => group.files.includes(added))).toHaveLength(1);
    expect(groups.flatMap(group => group.files).sort()).toEqual([...uiSpecFiles(), added].sort());
    // The last leg's suites after match-ui count towards its time; the legs stay within 5% of each other.
    const seconds = partitionUiFiles(uiSpecFiles(), weights).map(group => group.seconds);
    expect(Math.max(...seconds) / Math.min(...seconds)).toBeLessThan(1.05);
    expect(partitionUiFiles(["tests/ui/a.spec.ts"], { defaultSeconds: 1, laterSuitesSeconds: 5 }).map(group => group.seconds)).toEqual([1, 0, 0, 5]);
  });
  it("reads the spec files a Playwright report ran, and names missing, unknown and duplicated files", () => {
    const ran = (file: string, results = [{ status: "passed" }]) => ({ file, specs: [{ file, tests: [{ results }] }] });
    const report = { suites: [{ ...ran("b.spec.ts"), suites: [ran("b.spec.ts")] }, ran("sub\\a.spec.ts"), ran("never-ran.spec.ts", [])] };
    expect(reportSpecFiles(report)).toEqual(["tests/ui/b.spec.ts", "tests/ui/sub/a.spec.ts"]);
    expect(reportSpecFiles({})).toEqual([]);
    expect(compareFileLists(["a", "b"], ["a", "b"])).toEqual({ missing: [], unknown: [], duplicated: [] });
    expect(compareFileLists(["a", "a", "x"], ["a", "b"])).toEqual({ missing: ["b"], unknown: ["x"], duplicated: ["a"] });
  });
  it("refuses an unassigned step, a preset project and an unknown scope", () => {
    expect(() => scopeSteps([...full, { name: "new-suite", args: [] }], "core")).toThrow("UNASSIGNED_ACCEPTANCE_STEP:new-suite");
    expect(() => scopeSteps([...full, { name: "new-suite", args: [] }], "unit-2")).toThrow("UNASSIGNED_ACCEPTANCE_STEP:new-suite");
    expect(() => scopeSteps(full.map(step => step.name === "career" ? { ...step, args: [...step.args, "--project=firefox"] } : step), "chromium-2")).toThrow("ACCEPTANCE_PROJECT_ALREADY_SET");
    expect(() => scopeSteps([...full, { name: "new-suite", args: [] }], "firefox-1")).toThrow("UNASSIGNED_ACCEPTANCE_STEP:new-suite");
    expect(() => scopeSteps(full, "webkit")).toThrow("UNKNOWN_ACCEPTANCE_SCOPE");
  });
  it("parses arguments strictly and keeps the owner-PC gate to a full run", () => {
    expect(parseAcceptanceArguments([]).scope).toBe("all");
    expect(parseAcceptanceArguments(["--skip-install", "--scope=firefox-2"])).toEqual({ flags: new Set(["--skip-install"]), scope: "firefox-2" });
    for (const args of [["--scope=webkit"], ["--scope=firefox"], ["--scope=firefox-5"], ["--scope=core", "--scope=core"], ["--plan", "--plan"], ["--unknown"]]) expect(() => parseAcceptanceArguments(args)).toThrow("UNKNOWN_OR_DUPLICATE_ACCEPTANCE_ARGUMENT");
    expect(() => parseAcceptanceArguments(["--owner-pc", "--scope=core"])).toThrow("OWNER_PC_REQUIRES_FULL_SCOPE");
    expect(parseAcceptanceArguments(["--owner-pc"]).scope).toBe("all");
    expect(spawnSync(process.execPath, ["scripts/owner-acceptance.mjs", "--plan", "--owner-pc", "--scope=chromium-1"]).status).not.toBe(0);
    expect(ACCEPTANCE_SCOPES).toEqual(["all", ...SPLIT_SCOPES]);
  });
  it("matches the hosted workflow's legs and keeps the windows-browser-acceptance check name", () => {
    expect(SPLIT_SCOPES).toEqual(["core", "unit-1", "unit-2", "unit-3", "unit-4", "unit-5", "chromium-1", "chromium-2", "chromium-3", "chromium-4", "firefox-1", "firefox-2", "firefox-3", "firefox-4"]);
    const workflow = readFileSync(".github/workflows/verify.yml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF
    expect(workflow).toContain(`scope: [${SPLIT_SCOPES.join(", ")}]`);
    expect(workflow).toContain("run: node scripts/owner-acceptance.mjs --skip-install --scope=${{ matrix.scope }}");
    expect(workflow).toContain("run: node scripts/ci-evidence.mjs --kind=windows --scope=${{ matrix.scope }}");
    expect(workflow).toMatch(/\n {2}windows-browser-acceptance:\n {4}needs: windows-acceptance\n {4}if: always\(\)\n/);
    expect(workflow).toContain("run: node scripts/ci-evidence.mjs --combine");
    // Every Firefox leg gets the Defender exclusions, every browser leg the save-timing summary, and every leg its own artifact.
    expect(BROWSER_SCOPES.every(scope => /^(chromium|firefox)-\d+$/.test(scope))).toBe(true);
    expect(workflow).toContain("        if: startsWith(matrix.scope, 'firefox-')\n        continue-on-error: true\n");
    expect(workflow).toContain("        if: always() && (startsWith(matrix.scope, 'chromium-') || startsWith(matrix.scope, 'firefox-'))\n");
    expect(workflow).not.toMatch(/matrix\.scope == '(chromium|firefox)/);
    expect(workflow).toContain("name: windows-browser-acceptance-${{ matrix.scope }}");
    for (const scope of SPLIT_SCOPES) expect(workflow).toContain(`leg-${scope}: \${{ steps.evidence.outputs.leg-${scope} }}`);
  });
});
