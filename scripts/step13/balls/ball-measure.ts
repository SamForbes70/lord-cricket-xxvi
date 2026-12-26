/**
 * Ball choice trial: whole matches for docs/pavilion/step13/BALL_CHOICE_PASS_MARKS.md. RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/balls/ball-measure.ts <arm,arm,...> <first repeat> <repeats> <out.json> [--pack=<values.json>] [--model=<values.json>] [--from=N] [--cases=N]
 *
 * One repeat is the 100 frozen set-ups on one seed suffix. Arms:
 *   old, speed        calibrated-t20-04 with captain V6; the speed model with its captain. No ball choice (B1)
 *   new, unwatched    ball choice on both sides, watched and with one captain's plan an over (B1, B7b)
 *   untouched         as new, with both sides user sides that call nothing: the fingerprints must match new's (B7a)
 *   v-<caller>        one side bowls another way against bowler's choice, each seed played both ways round:
 *                     v-STOCK_GOOD, v-SIGNATURE, v-ALL_YORKERS, v-ALL_SHORT (B2a); v-plan-SWING, v-plan-YORKERS,
 *                     v-plan-SHORT, v-plan-CHANGE, v-STOCK_PLANNED (B2b); v-BEST (B8); v-RANDOM (B9)
 *   balls:<arm>       one of pace-measure.ts's arms with ball choice on both sides (B12)
 *   halen-160, halen-ordinary, halen-present, halen-without   Halen Orinmere picked for his side at three speeds, and his
 *                     side without him; only his side's matches are played (B14)
 * The output is a working file and is not committed; ball-summary.ts reads it. Deterministic: no clock in the output.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import type { FrozenT20Setup } from "@lcxxvi/simulation";
import type { BallPack, SpellPlan } from "@lcxxvi/data/balls";
import { seededCase } from "../../tactical-directives/td-game.js";
import { releaseSetupFor } from "../../stage-c/t2004/t2004-release.js";
import { playPaceMatch, type Captain } from "../pace/pace-game.js";
import { ORDINARY_FAST, PAST_160, playArm, summarise, type MatchSummary } from "../pace/pace-measure.js";
import type { PaceModel } from "../pace/pace-model.js";
import { ballHook, type BallLog, type Caller } from "./ball-game.js";
import { packFrom, paceModelFrom } from "./ball-values.js";

export type BallSummary = {
  seed: string; tested: string | null; winner: string | null;
  innings: { team: string; runs: number; wickets: number; balls: number }[];
  /** By kind and length aimed at: balls, came out, fooled, picked, wickets for the bowler, runs. */
  balls: Record<string, [number, number, number, number, number, number]>;
  /** Wickets for a bowler; those with two or more of the bowler's last three balls to that batter alike and another kind now. */
  setUps: [wickets: number, setUp: number];
  /** Fooled share by batter's ability, for a kind seen at most once in the last six and for one seen three times or more: [balls, fooled]. */
  surprise: Record<string, [number, number]>;
  largest: { bp: number; where: string };
  /** Of every ball as played, with its call. */
  fingerprint?: string;
};
const bowlerWicket = (w: string): boolean => w !== "" && w !== "RUN_OUT";
function ballFigures(log: BallLog): Pick<BallSummary, "balls" | "setUps" | "surprise" | "largest"> {
  const balls: BallSummary["balls"] = {}, setUps: BallSummary["setUps"] = [0, 0], surprise: BallSummary["surprise"] = {};
  log.rows.forEach((r, i) => {
    const b = (balls[`${r.kind} ${r.aimed}`] ??= [0, 0, 0, 0, 0, 0]);
    b[0] += 1; b[1] += r.cameOut ? 1 : 0; b[2] += r.read === "FOOLED" ? 1 : 0; b[3] += r.read === "PICKED" ? 1 : 0; b[4] += bowlerWicket(r.wicket) ? 1 : 0; b[5] += r.runs;
    const before = log.rows.slice(0, i).filter((q) => q.inn === r.inn && q.bowler === r.bowler);
    if (bowlerWicket(r.wicket)) {
      const last = before.filter((q) => q.striker === r.striker).slice(-3).map((q) => q.facing);
      setUps[0] += 1; if (last.some((k) => k !== r.facing && last.filter((q) => q === k).length >= 2)) setUps[1] += 1;
    }
    const last6 = before.slice(-6), same = last6.filter((q) => q.facing === r.facing).length;
    if (last6.length === 6 && (same <= 1 || same >= 3)) { const c = (surprise[`${r.ability >= 60 ? "better" : "weaker"} ${same <= 1 ? "surprise" : "repeat"}`] ??= [0, 0]); c[0] += 1; c[1] += r.read === "FOOLED" ? 1 : 0; }
  });
  return { balls, setUps, surprise, largest: log.largest };
}

