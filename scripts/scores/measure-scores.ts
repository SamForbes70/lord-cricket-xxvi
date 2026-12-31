/**
 * Measures LC_PLAYER_SCORE_V1 against the pass marks of docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md, section 7.
 * Read only: matches are played in memory on the career's own model, with random legal elevens, so that weak players are
 * seen as often as strong ones. The seeds are fixed, so the same command gives the same numbers.
 * Run: node --import tsx scripts/scores/measure-scores.ts [matches=1200] [--later <world after five seasons>.json] [--seed <word>] [--output <file>]
 */
import { writeFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, projectT20Scorecard, type T20Session,
} from "@lcxxvi/simulation";
import { playerScore, SCORE_ROLES, type ScoreFormat } from "../../apps/web/src/world/player-score.js";
import { formWord, recentDays } from "../../apps/web/src/world/player-form.js";
import { abilitiesWorld, populations, tieredManifest, type Player, type Population } from "./populations.js";

const arg = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const matches = Number(process.argv[2] ?? 1200), later = arg("--later"), output = arg("--output"), seed = arg("--seed") ?? "player-score-v1";
const marks: [string, boolean, string][] = [];
const mark = (id: string, ok: boolean, found: string) => { marks.push([id, ok, found]); console.log(`${id} ${ok ? "PASS" : "FAIL"}  ${found}`); };
const at = (xs: readonly number[], q: number) => [...xs].sort((a, b) => a - b)[Math.round(q * (xs.length - 1))]!;
const share = (xs: readonly number[], f: (x: number) => boolean) => (100 * xs.filter(f).length) / xs.length;
const pc = (n: number) => `${n.toFixed(1)}%`;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ---- The spread -------------------------------------------------------------------------------------------------------
const all = populations(later);
const table: Record<string, unknown>[] = [];
for (const format of ["T20", "ODI", "RED_BALL"] as const) for (const pop of all) for (const tier of [...pop.tiers, ...(pop.tiers.length > 1 ? [{ label: "together", players: pop.tiers.flatMap((t) => t.players) }] : [])]) {
  const groups: [string, Player[]][] = [["everyone", tier.players], ...SCORE_ROLES.map((r): [string, Player[]] => [r, tier.players.filter((p) => p.role === r)])];
  for (const [role, players] of groups) {
    const s = players.map((p) => playerScore(p, format));
    table.push({ format, world: pop.name, tier: tier.label, role, players: s.length, lowest: at(s, 0), p5: at(s, .05), p25: at(s, .25), middle: at(s, .5), p75: at(s, .75), p95: at(s, .95), highest: at(s, 1), from90: Math.round(10 * share(s, (x) => x >= 90)) / 10, under15: Math.round(10 * share(s, (x) => x < 15)) / 10 });
  }
}
console.table(table.filter((r) => r.format === "T20"), ["world", "tier", "role", "players", "lowest", "p5", "p25", "middle", "p75", "p95", "highest", "from90", "under15"]);
const scores = (pops: readonly Population[], format: ScoreFormat, keep: (p: Player) => boolean = () => true) => pops.flatMap((p) => p.tiers.flatMap((t) => t.players)).filter(keep).map((p) => playerScore(p, format));
const spread = (s: number[]) => ({ top: share(s, (x) => x >= 90), low: share(s, (x) => x < 15), mid: at(s, .75) - at(s, .25) });
const show = (s: ReturnType<typeof spread>) => `90 or more ${pc(s.top)}, under 15 ${pc(s.low)}, middle half ${s.mid} points wide`;
const inside = (n: number, lo: number, hi: number) => n >= lo && n <= hi;
const shipped = all.slice(0, 2), t20 = scores(shipped, "T20"), now = spread(t20);
mark("S1", inside(now.top, 1, 6), `90 or more: ${pc(now.top)}`);
mark("S2", inside(now.low, 3, 12), `under 15: ${pc(now.low)}`);
mark("S3", now.mid >= 28, `middle half ${now.mid} points wide`);
const middles = SCORE_ROLES.map((r) => at(scores(shipped, "T20", (p) => p.role === r), .5));
mark("S4", Math.max(...middles) - Math.min(...middles) <= 6, `middle player by role ${SCORE_ROLES.map((r, i) => `${r} ${middles[i]}`).join(", ")}`);
const ends = SCORE_ROLES.map((r) => { const s = scores(shipped, "T20", (p) => p.role === r); return [at(s, 0), at(s, 1)] as const; });
mark("S5", ends.every(([lo, hi]) => lo <= 15 && hi >= 85), `lowest and highest by role ${SCORE_ROLES.map((r, i) => `${r} ${ends[i]!.join(" to ")}`).join(", ")}`);
const tiers = [0, 1, 2].map((i) => at(shipped.flatMap((p) => p.tiers[i]!.players).map((p) => playerScore(p)), .5));
mark("S6", tiers[0]! - tiers[1]! >= 2 && tiers[1]! - tiers[2]! >= 2, `middle score tier 1, 2, 3: ${tiers.join(", ")}`);
const greats = at(scores([all[3]!], "T20"), .5);
mark("S7", greats >= 88, `greats' middle score ${greats}`);
const eight = scores([all[2]!], "T20");
mark("S8", share(eight, (x) => x >= 85) >= 3 && share(eight, (x) => x < 20) >= 3, `eight teams: 85 or more ${pc(share(eight, (x) => x >= 85))}, under 20 ${pc(share(eight, (x) => x < 20))}`);
if (later) { const s = spread(scores([all[4]!], "T20")); mark("S9", inside(s.top, .5, 12) && inside(s.low, 1, 20) && s.mid >= 24, `after five seasons: ${show(s)}`); }
for (const f of ["ODI", "RED_BALL"] as const) { const s = spread(scores(shipped, f)); mark(`S10 ${f}`, inside(s.top, .5, 10) && inside(s.low, 2, 20) && s.mid >= 26, show(s)); }

