/**
 * How often the greats win: every great side against every club, and the great sides against each other, both sides on
 * the fixture autopilot, home and away in turn. Read-only. The seeds are fixed, so the same command gives the same table.
 * Run: node --import tsx scripts/greats/greats-balance.ts [T20|ODI] [matches per pairing] [part] [parts] [lift for the clubs]
 */
import { readFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import {
  createRosterODISession, createRosterT20Session, executeRosterODICommand, executeRosterT20Command, fixtureAutopilotStepV3, odiFixtureAutopilotStepV2, registeredModelById,
  type ODISession, type T20Session,
} from "@lcxxvi/simulation";
import { greatsEleven, greatsMatch, type GreatsFile } from "../../apps/web/src/greats/greats.js";

const read = <T,>(name: string) => JSON.parse(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url), "utf8")) as T;
const raw = read<WorldPack & { world?: WorldPack }>("fictional-eight-01.json");
const world = raw.world ?? raw, file = read<GreatsFile>("all-time-greats-01.json");
const format = (process.argv[2] ?? "T20") as "T20" | "ODI", each = Number(process.argv[3] ?? 4), part = Number(process.argv[4] ?? 0), parts = Number(process.argv[5] ?? 1), lift = Number(process.argv[6] ?? 0);
const entry = registeredModelById(format === "T20" ? "calibrated-t20-03" : "calibrated-odi-01")!;
const model = { modelId: entry.modelId, modelHash: entry.modelHash };

function play(sides: [string, string], n: number) {
  const match = greatsMatch(world, file, sides, lift);
  const seed = `greats-balance-${format}-${sides.join("-")}-${n}`;
  const teams = (n % 2 ? [...sides].reverse() : sides).map((teamId) => ({ teamId, ...greatsEleven(match, teamId, format) }));
  const request = { gameId: seed, matchId: seed, seed, format, selection: { groundId: world.grounds[n % world.grounds.length]!.groundId, teams } };
  let core: T20Session["core"] | ODISession["core"];
  if (format === "T20") {
    let s = createRosterT20Session(match.pack, request, model);
    while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV3(s as unknown as T20Session)).session;
    core = (s as unknown as T20Session).core;
  } else {
    let s = createRosterODISession(match.pack, request, model);
    while (s.core.phase !== "COMPLETE") s = executeRosterODICommand(s, odiFixtureAutopilotStepV2(s as unknown as ODISession)).session;
    core = (s as unknown as ODISession).core;
  }
  return core;
}

const clubs = world.teams.map((t) => t.teamId), greats = file.sides.map((s) => s.teamId);
// A lift changes the clubs only, so the great sides then meet the clubs alone.
const pairs = [...greats.flatMap((g) => clubs.map((c): [string, string] => [g, c])), ...lift ? [] : greats.flatMap((g, i) => greats.slice(i + 1).map((h): [string, string] => [g, h]))];
const rows: { sides: [string, string]; winner: string | null; innings: { team: string; runs: number; wickets: number; first: boolean }[] }[] = [];
pairs.forEach((sides, i) => {
  if (i % parts !== part) return;
  for (let n = 0; n < each; n += 1) {
    const core = play(sides, n) as unknown as { result: { winnerTeamId?: string | null } | null; battingFirstId: string; innings: { innings: { runs: number; wickets: number } }[] };
    const second = sides.find((t) => t !== core.battingFirstId)!;
    rows.push({ sides, winner: core.result?.winnerTeamId ?? null, innings: core.innings.map(({ innings }, k) => ({ team: k ? second : core.battingFirstId, runs: innings.runs, wickets: innings.wickets, first: k === 0 })) });
  }
});
console.log(JSON.stringify(rows));
