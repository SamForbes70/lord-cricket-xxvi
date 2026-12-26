/**
 * Bowling speed and stamina trial: what one ball is worth at each effort, for tuning. RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/pace/pace-probe.ts <first repeat> <cases> [--model=<values.json>]
 *
 *
 * With --fear instead: misses and edges on the same ball at exactly 145 and exactly 160, by the batter's rating against pace.
 *
 * Plays matches on tuning seeds and, before each ball by a pace bowler, bowls that same ball on the same random numbers as
 * an ordinary fast, an express and a 160 bowler at each effort. Shared numbers make the differences far less noisy than
 * whole matches. Value to the bowling side = 6 runs a wicket less the runs, in runs an over against the ordinary bowler at Normal.
 */
import { readFileSync } from "node:fs";
import { TAIL_BELOW } from "@lcxxvi/ai";
import { seededCase } from "../../tactical-directives/td-game.js";
import { releaseSetupFor } from "../../stage-c/t2004/t2004-release.js";
import { generateResearchDelivery } from "../../stage-d/odi-research-generator.js";
import { ORDINARY_EXPRESS, ORDINARY_FAST, PAST_160 } from "./pace-measure.js";
import { playPaceMatch, type ProbeBall } from "./pace-game.js";
import { PACE_C2, paceComponents, type PaceModel } from "./pace-model.js";

const [first, cases] = process.argv.slice(2).filter((a) => !a.startsWith("--")).map(Number);
const file = process.argv.find((a) => a.startsWith("--model="))?.slice(8);
const model: PaceModel = file ? { ...PACE_C2, ...(JSON.parse(readFileSync(file, "utf8")) as Partial<PaceModel>) } : PACE_C2;
const WICKET = 6;
const types = { ordinary: ORDINARY_FAST, express: ORDINARY_EXPRESS, fearsome: PAST_160 } as const;
const totals = new Map<string, { n: number; sum: number; sq: number; runs: number; wickets: number }>();
const note = (key: string, d: number, runs: number, wicket: number) => {
  const t = totals.get(key) ?? { n: 0, sum: 0, sq: 0, runs: 0, wickets: 0 };
  t.n += 1; t.sum += d; t.sq += d * d; t.runs += runs; t.wickets += wicket; totals.set(key, t);
};

function probe(p: ProbeBall): void {
  if (p.ball.range.speedClass === "SPIN") return;
  const play = (type: keyof typeof types, effort: "CONSERVE" | "NORMAL" | "MAXIMUM", staminaBp: number) => {
    const ball = { ...p.ball, range: types[type], effort, staminaBp };
    const request = { ...p.request, bowling: { ...(p.request.bowling as object), effort, fatigueBp: 10000 - staminaBp } };
    const r = generateResearchDelivery({ request, variationRating: p.variationRating }, paceComponents(model, ball)).resolution as {
      legality: string; batRuns?: number; completedRuns?: number; dismissal?: { kind: string } | null };
    const runs = (r.batRuns ?? r.completedRuns ?? 0) + (r.legality === "LEGAL" ? 0 : 1);
    return { runs, wicket: r.dismissal ? 1 : 0, value: WICKET * (r.dismissal ? 1 : 0) - runs };
  };
  const phase = p.strikerSkill < TAIL_BELOW ? "tail" : p.strikerBallsFaced < 6 && p.wicketsLost > 0 ? "new batter" : p.legalBalls >= 90 ? "death" : p.legalBalls < 36 ? "powerplay" : "middle";
  const base = play("ordinary", "NORMAL", 10000);
  const cells: [keyof typeof types, "CONSERVE" | "NORMAL" | "MAXIMUM", number][] = [];
  for (const type of ["ordinary", "express", "fearsome"] as const) for (const effort of ["CONSERVE", "NORMAL", "MAXIMUM"] as const) cells.push([type, effort, 10000]);
  cells.push(["ordinary", "NORMAL", 7000], ["ordinary", "NORMAL", 4000]);
  for (const [type, effort, stamina] of cells) {
    const r = play(type, effort, stamina), key = `${type} ${effort}${stamina < 10000 ? ` at ${stamina / 100}%` : ""}`;
    for (const where of ["all", phase]) note(`${key}|${where}`, r.value - base.value, r.runs, r.wicket);
  }
}
const fear = new Map<string, { n: number; slow: number; quick: number; odds: number }>();
function probeFear(p: ProbeBall): void {
  if (p.ball.range.speedClass === "SPIN") return;
  const chance = (speed: number): number | null => {
    // A usual speed above the best holds every ball at the best.
    const ball = { ...p.ball, range: { speedClass: "EXPRESS", normal: speed + 60, best: speed } as const, effort: "NORMAL" as const, staminaBp: 10000 };
    const request = { ...p.request, bowling: { ...(p.request.bowling as object), effort: "NORMAL", fatigueBp: 0 } };
    const contact = generateResearchDelivery({ request, variationRating: p.variationRating }, paceComponents(model, ball)).trace.find((d) => d.stageName === "contact");
    if (!contact) return null;
    const total = contact.categories.reduce((a, c) => a + Number(c.mass), 0);
    return contact.categories.filter((c) => c.id === "MISS" || c.id === "EDGE").reduce((a, c) => a + Number(c.mass), 0) / total;
  };
  const slow = chance(1450), quick = chance(1600);
  if (slow === null || quick === null) return;
  const r = p.ball.vsPaceRating, group = r < 40 ? "under 40" : r < 60 ? "40 to 59" : r < 75 ? "60 to 74" : "75 and up";
  for (const g of ["all", group]) {
    const t = fear.get(g) ?? { n: 0, slow: 0, quick: 0, odds: 0 };
    t.n += 1; t.slow += slow; t.quick += quick; t.odds += quick / (1 - quick) / (slow / (1 - slow)); fear.set(g, t);
  }
}
const asFear = process.argv.includes("--fear");
let k = 0;
for (let i = 0; i < cases!; i += 1) {
  const setup = releaseSetupFor(seededCase((i * 7) % 100, first! + Math.floor(i / 100)));
  playPaceMatch({ setup, model, captains: Object.fromEntries(setup.teams.map((t) => [t.teamId, { kind: "PACE" }])), probe: asFear ? probeFear : probe });
  k += 1;
}
if (asFear) for (const [g, t] of fear) console.log(`${g}: ${t.n} balls, misses and edges ${((100 * t.slow) / t.n).toFixed(1)}% at 145, ${((100 * t.quick) / t.n).toFixed(1)}% at 160, odds ratio ${(t.odds / t.n).toFixed(2)}`);
else console.log(`${k} matches; value against the ordinary bowler at Normal, runs an over (95%)`);
if (!asFear) for (const where of ["all", "powerplay", "middle", "new batter", "tail", "death"]) {
  console.log(`${where}: ${totals.get(`ordinary NORMAL|${where}`)?.n ?? 0} balls`);
  for (const [key, t] of totals) if (key.endsWith(`|${where}`) && key !== `ordinary NORMAL|${where}`) {
    const m = t.sum / t.n, h = 1.96 * Math.sqrt((t.sq / t.n - m * m) / t.n);
    console.log(`  ${key.split("|")[0]!.padEnd(24)} ${(6 * m).toFixed(2)} (+-${(6 * h).toFixed(2)})  ${((6 * t.runs) / t.n).toFixed(2)} an over, ${((100 * t.wickets) / t.n).toFixed(2)}% wickets`);
  }
}
