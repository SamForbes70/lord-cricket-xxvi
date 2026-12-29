/**
 * ADR 052: what an unusual moment does to a one-day match. The marks, committed before any result was read, and the results are in
 * docs/pavilion/step13/MOMENT_CONSEQUENCES_ODI.md. MEASURING ONLY: the game never imports this file.
 *
 * Paired matches. Each seed is played once without a moment, and once for each kind of consequence in each innings with the
 * moment planned for the same over. Everything else is the same: model calibrated-odi-01, the suggested elevens, the one-day
 * tactical captain (adviseODICaptain, as the exhibition opponent) on both sides, and the random numbers, which are addressed by
 * the seed and the number of the ball. The clubs, the ground and the two overs come from the seed's number.
 *
 * Two savings, both checked by `--check`, which plays every match whole on the untouched engine and compares the scorecards:
 * a match with a moment starts from its partner at the start of the moment's over, up to which the two are the same; and the
 * SHA-256 of each state, event and trace, which no ball ever reads, is left out by a load hook in this process only.
 *
 *   node --import tsx scripts/moments/odi-measure.ts <output.json> <first seed> <seeds> [--check] [--kinds=OVERS_LOST,SCUFFED_PITCH] [--overs-lost=2,1]
 *
 * `--overs-lost` tries other sizes of that one consequence beside each other. The game's own table is only read, never changed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import type { MomentConsequence, ODICommand, PlannedMoment, WorldPack } from "@lcxxvi/contracts";
import type { FrozenODISetup, ODISession } from "@lcxxvi/simulation";

const fast = globalThis as { lcNoStateHash?: boolean };
registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/packages/simulation/dist/determinism.js")) return next(url, context);
    const source = readFileSync(new URL(url), "utf8"), from = "return sha256Hex(canonicalStateBytes(value));";
    if (source.split(from).length !== 2) throw new Error("HASH_HOOK");
    return { format: "module", shortCircuit: true, source: source.replace(from, `return globalThis.lcNoStateHash ? "${"0".repeat(64)}" : sha256Hex(canonicalStateBytes(value));`) };
  },
});
const { createODISession, executeODICommand, odiMomentCore, projectODIScorecard, validateODIMomentResearchSetup } = await import("@lcxxvi/simulation");
const { CALIBRATED_ODI_01_MODEL_HASH, suggestedEleven } = await import("@lcxxvi/data");
const { hashOf, planMoment, singleMatchMoment, consequenceOf } = await import("@lcxxvi/data/moments");
const { tacticalODIStep } = await import("../../apps/batch/src/tactical-match.js");

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json"), world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")) as unknown;
const template = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8")) as { setup: object };
/** One moment of each kind. The kinds with several moments (bees, balloon and tent; dog and sprinklers; toast and lights) share their figures. */
export const KINDS = { REST: "bees", DAMP_BALL: "dog", OVERS_LOST: "toast", SCUFFED_PITCH: "car" } as const;
type Kind = keyof typeof KINDS;
const pick = <T>(list: readonly T[], key: string): T => list[hashOf(key) % list.length]!;

