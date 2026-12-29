/**
 * ADR 052: what an unusual moment does to a five-day match. The marks, written before the first run, and the results are in
 * docs/pavilion/step13/MOMENT_CONSEQUENCES_RED5.md. MEASURING ONLY: the game never imports this file.
 *
 * Paired matches. Each seed is played once without a moment, and once for each different consequence with the moment planned for
 * the same innings and over. Everything else is the same: the model synthetic-alpha-01, the suggested elevens, the five-day
 * tactical captain (tacticalRed5Step, balanced) on both sides, and the random numbers, which are addressed by the seed and the
 * number of the ball. The clubs and the ground come from the seed's number, and the innings and over from the game's own plan.
 *
 * Two savings, both checked by `--check`, which plays every match whole on the untouched engine and compares the scorecards:
 * a match with a moment starts from its partner at the start of the planned over, up to which the two are the same; and the
 * SHA-256 of each state, event and trace, which no ball ever reads, is left out by a load hook in this process only.
 *
 * With `--rain` the match also has the game's own seeded rain, applied at every chance as a player who always checks the weather
 * would. Without it these matches hardly ever run out of time, so time lost could not show what it does to draws.
 *
 *   node --import tsx scripts/moments/red5-measure.ts play <output.jsonl> <first seed> <seeds> [--rain] [--check]
 *   node --import tsx scripts/moments/red5-measure.ts pilot <output.jsonl>     speed and spread only, never a direction
 *   node --import tsx scripts/moments/red5-measure.ts summary <output.jsonl>
 */
import { appendFileSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import type { MatchMomentId, PlannedMoment, WorldPack } from "@lcxxvi/contracts";
import type { FrozenRed5Setup, Red5Session } from "@lcxxvi/simulation";

const fast = globalThis as { lcNoStateHash?: boolean };
registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/packages/simulation/dist/determinism.js")) return next(url, context);
    const source = readFileSync(new URL(url), "utf8"), from = "return sha256Hex(canonicalStateBytes(value));";
    if (source.split(from).length !== 2) throw new Error("HASH_HOOK");
    return { format: "module", shortCircuit: true, source: source.replace(from, `return globalThis.lcNoStateHash ? "${"0".repeat(64)}" : sha256Hex(canonicalStateBytes(value));`) };
  },
});
const { createRed5Session, executeRed5Command, nextSafeBoundaryWeatherInterruption, projectRed5Scorecard, validateRed5MomentResearchSetup } = await import("@lcxxvi/simulation");
const { suggestedEleven } = await import("@lcxxvi/data");
const { hashOf, planMoment, singleMatchMoment, consequenceOf } = await import("@lcxxvi/data/moments");
const { tacticalRed5Step } = await import("../../apps/batch/src/tactical-match.js");

/** One moment for each different set of figures. The balloon's are the bees'. */
const ARMS = ["tent", "bees", "toast", "dog", "sprinklers", "car"] as const satisfies readonly MatchMomentId[];
type Arm = (typeof ARMS)[number];
/** `won`: 0 the side batting first, 1 the other, null a draw or a tie. */
type Outcome = { won: 0 | 1 | null; draw: boolean; balls: number; day: number };
type ArmRow = Outcome & { over: number; stoppedDay: number };
type Row = { n: number; innings: number; over: number; reached: boolean; battingFirstWasIn: boolean; base: Outcome; arms: Partial<Record<Arm, ArmRow>>; lateLoss: number };

const [mode, file, ...rest] = process.argv.slice(2), rain = rest.includes("--rain");
if (!mode || !file) throw new Error("USAGE");

