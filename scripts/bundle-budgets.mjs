/**
 * Production bundle budgets (docs/PERFORMANCE_BUDGETS.md, "Bundle and first-load budgets").
 *
 * Measures the production web build in apps/web/dist and compares it with the committed budgets in
 * docs/BUNDLE_BUDGETS.json. Run `npm run build` first, then:
 *
 *   npm run budgets:check                 compare the build with the budgets; exit 1 on any breach
 *   node scripts/bundle-budgets.mjs --measure   print the measurement only
 *   node scripts/bundle-budgets.mjs --update    rewrite the baseline and every budget from this build
 *
 * `--update` is for a deliberate raise: the pull request that runs it must say why the build grew.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

export const BUDGET_VERSION = "LC_BUNDLE_BUDGETS_V1";
export const DEFAULT_DIST = "apps/web/dist";
export const DEFAULT_BUDGET_FILE = "docs/BUNDLE_BUDGETS.json";
export const HEADROOM = 0.1;

/** Files that compress poorly or not at all: only their raw size is budgeted. */
const COMPRESSIBLE = /\.(js|mjs|css|html|json|svg)$/;

/**
 * Removes Vite's eight-character content hash, so a budget survives a rebuild:
 * `assets/main-DNAyIXgh.js` becomes `assets/main.js`. Only files under `assets/` carry a hash. It is always the last
 * eight characters before the extension, and may itself contain `-` or `_`.
 */
export function stableName(path) {
  const match = /^(assets\/.*)-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)$/.exec(path);
  return match ? match[1] + match[2] : path;
}

/** The kind of file, which decides the group totals it counts towards. */
export function kindOf(name) {
  if (/\.worker\.js$/.test(name)) return "worker";
  if (/\.js$/.test(name)) return "script";
  if (/\.css$/.test(name)) return "style";
  if (/\.(woff2?|ttf|otf)$/.test(name)) return "font";
  if (/\.(webp|png|jpe?g|gif|svg|ico)$/.test(name)) return "image";
  if (/\.html$/.test(name)) return "html";
  return "other";
}

function listFiles(dir, root = dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...listFiles(full, root));
    else found.push(relative(root, full).replace(/\\/g, "/"));
  }
  return found.sort();
}

/**
 * Measures a built distribution: raw and gzip bytes for each file under a stable name, group totals, and the offline
 * copy the service worker precaches (offline-manifest.json plus every asset it lists).
 */