function setupOf(n: number, planned: PlannedMoment | null): FrozenODISetup {
  const seed = `odi-moments-${n}`, ids = world.teams.map((t) => t.teamId), first = pick(ids, `${seed}|a`), second = pick(ids.filter((id) => id !== first), `${seed}|b`), matchId = `measure-${n}`;
  const groundId = pick(world.grounds, `${seed}|ground`).groundId, teamIds = [first, second];
  return validateODIMomentResearchSetup({
    ...template, setupVersion: "LC_ODI_SETUP_V3", modelHash: CALIBRATED_ODI_01_MODEL_HASH,
    moment: singleMatchMoment({ matchId, format: "ODI", ground: groundId, teams: teamIds.map((id) => ({ id })) }),
    setup: { ...template.setup, gameId: `g-${n}`, matchId, seed, teamIds, groundId, modelId: "calibrated-odi-01" },
    selectedTeams: teamIds.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!), "ODI") })),
  }, bytes, manifest, planned);
}
/** The over the game's own plan would give this seed in this innings. */
function overOf(n: number, innings: 0 | 1): number {
  for (let k = 0; ; k += 1) { const plan = planMoment("bees", "ODI", `odi-moments-${n}|${k}`); if (plan.innings === innings) return plan.over; }
}
const balls = (s: ODISession) => s.core.innings[s.core.activeInningsIndex]?.innings.legalBalls ?? 0;
function play(s: ODISession, keep: Map<string, ODISession> | null = null): ODISession {
  while (s.core.phase !== "COMPLETE") {
    const over = `${s.core.activeInningsIndex}|${balls(s) / 6}`;
    if (keep && s.core.innings.length > 0 && !keep.has(over)) keep.set(over, s);
    s = executeODICommand(s, tacticalODIStep(s) as ODICommand).session;
    if (fast.lcNoStateHash) s = { ...s, events: s.events.slice(-1), receipts: {}, commands: [] };
  }
  return s;
}
export type Line = { winner: number; runs: [number, number]; wickets: [number, number]; balls: [number, number]; moment: { over: number; target: { before: number; after: number } | null } | null };
function lineOf(s: ODISession): Line {
  const [a, b] = s.core.innings.map((l) => l.innings) as [ODISession["core"]["innings"][number]["innings"], ODISession["core"]["innings"][number]["innings"]], r = s.core.result!;
  return {
    /** 1 when the side that batted first won, 0 when the chasing side did, a half for a tie. */
    winner: r.kind !== "WIN" ? 0.5 : r.winnerTeamId === a.battingTeamId ? 1 : 0,
    runs: [a.runs, b.runs], wickets: [a.wickets, b.wickets], balls: [a.legalBalls, b.legalBalls],
    moment: s.core.moment ? { over: s.core.moment.over, target: s.core.moment.target } : null,
  };
}
export type Row = { n: number; firstNamedBatsFirst: boolean; without: Line; with: { kind: Kind; /** Overs lost on trial; absent for the table's own figure. */ size?: number; innings: 0 | 1; planned: number; line: Line }[] };

const [out, from, count] = [process.argv[2]!, Number(process.argv[3]), Number(process.argv[4])], check = process.argv.includes("--check");
const only = process.argv.find((a) => a.startsWith("--kinds="))?.slice(8).split(","), played = (Object.keys(KINDS) as Kind[]).filter((kind) => !only || only.includes(kind));
if (played.length === 0) throw new Error("NO_KIND");
const sizes = process.argv.find((a) => a.startsWith("--overs-lost="))?.slice(13).split(",").map(Number) ?? [];
if (sizes.some((n) => !Number.isInteger(n) || n < 1 || n > 10) || (sizes.length > 0 && !played.includes("OVERS_LOST"))) throw new Error("BAD_SIZE");
const tried = played.flatMap((kind): { kind: Kind; size?: number }[] => (kind === "OVERS_LOST" && sizes.length > 0 ? sizes.map((size) => ({ kind, size })) : [{ kind }]));
const rows: Row[] = [], started = Date.now();
for (let n = from; n < from + count; n += 1) {
  const keep = new Map<string, ODISession>();
  const plain = setupOf(n, null), trials = ([0, 1] as const).flatMap((innings) => tried.map(({ kind, size }) => {
    const table = consequenceOf(KINDS[kind], "ODI"), consequence: MomentConsequence = size === undefined ? table : { ...table, oversLost: size }, over = overOf(n, innings);
    return { kind, ...(size === undefined ? {} : { size }), innings, over, setup: setupOf(n, { id: KINDS[kind], innings, over, consequence }) };
  }));
  const fresh = createODISession(plain);
  fast.lcNoStateHash = true;
  const without = play(fresh, keep), row: Row = { n, firstNamedBatsFirst: without.core.battingFirstId === plain.teams[0].teamId, without: lineOf(without), with: [] };
  for (const t of trials) {
    const at = keep.get(`${t.innings}|${t.over - 1}`);
    // The innings ended before the moment's over, so the two matches are the same.
    const line = at ? lineOf(play({ ...at, setup: t.setup, core: { ...structuredClone(at.core), ...odiMomentCore(t.setup) } })) : row.without;
    row.with.push({ kind: t.kind, ...(t.size === undefined ? {} : { size: t.size }), innings: t.innings, planned: t.over, line });
  }
  fast.lcNoStateHash = false;
  if (check) for (const [i, setup] of [plain, ...trials.map((t) => t.setup)].entries()) {
    const whole = play(createODISession(setup)), expected = i === 0 ? row.without : row.with[i - 1]!.line;
    projectODIScorecard(whole);
    if (JSON.stringify(lineOf(whole)) !== JSON.stringify(expected)) throw new Error(`CHECK_FAILED ${n} ${i}`);
  }
  rows.push(row);
  if (rows.length % 25 === 0) writeFileSync(out, JSON.stringify(rows));
}
writeFileSync(out, JSON.stringify(rows));
console.log(`${rows.length} seeds, ${((Date.now() - started) / 1000).toFixed(0)} s${check ? ", every match checked against the whole engine" : ""}`);
