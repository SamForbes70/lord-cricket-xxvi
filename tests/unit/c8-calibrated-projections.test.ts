import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  likelyT20Total,
  matchSituation,
  POST_MATCH_DECISION_EXPERIMENTS_V2,
  POST_MATCH_EVIDENCE_V2,
  POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03,
  POST_MATCH_EXPERIMENTS_V2_CALIBRATED_T20_03,
  POST_MATCH_MEASURED_NOTES_V2,
  POST_MATCH_MEASURED_NOTES_V2_CALIBRATED_T20_03,
  postMatchEffectV2CalibratedT2003,
  postMatchEvidenceFindingsV2,
  projectPostMatchAnalysisV2,
  t20ChaseWinChance,
  t20ChaseWinChanceRaw,
  t20ExpectationTableFor,
  t20LikelyTotalTableFor,
  t20WinChanceTableFor,
  T20_EXPECTATION_TABLE,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_03,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN,
  type MatchSituationInput,
  type PostMatchDecisionKind,
} from "@lcxxvi/projections";
import { T20_BATTING_POLICY_V3_ID, T20_TACTICAL_CAPTAIN_ID } from "@lcxxvi/ai";
import { MODEL_REGISTRY } from "@lcxxvi/simulation";
import { postMatchHashes, projectionHashes } from "./c8-synthetic-golden-grid.js";

/** Stage C slice C8: projections read the table measured on the match's own model (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md). */
const golden = JSON.parse(readFileSync("tests/fixtures/c8/synthetic-golden.json", "utf8"));
const KINDS: PostMatchDecisionKind[] = ["SELECTION", "TOSS", "INNINGS_CHOICE", "BATTING_PLAN", "BOWLING_PLAN", "FIELD", "BOWLER", "BATTER"];

describe("C8: synthetic-alpha-01 matches get byte-identical projections", () => {
  test("likely total, win chance and match situation equal main's (f0e61c4) over the whole grid", () => {
    expect(golden.source).toBe("f0e61c4");
    const fns = { likelyT20Total, t20ChaseWinChance, t20ChaseWinChanceRaw, matchSituation: matchSituation as never, projectPostMatchAnalysisV2: projectPostMatchAnalysisV2 as never };
    expect(projectionHashes(fns)).toEqual(golden.projections);
    // A match that records synthetic-alpha-01, or no model, reads the same table and gets the same situation.
    expect(projectionHashes(fns, { modelId: "synthetic-alpha-01" })).toEqual(golden.projections);
    expect(projectionHashes(fns, { modelId: null })).toEqual(golden.projections);
    const table = t20ExpectationTableFor("synthetic-alpha-01")!;
    expect(projectionHashes({
      ...fns,
      likelyT20Total: (r, w, b) => likelyT20Total(r, w, b, table),
      t20ChaseWinChance: (r, w, b) => t20ChaseWinChance(r, w, b, table),
      t20ChaseWinChanceRaw: (r, w, b) => t20ChaseWinChanceRaw(r, w, b, table),
    })).toEqual(golden.projections);
  }, 60_000);

  test("the post-match analysis of a synthetic-alpha-01 match, or one with another or no model, equals main's", () => {
    expect(postMatchHashes(projectPostMatchAnalysisV2 as never)).toEqual(golden.postMatch);
  }, 60_000);

  test("the footnote findings for the synthetic-alpha-01 evidence are the panel's original sentences", () => {
    expect(postMatchEvidenceFindingsV2(POST_MATCH_EVIDENCE_V2)).toEqual([
      "Batting order and the old selection rule showed clear effects on results; the weakest eleven did not show one the measurement could tell apart from none. Blocking every ball showed a clear effect; attacking every ball did not change results measurably.",
      "Bowler choice, the four bowling plans tested and the two-slip field held all innings showed no detectable effect on results, so what followed them is shown as a record only.",
    ]);
  });
});

