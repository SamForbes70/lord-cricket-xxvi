/**
 * The likely total and win chance table of calibrated-t20-06: docs/pavilion/step13/T20_06_WIN_CHANCE.md holds the question and the marks.
 *
 *   npx tsc -b
 *   npx vite-node scripts/step13/careers/t20-06-win-chance.ts play <table|chase|smoke> <rows.jsonl>
 *   npx vite-node scripts/step13/careers/t20-06-win-chance.ts judge <table rows> <chase rows>
 *   npx vite-node scripts/step13/careers/t20-06-win-chance.ts write <table rows>     packages/projections/src/t20-expectation-table-calibrated-t20-06-captain.ts
 *
 * MEASUREMENT ONLY: nothing in the game imports this file, and its rows are not committed.
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import type { MatchMomentSetup, T20Command } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, tierFixturePlayed, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1, T20_BATTING_POLICY_V4_ID, T20_TACTICAL_CAPTAIN_V9_ID } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { t20ChaseWinChanceRaw, T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN, type T20ExpectationTable } from "@lcxxvi/projections";
import { buildLifecycleRosterPack, fixtureAutopilotStep, MODEL_REGISTRY } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import { proposeOpponentT20Command } from "../../../apps/web/src/match/ai-opponent.js";
import { NATIONS, tieredCareer } from "../../../tests/helpers/tiered-t20-06.js";

/** Runs and wickets at the start of over 0, 1, 2 and so on, for as long as the innings lasted; then what it made. */
type Line = Readonly<{ at: (readonly [runs: number, wickets: number])[]; total: number }>;
type Row = Readonly<{ match: string; first: Line; chase: Line & { target: number; won: boolean } }>;
const OUT = "packages/projections/src/t20-expectation-table-calibrated-t20-06-captain.ts";
const moment: MatchMomentSetup = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: "COMPUTER_CLUBS", planned: null };
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });

function playOut(from: RosterT20SessionV4): RosterT20SessionV4 {
  let s = from;
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 3000) throw new Error("NO_PROGRESS");
    const id = { commandId: `wc-${String(s.revision + 1).padStart(6, "0")}`, expectedRevision: s.revision }, a = s.core.reviews.pending, v5 = rosterT20ReviewMatchAsV5(s);
    s = executeRosterT20ReviewCommand(s, a ? { ...id, actorId: `AI:${a.reviewTeamId}`, kind: "REVIEW_DECISION", payload: { teamId: a.reviewTeamId, review: captainReviews(rosterT20ReviewNoteFor(s)!) } }
      : { ...(s.setup.teams.reduce<T20Command | null>((found, t) => found ?? proposeOpponentT20Command(v5, t.teamId, undefined, false, false, { version: "V9" } as never), null)
        ?? (s.core.phase === "READY" ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } : fixtureAutopilotStep(v5))), ...id } as T20Command).session;
  }
  return s;
}
/** Read from the balls recorded, and checked against the engine's own score. */
function rowOf(s: RosterT20SessionV4): Row {
  const lines = [0, 1].map(() => ({ at: [[0, 0]] as [number, number][], runs: 0, wickets: 0, legal: 0 }));
  let innings = -1;
  for (const e of s.events) {
    if (e.type === "INNINGS_STARTED") innings += 1;
    if (e.type !== "DELIVERY_RECORDED") continue;
    const d = (e.payload as unknown as { event: { batRuns: number; extras: Record<string, number>; dismissal: unknown; legality: string } }).event, l = lines[innings]!;
    l.runs += d.batRuns + Object.values(d.extras).reduce((a, b) => a + b, 0);
    if (d.dismissal) l.wickets += 1;
    if (d.legality === "LEGAL" && (l.legal += 1) % 6 === 0 && l.legal < 120 && l.wickets < 10) l.at.push([l.runs, l.wickets]);
  }
  const [one, two] = s.core.innings.map((i) => i!.innings);
  if (s.core.moment || one!.runs !== lines[0]!.runs || two!.runs !== lines[1]!.runs) throw new Error(`RUNS_DO_NOT_ADD_UP ${s.setup.matchId}`);
  const target = one!.runs + 1;
  return { match: s.setup.matchId, first: { at: lines[0]!.at, total: one!.runs }, chase: { at: lines[1]!.at.filter(([runs]) => runs < target), total: two!.runs, target, won: two!.runs >= target } };
}
async function play(which: string, out: string) {
  const first = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: true, seed: `lcxxvi-t20-06-${which}` });
  const pack = buildLifecycleRosterPack(first.lifecycle.activeWorld, "world-t20-06", first.currentSeasonNumber, 0);
  const schedules = new Map(first.currentSeason.tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.matchId, { gameId: t.schedule.gameId, f }] as const)));
  let state = first as unknown as sim.TieredCareerSaveState, played = 0;
  const seen = new Set<string>();
  while (!sim.isTieredSeasonFinished(state)) {
    state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer: adviseTieredPressV1, reviewCaptain: captainReviews } as never, turn)).state;
    const matches = (state as unknown as { progress: { tierCompletions: TieredSeasonCompletion[][] } }).progress.tierCompletions.flat().filter(tierFixturePlayed);
    for (const m of matches) {
      if (seen.has(m.matchId)) continue;
      seen.add(m.matchId);
      const { gameId, f } = schedules.get(m.matchId)!;
      const s = playOut(createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", gameId, matchId: m.matchId, seed: f.matchSeed, format: "T20", selection: { groundId: f.groundId, teams: m.selectedTeams }, moment, startingTiredness: {} }));
      appendFileSync(out, `${JSON.stringify(rowOf(s))}\n`);
      played += 1;
    }
    console.error(`${which}: ${played} matches`);
    if (which === "smoke" && played > 0) return;
  }
}

