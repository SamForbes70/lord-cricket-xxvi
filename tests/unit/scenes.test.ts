import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { matchKits } from "../../apps/web/src/club-art/kit.js";
import { auctionMoment, auctionWords, makeAuction } from "../../apps/web/src/scenes/auction.js";
import { makePress } from "../../apps/web/src/scenes/press.js";
import { BARREL, KNEE, makeStreaker, STREAKER_LABEL } from "../../apps/web/src/scenes/streaker.js";
import type { AuctionRoomView } from "../../apps/web/src/tiered/tiered-auction.js";
import { camAt, drawScene, sceneMs, shotAt, startOf, stillTime, type Scene, type Shot } from "../../apps/web/src/scenes/director.js";
import { FLASH_GAP_MS, flashAt, flashTimes } from "../../apps/web/src/scenes/effects.js";
import { hashOf as matchHashOf, STREAKER_ONE_IN, streakerBall } from "@lcxxvi/data/moments";
import { directionOf, hashOf, ONE_IN, REPLAY_GAP, replayFor, replayKind, type ReplayKind } from "../../apps/web/src/scenes/moments.js";
import { leaderOf, partyWords } from "../../apps/web/src/scenes/party.js";
import { makeReplay, replayWords } from "../../apps/web/src/scenes/replay.js";
import { reach } from "../../apps/web/src/scenes/people.js";
import { SCENE_CHOICES } from "../../apps/web/src/scenes/scene-setting.js";

const shot = (id: string, ms: number, more: Partial<Shot> = {}): Shot => ({ id, ms, words: id, draw: () => undefined, ...more });
const cue = (sequence: number, more: object = {}) => ({
  sequence, deliveryIndex: sequence, eventHash: `${sequence}`.padStart(64, "a"), inningsIndex: 0, boundary: "NONE" as const, dismissalKind: null, fieldOutcome: "NONE" as const,
  trajectory: "AERIAL" as const, targetPoint: { x10: 1800, y10: 960 }, sectorStatus: "RECORDED_SECTOR" as const, ...more,
}) as Parameters<typeof replayFor>[0];
const six = (n: number) => cue(n, { boundary: "SIX" });

describe("the scene director", () => {
  const shots = [shot("one", 1000), shot("two", 500), shot("three", 2000)];
  it("cuts from shot to shot on time and holds the last frame", () => {
    expect(shotAt(shots, 0)).toEqual({ index: 0, t: 0, over: false });
    expect(shotAt(shots, 999)).toEqual({ index: 0, t: 999, over: false });
    expect(shotAt(shots, 1000)).toEqual({ index: 1, t: 0, over: false });
    expect(shotAt(shots, 1600)).toEqual({ index: 2, t: 100, over: false });
    expect(shotAt(shots, 9999)).toEqual({ index: 2, t: 2000, over: true });
    expect(shotAt(shots, -5).index).toBe(0);
    expect(sceneMs(shots)).toBe(3500);
  });
  it("finds a shot by name and the moment of the still picture", () => {
    expect(startOf({ shots }, "three")).toBe(1500);
    expect(stillTime({ shots, still: { shot: "two", at: 200 } })).toBe(1200);
  });
  it("moves the camera from its first place to its last", () => {
    const s = shot("pan", 1000, { cam: [[-50, 0, 1], [50, 10, 1.5]], shake: 0 });
    expect(camAt(s, 0)).toEqual([-50, 0, 1]);
    expect(camAt(s, 1000)).toEqual([50, 10, 1.5]);
    expect(camAt(s, 500)[0]).toBeCloseTo(0);
  });
});

describe("safety and drawing", () => {
  it("never flashes more than twice a second, whatever is asked for", () => {
    for (const seed of ["a", "b", "c", "press|7"]) {
      const times = flashTimes(seed, 20_000, 1);
      expect(times.length).toBeGreaterThan(5);
      times.slice(1).forEach((t, i) => expect(t - times[i]!).toBeGreaterThanOrEqual(FLASH_GAP_MS));
      expect(flashAt(times, times[2]!)).toBe(1);
    }
  });
  it("keeps every arm and leg its own length, even past its reach", () => {
    for (const to of [[10, 20], [500, 0], [-90, 160], [0, 0.5]] as const) {
      const { joint, end } = reach([0, 0], to, 122, 112, 1);
      expect(Math.hypot(...joint)).toBeLessThanOrEqual(122.01);
      expect(Math.hypot(end[0] - joint[0], end[1] - joint[1])).toBeLessThanOrEqual(112.01);
      expect(Number.isFinite(joint[0] + joint[1] + end[0] + end[1])).toBe(true);
    }
  });
});

