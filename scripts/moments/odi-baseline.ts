/**
 * ADR 052: one-day matches as they were before LC_ODI_MATCH_V2, one SHA-256 of the whole session for each (set-up, manifest,
 * state, events, receipts and commands). Written once at 6a51149, before the engine changed; tests/unit/odi-moments-engine.test.ts
 * plays the same matches again and compares.
 *
 *   node --import tsx scripts/moments/odi-baseline.ts tests/fixtures/odi/moments-baseline-6a51149.json
 */
import { writeFileSync } from "node:fs";
import { canonicalStateBytes, sha256Hex, type ODISession } from "@lcxxvi/simulation";
import { modelChoice, playMatch, setupFor, type Driver } from "../stage-d/d1-odi-game.js";

export const BASELINE_CASES = [
  { model: "synthetic-alpha-01", driver: "autopilot", caseId: "moments-1", seed: "odi-moments-baseline-1", teamIds: ["team-01", "team-02"], groundId: "ground-01" },
  { model: "synthetic-alpha-01", driver: "captain", caseId: "moments-2", seed: "odi-moments-baseline-2", teamIds: ["team-03", "team-04"], groundId: "ground-02" },
  { model: "calibrated-odi-01", driver: "autopilot-v2", caseId: "moments-3", seed: "odi-moments-baseline-3", teamIds: ["team-05", "team-06"], groundId: "ground-03" },
  { model: "calibrated-odi-01", driver: "captain", caseId: "moments-4", seed: "odi-moments-baseline-4", teamIds: ["team-07", "team-08"], groundId: "ground-04" },
] as const satisfies readonly { model: string; driver: Driver; caseId: string; seed: string; teamIds: readonly string[]; groundId: string }[];
export function baselineMatch(c: (typeof BASELINE_CASES)[number]): ODISession {
  const model = modelChoice(c.model);
  return playMatch(setupFor({ ...c, teamIds: [...c.teamIds] }, 0, model.registered), c.driver, model);
}
export const sessionSha256 = (s: ODISession): string => sha256Hex(canonicalStateBytes(s));

if (process.argv[1]?.endsWith("odi-baseline.ts")) {
  const out = Object.fromEntries(BASELINE_CASES.map((c) => { const s = baselineMatch(c); return [c.caseId, { events: s.events.length, sha256: sessionSha256(s) }]; }));
  writeFileSync(process.argv[2]!, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out));
}
