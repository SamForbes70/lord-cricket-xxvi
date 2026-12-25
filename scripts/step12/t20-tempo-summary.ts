/**
 * Task 6 (docs/pavilion/step12/T20_CAREER_TEMPO.md): summarises the working files of t20-tempo-measure.ts.
 *
 *   node --import tsx scripts/step12/t20-tempo-summary.ts <summary.json> <working file>...
 *
 * Files of the same arm and seed prefix are joined. Averages carry normal 95% intervals. Rates per over and all-out
 * shares are over innings; paired differences are over the same fixture and seed. Matches of one season share fatigue,
 * so a season is not a fully independent sample: the intervals are a little narrow, and the season spread is reported.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { ChaseRow, MatchRow } from "./t20-tempo-measure.js";

const [out, ...files] = process.argv.slice(2);
if (!out || files.length === 0) throw new Error("usage: t20-tempo-summary.ts <summary.json> <working file>...");
type File = { mode: "season" | "chase"; arm: string; prefix: string; model: string; rows: unknown[] };
const groups = new Map<string, File>();
for (const path of files) {
  const file = JSON.parse(readFileSync(path, "utf8")) as File, key = `${file.mode}:${file.arm}:${file.prefix}`, had = groups.get(key);
  if (had) had.rows.push(...file.rows); else groups.set(key, file);
}

const r = (x: number, places = 2) => Math.round(x * 10 ** places) / 10 ** places;
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
function mean(xs: readonly number[], scale = 1, places = 2) {
  const n = xs.length;
  if (n < 2) return { n, mean: n ? r(xs[0]! * scale, places) : null, low: null, high: null };
  const m = sum(xs) / n, half = 1.96 * Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (n - 1) / n);
  return { n, mean: r(m * scale, places), low: r((m - half) * scale, places), high: r((m + half) * scale, places) };
}
const BANDS: readonly [string, number, number][] = [["under 130", 0, 129], ["130 to 149", 130, 149], ["150 to 169", 150, 169], ["170 to 189", 170, 189], ["190 or more", 190, 999]];
const PHASES = ["powerplay", "middle", "death"] as const;
/** Runs an over in a phase, with a ratio-estimate interval over innings. */
function rate(rows: readonly { runs: number; balls: number }[], per: number, places = 2) {
  const used = rows.filter((x) => x.balls > 0), balls = sum(used.map((x) => x.balls)), n = used.length;
  if (n < 2) return { n, rate: null, low: null, high: null };
  const p = sum(used.map((x) => x.runs)) / balls, mb = balls / n;
  const half = 1.96 * Math.sqrt(sum(used.map((x) => (x.runs - p * x.balls) ** 2)) / (n - 1) / n) / mb;
  return { n, rate: r(p * per, places), low: r((p - half) * per, places), high: r((p + half) * per, places) };
}