export const HALEN = { playerId: "p143", teamId: "team-08", range: PAST_160 } as const;
/** His side with him in place of its specialist bowler with the lowest bowling score, batting last. */
export const setupWithHalen = (raw: unknown): FrozenT20Setup => releaseSetupFor(raw, (teamId, eleven, players) => {
  if (teamId !== HALEN.teamId || eleven.playerIds.includes(HALEN.playerId)) return eleven;
  // The suggested-eleven rule's own bowling score.
  const score = (id: string) => { const k = players.get(id)!.skills.T20; return k.control + k.movement + k.variation; };
  const out = eleven.playerIds.filter((id) => players.get(id)!.role === "BOWLER").sort((a, b) => score(a) - score(b) || (a < b ? -1 : 1))[0]!;
  return { ...eleven, playerIds: [...eleven.playerIds.filter((id) => id !== out), HALEN.playerId] };
});
/** He is a 160 bowler in every arm that has speeds. */
export const HALEN_RANGES = { [HALEN.playerId]: HALEN.range };

export function callerOf(name: string): Caller {
  if (name.startsWith("plan-")) return { kind: "USER", plan: name.slice(5) as SpellPlan };
  return { kind: name } as Caller;
}
export function playBallArm(arm: string, pack: BallPack, model: PaceModel, setup: FrozenT20Setup, seed: string): BallSummary[] {
  const ids = setup.teams.map((t) => t.teamId), both = <T,>(x: T): Record<string, T> => Object.fromEntries(ids.map((id) => [id, x]));
  const play = (captain: Captain, callers: Record<string, Caller> | null, on: PaceModel | null = model, tested: string | null = null): BallSummary => {
    const trial = callers ? ballHook({ pack, callers }) : null;
    const { session, rows } = playPaceMatch({ setup, model: on, captains: both(captain), ranges: HALEN_RANGES, ...(trial ? { balls: trial.hook } : {}) });
    return { seed, tested, winner: session.core.result?.winnerTeamId ?? null,
      innings: session.core.innings.map((l) => ({ team: l.innings.battingTeamId, runs: l.innings.runs, wickets: l.innings.wickets, balls: l.innings.legalBalls })), ...ballFigures(trial?.log ?? { rows: [], largest: { bp: 0, where: "" } }),
      fingerprint: createHash("sha256").update(JSON.stringify([rows, trial?.log.rows ?? []])).digest("hex") };
  };
  const own: Caller = { kind: "BOWLER" };
  if (arm === "old") return [play({ kind: "V6" }, null, null)];
  if (arm === "speed") return [play({ kind: "PACE" }, null)];
  if (arm === "new") return [play({ kind: "PACE" }, both(own))];
  if (arm === "untouched") return [play({ kind: "PACE" }, both({ kind: "USER" }))];
  if (arm === "unwatched") return [play({ kind: "PACE_UNWATCHED" }, both(own))];
  if (!arm.startsWith("v-")) throw new Error(`unknown arm ${arm}`);
  const caller = callerOf(arm.slice(2));
  return ids.map((id) => play({ kind: "PACE" }, { ...both(own), [id]: caller }, model, id));
}