export function measureDist(dist = DEFAULT_DIST) {
  const files = {};
  for (const path of listFiles(dist)) {
    const bytes = readFileSync(join(dist, path));
    const name = stableName(path);
    if (files[name]) throw new Error(`Two built files share the stable name ${name}; give one of them a distinct chunk name.`);
    files[name] = {
      file: path,
      raw: bytes.length,
      ...(COMPRESSIBLE.test(path) ? { gzip: gzipSync(bytes, { level: 9 }).length } : {}),
    };
  }
  const totals = {};
  const add = (key, entry) => {
    const total = (totals[key] ??= { raw: 0, gzip: 0, files: 0 });
    total.raw += entry.raw;
    total.gzip += entry.gzip ?? entry.raw;
    total.files += 1;
  };
  for (const [name, entry] of Object.entries(files)) add(`total:${kindOf(name)}`, entry);
  const manifest = JSON.parse(readFileSync(join(dist, "offline-manifest.json"), "utf8"));
  const precache = ["/offline-manifest.json", ...manifest.assets];
  for (const url of precache) {
    const path = url === "/" ? "index.html" : url.replace(/^\//, "");
    const entry = files[stableName(path)];
    if (!entry) throw new Error(`The offline manifest lists ${url}, which is not in ${dist}.`);
    add("total:precache", entry);
  }
  return { files, totals };
}

/** Flattens a measurement into the budgeted metrics: `<name> raw`, `<name> gzip`, `<group> files`. */
export function metricsOf(measurement) {
  const metrics = {};
  for (const [name, entry] of Object.entries(measurement.files)) {
    metrics[`${name} raw`] = entry.raw;
    if (entry.gzip !== undefined) metrics[`${name} gzip`] = entry.gzip;
  }
  for (const [name, total] of Object.entries(measurement.totals)) {
    metrics[`${name} raw`] = total.raw;
    metrics[`${name} gzip`] = total.gzip;
    metrics[`${name} files`] = total.files;
  }
  return metrics;
}

/**
 * A budget about ten per cent above the measured value, rounded up to a readable step: one file for counts, then
 * 100 bytes under 10 kB, 1 kB under 100 kB, 5 kB under 1 MB and 10 kB above.
 */
export function budgetFor(metric, value) {
  if (metric.endsWith(" files")) return value + Math.max(1, Math.ceil(value * HEADROOM));
  const target = value * (1 + HEADROOM);
  const step = target < 10_000 ? 100 : target < 100_000 ? 1_000 : target < 1_000_000 ? 5_000 : 10_000;
  return Math.ceil(target / step) * step;
}

/**
 * Compares measured metrics with budgets. Every measured metric needs a budget, and every budget needs a measured
 * metric, so a new or renamed chunk is caught as well as a larger one.
 */
export function compareBudgets(metrics, budgets) {
  const failures = [];
  const rows = [];
  for (const [metric, value] of Object.entries(metrics)) {
    const budget = budgets[metric];
    if (budget === undefined) {
      failures.push(`${metric}: measured ${value} with no budget. A new or renamed file needs a budget in ${DEFAULT_BUDGET_FILE}.`);
      continue;
    }
    rows.push({ metric, value, budget, ok: value <= budget });
    if (value > budget) {
      const unit = metric.endsWith(" files") ? " files" : " bytes";
      const over = (((value - budget) / budget) * 100).toFixed(1);
      failures.push(`${metric}: measured ${value}${unit}, budget ${budget}${unit} (${over}% over).`);
    }
  }
  for (const metric of Object.keys(budgets)) {
    if (!(metric in metrics)) failures.push(`${metric}: budgeted but not in the build. Remove or rename the budget in ${DEFAULT_BUDGET_FILE}.`);
  }
  return { ok: failures.length === 0, failures, rows };
}

/** Builds the committed budget file from a measurement. */
export function budgetFileFrom(measurement, { revision, measuredOn, firstLoad }) {
  const metrics = metricsOf(measurement);
  const budgets = {};
  for (const [metric, value] of Object.entries(metrics)) budgets[metric] = budgetFor(metric, value);
  return {
    version: BUDGET_VERSION,
    purpose: "Production bundle and first-load budgets, about 10 per cent above the measured baseline. See docs/PERFORMANCE_BUDGETS.md.",
    measuredOn,
    revision,
    command: "npm run build && npm run budgets:check",
    baseline: metrics,
    budgets,
    ...(firstLoad ? { firstLoad } : {}),
  };
}

function gitRevision() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

function main(argv) {
  const dist = argv.find(a => a.startsWith("--dist="))?.slice(7) ?? DEFAULT_DIST;
  const budgetFile = argv.find(a => a.startsWith("--budgets="))?.slice(10) ?? DEFAULT_BUDGET_FILE;
  const measurement = measureDist(dist);
  const metrics = metricsOf(measurement);
  if (argv.includes("--measure")) {
    console.log(JSON.stringify(metrics, null, 2));
    return 0;
  }
  if (argv.includes("--update")) {
    let firstLoad;
    try {
      firstLoad = JSON.parse(readFileSync(budgetFile, "utf8")).firstLoad;
    } catch {
      firstLoad = undefined;
    }
    const file = budgetFileFrom(measurement, {
      revision: gitRevision(),
      measuredOn: new Date().toISOString().slice(0, 10),
      firstLoad,
    });
    writeFileSync(budgetFile, JSON.stringify(file, null, 2) + "\n");
    console.log(`Wrote ${Object.keys(file.budgets).length} budgets to ${budgetFile}. Say why in the pull request.`);
    return 0;
  }
  const committed = JSON.parse(readFileSync(budgetFile, "utf8"));
  if (committed.version !== BUDGET_VERSION) throw new Error(`${budgetFile} is ${committed.version}, expected ${BUDGET_VERSION}.`);
  const result = compareBudgets(metrics, committed.budgets);
  if (result.ok) {
    console.log(`Bundle budgets PASS: ${result.rows.length} metrics within budget (baseline ${committed.revision.slice(0, 7)}, ${committed.measuredOn}).`);
    return 0;
  }
  console.error(`Bundle budgets FAIL: ${result.failures.length} problem(s) against ${budgetFile}:`);
  for (const failure of result.failures) console.error(`  ${failure}`);
  console.error("If the growth is deliberate, run `node scripts/bundle-budgets.mjs --update` and give the reason in the pull request.");
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
