import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MemoryTieredWorldStore, TIERED_WORLD_RECORD_TYPE } from "@lcxxvi/persistence/tiered";
import { TIERED_ACTIVE_KEY, TIERED_SAVE_RECORD_TYPE, tieredSavesOf } from "../../apps/web/src/tiered-saves.js";
import { CORRUPT_SAVE, describeTieredProblem, errorText } from "../../apps/web/src/tiered/tiered-problem.js";
import { createTieredRuntime, TIERED_ACTIVE_SAVE_KEY } from "../../apps/web/src/tiered/tiered-runtime.js";

/** The saved list, opening another career, and the plain error messages of the three-tier career. */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const row = {
  recordType: TIERED_SAVE_RECORD_TYPE, saveId: "tiered-a", kind: "AUTO", title: "Three-tier career: Lanternfield", controlledTeamId: "team-17", controlledTeamTierId: "tier-3",
  currentSeasonNumber: 1, currentCalendarYear: 2027, completedSeasonCount: 0, completedFixtures: 12, phase: "ACTIVE", currentDate: "2027-03-01", updatedAt: "2026-12-22T10:00:00.000Z",
};

describe("the saved three-tier careers' rows", () => {
  it("uses the store's own names", () => {
    expect(TIERED_SAVE_RECORD_TYPE).toBe(TIERED_WORLD_RECORD_TYPE);
    expect(TIERED_ACTIVE_KEY).toBe(TIERED_ACTIVE_SAVE_KEY);
  });

  it("lists only three-tier careers, newest first, and keeps a damaged row apart from the others", () => {
    const newer = { ...row, saveId: "tiered-b", kind: "IMPORTED", updatedAt: "2026-12-22T11:00:00.000Z" };
    const found = tieredSavesOf([
      row, newer, { saveId: "career-1", recordType: "PERSISTENT_WORLD", title: "Eight teams" }, null,
      { ...row, saveId: "tiered-c", updatedAt: "not a date" }, { recordType: TIERED_SAVE_RECORD_TYPE, saveId: "tiered-d" }, { ...row, saveId: "tiered-e", completedFixtures: undefined },
    ], "tiered-a");
    expect(found.activeId).toBe("tiered-a");
    expect(found.saves.map((s) => [s.saveId, s.imported, s.tierNumber])).toEqual([["tiered-b", true, "3"], ["tiered-a", false, "3"]]);
    expect(found.damaged).toEqual([{ saveId: "tiered-c", title: row.title }, { saveId: "tiered-d", title: null }, { saveId: "tiered-e", title: row.title }]);
    expect(tieredSavesOf([], undefined)).toEqual({ activeId: null, saves: [], damaged: [] });
  });
});

describe("opening another saved career", () => {
  it("opens the first of two, stays on it when another tab opens the other, and leaves an unreadable one alone", async () => {
    const store = new MemoryTieredWorldStore();
    let id = 0;
    const runtime = (ownerId: string) => createTieredRuntime({
      worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
      nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), store, ownerId, now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z",
      newId: () => `saves${(id += 1)}`, turn: async () => undefined,
    });
    const active = async () => ((await store.readOnly(["settings"], (tx) => tx.get("settings", TIERED_ACTIVE_KEY))) as { value: string }).value;
    const tab = runtime("tab-1");
    const first = await tab.create("team-17");
    const second = await tab.create("team-01");
    expect((await tab.current())?.saveId).toBe(second.saveId);
    expect(await tab.openCareer(first.saveId)).toEqual(first);
    expect(await active()).toBe(first.saveId);

    // Another tab opens the second career: this page still has the first, and a reload follows the last one opened.
    const other = runtime("tab-2");
    await other.openCareer(second.saveId);
    expect(await active()).toBe(second.saveId);
    expect((await tab.current())?.saveId).toBe(first.saveId);
    expect((await runtime("tab-1").current())?.saveId).toBe(second.saveId);

    // Every checkpoint of the second damaged: it is refused, and the career last open does not change.
    await tab.openCareer(first.saveId);
    store.tamper("snapshots", [second.saveId, 0], (v) => ({ ...v, payload: "{}" }));
    await expect(tab.openCareer(second.saveId)).rejects.toThrow(CORRUPT_SAVE);
    await expect(tab.openCareer("tiered-none")).rejects.toThrow("This career is no longer saved in this browser.");
    expect(await active()).toBe(first.saveId);
    expect((await tab.current())?.saveId).toBe(first.saveId);
  }, 120_000);
});

