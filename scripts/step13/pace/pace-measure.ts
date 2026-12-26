/**
 * Bowling speed and stamina trial: the measuring runs of docs/pavilion/step13/PACE_TRIAL_PASS_MARKS.md. RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/pace/pace-measure.ts <arm,arm,...> <first repeat> <repeats> <out.json> [--model=<values.json>] [--cases=N]
 *
 * Several arms may be named, separated by commas. One repeat is the 100 frozen set-ups on one seed suffix. Arms:
 *   old          calibrated-t20-04, captain V6 on both sides
 *   new          the candidate and its captain on both sides
 *   plain        `new` with every express bowler given an ordinary fast bowler's speed (M1)
 *   swap-base, swap-express, swap-fearsome   the tested side's first FAST bowler at an ordinary, express or 160 speed (M2)
 *   stress       swap-fearsome with that bowler's stamina rating at 85 and that side always flat out (M4)
 *   always-MAXIMUM, always-NORMAL, always-CONSERVE   one side with a fixed effort, each seed played both ways round (M3)
 *   unwatched    the candidate with one plan an over on both sides (M5)
 * The output is a working file and is not committed; pace-summary.ts reads it. Deterministic: no clock in the output.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { BowlingSpeedRange } from "@lcxxvi/data/bowling-speed";
import type { FrozenT20Setup } from "@lcxxvi/simulation";
import { seededCase } from "../../tactical-directives/td-game.js";
import { releaseSetupFor } from "../../stage-c/t2004/t2004-release.js";
import { playPaceMatch, rangesFor, type Captain, type PaceMatch, type PaceMatchResult } from "./pace-game.js";
import { PACE_C2, type PaceModel } from "./pace-model.js";

export const ORDINARY_FAST: BowlingSpeedRange = { speedClass: "FAST", normal: 1380, best: 1420 };
export const ORDINARY_EXPRESS: BowlingSpeedRange = { speedClass: "EXPRESS", normal: 1470, best: 1530 };
export const PAST_160: BowlingSpeedRange = { speedClass: "EXPRESS", normal: 1490, best: 1615 };

export type MatchSummary = {
  seed: string; tested: string | null; bowler: string | null; winner: string | null;
  innings: { team: string; runs: number; wickets: number; balls: number }[];
  /** The tested bowler's figures. */
  spell: { balls: number; runs: number; wickets: number; fastOvers: number; /** The innings overs, from 0, in which they reached 160, and all they bowled. */ fastAt: number[]; bowledAt: number[]; staminaAfterFast: number[]; end: number } | null;
  /** The most overs any one bowler had with a ball at 160.0 or more. */
  mostFastOvers: number;
  effort: Record<string, number>; lowestStamina: number;
  /** Misses and edges, by whether the ball reached 160: [balls faced, misses and edges]. */
  contact: { quick: [number, number]; other: [number, number] };
};

export function summarise(seed: string, tested: string | null, bowler: string | null, r: PaceMatchResult): MatchSummary {
  const fast = new Map<string, Map<string, number>>();
  const effort: Record<string, number> = {};
  const contact: MatchSummary["contact"] = { quick: [0, 0], other: [0, 0] };
  r.rows.forEach((b) => {
    effort[b.effort] = (effort[b.effort] ?? 0) + 1;
    if (b.speed >= 1600) { const overs = fast.get(b.bowler) ?? new Map(); overs.set(`${b.inn}:${b.over}`, 1); fast.set(b.bowler, overs); }
    if (b.contact && b.speed >= 1200) { const c = b.speed >= 1600 ? contact.quick : contact.other; c[0] += 1; if (b.contact === "MISS" || b.contact === "EDGE") c[1] += 1; }
  });
  const mine = r.rows.filter((b) => b.bowler === bowler);
  const overs = [...new Set(mine.filter((b) => b.speed >= 1600).map((b) => b.over))];
  const next = (over: number) => mine.find((b) => b.over > over)?.staminaBefore ?? r.stamina.bp[bowler!]!;
  return {
    seed, tested, bowler, winner: r.session.core.result?.winnerTeamId ?? null,
    innings: r.session.core.innings.map((l) => ({ team: l.innings.battingTeamId, runs: l.innings.runs, wickets: l.innings.wickets, balls: l.innings.legalBalls })),
    spell: bowler === null ? null : { balls: mine.filter((b) => b.legal).length, runs: mine.reduce((a, b) => a + b.batRuns + b.wides + b.noBalls, 0),
      wickets: mine.filter((b) => b.wicket && b.wicket !== "RUN_OUT").length, fastOvers: overs.length, fastAt: overs, bowledAt: [...new Set(mine.map((b) => b.over))], staminaAfterFast: overs.map(next), end: r.stamina.bp[bowler]! },
    mostFastOvers: Math.max(0, ...[...fast.values()].map((o) => o.size)), effort, lowestStamina: Math.min(...r.rows.map((b) => b.staminaBefore)), contact,
  };
}

