/**
 * Judges the marks T1 to T16 of docs/pavilion/step13/REST_TIRED_PLAYERS.md from the rows tiredness-measure.ts writes.
 *
 *   npx vite-node scripts/step13/careers/tiredness-summary.ts list <list.json> <rows.jsonl>...     the club matches T4 plays again
 *   npx vite-node scripts/step13/careers/tiredness-summary.ts judge <rows.jsonl>...
 *   npx vite-node scripts/step13/careers/tiredness-summary.ts recheck <rows.jsonl>...              item 422: no club rests anybody, so not T4 to T6
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { Arm, CheckLine, ClubMatch, EffectLine, RestLine, RestMatch, RunLine } from "./tiredness-measure.js";

type Line = RunLine | CheckLine | EffectLine | RestLine;
const [mode, ...rest] = process.argv.slice(2), files = mode === "list" ? rest.slice(1) : rest;
// Each season is written once; a row left by a run that was stopped and started again is counted once.
const lines = [...new Set(files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean)))].map((l) => JSON.parse(l) as Line);
const runs = (arm: Arm) => lines.filter((l): l is RunLine => l.mode === "run" && l.arm === arm);
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
/** The mean and half the width of its 95% interval. */
const about = (v: readonly number[]) => { const m = mean(v); return [m, 1.96 * Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length)] as const; };
const pc = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`, change = (a: number, b: number) => a / b - 1, signed = (x: number, d = 1) => `${x >= 0 ? "+" : ""}${x.toFixed(d)}`;

if (mode === "list") {
  const all: RestMatch[] = runs("tired").flatMap((l) => l.restMatches).filter((m) => m.rested.some((id) => (m.tired[id] ?? 0) > 0)), most = 600;
  const list = all.length <= most ? all : Array.from({ length: most }, (_, i) => all[Math.floor((i * all.length) / most)]!);
  writeFileSync(rest[0]!, JSON.stringify(list));
  console.log(`${list.length} of ${all.length} sides that rested a bowler`);
} else if (mode === "judge" || mode === "recheck") {
  const tired = runs("tired"), fresh = runs("fresh");
  let failed = 0;
  const judge = (mark: string, pass: boolean, text: string) => { if (mode === "recheck" && /^T[456] /.test(mark)) return; if (!pass) failed += 1; console.log(`${pass ? "PASS" : "FAIL"}    ${mark}: ${text}`); };
  const clubs = (l: readonly RunLine[]) => l.flatMap((x) => x.clubs), runsOf = (m: { innings: ClubMatch["innings"] }) => m.innings.reduce((n, i) => n + i[0], 0);
  const perMatch = (l: readonly { innings: ClubMatch["innings"] }[]) => mean(l.map(runsOf)), out = (l: readonly ClubMatch[]) => mean(l.map((m) => Number(m.innings[1]![1] === 10)));
  if (tired.length !== 16 || fresh.length !== 16) console.log(`NOT COMPLETE: ${tired.length} and ${fresh.length} of 16 seasons`);

  const places = clubs(tired).flatMap((m) => m.places), share = (f: (x: number) => boolean) => mean(places.map((x) => Number(f(x)))), noWork = clubs(tired).reduce((n, m) => n + m.tiredWithoutWork, 0);
  judge("T1 bowlers' places that start tired", share((x) => x > 0) >= 0.2 && share((x) => x > 0) <= 0.45 && share((x) => x >= 5000) >= 0.01 && share((x) => x >= 5000) <= 0.08 && noWork === 0,
    `${pc(share((x) => x > 0))} above zero, ${pc(share((x) => x >= 5000))} at 50% or more, of ${places.length}; ${noWork} without having bowled; mean ${(mean(places) / 100).toFixed(1)}%; internationals ${pc(mean(tired.flatMap((l) => l.nations.flatMap((n) => n.places)).map((x) => Number(x > 0))))} above zero`);

  const effect = lines.filter((l): l is EffectLine => l.mode === "effect"), way = (w: EffectLine["way"]) => new Map(effect.filter((l) => l.way === w).map((l) => [l.match, l.runs]));
  const base = way("fresh"), over = (w: EffectLine["way"]) => [...way(w)].map(([m, r]) => r - base.get(m)!), t = about(over("tired")), k = about(over("skill"));
  judge("T2 a tired bowler does worse", over("tired").length === 400 && t[0] >= 8 && t[0] <= 26 && t[0] - t[1] > 0, `${signed(t[0])} runs a match (${t[1].toFixed(1)} either way) over ${over("tired").length} matches`);
  judge("T3 it is modest", t[0] < 0.6 * k[0], `5 points a skill worse gives ${signed(k[0])} (${k[1].toFixed(1)}); the tired figure is ${pc(t[0] / k[0], 0)} of it`);

  const again = lines.filter((l): l is RestLine => l.mode === "rest"), key = (l: RestLine) => `${l.career}:${l.season}:${l.matchId}:${l.side}`, cases = [...new Set(again.map(key))];
  const byCase = new Map<string, RestLine[]>(); for (const l of again) byCase.set(key(l), [...(byCase.get(key(l)) ?? []), l]);
  // Each case is one figure, its mean over ten seeds, because its seeds share their elevens.
  const gap = (a: RestLine["way"], b: RestLine["way"], of: (l: RestLine) => number) => about(cases.map((c) => { const mine = byCase.get(c)!; return mean(mine.filter((l) => l.way === a).map(of)) - mean(mine.filter((l) => l.way === b).map(of)); }));
  const runsGap = gap("rested", "unrested", (l) => l.conceded), wins = gap("rested", "unrested", (l) => l.won), tiredness = gap("unrested", "unrested fresh", (l) => l.conceded), swap = gap("rested", "unrested fresh", (l) => l.conceded);
  judge("T4 resting beats not resting", runsGap[0] < 0 && runsGap[0] + runsGap[1] < 1,
    `the resting side gives away ${signed(runsGap[0], 2)} runs (${runsGap[1].toFixed(2)} either way) over ${cases.length} cases and ${again.length / 3} pairs; its share of wins ${signed(wins[0] * 100, 2)} points (${(wins[1] * 100).toFixed(2)}). ${runsGap[0] + runsGap[1] < 0 ? "Resting was shown to help." : runsGap[0] - runsGap[1] > 0 ? "Resting was shown to cost runs." : "In runs, resting was not shown to help or to cost."}`);
  if (mode === "judge") console.log(`        apart: tiredness itself costs the unrested side ${signed(tiredness[0], 2)} runs (${tiredness[1].toFixed(2)}); the replacement costs ${signed(swap[0], 2)} against the same bowler fresh (${swap[1].toFixed(2)})`);

  const names = [...new Set(clubs(tired).flatMap((m) => m.teams))], rested: { tier: number; n: number; team: string }[] = [];
  for (const l of tired) for (const team of names) { const mine = l.clubs.filter((m) => m.teams.includes(team)); rested.push({ team, tier: mine[0]!.tier, n: mine.reduce((n, m) => n + m.rests[m.teams.indexOf(team) as 0 | 1].filter((r) => r.tired > 0).length, 0) }); }
  const tiers = [1, 2, 3].map((x) => mean(rested.filter((r) => r.tier === x).map((r) => r.n)));
  judge("T5 bowlers rested, a club a season", tiers.every((x) => x >= 1 && x <= 5) && Math.max(...rested.map((r) => r.n)) <= 12 && mean(rested.map((r) => Number(r.n > 0))) >= 0.6,
    `tiers ${tiers.map((x) => x.toFixed(2)).join(" / ")}; most ${Math.max(...rested.map((r) => r.n))}; ${pc(mean(rested.map((r) => Number(r.n > 0))), 0)} of clubs rested somebody`);
  const rests = clubs(tired).flatMap((m) => m.rests.flat()), bowlers = rests.filter((r) => r.tired > 0), dearest = Math.max(...bowlers.map((r) => r.cost));
  judge("T6 a much better tired player still plays", dearest <= 3.2 + 1e-9 && !bowlers.some((r) => r.protected), `dearest rest ${dearest.toFixed(2)} points a skill, mean ${mean(bowlers.map((r) => r.cost)).toFixed(2)}; ${bowlers.filter((r) => r.protected).length} captains or always-picked players; ${rests.length - bowlers.length} fresh players also moved out by a change`);

  const runsChange = change(perMatch(clubs(tired)), perMatch(clubs(fresh))), outs = [out(clubs(tired)), out(clubs(fresh))] as const;
  judge("T7 league scoring", runsChange >= -0.01 && runsChange <= 0.03 && Math.abs(outs[0] - outs[1]) <= 0.03, `runs ${perMatch(clubs(fresh)).toFixed(1)} without, ${perMatch(clubs(tired)).toFixed(1)} with, ${pc(runsChange, 2)}; all out batting second ${pc(outs[1])} without, ${pc(outs[0])} with`);
  const chained = (1 + runsChange) * (1 - 0.0601) - 1, chainedOuts = 0.275 + outs[0] - outs[1];
  judge("T8 against item 398", chained <= -0.04 && chained >= -0.09 && chainedOuts >= 0.25 && chainedOuts <= 0.31, `${pc(chained, 2)} runs against V26, ${pc(chainedOuts)} all out batting second`);
  const byTier = [1, 2, 3].map((x) => change(perMatch(clubs(tired).filter((m) => m.tier === x)), perMatch(clubs(fresh).filter((m) => m.tier === x))));
  judge("T9 tiers", byTier.every((x) => x >= -0.02 && x <= 0.04), byTier.map((x) => pc(x, 2)).join(" / "));
  const home = (l: readonly ClubMatch[]) => { const w = l.filter((m) => m.winner !== null); return mean(w.map((m) => Number(m.winner === 0))); };
  judge("T10 home and away", Math.abs(home(clubs(tired)) - home(clubs(fresh))) <= 0.04, `the home side wins ${pc(home(clubs(fresh)))} without, ${pc(home(clubs(tired)))} with`);
  const nations = (l: readonly RunLine[]) => perMatch(l.flatMap((x) => x.nations)), nation = change(nations(tired), nations(fresh));
  judge("T11 internationals", [...tired, ...fresh].every((l) => l.nations.length === 24) && nation >= -0.02 && nation <= 0.05, `runs ${nations(fresh).toFixed(1)} without, ${nations(tired).toFixed(1)} with, ${pc(nation, 2)}`);
  const ms = (l: readonly RunLine[]) => mean(l.map((x) => x.seasonMs)) / 1000;
  judge("T12 time", ms(tired) / ms(fresh) <= 1.1, `${ms(fresh).toFixed(0)} s without, ${ms(tired).toFixed(0)} s with, ${(ms(tired) / ms(fresh)).toFixed(2)} times`);
  const size = (l: readonly RunLine[]) => mean(l.filter((x) => x.season === 4).map((x) => x.exportBytes));
  judge("T13 save size", size(tired) / size(fresh) <= 1.02, `${(size(fresh) / 1e6).toFixed(2)} MB without, ${(size(tired) / 1e6).toFixed(2)} MB with, ${pc(change(size(tired), size(fresh)), 2)}`);
  const wrong = [...tired, ...fresh].flatMap((l) => l.broken);
  judge("T14 legal", wrong.length === 0, `${wrong.length} breaks in ${clubs([...tired, ...fresh]).length + [...tired, ...fresh].reduce((n, l) => n + l.nations.length, 0)} matches ${wrong.slice(0, 5).join(" ")}`);
  const checks = lines.filter((l): l is CheckLine => l.mode === "again" || l.mode === "transfer");
  judge("T15 same seed, same career", ["again", "transfer"].every((m) => checks.some((c) => c.mode === m)) && checks.every((c) => c.points === c.same), checks.map((c) => `${c.mode} ${c.same} of ${c.points}`).join("; "));
  const first = clubs(tired).filter((m) => m.round === 1).flatMap((m) => m.places);
  judge("T16 season start", first.length > 0 && first.every((x) => x === 0), `${first.filter((x) => x > 0).length} tired of ${first.length} places in first rounds`);
  const own = (l: readonly RunLine[]) => l.flatMap((x) => x.clubs.filter((m) => m.teams.includes(x.managed)).map((m) => (m.winner === null ? 0.5 : Number(m.teams[m.winner] === x.managed))));
  console.log(`        for the reader: the player's club on auto wins ${pc(mean(own(fresh)))} without and ${pc(mean(own(tired)))} with, over ${own(tired).length} matches each; ${rested.reduce((n, r) => n + r.n, 0)} bowlers rested in all`);
  console.log(failed ? `${failed} FAILED` : "all passed");
}
