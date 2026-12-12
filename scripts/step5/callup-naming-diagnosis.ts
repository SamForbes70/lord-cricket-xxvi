/**
 * Plan step 5, stage 5C (docs/pavilion/step5/STAGE5C_CALLUP_FIX.md): the diagnosis of the day a three-tier career on
 * seed `lcxxvi-step5-proof-v1` stopped (season 2, window 1, 2028-03-10), from the unit test's fixture of that day's
 * naming input. Prints, as JSON: each club's room for nation-08 after nations 01 to 07 as stage 3 named them; the exact
 * checks (`legalElevensExist`) for nation-08 alone after them, after their elevens only, and for every nation jointly;
 * and the stage 5C naming of the day with its time (and with the fuller search stopped after one eleven, to time the
 * stage 5C part alone).
 *
 *   node --import tsx scripts/step5/callup-naming-diagnosis.ts [--repeat 5]
 */
import { readFileSync } from "node:fs";
import type { Player } from "@lcxxvi/contracts";
import type { NationId } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { createStateHasher } from "@lcxxvi/simulation";
import { legalElevensExist, nameWindowSquads, roomKind, type ClubRoom, type NameWindowInput, type NationCandidates } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const repeat = Number(argValue("--repeat") ?? "5");
const f = JSON.parse(readFileSync("tests/fixtures/step5/callup-naming-seed-v1-2028-03-10.json", "utf8"));
const NATIONS: NationId[] = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"];
const byId = new Map<string, Pick<Player, "playerId" | "role" | "bowlingStyle">>(f.players.map((p: Player) => [p.playerId, p]));
const clubOf = new Map<string, string>(f.teams.flatMap((t: { teamId: string; squadIds: string[] }) => t.squadIds.map((id) => [id, t.teamId])));
const rooms = (called: ReadonlySet<string>): ClubRoom[] => f.teams.map((t: { teamId: string; squadIds: string[] }) => {
  const ids = t.squadIds.filter((id) => !called.has(id)).map((id) => byId.get(id)!);
  return { teamId: t.teamId, available: ids.length, keepers: ids.filter((p) => p.role === "KEEPER").length, bowlingCapable: ids.filter(isBowlingCapable).length };
});
const poolOf = (n: NationId) => Object.keys(f.nationality).filter((id) => f.nationality[id] === n).sort();
const candidates = (n: NationId): NationCandidates => poolOf(n).map((id) => ({ clubTeamId: clubOf.get(id)!, kind: roomKind(byId.get(id)!) }));
const stage3 = new Set<string>(f.stage3Squads.flatMap((s: { playerIds: string[] }) => s.playerIds));
const stage3Elevens = new Set<string>(f.stage3Squads.flatMap((s: { playerIds: string[]; keeperCoverId: string | null; bowlerCoverId: string | null }) =>
  s.playerIds.filter((id) => id !== s.keeperCoverId && id !== s.bowlerCoverId)));

// Nation-08's room, club by club, after nations 01 to 07 as stage 3 named them.
const room08 = rooms(stage3).flatMap((r) => {
  const mine = poolOf("nation-08").filter((id) => clubOf.get(id) === r.teamId);
  if (mine.length === 0) return [];
  const kinds = [0, 1, 2].map((k) => mine.filter((id) => roomKind(byId.get(id)!) === k).length);
  return [{
    club: r.teamId, available: r.available, keepers: r.keepers, bowlingCapable: r.bowlingCapable,
    spare: Math.max(0, r.available - 14), spareKeepers: Math.max(0, r.keepers - 1), spareBowlers: Math.max(0, r.bowlingCapable - 6),
    nation08: { keepers: kinds[0], bowlingCapable: kinds[1], others: kinds[2] },
  }];
});
const most = (key: "spareKeepers" | "spareBowlers", kind: "keepers" | "bowlingCapable") => room08.reduce((a, r) => a + Math.min(r[key], r.nation08[kind]!, r.spare), 0);

const input: NameWindowInput = {
  world: { teams: f.teams, players: f.players } as never, nationPack: { nations: f.nations, nationality: f.nationality } as never,
  calendar: { windows: [f.window] } as never, windowIndex: f.windowIndex,
  careerState: {
    currentDate: f.currentDate,
    playerConditions: Object.entries(f.fatigueBp).map(([playerId, fatigueBp]) => ({ playerId, fatigueBp })) as never,
    playerReadiness: Object.entries(f.readiness as Record<string, [number, number]>).map(([playerId, [batting, bowling]]) => ({ playerId, batting, bowling })) as never,
  },
  manualEntries: f.manualEntries,
};
const times: number[] = [];
let named = nameWindowSquads(input);
for (let i = 0; i < repeat; i += 1) {
  const t0 = performance.now();
  named = nameWindowSquads(input);
  times.push(Math.round(performance.now() - t0));
}
// The same day with the fuller search stopped after one eleven: the stage 5C part of the cost on its own (same result).
const limitedTimes: number[] = [];
let limited = named;
for (let i = 0; i < repeat; i += 1) {
  const t0 = performance.now();
  limited = nameWindowSquads({ ...input, fullerSearchElevenLimit: 1 });
  limitedTimes.push(Math.round(performance.now() - t0));
}
const flowTimes: number[] = [];
for (let i = 0; i < 200; i += 1) {
  const t0 = performance.now();
  legalElevensExist(rooms(new Set()), NATIONS.map(candidates));
  flowTimes.push(performance.now() - t0);
}
process.stdout.write(`${JSON.stringify({
  nation08RoomAfterStage3: room08,
  nation08UpperBounds: { players: room08.reduce((a, r) => a + Math.min(r.spare, r.nation08.keepers! + r.nation08.bowlingCapable! + r.nation08.others!), 0), keepers: most("spareKeepers", "keepers"), bowlingCapable: most("spareBowlers", "bowlingCapable") },
  checks: {
    nation08AfterStage3Squads: legalElevensExist(rooms(stage3), [candidates("nation-08")]),
    nation08AfterStage3ElevensOnly: legalElevensExist(rooms(stage3Elevens), [candidates("nation-08")]),
    nation08AloneBeforeAnyCallUp: legalElevensExist(rooms(new Set()), [candidates("nation-08")]),
    allEightJointly: legalElevensExist(rooms(new Set()), NATIONS.map(candidates)),
  },
  stage5c: {
    squads: named.squads.map((s) => ({ nationId: s.nationId, size: s.playerIds.length, keeperCoverId: s.keeperCoverId, bowlerCoverId: s.bowlerCoverId, elevensTried: s.fullerSearch?.elevensTried ?? null })),
    protectionHits: named.protectionHits.length, resultSha256: createStateHasher().hash(named),
    namingMs: times, namingMsFullerSearchStoppedAtOne: limitedTimes, sameResultFullerSearchStoppedAtOne: createStateHasher().hash(limited) === createStateHasher().hash(named),
    jointCheckOfEightNationsMsMedian: Math.round(1000 * [...flowTimes].sort((a, b) => a - b)[100]!) / 1000,
  },
}, null, 2)}\n`);
