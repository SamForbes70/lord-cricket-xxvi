import type { PersistentWorldStateV27 } from "@lcxxvi/contracts/tiered";
import { TIERED_ABILITIES, TIERED_FEATURED_PACK_V3 } from "@lcxxvi/data/tiered";
import { tieredCastPlaces, tieredGuestPlaces } from "@lcxxvi/simulation/tiered";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import type { AuctionRoomView } from "../../apps/web/src/tiered/tiered-auction.js";

/**
 * The default names over a whole season of a three-tier career, through the renewals and the auction to the next opening:
 * everything the worker sends the page is read. No player or club may show the name the game generated: a starting player
 * and a club have their listed name (45 are spelt a little differently), the six star players, the three guests and the thirteen named cricketers (world state V27) their own, each only in the place
 * the career's own reference gives them, and a player made during the career an ordinary one,
 * and nobody's name may change. It also reads what Home says at a season's end. A full season is played, so it takes
 * a few minutes.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const json = <T>(path: string) => JSON.parse(read(path).toString("utf8")) as T;
type Named = { playerId: string; name: string };
const world = json<{ players: Named[]; teams: { teamId: string; name: string }[] }>("packages/data/worlds/fictional-tiers-24-01.json");
const layer = json<{ players: Named[]; clubs: { teamId: string; name: string }[]; createdNames: { given: string[]; family: string[] }[] }>("packages/data/worlds/australian-indian-names-24-03.json");
const { stars, guests, cast } = TIERED_FEATURED_PACK_V3;
/** The seed the runtime gives a career with the id below, which alone places the three guests and the thirteen. The career's stored reference must say the same. */
const SEED = "lcxxvi-tiered-layerseason01";
const placed = [...stars.map(({ featuredId, playerId }) => ({ featuredId, playerId })), ...tieredGuestPlaces(SEED, () => true), ...tieredCastPlaces(SEED, () => true)];
const featuredName = new Map([...stars, ...guests, ...cast].map((p) => [p.featuredId, p.name]));
const listed = new Map<string, string>([...layer.players.map((p) => [p.playerId, p.name] as const), ...layer.clubs.map((c) => [c.teamId, c.name] as const), ...Object.entries(TIERED_ABILITIES.names),
  ...placed.map((p) => [p.playerId, featuredName.get(p.featuredId)!] as const)]);
const layerNames = new Set(listed.values());
const ordinary = new Set(layer.createdNames.flatMap((g) => g.given.flatMap((first) => g.family.map((last) => `${first} ${last}`))));
/** World state V28: home-based players and new free agents are named from their nation's own invented names. */
const national = new Set(json<{ nations: { given: string[]; family: string[] }[] }>("packages/data/worlds/real-nations-08-01.json").nations.flatMap((n) => n.given.flatMap((first) => n.family.map((last) => `${first} ${last}`))));
const own = [...world.players, ...world.teams].map((x) => x.name).filter((name) => !layerNames.has(name) && !ordinary.has(name));
const pattern = new RegExp(`(?<![\\p{L}])(?:${own.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}])`, "gu");

/** Every player's name shown so far, by id. */
const shown = new Map<string, string>();
/** The generated names in anything sent to the page, and every player shown with a name that is not theirs. */
const wrong = (sent: unknown) => {
  const out = new Set(JSON.stringify(sent).match(pattern) ?? []);
  const visit = (value: unknown): void => {
    if (value === null || typeof value !== "object") return;
    const { playerId, name } = value as { playerId?: unknown; name?: unknown };
    if (typeof playerId === "string" && typeof name === "string") {
      const right = listed.has(playerId) ? name === listed.get(playerId) : playerId.startsWith("home-") ? national.has(name) : ordinary.has(name) || national.has(name);
      if (!right || (shown.get(playerId) ?? name) !== name) out.add(`${playerId}: ${name}`);
      shown.set(playerId, name);
    }
    for (const v of Object.values(value)) visit(v);
  };
  visit(sent);
  return [...out];
};

describe("a season with the default names", () => {
  const found: [string, string[]][] = [];
  const check = (where: string, sent: unknown) => { const names = wrong(sent); if (names.length) found.push([where, names]); };
  let end: TieredView;
  let next: TieredView;
  const rooms: AuctionRoomView[] = [];
  let reference: PersistentWorldStateV27["featuredPlayers"];

  beforeAll(async () => {
    const realSetTimeout = globalThis.setTimeout;
    const store = new MemoryTieredWorldStore();
    const runtime = createTieredRuntime({
      worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: json("packages/data/worlds/fictional-tiers-24-01.manifest.json"),
      nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), nameLayerBytes: async (id) => new Uint8Array(read(`packages/data/worlds/${id}.json`)),
      realNationBytes: async () => new Uint8Array(read("packages/data/worlds/real-nations-08-01.json")),
      abilitiesBytes: async () => new Uint8Array(read("packages/data/worlds/namesake-abilities-24-01.json")),
      store, ownerId: "layer-season", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "layerseason01",
      turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
    });
    let view = await runtime.create("team-11", "DEFAULT");
    reference = ((await new TieredWorldRepository(store).load(view.saveId))!.state as unknown as PersistentWorldStateV27).featuredPlayers;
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

  it("puts the stars, the guests and the thirteen where the career's own reference says, and nobody else", () => {
    expect(reference).toMatchObject({ featuredPackId: TIERED_FEATURED_PACK_V3.featuredPackId });
    expect(reference!.players).toEqual(placed);
    expect(new Set(placed.map((p) => p.playerId)).size).toBe(6 + 3 + 13);
    // Every one of them was on a screen in the season, each under their own name (`wrong` holds a name to its id).
    expect(placed.filter((p) => shown.get(p.playerId) !== featuredName.get(p.featuredId))).toEqual([]);
    expect([...shown].filter(([id, name]) => [...featuredName.values()].includes(name) && !placed.some((p) => p.playerId === id))).toEqual([]);
  });

  it("shows the listed name of every player and club that has one, in the auction and everywhere else", () => {
    expect(rooms.length).toBeGreaterThan(1);
    expect(rooms.at(-1)!.results.length).toBeGreaterThan(40);
    const lots = rooms.flatMap((r) => (r.lot ? [r.lot] : []));
    expect(lots.filter((l) => listed.has(l.playerId) && l.name !== listed.get(l.playerId)).map((l) => l.name)).toEqual([]);
    expect(found).toEqual([]);
  });

  it("gives the players made during the season ordinary names, each its own", () => {
    const made = [...shown].filter(([id]) => !listed.has(id));
    expect(made.length).toBeGreaterThan(0);
    expect(new Set(made.map(([, name]) => name)).size).toBe(made.length);
  });

  it("says at a season's end what comes next, and counts the season just finished", () => {
    expect(end.renewals).toBe(true);
    expect(end.notes[0]).toMatch(/renewals/);
    expect(end.notes[0]).not.toMatch(/match day|the XI/);
    expect(end.finishedSeasons).toBe(1);
    expect(next.finishedSeasons).toBe(1);
  });
});
