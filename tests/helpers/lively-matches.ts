/** Whole matches played by the fixture autopilot, with today's commentary feed, for the lively commentary's tests and scripts. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Format } from "@lcxxvi/contracts";
import { projectMatchCommentary, type CommittedCommentarySourceEvent } from "@lcxxvi/projections";
import {
  createT20CorpusRequest, runFixtureODI, runFixtureRed5, runFixtureT20, validateODIMatchSetup, validateRed5MatchSetup, validateT20MatchSetup,
} from "@lcxxvi/simulation";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8"));
const manifest = read("packages/data/worlds/fictional-eight-01.manifest.json");
const allNames: Record<string, string> = Object.fromEntries(world.players.map((p: { playerId: string; name: string }) => [p.playerId, p.name]));
const teams: Record<string, string> = Object.fromEntries(world.teams.map((t: { teamId: string; name: string }) => [t.teamId, t.name]));

export interface PlayedMatch {
  format: Format;
  matchId: string;
  events: CommittedCommentarySourceEvent[];
  names: Record<string, string>;
  teamNames: Record<string, string>;
  teamIds: [string, string];
  /** Each player's side, from the setup. */
  sideOf: Record<string, string>;
  /** The result the match engine itself reached. */
  result: MatchResult;
}
type MatchResult = NonNullable<ReturnType<typeof runFixtureRed5>["core"]["result"]>;

function played(format: Format, matchId: string, setup: { teams: readonly { teamId: string; xi: readonly { playerId: string }[] }[] }, session: { events: unknown; core: { result: unknown } }): PlayedMatch {
  return {
    format, matchId, events: session.events as CommittedCommentarySourceEvent[], teamNames: teams,
    names: Object.fromEntries(setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, allNames[p.playerId]!]))),
    sideOf: Object.fromEntries(setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, t.teamId]))),
    result: session.core.result as MatchResult,
    teamIds: [setup.teams[0]!.teamId, setup.teams[1]!.teamId],
  };
}

export function playMatch(format: Format, index: number): PlayedMatch {
  const matchId = `m-lively-${format.toLowerCase()}-${index}`;
  if (format === "T20") {
    const raw = read("tests/fixtures/t20/seed_corpus.json").cases[index];
    const setup = validateT20MatchSetup(createT20CorpusRequest(raw, read("tests/fixtures/world/t20-valid-setup.json"), world), bytes, manifest);
    return played(format, setup.matchId, setup, runFixtureT20(setup));
  }
  const base = read(`tests/fixtures/world/${format === "ODI" ? "odi" : "red5"}-valid-setup.json`);
  const seed = createHash("sha256").update(matchId).digest("hex").slice(0, base.setup.seed.length);
  const request = { ...base, setup: { ...base.setup, matchId, seed } };
  if (format === "ODI") {
    const setup = validateODIMatchSetup(request, bytes, manifest);
    return played(format, matchId, setup, runFixtureODI(setup, 1200));
  }
  const setup = validateRed5MatchSetup(request, bytes, manifest);
  return played(format, matchId, setup, runFixtureRed5(setup, 6000));
}

export function feedFor(match: PlayedMatch) {
  return projectMatchCommentary({
    format: match.format, events: match.events, playerNames: match.names, teamNames: match.teamNames, teamIds: match.teamIds,
    presentationKey: `lcxxvi-commentary:${match.format}:${match.matchId}`,
  }).entries;
}

export const contextFor = (match: PlayedMatch) => ({ format: match.format, matchKey: match.matchId, playerNames: Object.values(match.names), drawn: match.format === "RED_BALL" && match.result?.kind === "DRAW" });
