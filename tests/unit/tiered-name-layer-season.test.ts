import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import type { AuctionRoomView } from "../../apps/web/src/tiered/tiered-auction.js";

/**
 * The optional name layer over a whole season of a three-tier career, through the renewals and the auction to the next
 * opening: everything the worker sends the page is read, and no player who has a listed name may show the game's own.
 * It also reads what Home says at a season's end. A full season is played, so it takes a minute or two.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const json = <T>(path: string) => JSON.parse(read(path).toString("utf8")) as T;
type Named = { playerId: string; name: string };
const world = json<{ players: Named[]; teams: { teamId: string; name: string }[] }>("packages/data/worlds/fictional-tiers-24-01.json");
const layer = json<{ players: Named[]; clubs: { teamId: string; name: string }[] }>("packages/data/worlds/australian-domestic-names-24-01.json");
const listed = new Map([...layer.players.map((p) => [p.playerId, p.name] as const), ...layer.clubs.map((c) => [c.teamId, c.name] as const)]);
const layerNames = new Set(listed.values());
const own = [...world.players, ...world.teams].map((x) => x.name).filter((name) => !layerNames.has(name));
const pattern = new RegExp(`(?<![\\p{L}])(?:${own.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}])`, "gu");

/** Names shown for players made during the career, who have no listed name; one may repeat a starting player's own. */
function madeInCareer(sent: unknown, names = new Set<string>()): Set<string> {
  if (sent === null || typeof sent !== "object") return names;
  const { playerId, name } = sent as { playerId?: unknown; name?: unknown };
  if (typeof playerId === "string" && typeof name === "string" && !listed.has(playerId)) names.add(name);
  for (const value of Object.values(sent)) madeInCareer(value, names);
  return names;
}

/** The game's own names of listed players and clubs in anything sent to the page. */
const wrong = (sent: unknown) => {
  const made = madeInCareer(sent);
  return [...new Set(JSON.stringify(sent).match(pattern) ?? [])].filter((name) => !made.has(name));
};

describe("a season with the Australian domestic names", () => {
  const found: [string, string[]][] = [];
  const check = (where: string, sent: unknown) => { const names = wrong(sent); if (names.length) found.push([where, names]); };
  let end: TieredView;
  let next: TieredView;
  const rooms: AuctionRoomView[] = [];

  beforeAll(async () => {
    const realSetTimeout = globalThis.setTimeout;
    const runtime = createTieredRuntime({
      worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: json("packages/data/worlds/fictional-tiers-24-01.manifest.json"),
      nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), nameLayerBytes: async () => new Uint8Array(read("packages/data/worlds/australian-domestic-names-24-01.json")),
      store: new MemoryTieredWorldStore(), ownerId: "layer-season", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "layerseason01",
      turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
    });
    let view = await runtime.create("team-11", "AUSTRALIAN_DOMESTIC");
    while (view.stage !== "SEASON_FINISHED") {
      check(`view ${view.date}`, view);
      view = await runtime.advance(() => undefined);
    }
    end = view;
    check("season end", view);
    for (const p of view.players.slice(0, 3)) check(`profile ${p.playerId}`, await runtime.player(p.playerId, () => undefined));
    const kept = view.results.flat().filter((r) => r.involvesUser && r.kept).at(-1)!;
    check("replay", await runtime.replay(kept.fixtureId));
    const { renewals } = await runtime.renewals(null);
    check("renewals", renewals);
    check("renewals confirmed", await runtime.renewals({ decisions: [], confirm: true }));
    let step = await runtime.auction(null);
    for (; step.view === null; step = await runtime.auction("D")) { rooms.push(step.room); check(`lot ${step.room.lotNumber}`, step.room); }
    rooms.push(step.room);
    check("auction results", step.room);
    next = step.view;
    check("next opening", next);
    check("history", await runtime.history(() => undefined));
  }, 1_200_000);

  it("shows the listed name of every player and club that has one, in the auction and everywhere else", () => {
    expect(rooms.length).toBeGreaterThan(1);
    expect(rooms.at(-1)!.results.length).toBeGreaterThan(40);
    const lots = rooms.flatMap((r) => (r.lot ? [r.lot] : []));
    expect(lots.filter((l) => listed.has(l.playerId) && l.name !== listed.get(l.playerId)).map((l) => l.name)).toEqual([]);
    expect(found).toEqual([]);
  });

  it("says at a season's end what comes next, and counts the season just finished", () => {
    expect(end.renewals).toBe(true);
    expect(end.notes[0]).toMatch(/renewals/);
    expect(end.notes[0]).not.toMatch(/match day|the XI/);
    expect(end.finishedSeasons).toBe(1);
    expect(next.finishedSeasons).toBe(1);
  });
});