function player() {
  const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json"), world = JSON.parse(bytes.toString("utf8")) as WorldPack;
  const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")) as unknown;
  const template = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8")) as { setup: object };
  const pick = <T>(list: readonly T[], key: string): T => list[hashOf(key) % list.length]!;
  const setupOf = (n: number, planned: PlannedMoment | null): FrozenRed5Setup => {
    const seed = `red5-moments-${n}`, ids = world.teams.map((t) => t.teamId), first = pick(ids, `${seed}|a`), second = pick(ids.filter((id) => id !== first), `${seed}|b`), matchId = `measure-${n}`;
    const groundId = pick(world.grounds, `${seed}|ground`).groundId, teamIds = [first, second];
    return validateRed5MomentResearchSetup({
      ...template, setupVersion: "LC_RED5_SETUP_V2", moment: singleMatchMoment({ matchId, format: "RED_BALL", ground: groundId, teams: teamIds.map((id) => ({ id })) }),
      setup: { ...template.setup, gameId: `g-${n}`, matchId, seed, teamIds, groundId },
      selectedTeams: teamIds.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!), "RED_BALL") })),
    }, bytes, manifest, planned);
  };
  const play = (start: Red5Session, from?: { innings: number; over: number }): { end: Red5Session; kept: Red5Session | null } => {
    let s = start, kept: Red5Session | null = null;
    while (s.core.phase !== "COMPLETE") {
      // The last state before the ball that opens the planned over.
      if (from && s.core.phase === "READY" && s.core.activeInningsIndex === from.innings && s.core.innings[from.innings]!.innings.legalBalls === (from.over - 1) * 6) kept = s;
      if (s.revision > 3000) throw new Error("COMMAND_LIMIT");
      const wet = rain && nextSafeBoundaryWeatherInterruption({ session: s, appliedSegmentKeys: new Set(s.commands.flatMap((c) => /^weather-(d\d-s\d+)-r\d+$/.exec(c.commandId)?.[1] ?? [])) });
      s = executeRed5Command(s, wet ? wet.command : tacticalRed5Step(s)).session;
    }
    return { end: s, kept };
  };
  const outcome = (s: Red5Session): Outcome => {
    const r = s.core.result!, first = s.core.innings[0]!.innings.battingTeamId;
    return { won: r.winnerTeamId === null ? null : r.winnerTeamId === first ? 0 : 1, draw: r.kind === "DRAW", balls: s.core.innings.reduce((a, l) => a + l.innings.legalBalls, 0), day: s.core.clock.day };
  };
  return (n: number, check: boolean): Row => {
    const plan = planMoment("bees", "RED_BALL", `red5-moments-${n}|plan`);
    fast.lcNoStateHash = false;
    const setups = [null, ...ARMS].map((id) => setupOf(n, id && { id, innings: plan.innings, over: plan.over, consequence: consequenceOf(id, "RED_BALL") }));
    fast.lcNoStateHash = true;
    const { end, kept } = play(createRed5Session(setups[0]!), plan);
    const row: Row = { n, innings: plan.innings, over: plan.over, reached: kept !== null, battingFirstWasIn: plan.innings === 0, base: outcome(end), arms: {}, lateLoss: 0 };
    ARMS.forEach((arm, k) => {
      const setup = setups[k + 1]!, short = kept && play({ ...kept, setup }).end;
      if (short?.core.moment) {
        const m = short.core.moment;
        row.arms[arm] = { ...outcome(short), over: m.over, stoppedDay: m.stopped.day };
        if (m.consequence.minutesLost > 0 && m.stopped.day === 5) row.lateLoss += 1;
      }
      if (!check) return;
      fast.lcNoStateHash = false;
      const whole = play(createRed5Session(setup)).end;
      if (JSON.stringify(projectRed5Scorecard(whole)) !== JSON.stringify(projectRed5Scorecard(short ?? end)) || JSON.stringify(whole.core.moment) !== JSON.stringify(short?.core.moment ?? null)) throw new Error(`CHECK_FAILED ${n} ${arm}`);
      fast.lcNoStateHash = true;
    });
    return row;
  };
}
const rows = (): Row[] => readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Row);
const mean = (x: readonly number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** Mean and half of the 95% interval, in points out of 100. */
const points = (x: readonly number[]) => { const m = mean(x), v = x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1); return [100 * m, 196 * Math.sqrt(v / x.length)] as const; };
const say = ([m, h]: readonly [number, number]) => `${m >= 0 ? "+" : "-"}${Math.abs(m).toFixed(2)} (${(m - h).toFixed(2)} to ${(m + h).toFixed(2)})`;

