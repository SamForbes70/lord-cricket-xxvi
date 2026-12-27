/**
 * Project Pavilion B7: the T20 runs-still-to-come table, measured from the game's own model.
 *
 * Runs the frozen 100-match Pass 07B corpus seeds with both sides fielding the suggested eleven (Pavilion P04 stage A;
 * V4: all-rounders preferred when topping up the bowling), fixture autopilot, synthetic-alpha-01, in memory, reads each first
 * innings ball by ball, and records, at the start of every over, the runs the innings went on to add. First innings
 * only: a chase stops when the target is reached, so its remaining runs are not the side's scoring power.
 *
 *   node --import tsx scripts/pavilion-t20-expectation.ts           writes packages/projections/src/t20-expectation-table.ts
 *   node --import tsx scripts/pavilion-t20-expectation.ts --check   fails if the committed table differs
 *
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): `--model=calibrated-t20-03` runs the same
 * method on the calibrated gameplay model (the same seeds, elevens and autopilot; the set-up through
 * validateT20ResearchMatchSetup, which builds exactly what an LC_T20_SETUP_V2 request builds) and writes
 * packages/projections/src/t20-expectation-table-calibrated-t20-03.ts, table LC_T20_EXPECTATION_TABLE_C03_V1. Without
 * `--model` the script and its output are unchanged.
 *
 * Stage C slice C8B (same record, section 10): `--model=calibrated-t20-03 --driver=captain` plays the same seeds and
 * elevens with the live computer captain on both sides (scripts/stage-c/c8b-captain-driver.ts: the match screen's
 * computer opponent, adviseT20Captain V6, asked before every ball) instead of the fixture autopilot, and writes
 * packages/projections/src/t20-expectation-table-calibrated-t20-03-captain.ts, table
 * LC_T20_EXPECTATION_TABLE_C03_CAPTAIN_V1. Without `--driver` nothing changes. `--check` works for every variant.
 *
 * calibrated-t20-04 release (ADR 048; docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md, section 5):
 * `--model=calibrated-t20-04` runs the same method on the new-exhibition model, with each corpus case as the
 * LC_T20_SETUP_V3 request a new exhibition with the world's clubs sends (the same seeds and suggested elevens), and writes
 * packages/projections/src/t20-expectation-table-calibrated-t20-04.ts (LC_T20_EXPECTATION_TABLE_C04_V1); with
 * `--driver=captain`, t20-expectation-table-calibrated-t20-04-captain.ts (LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1).
 * The calibrated-t20-03 and synthetic outputs are unchanged.
 *
 * calibrated-t20-05 (ADR 051): `--model=calibrated-t20-05` is the same method again, with each corpus case as the
 * LC_T20_SETUP_V4 request a new exhibition sends and that version's suggested elevens; with `--driver=captain` both sides are
 * captained by V9, the captain every such match has. It writes t20-expectation-table-calibrated-t20-05.ts and -captain.ts.
 *
 * It reads the model; it does not change it. The table describes this synthetic model, not real cricket.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { suggestedEleven } from "@lcxxvi/data";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { createHash } from "node:crypto";
import { validateT20MatchSetup, validateT20ResearchMatchSetup, createT20CorpusRequest, runFixtureT20, projectT20Scorecard, MODEL_REGISTRY, EXHIBITION_T20_MODEL_ID, EXHIBITION_T20_MODEL_HASH } from "@lcxxvi/simulation";
import { T20_BATTING_POLICY_V3_ID, T20_BATTING_POLICY_V4_ID, T20_TACTICAL_CAPTAIN_ID, T20_TACTICAL_CAPTAIN_V9_ID } from "@lcxxvi/ai";
import { runCaptainT20 } from "./stage-c/c8b-captain-driver.js";

/** C8: the model to measure. Default synthetic-alpha-01, exactly as before; calibrated-t20-03 is the only other accepted. */
const MODEL = process.argv.find((a) => a.startsWith("--model="))?.slice(8) ?? "synthetic-alpha-01";
if (MODEL !== "synthetic-alpha-01" && MODEL !== "calibrated-t20-03" && MODEL !== "calibrated-t20-04" && MODEL !== "calibrated-t20-05") throw new Error(`unknown model ${MODEL}`);
/** ADR 048: calibrated-t20-04, the new-exhibition model, measured the same way. */
const C04 = MODEL === "calibrated-t20-04";
/** ADR 051: calibrated-t20-05, the model that took its place. */
const C05 = MODEL === "calibrated-t20-05";
const CALIBRATED = MODEL === "calibrated-t20-03" || C04 || C05;
/** C8B: who plays the matches. Default the fixture autopilot, exactly as before; `captain` needs the calibrated model. */
const DRIVER = process.argv.find((a) => a.startsWith("--driver="))?.slice(9) ?? "autopilot";
if (DRIVER !== "autopilot" && (DRIVER !== "captain" || !CALIBRATED)) throw new Error("--driver=captain needs a calibrated --model");
const CAPTAIN = DRIVER === "captain";
const OUT = C05 ? `packages/projections/src/t20-expectation-table-calibrated-t20-05${CAPTAIN ? "-captain" : ""}.ts`
  : C04 ? (CAPTAIN ? "packages/projections/src/t20-expectation-table-calibrated-t20-04-captain.ts" : "packages/projections/src/t20-expectation-table-calibrated-t20-04.ts")
  : CAPTAIN ? "packages/projections/src/t20-expectation-table-calibrated-t20-03-captain.ts"
  : CALIBRATED ? "packages/projections/src/t20-expectation-table-calibrated-t20-03.ts" : "packages/projections/src/t20-expectation-table.ts";
