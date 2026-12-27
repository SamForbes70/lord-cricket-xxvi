/**
 * Project Pavilion B9: how well the chase win chance matches what happened, on the model's own 100-match corpus.
 *
 * The expectation table is built from first innings only; this evaluates on the second innings (the chases), which
 * the table never saw. At the start of every over of every chase it records the predicted chance and whether the
 * chasing side won, then reports the Brier score against two baselines and a calibration table. It also tests a
 * Platt recalibration with two-fold cross-validation (fit on half the matches, score on the other half); the game
 * ships the unrecalibrated estimate unless that recalibration improves the held-out score in both folds. With table V2
 * it was worse in both; with V3 (the suggested eleven, Pavilion P04 stage A) it is better in one fold and worse in
 * the other, so the unrecalibrated estimate stays.
 *
 *   node --import tsx scripts/pavilion-win-chance-evaluate.ts [output.json] [--model=calibrated-t20-03]
 *
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): `--model=calibrated-t20-03` plays the same
 * matches on the calibrated gameplay model and scores them against that model's own table
 * (T20_EXPECTATION_TABLE_CALIBRATED_T20_03); its output also names the model and its hash. Adding
 * `--table=synthetic` scores the same calibrated chases against the synthetic-alpha-01 table instead, which is what a
 * calibrated match showed before C8. Without `--model` the script and its output are unchanged.
 *
 * Stage C slice C8B (same record, section 10): `--table=captain` scores against T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN
 * (first innings under the live computer captain), and `--driver=captain` plays the chases with the live computer
 * captain on both sides (scripts/stage-c/c8b-captain-driver.ts) instead of the fixture autopilot. Both need
 * `--model=calibrated-t20-03`; the output then names the driver. Without them nothing changes.
 *
 * calibrated-t20-04 release (ADR 048; docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md, section 5):
 * `--model=calibrated-t20-04` plays the same corpus cases as the LC_T20_SETUP_V3 request of a new exhibition with the
 * world's clubs and scores them against T20_EXPECTATION_TABLE_CALIBRATED_T20_04; `--table=captain` against its captain
 * table, `--table=c03` against calibrated-t20-03's table (what a -04 match would show if it borrowed -03's, for
 * comparison only), and `--driver=captain` as above. The calibrated-t20-03 and synthetic outputs are unchanged.
 *
 * calibrated-t20-05 (ADR 051): `--model=calibrated-t20-05` does the same with LC_T20_SETUP_V4 requests, that version's
 * suggested elevens and its own two tables, and `--driver=captain` puts captain V9 on both sides.
 *
 * In-model evidence only: it says nothing about real cricket.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { suggestedEleven } from "@lcxxvi/data";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { validateT20MatchSetup, validateT20ResearchMatchSetup, createT20CorpusRequest, runFixtureT20, projectT20Scorecard, MODEL_REGISTRY, EXHIBITION_T20_MODEL_ID, EXHIBITION_T20_MODEL_HASH } from "@lcxxvi/simulation";
import {
  t20ChaseWinChanceRaw, T20_EXPECTATION_TABLE, T20_EXPECTATION_TABLE_CALIBRATED_T20_03, T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_04, T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_05, T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN,
} from "@lcxxvi/projections";
import { runCaptainT20 } from "./stage-c/c8b-captain-driver.js";

/** C8: the model to evaluate. Default synthetic-alpha-01, exactly as before. */
const MODEL = process.argv.find((a) => a.startsWith("--model="))?.slice(8) ?? "synthetic-alpha-01";
if (MODEL !== "synthetic-alpha-01" && MODEL !== "calibrated-t20-03" && MODEL !== "calibrated-t20-04" && MODEL !== "calibrated-t20-05") throw new Error(`unknown model ${MODEL}`);
/** ADR 048: the new-exhibition model, evaluated the same way. */
const C04 = MODEL === "calibrated-t20-04";
/** ADR 051: the model that took its place. */
const C05 = MODEL === "calibrated-t20-05";
const CALIBRATED = MODEL === "calibrated-t20-03" || C04 || C05;
const TABLE_ARG = process.argv.find((a) => a.startsWith("--table="))?.slice(8);
if (TABLE_ARG !== undefined && (!CALIBRATED || !(TABLE_ARG === "synthetic" || TABLE_ARG === "captain" || (C04 && TABLE_ARG === "c03"))))
  throw new Error("--table=synthetic|captain needs a calibrated --model; --table=c03 needs --model=calibrated-t20-04");
