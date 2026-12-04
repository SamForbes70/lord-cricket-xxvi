/**
 * Stage E research slice E1: print the gap and rare-event tables of an e1-analyse.ts output as Markdown, for the E1
 * page. RESEARCH ONLY and read-only.
 *
 *   node --import tsx scripts/stage-e/e1-report.ts <analysis.json> <label>[,<label>...]
 */
import { readFileSync } from "node:fs";

type Row = { id: string; real: number | null; game: number | null; gapPct: number | null; withinTolerance: boolean | null };
type Game = { model: string; driver: string; matches: number; metrics: Record<string, number | null>;
  rareEvents: Record<string, { events: number; base: number; rate: number | null; wilson95: [number, number] | null }>;
  gaps: Record<string, { within: number; of: number; rows: Row[] }> };
type Real = { matches: number; metrics: Record<string, number | null>; bootstrap: { values: Record<string, (number | null)[]> } | null;
  rareEvents: Record<string, { label: string; events: number; base: number; rate: number | null; wilson95: [number, number] | null }> };
type Analysis = { headlineMetrics: string[]; real: { train: Real; validation: Real }; games: Record<string, Game> };

const fmt = (v: number | null | undefined, d = 3) => (v === null || v === undefined ? "n/a" : Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(d));
const gap = (r: Row | undefined) => (r?.gapPct === null || r?.gapPct === undefined ? "n/a" : `${r.gapPct > 0 ? "+" : ""}${r.gapPct.toFixed(1)}%${r.withinTolerance ? " **in**" : ""}`);

export function report(a: Analysis, labels: string[]): string {
  const out: string[] = [];
  const t = a.real.train, v = a.real.validation;
  out.push(`| Metric | Real train (95%) | Real validation | ${labels.map((l) => `${l}: game | vs train | vs validation`).join(" | ")} |`);
  out.push(`| --- | --- | --- | ${labels.map(() => "---: | --- | ---").join(" | ")} |`);
  for (const id of a.headlineMetrics) {
    const ci = t.bootstrap?.values[id];
    const cells = labels.map((l) => {
      const g = a.games[l]!;
      return `${fmt(g.metrics[id])} | ${gap(g.gaps.train!.rows.find((r) => r.id === id))} | ${gap(g.gaps.validation!.rows.find((r) => r.id === id))}`;
    });
    out.push(`| ${id} | ${fmt(t.metrics[id])} (${fmt(ci?.[0])} to ${fmt(ci?.[3])}) | ${fmt(v.metrics[id])} | ${cells.join(" | ")} |`);
  }
  out.push("", `| Within ±5% | | | ${labels.map((l) => `${a.games[l]!.gaps.train!.within} of ${a.games[l]!.gaps.train!.of} | (train) | ${a.games[l]!.gaps.validation!.within} of ${a.games[l]!.gaps.validation!.of} (validation)`).join(" | ")} |`);
  out.push("", "Rare events (events / base, rate, Wilson 95%):", "");
  out.push(`| Event | Real train | Real validation | ${labels.join(" | ")} | ${labels.map((l) => `${l} inside real train interval`).join(" | ")} |`);
  out.push(`| --- | --- | --- | ${labels.map(() => "---").join(" | ")} | ${labels.map(() => "---").join(" | ")} |`);
  const cell = (e: { events: number; base: number; rate: number | null; wilson95: [number, number] | null }) =>
    `${e.events} / ${e.base}, ${e.rate === null ? "n/a" : (100 * e.rate).toFixed(1) + "%"} (${e.wilson95 ? `${(100 * e.wilson95[0]).toFixed(1)} to ${(100 * e.wilson95[1]).toFixed(1)}` : "n/a"})`;
  for (const [id, e] of Object.entries(t.rareEvents)) {
    const inside = labels.map((l) => {
      const g = a.games[l]!.rareEvents[id]!;
      if (g.rate === null || !e.wilson95) return "n/a";
      return g.rate >= e.wilson95[0] && g.rate <= e.wilson95[1] ? "yes" : "no";
    });
    out.push(`| ${e.label} | ${cell(e)} | ${cell(v.rareEvents[id]!)} | ${labels.map((l) => cell(a.games[l]!.rareEvents[id]!)).join(" | ")} | ${inside.join(" | ")} |`);
  }
  for (const l of labels) {
    for (const split of ["train", "validation"] as const) {
      const misses = a.games[l]!.gaps[split]!.rows.filter((r) => r.withinTolerance !== true);
      out.push("", `**${l}, outside ±5% of ${split} (${misses.length}):** ${misses.map((r) => `${r.id} ${r.gapPct === null ? "(n/a)" : `${r.gapPct > 0 ? "+" : ""}${r.gapPct.toFixed(1)}%`}`).join("; ")}.`);
    }
  }
  return out.join("\n");
}

if (process.argv[1] && /e1-report\.ts$/.test(process.argv[1])) {
  const [file, labels] = process.argv.slice(2);
  if (!file || !labels) throw new Error("usage: e1-report.ts <analysis.json> <label>[,<label>...]");
  console.log(report(JSON.parse(readFileSync(file, "utf8")) as Analysis, labels.split(",")));
}
