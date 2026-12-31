import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { CALIBRATED_T20_05_MODEL_HASH, T20_05_BOWLING_PACK, T20_05_BOWLING_PACK_SHA256 } from "@lcxxvi/data/t20-05";
import {
  likelyT20Total, matchSituation, T20_EXPECTATION_TABLE, T20_EXPECTATION_TABLE_CALIBRATED_T20_05, T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN, t20ExpectationTableFor,
  t20LikelyTotalTableFor, t20WinChanceTableFor,
} from "@lcxxvi/projections";
import { MODEL_REGISTRY, projectT20Scorecard, type T20Session } from "@lcxxvi/simulation";
import { matchEngineLabel, matchEngineName } from "../../apps/web/src/match/model-label.js";
import { runCaptainT20 } from "../../scripts/stage-c/c8b-captain-driver.js";
import { newT2005, playOn } from "../helpers/t20-05.js";

/** ADR 051: what is fixed about calibrated-t20-05 once it is released. A change here needs a new model, not a new number. */
const sha = (value: unknown) => createHash("sha256").update(canonicalJson(value)).digest("hex");
const summary = (s: T20Session) => ({ innings: projectT20Scorecard(s).innings.map((i) => `${i!.runs}/${i!.wickets}`).join(" "), lastEventHash: s.lastEventHash });
/** Case, repeat, both innings, last event hash. */
const PINNED_AUTOPILOT = [
  [0,0, "151/8 108/7", "7f7479681551889139644dfb38a87b55043e11f1fd7322ac2f6f189350720b7d"],
  [23,1, "154/5 155/3", "77c69256d46d98bc134f8db811923fb69d92ac0ac649e9ed02ad30e531d2a814"],
  [61,2, "163/4 163/4", "4b775cdf9b159eabd154de50a857b10e703f623c9ffc1a7606cd3b9d27d80871"],
] as const;
const PINNED_CAPTAIN = [
  [0,0, "121/10 86/10", "c6a4b100e635872cb951597f3cda33a6968a0f130588635461de639bca51893f"],
  [23,1, "164/7 165/5", "2a7dba580b14512edce97909dd822f121bc3705f1b429e77fe2506366d88f104"],
  [61,2, "194/4 184/10", "d816b38523d44ff51c8d025a04c940cab691b1b31dfd429740df01f6961b59cb"],
] as const;

describe("calibrated-t20-05 is fixed", () => {
  it("has a pinned bowling pack and a pinned hash over its five components", () => {
    expect(sha(T20_05_BOWLING_PACK)).toBe(T20_05_BOWLING_PACK_SHA256);
    expect(T20_05_BOWLING_PACK_SHA256).toBe("71d009fdda70b412b1b16e4a1da4ab0f4570e5652da4e412c285311b8b4de07b");
    expect(CALIBRATED_T20_05_MODEL_HASH).toBe("5d391824779bf88e6da62b13914aa57fb5ee89b69b3bf2f7adfdedb01551c94c");
    expect(MODEL_REGISTRY["calibrated-t20-05"].modelHash).toBe(CALIBRATED_T20_05_MODEL_HASH);
  });
  it.each(PINNED_AUTOPILOT)("plays case %i, repeat %i to the same last event (autopilot)", (index, repeat, innings, lastEventHash) => {
    expect(summary(playOn(newT2005(index, repeat), () => null, () => false))).toEqual({ innings, lastEventHash });
  }, 60_000);
  it.each(PINNED_CAPTAIN)("plays case %i, repeat %i to the same last event (captain V9 on both sides)", (index, repeat, innings, lastEventHash) => {
    expect(summary(runCaptainT20(newT2005(index, repeat).setup, 3000, { version: "V9" }))).toEqual({ innings, lastEventHash });
  }, 60_000);
  it("is named for the player", () => {
    expect(matchEngineLabel("calibrated-t20-05")).toBe("calibrated 2026, fifth version (calibrated-t20-05)");
    expect(matchEngineName("calibrated-t20-05")).toBe("the newest T20 match engine");
  });
});

describe("its likely total and win chance", () => {
  it("both read the table measured with captain V9, who is in every match on it", () => {
    expect(t20ExpectationTableFor("calibrated-t20-05")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_05);
    expect(t20LikelyTotalTableFor("calibrated-t20-05")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN);
    expect(t20WinChanceTableFor("calibrated-t20-05")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN);
    // ADR 054: measured to serve calibrated-t20-06 too (docs/pavilion/step13/T20_06_WIN_CHANCE.md).
    for (const table of [t20LikelyTotalTableFor, t20WinChanceTableFor]) expect(table("calibrated-t20-06")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN);
    const situation = matchSituation({ format: "T20", runs: 45, wickets: 1, legalBalls: 36, targetToWin: null, lastWicket: null, partnershipKnown: false, matchComplete: false, modelId: "calibrated-t20-05" })!;
    expect(situation.projectedTotal).toBe(likelyT20Total(45, 1, 36, T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN));
  });
  it("the tables are generated from the 100 corpus cases on this model", () => {
    for (const [table, version, file, flags] of [
      [T20_EXPECTATION_TABLE_CALIBRATED_T20_05, "LC_T20_EXPECTATION_TABLE_C05_V1", "", "\\."],
      [T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN, "LC_T20_EXPECTATION_TABLE_C05_CAPTAIN_V1", "-captain", " --driver=captain\\."],
    ] as const) {
      expect(table).toMatchObject({ version, modelId: "calibrated-t20-05", modelHash: CALIBRATED_T20_05_MODEL_HASH, innings: 100, inputCorpusSha256: T20_EXPECTATION_TABLE.inputCorpusSha256 });
      expect(table.rows).toHaveLength(20);
      expect(readFileSync(`packages/projections/src/t20-expectation-table-calibrated-t20-05${file}.ts`, "utf8"))
        .toMatch(new RegExp(`^/\\*\\*\\r?\\n \\* GENERATED by scripts/pavilion-t20-expectation\\.ts --model=calibrated-t20-05${flags}`));
    }
    expect(T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN.captain).toBe("LC_T20_TACTICAL_CAPTAIN_V9");
  });
  it("the win chance reads the table that scored better on chases captain V9 played, in both folds", () => {
    const file = (name: string) => JSON.parse(readFileSync(`docs/pavilion/b9/win-chance-evaluation-calibrated-t20-05${name}.json`, "utf8"));
    const own = file("-captain-chases"), captain = file("-captain-chases-captain-table");
    for (const e of [own, captain]) expect(e).toMatchObject({ model: "calibrated-t20-05", modelHash: CALIBRATED_T20_05_MODEL_HASH, chases: 100 });
    expect(captain.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN.version);
    expect(captain.brier.raw).toBeLessThan(captain.brier.baseRate);
    for (const fold of [0, 1]) expect(captain.crossValidation[fold].raw).toBeLessThan(own.crossValidation[fold].raw);
    // B9's rule: a recalibration is used only if it improves the held-out score in both folds. Here it improves neither.
    for (const fold of captain.crossValidation) expect(fold.recalibrated).toBeGreaterThan(fold.raw);
  });
});