describe("which balls get a replay", () => {
  it("names the kind from the record alone", () => {
    expect(replayKind(cue(1))).toBeNull();
    expect(replayKind(cue(1, { boundary: "FOUR" }))).toBeNull();
    expect(replayKind(six(1))).toBe("SIX");
    expect(replayKind(cue(1, { fieldOutcome: "DROP" }))).toBe("DROP");
    expect(replayKind(cue(1, { dismissalKind: "RUN_OUT", fieldOutcome: "RUN_OUT" }))).toBe("RUN_OUT");
  });
  it("gives the same answer every time and shows about one six in three", () => {
    const shown = Array.from({ length: 3000 }, (_, i) => replayFor(six(i + 1), []));
    expect(shown).toEqual(Array.from({ length: 3000 }, (_, i) => replayFor(six(i + 1), [])));
    const n = shown.filter(Boolean).length;
    expect(n).toBeGreaterThan(850);
    expect(n).toBeLessThan(1150);
  });
  it("always shows the rare ways to be out and a hat-trick", () => {
    for (const kind of Object.keys(ONE_IN) as ReplayKind[]) if (ONE_IN[kind] === 1) for (let i = 1; i < 40; i += 1) expect(replayFor(cue(i, { dismissalKind: kind }), [six(i - 1)])).toBe(kind);
    for (let i = 1; i < 40; i += 1) expect(replayFor(cue(i, { dismissalKind: "LBW" }), [], true)).toBe("LBW");
  });
  it("leaves a gap between ordinary replays", () => {
    const run = Array.from({ length: 400 }, (_, i) => six(i + 1)), shown = run.filter((c, i) => replayFor(c, run.slice(Math.max(0, i - 24), i))).map((c) => c.sequence);
    expect(shown.length).toBeGreaterThan(5);
    shown.slice(1).forEach((n, i) => expect(n - shown[i]!).toBeGreaterThanOrEqual(REPLAY_GAP));
  });
  it("counts the gap in balls, also when a match records two events for each", () => {
    const run = Array.from({ length: 400 }, (_, i) => ({ ...six(i * 2 + 1), deliveryIndex: i })), shown = run.filter((c, i) => replayFor(c, run.slice(Math.max(0, i - 24), i))).map((c) => c.deliveryIndex);
    expect(shown.length).toBeGreaterThan(5);
    shown.slice(1).forEach((n, i) => expect(n - shown[i]!).toBeGreaterThanOrEqual(REPLAY_GAP));
  });
  it("reads the recorded direction, and claims none when none was recorded", () => {
    expect(directionOf(cue(1)).x).toBeCloseTo(1, 1);
    expect(directionOf(cue(1, { targetPoint: { x10: 200, y10: 1500 } }))).toMatchObject({ front: false });
    expect(directionOf(cue(1, { targetPoint: { x10: 200, y10: 1500 } })).x).toBeLessThan(0);
    expect(directionOf(cue(1, { sectorStatus: "PITCH_CHANNEL_ONLY" }))).toEqual({ x: 0, front: true });
  });
  it("has the hash the match side has", () => { for (const text of ["", "a", "\u00e9\u4e2d", ...Array.from({ length: 5000 }, (_, i) => `replay|${i * 7919}|${"x".repeat(i % 40)}`)]) expect(hashOf(text)).toBe(matchHashOf(text)); });
  it("spreads the hash", () => expect(new Set(Array.from({ length: 500 }, (_, i) => hashOf(`${i}`) % 97)).size).toBeGreaterThan(90));
});

describe("what the scenes say", () => {
  const club = { teamId: "team-1", name: "Aster Harbour" }, base = { club, competition: "Tier 2", season: "Season 4" };
  it("calls only a winner the champion", () => {
    expect(partyWords({ ...base, kind: "PROMOTED" })).toEqual({ shout: "PROMOTED!", line: "Aster Harbour are going up", label: "Aster Harbour celebrate promotion from Tier 2, Season 4" });
    expect(JSON.stringify(partyWords({ ...base, kind: "PROMOTED" }))).not.toMatch(/champion/i);
    expect(partyWords({ ...base, kind: "WON" }).line).toBe("Aster Harbour, Tier 2 champions");
  });
  const m = (playerId: string, name: string) => ({ playerId, name, role: "" });
  it("puts the recorded captain first", () => {
    expect(leaderOf([m("a", "A"), m("b", "B")], "b")?.name).toBe("B");
    expect(leaderOf([m("a", "A")], "gone")?.name).toBe("A");
    expect(leaderOf([], null)).toBeNull();
  });
  it("names a fielder only when one is recorded", () => {
    const o = { batter: m("a", "Ana Bell"), bowler: m("b", "Kit Rowe"), over: "14.3", hatTrick: false };
    expect(replayWords({ ...o, kind: "CAUGHT", fielder: null })).toBe("Ana Bell is caught off Kit Rowe, over 14.3.");
    expect(replayWords({ ...o, kind: "CAUGHT", fielder: m("c", "Lou Dent") })).toBe("Ana Bell is caught by Lou Dent off Kit Rowe, over 14.3.");
    expect(replayWords({ ...o, kind: "CAUGHT", fielder: m("b", "Kit Rowe") })).toBe("Ana Bell is caught and bowled by Kit Rowe, over 14.3.");
    expect(replayWords({ ...o, kind: "SIX", fielder: null })).toBe("Ana Bell hits Kit Rowe into the crowd for six, over 14.3.");
  });
  it("offers a way to turn scenes off", () => expect(SCENE_CHOICES.map(([id]) => id)).toEqual(["all", "parties", "off"]));
});

