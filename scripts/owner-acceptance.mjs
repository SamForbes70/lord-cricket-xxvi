/** Collects local acceptance evidence without uploading files or opening an existing browser profile. */
import { spawnSync } from "node:child_process";
import { UI_STEP, compareFileLists, parseAcceptanceArguments, reportSpecFiles, scopeSteps } from "./acceptance-scope.mjs";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { arch, availableParallelism, cpus, hostname, platform, release, totalmem } from "node:os";
import { playwrightEvidence, vitestEvidence, npmInvocation } from "./acceptance-evidence.mjs";
import { summariseNetLogDirectory } from "./chromium-netlog-summary.mjs";
import { compareShardFiles } from "./ci-pr-gate.mjs";

// --scope=<leg> (core, unit-<i>, chromium-<i> or firefox-<i>) runs one leg of the hosted Windows split (scripts/acceptance-scope.mjs); the default is all.
const { flags, scope } = parseAcceptanceArguments(process.argv.slice(2));
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const directory = `test-results/owner-acceptance-${stamp}-${process.pid}`;
const steps = [
  ...flags.has("--skip-install") ? [] : [{ name: "installation", args: ["ci"] }],
  { name: "browser-installation", args: ["exec", "--", "playwright", "install", "chromium", "firefox"] },
  ...["schemas:check", "build", "typecheck", "lint", "fixtures:engine"].map(name => ({ name: name.replace(":", "-"), args: ["run", name] })),
  { name: "frozen-world", node: true, args: ["scripts/verify-world.mjs"] },
  // The unit suite runs whole multi-season careers; on hosted Windows it took 533 s on one run and passed 900 s on the
  // next, for the same code. 30 minutes gave the same kind of headroom as match-ui until the suite grew: on 2 December
  // 2026 it took 1,285 s and 1,653 s (EPYC 9V74) and was stopped at 1,800 s on a slower Xeon 8370C, about
  // 1,800 s of work for two workers by its per-file times. 45 minutes is about 1.5 times the slowest expected run with the files now
  // started longest first (vitest.config.ts); the core leg still ends well before the Firefox leg
  // (docs/verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md). Two workers: see that record before raising it.
  // Hosted Windows CI runs this step in five unit legs, one shard each under this same limit (owner decision 70,
  // docs/pavilion/ci/CI_SPLIT_UNIT_GATES.md); a full run, as on the owner's PC, runs it whole.
  { name: "unit", timeoutMs: 2_700_000, args: ["test", "--", "--maxWorkers=2", "--reporter=default", "--reporter=json", `--outputFile=${directory}/unit.json`], report: "unit.json" },
  // networkDiagnostics on the three browser suites with their own Vite server (port as in each Playwright config): see
  // docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md. Diagnostics only.
  { name: "persistence-m4", networkDiagnostics: { port: 4190 }, args: ["exec", "--", "playwright", "test", "--config=playwright.m4.config.ts", "--reporter=list,json", `--output=${directory}/m4`, "--trace=retain-on-failure"], report: "persistence-m4.json" },
  // Hosted Windows runs of the UI suite (89 Chromium + 89 Firefox tests, one worker) took 53 to 73 minutes for the same
  // kind of code on different runner CPUs (EPYC 7763, 9V45, 9V74, Xeon 8370C/8573C), so 75 minutes left no headroom.
  // Raised to 100 minutes by owner direction (20 November 2026: "fix the CI time budget").
  // Raised to 140 minutes by owner direction (24 November 2026): with the Pavilion specs a green run reached test 218 of
  // 228 at the 100-minute limit on a slow runner (run 45408625785).
  // Hosted Windows CI runs this step in four legs per browser, each on its own spec files under this same limit
  // (docs/pavilion/ci/CI_SPLIT_BROWSER_LEGS.md); a full run, as on the owner's PC, runs it whole.
  { name: "match-ui", timeoutMs: 8_400_000, networkDiagnostics: { port: 4180 }, args: ["exec", "--", "playwright", "test", "--config=playwright.ui.config.ts", "--reporter=list,json", `--output=${directory}/ui`, "--trace=retain-on-failure"], report: "match-ui.json" },
  { name: "career", networkDiagnostics: { port: 4173 }, args: ["exec", "--", "playwright", "test", "--config=playwright.m6g.portable.config.ts", "--reporter=list,json", `--output=${directory}/career`, "--trace=retain-on-failure"], report: "career.json" },
  { name: "research-browser-build", args: ["exec", "--", "vite", "build", "--config=vite.m7k.config.ts"] },
  { name: "research-browser", args: ["exec", "--", "playwright", "test", "--config=playwright.m7k.config.ts", "--reporter=list,json", `--output=${directory}/research`, "--trace=retain-on-failure"], report: "research-browser.json" },
  { name: "performance-build", args: ["exec", "--", "vite", "build", "--config=vite.acceptance.config.ts"] },
  { name: "performance-observations", args: ["exec", "--", "playwright", "test", "--config=playwright.acceptance.config.ts", "--reporter=list,json", `--output=${directory}/performance`, "--trace=retain-on-failure"], report: "performance-observations.json" },
];
/**
 * Diagnostics for the intermittent hosted Windows net::ERR_CONNECTION_FAILED on the browser suites' loopback Vite servers
 * (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md). They record, beside the step's log: the server's
 * own log (exit code, output, liveness probes), the operating system's TCP counters before and after, and on Windows a
 * summary of Chromium's NetLog with the operating-system error behind any failed connection and which stretches of the
 * step each browser's log covers. They never change a step's status, and a failure to collect them is recorded rather
 * than thrown.
 */
