/**
 * The thirteen cricketers the owner named (request 20; docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 15), in the third
 * star pack that only world state V27 careers hold: the pack, the places, the elevens, the user's edits, their quirks and
 * who sees which words, and a career saved, exported and imported. How often each plays is measured by
 * scripts/names/thirteen-cricketers.ts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type Player, type WorldPack } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldStateV26Schema, PersistentWorldStateV27Schema,
  TIERED_FEATURED_PACK_V2_ID, TIERED_FEATURED_PACK_V3_ID, TieredFeaturedPlayersRefV2Schema, TieredFeaturedPlayersRefV3Schema, type PersistentWorldStateV26, type PersistentWorldStateV27,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable } from "@lcxxvi/data";
import {
  T20_TIERED_LEAGUE_COMPETITION, TIERED_ABILITIES, TIERED_FEATURED_PACK, TIERED_FEATURED_PACK_V2, TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, TIERED_FEATURED_PACK_V3, TIERED_FEATURED_PACK_V3_CANONICAL_SHA256,
} from "@lcxxvi/data/tiered";
import { FREAK_FROM, TIERED_QUIRKS, playerQuirk } from "@lcxxvi/data/tiered-quirks";
import { MemoryTieredWorldStore, TieredWorldRepository, tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { buildLifecycleRosterPack, createStateHasher } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { onFieldStudies } from "../../apps/web/src/match/pick-cards.js";
import { scoutMatchReply } from "../../apps/web/src/match/scouted-match-view.js";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { ABILITIES, NATIONS, TIERED_WORLD as world, tieredCareer } from "../helpers/tiered-t20-06.js";
import { v27CareerFile } from "../helpers/tiered-v27-career.js";

const { cast, castPlaces, guests, guestPlaces, stars } = TIERED_FEATURED_PACK_V3;
const NAMES = ["Stan McDougal", "John Elias", "Regenald Kemp", "Drew Yodel", "Bobby Dazzler", "Tone Baley", "Callum Haggis", "Craze Parnham", "Scott Headbutt", "Chris Thommo", "Neil Newton", "Gene Pahiry", "Jimmy Temple"];
const FREAKS = { "regenald-kemp": "stamina", "bobby-dazzler": "power", "craze-parnham": "variation", "neil-newton": "throwing", "jimmy-temple": "vsSpin" } as const;
const FORMATS = ["T20", "ODI", "RED_BALL"] as const;
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => t.teamIds as readonly string[]);
const teamOf = (id: string) => world.teams.find((t) => t.squadIds.includes(id))!.teamId;
const tierOf = (id: string) => TIERS.findIndex((t) => t.includes(teamOf(id)));
const playerOf = (w: Pick<WorldPack, "players">, id: string) => w.players.find((p) => p.playerId === id)!;
const begin = (baseSeed: string, effective: WorldPack = world, extra: object = { cast: "DRAWN" }, editedTraitIds: ReadonlySet<string> = new Set()) =>
  sim.withTieredAbilities({ base: world, effective, editedTraitIds, abilities: ABILITIES, baseSeed, ...extra });
const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const AT = "2027-03-01T00:00:00.000Z";
const SEED = "lcxxvi-thirteen-unit";
const v27 = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: true, seed: SEED }) as unknown as PersistentWorldStateV27;
const v26 = tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names: true, seed: SEED });

/** The second pack's places as the third has them: only Julian Penwright's differs. */
const inThird = (players: readonly { featuredId: string; playerId: string }[]) => players.map((p) => (p.featuredId === "julian-penwright" ? { ...p, playerId: "p465" } : p));