const TABLE = !CALIBRATED || TABLE_ARG === "synthetic" ? T20_EXPECTATION_TABLE
  : C05 ? (TABLE_ARG === "captain" ? T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN : T20_EXPECTATION_TABLE_CALIBRATED_T20_05)
  : C04 ? (TABLE_ARG === "captain" ? T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN : TABLE_ARG === "c03" ? T20_EXPECTATION_TABLE_CALIBRATED_T20_03 : T20_EXPECTATION_TABLE_CALIBRATED_T20_04)
  : TABLE_ARG === "captain" ? T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN : T20_EXPECTATION_TABLE_CALIBRATED_T20_03;
/** C8B: who plays the matches. Default the fixture autopilot, exactly as before. */
const DRIVER = process.argv.find((a) => a.startsWith("--driver="))?.slice(9);
if (DRIVER !== undefined && (DRIVER !== "captain" || !CALIBRATED)) throw new Error("--driver=captain needs a calibrated --model");

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));

/** Pavilion P04 stage A: both sides field the suggested eleven, as new matches in the game now do. */
const playersById = new Map((world.players as { playerId: string }[]).map((p) => [p.playerId, p]));
function withSuggestedElevens<T extends { selectedTeams: { teamId: string }[] }>(request: T): T {
  const squad = (teamId: string) => (world.teams as { teamId: string; squadIds: string[] }[]).find((t) => t.teamId === teamId)!.squadIds.map((id) => playersById.get(id)!);
  return { ...request, selectedTeams: request.selectedTeams.map((s) => ({ teamId: s.teamId, ...(C05 ? suggestedElevenT2005(squad(s.teamId) as never, world.packId) : suggestedEleven(squad(s.teamId) as never, "T20")) })) };
}
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: unknown[] };

type Delivery = { type: string; inningsIndex: number; legalBall: boolean; batRuns: number; dismissal: unknown; extras: Record<string, number> };
const points: { p: number; won: 0 | 1; over: number; fold: 0 | 1 }[] = [];
let caseIndex = 0;
let chases = 0, chasesWon = 0;
for (const raw of corpus.cases) {
  const request = withSuggestedElevens(createT20CorpusRequest(raw, base, world) as never);
  // ADR 048: a -04 case is the LC_T20_SETUP_V3 request of a new exhibition with the world's clubs.
  const setup = C04 || C05 ? validateT20MatchSetup({ ...(request as { setup: Record<string, unknown> }), setupVersion: C05 ? "LC_T20_SETUP_V4" : "LC_T20_SETUP_V3", modelHash: C05 ? MODEL_REGISTRY["calibrated-t20-05"].modelHash : EXHIBITION_T20_MODEL_HASH,
    setup: { ...(request as { setup: Record<string, unknown> }).setup, modelId: C05 ? "calibrated-t20-05" : EXHIBITION_T20_MODEL_ID } }, bytes, manifest)
    : CALIBRATED ? validateT20ResearchMatchSetup(request, bytes, manifest, "calibrated-t20-03") : validateT20MatchSetup(request, bytes, manifest);
  const game = DRIVER === "captain" ? runCaptainT20(setup, 3000, C05 ? { version: "V9" } : undefined) : runFixtureT20(setup);
  const card = projectT20Scorecard(game);
  const target = card.innings[0]!.runs + 1;
  const won: 0 | 1 = card.innings[1]!.runs >= target ? 1 : 0;
  chases += 1; chasesWon += won;
  caseIndex += 1;
  let runs = 0, wickets = 0, legal = 0;
  const record = (over: number) => {
    const p = t20ChaseWinChanceRaw(target - runs, wickets, legal, TABLE);
    if (p !== null) points.push({ p, won, over, fold: (caseIndex % 2) as 0 | 1 });
  };
  record(0);
  for (const r of game.events as { payload?: { event?: Delivery } }[]) {
    const e = r.payload?.event;
    if (!e || e.type !== "DELIVERY_RECORDED" || e.inningsIndex !== 1) continue;
    runs += e.batRuns + Object.values(e.extras).reduce((a, b) => a + b, 0);
    if (e.dismissal) wickets += 1;
    if (e.legalBall) { legal += 1; if (legal % 6 === 0 && legal < 120 && wickets < 10 && runs < target) record(legal / 6); }
  }
}