// ---- The results ------------------------------------------------------------------------------------------------------
const world = abilitiesWorld(), pack = buildLifecycleRosterPack(world, "player-score", 1, 0);
const known = new Map(pack.world.players.map((p) => [p.playerId, p]));
const model = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const clubs = tieredManifest.initialTiers.flatMap((t) => t.teamIds);
/** A small stated generator for the elevens only; the matches use the game's own seeded stream. */
let state = 20261231;
const draw = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x1_0000_0000; };
const shuffled = <T,>(xs: readonly T[]) => { const out = [...xs]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(draw() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; } return out; };
type P = WorldPack["players"][number];
function eleven(teamId: string) {
  const squad = shuffled(pack.world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => known.get(id)!));
  const keeper = squad.find((p) => p.role === "KEEPER")!, rest = squad.filter((p) => p.role !== "KEEPER");
  const bowlers = rest.filter(isBowlingCapable).slice(0, 6), others = rest.filter((p) => !bowlers.includes(p)).slice(0, 4);
  const bat = (p: P) => p.skills.T20.timing + p.skills.T20.power + p.skills.T20.defence + p.skills.T20.rotation;
  const order = [keeper, ...bowlers, ...others].sort((a, b) => bat(b) - bat(a) || (a.playerId < b.playerId ? -1 : 1));
  return { teamId, playerIds: order.map((p) => p.playerId), captainId: keeper.playerId, keeperId: keeper.playerId };
}
type Line = { runs: number; outs: number; faced: number; conceded: number; balls: number; wickets: number };
function play(matchId: string, groundId: string, teams: ReturnType<typeof eleven>[], onPack = pack) {
  let s = createRosterT20Session(onPack, { gameId: "player-score", matchId, seed: matchId, format: "T20", selection: { groundId, teams } } as never, model);
  while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV2(s as unknown as T20Session)).session;
  return { card: projectT20Scorecard(s as unknown as T20Session), result: s.core.result! };
}
const add = (to: Map<string, Line>, card: ReturnType<typeof projectT20Scorecard>) => {
  const line = (id: string) => { const l = to.get(id) ?? { runs: 0, outs: 0, faced: 0, conceded: 0, balls: 0, wickets: 0 }; to.set(id, l); return l; };
  for (const inn of card.innings) {
    for (const [id, b] of Object.entries(inn.batting)) { const l = line(id); l.runs += b.runs; l.outs += b.dismissed ? 1 : 0; l.faced += b.ballsFaced; }
    for (const [id, b] of Object.entries(inn.bowling)) { const l = line(id); l.conceded += b.runsConceded; l.balls += b.legalBalls; l.wickets += b.wickets; }
  }
};
const lines = new Map<string, Line>();
const cards: ReturnType<typeof projectT20Scorecard>[] = [];
const gaps: { gap: number; won: boolean }[] = [];
for (let n = 0; n < matches; n += 1) {
  const [home, away] = shuffled(clubs).slice(0, 2) as [string, string], sides = [eleven(home), eleven(away)];
  const { card, result } = play(`${seed}:${n}`, tieredManifest.homeGroundIds[home]!, sides);
  add(lines, card);
  cards.push(card);
  if (result.kind === "WIN") {
    const [a, b] = sides.map((s) => mean(s.playerIds.map((id) => playerScore(known.get(id)!)))) as [number, number];
    gaps.push({ gap: Math.abs(a - b), won: (a > b) === (result.winnerTeamId === home) });
  }
}
const figures = (ids: readonly string[]) => {
  const t = ids.map((id) => lines.get(id)).filter((l): l is Line => !!l).reduce((a, l) => ({ runs: a.runs + l.runs, outs: a.outs + l.outs, faced: a.faced + l.faced, conceded: a.conceded + l.conceded, balls: a.balls + l.balls, wickets: a.wickets + l.wickets }), { runs: 0, outs: 0, faced: 0, conceded: 0, balls: 0, wickets: 0 });
  return { average: t.runs / t.outs, strikeRate: (100 * t.runs) / t.faced, bowlingAverage: t.conceded / t.wickets, economy: (6 * t.conceded) / t.balls };
};
const results: Record<string, unknown> = {};
const thirds = (role: string) => {
  const ids = [...known.values()].filter((p) => p.role === role && lines.has(p.playerId)).sort((a, b) => playerScore(b) - playerScore(a)).map((p) => p.playerId), k = Math.round(ids.length / 3);
  const out = [figures(ids.slice(0, k)), figures(ids.slice(k, ids.length - k)), figures(ids.slice(-k))] as const;
  results[role] = out;
  return out;
};
const bat = (f: ReturnType<typeof figures>) => `average ${f.average.toFixed(1)}, strike rate ${f.strikeRate.toFixed(0)}`, bowl = (f: ReturnType<typeof figures>) => `average ${f.bowlingAverage.toFixed(1)}, economy ${f.economy.toFixed(2)}`;
for (const role of ["BATTER", "KEEPER"]) { const [top, , low] = thirds(role); mark(`R1 ${role}`, top.average > low.average && top.strikeRate > low.strikeRate, `top third ${bat(top)}; bottom third ${bat(low)}`); }
{ const [top, , low] = thirds("BOWLER"); mark("R2", top.economy < low.economy && top.bowlingAverage < low.bowlingAverage, `top third ${bowl(top)}; bottom third ${bowl(low)}`); }
{ const [top, , low] = thirds("ALLROUNDER"); const better = [top.average > low.average, top.strikeRate > low.strikeRate, top.economy < low.economy, top.bowlingAverage < low.bowlingAverage].filter(Boolean).length; mark("R3", better >= 3, `${better} of 4 better: top third ${bat(top)}, ${bowl(top)}; bottom third ${bat(low)}, ${bowl(low)}`); }
const wide = gaps.filter((g) => g.gap >= 8), won = share(wide.map((g) => (g.won ? 1 : 0)), (x) => x === 1);
mark("R4", wide.length > 0 && won >= 60, `gap of 8 or more: better side won ${pc(won)} of ${wide.length} decided matches`);

