/**
 * Stage C research: play one arm with a `calibrated-t20-04` research candidate and write its per-match records
 * (the directive research's record format, so scripts/tactical-directives/td-summary.ts `summariseArm` pairs them), and,
 * with `--balls=<file>`, every ball in the column layout of scripts/stage-c/c1-game-balls.ts plus field and length
 * columns (for t2004-realism.py). docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md section 2.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-measure.ts <out.json> <arm> [--field=01|02|02-unmirrored] [--k=bp]
 *        [--off=bp] [--leg=0|1] [--reference=calibrated-t20-03] [--repeats=N] [--first-repeat=F] [--balls=<file.json>]
 *        [--scope=over|spell] [--cap=N] [--offb=bp] [--offdiv=D] [--refit=<values.json>] [--offrun=bp]
 *
 * The last five are round 2's (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md): T2 counted over the spell with a
 * cap, the off-stump bowled and lbw share b, the off-stump run-cost divisor, and a JSON file of refitted delivery values
 * (an object { "RING.0": bp, ... }, or { "refit": { ... } }). Absent, each is round 1's behaviour. Round 3
 * (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md): the refit file may also name `TP`, the skill component's timing
 * and power on a four and a six, and `--offrun` sets the off-stump run cost on a four directly. Absent, round 2's behaviour.
 * Round 4 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md): the refit file may also name `ROT`, the skill
 * component's rotation on a dot (`runs["0"].ROTATION`). Absent, round 3's behaviour.
 *
 * Arms are those of scripts/tactical-directives/td-measure.ts. The baseline plays each seed once with no directive; a
 * directive arm plays each seed twice, the directive on each side. `--reference=calibrated-t20-03` plays the registered
 * model through the same research path (field 01, no new term). RESEARCH ONLY; deterministic (no wall-clock time in
 * the output).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { ARMS, type ArmRecord } from "../../tactical-directives/td-measure.js";
import { corpus, matchRecord, seededCase, setupFor, world } from "../../tactical-directives/td-game.js";
import { playCandidateMatch, type BallRow } from "./t2004-game.js";
import { CALIBRATED_T20_03, candidate, T2004_RESEARCH_VERSION, termSizes, type Candidate, type FieldMode, type RefitValues } from "./t2004-model.js";

export function playArm(arm: string, c: Candidate, repeats: number, firstRepeat: number, cases = corpus.cases.length, keepBalls = false) {
  const spec = ARMS[arm];
  if (!spec) throw new Error(`unknown arm ${arm}`);
  const records: ArmRecord[] = [];
  const balls: { matchId: string; rows: BallRow[] }[] = [];
  for (let r = firstRepeat; r < firstRepeat + repeats; r += 1) {
    for (let n = 0; n < cases; n += 1) {
      const raw = seededCase(n, r) as { seed: string; caseId?: string };
      const setup = setupFor(raw, "calibrated-t20-03");
      const sides = spec.sheet ? setup.teams.map((t) => t.teamId) : [null];
      for (const side of sides) {
        const sheets = new Map(side && spec.sheet ? [[side, spec.sheet] as const] : []);
        const { session, rows } = playCandidateMatch(setup, sheets, c);
        records.push({ seed: raw.seed, directiveTeamId: side, record: matchRecord(session, raw.seed) });
        if (keepBalls) balls.push({ matchId: `${raw.caseId ?? n}-r${r}${side ? `-${side}` : ""}`, rows });
      }
    }
    console.error(`${arm} ${c.id}: repeat ${r} done, ${records.length} matches`);
  }
  return { records, balls };
}

const COLUMNS = ["match", "inn", "over", "batter", "nonStriker", "bowler", "pos", "nsPos", "batRuns", "wides", "noballs", "byes", "legbyes", "out", "outKind",
  "battingTeam", "hand", "line", "intended", "executed", "trajectory", "fieldOutcome", "shotSector", "boundary", "legal", "repeated", "catcherSlot", "catcherTrueSector"] as const;

/** The c1-game-balls column layout (striker as `batter`, batting positions by first appearance), plus the new columns. */
export function ballColumns(balls: readonly { matchId: string; rows: readonly BallRow[] }[]) {
  const cols: Record<string, (string | number | boolean)[]> = Object.fromEntries(COLUMNS.map((k) => [k, []]));
  const selected = new Set<string>();
  for (const { matchId, rows } of balls) {
    const order: Map<string, number>[] = [new Map(), new Map()];
    for (const b of rows) {
      if (b.inn > 1) continue;
      const o = order[b.inn]!;
      for (const id of [b.striker, b.nonStriker]) { if (!o.has(id)) o.set(id, o.size + 1); selected.add(id); }
      const v: Record<string, string | number | boolean> = {
        match: matchId, inn: b.inn, over: b.over, batter: b.striker, nonStriker: b.nonStriker, bowler: b.bowler, pos: o.get(b.striker)!, nsPos: o.get(b.nonStriker)!,
        batRuns: b.batRuns, wides: b.wides, noballs: b.noballs, byes: b.byes, legbyes: b.legbyes, out: b.out, outKind: b.outKind, battingTeam: b.battingTeam,
        hand: b.hand, line: b.line, intended: b.intended, executed: b.executed, trajectory: b.trajectory, fieldOutcome: b.fieldOutcome,
        shotSector: b.shotSector, boundary: b.boundary, legal: b.legal, repeated: b.repeated, catcherSlot: b.catcherSlot, catcherTrueSector: b.catcherTrueSector,
      };
      for (const k of COLUMNS) cols[k]!.push(v[k]!);
      selected.add(b.bowler);
    }
  }
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const players = [...selected].sort().map((id) => {
    const p = byId.get(id)!, s = p.skills.T20;
    return {
      playerId: id, role: p.role, bowlingStyle: p.bowlingStyle, batHand: p.batHand,
      battingScore: s.timing + s.power + s.defence + s.rotation, bowlingScore: s.control + s.movement + s.variation,
      T20: { defence: s.defence, timing: s.timing, power: s.power, rotation: s.rotation, vsPace: s.vsPace, vsSpin: s.vsSpin, control: s.control, movement: s.movement, variation: s.variation },
    };
  });
  return { players, columns: cols };
}