/** Setting a match up checks the whole world again, so arms measured together share it. */
const setups = new Map<string, FrozenT20Setup>();
function setupOf(raw: { seed: string }): FrozenT20Setup {
  const hit = setups.get(raw.seed) ?? releaseSetupFor(raw);
  setups.set(raw.seed, hit);
  return hit;
}

const firstFast = (setup: FrozenT20Setup, side: number) => [...setup.teams[side]!.xi].filter((p) => p.bowlingStyle === "FAST" && p.playerId !== setup.teams[side]!.keeperId)
  .sort((a, b) => (a.playerId < b.playerId ? -1 : 1))[0]?.playerId ?? null;

/** `extra` is for the ball choice trial only (scripts/step13/balls): what every match of the arm adds. Absent: no change. */
export function playArm(name: string, model: PaceModel, index: number, repeat: number, extra?: Readonly<{ setup: (raw: { seed: string }) => FrozenT20Setup; add: (setup: FrozenT20Setup) => Partial<PaceMatch> }>): MatchSummary[] {
  // "-plain" on any arm: the batters do not react to speed or tiredness. For diagnosis only.
  const plainBatting = name.endsWith("-plain"), arm = name.replace(/-plain$/, "");
  const raw = seededCase(index, repeat), setup = extra ? extra.setup(raw) : setupOf(raw), ids = setup.teams.map((t) => t.teamId);
  const captains = (c: Captain): Record<string, Captain> => Object.fromEntries(ids.map((id) => [id, { ...c, plainBatting }]));
  const extraFor = (rest: Partial<PaceMatch>): Partial<PaceMatch> => { const e = extra?.add(setup); return e ? { ...e, ranges: { ...e.ranges, ...rest.ranges } } : {}; };
  const play = (rest: Omit<PaceMatch, "setup">, tested: string | null = null, bowler: string | null = null) => summarise(raw.seed, tested, bowler, playPaceMatch({ setup, ...rest, ...extraFor(rest) }));
  if (arm === "old") return [play({ model: null, captains: captains({ kind: "V6" }) })];
  if (arm === "new") return [play({ model, captains: captains({ kind: "PACE" }) })];
  if (arm === "unwatched") return [play({ model, captains: captains({ kind: "PACE_UNWATCHED" }) })];
  if (arm === "plain") {
    const ranges = Object.fromEntries([...rangesFor(setup)].filter(([, r]) => r.speedClass === "EXPRESS").map(([id]) => [id, ORDINARY_FAST]));
    return [play({ model, captains: captains({ kind: "PACE" }), ranges })];
  }
  if (arm.startsWith("always-")) return ids.map((id) =>
    play({ model, captains: { ...captains({ kind: "PACE" }), [id]: { kind: "PACE", effort: arm.slice(7) as "MAXIMUM" } } }, id));
  const range = arm === "swap-base" ? ORDINARY_FAST : arm === "swap-express" ? ORDINARY_EXPRESS : arm === "swap-fearsome" || arm === "stress" ? PAST_160 : null;
  if (!range) throw new Error(`unknown arm ${arm}`);
  const wanted = (index + repeat) % 2, side = firstFast(setup, wanted) !== null ? wanted : 1 - wanted, bowler = firstFast(setup, side);
  if (bowler === null) return [];
  return [play({ model, ranges: { [bowler]: range }, ...(arm === "stress" ? { staminaRatings: { [bowler]: 85 } } : {}),
    captains: { ...captains({ kind: "PACE" }), ...(arm === "stress" ? { [ids[side]!]: { kind: "PACE", effort: "MAXIMUM" } as const } : {}) } }, ids[side]!, bowler)];
}

if (process.argv[1]?.endsWith("pace-measure.ts")) {
  const [arm, first, repeats, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!arm || !first || !repeats || !out) throw new Error("usage: pace-measure.ts <arm,arm,...> <first repeat> <repeats> <out.json> [--model=] [--cases=]");
  const model: PaceModel = flag("model") ? { ...PACE_C2, ...(JSON.parse(readFileSync(flag("model")!, "utf8")) as Partial<PaceModel>) } : PACE_C2;
  const arms = arm.split(","), started = Date.now(), rows: Record<string, MatchSummary[]> = Object.fromEntries(arms.map((a) => [a, []]));
  for (let r = Number(first); r < Number(first) + Number(repeats); r += 1) {
    for (let i = 0; i < Number(flag("cases") ?? 100); i += 1) for (const a of arms) rows[a]!.push(...playArm(a, model, i, r));
    setups.clear();
  }
  writeFileSync(out, JSON.stringify({ first: Number(first), repeats: Number(repeats), model, arms: rows }));
  console.error(`${arm}: ${Object.values(rows).map((x) => x.length).join(", ")} matches, ${Math.round((Date.now() - started) / 1000)} s`);
}