describe("the uninvited runner", () => {
  const ids = (n: number, name: (i: number) => string) => Array.from({ length: n }, (_, i) => name(i));
  it("comes on in about one match in 27, however matches are named", () => {
    expect(STREAKER_ONE_IN).toBe(27);
    for (const name of [(i: number) => `match-${i}`, (i: number) => `tour-m${i}-final`, (i: number) => `${i.toString(16).padStart(8, "0")}-4c1e-4a55-9d1b-2f${i}`]) {
      const n = ids(27_000, name).filter((id) => streakerBall(id) !== null).length;
      expect(n).toBeGreaterThan(870);
      expect(n).toBeLessThan(1130);
    }
  });
  it("gives the same match the same answer, early enough for a short match, and none to a match without a name", () => {
    const list = ids(5000, (i) => `m${i}`), first = list.map(streakerBall);
    expect(list.map(streakerBall)).toEqual(first);
    const balls = first.filter((b) => b !== null);
    expect(new Set(balls).size).toBeGreaterThan(40);
    expect(Math.min(...balls)).toBeGreaterThanOrEqual(14);
    expect(Math.max(...balls)).toBeLessThan(84);
    expect(streakerBall(undefined)).toBeNull();
    expect(streakerBall("")).toBeNull();
  });
});

describe("the auction room, read from its page", () => {
  const club = (n: number, isUser = false) => ({ teamId: `team-${n}`, name: `Club ${n}`, isUser, cashK: n * 100, size: 14, needs: "" });
  const room = (more: Partial<AuctionRoomView> = {}): AuctionRoomView => ({
    seasonNumber: 2, lotNumber: 3, lotCount: 9, complete: false, yourCashK: 900, clubs: [club(1, true), club(2), club(3)], results: [], summary: { sold: 0, unsold: 0, feesK: 0, topFee: "None", yours: [] }, decisions: 0,
    lot: { playerId: "p1", name: "Kit Vale", roleText: "Bowler", age: 24, lastClub: "Club 3", askingWageK: 40, scouted: "", currentK: 120, leader: "Club 2", leaderIsUser: false, nextK: 130, yourEstimate: 50, needed: false }, ...more,
  });
  const settled = (outcome: string) => [{ lotNumber: 3, name: "Kit Vale", outcome, yours: false }];
  it("tells a first look, a new bid, a new lot and the end apart", () => {
    const before = room();
    expect(auctionMoment(before, null)!.kind).toBe("OPEN");
    expect(auctionMoment(room({ decisions: 1 }), before)!.kind).toBe("BID");
    expect(auctionMoment(room({ lotNumber: 4, results: settled("Club 2 for 120k") }), before)).toMatchObject({ kind: "LOT", settled: { sold: true, buyer: { teamId: "team-2" }, outcome: "Club 2 for $120k" } });
    expect(auctionMoment(room({ lot: null, complete: true, results: settled("Unsold, stays a free agent") }), before)).toMatchObject({ kind: "OVER", lot: null, settled: { sold: false, buyer: null } });
  });
  it("says who leads only when somebody does", () => {
    expect(auctionWords(auctionMoment(room(), null)!)).toBe("The auction room. Lot 3 of 9: Kit Vale. Club 2 lead at $120k.");
    const quiet = room(); quiet.lot = { ...quiet.lot!, leader: null, currentK: null };
    expect(auctionWords(auctionMoment(quiet, null)!)).toBe("The auction room. Lot 3 of 9: Kit Vale. No bid yet.");
  });
});

