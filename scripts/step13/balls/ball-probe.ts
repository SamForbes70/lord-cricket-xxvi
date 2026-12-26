/**
 * Ball choice trial: the same ball bowled several ways on the same random numbers (marks B3 to B6). RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/balls/ball-probe.ts <mode> <first repeat> <matches> <out.json> [--pack=<values.json>] [--model=<values.json>] [--offset=N] [--every=N] [--salts=N] [--only=KIND,KIND]
 *
 * Modes: `worths` (thousandths of a run for 1,000 basis points), `moments` (situations for ball-tune.ts), `careless` (where a random caller loses), `tables` (what a length, and each outcome, is worth; for the chooser's numbers in the pack), `places` (B3),
 * `repeat` (B4), `ability` (B5), `conditions` (B6). Matches are played by the full model with every bowler choosing.
 * `--only` (places): just these kinds, on just the balls of bowlers who have one, for places that come up rarely.
 * Value to the bowling side = 6 runs a wicket less the runs. The output holds sums, so blocks can be added together.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { TAIL_BELOW, battingSkill } from "@lcxxvi/ai";
import { createT20Session, type FrozenT20Setup } from "@lcxxvi/simulation";
import { callsOf, ratedCalls, stockBall, type BallCall, type BallPack, type BallSet, type BallSituation, type BallTerms, type ChoiceView } from "@lcxxvi/data/balls";
import { seededCase } from "../../tactical-directives/td-game.js";
import { generateResearchDelivery } from "../../stage-d/odi-research-generator.js";
import { playPaceMatch } from "../pace/pace-game.js";
import { HALEN_RANGES, setupWithHalen } from "./ball-measure.js";
import { ballHook, type BallProbe } from "./ball-game.js";
import { packFrom, paceModelFrom } from "./ball-values.js";

/** Sums of one measure: number, total, total of squares. */
export type Cell = [n: number, sum: number, squares: number];
export type ProbeOut = { mode: string; matches: number; cells: Record<string, Cell>; moments?: Moment[] };
/** One ball about to be bowled, kept for ball-tune.ts. */
export type Moment = { situation: BallSituation; view: ChoiceView; set: BallSet; turnBp: number; seamBp: number; attemptOrdinal: number; matchId: string; planned: BallCall["length"]; tail: boolean; repeats: { YORKER: number; SHORT: number } };
/** The pitch as the match starts. */
export const startOf = (setup: FrozenT20Setup): Readonly<{ turnBp: number; seamBp: number }> => createT20Session(setup).core.pitch;

const WORTH_TESTS: readonly (readonly [string, BallTerms])[] = [...(["MISS", "EDGE", "PAD", "GROUND", "AERIAL"] as const).map((k) => [k, { contact: { [k]: 3000 } }] as const),
  ...(["0", "4", "6"] as const).map((k) => [k, { runs: { [k]: 3000 } }] as const), ...(["BOWLED", "LBW"] as const).map((k) => [k, { dismissal: { [k]: 3000 } }] as const)];