describe("C8: the table follows the model the match records", () => {
  test("synthetic-alpha-01 or none reads V4, calibrated-t20-03 its own table, any other model none", () => {
    expect(t20ExpectationTableFor(undefined)).toBe(T20_EXPECTATION_TABLE);
    expect(t20ExpectationTableFor(null)).toBe(T20_EXPECTATION_TABLE);
    expect(t20ExpectationTableFor("synthetic-alpha-01")).toBe(T20_EXPECTATION_TABLE);
    expect(t20ExpectationTableFor("calibrated-t20-03")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03);
    for (const other of ["calibrated-t20-01", "calibrated-t20-02", "unknown"]) expect(t20ExpectationTableFor(other)).toBeNull();
  });

  test("a calibrated match's situation reads the calibrated table; a model without a table shows no likely total", () => {
    const input: MatchSituationInput = { format: "T20", runs: 45, wickets: 1, legalBalls: 36, targetToWin: null, lastWicket: null, partnershipKnown: false, matchComplete: false };
    expect(matchSituation(input)!.facts).toContain("Likely total about 115");
    // C8B, intended change: a calibrated match's likely total now reads the table measured with the live computer
    // captain batting (C8 read the autopilot table here: 145).
    expect(matchSituation({ ...input, modelId: "calibrated-t20-03" })!.facts).toContain("Likely total about 165");
    expect(matchSituation({ ...input, modelId: "calibrated-t20-03" })!.projectedTotal).toBe(likelyT20Total(45, 1, 36, T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN));
    const none = matchSituation({ ...input, modelId: "calibrated-t20-01" })!;
    expect(none.projectedTotal).toBeNull();
    expect(none.facts.some((f) => f.startsWith("Likely total"))).toBe(false);
    // One-day matches keep the run-rate wording whatever the model.
    expect(matchSituation({ ...input, format: "ODI", runs: 100, legalBalls: 120, modelId: "calibrated-t20-03" })!.facts).toContain("On course for 250 at this rate");
  });

  test("the calibrated table is generated data with its provenance: model, hash, the same corpus, 100 innings", () => {
    const t = T20_EXPECTATION_TABLE_CALIBRATED_T20_03;
    expect(t.version).toBe("LC_T20_EXPECTATION_TABLE_C03_V1");
    expect(t.modelId).toBe("calibrated-t20-03");
    expect(t.modelHash).toBe(MODEL_REGISTRY["calibrated-t20-03"].modelHash);
    expect(t.inputCorpusSha256).toBe(T20_EXPECTATION_TABLE.inputCorpusSha256);
    expect(t.innings).toBe(100);
    expect(t.rows).toHaveLength(20);
    expect(t.rows[0]![0]!.n).toBe(100);
    expect(readFileSync("packages/projections/src/t20-expectation-table-calibrated-t20-03.ts", "utf8")).toMatch(/^\/\*\*\r?\n \* GENERATED by scripts\/pavilion-t20-expectation\.ts --model=calibrated-t20-03\./);
    // The model's mean first innings is 147.0 runs; rounded to the nearest 5.
    expect(likelyT20Total(0, 0, 0, t)).toBe(145);
  });

  test("its recorded evaluation on the 100 calibrated chases beats the base rate and the old table; recalibration is not shipped", () => {
    const own = JSON.parse(readFileSync("docs/pavilion/b9/win-chance-evaluation-calibrated-t20-03.json", "utf8"));
    const old = JSON.parse(readFileSync("docs/pavilion/b9/win-chance-evaluation-calibrated-t20-03-synthetic-table.json", "utf8"));
    for (const e of [own, old]) {
      expect(e.model).toBe("calibrated-t20-03");
      expect(e.modelHash).toBe(MODEL_REGISTRY["calibrated-t20-03"].modelHash);
      expect(e.chases).toBe(100);
    }
    expect(own.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03.version);
    expect(old.table).toBe(T20_EXPECTATION_TABLE.version);
    expect(own.brier.raw).toBeLessThan(own.brier.baseRate);
    expect(own.brier.raw).toBeLessThan(old.brier.raw);
    // B9's rule: ship a recalibration only if it improves the held-out score in both folds. Here it worsens both.
    for (const fold of own.crossValidation) expect(fold.recalibrated).toBeGreaterThan(fold.raw);
  });

  test("the recorded comparison is what the committed tables give", () => {
    const compare = JSON.parse(readFileSync("docs/pavilion/stage-c/c8/projection-compare.json", "utf8"));
    const tables = { "synthetic-alpha-01": T20_EXPECTATION_TABLE, "calibrated-t20-03": T20_EXPECTATION_TABLE_CALIBRATED_T20_03 } as const;
    for (const row of compare.likelyTotal)
      for (const [model, table] of Object.entries(tables)) expect(row.byModel[model].likelyTotal).toBe(likelyT20Total(row.runs, row.wickets, row.legalBalls, table));
    for (const row of compare.chaseWinChance)
      for (const [model, table] of Object.entries(tables)) expect(row.byModel[model].shownPercent).toBe(t20ChaseWinChance(row.runsNeeded, row.wickets, row.legalBalls, table));
  });
});

