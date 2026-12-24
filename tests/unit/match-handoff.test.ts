import { describe, expect, it } from "vitest";
import { ManagedMatchBindings, MemoryManagedBindingKv, managedBindingKey } from "@lcxxvi/persistence";
import { forgetSettledMatch, resultIsForCareer } from "../../apps/web/src/career/match-handoff.js";

/** The page copies of a career match: let go only once the durable link is settled, and never taken for another career's. */
const LAUNCH = "lcxxvi-career-match-launch";
const RESULT = "lcxxvi-career-match-result";
const ROSTER = "lcxxvi-roster-career-match-result";
const launch = { saveId: "tiered-a", matchGameId: "game-1", fixtureId: "f1", matchId: "m1" };

async function setUp(kind: "STANDARD" | "ROSTER" = "STANDARD") {
  const kv = new MemoryManagedBindingKv();
  const links = new ManagedMatchBindings(kv, () => "2026-12-24T00:00:00.000Z");
  await links.create({ careerKind: kind, careerSaveId: launch.saveId, matchGameId: launch.matchGameId, matchId: launch.matchId, fixtureId: launch.fixtureId, seasonId: "s1", scheduleSha256: "a".repeat(64), careerStateSha256: "b".repeat(64), launch });
  const rows = new Map([[LAUNCH, JSON.stringify(launch)], [RESULT, JSON.stringify({ fixtureId: "f1", matchId: "m1" })], [ROSTER, "{}"]]);
  const storage = { getItem: (key: string) => rows.get(key) ?? null, removeItem: (key: string) => void rows.delete(key) };
  return { kv, links, storage, left: () => [...rows.keys()] };
}

describe("letting go of a settled match", () => {
  it("keeps everything while the link is pending, so a page closed before the link is settled loses nothing", async () => {
    const { links, storage, left } = await setUp();
    await forgetSettledMatch(links, storage);
    expect(left()).toEqual([LAUNCH, RESULT, ROSTER]);
  });
  it.each(["APPLIED", "ABANDONED"] as const)("clears the match's launch and result once the link is %s, however late", async (status) => {
    const { links, storage, left } = await setUp();
    await links.resolve("game-1", status, "TEST");
    await forgetSettledMatch(links, storage);
    expect(left()).toEqual([ROSTER]);
    await forgetSettledMatch(links, storage);
    expect(left()).toEqual([ROSTER]);
  });
  it("clears an imported roster career's own result with its launch", async () => {
    const { links, storage, left } = await setUp("ROSTER");
    await links.resolve("game-1", "APPLIED", "TEST");
    await forgetSettledMatch(links, storage);
    expect(left()).not.toContain(ROSTER);
  });
  it("leaves another match's result, and a launch whose link is missing or damaged", async () => {
    const { kv, links, storage, left } = await setUp();
    await links.resolve("game-1", "APPLIED", "TEST");
    const other = { ...storage, getItem: (key: string) => (key === RESULT ? JSON.stringify({ fixtureId: "f2", matchId: "m2" }) : storage.getItem(key)) };
    await forgetSettledMatch(links, other);
    expect(left()).toEqual([RESULT, ROSTER]);
    const missing = await setUp();
    await missing.links.remove("game-1");
    await forgetSettledMatch(missing.links, missing.storage);
    expect(missing.left()).toContain(LAUNCH);
    const damaged = await setUp();
    kv.rows.clear();
    damaged.kv.rows.set(managedBindingKey("game-1"), { status: "APPLIED" });
    await forgetSettledMatch(damaged.links, damaged.storage);
    expect(damaged.left()).toContain(LAUNCH);
  });
});

describe("whose result it is", () => {
  const result = { seasonId: "s1", scheduleSha256: "x", fixtureId: "f1", matchId: "m1" };
  const career = { saveId: "season:s1", seasonId: "s1", scheduleSha256: "x" };
  it("is the open career's by its season and schedule, and by the launch's save when the launch is still here", () => {
    expect(resultIsForCareer(result, null, career)).toBe(true);
    expect(resultIsForCareer(result, { ...launch, saveId: "season:s1" }, career)).toBe(true);
    expect(resultIsForCareer(result, { ...launch, fixtureId: "f9" }, career)).toBe(true);
  });
  it("is not when any of them says another career, or no career is open", () => {
    expect(resultIsForCareer(result, launch, career)).toBe(false);
    expect(resultIsForCareer({ ...result, seasonId: "tiered" }, null, career)).toBe(false);
    expect(resultIsForCareer({ ...result, scheduleSha256: "y" }, null, career)).toBe(false);
    expect(resultIsForCareer(result, null, null)).toBe(false);
  });
});