const corpusPath = "tests/fixtures/t20/seed_corpus.json";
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
const corpus = JSON.parse(readFileSync(corpusPath, "utf8")) as { recordCount: number; cases: unknown[] };
if (corpus.recordCount !== 100 || corpus.cases.length !== 100) throw new Error("BAD_INPUT_CORPUS_COUNT");

/** Wicket bands: 0-1, 2-3, 4-5, 6 or more down. */
const band = (wickets: number) => (wickets >= 6 ? 3 : Math.floor(wickets / 2));
const sums = Array.from({ length: 20 }, () => [0, 0, 0, 0]);
const counts = Array.from({ length: 20 }, () => [0, 0, 0, 0]);
const squares = Array.from({ length: 20 }, () => [0, 0, 0, 0]);
let innings = 0;

/**
 * ADR 048: the corpus case as the request a new T20 exhibition with the world's clubs sends: LC_T20_SETUP_V3 naming
 * calibrated-t20-04 (as scripts/stage-c/t2004/t2004-release.ts releaseSetupFor builds it).
 */
function exhibitionSetup(request: { setup: Record<string, unknown> }) {
  const model = MODEL_REGISTRY[C05 ? "calibrated-t20-05" : EXHIBITION_T20_MODEL_ID];
  return validateT20MatchSetup({ ...request, setupVersion: C05 ? "LC_T20_SETUP_V4" : "LC_T20_SETUP_V3", modelHash: model.modelHash,
    setup: { ...request.setup, modelId: model.modelId } }, bytes, manifest);
}

type Delivery = { inningsIndex: number; legalBall: boolean; batRuns: number; dismissal: unknown; extras: Record<string, number> };
for (const raw of corpus.cases) {
  const request = withSuggestedElevens(createT20CorpusRequest(raw, base, world) as never);
  const setup = C04 || C05 ? exhibitionSetup(request)
    : CALIBRATED ? validateT20ResearchMatchSetup(request, bytes, manifest, "calibrated-t20-03") : validateT20MatchSetup(request, bytes, manifest);
  const game = CAPTAIN ? runCaptainT20(setup, 3000, C05 ? { version: "V9" } : undefined) : runFixtureT20(setup);
  let runs = 0, wickets = 0, legal = 0;
  const starts: { over: number; wickets: number; runs: number }[] = [{ over: 0, wickets: 0, runs: 0 }];
  for (const record of game.events as { payload?: { event?: { type: string } } }[]) {
    const event = record.payload?.event as unknown as (Delivery & { type: string }) | undefined;
    if (!event) continue;
    if (event.type !== "DELIVERY_RECORDED" || event.inningsIndex !== 0) continue;
    const extras = Object.values(event.extras).reduce((a, b) => a + b, 0);
    runs += event.batRuns + extras;
    if (event.dismissal) wickets += 1;
    if (event.legalBall) {
      legal += 1;
      if (legal % 6 === 0 && legal < 120 && wickets < 10) starts.push({ over: legal / 6, wickets, runs });
    }
  }
  const card = projectT20Scorecard(game);
  const total = card.innings[0]!.runs;
  if (total !== runs) throw new Error(`RUN_RECONCILIATION_${JSON.stringify(raw).slice(0, 40)}: ${runs} != ${total}`);
  for (const s of starts) {
    sums[s.over]![band(s.wickets)]! += total - s.runs;
    squares[s.over]![band(s.wickets)]! += (total - s.runs) ** 2;
    counts[s.over]![band(s.wickets)]! += 1;
  }
  innings += 1;
}

