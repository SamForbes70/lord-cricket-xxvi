/**
 * Evidence checks for the fast pull request gate (.github/workflows/pr-gate.yml, docs/VERIFICATION_GUIDE.md).
 *
 *   node scripts/ci-pr-gate.mjs --unit-files=<i>                          the unit test files of shard i, balanced by the
 *                                                                          measured seconds in scripts/ci-unit-weights.json
 *   node scripts/ci-pr-gate.mjs --unit-shard=<i> --report=<vitest json>   one unit shard: every test passed, none
 *                                                                          skipped; writes shard-<i>-files to the step outputs
 *   node scripts/ci-pr-gate.mjs --browser --report=<playwright json>      one browser run: passed, nothing skipped or flaky
 *   node scripts/ci-pr-gate.mjs --combine                                 the pr-gate check: every gate job passed and the
 *                                                                          unit shards together ran every unit test file
 */
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { playwrightEvidence, vitestEvidence } from "./acceptance-evidence.mjs";

export const UNIT_SHARDS = 4;
export const GATE_JOBS = ["static-checks", "unit", "browser-smoke"];

/** Every file Vitest includes (vitest.config.ts: tests/unit/**\/*.test.ts). */
export function unitTestFiles(root = ".") {
  const found = [];
  const walk = relative => {
    for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".test.ts")) found.push(path);
    }
  };
  walk("tests/unit");
  return found.sort();
}

/** Measured seconds of one unit file (a repository-relative path), or the default for a new or short file. */
export function unitFileSeconds(file, weights) {
  return weights.seconds?.[file] ?? weights.defaultSeconds;
}

/**
 * Unit files, longest measured first (ties by name). vitest.config.ts runs the suite in this order on every machine:
 * with no results cache, as on a fresh CI checkout, Vitest starts the largest files first, which put the 3.5-minute
 * long-career soak (a short file) last and left one worker idle while it ran
 * (docs/verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md).
 */
export function orderUnitFilesHeaviestFirst(files, weights) {
  return [...files].sort((a, b) => unitFileSeconds(b, weights) - unitFileSeconds(a, weights) || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Splits the unit files into UNIT_SHARDS groups of similar run time: longest file first, each into the group with the
 * least time so far (ties by name, so the split is the same on every runner). Vitest's own --shard splits by file
 * name and put 522 s in one shard and 128 s in another on the first gate run. startSeconds gives a group's other work
 * (the Windows browser legs, scripts/acceptance-scope.mjs, use the same split for the UI spec files); a unit shard has none.
 */
export function partitionUnitFiles(files, weights, shards = UNIT_SHARDS, startSeconds = []) {
  const seconds = file => unitFileSeconds(file, weights);
  const ordered = orderUnitFilesHeaviestFirst(files, weights);
  const groups = Array.from({ length: shards }, (_, index) => ({ seconds: startSeconds[index] ?? 0, files: [] }));
  for (const file of ordered) {
    const lightest = groups.reduce((best, group) => (group.seconds < best.seconds ? group : best));
    lightest.files.push(file);
    lightest.seconds += seconds(file);
  }
  return groups.map(group => ({ seconds: group.seconds, files: group.files.sort() }));
}

/** The unit files of shard <shard> (1-based), in name order: the same groups on every workflow that shards the suite. */
export function unitShardFiles(shard, weights, files = unitTestFiles(), shards = UNIT_SHARDS) {
  if (!Number.isSafeInteger(shard) || shard < 1 || shard > shards) throw new Error("CI_PR_GATE_SHARD");
  return partitionUnitFiles(files, weights, shards)[shard - 1].files;
}

/**
 * Compares the files a Vitest JSON report ran with the files a shard planned. Vitest's file filters match by substring,
 * so this is the check that a shard ran exactly its own files: none missing, none extra.
 */
export function compareShardFiles(report, planned, root = process.cwd()) {
  const ran = (Array.isArray(report?.testResults) ? report.testResults : [])
    .map(result => relative(root, String(result.name)).replace(/\\/g, "/")).sort();
  const want = [...planned].sort();
  return { ran, missing: want.filter(file => !ran.includes(file)), extra: ran.filter(file => !want.includes(file)) };
}

/** Fails unless every gate job succeeded and the shards' file counts add up to the whole unit suite. */
export function combinePrGate({ needs, shardOutputs, expectedFiles }) {
  const problems = [];
  for (const job of GATE_JOBS) {
    const result = needs?.[job]?.result;
    if (result !== "success") problems.push(`${job}: ${result ?? "missing"}`);
  }
  let files = 0;
  for (let shard = 1; shard <= UNIT_SHARDS; shard++) {
    const value = Number(shardOutputs?.[`shard-${shard}-files`]);
    if (!Number.isSafeInteger(value) || value < 1) problems.push(`unit shard ${shard}: no file count`);
    else files += value;
  }
  if (files !== expectedFiles) problems.push(`unit shards ran ${files} files, the suite has ${expectedFiles}`);
  return { status: problems.length ? "FAIL" : "PASS", unitFiles: files, expectedFiles, problems };
}

function argument(name) {
  return process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (argument("unit-files")) {
    const shard = Number(argument("unit-files"));
    if (!Number.isSafeInteger(shard) || shard < 1 || shard > UNIT_SHARDS) throw new Error("CI_PR_GATE_SHARD");
    const weights = JSON.parse(readFileSync(new URL("./ci-unit-weights.json", import.meta.url), "utf8"));
    const group = partitionUnitFiles(unitTestFiles(), weights)[shard - 1];
    console.error(`Unit shard ${shard}/${UNIT_SHARDS}: ${group.files.length} files, about ${group.seconds} s measured`);
    console.log(group.files.join(" "));
  } else if (argument("unit-shard")) {
    const shard = Number(argument("unit-shard"));
    const startedAt = Number(process.env.LCXXVI_CI_STARTED_AT);
    const evidence = vitestEvidence(JSON.parse(readFileSync(argument("report"), "utf8")), startedAt);
    console.log(`Unit shard ${shard}/${UNIT_SHARDS}: ${evidence.passed} tests passed in ${evidence.files} files, none skipped`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `shard-${shard}-files=${evidence.files}\n`);
  } else if (process.argv.includes("--browser")) {
    const evidence = playwrightEvidence(JSON.parse(readFileSync(argument("report"), "utf8")));
    console.log(`Browser run ${argument("report")}: ${evidence.passed} tests passed, none skipped or flaky`);
  } else if (process.argv.includes("--combine")) {
    const result = combinePrGate({
      needs: JSON.parse(process.env.LCXXVI_GATE_NEEDS ?? "{}"),
      shardOutputs: JSON.parse(process.env.LCXXVI_SHARD_OUTPUTS ?? "{}"),
      expectedFiles: unitTestFiles().length,
    });
    console.log(JSON.stringify(result, null, 2));
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## PR gate ${result.status}\n\nUnit files run: ${result.unitFiles} of ${result.expectedFiles}\n\n${result.problems.map(p => `- ${p}`).join("\n")}\n`);
    process.exitCode = result.status === "PASS" ? 0 : 1;
  } else {
    console.error("Usage: ci-pr-gate.mjs --unit-files=<i> | --unit-shard=<i> --report=<file> | --browser --report=<file> | --combine");
    process.exitCode = 2;
  }
}
