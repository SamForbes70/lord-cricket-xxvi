/**
 * Owner request 22, Brighton Dads and Lads (docs/pavilion/step13/BRIGHTON_DADS_AND_LADS.md): the third name layer, who is in it, the
 * same results with the second layer's names, and who the red-hair lines may be about.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldStateV26CoreSchema, PersistentWorldStateV27CoreSchema, TieredAnyNameLayerRefSchema,
  type PersistentWorldStateV27,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import {
  BRIGHTON_HISTORY, BRIGHTON_NAME, TIERED_FEATURED_PACK_V3, TIERED_NAME_LAYER_V2_PINS, TIERED_NAME_LAYER_V3_PINS, adultOn, isBrightonRedhead, validateTieredNameLayerV3,
} from "@lcxxvi/data/tiered";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { BRIGHTON_POOL, COLOUR_POOL, RECORDED_REDS, SPOKEN_POOL, projectLivelyCommentary, renderColourLine, voiceKey, type BrightonTalk } from "@lcxxvi/projections/colour";
import * as sim from "@lcxxvi/simulation/tiered";
import { CHEEKY_RED_LINES, CHEEKY_RED_LINES_ON } from "../../packages/projections/dist/colour/pool-brighton.js";
import { clubKit } from "../../apps/web/src/club-art/kit.js";
import { playerPart } from "../../apps/web/src/scenes/casting.js";
import { RED_HAIR, RED_SKIN, isRedhead, portraitSpec, setRedheads } from "../../apps/web/src/world/player-visuals.js";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { contextFor, feedFor, playMatch } from "../helpers/lively-matches.js";
import { NATIONS, TIERED_WORLD, tieredCareer } from "../helpers/tiered-t20-06.js";

// The stadium is JSX, which the tools' type check does not read, so it is loaded by a path it does not follow.
const stadiumView = "../../apps/web/src/stadium/StadiumView.js";
const { castFor } = (await import(/* @vite-ignore */ stadiumView)) as { castFor: (...args: unknown[]) => { dress: (id: string, as: string) => object } };
const bytes = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}.json`, import.meta.url)));
const second = sim.verifyTieredNameLayerV2Bytes(bytes("australian-indian-names-24-02"), TIERED_WORLD);
const third = sim.verifyTieredNameLayerV3Bytes(bytes("australian-indian-names-24-03"), TIERED_WORLD);
const START = "2027-03-01";
const squad = TIERED_WORLD.teams.find((t) => t.teamId === "team-24")!.squadIds;
const inSquad = new Set(squad);
const born = new Map(TIERED_WORLD.players.map((p) => [p.playerId, p.birthDate]));
const nameOf = new Map(third.players.map((p) => [p.playerId, p.name]));
/** The grown men the club's annual report names: fathers, and sons who had finished school by the end of 2023. Nobody else may be added. */
const DADS = ["Geoff Spicer", "Chris Gianatti", "Anthony Mazzoni", "Ian Hepples", "Michael Sneyd", "Paul Marsh", "Tom Howitt", "Justin Wilson", "Steve Shaw", "Matt Dwyer", "Dave Gill", "Trevor Loffel", "Marty Bowen", "Kim Teschendorff", "Guy French-Wright"];
const LADS = ["Harry Penwright", "Tom Gianatti", "Kevin Liu", "James Hepples", "Tommy Mazzoni"];
/** The one Julian Penwright of a V27 career is the star keeper (owner decision, 1 January 2027), 24 at the start, in Geoff Spicer's place. */
const star = TIERED_FEATURED_PACK_V3.stars.find((s) => s.name === "Julian Penwright")!;
const JULIAN = star.playerId, HARRY = "p464";

describe("the third name layer", () => {
  it("is the second with one club of tier 3, its ground and its twenty players renamed", () => {
    const file = bytes("australian-indian-names-24-03");
    expect([createHash("sha256").update(file).digest("hex"), file.length]).toEqual([TIERED_NAME_LAYER_V3_PINS.fileSha256, TIERED_NAME_LAYER_V3_PINS.byteLength]);
    expect(third.clubs.filter((c) => c.teamId !== "team-24")).toEqual(second.clubs.filter((c) => c.teamId !== "team-24"));
    expect(third.players.filter((p) => !inSquad.has(p.playerId))).toEqual(second.players.filter((p) => !inSquad.has(p.playerId)));
    expect(third.createdNames.map(({ given, family }) => ({ given, family }))).toEqual(second.createdNames.map(({ given, family }) => ({ given, family })));
    expect(third.clubs.find((c) => c.teamId === "team-24")).toMatchObject({ name: BRIGHTON_NAME, groundName: "Brighton Beach Oval", competition: "Cricket Southern Bayside", listedCaptain: "Chris Gianatti" });
    expect(() => validateTieredNameLayerV3(second, TIERED_WORLD)).toThrow();
    const changed = file.slice(); changed[changed.length - 3]! ^= 1;
    expect(() => sim.verifyTieredNameLayerV3Bytes(changed, TIERED_WORLD)).toThrow();
  });

  it("has only the grown men the club names, grown in the game too, with the sons in the youngest places", () => {
    const rows = third.players.filter((p) => inSquad.has(p.playerId));
    expect(rows.filter((p) => p.contractStatus === "Dads").map((p) => p.name).sort()).toEqual([...DADS].sort());
    expect(rows.filter((p) => p.contractStatus === "Lads").map((p) => p.name).sort()).toEqual([...LADS].sort());
    for (const id of squad) expect(adultOn(born.get(id)!, START), nameOf.get(id)).toBe(true);
    const youngest = [...squad].sort((a, b) => born.get(b)!.localeCompare(born.get(a)!)).slice(0, 5);
    expect(youngest.map((id) => nameOf.get(id)).sort()).toEqual([...LADS].sort());
    // No name a career makes for a new player can be one of theirs.
    for (const g of third.createdNames) for (const name of [...DADS, ...LADS]) expect(g.given.includes(name.split(" ")[0]!) && g.family.includes(name.split(" ").slice(1).join(" ")), name).toBe(false);
  });

  it("makes each father at least seventeen years older than his own son", () => {
    const birth = (name: string) => born.get(squad.find((id) => nameOf.get(id) === name)!)!;
    const gap = (father: string, son: string) => Math.floor((Date.parse(birth(son)) - Date.parse(birth(father))) / (365.25 * 86_400_000));
    expect([gap("Ian Hepples", "James Hepples"), gap("Chris Gianatti", "Tom Gianatti"), gap("Anthony Mazzoni", "Tommy Mazzoni")]).toEqual([18, 17, 19]);
  });

  it("has one Julian Penwright, the star keeper, who never loses his place, and neither does Harry", () => {
    expect(star).toMatchObject({ teamId: "team-24", playerId: "p465", birthDate: "2002-11-20", role: "KEEPER", batHand: "R" });
    expect([nameOf.get(JULIAN), nameOf.get(HARRY)]).toEqual(["Geoff Spicer", "Harry Penwright"]);
    expect(third.players.filter((p) => p.name === star.name)).toEqual([]);
    const taken = new Set<string>(TIERED_FEATURED_PACK_V3.stars.filter((s) => s !== star).map((s) => s.playerId));
    for (let i = 0; i < 200; i++) for (const p of [...sim.tieredGuestPlaces(`seed-${i}`, () => true), ...sim.tieredCastPlaces(`seed-${i}`, () => true)]) taken.add(p.playerId);
    // Nor does the star take the place of the keeper, the listed captain or the reserve keeper.
    expect([JULIAN, HARRY, "p461", "p462", "p475"].filter((id) => taken.has(id))).toEqual([]);
    const world = (tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: "V3", seed: "brighton-one" }) as unknown as PersistentWorldStateV27).lifecycle.activeWorld;
    expect(world.players.filter((p) => p.name === star.name).map((p) => [p.playerId, p.birthDate, p.role])).toEqual([[JULIAN, star.birthDate, "KEEPER"]]);
    expect(world.teams.find((t) => t.squadIds.includes(JULIAN))!.teamId).toBe("team-24");
  });

  it("calls nobody the other Penwright's father or son: they are 24 and 21", () => {
    const text = [...Object.values(BRIGHTON_POOL).flatMap((lines) => lines.map(({ line }) => line)), ...BRIGHTON_HISTORY];
    for (const line of text.filter((x) => /penwright|\{red\}/i.test(x))) expect(line).not.toMatch(/\b(father|dad|dads|son|sons|lad|lads|boy|old man|junior|senior)\b/i);
  });

  it("belongs to world state V27 alone: every earlier version and the second layer are as they were", () => {
    expect(TIERED_NAME_LAYER_V2_PINS).toMatchObject({ byteLength: bytes("australian-indian-names-24-02").length, fileSha256: createHash("sha256").update(bytes("australian-indian-names-24-02")).digest("hex") });
    const ref = sim.tieredNameLayerV3Ref();
    expect(TieredAnyNameLayerRefSchema.safeParse(ref).success).toBe(false);
    expect(PersistentWorldStateV26CoreSchema.shape.nameLayer.safeParse(ref).success).toBe(false);
    for (const one of [ref, sim.tieredNameLayerV2Ref(), sim.tieredNameLayerRef(), null]) expect(PersistentWorldStateV27CoreSchema.shape.nameLayer.safeParse(one).success).toBe(true);
    expect(() => tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names: "V3", seed: "brighton-old" })).toThrow(/NAMES_V3_ONLY_FOR_WORLD_STATE_V27/);
  });

  it("changes names and nothing else: a career plays the same with either layer", () => {
    const [before, after] = ([true, "V3"] as const).map((names) => tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names, seed: "brighton-same", controlledTeamId: "team-24" }) as unknown as PersistentWorldStateV27);
    expect(after!.nameLayer).toEqual(sim.tieredNameLayerV3Ref());
    const drop = new Set(["nameLayer", "stateSha256", "openingStateSha256"]);
    const body = (state: object) => JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
    expect(body(after!)).toBe(body(before!));
    const day = (state: PersistentWorldStateV27) => {
      const steps = sim.playTieredWorldToNextMatchDaySteps({ state: state as never, nationPack: NATIONS, pressOfficer: adviseTieredPressV1, reviewCaptain });
      for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value.state;
    };
    expect(body(day(after!))).toBe(body(day(before!)));
  }, 300_000);
});

describe("Brighton in the career page's runtime", () => {
  it("shows the club, its history and its players, and tells the match who may be talked about", async () => {
    let id = 0;
    const runtime = createTieredRuntime({
      worldBytes: bytes("fictional-tiers-24-01"), manifest: JSON.parse(new TextDecoder().decode(bytes("fictional-tiers-24-01.manifest"))), nationBytes: bytes("fictional-nations-08-01"), store: new MemoryTieredWorldStore(),
      ownerId: "page", now: () => 3_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => `brighton${++id}`, turn: () => new Promise<void>((resolve) => { setTimeout(resolve, 0); }),
      nameLayerBytes: async (layer) => bytes(layer), abilitiesBytes: async () => bytes("namesake-abilities-24-01"), realNationBytes: async () => bytes("real-nations-08-01"),
    });
    const view = await runtime.create("team-24", "DEFAULT");
    expect(view.nameLayer).toMatchObject({ history: BRIGHTON_HISTORY, club: { groundName: "Brighton Beach Oval", listedCaptain: "Chris Gianatti", listedCaptainInSquad: true } });
    expect(view.players.map((p) => p.name)).toEqual(expect.arrayContaining(["Julian Penwright", "Harry Penwright", "Chris Gianatti"]));
    const suggested = view.userMatch!.suggested, both = [JULIAN, HARRY];
    const eleven = [...both, ...suggested.filter((p) => !both.includes(p))].slice(0, 11);
    const prepared = await runtime.prepareMatch(both.every((p) => suggested.includes(p)) ? suggested : eleven);
    if ("abandoned" in prepared) throw new Error("the fixture was washed out");
    expect(prepared.displayNames!.brighton!.club).toBe(true);
    expect([...prepared.displayNames!.brighton!.redheads].sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: HARRY, name: "Harry Penwright", adult: true }, { id: JULIAN, name: "Julian Penwright", adult: true }]);
    expect([...view.redheads!].sort()).toEqual([HARRY, JULIAN]);
    // A career with the invented names has other people in those places.
    expect((await runtime.create("team-24")).redheads).toBeUndefined();
  }, 300_000);

  it("knows the two by name and birth date together, and when someone turns 18", () => {
    expect([isBrightonRedhead(star.name, star.birthDate), isBrightonRedhead(nameOf.get(HARRY)!, born.get(HARRY)!)]).toEqual([true, true]);
    // An edited birth date makes another player, and so does the place without the star in it.
    expect(isBrightonRedhead(star.name, born.get(JULIAN)!)).toBe(false);
    expect(isBrightonRedhead("Harry Penwright", "2015-02-20")).toBe(false);
    expect(TIERED_WORLD.players.filter((p) => isBrightonRedhead(nameOf.get(p.playerId)!, p.birthDate)).map((p) => p.playerId)).toEqual([HARRY]);
    expect([adultOn("2009-03-02", START), adultOn("2009-03-01", START), adultOn("2008-02-29", "2026-02-28"), adultOn("2008-02-29", "2026-03-01")]).toEqual([false, true, false, true]);
  });
});

describe("how the two are drawn", () => {
  const club = { teamId: "team-24", name: BRIGHTON_NAME, colours: ["#8C3F5C", "#E6E0C6"] };
  const kit = clubKit(club.teamId, club.name, club.colours);
  const ids = [...TIERED_WORLD.players.map((p) => p.playerId), "great-x"];
  const looks = () => ids.map((id) => [id, ["BATTER", "BOWLER", "KEEPER"].map((role) => [portraitSpec(id, role, club.colours), playerPart({ playerId: id, name: nameOf.get(id) ?? id, role }, club, kit).look])] as const);
  const stadium = (id: string) => castFor({ format: "T20", batting: club, bowling: club, leftArm: false, score: "" }, new Map([[club.teamId, kit]]), "DOT").dress(id, "BOWLER");

  it("gives both red hair and fair, freckled skin in portraits, films and the stadium, and changes nobody else", () => {
    const before = new Map(looks()), stood = new Map(squad.map((id) => [id, stadium(id)]));
    try {
      setRedheads("match", [JULIAN, HARRY]);
      for (const [id, look] of looks()) if (id !== JULIAN && id !== HARRY) expect(look, id).toEqual(before.get(id));
      for (const id of squad) if (id !== JULIAN && id !== HARRY) expect(stadium(id), id).toEqual(stood.get(id));
      for (const id of [JULIAN, HARRY]) {
        for (const role of ["BATTER", "BOWLER", "KEEPER"]) {
          expect(portraitSpec(id, role, club.colours)).toMatchObject({ hair: RED_HAIR, skin: RED_SKIN, freckles: true, headgear: "NONE" });
          expect(playerPart({ playerId: id, name: nameOf.get(id)!, role }, club, kit).look).toMatchObject({ hair: RED_HAIR, skin: RED_SKIN });
        }
        expect(stadium(id)).toMatchObject({ hair: RED_HAIR, skin: RED_SKIN });
      }
      // The career on the screen speaks for itself: with neither of them in it, those ids are other people.
      setRedheads("career", []);
      expect(new Map(looks())).toEqual(before);
      setRedheads("career", null);
      expect(isRedhead(JULIAN)).toBe(true);
    } finally { setRedheads("match", null); setRedheads("career", null); }
    expect(new Map(looks())).toEqual(before);
  });

  it("is a red no other player can be given", () => {
    const hair = new Set(looks().flatMap(([, all]) => all.map(([spec]) => (spec as { hair: string }).hair)));
    expect(hair).not.toContain(RED_HAIR);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(RED_HAIR.slice(i, i + 2), 16)) as [number, number, number];
    expect(r).toBeGreaterThan(2.5 * g); expect(g).toBeGreaterThan(b);
  });
});

describe("the Brighton lines", () => {
  const all = Object.entries(BRIGHTON_POOL).flatMap(([kind, lines]) => lines.map(({ line }) => ({ kind, line })));
  const cheeky = all.filter(({ kind }) => kind === "red.cheeky").map(({ line }) => line);

  it("are all different, enough of them, in Australian English with nothing stronger than the owner allows", () => {
    expect(new Set(all.map(({ line }) => line)).size).toBe(all.length);
    expect(all.filter(({ kind }) => kind.startsWith("red.") && kind !== "red.cheeky").length).toBeGreaterThanOrEqual(24);
    expect(cheeky).toEqual(CHEEKY_RED_LINES.trim().split("\n"));
    expect(cheeky.length).toBeLessThanOrEqual(12);
    for (const { line } of all) {
      for (const turn of line.split(" | ")) expect(turn, line).toMatch(/^[DBH]: \S/);
      expect(line).not.toMatch(/f+u+c+k|\bcunt|\bcock|\bprick\b|\bwank|\btwat|\bslut|\bwhore/i);
      expect(line).not.toMatch(/[\u2013\u2014]/);
      expect([...line.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).filter((slot) => slot !== "red")).toEqual([]);
    }
    // Below the belt, each line names the one person it is about, so that the switch and the age rule cover every one.
    for (const line of cheeky) { expect(line).toContain("{red}"); expect(line).not.toContain("Penwright"); }
    const elsewhere = new Set([...Object.values(COLOUR_POOL), ...Object.values(SPOKEN_POOL)].flat().map((x) => (typeof x === "string" ? x : x.line)));
    expect(all.filter(({ line }) => elsewhere.has(line))).toEqual([]);
    expect(CHEEKY_RED_LINES_ON).toEqual({ "Julian Penwright": true, "Harry Penwright": true });
  });

  /** Real matches in which one opener of each side is given a Penwright's name. */
  const matches = Array.from({ length: 10 }, (_, i) => {
    const match = playMatch("T20", i), sides = match.teamIds.map((t) => Object.keys(match.names).filter((id) => match.sideOf[id] === t));
    const ids = [sides[0]![1]!, sides[0]!.at(-1)!] as const;
    match.names[ids[0]] = "Julian Penwright"; match.names[ids[1]] = "Harry Penwright";
    return { match, ids, feed: feedFor(match) };
  });
  const talkOf = (m: (typeof matches)[number], adult: boolean | null, club = true, humour = false) => {
    const brighton: BrightonTalk = { club, redheads: adult === null ? [] : m.ids.map((id) => ({ id, name: m.match.names[id]!, adult })) };
    return projectLivelyCommentary(m.feed, { ...contextFor(m.match), brighton, adult: humour });
  };

  it("are about a redhead only when that person is part of the ball, and never twice in a match", () => {
    const kinds = new Set<string>();
    for (const m of matches) {
      const talk = talkOf(m, true, true, true), said = [...talk].filter(([, x]) => x.kind.startsWith("red.") || x.kind.startsWith("bright."));
      expect(new Set(said.map(([, x]) => x.lineId)).size).toBe(said.length);
      expect(said.filter(([, x]) => x.kind === "red.cheeky").length).toBeLessThanOrEqual(4);
      expect([...talkOf(m, true, true, true)]).toEqual([...talk]);
      for (const [sequence, x] of said) {
        kinds.add(x.kind);
        if (!x.kind.startsWith("red.")) continue;
        const entry = m.feed.find((e) => e.sequence === sequence)!, slots = JSON.stringify(entry.factSlots);
        const inBall = m.ids.filter((id) => slots.includes(id) || slots.includes(m.match.names[id]!));
        expect(inBall.length, `${x.lineId} at ${entry.text}`).toBeGreaterThan(0);
        // Both share a surname, so the line gives the full name, and it is somebody in this ball.
        if (x.facts.red !== undefined) expect(inBall.map((id) => m.match.names[id])).toContain(x.facts.red);
      }
    }
    for (const kind of ["red.cheeky", "red.bat", "red.bowl", "bright.club"]) expect(kinds).toContain(kind);
  });

  const clips = JSON.parse(readFileSync("apps/web/src/voices/index.json", "utf8")) as Record<string, unknown>;
  const recorded = (speeches: Readonly<ReturnType<typeof renderColourLine>>) => speeches.every((speech) => clips[voiceKey(speech)] !== undefined);

  it("are recorded, every one, with each name the game can give a redhead", () => {
    for (const name of Object.keys(CHEEKY_RED_LINES_ON)) expect(RECORDED_REDS).toEqual(expect.arrayContaining([name, name.split(" ")[1]]));
    for (const { line } of all) for (const red of RECORDED_REDS) expect(recorded(renderColourLine(line, { red })), `${red}: ${line}`).toBe(true);
    expect(recorded(renderColourLine(cheeky[0]!, { red: "Somebody Else" }))).toBe(false);
  });

  it("are all heard, those below the belt too, with one Penwright in the match and with both", () => {
    const told = { one: 0, both: 0 };
    for (const { match, ids, feed } of matches) {
      const alone = { ...match, names: { ...match.names, [ids[1]]: "Harry Somebody" } };
      for (const [how, who, m, entries] of [["one", [ids[0]], alone, feedFor(alone)], ["both", ids, match, feed]] as const) {
        const brighton: BrightonTalk = { club: true, redheads: who.map((id) => ({ id, name: m.names[id]!, adult: true })) };
        for (const x of projectLivelyCommentary(entries, { ...contextFor(m), spoken: true, adult: true, brighton }).values()) {
          if (!/^(red|bright)\./.test(x.kind)) continue;
          expect(recorded(x.speeches), x.lineId).toBe(true);
          if (x.kind !== "red.cheeky") continue;
          expect(x.facts.red, x.lineId).toMatch(how === "one" ? /^Penwright$/ : /^(Julian|Harry) Penwright$/);
          told[how] += 1;
        }
      }
    }
    expect(told.one).toBeGreaterThan(0);
    expect(told.both).toBeGreaterThan(0);
  });

  it("are never below the belt about anyone under 18", () => {
    const kinds = matches.flatMap((m) => [...talkOf(m, false, true, true).values()].map((x) => x.kind));
    expect(kinds).not.toContain("red.cheeky");
    expect(kinds.some((kind) => kind.startsWith("red."))).toBe(true);
  });

  it("are never below the belt with Adult humour switched off, and the red hair stays", () => {
    const kinds = matches.flatMap((m) => [...talkOf(m, true).values()].map((x) => x.kind));
    expect(kinds).not.toContain("red.cheeky");
    expect(kinds.some((kind) => kind.startsWith("red."))).toBe(true);
  });

  it("are never about anyone else, and leave every other match exactly as it was", () => {
    for (const m of matches) {
      expect([...talkOf(m, null).values()].filter((x) => x.kind.startsWith("red."))).toEqual([]);
      const plain = projectLivelyCommentary(m.feed, contextFor(m.match));
      expect([...plain.values()].filter((x) => /^(red|bright)\./.test(x.kind))).toEqual([]);
      expect([...projectLivelyCommentary(m.feed, { ...contextFor(m.match), brighton: undefined })]).toEqual([...plain]);
    }
  });
});