function tcpSnapshot(port) {
  if (platform() !== "win32") return null;
  const run = (executable, args) => {
    const result = spawnSync(executable, args, { encoding: "utf8", timeout: 60000, maxBuffer: 16000000, windowsHide: true });
    return { command: [executable, ...args].join(" "), exitCode: result.status, error: result.error?.message ?? null, stdout: result.stdout ?? "" };
  };
  const statistics = run("netstat", ["-s", "-p", "tcp"]);
  const connections = run("netstat", ["-a", "-n", "-p", "tcp"]);
  const states = {};
  for (const line of connections.stdout.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "TCP" && parts.length >= 4) states[parts[3]] = (states[parts[3]] ?? 0) + 1;
  }
  const onPort = connections.stdout.split(/\r?\n/).filter(line => new RegExp(`:${Number(port)}\\s`).test(line)).length;
  return { atUtc: new Date().toISOString(), tcpStatistics: statistics, connectionStates: states, port, connectionsOnPort: onPort,
    dynamicPortRange: run("netsh", ["int", "ipv4", "show", "dynamicport", "tcp"]) };
}
function startNetworkDiagnostics(name, port) {
  const netLogDirectory = join(process.cwd(), directory, `${name}-netlog`);
  const env = { LCXXVI_PREVIEW_SERVER_LOG: join(process.cwd(), directory, `${name}-preview-server.jsonl`) };
  if (platform() === "win32") { mkdirSync(netLogDirectory, { recursive: true }); env.LCXXVI_CHROMIUM_NETLOG_DIR = netLogDirectory; }
  let before = null, beforeError = null;
  try { before = tcpSnapshot(port); } catch (error) { beforeError = error.message; }
  return { name, port, env, netLogDirectory, before, beforeError, startedAtUtc: new Date().toISOString() };
}
async function finishNetworkDiagnostics({ name, port, env, netLogDirectory, before, beforeError, startedAtUtc }) {
  const endedAtUtc = new Date().toISOString();
  const out = { version: "LC_NETWORK_DIAGNOSTICS_V2", step: name, port, startedAtUtc, endedAtUtc, purpose: "Diagnostic only; see docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md",
    previewServerLog: env.LCXXVI_PREVIEW_SERVER_LOG, tcpBefore: before, tcpBeforeError: beforeError, tcpAfter: null, tcpAfterError: null,
    chromiumNetLogSummary: null, chromiumNetLogError: null };
  try { out.tcpAfter = tcpSnapshot(port); } catch (error) { out.tcpAfterError = error.message; }
  if (env.LCXXVI_CHROMIUM_NETLOG_DIR) {
    const summaryPath = join(directory, `${name}-chromium-netlog-summary.json`);
    try {
      const summary = await summariseNetLogDirectory(netLogDirectory, summaryPath, { windowStartUtc: startedAtUtc, windowEndUtc: endedAtUtc });
      out.chromiumNetLogSummary = summaryPath;
      console.log(`${name}: Chromium NetLog ${summary.files.length} file(s), ${summary.totalFailures} failed network event(s), ${summary.coverage.uncoveredRanges.length} uncovered stretch(es), ${summary.coverage.filesWithOverlappingWriters.length} overwritten file(s)`);
    } catch (error) { out.chromiumNetLogError = error.message; }
  }
  writeFileSync(join(directory, `${name}-network-diagnostics.json`), JSON.stringify(out, null, 2) + "\n");
}
if (flags.has("--plan")) {
  console.log(JSON.stringify({ version: scope === "all" ? "LC_OWNER_ACCEPTANCE_PLAN_V1" : "LC_OWNER_ACCEPTANCE_PLAN_V2", ...scope === "all" ? {} : { scope }, declaredOwnerPc: flags.has("--owner-pc"), steps: scopeSteps(steps, scope), externalUploads: false, existingBrowserProfilesOpened: false }, null, 2));
} else {
  mkdirSync("test-results", { recursive: true });
  mkdirSync(directory, { recursive: false });
  const git = args => spawnSync("git", args, { encoding: "utf8", timeout: 10000 });
  const revision = git(["rev-parse", "HEAD"]), changes = git(["status", "--porcelain"]);
  const npmVersionInvocation = npmInvocation(["--version"]);
  const npmVersion = spawnSync(npmVersionInvocation.executable, npmVersionInvocation.args, { encoding: "utf8", timeout: 10000 });
  const report = { version: scope === "all" ? "LC_OWNER_ACCEPTANCE_EVIDENCE_V1" : "LC_OWNER_ACCEPTANCE_EVIDENCE_V3", ...scope === "all" ? {} : { scope }, startedAtUtc: new Date().toISOString(), directory,
    declaredOwnerPc: flags.has("--owner-pc"), hostedCi: process.env.GITHUB_ACTIONS === "true",
    host: { platform: platform(), release: release(), arch: arch(), logicalCpus: cpus().length, availableParallelism: availableParallelism(), cpuModel: cpus()[0]?.model ?? null, totalMemoryBytes: totalmem(), fingerprint: createHash("sha256").update(hostname()).digest("hex") },
    source: { commit: revision.status === 0 ? revision.stdout.trim() : null, dirty: changes.status === 0 ? changes.stdout.trim() !== "" : null,
      lockfileSha256: createHash("sha256").update(readFileSync("package-lock.json")).digest("hex"),
      scoringKernelSha256: createHash("sha256").update(readFileSync("packages/domain/src/scoring-kernel.ts")).digest("hex") },
    browserOverrides: { chromiumExecutableOverridePresent: Boolean(process.env.LCXXVI_CHROMIUM_EXECUTABLE), firefoxContentSandboxDisabled: process.env.MOZ_DISABLE_CONTENT_SANDBOX === "1" },
    node: process.version, npm: npmVersion.status === 0 ? npmVersion.stdout.trim() : null, commands: [], status: "RUNNING", ownerPcGate: "NOT_ESTABLISHED", referenceHardwarePerformance: "NOT_ACCEPTED_INCOMPLETE_BUDGET_COVERAGE", humanChecklist: "EXISTING_OWNER_REPORT_RETAINED_NO_NEW_OBSERVATIONS_INFERRED" };
  const save = () => writeFileSync(join(directory, "acceptance.json"), JSON.stringify(report, null, 2) + "\n");
  save();
  for (const step of scopeSteps(steps, scope)) {
    const started = Date.now(), invocation = step.node ? { executable: process.execPath, args: step.args } : npmInvocation(step.args);
    console.log(`${step.name}: running`);
    const diagnostics = step.networkDiagnostics ? startNetworkDiagnostics(step.name, step.networkDiagnostics.port) : null;
    const result = spawnSync(invocation.executable, invocation.args, { encoding: "utf8", timeout: step.timeoutMs ?? 900000, maxBuffer: 64000000,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: join(process.cwd(), directory, step.report ?? "unused.json"),
        LCXXVI_UI_EVIDENCE_DIR: join(process.cwd(), directory, "ui-images"), LCXXVI_ACCEPTANCE_DIR: join(process.cwd(), directory), ...diagnostics?.env } });
    if (diagnostics) await finishNetworkDiagnostics(diagnostics);
    const log = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? `\n${result.error.message}` : ""}`;
    const logPath = join(directory, `${step.name}.log`); writeFileSync(logPath, log);
    let evidence = null, evidenceError = null, ranFiles = null;
    if (step.report && result.status === 0) {
      try {
        const payload = JSON.parse(readFileSync(join(directory, step.report), "utf8"));
        evidence = step.name === "unit" ? vitestEvidence(payload, started) : playwrightEvidence(payload);
        if (step.shardFiles && step.name === UI_STEP) {
          // Playwright's file filters are patterns: a browser leg passes only if it ran exactly its shard's spec files.
          ranFiles = reportSpecFiles(payload);
          const { missing, unknown } = compareFileLists(ranFiles, step.shardFiles);
          if (missing.length || unknown.length) throw new Error(`UI_SHARD_FILES missing [${missing}] extra [${unknown}]`);
        } else if (step.shardFiles) {
          // Vitest's file filters match by substring: a unit leg passes only if it ran exactly its shard's files.
          const { missing, extra } = compareShardFiles(payload, step.shardFiles);
          if (missing.length || extra.length) throw new Error(`UNIT_SHARD_FILES missing [${missing}] extra [${extra}]`);
        }
      } catch (error) { evidenceError = error.message; }
    }
    const status = result.error?.code === "ETIMEDOUT" ? "BLOCKED" : result.status === 0 && !evidenceError ? "PASS" : "FAIL";
    report.commands.push({ name: step.name, ...step.shardFiles ? { plannedFiles: step.shardFiles.length } : {}, ...ranFiles ? { ranFiles } : {}, executable: invocation.executable, args: invocation.args, startedAtUtc: new Date(started).toISOString(), elapsedMs: Date.now() - started, exitCode: result.status, signal: result.signal, status, evidence, evidenceError, log: logPath, sha256: createHash("sha256").update(log).digest("hex") });
    save(); console.log(`${step.name}: ${status}`);
    if (status !== "PASS") { console.error(log.slice(-24_000)); report.status = status; process.exitCode = 1; break; }
  }
  const completedRevision = git(["rev-parse", "HEAD"]), completedChanges = git(["status", "--porcelain"]);
  report.source.completedCommit = completedRevision.status === 0 ? completedRevision.stdout.trim() : null;
  report.source.completedDirty = completedChanges.status === 0 ? completedChanges.stdout.trim() !== "" : null;
  report.source.frozenInputsUnchanged = report.source.lockfileSha256 === createHash("sha256").update(readFileSync("package-lock.json")).digest("hex") && report.source.scoringKernelSha256 === createHash("sha256").update(readFileSync("packages/domain/src/scoring-kernel.ts")).digest("hex");
  if (report.status === "RUNNING") report.status = "PASS";
  if (report.status === "PASS" && report.declaredOwnerPc && report.host.platform === "win32" && !report.hostedCi && report.source.commit && report.source.dirty === false && report.source.completedDirty === false && report.source.completedCommit === report.source.commit && report.source.frozenInputsUnchanged) report.ownerPcGate = "PASS_AT_DECLARED_OWNER_LOCATION_REQUIRES_REPORT_REVIEW";
  report.completedAtUtc = new Date().toISOString(); save();
  console.log(`Evidence: ${join(directory, "acceptance.json")}`);
}