type Bowled = { runs: number; wicket: number; value: number; executed: string; contact: string; masses: Record<string, number> };
export function runProbe(mode: string, first: number, matches: number, offset: number, every: number, salts: number, pack: BallPack, model: ReturnType<typeof paceModelFrom>, only: readonly string[] = []): ProbeOut {
  const cells: Record<string, Cell> = {}, moments: Moment[] = [];
  const note = (key: string, x: number) => { const c = (cells[key] ??= [0, 0, 0]); c[0] += 1; c[1] += x; c[2] += x * x; };
  const setups = Array.from({ length: matches }, (_, i) => setupWithHalen(seededCase(((offset + i) * 7) % 100, first + Math.floor((offset + i) / 100))));
  let count = 0, start = { turnBp: 0, seamBp: 0 };
  const probe: BallProbe = (x) => {
    if (only.length && !x.set.some((b) => only.includes(b.kind))) return;
    count += 1;
    if (count % every !== 0) return;
    const { moment: m, tools, set, view, bowler } = x;
    for (let k = 0; k < salts; k += 1) {
      const salt = k === 0 ? "" : `|p${k}`;
      const bowl = (call: BallCall, other: Parameters<typeof x.componentsOf>[2] = {}, extraRepeats = 0): Bowled => {
        const b = other.bowler ?? bowler;
        const ball = { ...tools.ball, intendedLength: call.length, repeatedLengthBalls: m.repeated(call.length) + extraRepeats, speedShift: pack.kinds[call.kind].speedTenths };
        const request = { ...tools.request, seed: `${String(tools.request.seed)}${salt}`, bowling: { ...(tools.request.bowling as object), intendedLength: call.length, controlRating: b.control, movementRating: b.movement, variationRating: b.variation } };
        const g = generateResearchDelivery({ request, variationRating: b.variation }, x.componentsOf(call, ball, { ...other, salt }));
        const r = g.resolution as { legality: string; executedLength: string; batRuns?: number; completedRuns?: number; dismissal?: { kind: string } | null };
        const contact = g.trace.find((d) => d.stageName === "contact");
        const total = contact ? contact.categories.reduce((a, c) => a + Number(c.mass), 0) : 1;
        const runs = (r.batRuns || r.completedRuns || 0) + (r.legality === "LEGAL" ? 0 : 1), wicket = r.dismissal ? 1 : 0;
        return { runs, wicket, value: 6 * wicket - runs, executed: r.executedLength, contact: contact?.selectedCategoryId ?? "WIDE", masses: Object.fromEntries((contact?.categories ?? []).map((c) => [c.id, Number(c.mass) / total])) };
      };
      const attack = m.aggression >= 3 ? "attack" : "calm", stage = m.legalBalls < 36 ? "POWERPLAY" : m.legalBalls < 90 ? "MIDDLE" : "DEATH";
      const stock = stockBall(bowler.style), pace = stock === "STRAIGHT";
      if (mode === "moments") {
        if (k === 0) moments.push({ situation: x.situation, view: x.view, set: [...set], turnBp: start.turnBp, seamBp: start.seamBp, attemptOrdinal: m.attemptOrdinal, matchId: m.setup.matchId, planned: m.plannedLength,
          tail: battingSkill(m.striker.skills.T20) < TAIL_BELOW, repeats: { YORKER: m.repeated("YORKER"), SHORT: m.repeated("SHORT") } });
        continue;
      }
      if (mode === "tables") {
        for (const length of pack.kinds[stock].aims) {
          const r = bowl({ kind: stock, length }, { pack: bare }, -m.repeated(length));
          note(`length|${pace ? "pace" : "spin"}|${stage}|${attack}|${r.executed}`, r.value);
          if (r.contact !== "WIDE" && r.executed === length) { note(`contact|${length}|${r.contact}`, r.value); for (const [c, p] of Object.entries(r.masses)) note(`mass|${length}|${c}`, p); }
        }
        continue;
      }
      if (mode === "worths") {
        for (const length of ["GOOD", "SHORT"] as const) {
          const call: BallCall = { kind: stock, length }, plain = bowl(call, { pack: bare }, -m.repeated(length));
          for (const [name, t] of WORTH_TESTS) { const r = bowl(call, { pack: { ...bare, centre: { PACE: t, SPIN: t } } }, -m.repeated(length)); if (r.executed === length) note(`${length}|${name}`, (1000 * (r.value - plain.value)) / 3); }
        }
        continue;
      }
      if (mode === "careless") {
        // Each cell's sum over the whole count of "all" is that call's part of a random caller's loss, in runs an over.
        const own = bowl(x.choiceOf()).value, calls = callsOf(pack, set), side = pace ? "pace" : "spin", state = attack === "attack" ? "attacking" : m.aggression <= 1 ? "defending" : "steady";
        let total = 0;
        for (const call of calls) { const d = (6 * (bowl(call).value - own)) / calls.length; total += d; for (const key of [`${side} length ${call.length}`, `${side} ${call.kind}`, `${side} ${stage}`, `${side} ${state}`]) note(key, d); }
        note("all", total); note(`all ${side}`, total);
        continue;
      }
      if (mode === "ability") {
        const as = (r: number) => ({ ...bowler, control: r, variation: r }), stockCall: BallCall = { kind: stock, length: "GOOD" };
        const gain = (r: number) => { const b = as(r); return 6 * (bowl(x.choiceOf(b), { bowler: b }).value - bowl(stockCall, { bowler: b }).value); };
        const good = gain(75), poor = gain(50);
        note("75", good); note("50", poor); note("75 less 50", good - poor);
        continue;
      }
      const rated = ratedCalls(pack, view, set);
      const bestOf = new Map<string, BallCall>(); for (const r of rated) if (!bestOf.has(r.call.kind)) bestOf.set(r.call.kind, r.call);
      const last6 = x.history.slice(-6);
      if (mode === "conditions") {
        const odds = (r: Bowled) => (r.masses.MISS ?? 0) + (r.masses.EDGE ?? 0) + (r.masses.PAD ?? 0);
        const where = m.legalBalls < 18 ? "overs 1 to 3" : m.legalBalls >= 54 && m.legalBalls < 90 ? "overs 10 to 15" : null;
        const swinger = set.find((b) => b.kind === "OUTSWINGER" || b.kind === "INSWINGER");
        if (swinger && where) for (const length of ["FULL", "GOOD"] as const) { const a = bowl({ kind: swinger.kind, length }), b = bowl({ kind: "STRAIGHT", length }); if (a.contact !== "WIDE" && b.contact !== "WIDE") { note(`swing|${where}|on`, odds(a)); note(`swing|${where}|off`, odds(b)); } }
        if (!pace) { const a = bowl({ kind: "BREAK", length: "GOOD" }), b = bowl({ kind: "BREAK", length: "GOOD" }, { pack: noTurn }); if (a.contact !== "WIDE") { note(`turn|${m.turnBp}|on`, odds(a)); note(`turn|${m.turnBp}|off`, odds(b)); } }
        continue;
      }
      if (mode === "repeat") {
        const call = x.choiceOf(), others = [...bestOf.values()].filter((c) => c.kind !== call.kind).slice(0, 2);
        if (others.length === 0) continue;
        const pair = others.length === 2 ? others : [others[0]!, others[0]!], charged = call.length === "YORKER" || call.length === "SHORT";
        const seen = x.history.map((r) => ({ kind: r.facing, length: r.executed as BallCall["length"] }));
        const same = bowl(call, { seen: [...seen, call, call] }, charged ? 2 : 0), varied = bowl(call, { seen: [...seen, ...pair] }, charged ? pair.filter((c) => c.length === call.length).length : 0);
        if (same.contact === "WIDE") continue;
        const group = charged ? "yorker or short" : "full or good";
        for (const g of ["all", group]) { note(`${g}|same`, (same.masses.MISS ?? 0) + (same.masses.EDGE ?? 0)); note(`${g}|varied`, (varied.masses.MISS ?? 0) + (varied.masses.EDGE ?? 0)); }
        continue;
      }
      // places: every kind at the length the bowler would choose for it, and every length with the stock ball.
      const over = Math.floor(m.legalBalls / 6) + 1, tail = battingSkill(m.striker.skills.T20) < TAIL_BELOW, attacking = m.aggression >= 3;
      const kinds = new Map([...bestOf].map(([kind, call]) => [kind, bowl(call).value]));
      const lengths = new Map(pack.kinds[stock].aims.map((length) => [length as string, bowl({ kind: stock, length }).value]));
      const against = (values: Map<string, number>, key: string) => { const rest = [...values].filter(([k2]) => k2 !== key); return 6 * (values.get(key)! - rest.reduce((a, [, v]) => a + v, 0) / rest.length); };
      const ground = (what: "turn" | "seam") => `ground ${what} ${what === "turn" ? start.turnBp : start.seamBp}`;
      const inLast6 = (kind: string) => last6.filter((r) => r.facing === kind).length, previous = x.history[x.history.length - 1];
      const placesOf = (kind: string): string[] => {
        switch (kind) {
          case "STRAIGHT": return [...(tail ? ["good"] : []), ...(inLast6(kind) >= 3 ? ["poor"] : [])];
          case "BREAK": case "ARM_BALL": return [ground("turn")];
          case "OUTSWINGER": case "INSWINGER": return over <= 3 ? ["good"] : over >= 10 ? ["poor"] : [];
          case "OUT_SEAMER": case "IN_SEAMER": return [ground("seam")];
          case "OUT_CUTTER": case "IN_CUTTER": return over >= 10 ? ["good"] : over <= 3 ? ["poor"] : [];
          case "SLOWER": case "OVERSPINNER": case "QUICKER": return attacking ? ["good"] : ["poor"];
          case "BOUNCER": return inLast6(kind) === 0 ? ["good"] : previous?.facing === kind ? ["poor"] : [];
          default: return inLast6(kind) === 0 ? ["good"] : inLast6(kind) >= 2 ? ["poor"] : [];
        }
      };
      for (const kind of kinds.keys()) if (kinds.size > 1 && (only.length === 0 || only.includes(kind))) for (const place of [...placesOf(kind), "anywhere"]) note(`${kind}|${place}`, against(kinds, kind));
      if (only.length) continue;
      const lengthPlaces: Record<string, string[]> = {
        YORKER: over >= 16 ? ["good"] : [], FULL: over <= 3 ? ["good"] : over >= 16 ? ["poor"] : [], GOOD: over <= 15 ? ["good"] : attacking ? ["poor"] : [],
        SHORT: last6.every((r) => r.executed !== "SHORT") ? ["good"] : [],
      };
      if (previous && lengthPlaces[previous.executed] && (previous.executed === "YORKER" || previous.executed === "SHORT")) lengthPlaces[previous.executed]!.push("poor");
      for (const length of lengths.keys()) for (const place of [...lengthPlaces[length]!, "anywhere"]) note(`length ${length}|${place}`, against(lengths, length));
    }
  };
  // B6's straight-on spin ball: the same stock ball with nothing of its own.
  const noTurn: BallPack = { ...pack, kinds: { ...pack.kinds, BREAK: { ...pack.kinds.BREAK, own: { AWAY: {}, IN: {} } } }, failed: {} };
  // For the tables: what a length is worth with no ball terms at all, which the chooser then adds.
  const bare: BallPack = { ...noTurn, stage: { ...pack.stage, fullNewBall: {}, goodLateAttack: {} }, centre: { PACE: {}, SPIN: {} },
    fooled: Object.fromEntries(Object.keys(pack.fooled).map((k) => [k, {}])) as unknown as BallPack["fooled"] };
  for (const setup of setups) {
    start = startOf(setup);
    const { hook } = ballHook({ pack, callers: Object.fromEntries(setup.teams.map((t) => [t.teamId, { kind: "BOWLER" }])), probe });
    playPaceMatch({ setup, model, captains: Object.fromEntries(setup.teams.map((t) => [t.teamId, { kind: "PACE" }])), ranges: HALEN_RANGES, balls: hook });
  }
  return { mode, matches, cells, ...(mode === "moments" ? { moments } : {}) };
}

if (process.argv[1]?.endsWith("ball-probe.ts")) {
  const [mode, first, matches, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!mode || !first || !matches || !out) throw new Error("usage: ball-probe.ts <mode> <first repeat> <matches> <out.json>");
  const json = (path: string | undefined): object => (path ? (JSON.parse(readFileSync(path, "utf8")) as object) : {});
  const started = Date.now();
  const result = runProbe(mode, Number(first), Number(matches), Number(flag("offset") ?? 0), Number(flag("every") ?? 1), Number(flag("salts") ?? 1), packFrom(json(flag("pack"))), paceModelFrom(json(flag("model"))), flag("only")?.split(","));
  writeFileSync(out, JSON.stringify(result));
  console.error(`${mode}: ${matches} matches, ${Math.round((Date.now() - started) / 1000)} s`);
}