describe("the third star pack", () => {
  it("is pinned, holds the second pack's stars and guests with one star at another club, and leaves the older packs as they were", () => {
    const hash = (value: unknown) => createStateHasher().hash(value);
    expect(hash(TIERED_FEATURED_PACK_V3)).toBe(TIERED_FEATURED_PACK_V3_CANONICAL_SHA256);
    expect(hash(TIERED_FEATURED_PACK)).toBe("216390ff77b7b9dcf81514ee568580e2758dfff47bc193cdff28fa576fe50fa7");
    expect(hash(TIERED_FEATURED_PACK_V2)).toBe("b7dab26a645e5d0f460ca9dda7cea2945e1ceb3bb34427e8d72af4f4e4486e29");
    expect(TIERED_FEATURED_PACK_V2_CANONICAL_SHA256).toBe("b7dab26a645e5d0f460ca9dda7cea2945e1ceb3bb34427e8d72af4f4e4486e29");
    const { cast: _c, castPlaces: _p, featuredPackId, ...same } = TIERED_FEATURED_PACK_V3; void _c; void _p;
    const { featuredPackId: second, ...before } = TIERED_FEATURED_PACK_V2;
    // One place differs: Julian Penwright is at Brighton (owner decision, 1 January 2027). He is the same player.
    const moved = before.stars.map((s) => (s.name === "Julian Penwright" ? { ...s, playerId: "p465", teamId: "team-24" } : s));
    expect(canonicalJson(same)).toBe(canonicalJson({ ...before, stars: moved }));
    expect([second, featuredPackId]).toEqual(["featured-tiers-24-02", "featured-tiers-24-03"]);
  });

  it("has the owner's thirteen names, all solid adults, five of them with one freak rating of 95", () => {
    expect(cast.map((c) => c.name)).toEqual(NAMES);
    for (const c of cast) {
      const age = 2027 - Number(c.birthDate.slice(0, 4)) - (c.birthDate.slice(5) <= "03-01" ? 0 : 1);
      expect(age >= 21 && age <= 31, c.name).toBe(true);
      const freak = FREAKS[c.featuredId as keyof typeof FREAKS];
      for (const f of FORMATS) {
        const s = c.skills[f];
        for (const [skill, value] of Object.entries(s)) expect(skill === freak ? value === 95 : value <= 78, `${c.name} ${skill} ${value}`).toBe(true);
        const main = c.role === "BATTER" || c.role === "KEEPER" ? s.defence + s.timing + s.power + s.rotation + s.vsPace + s.vsSpin : (s.control + s.movement + s.variation) * 2;
        expect(main / 6 >= 62 && main / 6 <= 77, `${c.name} ${main / 6}`).toBe(true);
      }
      if (c.bowlingStyle === "OFF_SPIN" || c.bowlingStyle === "LEG_SPIN") expect(c.bowlHand).toBe("R");
      if (c.bowlingStyle === "SLOW_LEFT_ARM") expect(c.bowlHand).toBe("L");
    }
    expect(new Set(cast.map((c) => c.birthDate.slice(0, 4))).size).toBeGreaterThan(8);
  });

  it("uses no name, and nothing like a name, that is already in the default names, the altered names, the invented names or the greats", () => {
    const names = new Set<string>(Object.values(TIERED_ABILITIES.names));
    const given = new Set<string>(), family = new Set<string>();
    const walk = (v: unknown, key = "") => {
      if (typeof v === "string") (key === "given" ? given : key === "family" ? family : names).add(v);
      else if (Array.isArray(v)) for (const x of v) walk(x, key);
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
    };
    for (const name of readdirSync(new URL("../../packages/data/worlds/", import.meta.url)).filter((n) => n.endsWith(".json"))) walk(JSON.parse(Buffer.from(file(name)).toString("utf8")));
    for (const s of [...stars, ...guests]) names.add(s.name);
    for (const known of ["Jack Hobbs", "Ulen Elmcroft", "Alex J. Cairy"]) expect(names, known).toContain(known);
    const apart = (a: string, b: string) => {
      let row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i += 1) { const next = [i]; for (let j = 1; j <= b.length; j += 1) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))); row = next; }
      return row[b.length]!;
    };
    const plain = (n: string) => n.toLowerCase().split(" ").filter((w) => !/^[a-z]\.?$/.test(w)).join(" ");
    for (const mine of NAMES) {
      for (const other of names) expect(apart(plain(mine), plain(other)), `${mine} and ${other}`).toBeGreaterThan(3);
      const [first, last] = mine.split(" ") as [string, string];
      expect(given.has(first) && family.has(last), mine).toBe(false);
    }
  });
});