const report: Record<string, unknown> = {}, seasons = new Map<string, MatchRow[]>();
for (const [key, file] of groups) {
  if (file.mode === "chase") {
    const rows = file.rows as ChaseRow[], rules = Object.keys(rows[0]!.won);
    report[key] = {
      model: file.model, chases: rows.length,
      rules: Object.fromEntries(rules.map((rule) => [rule, {
        wonPercent: mean(rows.map((x) => x.won[rule]!), 100, 1),
        againstK0Points: mean(rows.map((x) => x.won[rule]! - x.won.K0!), 100, 2),
        allOutPercent: mean(rows.map((x) => (x.wickets[rule] === 10 ? 1 : 0)), 100, 1),
        wonPercentByTarget: Object.fromEntries(BANDS.map(([name, low, high]) => [name, mean(rows.filter((x) => x.target >= low && x.target <= high).map((x) => x.won[rule]!), 100, 1)])),
      }])),
    };
    continue;
  }
  const rows = file.rows as MatchRow[];
  seasons.set(key, rows);
  const first = rows.map((m) => m.innings[0]!), second = rows.map((m) => m.innings[1]!).filter(Boolean);
  const phase = (list: readonly MatchRow["innings"][number][]) => Object.fromEntries(PHASES.map((name, i) => [name, {
    runsAnOver: rate(list.map((x) => ({ runs: x.phaseRuns[i]!, balls: x.phaseBalls[i]! })), 6),
    wicketsAnOver: rate(list.map((x) => ({ runs: x.phaseWickets[i]!, balls: x.phaseBalls[i]! })), 6, 3),
    ballsAtEachAggression: [0, 1, 2, 3, 4].map((level) => sum(list.map((x) => x.aggression[i]![level]!))),
  }]));
  const bowlers = new Map<string, { balls: number; runs: number }>();
  for (const m of rows) for (const b of m.bowling) {
    const id = `${m.season}:${b.id}`, had = bowlers.get(id) ?? { balls: 0, runs: 0 };
    bowlers.set(id, { balls: had.balls + b.balls, runs: had.runs + b.runs });
  }
  // A regular bowler: at least 20 overs in the season.
  const bySeason = [...new Set(rows.map((m) => m.season))].map((season) => {
    const economies = [...bowlers].filter(([id, b]) => id.startsWith(`${season}:`) && b.balls >= 120).map(([, b]) => (b.runs * 6) / b.balls).sort((a, b) => a - b);
    return { season, bowlers: economies.length, best: economies[0]!, worst: economies.at(-1)! };
  });
  const won = (m: MatchRow) => (m.winner === null ? 0.5 : m.winner === m.innings[1]?.team ? 1 : 0);
  const chased = rows.filter((m) => m.innings[1]);
  report[key] = {
    model: file.model, matches: rows.length, seasons: bySeason.length,
    firstInnings: { runs: mean(first.map((x) => x.runs)), wickets: mean(first.map((x) => x.wickets)), allOutPercent: mean(first.map((x) => (x.wickets === 10 ? 1 : 0)), 100, 1), phases: phase(first) },
    secondInnings: { runs: mean(second.map((x) => x.runs)), wickets: mean(second.map((x) => x.wickets)), allOutPercent: mean(second.map((x) => (x.wickets === 10 ? 1 : 0)), 100, 1), phases: phase(second) },
    chaseWonPercent: mean(chased.map(won), 100, 1),
    chaseWonPercentByTarget: Object.fromEntries(BANDS.map(([name, low, high]) => [name, mean(chased.filter((m) => m.innings[1]!.target! >= low && m.innings[1]!.target! <= high).map(won), 100, 1)])),
    seasonEconomyOfRegularBowlers: { best: mean(bySeason.map((x) => x.best)), worst: mean(bySeason.map((x) => x.worst)), regularsASeason: mean(bySeason.map((x) => x.bowlers), 1, 1) },
    awaySideWonPercent: mean(rows.map((m) => (m.winner === null ? 0.5 : m.winner === m.away ? 1 : 0)), 100, 1),
    commandsAMatch: mean(rows.map((m) => m.commands), 1, 1), mostCommands: Math.max(...rows.map((m) => m.commands)),
    eventKilobytesAMatch: mean(rows.map((m) => m.eventBytes / 1024), 1, 1), eventGzipKilobytesAMatch: mean(rows.map((m) => m.eventGzipBytes / 1024), 1, 1),
  };
}
// Paired by season and fixture with today's captain, where both arms used the same seeds.
const paired: Record<string, unknown> = {};
for (const [key, rows] of seasons) {
  const base = seasons.get(`season:v2:${key.split(":")[2]}`);
  if (!base || rows === base) continue;
  const before = new Map(base.map((m) => [`${m.season}:${m.fixture}`, m]));
  const both = rows.flatMap((m) => { const b = before.get(`${m.season}:${m.fixture}`); return b ? [[b, m] as const] : []; });
  paired[key] = { matches: both.length, firstInningsRunsAgainstV2: mean(both.map(([b, m]) => m.innings[0]!.runs - b.innings[0]!.runs)) };
}
writeFileSync(out, JSON.stringify({ report, paired }, null, 1) + "\n");
console.log(JSON.stringify({ report, paired }, null, 1));