describe("the new scenes, frame by frame", () => {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D };
  let texts: string[] = [];
  /** A canvas that draws nothing and remembers the words. */
  const pen = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, {
    get: (o, key) => key in o ? o[key as string] : (...args: unknown[]) => { if (key === "fillText") texts.push(String(args[0])); for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`${String(key)} was given ${a}`); return key === "measureText" ? { width: String(args[0]).length * 14 } : { addColorStop: () => undefined }; },
    set: (o, key, v) => { o[key as string] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  beforeAll(() => { Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: pen }) }, Path2D: class { constructor() { return pen(); } } }); });
  afterAll(() => { Object.assign(globalThis, before); });
  const tick = async () => undefined, A = { teamId: "team-01", name: "Aster Harbour" }, B = { teamId: "team-02", name: "Copper Vale" }, [a, b] = matchKits(A, B);
  const team = ["Ed Moss", "Theo Lark", "Vik Rao", "Ben Ash"].map((name, i) => ({ playerId: `p${i}`, name, role: "Batter" }));
  const frames = (s: Scene, look: (shot: Shot, said: string[]) => void) => { for (const shot of s.shots) for (const part of [0, 0.2, 0.45, 0.7, 0.95]) for (const w of [720, 1600]) { texts = []; drawScene(pen(), s, w, startOf(s, shot.id) + shot.ms * part); look(shot, texts); } };
  const plain = (s: Scene) => { for (const line of [s.label, ...s.shots.flatMap((x) => [x.words, ...(x.captions ?? []).flatMap((c) => [c.text, c.sub ?? ""])])]) expect(line).not.toMatch(/[\u2013\u2014]|undefined|null|NaN/); expect(s.shots.some((x) => x.id === s.still.shot)).toBe(true); };

  it("keeps the runner in his barrel from the chest to the knees in every frame", async () => {
    expect(BARREL.top).toBeLessThan(40);
    expect(BARREL.bottom).toBeGreaterThan(KNEE);
    const s = await makeStreaker({ batting: { club: A, kit: a }, bowling: { club: B, kit: b, team }, batter: team[0]!, hour: "night", whites: false, seed: "streaker|m1" }, null, tick);
    expect(s.label).toBe(STREAKER_LABEL);
    expect(s.shots.map((x) => x.id)).toEqual(["on", "chase", "leap", "caught", "coat"]);
    expect(sceneMs(s.shots)).toBeLessThan(15_000);
    plain(s);
    // The sign is painted on the barrel, so a frame that shows it has drawn the barrel.
    frames(s, (_, said) => expect(said.some((x) => ["OOPS", "HI MUM", "HOWZAT?", "SORRY"].includes(x))).toBe(true));
  });
  it("says the batter was run out, not the fielder who threw", async () => {
    const s = await makeReplay({ kind: "RUN_OUT", over: "14.3", hatTrick: false, batter: team[0]!, batting: { club: A, kit: a }, bowler: team[2]!, bowling: { club: B, kit: b, team }, fielder: team[1]!, leftHanded: false, aerial: false, direction: { x: 0.4, front: false }, hour: "day", whites: false, seed: "r1" }, { batting: null, bowling: null }, tick);
    plain(s); frames(s, () => undefined);
    const tag = s.shots.find((x) => x.id === "stumps")!.captions![0]!.text;
    expect(tag).toBe("REPLAY  Ed Moss, run out, over 14.3");
  });
  it("draws the interview with the page's own words", async () => {
    const o = { club: A, player: team[1]!, occasion: "After round 4: won against Copper Vale.", questions: ["What made the difference against Copper Vale?", "How far can Theo Lark go in this form?"] };
    const open = await makePress({ ...o, answers: null }, null, tick), done = await makePress({ ...o, answers: ["Every player earned this."] }, null, tick);
    for (const s of [open, done]) { plain(s); frames(s, () => undefined); expect(sceneMs(s.shots)).toBeLessThan(12_000); }
    const said = (s: Scene) => s.shots.flatMap((x) => (x.captions ?? []).map((c) => c.text));
    expect(said(open)).toEqual(expect.arrayContaining(o.questions));
    expect(said(open)).not.toContain("Every player earned this.");
    expect(said(done)).toContain("Every player earned this.");
  });
  it("draws every kind of auction moment, with and without a leader", async () => {
    const lot = { player: team[2]!, title: "Lot 1 of 9", about: "Batter", price: "$90k", next: "$100k", club: null }, sold = { name: "Ed Moss", outcome: "Copper Vale for $90k", sold: true, buyer: B, yours: false };
    for (const kind of ["OPEN", "LOT", "BID", "OVER"] as const) for (const leader of [null, B]) {
      const s = await makeAuction({ kind, season: "Season 2", count: 9, own: A, lot: kind === "OVER" ? null : lot, leader, leads: false, settled: kind === "LOT" || kind === "OVER" ? sold : null, rivals: [B] }, new Map(), tick);
      plain(s); frames(s, () => undefined);
      expect(sceneMs(s.shots)).toBeLessThan(11_000);
    }
  });
});