const brierOf = (xs: typeof points, f: (x: (typeof points)[number]) => number) => xs.reduce((s, x) => s + (f(x) - x.won) ** 2, 0) / xs.length;
const brier = (f: (x: (typeof points)[number]) => number) => brierOf(points, f);
const clampP = (p: number) => Math.min(1 - 1e-4, Math.max(1e-4, p));
const logit = (p: number) => Math.log(clampP(p) / (1 - clampP(p)));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
/** Platt scaling: fit a and b in sigmoid(a + b * logit(p)) by Newton's method on the log loss. */
function platt(xs: typeof points): { a: number; b: number } {
  let a = 0, b = 1;
  for (let it = 0; it < 50; it += 1) {
    let ga = 0, gb = 0, haa = 0, hab = 0, hbb = 0;
    for (const x of xs) {
      const z = logit(x.p), q = sigmoid(a + b * z), w = q * (1 - q);
      ga += q - x.won; gb += (q - x.won) * z; haa += w; hab += w * z; hbb += w * z * z;
    }
    const det = haa * hbb - hab * hab;
    if (Math.abs(det) < 1e-12) break;
    a -= (hbb * ga - hab * gb) / det; b -= (haa * gb - hab * ga) / det;
  }
  return { a: +a.toFixed(4), b: +b.toFixed(4) };
}
const folds = [0, 1].map((f) => {
  const fit = platt(points.filter((x) => x.fold !== f)), test = points.filter((x) => x.fold === f);
  return { heldOutFold: f, fit, raw: +brierOf(test, (x) => x.p).toFixed(4), recalibrated: +brierOf(test, (x) => sigmoid(fit.a + fit.b * logit(x.p))).toFixed(4) };
});
const shipped = platt(points);
const baseRate = chasesWon / chases;
const bands = (pts: typeof points) => [0, 0.1, 0.3, 0.5, 0.7, 0.9].map((lo, i, all) => {
  const hi = i === all.length - 1 ? 1.01 : all[i + 1]!;
  const inBand = pts.filter((x) => x.p >= lo && x.p < hi);
  return { from: lo, to: Math.min(hi, 1), points: inBand.length,
    meanPredicted: inBand.length ? +(inBand.reduce((s, x) => s + x.p, 0) / inBand.length).toFixed(3) : null,
    observedWinRate: inBand.length ? +(inBand.reduce((s, x) => s + x.won, 0) / inBand.length).toFixed(3) : null };
});
const result = {
  version: "LC_PAVILION_WIN_CHANCE_EVALUATION_V1",
  table: TABLE.version,
  ...(CALIBRATED ? { model: MODEL, modelHash: C04 ? EXHIBITION_T20_MODEL_HASH : MODEL_REGISTRY[C05 ? "calibrated-t20-05" : "calibrated-t20-03"].modelHash } : {}),
  ...(DRIVER === "captain" ? { driver: "live computer captain, both sides (scripts/stage-c/c8b-captain-driver.ts)" } : {}),
  corpusSha256: TABLE.inputCorpusSha256,
  chases, chasesWon, points: points.length,
  brier: { raw: +brier((x) => x.p).toFixed(4), baseRate: +brier(() => baseRate).toFixed(4), coinFlip: 0.25 },
  crossValidation: folds,
  recalibration: shipped,
  calibrationRaw: bands(points.map((x) => ({ ...x }))),
  calibrationRecalibrated: bands(points.map((x) => ({ ...x, p: sigmoid(shipped.a + shipped.b * logit(x.p)) }))),
  note: "In-model evidence on the 100-match synthetic corpus: predicted at the start of every over of every chase. Not real cricket.",
};
const out = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (out) writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
