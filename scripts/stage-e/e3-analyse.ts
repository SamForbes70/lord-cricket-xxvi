/**
 * Stage E research slice E3: the compact measurement summary (docs/pavilion/stage-e/e3-analysis.json) and its Markdown
 * tables for E3_RED_BALL_ROUND_3.md (Part A, A6 to A9). Run only after the V3 choice is committed.
 *
 * RESEARCH ONLY and read-only. Inputs: the real train and validation record files (kept outside the repository; the
 * holdout is refused by e1-analyse.ts `assertNoHoldout`) and game record files. The output holds derived aggregates
 * only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-e/e3-analyse.ts analyse --real-train <f> --real-validation <f> [--game <label>=<records.json>[@<firstN>]]... --out <out.json>
 *   node --import tsx scripts/stage-e/e3-analyse.ts report <analysis.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { captainMetrics, captainObjective, V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { bootstrapMetrics, compareMetrics, HEADLINE_METRICS, rareEvents, round, type Metrics } from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";

/** Captain measures reported beside the headline metrics (A7). */
export const CAPTAIN_MEASURES = [
  "result.draw.rate", "followOn.available.rate", "followOn.enforcedGivenAvailable", "followOn.enforced.rate",
  "inn1.declared.rate", "inn1.declared.runs.mean", "inn3.declared.rate", "inn1.600plus.rate", "inn1.runs.mean",
  "chase.rate", "chase.target.mean", "chase.win.rate", "chase.draw.rate", "result.inningsWin.rate",
  "chase.under150.share", "chase.150to249.share", "chase.250to349.share", "chase.350plus.share",
  "chase.under150.win", "chase.150to249.win", "chase.250to349.win", "chase.350plus.win",
  "chase.under150.draw", "chase.150to249.draw", "chase.250to349.draw", "chase.350plus.draw",
  "target350.perMatch.rate", "chase350.perMatch.rate", "match.overs.mean", "inn3.overs.mean",
  "teams.points.trueSd", "teams.runsPerWicketScored.trueSd", "teams.runsPerWicketConceded.trueSd",
] as const;
/** The seven measures of the readiness test (A8), with the interval each is judged by. */
export const READINESS = [
  ["result.draw.rate", "bootstrap"], ["followOn.enforcedGivenAvailable", "wilson:followOn.enforcedGivenAvailable"],
  ["inn1.declared.rate", "bootstrap"], ["inn1.600plus.rate", "wilson:inn1.600plus"], ["chase.target.mean", "bootstrap"],
  ["chase.win.rate", "bootstrap"], ["result.inningsWin.rate", "bootstrap"],
] as const;

const KEYS = [...new Set<string>([...HEADLINE_METRICS, ...CAPTAIN_MEASURES])];
const pick = (m: Metrics) => Object.fromEntries(KEYS.map((k) => [k, Number.isFinite(m[k]) ? round(m[k]!, 4) : null]));
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

type Rare = Record<string, { label: string; events: number; base: number; rate: number | null; wilson95: [number, number] | null }>;
type RealOut = { matches: number; metrics: Record<string, number | null>; interval95: Record<string, [number | null, number | null]>; rareEvents: Rare };

export function analyseE3(real: { train: RecordFile; validation: RecordFile }, games: Record<string, RecordFile>, reps: number) {
  const realM: Record<string, Metrics> = {};
  const realOut: Record<string, RealOut> = {};
  for (const [split, file] of Object.entries(real)) {
    realM[split] = captainMetrics(file.records);
    const b = reps > 0 ? bootstrapMetrics(file.records, reps, 20261204) : {};
    realOut[split] = {
      matches: file.records.length, metrics: pick(realM[split]!),
      interval95: Object.fromEntries(KEYS.filter((k) => b[k]).map((k) => [k, [fin(b[k]![0]), fin(b[k]![3])]])),
      rareEvents: rareEvents(file.records) as Rare,
    };
  }
  const arms: Record<string, unknown> = {};
  for (const [label, file] of Object.entries(games)) {
    const m = captainMetrics(file.records);
    const ev = rareEvents(file.records);
    const bySplit = Object.fromEntries(Object.entries(realM).map(([split, rm]) => {
      const rows = compareMetrics(rm, m, HEADLINE_METRICS);
      const cap = compareMetrics(rm, m, CAPTAIN_MEASURES);
      return [split, {
        within: rows.filter((r) => r.withinTolerance === true).length, of: rows.filter((r) => r.withinTolerance !== null).length,
        misses: rows.filter((r) => r.withinTolerance !== true).map((r) => [r.id, r.gapPct]),
        captainGaps: Object.fromEntries(cap.map((r) => [r.id, r.gapPct])),
        Jcap: captainObjective(rm, m).J,
      }];
    }));
    const t = realOut.train!;
    const readiness = READINESS.map(([id, how]) => {
      const v = m[id]!;
      const iv = how === "bootstrap" ? t.interval95[id]! : t.rareEvents[how.slice(7)]!.wilson95!;
      return { id, game: round(v, 4), interval: iv, inside: iv[0] !== null && iv[1] !== null && v >= iv[0] && v <= iv[1] };
    });
    arms[label] = {
      model: file.model, driver: file.driver, matches: file.records.length, repeats: file.repeats, metrics: pick(m), rareEvents: ev,
      gaps: bySplit, readiness: { inside: readiness.filter((r) => r.inside).length, of: readiness.length, rows: readiness },
    };
  }
  return { real: realOut, arms };
}
function fin(v: number | undefined): number | null {
  return v !== undefined && Number.isFinite(v) ? round(v, 4) : null;
}

