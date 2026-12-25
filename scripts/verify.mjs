import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { vitestEvidence } from "./acceptance-evidence.mjs";
import { compareShardFiles, UNIT_SHARDS, unitShardFiles } from "./ci-pr-gate.mjs";
const directory = process.env.LCXXVI_VERIFY_DIR ?? "docs/verification";
/**
 * Hosted CI splits the unit gate (owner decision 70, docs/pavilion/ci/CI_SPLIT_UNIT_GATES.md). Run with no option, this
 * script is unchanged: every gate, the whole unit suite in line. Two CI modes:
 *   --unit-shard=<i>             installation, build and the unit gate on shard i of UNIT_SHARDS only (the same file
 *                                groups as pr-gate's unit shards), under the same unit time limit; it fails unless the
 *                                shard ran exactly its planned files and every test in them passed, none skipped.
 *   LCXXVI_UNIT_GATE=sharded     every other gate as before; the unit gate is recorded as SHARDED, not run, because the
 *                                pass07a-unit (i/N) jobs run it. The pass07a check fails unless every shard passed.
 */
const shardArgument = process.argv.slice(2).find(arg => arg.startsWith("--unit-shard="));
if (process.argv.slice(2).some(arg => arg !== shardArgument)) throw new Error("VERIFY_ARGUMENT");
const unitShard = shardArgument ? Number(shardArgument.slice("--unit-shard=".length)) : null;
if (unitShard !== null && (!Number.isSafeInteger(unitShard) || unitShard < 1 || unitShard > UNIT_SHARDS)) throw new Error("VERIFY_UNIT_SHARD");
const unitSharded = process.env.LCXXVI_UNIT_GATE === "sharded";
if (process.env.LCXXVI_UNIT_GATE !== undefined && !unitSharded) throw new Error("VERIFY_UNIT_GATE");
if (unitShard !== null && unitSharded) throw new Error("VERIFY_UNIT_SHARD_AND_SHARDED");
const shardFiles = unitShard === null ? null
  : unitShardFiles(unitShard, JSON.parse(readFileSync(new URL("./ci-unit-weights.json", import.meta.url), "utf8")));
// The unit gate's time limit applies to the whole suite and, unchanged, to each shard.
const UNIT_TIMEOUT_MS = 2_400_000;
mkdirSync(directory, { recursive: true });
const allGates = [
  ["installation", ["ci"]],
  ["schemas", ["run", "schemas:check"]],
  ["build", ["run", "build"]],
  ["typecheck", ["run", "typecheck"]],
  ["lint", ["run", "lint"]],
  ["fixtures", ["run", "fixtures:audit"]],
  ["scorer", ["run", "fixtures:engine"]],
  ["vectors", ["run", "vectors:check"]],
  ["probability-vectors", ["run", "probability:check"]],
  ["generator-vectors", ["run", "generator:check"]],
  ["unit", ["test", "--", "--maxWorkers=2", "--reporter=default", "--reporter=json", `--outputFile=${directory}/unit-results.json`]],
  ["smoke", ["run", "smoke"]],
];
const gates = unitShard === null ? allGates
  : allGates.filter(([name]) => ["installation", "build", "unit"].includes(name))
    .map(([name, args]) => [name, name === "unit" ? [...args, ...shardFiles] : args]);