/** B14: nothing when his side is not playing. `balls` holds only the balls he bowled. */
export function playHalenArm(arm: string, pack: BallPack, model: PaceModel, raw: { seed: string }): { match: MatchSummary; balls: BallSummary } | null {
  const without = arm === "halen-without", usual = releaseSetupFor(raw);
  if (!usual.teams.some((t) => t.teamId === HALEN.teamId)) return null;
  const setup = without ? usual : setupWithHalen(raw), ids = setup.teams.map((t) => t.teamId);
  const trial = ballHook({ pack, callers: Object.fromEntries(ids.map((id) => [id, { kind: "BOWLER" }])) });
  const range = arm === "halen-160" ? HALEN.range : arm === "halen-ordinary" ? ORDINARY_FAST : null;
  if (!range && !without && arm !== "halen-present") throw new Error(`unknown arm ${arm}`);
  const result = playPaceMatch({ setup, model, captains: Object.fromEntries(ids.map((id) => [id, { kind: "PACE" }])), balls: trial.hook, ...(range ? { ranges: { [HALEN.playerId]: range } } : {}) });
  const match = summarise(raw.seed, HALEN.teamId, without ? null : HALEN.playerId, result);
  return { match, balls: { seed: raw.seed, tested: HALEN.teamId, winner: match.winner, innings: match.innings,
    ...ballFigures({ ...trial.log, rows: trial.log.rows.filter((r) => r.bowler === HALEN.playerId) }) } };
}

if (process.argv[1]?.endsWith("ball-measure.ts")) {
  const [names, first, repeats, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!names || !first || !repeats || !out) throw new Error("usage: ball-measure.ts <arm,arm,...> <first repeat> <repeats> <out.json>");
  const json = (path: string | undefined): object => (path ? (JSON.parse(readFileSync(path, "utf8")) as object) : {});
  const pack = packFrom(json(flag("pack"))), model = paceModelFrom(json(flag("model"))), from = Number(flag("from") ?? 0), cases = Number(flag("cases") ?? 100), started = Date.now();
  const arms: Record<string, BallSummary[]> = {}, speedArms: Record<string, MatchSummary[]> = {}, limits: Record<string, number> = {};
  for (let r = Number(first); r < Number(first) + Number(repeats); r += 1) for (let i = from; i < Math.min(100, from + cases); i += 1) {
    const raw = seededCase(i, r), own = names.split(",").filter((a) => !a.startsWith("balls:") && !a.startsWith("halen-")), setup = own.length ? setupWithHalen(raw) : null;
    for (const arm of names.split(",")) {
      if (arm.startsWith("balls:")) {
        const logs: BallLog[] = [];
        (speedArms[arm] ??= []).push(...playArm(arm.slice(6), model, i, r, { setup: setupWithHalen, add: (s) => {
          const trial = ballHook({ pack, callers: Object.fromEntries(s.teams.map((t) => [t.teamId, { kind: "BOWLER" }])) });
          logs.push(trial.log);
          return { ranges: HALEN_RANGES, balls: trial.hook };
        } }));
        limits[arm] = Math.max(limits[arm] ?? 0, ...logs.map((l) => Math.abs(l.largest.bp)));
      }
      else if (arm.startsWith("halen-")) {
        const played = playHalenArm(arm, pack, model, raw);
        if (played) { (speedArms[arm] ??= []).push(played.match); (arms[arm] ??= []).push(played.balls); }
      } else (arms[arm] ??= []).push(...playBallArm(arm, pack, model, setup!, raw.seed));
    }
  }
  writeFileSync(out, JSON.stringify({ first: Number(first), repeats: Number(repeats), balls: arms, arms: speedArms, limits }));
  console.error(`${names}: ${[...Object.values(arms), ...Object.values(speedArms)].map((x) => x.length).join(", ")} matches, ${Math.round((Date.now() - started) / 1000)} s`);
}