describe("the places", () => {
  it("are one at each club, in club order, and never one already used", () => {
    castPlaces.forEach((places, t) => expect(places.map(teamOf)).toEqual(TIERS[t]));
    const used = new Set([...stars.map((s) => s.playerId), ...guestPlaces.flat(), ...TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId), "p273", "p280"]);
    for (const id of castPlaces.flat()) { expect(used.has(id), id).toBe(false); expect(playerOf(world, id).role, id).not.toBe("KEEPER"); }
  });

  it("scatter the thirteen by the seed alone, five or four to a tier and one to a club, and move no star or guest", () => {
    const seen = new Map(cast.map((c) => [c.featuredId, { tiers: new Set<number>(), clubs: new Set<string>() }]));
    const fives = [0, 0, 0];
    for (let n = 0; n < 300; n += 1) {
      const places = sim.tieredCastPlaces(`seed-${n}`, () => true);
      expect(places).toEqual(sim.tieredCastPlaces(`seed-${n}`, () => true));
      expect(places.map((p) => p.featuredId)).toEqual(cast.map((c) => c.featuredId));
      expect(new Set(places.map((p) => teamOf(p.playerId))).size).toBe(13);
      const byTier = [0, 1, 2].map((t) => places.filter((p) => tierOf(p.playerId) === t).length);
      expect([...byTier].sort()).toEqual([4, 4, 5]);
      fives[byTier.indexOf(5)]! += 1;
      for (const p of places) { seen.get(p.featuredId)!.tiers.add(tierOf(p.playerId)); seen.get(p.featuredId)!.clubs.add(teamOf(p.playerId)); }
    }
    for (const { tiers, clubs } of seen.values()) { expect(tiers.size).toBe(3); expect(clubs.size).toBe(24); }
    for (const n of fives) expect(n).toBeGreaterThan(60);
    for (let n = 0; n < 5; n += 1) {
      const [second, third] = [begin(`seed-${n}`, world, {}), begin(`seed-${n}`)];
      expect(second.featuredPlayers!.featuredPackId).toBe(TIERED_FEATURED_PACK_V2_ID);
      expect(third.featuredPlayers!.players.slice(0, 9)).toEqual(inThird(second.featuredPlayers!.players));
      // At Tone Baley's club the reserve keeper is not needed, and stays a batter.
      const taken = new Set(["p059", "p465", ...third.featuredPlayers!.players.slice(9).map((p) => p.playerId), ...TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId)]);
      expect(third.world.players.filter((p) => !taken.has(p.playerId))).toEqual(second.world.players.filter((p) => !taken.has(p.playerId)));
    }
  });

  it("stay as the user made them when edited: the next club in the career's order is used, and with none free they stay out", () => {
    const before = sim.tieredCastPlaces("edited", () => true), first = before[0]!, edited = structuredClone(world);
    playerOf(edited, first.playerId).name = "Edited Name";
    const s = begin("edited", edited);
    expect(playerOf(s.world, first.playerId)).toEqual(playerOf(edited, first.playerId));
    expect(s.featuredPlayers!.players).toHaveLength(22);
    expect(s.featuredPlayers!.players.map((p) => p.playerId)).not.toContain(first.playerId);
    expect(() => sim.assertTieredAbilities(s.abilities, s.featuredPlayers)).not.toThrow();
    const byTrait = begin("edited", world, { cast: "DRAWN" }, new Set([first.playerId]));
    expect(byTrait.featuredPlayers!.players.map((p) => p.playerId)).not.toContain(first.playerId);
    const full = new Set(castPlaces[1]);
    const left = sim.tieredCastPlaces("edited", (id) => !full.has(id));
    expect(left).toEqual(before.filter((p) => !full.has(p.playerId)));
    const all = structuredClone(world);
    for (const id of castPlaces.flat()) playerOf(all, id).name = `Mine ${id}`;
    const none = begin("edited", all);
    expect(none.featuredPlayers!.players).toHaveLength(9);
    expect(() => sim.assertTieredAbilities(none.abilities, none.featuredPlayers)).not.toThrow();
  });
});

