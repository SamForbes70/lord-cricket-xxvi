/**
 * The last check of calibrated-t20-05 before release (docs/pavilion/step13/T20_05_V9_CHECK.md): the game's own engine and the
 * computer captain people will play against, on seeds used for nothing else.
 *
 *   node --import tsx scripts/step13/v9/v9-check.ts run <first repeat> <repeats> <out.json> [--from=N] [--cases=N]
 *   node --import tsx scripts/step13/v9/v9-check.ts read <out.json> [...]
 *
 * Each seed is one of the 100 frozen set-ups, with Halen Orinmere in Moonstone Bay's eleven in every arm:
 *   old     calibrated-t20-04, captain V8 on both sides: the game as it is today
 *   new     calibrated-t20-05, captain V9 on both sides
 *   chaseV8 new's first innings, then the chase played again with the batting side captained by V8, against V9's bowling
 * Deterministic: no clock in the output. The output is a working file and is not committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { T20Command, WorldPack } from "@lcxxvi/contracts";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { createT20CorpusRequest, createT20Session, executeT20Command, fixtureAutopilotStep, MODEL_REGISTRY, recordedBalls, validateUnreleasedT20MatchSetup, type FrozenT20Setup, type T20Session } from "@lcxxvi/simulation";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../../apps/web/src/match/ai-opponent.js";
import { seededCase } from "../../tactical-directives/td-game.js";
import { setupWithHalen } from "../balls/ball-measure.js";

type Row = Readonly<{ seed: string; first: readonly [runs: number, wickets: number]; old: readonly [runs: number, wickets: number]; won: Readonly<{ old: number; new: number; chaseV8: number }>; overs160: number; largest160: string }>;
const model = MODEL_REGISTRY["calibrated-t20-05"];
const bytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), world = JSON.parse(new TextDecoder().decode(bytes)) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")), base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const byId = new Map(world.players.map((p) => [p.playerId, p]));

function newSetup(raw: unknown): FrozenT20Setup {
  const request = createT20CorpusRequest(raw, base, world as never) as unknown as { setupVersion: string; modelHash: string; setup: Record<string, unknown>; selectedTeams: { teamId: string }[] };
  request.selectedTeams = request.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedElevenT2005(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), world.packId) }));
  return validateUnreleasedT20MatchSetup({ ...request, setupVersion: "LC_T20_SETUP_V4", setup: { ...request.setup, modelId: model.modelId }, modelHash: model.modelHash }, bytes, manifest);
}
/** Plays on as the match screen does: each side's captain is asked before every ball. */
function play(from: T20Session, captain: (teamId: string) => T20OpponentCaptain, until: (s: T20Session) => boolean = () => false): T20Session {
  let s = from;
  while (s.core.phase !== "COMPLETE" && !until(s)) {
    if (s.revision > 4000) throw new Error("no progress");
    const proposed = s.setup.teams.reduce<T20Command | null>((had, t) => had ?? proposeOpponentT20Command(s, t.teamId, undefined, false, false, captain(t.teamId)), null);
    s = executeT20Command(s, proposed ?? (s.core.phase === "READY"
      ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" }, commandId: `v9-${s.revision + 1}`, expectedRevision: s.revision } as T20Command : fixtureAutopilotStep(s))).session;
  }
  return s;
}
const V8 = () => ({ version: "V8" }) as const, V9 = () => ({ version: "V9" }) as const;
const score = (s: T20Session): [number, number] => [s.core.innings[0]!.innings.runs, s.core.innings[0]!.innings.wickets];
const chased = (s: T20Session): number => { const w = s.core.result?.winnerTeamId ?? null; return w === null ? 0.5 : w === s.core.innings[1]!.innings.battingTeamId ? 1 : 0; };

function one(index: number, repeat: number): Row {
  const raw = seededCase(index, repeat), old = play(createT20Session(setupWithHalen(raw)), V8);
  const half = play(createT20Session(newSetup(raw)), V9, (s) => s.core.activeInningsIndex === 1), chasing = half.core.innings[1]!.innings.battingTeamId;
  const now = play(half, V9), other = play(half, (id) => (id === chasing ? V8() : V9()));
  const overs = new Map<string, Set<string>>();
  for (const s of [now, other]) for (const b of recordedBalls(s.events)) if (b.speedTenths >= 1600) {
    const key = `${s === now ? "new" : "chaseV8"} ${b.bowlerId}`; overs.set(key, (overs.get(key) ?? new Set()).add(`${b.inningsIndex} ${Math.floor(b.legalBallsBefore / 6)}`));
  }
  const most = [...overs].sort((a, b) => b[1].size - a[1].size)[0];
  return { seed: now.setup.seed, first: score(now), old: score(old), won: { old: chased(old), new: chased(now), chaseV8: chased(other) }, overs160: most?.[1].size ?? 0, largest160: most?.[0] ?? "" };
}

const [mode, ...rest] = process.argv.slice(2), files = rest.filter((a) => !a.startsWith("--")), option = (name: string, other: number) => Number(rest.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? other);
if (mode === "run") {
  const rows: Row[] = [], from = option("from", 0), cases = option("cases", 100);
  for (let repeat = Number(files[0]); repeat < Number(files[0]) + Number(files[1]); repeat += 1) for (let i = from; i < from + cases; i += 1) rows.push(one(i, repeat));
  writeFileSync(files[2]!, JSON.stringify(rows));
} else {
  const rows = files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")) as Row[]), mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  if (new Set(rows.map((r) => r.seed)).size !== rows.length) throw new Error("a seed is counted twice");
  const show = (label: string, xs: number[], scale = 1) => {
    const m = mean(xs), h = 1.96 * Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) / xs.length);
    console.log(`${label}: ${(m * scale).toFixed(2)} (${((m - h) * scale).toFixed(2)} to ${((m + h) * scale).toFixed(2)})`);
  };
  console.log(`${rows.length} seeds`);
  show("first innings, old", rows.map((r) => r.old[0])); show("first innings, new", rows.map((r) => r.first[0]));
  show("C1 first innings runs, new less old", rows.map((r) => r.first[0] - r.old[0])); show("C1 wickets, new less old", rows.map((r) => r.first[1] - r.old[1]));
  show("chases won in 100, old", rows.map((r) => r.won.old), 100); show("chases won in 100, new", rows.map((r) => r.won.new), 100);
  show("C1 chases won in 100, new less old", rows.map((r) => r.won.new - r.won.old), 100);
  show("C2 chases won in 100, V9 less V8", rows.map((r) => r.won.new - r.won.chaseV8), 100);
  console.log(`C3 most overs with a ball at 160 by one bowler in a match: ${Math.max(...rows.map((r) => r.overs160))}`);
}