const rowsOf = (file: string) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row);
/** Mean and spread (population) of the runs still to come, times 10, by over and wicket band: 0-1, 2-3, 4-5, 6 or more down. */
function tableOf(rows: readonly Row[]): T20ExpectationTable["rows"] {
  return Array.from({ length: 20 }, (_, over) => [0, 1, 2, 3].map((band) => {
    const left = rows.flatMap(({ first }) => { const p = first.at[over]; return p && Math.min(3, Math.floor(p[1] / 2)) === band ? [first.total - p[0]] : []; }), n = left.length;
    if (!n) return { n, meanX10: null, sdX10: null };
    const mean = left.reduce((a, b) => a + b, 0) / n;
    return { n, meanX10: Math.round(mean * 10), sdX10: Math.round(Math.sqrt(Math.max(0, left.reduce((a, b) => a + b * b, 0) / n - mean * mean)) * 10) };
  }));
}
/** The likely total before it is rounded: the cell, or the whole over where fewer than 5 innings passed through it, as likelyT20Total reads it. */
function forecast(rows: T20ExpectationTable["rows"], over: number, [runs, wickets]: readonly [number, number]): number {
  const row = rows[over]!, cell = row[Math.min(3, Math.floor(wickets / 2))]!;
  if (cell.n >= 5) return runs + cell.meanX10! / 10;
  return runs + row.reduce((a, c) => a + (c.meanX10 ?? 0) * c.n, 0) / row.reduce((a, c) => a + c.n, 0) / 10;
}
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
function judge(made: readonly Row[], test: readonly Row[]) {
  const own: T20ExpectationTable = { version: "own", rows: tableOf(made) }, shared: T20ExpectationTable = T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN;
  const share = mean(test.map((r) => Number(r.chase.won)));
  const points = test.flatMap(({ chase: c }) => c.at.map(([runs, wickets], over) => ({ won: Number(c.won), shared: t20ChaseWinChanceRaw(c.target - runs, wickets, over * 6, shared)!, own: t20ChaseWinChanceRaw(c.target - runs, wickets, over * 6, own)! })));
  const brier = (of: (p: (typeof points)[number]) => number) => mean(points.map((p) => (of(p) - p.won) ** 2));
  const b = { shared: brier((p) => p.shared), own: brier((p) => p.own), always: brier(() => share) };
  const off = (t: T20ExpectationTable) => [0, 5, 10, 15].map((over) => { const at = test.filter((r) => r.first.at[over]); return mean(at.map((r) => forecast(t.rows, over, r.first.at[over]!) - r.first.total)); });
  const within = (v: readonly number[]) => v.every((x) => Math.abs(x) <= 5), offs = { shared: off(shared), own: off(own) }, s1 = b.shared - b.own <= 0.005, s2 = within(offs.shared);
  const show = (v: readonly number[]) => v.map((x) => x.toFixed(1)).join(", ");
  console.log(`table ${made.length} matches, first innings ${mean(made.map((r) => r.first.total)).toFixed(1)}; chase ${test.length} matches, first innings ${mean(test.map((r) => r.first.total)).toFixed(1)}, ${(share * 100).toFixed(1)}% of chases won, ${points.length} points`);
  console.log(`S1 Brier with -05's table ${b.shared.toFixed(4)}, with -06's own ${b.own.toFixed(4)}, difference ${(b.shared - b.own).toFixed(4)} (limit 0.005) ${s1 ? "PASS" : "FAIL"}; always the same share ${b.always.toFixed(4)}`);
  console.log(`S2 likely total less the total made, with -05's table after 0, 5, 10, 15 overs: ${show(offs.shared)} (limit 5) ${s2 ? "PASS" : "FAIL"}`);
  console.log(`own table: ${show(offs.own)} ${within(offs.own) ? "PASS" : "FAIL"}; beats the same share ${b.own < b.always ? "PASS" : "FAIL"}`);
  console.log(s1 && s2 ? "calibrated-t20-06 reads -05's table" : "calibrated-t20-06 reads its own table");
  for (const which of ["shared", "own"] as const) console.log(`${which}, forecast and how often it came true: ${[0, 0.1, 0.3, 0.5, 0.7, 0.9].map((lo, i, all) => {
    const inBand = points.filter((p) => p[which] >= lo && p[which] < (all[i + 1] ?? 2));
    return `${(mean(inBand.map((p) => p[which])) * 100).toFixed(0)}% ${(mean(inBand.map((p) => p.won)) * 100).toFixed(0)}% (${inBand.length})`;
  }).join("; ")}`);
}
function write(rows: readonly Row[]) {
  writeFileSync(OUT, `/**
 * GENERATED by scripts/step13/careers/t20-06-win-chance.ts. Do not edit by hand.
 *
 * The method of T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN on calibrated-t20-06: first innings between the three-tier world's
 * clubs in season 1 of a career, on the elevens the career picked, with computer captain V9 on both sides
 * (docs/pavilion/step13/T20_06_WIN_CHANCE.md). For each over about to start (0 to 19) and each wicket band (0-1, 2-3, 4-5, 6 or more
 * down): how many innings passed through that point (n), and the mean and standard deviation of the runs they went on to add, times 10
 * (null where none did). It describes this model in this game, not real cricket.
 */
export const T20_EXPECTATION_TABLE_CALIBRATED_T20_06_CAPTAIN = {
  version: "LC_T20_EXPECTATION_TABLE_C06_CAPTAIN_V1",
  modelId: "calibrated-t20-06",
  modelHash: "${MODEL_REGISTRY["calibrated-t20-06"].modelHash}",
  captain: "${T20_TACTICAL_CAPTAIN_V9_ID}",
  battingPolicy: "${T20_BATTING_POLICY_V4_ID}",
  careerSeed: "lcxxvi-t20-06-table",
  innings: ${rows.length},
  /** rows[over][band] */
  rows: ${JSON.stringify(tableOf(rows))},
} as const;
`);
}
const [mode, a, b] = process.argv.slice(2);
if (mode === "play" && ["table", "chase", "smoke"].includes(a!) && b) await play(a!, b);
else if (mode === "judge" && a && b) judge(rowsOf(a), rowsOf(b));
else if (mode === "write" && a) write(rowsOf(a));
else throw new Error("usage: play <table|chase|smoke> <rows.jsonl> | judge <table rows> <chase rows> | write <table rows>");
