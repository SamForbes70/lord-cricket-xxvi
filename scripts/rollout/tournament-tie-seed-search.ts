/**
 * Rollout step 5 (ADR 038): finds run seeds for which the final of a small T20 user tournament (three clubs, a round
 * robin then a final) ends tied on the calibrated gameplay model, so tests/unit/rollout-tournaments.test.ts can show
 * that a tied knockout match of a calibrated run goes to super overs on that model. The league results are fixed
 * (tieSearchLeague in tests/helpers/rollout-tournaments-fixture.ts); only the run seed varies. Prints each seed whose
 * final ties. Run on this branch: seeds 1 to 400 gave five ties (62, 209, 251, 259 and 318); the test uses
 * tour-tie-c03-62.
 *
 * Usage: node --import tsx scripts/rollout/tournament-tie-seed-search.ts <from> <to>
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { viewTournament } from "@lcxxvi/projections";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID } from "@lcxxvi/simulation";
import { playTournamentFixture } from "../../apps/web/src/tournament/runner.js";
import { TIE_SEARCH_COMPETITION, tieSearchLeague } from "../../tests/helpers/rollout-tournaments-fixture.js";

const root = resolve(import.meta.dirname, "../..");
const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
const worldManifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));

{
  const from = Number(process.argv[2] ?? 1), to = Number(process.argv[3] ?? 300);
  const league = tieSearchLeague();
  const final = viewTournament(TIE_SEARCH_COMPETITION, league).next!;
  console.log(`final ${final.fixtureId} ${final.stage} ${final.homeTeamId} v ${final.awayTeamId}`);
  for (let n = from; n <= to; n += 1) {
    const seed = `tour-tie-c03-${n}`;
    const result = playTournamentFixture({ competition: TIE_SEARCH_COMPETITION, fixture: final, runId: "run-rollout5-tie", runSeed: seed, worldBytes, worldManifest,
      teamName: (id) => id, model: { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH } });
    if (result.resultKind === "TIE") console.log(`TIE ${seed} super over winner ${result.superOverWinnerTeamId} ${result.resultText}`);
  }
}
