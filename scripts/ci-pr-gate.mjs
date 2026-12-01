/**
 * Evidence checks for the fast pull request gate (.github/workflows/pr-gate.yml, docs/VERIFICATION_GUIDE.md).
 *
 *   node scripts/ci-pr-gate.mjs --unit-shard=<i> --report=<vitest json>   one unit shard: every test passed, none
 *                                                                          skipped; writes shard-<i>-files to the step outputs
 *   node scripts/ci-pr-gate.mjs --browser --report=<playwright json>      one browser run: passed, nothing skipped or flaky
 *   node scripts/ci-pr-gate.mjs --combine                                 the pr-gate check: every gate job passed and the
 *                                                                          unit shards together ran every unit test file
 */
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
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
  if (argument("unit-shard")) {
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
    console.error("Usage: ci-pr-gate.mjs --unit-shard=<i> --report=<file> | --browser --report=<file> | --combine");
    process.exitCode = 2;
  }
}
