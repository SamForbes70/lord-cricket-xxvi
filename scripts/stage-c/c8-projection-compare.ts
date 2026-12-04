/**
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): the likely T20 total and the chase win chance
 * at fixed states, read from the synthetic-alpha-01 table (T20_EXPECTATION_TABLE, what every match showed before C8)
 * and from the calibrated-t20-03 table (T20_EXPECTATION_TABLE_CALIBRATED_T20_03, what a calibrated match shows now).
 *
 * The states are the same for both tables, so the difference is the model's alone. At the start of an over the
 * likely total is the score plus a cell mean, so it also reports that cell's n and a 95% interval for its mean (normal
 * approximation, mean plus or minus 1.96 standard deviations over the square root of n; the table stores the
 * population standard deviation). The win chance method gives no interval. Pure reading of committed tables: no
 * match is played.
 *
 *   node --import tsx scripts/stage-c/c8-projection-compare.ts [output.json] [--captain]
 *
 * Stage C slice C8B (same record, section 10): `--captain` adds a third column, "calibrated-t20-03-captain", read from
 * T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN (first innings under the live computer captain), and names the output
 * LC_C8B_PROJECTION_COMPARE_V1. Without it the output is unchanged.
 *
 * calibrated-t20-04 release (ADR 048; docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md, section 5): `--c04` reads
 * the calibrated-t20-03 tables and calibrated-t20-04's two (T20_EXPECTATION_TABLE_CALIBRATED_T20_04 and its captain
 * table) at the same states and names the output LC_C6_T2004_PROJECTION_COMPARE_V1. Without it the output is unchanged.
 */
import { writeFileSync } from "node:fs";
import {
  likelyT20Total, t20ChaseWinChance, t20ChaseWinChanceRaw, T20_EXPECTATION_TABLE, T20_EXPECTATION_TABLE_CALIBRATED_T20_03,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN, T20_EXPECTATION_TABLE_CALIBRATED_T20_04, T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN,
  type T20ExpectationTable,
} from "@lcxxvi/projections";

const C04 = process.argv.includes("--c04");
const CAPTAIN = process.argv.includes("--captain");
const TABLES: [string, T20ExpectationTable][] = C04 ? [
  ["calibrated-t20-03", T20_EXPECTATION_TABLE_CALIBRATED_T20_03], ["calibrated-t20-03-captain", T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN],
  ["calibrated-t20-04", T20_EXPECTATION_TABLE_CALIBRATED_T20_04], ["calibrated-t20-04-captain", T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN],
] : [
  ["synthetic-alpha-01", T20_EXPECTATION_TABLE], ["calibrated-t20-03", T20_EXPECTATION_TABLE_CALIBRATED_T20_03],
  ...(CAPTAIN ? [["calibrated-t20-03-captain", T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN] as [string, T20ExpectationTable]] : []),
];
const band = (wickets: number) => (wickets >= 6 ? 3 : Math.floor(wickets / 2));
const round1 = (x: number) => Math.round(x * 10) / 10;

/** First-innings states (runs, wickets, legal balls), each at the start of an over. */
const FIRST_INNINGS: [number, number, number][] = [[0, 0, 0], [12, 0, 12], [45, 1, 36], [80, 3, 60], [115, 4, 90], [140, 6, 108]];
/** Chase states (runs needed, wickets down, legal balls bowled). */
const CHASES: [number, number, number][] = [[107, 0, 0], [147, 0, 0], [170, 0, 0], [60, 1, 60], [90, 2, 60], [80, 3, 60], [50, 4, 84], [30, 5, 96], [12, 7, 108]];

const likely = FIRST_INNINGS.map(([runs, wickets, balls]) => {
  const over = balls / 6;
  return {
    runs, wickets, legalBalls: balls,
    byModel: Object.fromEntries(TABLES.map(([model, table]) => {
      const cell = table.rows[over]![band(wickets)]!;
      const interval = cell.n >= 5 && cell.meanX10 !== null && cell.sdX10 !== null
        ? { cellN: cell.n, cellMean: cell.meanX10 / 10, total95: [round1(runs + cell.meanX10 / 10 - 1.96 * cell.sdX10 / 10 / Math.sqrt(cell.n)), round1(runs + cell.meanX10 / 10 + 1.96 * cell.sdX10 / 10 / Math.sqrt(cell.n))] }
        : { cellN: cell.n, cellMean: cell.meanX10 === null ? null : cell.meanX10 / 10, total95: null };
      return [model, { likelyTotal: likelyT20Total(runs, wickets, balls, table), ...interval }];
    })),
  };
});
const chances = CHASES.map(([need, wickets, balls]) => ({
  runsNeeded: need, wickets, legalBalls: balls,
  byModel: Object.fromEntries(TABLES.map(([model, table]) => {
    const raw = t20ChaseWinChanceRaw(need, wickets, balls, table);
    return [model, { shownPercent: t20ChaseWinChance(need, wickets, balls, table), rawPercent: raw === null ? null : round1(raw * 100) }];
  })),
}));
const meanFirstInnings = Object.fromEntries(TABLES.map(([model, table]) => {
  const c = table.rows[0]![0]!;
  return [model, { innings: c.n, mean: c.meanX10! / 10, sd: c.sdX10! / 10, mean95: [round1(c.meanX10! / 10 - 1.96 * c.sdX10! / 10 / Math.sqrt(c.n)), round1(c.meanX10! / 10 + 1.96 * c.sdX10! / 10 / Math.sqrt(c.n))] }];
}));
const result = {
  version: C04 ? "LC_C6_T2004_PROJECTION_COMPARE_V1" : CAPTAIN ? "LC_C8B_PROJECTION_COMPARE_V1" : "LC_C8_PROJECTION_COMPARE_V1",
  tables: Object.fromEntries(TABLES.map(([model, table]) => [model, table.version])),
  meanFirstInnings,
  likelyTotal: likely,
  chaseWinChance: chances,
  note: "Read from the committed tables; no match played. Intervals are for the cell mean at the start of an over (normal approximation); the win chance method gives none. In-model only: not real cricket.",
};
const out = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (out) writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