describe("the elevens", () => {
  it("are legal at every club in every format, with each of the thirteen, with and without each guest", async () => {
    let checked = 0;
    for (const guest of [null, ...guests]) for (const one of cast) {
      // Everybody at once is only for this check: each club is looked at alone.
      const s = begin("legal", world, {
        guestPlaces: guest ? guestPlaces.flat().map((playerId) => ({ featuredId: guest.featuredId, playerId })) : [], cast: castPlaces.flat().map((playerId) => ({ featuredId: one.featuredId, playerId })),
      });
      const at = sim.tieredSelectionPositions(s.abilities, s.featuredPlayers), by = new Map(s.world.players.map((p) => [p.playerId, p]));
      for (const team of s.world.teams) {
        const squad = team.squadIds.map((id) => by.get(id)!);
        expect(squad.filter((p) => p.name === one.name), team.teamId).toHaveLength(1);
        for (const f of FORMATS) {
          const batting = (p: Player) => p.skills[f].timing + p.skills[f].power + p.skills[f].defence + p.skills[f].rotation, bowling = (p: Player) => p.skills[f].control + p.skills[f].movement + p.skills[f].variation;
          const { playerIds, keeperId } = sim.positionedEleven(squad, { batting, bowling, tieBreak: (a, b) => (a.playerId < b.playerId ? -1 : 1) }, batting, at);
          const where = `${team.teamId} ${f} ${one.name} ${guest?.name ?? "no guest"}`;
          const bowlers = squad.filter((p) => playerIds.includes(p.playerId) && p.playerId !== keeperId && isBowlingCapable(p)), pace = bowlers.filter((p) => ["FAST", "MEDIUM"].includes(p.bowlingStyle!)).length;
          expect(new Set(playerIds).size, where).toBe(11);
          expect(by.get(keeperId)!.role, where).toBe("KEEPER");
          expect(at.isReserveKeeper(keeperId), where).toBe(false);
          expect(bowlers.length, where).toBeGreaterThanOrEqual(6);
          expect(pace, where).toBeGreaterThanOrEqual(2);
          expect(bowlers.length - pace, where).toBeGreaterThanOrEqual(1);
          checked += 1;
        }
      }
      await turn();
    }
    expect(checked).toBe(4 * 13 * 24 * 3);
  }, 300_000);
});