// ---- The form words: every run of five innings or spells in a row ------------------------------------------------------
for (const role of SCORE_ROLES) {
  const words: Record<string, number> = {};
  let runs = 0;
  for (const p of known.values()) {
    if (p.role !== role) continue;
    const own = cards.filter((c) => c.innings.some((i) => i.batting[p.playerId] || i.bowling[p.playerId]));
    for (let end = 5; end <= own.length; end += 1) { const w = formWord(role, recentDays(own.slice(end - 5, end), p.playerId)); if (w !== "Too early") { words[w] = (words[w] ?? 0) + 1; runs += 1; } }
  }
  const of = (w: string) => (100 * (words[w] ?? 0)) / Math.max(1, runs);
  mark(`F1 ${role}`, inside(of("In form"), 10, 45) && inside(of("Out of form"), 5, 45), `in form ${pc(of("In form"))}, steady ${pc(of("Steady"))}, out of form ${pc(of("Out of form"))}, over ${runs} runs of matches`);
}

// ---- The pitch: the same matches on a seamer's ground and a spinner's --------------------------------------------------
const grounds = [...pack.world.grounds].sort((a, b) => (a.pitchPrior.seamBp - a.pitchPrior.turnBp) - (b.pitchPrior.seamBp - b.pitchPrior.turnBp));
const spinGround = grounds[0]!, seamGround = grounds.at(-1)!;
type Tally = { conceded: number; wickets: number; balls: number };
const per: Record<"pace" | "spin", { seam: Tally[]; spin: Tally[] }> = { pace: { seam: [], spin: [] }, spin: { seam: [], spin: [] } };
for (let n = 0; n < matches / 2; n += 1) {
  const sides = (shuffled(clubs).slice(0, 2) as [string, string]).map(eleven);
  for (const [where, ground] of [["seam", seamGround], ["spin", spinGround]] as const) {
    const { card } = play(`${seed}-pitch:${n}`, ground.groundId, sides);
    const t = { pace: { conceded: 0, wickets: 0, balls: 0 }, spin: { conceded: 0, wickets: 0, balls: 0 } };
    for (const inn of card.innings) for (const [id, b] of Object.entries(inn.bowling)) { const k = ["FAST", "MEDIUM"].includes(known.get(id)!.bowlingStyle!) ? t.pace : t.spin; k.conceded += b.runsConceded; k.wickets += b.wickets; k.balls += b.legalBalls; }
    per.pace[where].push(t.pace); per.spin[where].push(t.spin);
  }
}
/** The difference between the grounds in one figure, with its standard error over the paired matches (a ratio's delta method). */
function compare(a: readonly Tally[], b: readonly Tally[], under: "balls" | "wickets", scale: number) {
  const rate = (xs: readonly Tally[]) => (scale * xs.reduce((s, x) => s + x.conceded, 0)) / xs.reduce((s, x) => s + x[under], 0);
  const [ra, rb] = [rate(a), rate(b)], [ma, mb] = [mean(a.map((x) => x[under])), mean(b.map((x) => x[under]))];
  const d = a.map((x, i) => (scale * x.conceded - ra * x[under]) / ma - (scale * b[i]!.conceded - rb * b[i]![under]) / mb);
  return { a: ra, b: rb, diff: ra - rb, se: Math.sqrt(mean(d.map((x) => x * x)) / d.length) };
}
for (const [id, kind, own, other] of [["P1", "pace", "seam", "spin"], ["P2", "spin", "spin", "seam"]] as const) {
  const eco = compare(per[kind][own], per[kind][other], "balls", 6), avg = compare(per[kind][own], per[kind][other], "wickets", 1);
  const said = (c: typeof eco) => `${c.a.toFixed(2)} on their ground, ${c.b.toFixed(2)} on the other (difference ${c.diff.toFixed(2)}, standard error ${c.se.toFixed(2)})`;
  mark(id, eco.diff < -2 * eco.se || avg.diff < -2 * avg.se, `${kind}: economy ${said(eco)}; average ${said(avg)}`);
  results[id] = { economy: eco, average: avg };
}
console.log(`Seam ground ${JSON.stringify(seamGround.pitchPrior)}, spin ground ${JSON.stringify(spinGround.pitchPrior)}`);
if (output) writeFileSync(output, `${JSON.stringify({ version: "LC_PLAYER_SCORE_V1", matches, marks: marks.map(([id, ok, found]) => ({ mark: id, result: ok ? "PASS" : "FAIL", found })), thirds: results, spread: table }, null, 1)}\n`);