const isMain = process.argv[1]?.endsWith("t2004-measure.ts");
if (isMain) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [outPath, arm] = args;
  if (!outPath || !arm) throw new Error("usage: t2004-measure.ts <out.json> <arm> [--field=] [--k=] [--off=] [--leg=] [--reference=] [--repeats=] [--first-repeat=] [--balls=]");
  const reference = flag("reference");
  if (reference !== undefined && reference !== "calibrated-t20-03") throw new Error(`unknown reference ${reference}`);
  const scope = flag("scope"), cap = flag("cap"), offb = flag("offb"), offdiv = flag("offdiv"), refitPath = flag("refit"), offrun = flag("offrun");
  if (scope !== undefined && scope !== "over" && scope !== "spell") throw new Error(`bad --scope ${scope}`);
  const refitRaw = refitPath === undefined ? undefined : JSON.parse(readFileSync(refitPath, "utf8")) as { refit?: RefitValues } & RefitValues;
  const refit = refitRaw === undefined ? undefined : (refitRaw.refit ?? refitRaw);
  const c = reference ? CALIBRATED_T20_03 : candidate({
    field: (flag("field") ?? "02") as FieldMode, predictabilityK: Number(flag("k") ?? 0), offS: Number(flag("off") ?? 0), legTerms: flag("leg") === "1",
    ...(scope === "spell" ? { predictabilityScope: "spell" as const } : {}), ...(cap !== undefined ? { predictabilityCap: Number(cap) } : {}),
    ...(offb !== undefined ? { offB: Number(offb) } : {}), ...(offdiv !== undefined ? { offRunDivisor: Number(offdiv) } : {}),
    ...(refit !== undefined ? { refit } : {}), ...(offrun !== undefined ? { offRunBp: Number(offrun) } : {}),
  });
  if (!["01", "02", "02-unmirrored"].includes(c.field)) throw new Error(`bad --field ${c.field}`);
  const repeats = Number(flag("repeats") ?? 5), firstRepeat = Number(flag("first-repeat") ?? 0);
  if (!Number.isInteger(repeats) || repeats < 1 || !Number.isInteger(firstRepeat) || firstRepeat < 0) throw new Error("bad --repeats or --first-repeat");
  const ballsPath = flag("balls");
  const { records, balls } = playArm(arm, c, repeats, firstRepeat, corpus.cases.length, ballsPath !== undefined);
  const head = { version: T2004_RESEARCH_VERSION, arm, ...ARMS[arm], model: c.id, candidate: c, termSizesBp: termSizes(c), captain: "LC_T20_TACTICAL_CAPTAIN_V6", repeats, firstRepeat };
  writeFileSync(outPath, JSON.stringify({ ...head, matches: records.length, records }) + "\n");
  if (ballsPath) writeFileSync(ballsPath, JSON.stringify({ ...head, setUp: "frozen 100-seed corpus, suggested elevens, captain V6 both sides; repeat r>0 seeds suffixed -c1r<r>", ...ballColumns(balls) }));
  console.error(`${arm} ${c.id}: ${records.length} matches -> ${outPath}`);
}