if (mode === "play") {
  const first = Number(rest[0]), count = Number(rest[1]), one = player(), t = Date.now();
  for (let n = first; n < first + count; n += 1) appendFileSync(file, `${JSON.stringify(one(n, rest.includes("--check")))}\n`);
  console.log(`${count} seeds in ${((Date.now() - t) / 1000).toFixed(0)} s`);
} else if (mode === "pilot") {
  // How noisy a pair is, and nothing about which way it went.
  const all = rows();
  for (const arm of ARMS) { const r = all.filter((x) => x.arms[arm]); console.log(arm, "pairs", r.length, "of", all.length, "result changed in", r.filter((x) => x.arms[arm]!.won !== x.base.won).length, "half interval at 2,000 pairs", (196 * Math.sqrt(mean(r.map((x) => (Number(x.arms[arm]!.won === 0) - Number(x.base.won === 0)) ** 2)) / 2000)).toFixed(2)); }
} else {
  const all = rows(), of = (r: Row, o: Outcome, side: "first" | "in") => Number(o.won === (side === "first" || r.battingFirstWasIn ? 0 : 1));
  if (new Set(all.map((r) => r.n)).size !== all.length) throw new Error("SEED_TWICE");
  console.log(`seeds ${all.length}; last day ${all.filter((r) => r.base.day === 5).length}; reached the over ${all.filter((r) => r.reached).length}; drawn without a moment ${(100 * mean(all.map((r) => Number(r.base.draw)))).toFixed(1)}%; time lost on day five ${all.reduce((a, r) => a + r.lateLoss, 0)}`);
  console.log("arm | pairs | batting first wins | batting second wins | batting when it happened wins | draws | overs in the match | overs after the plan | result changed");
  const line = (name: string, pairs: { r: Row; a: ArmRow }[]) => {
    const d = (f: (r: Row, o: Outcome) => number) => say(points(pairs.map(({ r, a }) => f(r, a) - f(r, r.base))));
    console.log([name, pairs.length, d((r, o) => of(r, o, "first")), d((_, o) => Number(o.won === 1)), d((r, o) => of(r, o, "in")), d((_, o) => Number(o.draw)), mean(pairs.map(({ r, a }) => (a.balls - r.base.balls) / 6)).toFixed(2), mean(pairs.map(({ r, a }) => a.over - r.over)).toFixed(2), `${(100 * mean(pairs.map(({ r, a }) => Number(a.won !== r.base.won)))).toFixed(1)}%`].join(" | "));
  };
  const pairsOf = (arm: Arm) => all.flatMap((r) => { const a = r.arms[arm]; return a ? [{ r, a }] : []; });
  for (const arm of ARMS) line(arm, pairsOf(arm));
  // All kinds as the game draws them: five-day moments that count are bees, balloon, tent, toast, dog, sprinklers and car, one in seven each.
  // A seed counts once, with the mean of its arms, because its arms share one partner.
  const weight = (arm: Arm) => (arm === "bees" ? 2 : 1);
  const whole = (f: (r: Row, o: Outcome) => number) => say(points(all.flatMap((r) => { const got = ARMS.filter((arm) => r.arms[arm]); return got.length ? [got.reduce((s, arm) => s + weight(arm) * (f(r, r.arms[arm]!) - f(r, r.base)), 0) / got.reduce((s, arm) => s + weight(arm), 0)] : []; })));
  console.log(["all as drawn", "", whole((r, o) => of(r, o, "first")), whole((_, o) => Number(o.won === 1)), whole((r, o) => of(r, o, "in")), whole((_, o) => Number(o.draw))].join(" | "));
  // First-side wins less second-side wins: neither side gains when this is nothing.
  console.log("balance, first less second:", whole((_, o) => (o.won === 0 ? 1 : o.won === 1 ? -1 : 0)), "| in less out:", whole((r, o) => (o.won === null ? 0 : of(r, o, "in") ? 1 : -1)));
}