type Analysis = { headlineMetrics: string[]; real: { train: RealOut; validation: RealOut }; arms: Record<string, unknown> };
type Arm = { matches: number; metrics: Record<string, number | null>; rareEvents: Record<string, { events: number; base: number; rate: number | null; wilson95: [number, number] | null }>;
  gaps: Record<string, { within: number; of: number; misses: [string, number | null][]; captainGaps: Record<string, number | null>; Jcap: number }>;
  readiness: { inside: number; of: number; rows: { id: string; game: number; interval: [number, number]; inside: boolean }[] } };

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "n/a" : `${(100 * v).toFixed(1)}%`);
const num = (v: number | null | undefined) => (v === null || v === undefined ? "n/a" : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2));
const gap = (v: number | null | undefined) => (v === null || v === undefined ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`);

/** Markdown tables for the page: captain measures, rare events, readiness, team spread and every miss. */
export function reportE3(a: Analysis, labels: string[]): string {
  const out: string[] = [];
  const t = a.real.train, v = a.real.validation;
  const arm = (l: string) => a.arms[l] as unknown as Arm;
  const isRate = (id: string) => /rate|share|GivenAvailable|\.win$|\.draw$/.test(id);
  const f = (id: string, x: number | null | undefined) => (isRate(id) ? pct(x) : num(x));
  out.push(`| Measure | Real train (95%) | Real validation | ${labels.join(" | ")} |`, `| --- | --- | --- | ${labels.map(() => "---").join(" | ")} |`);
  for (const id of CAPTAIN_MEASURES) {
    const iv = t.interval95[id];
    out.push(`| ${id} | ${f(id, t.metrics[id])}${iv ? ` (${f(id, iv[0])} to ${f(id, iv[1])})` : ""} | ${f(id, v.metrics[id])} | ${labels.map((l) => `${f(id, arm(l).metrics[id])} (${gap(arm(l).gaps.train!.captainGaps[id])})`).join(" | ")} |`);
  }
  out.push(`| J_cap, train / validation | | | ${labels.map((l) => `${arm(l).gaps.train!.Jcap} / ${arm(l).gaps.validation!.Jcap}`).join(" | ")} |`);
  out.push(`| Headline metrics within ±5%, train / validation | | | ${labels.map((l) => `${arm(l).gaps.train!.within} / ${arm(l).gaps.validation!.within} of 60`).join(" | ")} |`);
  out.push(`| Readiness measures inside the real train interval (A8) | | | ${labels.map((l) => `${arm(l).readiness.inside} of 7`).join(" | ")} |`);
  out.push("", "Rare events (events / base, rate, Wilson 95%):", "", `| Event | Real train | Real validation | ${labels.join(" | ")} |`, `| --- | --- | --- | ${labels.map(() => "---").join(" | ")} |`);
  const cell = (e: { events: number; base: number; rate: number | null; wilson95: [number, number] | null }) =>
    `${e.events} / ${e.base}, ${pct(e.rate)}${e.wilson95 ? ` (${(100 * e.wilson95[0]).toFixed(1)} to ${(100 * e.wilson95[1]).toFixed(1)})` : ""}`;
  for (const [id, e] of Object.entries(t.rareEvents)) out.push(`| ${e.label} | ${cell(e)} | ${cell(v.rareEvents[id]!)} | ${labels.map((l) => cell(arm(l).rareEvents[id]!)).join(" | ")} |`);
  for (const l of labels) {
    out.push("", `**${l}, readiness (A8):** ${arm(l).readiness.rows.map((r) => `${r.id} ${f(r.id, r.game)} (${f(r.id, r.interval[0])} to ${f(r.id, r.interval[1])}) ${r.inside ? "inside" : "outside"}`).join("; ")}.`);
    for (const split of ["train", "validation"] as const) {
      const g = arm(l).gaps[split]!;
      out.push("", `**${l}, outside ±5% of ${split} (${g.misses.length}):** ${g.misses.map(([id, x]) => `${id} ${x === null ? "(n/a)" : gap(x)}`).join("; ")}.`);
    }
  }
  return out.join("\n");
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.some((x) => x.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E3 research never reads the holdout");
  if (argv[0] === "report") {
    const a = JSON.parse(readFileSync(argv[1]!, "utf8")) as Analysis;
    console.log(reportE3(a, argv[2] ? argv[2].split(",") : Object.keys(a.arms)));
    return;
  }
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out");
  if (argv[0] !== "analyse" || !train || !validation || !out) throw new Error("usage: e3-analyse.ts analyse --real-train <f> --real-validation <f> [--game label=f[@n]]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((x, i) => {
    if (x !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("="), at = spec.lastIndexOf("@");
    const path = at > eq ? spec.slice(eq + 1, at) : spec.slice(eq + 1);
    const file = load(path);
    if (at > eq) {
      const n = Number(spec.slice(at + 1));
      file.records = file.records.slice(0, n);
      file.repeats = [file.repeats?.[0] ?? 0, (file.repeats?.[0] ?? 0) + n / 100 - 1];
    }
    games[spec.slice(0, eq)] = file;
  });
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  writeFileSync(out, JSON.stringify({
    version: "LC_E3_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    tolerance: "relative gap game / real - 1 within +/-5%",
    objectiveTerms: V3_OBJECTIVE_TERMS,
    headlineMetrics: HEADLINE_METRICS,
    ...analyseE3(real, games, 200),
  }) + "\n");
}

if (process.argv[1] && /e3-analyse\.ts$/.test(process.argv[1])) main();
