/**
 * What an unusual moment does to a T20 match (docs/pavilion/step13/T20_MOMENTS_MEASUREMENT.md, ADR 052): the game's own
 * engine, captain V9 on both sides, the same seeds with a moment and without.
 *
 *   node --import tsx scripts/step13/moments/t20-moments-measure.ts run <first repeat> <repeats> <out.json> [--from=N] [--cases=N] [--check]
 *   node --import tsx scripts/step13/moments/t20-moments-measure.ts read <out.json> [...]
 *
 * Each seed is one of the 100 frozen set-ups, with Halen Orinmere in Moonstone Bay's eleven. It is played once without a
 * moment, and once with each kind, whose innings and over come from the game's own draw. A match with a moment is the plain one
 * until that over, so it is played on from there; `--check` plays it from the first ball as well and compares every event.
 * Deterministic: no clock in the output. The output is a working file and is not committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { canonicalJson, type MatchMomentId, type PlannedMoment, type T20Command, type WorldPack } from "@lcxxvi/contracts";
import { consequenceOf, planMoment, singleMatchMoment } from "@lcxxvi/data/moments";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { createT20CorpusRequest, createT20Session, executeT20Command, fixtureAutopilotStep, MODEL_REGISTRY, validateT20MomentResearchSetup, type T20Session } from "@lcxxvi/simulation";
import { proposeOpponentT20Command } from "../../../apps/web/src/match/ai-opponent.js";
import { seededCase } from "../../tactical-directives/td-game.js";

/** One moment of each kind, and how many of the eleven moments are of that kind. */
export const KINDS = { rest: ["bees", 3], damp: ["dog", 2], lost: ["toast", 2], scuffed: ["car", 1] } as const satisfies Record<string, readonly [MatchMomentId, number]>;
type Kind = keyof typeof KINDS;
type End = Readonly<{ chase: number; runs: readonly [number, number]; balls: readonly [number, number] }>;
type Row = Readonly<{ seed: string; plain: End; with: Readonly<Record<Kind, End & { innings: number; over: number; happened: number | null }>> }>;

const model = MODEL_REGISTRY["calibrated-t20-05"], bytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), world = JSON.parse(new TextDecoder().decode(bytes)) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")), base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const byId = new Map(world.players.map((p) => [p.playerId, p]));

