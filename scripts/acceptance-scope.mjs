/**
 * Splits the owner acceptance plan into legs that hosted Windows CI runs in parallel
 * (docs/verification-pass07a/WINDOWS_CI_SPLIT_2026-11-26.md). The default scope, "all", is the unchanged single run used
 * on the owner's PC. A split scope never adds, drops or loosens a check: every step of "all" belongs to at least one leg,
 * the browser suites run with Playwright's own --project filter, and an unknown step stops the run until it is assigned.
 * Since owner decision 70 (7 December 2026; docs/pavilion/ci/CI_SPLIT_UNIT_GATES.md) the unit step runs in UNIT_SHARDS
 * legs, unit-1 to unit-N, each on the same file group as pr-gate's unit shards and under the unit step's own time limit.
 * Each browser's match-ui step runs in UI_SHARDS legs, <browser>-1 to <browser>-N, each on whole spec files and under
 * the step's own time limit; the browser's last leg also runs its later suites (docs/pavilion/ci/CI_SPLIT_BROWSER_LEGS.md).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { UNIT_SHARDS, partitionUnitFiles, unitShardFiles } from "./ci-pr-gate.mjs";

export const BROWSERS = ["chromium", "firefox"];
export const UNIT_SCOPES = Array.from({ length: UNIT_SHARDS }, (_, index) => `unit-${index + 1}`);
export const UI_SHARDS = 2;
/** The legs of each browser, in shard order: both browsers' leg <i> runs the same spec files. */
export const BROWSER_LEGS = Object.fromEntries(BROWSERS.map(browser => [browser, Array.from({ length: UI_SHARDS }, (_, index) => `${browser}-${index + 1}`)]));
export const BROWSER_SCOPES = BROWSERS.flatMap(browser => BROWSER_LEGS[browser]);
export const SPLIT_SCOPES = ["core", ...UNIT_SCOPES, ...BROWSER_SCOPES];
export const ACCEPTANCE_SCOPES = ["all", ...SPLIT_SCOPES];

/** Steps that are not browser suites: they run once, in the core leg. */
const CORE_ONLY = new Set(["schemas-check", "typecheck", "lint", "fixtures-engine", "frozen-world", "persistence-m4"]);
/** The unit suite: each unit leg runs its own shard of it. */
const UNIT_STEP = "unit";
/** Builds that the later browser suites serve: they run in the same leg as those suites. */
const BROWSER_PREREQUISITES = new Set(["research-browser-build", "performance-build"]);
/** The UI suite: each of a browser's legs runs its own shard of the spec files. */
export const UI_STEP = "match-ui";
/** Playwright suites with one project per browser: all but match-ui run whole, in the browser's last leg. */
export const BROWSER_SUITES = new Set([UI_STEP, "career", "research-browser", "performance-observations"]);
/** Steps every leg runs: installing dependencies, and the production build the preview servers and the EXE serve. */
const EVERY_LEG = new Set(["installation", "build"]);

export function parseAcceptanceArguments(argv) {
  const known = new Set(["--plan", "--skip-install", "--owner-pc"]);
  const flags = new Set();
  let scope = null;
  for (const argument of argv) {
    const match = /^--scope=(.*)$/.exec(argument);
    if (match) {
      if (scope !== null || !ACCEPTANCE_SCOPES.includes(match[1])) throw new Error("UNKNOWN_OR_DUPLICATE_ACCEPTANCE_ARGUMENT");
      scope = match[1];
    } else if (known.has(argument) && !flags.has(argument)) flags.add(argument);
    else throw new Error("UNKNOWN_OR_DUPLICATE_ACCEPTANCE_ARGUMENT");
  }
  scope ??= "all";
  // The owner-PC gate is established only by one complete run.
  if (scope !== "all" && flags.has("--owner-pc")) throw new Error("OWNER_PC_REQUIRES_FULL_SCOPE");
  return { flags, scope };
}

/** The unit files of one unit leg (unit-<i>), split by the measured seconds in scripts/ci-unit-weights.json. */
export function unitScopeFiles(scope) {
  const index = UNIT_SCOPES.indexOf(scope);
  if (index < 0) throw new Error(`NOT_A_UNIT_SCOPE:${scope}`);
  return unitShardFiles(index + 1, JSON.parse(readFileSync(new URL("./ci-unit-weights.json", import.meta.url), "utf8")));
}

/** The browser of a browser leg, or null for any other scope. */
export function scopeBrowser(scope) {
  return BROWSERS.find(browser => BROWSER_LEGS[browser].includes(scope)) ?? null;
}

/** Whether a scope is its browser's last leg, which also runs the suites after match-ui. */
export function runsLaterSuites(scope) {
  return BROWSERS.some(browser => BROWSER_LEGS[browser].at(-1) === scope);
}

/** Every file playwright.ui.config.ts runs: Playwright's default test file names under its testDir, this repository's tests/ui. */
export function uiSpecFiles(root = fileURLToPath(new URL("..", import.meta.url))) {
  const found = [];
  const walk = relative => {
    for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (/\.(spec|test)\.[cm]?[jt]sx?$/.test(entry.name)) found.push(path);
    }
  };
  walk("tests/ui");
  return found.sort();
}

