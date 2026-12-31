/** The memory of lines already heard (apps/web/src/match/heard-lines.ts), over a store that can be empty, damaged or shut. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "lcxxvi-commentary-heard";
const kept = new Map<string, string>();
let shut = false;
const store = {
  getItem: (key: string) => { if (shut) throw new Error("shut"); return kept.get(key) ?? null; },
  setItem: (key: string, value: string) => { if (shut) throw new Error("shut"); kept.set(key, value); },
};
type Memory = typeof import("../../apps/web/src/match/heard-lines.js");
/** A tab of its own: the module holds what is on its screen, so each tab loads it afresh. */
async function tab(): Promise<Memory> {
  vi.resetModules();
  return import("../../apps/web/src/match/heard-lines.js");
}
beforeEach(() => {
  kept.clear();
  shut = false;
  vi.stubGlobal("localStorage", store);
});

describe("lines already heard", () => {
  it("counts for the next match and never for the one they were heard in", async () => {
    const one = await tab();
    expect(one.heardBefore("a").size).toBe(0);
    one.markHeard("a", ["x", "y"]);
    expect(one.heardBefore("a").size).toBe(0);
    expect([...one.heardBefore("b").keys()].sort()).toEqual(["x", "y"]);
    one.markHeard("b", ["z"]);
    // Opened again, in this tab or after a reload, each match knows what it knew the first time.
    expect(one.heardBefore("a").size).toBe(0);
    const reloaded = await tab();
    expect(reloaded.heardBefore("a").size).toBe(0);
    expect([...reloaded.heardBefore("b").keys()].sort()).toEqual(["x", "y"]);
    expect([...reloaded.heardBefore("c").keys()].sort()).toEqual(["x", "y", "z"]);
  });

  it("puts what was heard longer ago behind what was heard lately", async () => {
    const one = await tab();
    for (const [match, line] of [["a", "x"], ["b", "y"], ["c", "x"]] as const) { one.heardBefore(match); one.markHeard(match, [line]); }
    const before = one.heardBefore("d");
    expect(before.get("y")!).toBeLessThan(before.get("x")!);
    // The second hearing of a line does not reach back into the match that knew of the first.
    expect(one.heardBefore("c").get("x")!).toBeLessThan(before.get("x")!);
  });

  it("keeps a match's words the same whatever another tab does, and loses neither tab's lines", async () => {
    const one = await tab(), here = one.heardBefore("a");
    const two = await tab();
    expect(two.heardBefore("a").size).toBe(0);
    two.markHeard("a", ["x"]);
    two.heardBefore("b");
    two.markHeard("b", ["y"]);
    one.markHeard("a", ["z"]);
    expect(one.heardBefore("a")).toBe(here);
    const three = await tab();
    expect(three.heardBefore("a").size).toBe(0);
    expect([...three.heardBefore("b").keys()]).toEqual(["x"]);
    expect([...three.heardBefore("c").keys()].sort()).toEqual(["x", "y", "z"]);
  });

  it("marks nothing for a match that is not on the screen", async () => {
    const one = await tab();
    one.heardBefore("a");
    one.markHeard("b", ["x"]);
    expect(one.heardBefore("c").size).toBe(0);
  });

  it.each(["", "null", "{", "[]", "7", '{"v":2,"n":1,"m":[],"l":{}}', '{"v":1,"n":"x","m":[],"l":{}}', '{"v":1,"n":3,"m":[],"l":null}'])("takes a damaged copy for none at all: %s", async (text) => {
    kept.set(KEY, text);
    const one = await tab();
    expect(one.heardBefore("a").size).toBe(0);
    one.markHeard("a", ["x"]);
    expect([...one.heardBefore("b").keys()]).toEqual(["x"]);
  });

  it("uses what is sound in a copy that is partly damaged", async () => {
    kept.set(KEY, '{"v":1,"n":4,"m":[["a",1],3,["b"],[5,5]],"l":{"x":[2,"no",-1],"y":7,"z":[]}}');
    expect([...(await tab()).heardBefore("new").entries()]).toEqual([["x", 2]]);
  });

  it("does without a store that is shut, or missing, and the match on the screen stays as it is", async () => {
    shut = true;
    const one = await tab(), here = one.heardBefore("a");
    expect(here.size).toBe(0);
    expect(() => one.markHeard("a", ["x"])).not.toThrow();
    expect(one.heardBefore("a")).toBe(here);
    vi.stubGlobal("localStorage", undefined);
    expect((await tab()).heardBefore("a").size).toBe(0);
  });

  it("keeps a limited number of matches and lines, and treats one it has let go as newly opened", async () => {
    const one = await tab();
    for (let i = 0; i < one.MATCHES_KEPT + 5; i += 1) {
      one.heardBefore(`m${i}`);
      one.markHeard(`m${i}`, ["every", `line ${i}`]);
    }
    const copy = JSON.parse(kept.get(KEY)!) as { m: unknown[]; l: Record<string, number[]> };
    expect(copy.m).toHaveLength(one.MATCHES_KEPT);
    expect(copy.l.every!.length).toBeLessThanOrEqual(one.MATCHES_KEPT + 1);
    expect(one.heardBefore("m30").has("line 29")).toBe(true);
    expect(one.heardBefore("m30").has("line 30")).toBe(false);
    const again = one.heardBefore("m0");
    expect(again.has("line 0")).toBe(true);
    // From then on it is as steady as any other.
    expect([...(await tab()).heardBefore("m0")]).toEqual([...again]);
  });
});