function start(raw: unknown, planned: PlannedMoment | null): T20Session {
  const request = createT20CorpusRequest(raw, base, world as never) as unknown as { modelHash: string; setup: { matchId: string; groundId: string; teamIds: string[] }; selectedTeams: { teamId: string }[] };
  const selectedTeams = request.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedElevenT2005(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), world.packId) }));
  const { matchId, groundId, teamIds } = request.setup, moment = singleMatchMoment({ matchId, format: "T20", ground: groundId, teams: teamIds.map((id) => ({ id })) });
  return createT20Session(validateT20MomentResearchSetup({ ...request, selectedTeams, setupVersion: "LC_T20_SETUP_V5", setup: { ...request.setup, modelId: model.modelId }, modelHash: model.modelHash, moment }, bytes, manifest, planned));
}
function play(from: T20Session, seen: (s: T20Session) => void = () => undefined): T20Session {
  let s = from;
  while (s.core.phase !== "COMPLETE") {
    if (s.revision > 4000) throw new Error("no progress");
    seen(s);
    const proposed = s.setup.teams.reduce<T20Command | null>((had, t) => had ?? proposeOpponentT20Command(s, t.teamId, undefined, false, false, { version: "V9" }), null);
    s = executeT20Command(s, proposed ?? (s.core.phase === "READY"
      ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" }, commandId: `m-${s.revision + 1}`, expectedRevision: s.revision } as T20Command : fixtureAutopilotStep(s))).session;
  }
  return s;
}
const end = (s: T20Session): End => {
  const [a, b] = s.core.innings.map((l) => l.innings) as [T20Session["core"]["innings"][0]["innings"], T20Session["core"]["innings"][0]["innings"]], w = s.core.result!.winnerTeamId;
  return { chase: w === null ? 0.5 : w === b.battingTeamId ? 1 : 0, runs: [a.runs, b.runs], balls: [a.legalBalls, b.legalBalls] };
};
const story = (s: T20Session) => canonicalJson(s.events.map((e) => [e.type, e.payload]));

function one(index: number, repeat: number, check: boolean): Row {
  const raw = seededCase(index, repeat), kinds = Object.keys(KINDS) as Kind[];
  const plans = Object.fromEntries(kinds.map((k) => { const id = KINDS[k][0]; return [k, { ...planMoment(id, "T20", `measure|${raw.seed}|${k}`), consequence: consequenceOf(id, "T20") }]; })) as Record<Kind, PlannedMoment>;
  const from: Partial<Record<Kind, T20Session>> = {};
  const plain = play(start(raw, null), (s) => {
    const i = s.core.innings[s.core.activeInningsIndex]?.innings;
    // The last look before the planned over's first legal ball is bowled.
    if (i && s.core.phase === "READY") for (const k of kinds) if (i.index === plans[k].innings && i.legalBalls <= (plans[k].over - 1) * 6) from[k] = s;
  });
  const rows = Object.fromEntries(kinds.map((k) => {
    const fresh = start(raw, plans[k]), at = from[k];
    let s: T20Session | null = null;
    // An innings that ended before the over never has the moment: the match is the plain one.
    if (at) s = play({ ...at, setup: fresh.setup, executionManifest: fresh.executionManifest, core: { ...at.core, setupHash: fresh.core.setupHash } });
    if (check && story(play(fresh)) !== story(s ?? plain)) throw new Error(`${raw.seed} ${k}: playing on is not the same as playing it all`);
    return [k, { ...end(s ?? plain), innings: plans[k].innings, over: plans[k].over, happened: s?.core.moment?.over ?? null }];
  })) as Row["with"];
  return { seed: raw.seed, plain: end(plain), with: rows };
}

const [mode, ...rest] = process.argv.slice(2), files = rest.filter((a) => !a.startsWith("--")), option = (name: string, other: number) => Number(rest.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? other);
if (mode === "run") {
  const rows: Row[] = [], from = option("from", 0), cases = option("cases", 100);
  for (let repeat = Number(files[0]); repeat < Number(files[0]) + Number(files[1]); repeat += 1) {
    for (let i = from; i < from + cases; i += 1) rows.push(one(i, repeat, rest.includes("--check")));
    writeFileSync(files[2]!, JSON.stringify(rows));
  }
} else if (mode === "read") {
  const rows = files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")) as Row[]), mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  if (new Set(rows.map((r) => r.seed)).size !== rows.length) throw new Error("a seed is counted twice");
  const show = (label: string, xs: number[], scale = 100) => {
    const m = mean(xs), h = 1.96 * Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) / xs.length);
    console.log(`${label}: ${(m * scale).toFixed(2)} (${((m - h) * scale).toFixed(2)} to ${((m + h) * scale).toFixed(2)}), ${xs.length} seeds`);
  };
  const kinds = Object.keys(KINDS) as Kind[], total = kinds.reduce((n, k) => n + KINDS[k][1], 0), change = (r: Row, k: Kind) => r.with[k].chase - r.plain.chase;
  show("chases won in 100, no moment", rows.map((r) => r.plain.chase));
  for (const k of kinds) {
    show(`M1 ${k}: chases won in 100, with less without`, rows.map((r) => change(r, k)));
    for (const innings of [0, 1]) show(`   ${k}, innings ${innings + 1}`, rows.filter((r) => r.with[k].innings === innings).map((r) => change(r, k)));
    console.log(`   it happened in ${(100 * mean(rows.map((r) => (r.with[k].happened === null ? 0 : 1)))).toFixed(1)} matches in 100, and changed the winner in ${(100 * mean(rows.map((r) => (change(r, k) === 0 ? 0 : 1)))).toFixed(1)}`);
    for (const innings of [0, 1]) show(`   ${k}, innings ${innings + 1} runs, moment in innings 1`, rows.filter((r) => r.with[k].innings === 0).map((r) => r.with[k].runs[innings]! - r.plain.runs[innings]!), 1);
  }
  show("M2 all kinds together, by how often each comes", rows.map((r) => kinds.reduce((n, k) => n + change(r, k) * KINDS[k][1], 0) / total));
} else throw new Error("usage: run <first repeat> <repeats> <out.json> | read <out.json> [...]");
