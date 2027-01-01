/**
 * Marks C1, C2 and C4 of docs/decisions/ADR-054-CAREERS-ON-T20-05.md: the managed club's own league matches on the new engine,
 * against the same matches as the computer plays them today. How the marks are read is in docs/pavilion/step13/CAREERS_OWN_MATCHES.md.
 *
 *   npx tsc -b && npx vite-node scripts/step13/careers/own-matches-measure.ts <career 1..8, or 0 to try the program> <seasons> <rows.jsonl>
 *
 * A career of today's newest world state (V26) is played day by day with every match on auto. Each of the managed club's matches is
 * then played again on LC_T20_MATCH_ROSTER_V4 from what the career stored: the same match id, seed, ground, elevens and order. The
 * career goes on from today's result, so both arms see the same squads. MEASUREMENT ONLY: nothing in the game imports this file.
 */
import { appendFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson, type T20Command } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V26_VERSION, tierFixturePlayed, type PersistentWorldStateV26, type TieredAuctionDecision, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { careerMatchMoment } from "@lcxxvi/data/moments";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStep, fixtureAutopilotStepV3, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, projectT20Scorecard, type T20Session,
} from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import { proposeOpponentT20Command } from "../../../apps/web/src/match/ai-opponent.js";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

type Innings = readonly [runs: number, wickets: number, legalBalls: number];
export type OwnMatchRow = Readonly<{ career: number; season: number; match: string; today: Innings[]; next: Innings[]; moment: string | null; reviews: number; overturned: number }>;
/** The club each career manages: three from tier 1, two from tier 2 and three from tier 3 at the start. */
export const CLUBS = ["team-02", "team-05", "team-08", "team-11", "team-14", "team-17", "team-20", "team-23"] as const;

const [index, seasons, out] = process.argv.slice(2);
const career = Number(index), controlledTeamId = career === 0 ? "team-01" : CLUBS[career - 1];
if (!controlledTeamId || !seasons || !out) throw new Error("usage: <career 1..8> <seasons> <rows.jsonl>");
const seed = career === 0 ? "lcxxvi-careers-smoke" : `lcxxvi-careers-v27-${String(career).padStart(2, "0")}`, careerId = `career-${seed}`, officer = adviseTieredPressV1;
const WORLD_ID = "world-careers-v27";
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const inningsOf = (s: Pick<T20Session, "core">): Innings[] => s.core.innings.map((l) => [l!.innings.runs, l!.innings.wickets, l!.innings.legalBalls]);
const id = (s: { revision: number }) => ({ commandId: `own-${String(s.revision + 1).padStart(6, "0")}`, expectedRevision: s.revision });

/** Both sides by the captain the match screen uses on this model (V9), and the computer's rule for reviews. */
function play(from: RosterT20SessionV4): RosterT20SessionV4 {
  let s = from;
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 3000) throw new Error("NO_PROGRESS");
    const a = s.core.reviews.pending, v5 = rosterT20ReviewMatchAsV5(s);
    const command = a ? { ...id(s), actorId: `AI:${a.reviewTeamId}`, kind: "REVIEW_DECISION", payload: { teamId: a.reviewTeamId, review: captainReviews(rosterT20ReviewNoteFor(s)!) } }
      : { ...(s.setup.teams.reduce<T20Command | null>((found, t) => found ?? proposeOpponentT20Command(v5, t.teamId, undefined, false, false, { version: "V9" } as never), null)
        ?? (s.core.phase === "READY" ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } : fixtureAutopilotStep(v5))), ...id(s) };
    s = executeRosterT20ReviewCommand(s, command).session;
  }
  return s;
}

let opening = sim.createNewTieredWorldState({
  worldId: WORLD_ID, careerId, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId,
  worldStateVersion: PERSISTENT_WORLD_STATE_V26_VERSION, nameLayer: "V2", abilities: ABILITIES,
}).state as unknown as PersistentWorldStateV26;
let played = 0, owedBlock: number | null = null;
for (let season = 1; season <= Number(seasons); season += 1) {
  const began = Date.now(), pack = buildLifecycleRosterPack(opening.lifecycle.activeWorld, WORLD_ID, opening.currentSeasonNumber, 0);
  const schedules = new Map(opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.matchId, { gameId: t.schedule.gameId, f }] as const)));
  let state = opening as unknown as sim.TieredCareerSaveState;
  while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer: officer }, turn)).state;
  const finished = state as TieredMatchDayState;
  const setup = sim.previewTieredRenewals({ state: finished, nationPack: NATIONS, pressOfficer: officer });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [], close = { state: finished, nationPack: NATIONS, renewals, pressOfficer: officer };
  const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  const closed = sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } });

  const own = closed.completedRecord.tiers.flatMap((t) => (t.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed))
    .filter((m) => m.homeTeamId === controlledTeamId || m.awayTeamId === controlledTeamId).sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : 1));
  const rows = own.map((m): OwnMatchRow => {
    const { gameId, f } = schedules.get(m.matchId)!, asked = { gameId, matchId: m.matchId, seed: f.matchSeed, format: "T20" as const, selection: { groundId: f.groundId, teams: m.selectedTeams } };
    let today = createRosterT20Session(pack, asked as never, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
    while (today.core.phase !== "COMPLETE") today = executeRosterT20Command(today, fixtureAutopilotStepV3(today as unknown as T20Session)).session;
    // The proof that this is the career's own match: played again as the computer played it, it gives the stored scorecard.
    if (canonicalJson(projectT20Scorecard(today as unknown as T20Session)) !== canonicalJson(m.scorecard)) throw new Error(`NOT_THE_CAREERS_MATCH ${m.matchId}`);
    played += 1;
    const at = careerMatchMoment({ careerId, n: played, matchId: m.matchId, format: "T20", owedBlock });
    owedBlock = at.owedBlock;
    const s = play(createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", ...asked, moment: at.setup, startingTiredness: {} }));
    const outcomes = s.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => (e.payload as unknown as { outcome: string }).outcome);
    return { career, season, match: m.matchId, today: inningsOf(today as unknown as T20Session), next: inningsOf(s as unknown as T20Session), moment: s.core.moment?.id ?? null,
      reviews: outcomes.filter((o) => o !== "NOT_REVIEWED" && o !== "NO_REVIEWS_LEFT").length, overturned: outcomes.filter((o) => o === "OVERTURNED").length };
  });
  appendFileSync(out, rows.map((x) => `${JSON.stringify(x)}\n`).join(""));
  console.error(`career ${career} season ${season}: ${rows.length} matches, ${Math.round((Date.now() - began) / 1000)} s`);
  opening = closed.state as unknown as PersistentWorldStateV26;
}
