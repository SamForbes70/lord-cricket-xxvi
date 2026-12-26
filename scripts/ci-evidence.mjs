/** Retains structured CI evidence in job logs and summaries when artifact storage is unavailable. */
import { readFileSync, readdirSync, statSync, appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { Buffer } from "node:buffer";
import { ACCEPTANCE_SCOPES, BROWSERS, BROWSER_LEGS, BROWSER_SCOPES, BROWSER_SUITES, SPLIT_SCOPES, UI_SHARDS, UI_STEP, UNIT_SCOPES, compareFileLists, runsLaterSuites, scopeBrowser, uiSpecFiles } from "./acceptance-scope.mjs";
import { UNIT_SHARDS, unitTestFiles } from "./ci-pr-gate.mjs";

const OBSERVATION_FILES = ["chromium-performance.json", "chromium-engine-performance.json", "firefox-performance.json", "firefox-engine-performance.json"];
/** The observation files one acceptance scope must produce: each browser's last leg, which runs performance-observations, writes its browser's pair. */
export function expectedObservations(scope) {
  if (scope === "all") return OBSERVATION_FILES;
  if (scope === "core" || UNIT_SCOPES.includes(scope)) return [];
  if (BROWSER_SCOPES.includes(scope)) return runsLaterSuites(scope) ? OBSERVATION_FILES.filter(name => name.startsWith(`${scopeBrowser(scope)}-`)) : [];
  throw new Error("CI_EVIDENCE_ARGUMENT");
}

export function collectCiEvidence({ root, kind, startedAfterMs, commit, upstreamStatus = "success", scope = "all" }) {
  if (!["linux", "windows"].includes(kind) || !Number.isFinite(startedAfterMs) || startedAfterMs <= 0 || !commit) throw new Error("CI_EVIDENCE_ARGUMENT");
  if (!ACCEPTANCE_SCOPES.includes(scope) || (kind === "linux" && scope !== "all")) throw new Error("CI_EVIDENCE_ARGUMENT");
  const fresh = relative => {
    const path = join(root, relative);
    if (statSync(path).mtimeMs < startedAfterMs) throw new Error(`CI_EVIDENCE_STALE_FILE:${relative}`);
    const bytes = readFileSync(path);
    return { path: relative, sha256: createHash("sha256").update(bytes).digest("hex"), value: JSON.parse(bytes.toString("utf8")) };
  };
  let directory = "docs/verification-pass07a";
  if (kind === "windows") {
    const names = readdirSync(join(root, "test-results"), { withFileTypes: true }).filter(entry => entry.isDirectory() && entry.name.startsWith("owner-acceptance-"));
    names.sort((a, b) => statSync(join(root, "test-results", b.name)).mtimeMs - statSync(join(root, "test-results", a.name)).mtimeMs);
    if (!names.length) throw new Error("CI_EVIDENCE_MISSING_COLLECTOR");
    directory = `test-results/${names[0].name}`;
  }
  const primary = fresh(`${directory}/${kind === "windows" ? "acceptance.json" : "pass07a-results.json"}`);
  const start = Date.parse(kind === "windows" ? primary.value.startedAtUtc : primary.value.startedAtUTC);
  if (!Number.isFinite(start) || start < startedAfterMs || start > Date.now()) throw new Error("CI_EVIDENCE_STALE_RUN");
  if (kind === "windows" && primary.value.source?.commit !== commit) throw new Error("CI_EVIDENCE_COMMIT");
  // A leg's report must say which leg it is, and a full run's report must not claim to be a leg.
  if (kind === "windows" && (primary.value.scope ?? "all") !== scope) throw new Error("CI_EVIDENCE_SCOPE");
  const observations = [], missing = [];
  const base = kind === "windows" ? directory : "test-results/acceptance-observations";
  for (const name of expectedObservations(scope)) {
    try { observations.push(fresh(`${base}/${name}`)); } catch (error) { missing.push({ path: `${base}/${name}`, reason: error.message }); }
  }
  const commands = kind === "windows" ? primary.value.commands : primary.value.gates;
  // A V2 pass07a record (LCXXVI_UNIT_GATE=sharded) did not run its unit gate: the pass07a-unit jobs did, and the pass07a
  // check combines them (combinePass07a). Only that gate, in only that record, may be SHARDED.
  const sharded = kind === "linux" && primary.value.version === "LC_PASS_07A_VERIFICATION_V2" && primary.value.unitGate === "SHARDED";
  const commandPassed = command => (command.status === "PASS" && command.exitCode === 0) || (sharded && command.gate === "unit" && command.status === "SHARDED");
  const allCommandsPassed = Array.isArray(commands) && commands.length > 0 && commands.every(commandPassed);
  return { version: scope === "all" ? "LC_CI_EVIDENCE_V1" : "LC_CI_EVIDENCE_V2", kind, ...scope === "all" ? {} : { scope }, commit, upstreamStatus,
    status: upstreamStatus === "success" && primary.value.status === "PASS" && allCommandsPassed && missing.length === 0 ? "PASS" : "FAIL",
    primary, observations, missing,
    retention: "Structured results and checksums are retained in this job log and summary. Full artifacts, screenshots and traces remain best-effort uploads subject to GitHub storage quota." };
}

export function publishCiEvidence(evidence, summaryPath) {
  const json = JSON.stringify(evidence).replace(/`/g, "\\u0060");
  if (Buffer.byteLength(json) > 900_000) throw new Error("CI_EVIDENCE_SUMMARY_LIMIT");
  if (!summaryPath) throw new Error("CI_EVIDENCE_SUMMARY_PATH");
  appendFileSync(summaryPath, `## Verification evidence\n\n${evidence.retention}\n\n\`\`\`json\n${json}\n\`\`\`\n`);
  const chunks = json.match(/[\s\S]{1,8000}/g) ?? [];
  console.log(`LCXXVI_CI_EVIDENCE_BEGIN ${JSON.stringify({ chunks: chunks.length, sha256: createHash("sha256").update(json).digest("hex") })}`);
  for (const [index, chunk] of chunks.entries()) console.log(`LCXXVI_CI_EVIDENCE_CHUNK ${index + 1}/${chunks.length} ${JSON.stringify(chunk)}`);
  console.log("LCXXVI_CI_EVIDENCE_END");
}

/** A compact record of one Windows leg, passed to the aggregating job as a job output (artifacts are best effort). */
export function legSummary(evidence) {
  if (!SPLIT_SCOPES.includes(evidence.scope)) throw new Error("CI_EVIDENCE_ARGUMENT");
  const commands = Array.isArray(evidence.primary.value.commands) ? evidence.primary.value.commands : [];
  // V2 added each command's files run and, on a unit leg, the files its shard planned (owner decision 70). V3 adds the names
  // of the UI spec files a browser leg ran, so the aggregating job can check that the legs ran every file exactly once.
  return { version: "LC_CI_LEG_SUMMARY_V3", scope: evidence.scope, commit: evidence.commit, status: evidence.status, upstreamStatus: evidence.upstreamStatus,
    primary: { path: evidence.primary.path, sha256: evidence.primary.sha256 },
    evidenceSha256: createHash("sha256").update(JSON.stringify(evidence)).digest("hex"),
    commands: commands.map(command => ({ name: command.name, status: command.status, exitCode: command.exitCode, elapsedMs: command.elapsedMs ?? null, passed: command.evidence?.passed ?? null,
      files: command.evidence?.files ?? command.ranFiles?.length ?? null, plannedFiles: command.plannedFiles ?? null, ranFiles: command.ranFiles ?? null })),
    observations: evidence.observations.map(observation => observation.path.split("/").pop()), missing: evidence.missing.map(entry => entry.path) };
}

/**
 * Checks that the split Windows legs together are the whole acceptance run: every leg present, passed and from this
 * commit; each leg ran exactly its planned steps; together they cover every step of the full plan; each browser's last leg
 * wrote its observations; each browser's legs together ran every UI spec file exactly once and nothing else, and every
 * later suite in exactly one leg; and both browsers passed the same number of tests in every browser suite, leg by leg
 * for match-ui (leg <i> has the same spec files in both), so no leg ran a subset (or both browsers). The unit legs each ran exactly their planned files (checked in the leg), and together as many
 * files as the unit suite holds.
 */
export function combineCiEvidence({ legs, legsResult, commit, plans, expectedUnitFiles, expectedUiFiles }) {
  if (!commit || !plans || !Array.isArray(plans.all) || !Number.isSafeInteger(expectedUnitFiles) || expectedUnitFiles < 1 || !Array.isArray(expectedUiFiles) || expectedUiFiles.length < 1) throw new Error("CI_EVIDENCE_ARGUMENT");
  const problems = [], summaries = {};
  if (legsResult !== "success") problems.push(`legs result ${legsResult}`);
  for (const scope of SPLIT_SCOPES) {
    let leg = null;
    try { leg = JSON.parse(legs?.[scope] ?? ""); } catch { problems.push(`${scope}: no leg evidence`); continue; }
    summaries[scope] = leg;
    if (leg.version !== "LC_CI_LEG_SUMMARY_V3" || leg.scope !== scope) problems.push(`${scope}: wrong leg record`);
    if (leg.commit !== commit) problems.push(`${scope}: commit ${leg.commit}`);
    if (leg.status !== "PASS" || leg.upstreamStatus !== "success") problems.push(`${scope}: status ${leg.status}, upstream ${leg.upstreamStatus}`);
    const names = (leg.commands ?? []).map(command => command.name);
    if (JSON.stringify(names) !== JSON.stringify(plans[scope])) problems.push(`${scope}: ran [${names}] but planned [${plans[scope]}]`);
    if ((leg.commands ?? []).some(command => command.status !== "PASS" || command.exitCode !== 0)) problems.push(`${scope}: a command did not pass`);
    const observations = [...leg.observations ?? []].sort(), wanted = [...expectedObservations(scope)].sort();
    if (JSON.stringify(observations) !== JSON.stringify(wanted) || (leg.missing ?? []).length) problems.push(`${scope}: observations [${observations}]`);
  }
  const covered = new Set(Object.values(summaries).flatMap(leg => (leg.commands ?? []).map(command => command.name)));
  for (const name of plans.all) if (!covered.has(name)) problems.push(`no leg ran ${name}`);
  let unitFiles = 0, unitTests = 0;
  const unitLegs = {};
  for (const scope of UNIT_SCOPES) {
    const unit = summaries[scope]?.commands?.find(command => command.name === "unit");
    unitLegs[scope] = unit ? { files: unit.files ?? null, plannedFiles: unit.plannedFiles ?? null, tests: unit.passed ?? null, elapsedMs: unit.elapsedMs ?? null } : null;
    if (!unit || !Number.isSafeInteger(unit.files) || unit.files < 1 || unit.files !== unit.plannedFiles || !Number.isSafeInteger(unit.passed) || unit.passed < 1)
      problems.push(`${scope}: unit files ${unit?.files ?? "missing"} of ${unit?.plannedFiles ?? "missing"} planned, tests ${unit?.passed ?? "missing"}`);
    else { unitFiles += unit.files; unitTests += unit.passed; }
  }
  if (unitFiles !== expectedUnitFiles) problems.push(`unit legs ran ${unitFiles} files, the suite has ${expectedUnitFiles}`);
  const suiteRuns = (browser, name) => BROWSER_LEGS[browser].flatMap(scope => (summaries[scope]?.commands ?? []).filter(command => command.name === name).map(command => ({ scope, command })));
  const uiFiles = {}, uiLegs = {};
  for (const browser of BROWSERS) {
    const ran = [];
    for (const scope of BROWSER_LEGS[browser]) {
      const ui = summaries[scope]?.commands?.find(command => command.name === UI_STEP);
      const names = Array.isArray(ui?.ranFiles) ? ui.ranFiles : null;
      uiLegs[scope] = ui ? { files: names?.length ?? null, plannedFiles: ui.plannedFiles ?? null, tests: ui.passed ?? null, elapsedMs: ui.elapsedMs ?? null } : null;
      if (!names || names.length < 1 || names.length !== ui.plannedFiles || !Number.isSafeInteger(ui.passed) || ui.passed < 1)
        problems.push(`${scope}: ${UI_STEP} files ${names?.length ?? "missing"} of ${ui?.plannedFiles ?? "missing"} planned, tests ${ui?.passed ?? "missing"}`);
      ran.push(...names ?? []);
    }
    uiFiles[browser] = ran.length;
    for (const [kind, files] of Object.entries(compareFileLists(ran, expectedUiFiles))) if (files.length) problems.push(`${browser} legs: ${kind} UI spec files [${files}]`);
  }
  for (let shard = 0; shard < UI_SHARDS; shard++) {
    const scopes = BROWSERS.map(browser => BROWSER_LEGS[browser][shard]);
    if (new Set(scopes.map(scope => uiLegs[scope]?.tests ?? null)).size !== 1) problems.push(`${UI_STEP}: ${scopes.map(scope => `${scope} passed ${uiLegs[scope]?.tests ?? "missing"}`).join(", ")}`);
  }
  const browserCounts = {};
  for (const name of BROWSER_SUITES) {
    const counts = BROWSERS.map(browser => {
      const runs = suiteRuns(browser, name);
      // match-ui runs in every leg of a browser and its counts add up; any other suite runs in exactly one.
      if (runs.length !== (name === UI_STEP ? UI_SHARDS : 1) || runs.some(({ command }) => !Number.isSafeInteger(command.passed))) return null;
      return runs.reduce((sum, { command }) => sum + command.passed, 0);
    });
    browserCounts[name] = Object.fromEntries(BROWSERS.map((browser, index) => [browser, counts[index]]));
    if (!plans.all.includes(name)) continue;
    if (counts.some(count => !Number.isSafeInteger(count) || count < 1) || new Set(counts).size !== 1) problems.push(`${name}: browser test counts ${JSON.stringify(browserCounts[name])}`);
  }
  return { version: "LC_CI_EVIDENCE_AGGREGATE_V3", kind: "windows", commit, legsResult, status: problems.length ? "FAIL" : "PASS", problems, browserCounts,
    unit: { files: unitFiles, expectedFiles: expectedUnitFiles, tests: unitTests, legs: unitLegs },
    ui: { files: uiFiles, expectedFiles: expectedUiFiles.length, legs: uiLegs }, legs: summaries,
    retention: "Each leg's structured results and checksums are retained in that leg's job log and summary; this aggregate retains the leg records it checked. Full artifacts, screenshots and traces remain best-effort uploads subject to GitHub storage quota." };
}

/**
 * The pass07a check (owner decision 70): the pass07a-gates job ran the other 15 gates and passed, and the pass07a-unit
 * shards all passed, from this commit, each ran exactly its planned files (checked in the shard) under the unit time
 * limit, and together they ran as many files as the unit suite holds.
 */
export function combinePass07a({ needs, shardOutputs, commit, expectedUnitFiles, unitTimeoutMs = 2_400_000 }) {
  if (!commit || !Number.isSafeInteger(expectedUnitFiles) || expectedUnitFiles < 1) throw new Error("CI_EVIDENCE_ARGUMENT");
  const problems = [];
  for (const job of ["pass07a-gates", "pass07a-unit"]) {
    const result = needs?.[job]?.result;
    if (result !== "success") problems.push(`${job}: ${result ?? "missing"}`);
  }
  const shards = {};
  let files = 0, tests = 0;
  for (let shard = 1; shard <= UNIT_SHARDS; shard++) {
    let record = null;
    try { record = JSON.parse(shardOutputs?.[`unit-shard-${shard}`] ?? ""); } catch { problems.push(`unit shard ${shard}: no record`); continue; }
    shards[shard] = record;
    if (record.version !== "LC_PASS_07A_UNIT_SHARD_V1" || record.shard !== shard || record.shards !== UNIT_SHARDS) problems.push(`unit shard ${shard}: wrong record`);
    if (record.commit !== commit) problems.push(`unit shard ${shard}: commit ${record.commit}`);
    if (record.status !== "PASS") problems.push(`unit shard ${shard}: status ${record.status}`);
    if (record.timeoutMs !== unitTimeoutMs) problems.push(`unit shard ${shard}: time limit ${record.timeoutMs} ms, not ${unitTimeoutMs} ms`);
    if (!Number.isSafeInteger(record.files) || record.files < 1 || record.files !== record.plannedFiles || !Number.isSafeInteger(record.tests) || record.tests < 1 || record.skipped !== 0)
      problems.push(`unit shard ${shard}: ${record.files} files of ${record.plannedFiles} planned, ${record.tests} tests, ${record.skipped} skipped`);
    else { files += record.files; tests += record.tests; }
  }
  if (files !== expectedUnitFiles) problems.push(`unit shards ran ${files} files, the suite has ${expectedUnitFiles}`);
  return { version: "LC_CI_PASS07A_AGGREGATE_V1", kind: "linux", commit, status: problems.length ? "FAIL" : "PASS", problems,
    unit: { files, expectedFiles: expectedUnitFiles, tests, timeoutMs: unitTimeoutMs, shards },
    retention: "The pass07a-gates job retains its structured results in its own log and summary; each shard retains its record in its log and this aggregate retains the shard records it checked." };
}

function planStepNames(scope) {
  const plan = spawnSync(process.execPath, [fileURLToPath(new URL("./owner-acceptance.mjs", import.meta.url)), "--plan", "--skip-install", `--scope=${scope}`], { encoding: "utf8" });
  if (plan.status !== 0) throw new Error("CI_EVIDENCE_PLAN");
  return JSON.parse(plan.stdout).steps.map(step => step.name);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // --kind=linux, --kind=windows (one full run), --kind=windows --scope=<leg> (one split leg), --combine (the Windows
  // legs) or --combine-pass07a (the pass07a gates job and its unit shards).
  const args = process.argv.slice(2);
  const match = /^--kind=(linux|windows)$/.exec(args[0] ?? ""), scopeMatch = new RegExp(`^--scope=(${SPLIT_SCOPES.join("|")})$`).exec(args[1] ?? "");
  const combine = args.length === 1 && args[0] === "--combine";
  const combinePass = args.length === 1 && args[0] === "--combine-pass07a";
  if (!combine && !combinePass && (!match || !(args.length === 1 || (args.length === 2 && scopeMatch && match[1] === "windows")))) throw new Error("CI_EVIDENCE_ARGUMENT");
  const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" });
  if (revision.status !== 0) throw new Error("CI_EVIDENCE_GIT");
  if (combinePass) {
    // The workflow passes toJSON(needs) and toJSON(needs.pass07a-unit.outputs): one unit-shard-<i> output per shard.
    const evidence = combinePass07a({ needs: JSON.parse(process.env.LCXXVI_PASS07A_NEEDS || "{}"), shardOutputs: JSON.parse(process.env.LCXXVI_SHARD_OUTPUTS || "{}"),
      commit: revision.stdout.trim(), expectedUnitFiles: unitTestFiles().length });
    for (const problem of evidence.problems) console.error(`pass07a aggregate: ${problem}`);
    console.log(`pass07a aggregate ${evidence.status}: ${evidence.unit.tests} unit tests in ${evidence.unit.files} of ${evidence.unit.expectedFiles} files across ${UNIT_SHARDS} shards`);
    publishCiEvidence(evidence, process.env.GITHUB_STEP_SUMMARY);
    if (evidence.status !== "PASS") process.exitCode = 1;
  } else if (combine) {
    const plans = Object.fromEntries(["all", ...SPLIT_SCOPES].map(scope => [scope, planStepNames(scope)]));
    // The workflow passes toJSON(needs.windows-acceptance.outputs): one leg-<scope> output per leg.
    const outputs = JSON.parse(process.env.LCXXVI_LEG_OUTPUTS || "{}");
    const legs = Object.fromEntries(SPLIT_SCOPES.map(scope => [scope, outputs[`leg-${scope}`]]));
    const evidence = combineCiEvidence({ legs, legsResult: process.env.LCXXVI_LEGS_RESULT ?? "failure", commit: revision.stdout.trim(), plans, expectedUnitFiles: unitTestFiles().length, expectedUiFiles: uiSpecFiles() });
    for (const problem of evidence.problems) console.error(`windows acceptance aggregate: ${problem}`);
    publishCiEvidence(evidence, process.env.GITHUB_STEP_SUMMARY);
    if (evidence.status !== "PASS") process.exitCode = 1;
  } else {
    const evidence = collectCiEvidence({ root: process.cwd(), kind: match[1], startedAfterMs: Number(process.env.LCXXVI_CI_STARTED_AT),
      commit: revision.stdout.trim(), upstreamStatus: process.env.LCXXVI_UPSTREAM_STATUS ?? "failure", scope: scopeMatch?.[1] ?? "all" });
    publishCiEvidence(evidence, process.env.GITHUB_STEP_SUMMARY);
    if (scopeMatch) {
      if (!process.env.GITHUB_OUTPUT) throw new Error("CI_EVIDENCE_OUTPUT_PATH");
      appendFileSync(process.env.GITHUB_OUTPUT, `leg-${scopeMatch[1]}=${JSON.stringify(legSummary(evidence))}\n`);
    }
    if (evidence.status !== "PASS") process.exitCode = 1;
  }
}