describe("plain error messages", () => {
  it("passes the game's own sentences through, and names the kind of any other error", () => {
    expect(describeTieredProblem("Pick exactly 11 players.", "PREPARE")).toEqual({ message: "Pick exactly 11 players.", code: null });
    expect(errorText(new Error("LC_X"))).toBe("LC_X");
    expect(errorText(new TypeError("Failed to fetch"))).toBe("TypeError: Failed to fetch");
    expect(errorText("odd")).toBe("The three-tier career could not continue.");
  });

  it("puts the codes a player can meet in plain words and keeps the code", () => {
    const cases: [string, Parameters<typeof describeTieredProblem>[1], string][] = [
      [CORRUPT_SAVE, "OPEN", "This career could not be read."],
      ["LC_TIERED_WORLD_SAVE_READ_ONLY", "ADVANCE", "in use in another tab"],
      ["LC_TIERED_WORLD_SAVE_STALE_REVISION:3:4", "ADVANCE", "not the one this page was showing"],
      ["LC_TIERED_WORLD_EXPORT_REQUIRES_CURRENT_CHECKPOINT", "EXPORT", "cannot be exported"],
      ["LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED", "ADVANCE", "limit on stored match records"],
      ["LC_TIERED_WORLD_IMPORT_ARCHIVE_VERSION:LC_X", "IMPORT", "not a three-tier career"],
      ["ARCHIVE_EMPTY", "IMPORT", "not a three-tier career"],
      ["ARCHIVE_CRC_MISMATCH", "IMPORT", "damaged or incomplete"],
      ["LC_TIERED_WORLD_IMPORT_FILE_HASH:game.json", "IMPORT", "damaged or incomplete"],
      ["TypeError: The compressed data was not valid", "IMPORT", "damaged or incomplete"],
      ["LC_TIERED_WORLD_RECORD_ROW_MISSING:s001", "HISTORY", "stored records is missing"],
      ["TypeError: Failed to fetch dynamically imported module", "EXPORT", "could not be loaded"],
      ["QuotaExceededError: full", "ADVANCE", "probably full"],
      ["IndexedDB request failed", "ADVANCE", "storage could not be used"],
    ];
    for (const [raw, step, words] of cases) {
      const problem = describeTieredProblem(raw, step);
      expect(problem.message).toContain(words);
      expect(problem.message).not.toContain(raw);
      expect(problem.code).toBe(raw);
    }
  });

  it("calls a save unchanged only where that is certain", () => {
    const unchanged = /unchanged|changed nothing/;
    expect(describeTieredProblem("QuotaExceededError: full", "ADVANCE").message).toMatch(unchanged);
    // The auction clears its decisions after the season is saved, so storage can fail with the season already closed.
    expect(describeTieredProblem("QuotaExceededError: full", "AUCTION").message).not.toMatch(unchanged);
    expect(describeTieredProblem("LC_SOMETHING_NEW", "ADVANCE")).toEqual({ message: expect.stringContaining("cannot tell whether this step was saved") as string, code: "LC_SOMETHING_NEW" });
    expect(describeTieredProblem("LC_SOMETHING_NEW", "HISTORY").message).toMatch(unchanged);
    expect(describeTieredProblem("x".repeat(400), "ADVANCE").code).toHaveLength(303);
  });
});