const results = [];
let installed = false;
const offlineEvidenceMode = process.env.LCXXVI_VERIFY_OFFLINE === "1";
for (const [name, args] of gates) {
  const started = Date.now();
  if (name === "installation" && offlineEvidenceMode) {
    const previous = readFileSync(`${directory}/installation.log`, "utf8");
    if (!previous.includes("EXIT_CODE") && !previous.includes("npm error"))
      throw new Error("Offline evidence mode requires a recorded failed npm ci attempt");
    results.push({ gate: name, command: "npm ci (earlier failed attempt; see installation.log)",
      exitCode: null, status: "BLOCKED", elapsedMs: 0,
      reason: "Recorded npm ci failure; dependencies unavailable. Re-run standard verification after registry access returns." });
    console.log("installation: BLOCKED (recorded failed attempt)");
    continue;
  }
  if (name !== "installation" && !installed && !["vectors", "probability-vectors", "generator-vectors"].includes(name)) {
    const reason = "BLOCKED: npm ci did not complete; production dependencies not installed";
    writeFileSync(`${directory}/${name}.log`, reason + "\n");
    results.push({ gate: name, command: `npm ${args.join(" ")}`, exitCode: null,
      status: "BLOCKED", elapsedMs: 0, reason });
    console.log(`${name}: BLOCKED`);
    continue;
  }
  if (name === "unit" && unitSharded) {
    writeFileSync(`${directory}/${name}.log`, "SHARDED: the pass07a-unit jobs run this gate, one shard each\n");
    results.push({ gate: name, command: `npm ${args.join(" ")}`, exitCode: null, status: "SHARDED", elapsedMs: 0,
      reason: `Run in ${UNIT_SHARDS} parallel shards (pass07a-unit (1/${UNIT_SHARDS}) to (${UNIT_SHARDS}/${UNIT_SHARDS})); the pass07a check fails unless every shard passed and together they ran every unit test file.` });
    console.log(`${name}: SHARDED`);
    continue;
  }
  const independent = !installed && (["vectors", "probability-vectors", "generator-vectors"].includes(name));
  const executable = independent ? "python3" : "npm";
  const arguments_ = independent
    ? [name === "vectors" ? "scripts/check-determinism-vectors.py" : name === "probability-vectors" ? "scripts/reference_probability.py" : "scripts/check-generator-vectors.py"]
    : args;
  if (name === "unit") rmSync(`${directory}/unit-results.json`, { force: true });
  const result = spawnSync(executable, arguments_, {
    encoding: "utf8",
    maxBuffer: 10_000_000,
    // The full season/persistence suite outgrew the original 90-second budget. Unit: 25 minutes (25 November 2026);
    // the suite took 600 to 756 s on hosted runners and two runs hit the old 900 s limit with no failing test.
    // 40 minutes from 2 December 2026: the suite took 1,481 s of its 1,500 s on main (run 46862469613) and 994 s on the
    // next run (docs/verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md).
    // Since owner decision 70 (7 December 2026) hosted CI runs it in shards, each under this same limit.
    // Build: 180 s (owner decision 260, 25 December 2026); hosted builds took 48 to 87 s and one hit the 90 s limit.
    timeout: name === "smoke" ? 660_000 : name === "unit" ? UNIT_TIMEOUT_MS : name === "build" ? 180_000 : 90_000,
  });
  const log =
    (result.stdout ?? "") +
    (result.stderr ?? "") +
    (result.error?.message ?? "");
  writeFileSync(`${directory}/${name}.log`, log);
  if (name === "installation") installed = result.status === 0;
  let unitEvidence = null, evidenceError = null;
  if (name === "unit" && result.status === 0) {
    try {
      const report = JSON.parse(readFileSync(`${directory}/unit-results.json`, "utf8"));
      unitEvidence = vitestEvidence(report, started);
      if (shardFiles) {
        const { missing, extra } = compareShardFiles(report, shardFiles);
        if (missing.length || extra.length) throw new Error(`UNIT_SHARD_FILES missing [${missing}] extra [${extra}]`);
      }
    } catch (error) { unitEvidence = null; evidenceError = error.message; }
  }
  results.push({
    ...(unitEvidence ? { unitEvidence } : {}),
    ...(evidenceError ? { evidenceError } : {}),
    gate: name,
    command: `${executable} ${arguments_.join(" ")}`,
    exitCode: result.status,
    status: result.status === 0 && !evidenceError ? "PASS" : "FAIL",
    ...(result.error ? { error: result.error.message } : {}),
    elapsedMs: Date.now() - started,
  });
  console.log(`${name}: ${results.at(-1).status}`);
  if (results.at(-1).status !== "PASS") console.error(log.slice(-24_000));
}
const passed = r => r.status === "PASS" || (unitSharded && r.gate === "unit" && r.status === "SHARDED");
if (unitShard !== null) {
  // One shard's record, beside the logs; the pass07a check reads the summary from the job output.
  const unit = results.find(r => r.gate === "unit");
  const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", timeout: 10_000 });
  const record = { version: "LC_PASS_07A_UNIT_SHARD_V1", shard: unitShard, shards: UNIT_SHARDS,
    commit: revision.status === 0 ? revision.stdout.trim() : null, verifiedAt: new Date().toISOString(),
    status: results.every(passed) ? "PASS" : "FAIL", timeoutMs: UNIT_TIMEOUT_MS, elapsedMs: unit?.elapsedMs ?? null,
    plannedFiles: shardFiles.length, files: unit?.unitEvidence?.files ?? null, tests: unit?.unitEvidence?.passed ?? null,
    skipped: unit?.unitEvidence?.skipped ?? null, gates: results };
  writeFileSync(`${directory}/unit-shard-${unitShard}-results.json`, JSON.stringify(record, null, 2) + "\n");
  const summary = Object.fromEntries(Object.entries(record).filter(([key]) => key !== "gates"));
  console.log(`Unit shard ${unitShard}/${UNIT_SHARDS}: ${record.status}, ${record.tests} tests in ${record.files} of ${record.plannedFiles} planned files, ${record.elapsedMs} ms of ${UNIT_TIMEOUT_MS} ms`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `unit-shard-${unitShard}=${JSON.stringify(summary)}\n`);
  process.exitCode = record.status === "PASS" ? 0 : 1;
} else {
const manifest = {
  verifiedAt: new Date().toISOString(),
  node: process.version,
  npm: offlineEvidenceMode ? "10.9.2 (observed before failed installation)" :
    spawnSync("npm", ["--version"], { encoding: "utf8", timeout: 5_000 }).stdout.trim(),
  offlineEvidenceMode,
  platform: process.platform,
  architecture: process.arch,
  firefoxContentSandboxDisabled:
    process.env.MOZ_DISABLE_CONTENT_SANDBOX === "1",
  lockfileSha256: createHash("sha256")
    .update(readFileSync("package-lock.json"))
    .digest("hex"),
  schemaVersion: "1.0.0",
  scoringImplemented: true,
  randomServiceImplemented: true,
  randomVersion: "SHA256_COUNTER_V1",
  stateHashVersion: "LC_CANONICAL_JSON_V1_SHA256",
  randomSamplerImplemented: true,
  samplerScope: "VERSIONED_CATEGORICAL_ONLY",
  conditionalDeliveryGeneratorImplemented: true,
  conditionalDeliveryGeneratorVerified: results.every((r) => r.status === "PASS"),
  ...(unitSharded ? { unitGate: "SHARDED" } : {}),
  generatorVersion: "LC_CONDITIONAL_DELIVERY_V1",
  generatorStagePackHash: "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
  modelStatus: "SYNTHETIC_ALPHA",
  probabilityVersion: "LC_INTEGER_PROBABILITY_V1",
  modelHash: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
  lutHash: "d0cb73226646dec41e482127fc745ef64213f1c71f898ed7ad8c345ce591f825",
  scoringEngine: "LC_SCORING_V1",
  matchEngineImplemented: false,
  milestone: "M0_PARTIAL",
  nextPass: "Complete seeded T20 orchestration, only after all Pass 06 mandatory gates pass",
  gates: results,
};
writeFileSync(
  `${directory}/results.json`,
  JSON.stringify(manifest, null, 2) + "\n",
);
process.exitCode = results.every(passed) ? 0 : 1;
}