describe("C8B: the likely total of a calibrated match reads the live computer captain's own innings", () => {
  test("likely total: calibrated-t20-03 reads the captain table; synthetic-alpha-01, no model and other models are as before", () => {
    expect(t20LikelyTotalTableFor("calibrated-t20-03")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN);
    for (const model of [undefined, null, "synthetic-alpha-01", "calibrated-t20-01", "calibrated-t20-02", "unknown"]) expect(t20LikelyTotalTableFor(model)).toBe(t20ExpectationTableFor(model));
  });

  test("win chance: every model, calibrated-t20-03 included, keeps the table C8 shipped (the better Brier score)", () => {
    for (const model of [undefined, null, "synthetic-alpha-01", "calibrated-t20-03", "calibrated-t20-01", "unknown"]) expect(t20WinChanceTableFor(model)).toBe(t20ExpectationTableFor(model));
    const file = (name: string) => JSON.parse(readFileSync(`docs/pavilion/b9/win-chance-evaluation-calibrated-t20-03${name}.json`, "utf8"));
    const autopilot = { shipped: file(""), captain: file("-captain-table") };
    const captainChases = { shipped: file("-captain-chases"), captain: file("-captain-chases-captain-table") };
    expect(autopilot.captain.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN.version);
    expect(captainChases.captain.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN.version);
    expect(captainChases.shipped.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03.version);
    for (const e of [autopilot.captain, captainChases.shipped, captainChases.captain]) {
      expect(e.model).toBe("calibrated-t20-03");
      expect(e.chases).toBe(100);
    }
    for (const e of [captainChases.shipped, captainChases.captain]) expect(e.driver).toMatch(/^live computer captain/);
    // On the corpus chases (the B9 method) the shipped table is clearly better ...
    expect(autopilot.shipped.brier.raw).toBeLessThan(autopilot.captain.brier.raw);
    // ... and on chases played by the computer captain neither table is better in both folds.
    const better = captainChases.captain.crossValidation.map((f: { raw: number }, n: number) => f.raw < captainChases.shipped.crossValidation[n].raw);
    expect(better.sort()).toEqual([false, true]);
  });

  test("the captain table is generated data with its provenance: model, hash, captain, corpus, 100 innings", () => {
    const t = T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN;
    expect(t.version).toBe("LC_T20_EXPECTATION_TABLE_C03_CAPTAIN_V1");
    expect(t.modelId).toBe("calibrated-t20-03");
    expect(t.modelHash).toBe(MODEL_REGISTRY["calibrated-t20-03"].modelHash);
    expect(t.captain).toBe(T20_TACTICAL_CAPTAIN_ID);
    expect(t.battingPolicy).toBe(T20_BATTING_POLICY_V3_ID);
    expect(t.inputCorpusSha256).toBe(T20_EXPECTATION_TABLE.inputCorpusSha256);
    expect(t.innings).toBe(100);
    expect(t.rows).toHaveLength(20);
    expect(t.rows[0]![0]!.n).toBe(100);
    expect(readFileSync("packages/projections/src/t20-expectation-table-calibrated-t20-03-captain.ts", "utf8")).toMatch(/^\/\*\*\r?\n \* GENERATED by scripts\/pavilion-t20-expectation\.ts --model=calibrated-t20-03 --driver=captain\./);
    // The computer captain's mean first innings is 159.8 runs, 12.8 more than the autopilot's 147.0.
    expect(t.rows[0]![0]!.meanX10).toBe(1598);
    expect(likelyT20Total(0, 0, 0, t)).toBe(160);
  });

  test("the recorded C8B comparison is what the committed tables give", () => {
    const compare = JSON.parse(readFileSync("docs/pavilion/stage-c/c8/projection-compare-captain.json", "utf8"));
    expect(compare.version).toBe("LC_C8B_PROJECTION_COMPARE_V1");
    const tables = { "synthetic-alpha-01": T20_EXPECTATION_TABLE, "calibrated-t20-03": T20_EXPECTATION_TABLE_CALIBRATED_T20_03, "calibrated-t20-03-captain": T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN } as const;
    for (const row of compare.likelyTotal)
      for (const [model, table] of Object.entries(tables)) expect(row.byModel[model].likelyTotal).toBe(likelyT20Total(row.runs, row.wickets, row.legalBalls, table));
  });
});