/**
 * Splits the UI spec files into the browser legs by the measured seconds in scripts/ci-ui-weights.json, as the unit files
 * are split. The last leg starts with the time of the suites it runs after match-ui. A file with no weight counts as
 * defaultSeconds, so a new spec file is always in exactly one leg.
 */
export function partitionUiFiles(files, weights, shards = UI_SHARDS) {
  return partitionUnitFiles(files, weights, shards, Array.from({ length: shards }, (_, index) => (index === shards - 1 ? weights.laterSuitesSeconds : 0)));
}

/** The UI spec files of one browser leg. */
export function uiScopeFiles(scope) {
  const browser = scopeBrowser(scope);
  if (!browser) throw new Error(`NOT_A_BROWSER_SCOPE:${scope}`);
  const weights = JSON.parse(readFileSync(new URL("./ci-ui-weights.json", import.meta.url), "utf8"));
  return partitionUiFiles(uiSpecFiles(), weights)[BROWSER_LEGS[browser].indexOf(scope)].files;
}

/** The spec files a Playwright JSON report of the UI suite ran at least one test of, each once, in name order. */
export function reportSpecFiles(report) {
  const ran = new Set();
  const walk = suite => {
    for (const spec of suite.specs ?? [])
      if ((spec.tests ?? []).some(test => (test.results ?? []).length > 0)) ran.add(`tests/ui/${String(spec.file).replace(/\\/g, "/")}`);
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of Array.isArray(report?.suites) ? report.suites : []) walk(suite);
  return [...ran].sort();
}

/** Compares a list of files that ran with the files that should have run, once each. */
export function compareFileLists(ran, expected) {
  return { missing: expected.filter(file => !ran.includes(file)), unknown: [...new Set(ran.filter(file => !expected.includes(file)))].sort(),
    duplicated: [...new Set(ran.filter((file, index) => ran.indexOf(file) !== index))].sort() };
}

/** The files a unit or browser leg runs its sharded step on, or null for a leg without one. */
function scopeFiles(scope) {
  return UNIT_SCOPES.includes(scope) ? unitScopeFiles(scope) : BROWSER_SCOPES.includes(scope) ? uiScopeFiles(scope) : null;
}

/**
 * Returns the steps one scope runs, in the original order. A unit leg's unit step and a browser leg's match-ui step get
 * their shard's files appended as Vitest or Playwright file filters and keep them as shardFiles, so the run can check it
 * ran exactly those files.
 */
export function scopeSteps(steps, scope, files = scopeFiles(scope)) {
  if (!ACCEPTANCE_SCOPES.includes(scope)) throw new Error(`UNKNOWN_ACCEPTANCE_SCOPE:${scope}`);
  if (scope === "all") return steps;
  const browser = scopeBrowser(scope), laterSuites = runsLaterSuites(scope);
  const unitLeg = UNIT_SCOPES.includes(scope);
  if (unitLeg && (!Array.isArray(files) || files.length === 0)) throw new Error(`ACCEPTANCE_UNIT_FILES:${scope}`);
  if (browser && (!Array.isArray(files) || files.length === 0)) throw new Error(`ACCEPTANCE_UI_FILES:${scope}`);
  const selected = [];
  for (const step of steps) {
    if (unitLeg) {
      // A unit leg installs, builds (the tests read the compiled packages, as in pr-gate's unit shards) and runs its shard.
      if (EVERY_LEG.has(step.name)) selected.push(step);
      else if (step.name === UNIT_STEP) selected.push({ ...step, args: [...step.args, ...files], shardFiles: [...files] });
      else if (!CORE_ONLY.has(step.name) && !BROWSER_PREREQUISITES.has(step.name) && !BROWSER_SUITES.has(step.name) && step.name !== "browser-installation")
        throw new Error(`UNASSIGNED_ACCEPTANCE_STEP:${step.name}`);
      continue;
    }
    if (step.name === UNIT_STEP) continue;
    if (step.name === "browser-installation") {
      if (!BROWSERS.every(name => step.args.includes(name))) throw new Error("ACCEPTANCE_BROWSER_INSTALLATION_SHAPE");
      // The core leg's persistence suite runs in Chromium only.
      const wanted = browser ?? "chromium";
      selected.push({ ...step, args: step.args.filter(arg => !BROWSERS.includes(arg) || arg === wanted) });
    } else if (EVERY_LEG.has(step.name)) selected.push(step);
    else if (CORE_ONLY.has(step.name)) { if (!browser) selected.push(step); }
    else if (BROWSER_PREREQUISITES.has(step.name)) { if (laterSuites) selected.push(step); }
    else if (BROWSER_SUITES.has(step.name)) {
      if (!browser) continue;
      if (step.args.some(arg => arg.startsWith("--project"))) throw new Error(`ACCEPTANCE_PROJECT_ALREADY_SET:${step.name}`);
      const args = [...step.args, `--project=${browser}`];
      if (step.name === UI_STEP) selected.push({ ...step, args: [...args, ...files], shardFiles: [...files] });
      else if (laterSuites) selected.push({ ...step, args });
    } else throw new Error(`UNASSIGNED_ACCEPTANCE_STEP:${step.name}`);
  }
  return selected;
}