// Mean and standard deviation (population) of the runs still to come, each times 10.
const rows = sums.map((row, over) => row.map((sum, b) => {
  const n = counts[over]![b]!;
  if (!n) return { n, meanX10: null, sdX10: null };
  const mean = sum / n;
  const variance = Math.max(0, squares[over]![b]! / n - mean * mean);
  return { n, meanX10: Math.round(mean * 10), sdX10: Math.round(Math.sqrt(variance) * 10) };
}));
const corpusSha256 = createHash("sha256").update(readFileSync(corpusPath)).digest("hex");
const synthetic = `/**
 * GENERATED by scripts/pavilion-t20-expectation.ts. Do not edit by hand.
 *
 * T20 first innings in the game's own model (synthetic-alpha-01, fixture autopilot, the frozen 100-match corpus seeds, both
 * sides fielding the suggested eleven of Pavilion P04 stage A):
 * for each over about to start (0 to 19) and each wicket band (0-1, 2-3, 4-5, 6 or more down), how many innings
 * passed through that point (n), and the mean and standard deviation of the runs they went on to add, times 10
 * (null where none did).
 * It describes this synthetic model, not real cricket.
 */
export const T20_EXPECTATION_TABLE = {
  version: "LC_T20_EXPECTATION_TABLE_V4",
  inputCorpusSha256: "${corpusSha256}",
  innings: ${innings},
  /** rows[over][band] */
  rows: ${JSON.stringify(rows)},
} as const;
`;
const calibrated = `/**
 * GENERATED by scripts/pavilion-t20-expectation.ts --model=calibrated-t20-03. Do not edit by hand.
 *
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): the same method as T20_EXPECTATION_TABLE on
 * the calibrated gameplay model. T20 first innings in calibrated-t20-03 (fixture autopilot, the frozen 100-match corpus
 * seeds, both sides fielding the suggested eleven): for each over about to start (0 to 19) and each wicket band (0-1,
 * 2-3, 4-5, 6 or more down), how many innings passed through that point (n), and the mean and standard deviation of
 * the runs they went on to add, times 10 (null where none did).
 * It describes this model in this game, not real cricket.
 */
export const T20_EXPECTATION_TABLE_CALIBRATED_T20_03 = {
  version: "LC_T20_EXPECTATION_TABLE_C03_V1",
  modelId: "calibrated-t20-03",
  modelHash: "${MODEL_REGISTRY["calibrated-t20-03"].modelHash}",
  inputCorpusSha256: "${corpusSha256}",
  innings: ${innings},
  /** rows[over][band] */
  rows: ${JSON.stringify(rows)},
} as const;
`;
const captain = `/**
 * GENERATED by scripts/pavilion-t20-expectation.ts --model=calibrated-t20-03 --driver=captain. Do not edit by hand.
 *
 * Stage C slice C8B (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md, section 10): the method of
 * T20_EXPECTATION_TABLE_CALIBRATED_T20_03 with the live computer captain batting and bowling for both sides instead of
 * the fixture autopilot (scripts/stage-c/c8b-captain-driver.ts: the match screen's computer opponent, captain V6 with
 * batting policy V3, asked before every ball). T20 first innings in calibrated-t20-03 (the frozen 100-match corpus seeds,
 * both sides fielding the suggested eleven): for each over about to start (0 to 19) and each wicket band (0-1, 2-3, 4-5,
 * 6 or more down), how many innings passed through that point (n), and the mean and standard deviation of the runs they
 * went on to add, times 10 (null where none did).
 * It describes this model in this game, not real cricket.
 */
export const T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN = {
  version: "LC_T20_EXPECTATION_TABLE_C03_CAPTAIN_V1",
  modelId: "calibrated-t20-03",
  modelHash: "${MODEL_REGISTRY["calibrated-t20-03"].modelHash}",
  captain: "${T20_TACTICAL_CAPTAIN_ID}",
  battingPolicy: "${T20_BATTING_POLICY_V3_ID}",
  inputCorpusSha256: "${corpusSha256}",
  innings: ${innings},
  /** rows[over][band] */
  rows: ${JSON.stringify(rows)},
} as const;
`;
const c04 = `/**
 * GENERATED by scripts/pavilion-t20-expectation.ts --model=calibrated-t20-04${CAPTAIN ? " --driver=captain" : ""}. Do not edit by hand.
 *
 * ADR 048 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md, section 5): the method of
 * ${CAPTAIN ? "T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN" : "T20_EXPECTATION_TABLE_CALIBRATED_T20_03"} on the new-exhibition model. T20 first innings in calibrated-t20-04
 * (each corpus case as the LC_T20_SETUP_V3 request of a new exhibition with the world's clubs; the frozen 100-match
 * corpus seeds, both sides fielding the suggested eleven; ${CAPTAIN ? "the live computer captain, captain V6 with batting policy V3, batting\n * and bowling for both sides and asked before every ball" : "fixture autopilot"}): for each over about to start (0 to 19) and each
 * wicket band (0-1, 2-3, 4-5, 6 or more down), how many innings passed through that point (n), and the mean and
 * standard deviation of the runs they went on to add, times 10 (null where none did).
 * It describes this model in this game, not real cricket.
 */
export const ${CAPTAIN ? "T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN" : "T20_EXPECTATION_TABLE_CALIBRATED_T20_04"} = {
  version: "${CAPTAIN ? "LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1" : "LC_T20_EXPECTATION_TABLE_C04_V1"}",
  modelId: "${EXHIBITION_T20_MODEL_ID}",
  modelHash: "${EXHIBITION_T20_MODEL_HASH}",
${CAPTAIN ? `  captain: "${T20_TACTICAL_CAPTAIN_ID}",\n  battingPolicy: "${T20_BATTING_POLICY_V3_ID}",\n` : ""}  inputCorpusSha256: "${corpusSha256}",
  innings: ${innings},
  /** rows[over][band] */
  rows: ${JSON.stringify(rows)},
} as const;
`;
const c05 = `/**
 * GENERATED by scripts/pavilion-t20-expectation.ts --model=calibrated-t20-05${CAPTAIN ? " --driver=captain" : ""}. Do not edit by hand.
 *
 * ADR 051: the method of ${CAPTAIN ? "T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN" : "T20_EXPECTATION_TABLE_CALIBRATED_T20_04"} on calibrated-t20-05, with that version's suggested
 * elevens and ${CAPTAIN ? "computer captain V9 on both sides" : "the fixture autopilot"}. For each over about to start (0 to 19) and each wicket band (0-1, 2-3, 4-5, 6 or
 * more down): how many of the 100 first innings passed through that point (n), and the mean and standard deviation of the runs
 * they went on to add, times 10 (null where none did). It describes this model in this game, not real cricket.
 */
export const T20_EXPECTATION_TABLE_CALIBRATED_T20_05${CAPTAIN ? "_CAPTAIN" : ""} = {
  version: "LC_T20_EXPECTATION_TABLE_C05_${CAPTAIN ? "CAPTAIN_" : ""}V1",
  modelId: "calibrated-t20-05",
  modelHash: "${MODEL_REGISTRY["calibrated-t20-05"].modelHash}",
${CAPTAIN ? `  captain: "${T20_TACTICAL_CAPTAIN_V9_ID}",\n  battingPolicy: "${T20_BATTING_POLICY_V4_ID}",\n` : ""}  inputCorpusSha256: "${corpusSha256}",
  innings: ${innings},
  /** rows[over][band] */
  rows: ${JSON.stringify(rows)},
} as const;
`;
const body = C05 ? c05 : C04 ? c04 : CAPTAIN ? captain : CALIBRATED ? calibrated : synthetic;
if (process.argv.includes("--check")) {
  const committed = readFileSync(OUT, "utf8");
  if (committed !== body) { console.error(`${OUT} differs from a fresh run`); process.exit(1); }
  console.log(JSON.stringify({ status: "PASS", innings, corpusSha256 }));
} else {
  writeFileSync(OUT, body);
  console.log(JSON.stringify({ status: "WRITTEN", out: OUT, innings, corpusSha256, overZero: rows[0], overTen: rows[10] }));
}
