import { describe, expect, it } from "vitest";
import { camAt, sceneMs, shotAt, startOf, stillTime, type Shot } from "../../apps/web/src/scenes/director.js";
import { FLASH_GAP_MS, flashAt, flashTimes } from "../../apps/web/src/scenes/effects.js";
import { directionOf, hashOf, ONE_IN, REPLAY_GAP, replayFor, replayKind, type ReplayKind } from "../../apps/web/src/scenes/moments.js";
import { leaderOf, partyWords } from "../../apps/web/src/scenes/party.js";
import { replayWords } from "../../apps/web/src/scenes/replay.js";
import { reach } from "../../apps/web/src/scenes/people.js";
import { SCENE_CHOICES } from "../../apps/web/src/scenes/scene-setting.js";

const shot = (id: string, ms: number, more: Partial<Shot> = {}): Shot => ({ id, ms, words: id, draw: () => undefined, ...more });
const cue = (sequence: number, more: object = {}) => ({
  sequence, eventHash: `${sequence}`.padStart(64, "a"), inningsIndex: 0, boundary: "NONE" as const, dismissalKind: null, fieldOutcome: "NONE" as const,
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
  it("reads the recorded direction, and claims none when none was recorded", () => {
    expect(directionOf(cue(1)).x).toBeCloseTo(1, 1);
    expect(directionOf(cue(1, { targetPoint: { x10: 200, y10: 1500 } }))).toMatchObject({ front: false });
    expect(directionOf(cue(1, { targetPoint: { x10: 200, y10: 1500 } })).x).toBeLessThan(0);
    expect(directionOf(cue(1, { sectorStatus: "PITCH_CHANNEL_ONLY" }))).toEqual({ x: 0, front: true });
  });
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