describe("C8: post-match notes for a calibrated-t20-03 match come from its own measurement", () => {
  test("the evidence is the committed tactical validation of calibrated-t20-03, value for value", () => {
    const e = POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03;
    const file = JSON.parse(readFileSync(e.file, "utf8"));
    expect(file.version).toBe(e.validationVersion);
    expect(file.model).toBe(e.model);
    expect(file.captain).toBe(e.captain);
    expect(file.advance).toBe(e.advance);
    expect(e.captain).toBe(T20_TACTICAL_CAPTAIN_ID);
    expect(e.battingPolicy).toBe(T20_BATTING_POLICY_V3_ID);
    const results = file.results as { experiment: string; matches: number; goodWinPercentOfDecided: number; goodWinPercent95: number[]; meanRunDifference: number; meanRunDifference95: number[] }[];
    expect(Object.keys(POST_MATCH_EXPERIMENTS_V2_CALIBRATED_T20_03).sort()).toEqual(results.map((r) => r.experiment).sort());
    for (const r of results) {
      expect(r.matches).toBe(e.matchesPerExperiment);
      const quoted = POST_MATCH_EXPERIMENTS_V2_CALIBRATED_T20_03[r.experiment]!;
      expect([quoted.goodWinPercentOfDecided, ...quoted.goodWinPercent95, quoted.meanRunDifference, ...quoted.meanRunDifference95])
        .toEqual([r.goodWinPercentOfDecided, ...r.goodWinPercent95, r.meanRunDifference, ...r.meanRunDifference95]);
    }
    const page = readFileSync(e.page, "utf8");
    expect(page).toContain(e.dateText);
    expect(page).toContain(e.file);
  });

  test("notes and effects follow the intervals, quote the figures, and make no causal claim", () => {
    for (const kind of KINDS) {
      const note = POST_MATCH_MEASURED_NOTES_V2_CALIBRATED_T20_03[kind];
      const ids = POST_MATCH_DECISION_EXPERIMENTS_V2[kind];
      if (ids.length === 0) { expect(note).toBe("Not measured."); continue; }
      expect(note).toMatch(/^Measured under these versions/);
      if (kind !== "BOWLING_PLAN") for (const id of ids) {
        const e = POST_MATCH_EXPERIMENTS_V2_CALIBRATED_T20_03[id]!;
        expect(note).toContain(`${e.goodWinPercentOfDecided.toFixed(1)}% of decided matches, 95% interval ${e.goodWinPercent95[0].toFixed(1)} to ${e.goodWinPercent95[1].toFixed(1)}`);
        expect(note.includes(`${e.goodWinPercent95[1].toFixed(1)}, which the measurement cannot tell apart from no effect`)).toBe(e.goodWinPercent95[0] <= 50);
      }
      expect(note.includes("shown as a record only")).toBe(postMatchEffectV2CalibratedT2003(kind) === "NONE_DETECTED");
      expect(note).not.toMatch(/[–—]/);
      expect(note).not.toMatch(/because|thanks to|led to|caused|won the match|lost the match|win (chance|probability)/i);
    }
    for (const finding of postMatchEvidenceFindingsV2(POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03)) expect(finding).not.toMatch(/[–—]/);
  });

  test("a calibrated-t20-03 match quotes them and no longer says the notes describe another model", async () => {
    const { syntheticManagedMatch } = await import("./c8-synthetic-golden-grid.js");
    const { projectT20Scorecard } = await import("@lcxxvi/simulation");
    const s = syntheticManagedMatch();
    const base = {
      events: s.events, commands: s.commands, scorecard: projectT20Scorecard(s),
      teams: s.setup.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds] })),
      suggestedXi: {}, names: {}, teamNames: {},
      buildCaptain: { captain: T20_TACTICAL_CAPTAIN_ID, battingPolicy: T20_BATTING_POLICY_V3_ID },
    };
    const calibrated = projectPostMatchAnalysisV2({ ...base, recordedVersions: { model: "calibrated-t20-03", modelHash: MODEL_REGISTRY["calibrated-t20-03"].modelHash, rules: "LC_T20_01" } });
    expect(calibrated.evidence).toEqual(POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03);
    expect(calibrated.versions.evidenceModelMatches).toBe(true);
    for (const d of calibrated.decisions) {
      expect(d.measured).toBe(postMatchEffectV2CalibratedT2003(d.kind));
      expect(d.measuredNote).toBe(POST_MATCH_MEASURED_NOTES_V2_CALIBRATED_T20_03[d.kind]);
    }
    const synthetic = projectPostMatchAnalysisV2({ ...base, recordedVersions: { model: "synthetic-alpha-01", modelHash: "x", rules: "LC_T20_01" } });
    expect(synthetic.evidence).toEqual(POST_MATCH_EVIDENCE_V2);
    for (const d of synthetic.decisions) expect(d.measuredNote).toBe(POST_MATCH_MEASURED_NOTES_V2[d.kind]);
  }, 60_000);
});