describe("the quirks", () => {
  it("are one short line for each of the thirteen, without a dash or a pronoun, and not in the pack or a save", () => {
    expect(TIERED_QUIRKS.map(({ featuredId, name, birthDate }) => ({ featuredId, name, birthDate }))).toEqual(cast.map(({ featuredId, name, birthDate }) => ({ featuredId, name, birthDate })));
    expect(Object.fromEntries(TIERED_QUIRKS.flatMap((q) => (q.freak ? [[q.featuredId, q.freak.skill]] : [])))).toEqual(FREAKS);
    const saved = canonicalJson(v27) + canonicalJson(TIERED_FEATURED_PACK_V3);
    for (const { quirk, freak } of TIERED_QUIRKS) {
      expect(quirk.length).toBeLessThan(90);
      expect(saved).not.toContain(quirk);
      for (const text of [quirk, freak?.words ?? ""]) expect(text).not.toMatch(/[\u2013\u2014]|\b(he|him|his|she|her|hers)\b/i);
      // What any club may read names no rating and no ability.
      expect(quirk).not.toMatch(/\d|freak|stamina|power|variation|throwing arm|spin\b|rating/i);
    }
  });

  it("belong to the person, not to the place, and the freak ability is told only while the rating is still one", () => {
    const temple = cast.find((c) => c.featuredId === "jimmy-temple")!, skills = temple.skills.T20;
    expect(playerQuirk(temple, skills)!.freak).toMatch(/spin/);
    expect(playerQuirk(temple, { ...skills, vsSpin: FREAK_FROM - 1 })).toMatchObject({ freak: null });
    expect(playerQuirk({ ...temple, birthDate: "1998-06-22" }, skills)).toBeNull();
    for (const p of [...world.players, ...stars, ...guests]) expect(playerQuirk(p, p.skills.T20)).toBeNull();
  });

  it("are on the match's player card for both clubs, with the freak ability for the user's own player only", () => {
    const kemp = { ...cast[2]!, playerId: "own" } as unknown as Player, temple = { ...cast[12]!, playerId: "other" } as unknown as Player;
    const session = {
      setup: { teams: [{ xi: [kemp] }, { xi: [temple] }] }, events: [],
      core: { phase: "READY", activeInningsIndex: 0, fatigueBp: {}, innings: [{ innings: { strikerEnd: "NORTH", northBatterId: "other", southBatterId: null, bowlerId: "own", previousOverBowlerId: null, legalBalls: 0 }, bowling: {} }] },
    };
    const all = onFieldStudies(session as never, "T20");
    expect(all.own).toMatchObject({ quirk: TIERED_QUIRKS[2]!.quirk, freak: "Freak stamina: hardly ever tires." });
    const fixture = { launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED", managedTeamId: "a", selections: [{ teamId: "a", playerIds: ["own"] }, { teamId: "b", playerIds: ["other"] }] } as never;
    const { studies } = (scoutMatchReply({ type: "STATE", view: { candidates: [], studies: all } } as never, fixture) as unknown as { view: { studies: Record<string, object> } }).view;
    expect(studies.own).toEqual(all.own);
    const { role, batHand, bowlHand, bowlingStyle, seen } = all.other!;
    expect(studies.other).toEqual({ role, batHand, bowlHand, bowlingStyle, seen, quirk: TIERED_QUIRKS[12]!.quirk });
  });
});

describe("a world state V27 career", () => {
  const day = (state: TieredCareerSaveState) => {
    const steps = sim.playTieredWorldToNextMatchDaySteps({ state, nationPack: NATIONS, pressOfficer: adviseTieredPressV1, reviewCaptain: captainReviews } as never);
    for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
  };

  it("holds the third pack's reference, whichever club is managed, and V25 and V26 keep the second's", () => {
    const ref = v27.featuredPlayers!;
    expect(ref).toMatchObject({ featuredPackId: TIERED_FEATURED_PACK_V3_ID, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V3_CANONICAL_SHA256 });
    expect(ref.players).toHaveLength(22);
    expect((tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: true, seed: SEED, controlledTeamId: "team-20" }) as unknown as PersistentWorldStateV27).featuredPlayers).toEqual(ref);
    for (const p of ref.players.slice(9)) expect(playerOf(v27.lifecycle.activeWorld, p.playerId).name).toBe(cast.find((c) => c.featuredId === p.featuredId)!.name);
    const v25 = tieredCareer({ version: PERSISTENT_WORLD_STATE_V25_VERSION, names: true, seed: SEED }) as unknown as PersistentWorldStateV26;
    for (const old of [v25, v26]) {
      expect(old.featuredPlayers!.featuredPackId).toBe(TIERED_FEATURED_PACK_V2_ID);
      expect(inThird(old.featuredPlayers!.players)).toEqual(ref.players.slice(0, 9));
      expect(old.lifecycle.activeWorld.players.filter((p) => p.name === "Julian Penwright").map((p) => p.playerId)).toEqual(["p059"]);
      expect(old.lifecycle.activeWorld.players.filter((p) => NAMES.includes(p.name))).toEqual([]);
    }
    expect(TieredFeaturedPlayersRefV2Schema.safeParse(ref).success).toBe(false);
    expect(TieredFeaturedPlayersRefV3Schema.safeParse(v26.featuredPlayers).success).toBe(false);
    expect(PersistentWorldStateV26Schema.safeParse({ ...v26, featuredPlayers: ref }).success).toBe(false);
    expect(PersistentWorldStateV27Schema.safeParse({ ...v27, featuredPlayers: v26.featuredPlayers }).success).toBe(false);
  });

  it("refuses a forged reference", () => {
    const { stateSha256: _h, ...core } = v27; void _h;
    const f = v27.featuredPlayers!, [a, b, ...rest] = f.players.slice(9), first = f.players.slice(0, 9);
    const seal = (change: object) => () => sim.sealTieredOpeningState({ ...core, featuredPlayers: { ...f, ...change } } as never);
    expect(seal({})).not.toThrow();
    const free = castPlaces[tierOf(a!.playerId)]!.find((id) => !f.players.some((p) => p.playerId === id))!;
    const overfull = castPlaces.map((places) => places.filter((id) => !f.players.some((p) => p.playerId === id)));
    const small = [0, 1, 2].filter((t) => f.players.slice(9).filter((p) => tierOf(p.playerId) === t).length === 4);
    const mover = f.players.slice(9).find((p) => tierOf(p.playerId) === small[0])!;
    // An unused place is a possible draw after an edit; two people in one place, or two tiers of five, are not.
    expect(seal({ players: [...first, { ...a!, playerId: free }, b, ...rest] })).not.toThrow();
    // Nor is a star in the place the other pack gives.
    const wrongClub = f.players.map((p) => (p.featuredId === "julian-penwright" ? { ...p, playerId: "p059" } : p));
    for (const players of [
      wrongClub, [...first, b, a, ...rest], [...first, a, { ...b!, playerId: a!.playerId }, ...rest], [...first, { ...a!, playerId: "p001" }, b, ...rest], [...first, { ...a!, playerId: guestPlaces[0]![0]! }, b, ...rest],
      f.players.map((p) => (p === mover ? { ...p, playerId: overfull[small[1]!]![0]! } : p)),
    ]) expect(seal({ players }), JSON.stringify(players)).toThrow(/FEATURED_PLAYERS_NOT_PINNED/);
    expect(seal({ featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V2_CANONICAL_SHA256 })).toThrow(/FEATURED_PLAYERS_NOT_PINNED/);
  });

  it("gives the thirteen the stars' three-season contracts and higher limit", () => {
    const ids = v27.featuredPlayers!.players.map((p) => p.playerId);
    expect([...sim.tieredFeaturedCeilings(v27.featuredPlayers!, v27.lifecycle)]).toEqual(ids.map((id) => [id, 95]));
    for (const c of v27.economy.contracts) if (ids.includes(c.playerId)) expect(c.expiresAfterSeasonNumber).toBe(3);
  });

  it("is saved, loaded, exported and imported with its reference, and plays on the same", async () => {
    const save = { saveId: "s", kind: "AUTO", title: "Thirteen", ownerId: "owner", updatedAt: AT } as const, repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", "owner", 1_000)).toBe(true);
    await repo.commit({ ...save, expectedRevision: null, state: v27, now: 1_000, rosterPacks: [buildLifecycleRosterPack(v27.lifecycle.activeWorld, v27.worldIdentity.worldId, v27.currentSeasonNumber, 0)] });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(v27));
    const step = day(v27 as unknown as TieredCareerSaveState);
    await turn();
    await repo.commit({ ...save, expectedRevision: v27.revision, state: step.state, now: 2_000, archives: step.archives, rosterPacks: step.rosterPacks });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(step.state));
    const exported = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
    await turn();
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { ...save, now: 3_000, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(step.state));
    expect((tieredSaveOpening(imported.state) as unknown as PersistentWorldStateV27).featuredPlayers).toEqual(v27.featuredPlayers);
    await turn();
    expect(canonicalJson(day(imported.state as TieredCareerSaveState).state)).toBe(canonicalJson(day(step.state).state));
  }, 600_000);

  it("shows the quirk on every club's player page, and the freak ability only for the user's own", async () => {
    const own = v27.featuredPlayers!.players.find((p) => p.featuredId === "bobby-dazzler")!, runtime = createTieredRuntime({
      worldBytes: file("fictional-tiers-24-01.json"), manifest: JSON.parse(Buffer.from(file("fictional-tiers-24-01.manifest.json")).toString("utf8")), nationBytes: file("fictional-nations-08-01.json"),
      nameLayerBytes: async (id) => file(`${id}.json`), abilitiesBytes: async () => file("namesake-abilities-24-01.json"), realNationBytes: async () => file("real-nations-08-01.json"),
      store: new MemoryTieredWorldStore(), ownerId: "page", now: () => 3_000, isoNow: () => AT, newId: () => "thirteen", turn,
    });
    await runtime.importCareer(await v27CareerFile({ seed: SEED, names: true, controlledTeamId: teamOf(own.playerId) }), () => undefined);
    for (const p of v27.featuredPlayers!.players) {
      const page = await runtime.player(p.playerId, () => undefined), row = TIERED_QUIRKS.find((q) => q.featuredId === p.featuredId);
      expect(page.quirk, page.name).toEqual(row ? { quirk: row.quirk, freak: p === own ? row.freak!.words : null } : null);
    }
  }, 300_000);
});