describe("C8: scenario difficulty is recorded against the definitions it measured", () => {
  /** ADR 036 (C8B): STANDARD when the player's side wins 50% or more, HARD from 20% to under 50%, ELITE below 20%. */
  const byRule = (percent: number) => (percent >= 50 ? "STANDARD" : percent >= 20 ? "HARD" : "ELITE");
  /** The hand-set labels the record was measured under (C8), before ADR 036 applied the rule to the calibrated pack. */
  const MEASURED_UNDER: Record<string, string> = {
    "t20-death-overs-chase": "HARD", "t20-tail-end-chase": "ELITE", "t20-defend-55": "STANDARD",
    "t20-defend-19": "ELITE", "t20-super-over-decider": "HARD", "t20-six-to-defend": "ELITE",
  };
  type Recorded = { scenarioId: string; seed: string; difficulty: string; similarMatches: number; playerWins: number; playerWinPercent: number };

  test("each model's challenges are the pack's T20 challenges on that model, with their seeds", async () => {
    const { SCENARIO_PACK, RETIRED_SCENARIO_PACK } = await import("@lcxxvi/data");
    const record = JSON.parse(readFileSync("docs/pavilion/stage-c/c8/scenario-difficulty.json", "utf8"));
    const packs = { "synthetic-alpha-01": RETIRED_SCENARIO_PACK.filter((c) => c.format === "T20" && !("modelId" in c)), "calibrated-t20-03": SCENARIO_PACK.filter((c) => "modelId" in c && c.modelId === "calibrated-t20-03") };
    for (const m of record.byModel as { model: keyof typeof packs; seeds: number; challenges: Recorded[] }[]) {
      expect(m.seeds).toBe(4000);
      expect(m.challenges.map((c) => [c.scenarioId, c.seed])).toEqual(packs[m.model].map((c) => [c.scenarioId, c.seed]));
      // The record keeps the labels it was measured under. The retired synthetic definitions still carry them.
      expect(Object.fromEntries(m.challenges.map((c) => [c.scenarioId, c.difficulty]))).toEqual(MEASURED_UNDER);
      if (m.model === "synthetic-alpha-01") expect(packs[m.model].map((c) => c.difficulty)).toEqual(m.challenges.map((c) => c.difficulty));
      for (const c of m.challenges) expect(c.similarMatches).toBeGreaterThanOrEqual(c.playerWins);
    }
  });

  test("C8B: every calibrated T20 label is the ADR 036 rule applied to its measured win rate", async () => {
    const { SCENARIO_PACK } = await import("@lcxxvi/data");
    const record = JSON.parse(readFileSync("docs/pavilion/stage-c/c8/scenario-difficulty.json", "utf8"));
    const measured = (record.byModel as { model: string; challenges: Recorded[] }[]).find((m) => m.model === "calibrated-t20-03")!.challenges;
    const calibrated = SCENARIO_PACK.filter((c) => "modelId" in c && c.modelId === "calibrated-t20-03");
    expect(calibrated).toHaveLength(6);
    for (const challenge of calibrated) {
      const m = measured.find((c) => c.scenarioId === challenge.scenarioId)!;
      expect(m.playerWinPercent).toBe(+((100 * m.playerWins) / m.similarMatches).toFixed(1));
      expect(challenge.difficulty, challenge.scenarioId).toBe(byRule(m.playerWinPercent));
    }
    // The two the rule moved; the other four kept their hand-set labels.
    expect(calibrated.filter((c) => c.difficulty !== MEASURED_UNDER[c.scenarioId]).map((c) => [c.scenarioId, c.difficulty]))
      .toEqual([["t20-death-overs-chase", "STANDARD"], ["t20-super-over-decider", "STANDARD"]]);
  });
});
