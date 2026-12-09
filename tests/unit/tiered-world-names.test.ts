/**
 * Plan step 5, stage 2 (design section 4.1): no generated name in the three-tier world or its nation pack matches a real
 * nation, national team, first-class team or professional T20 team in the recorded list. This is an independent
 * TypeScript implementation of the list's match rule; scripts/audit-fictional-world-v2.py applies the same rule in Python.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (name: string) => JSON.parse(readFileSync(`packages/data/worlds/${name}`, "utf8"));
const list = read("real-name-check-list.json");
const world = read("fictional-tiers-24-01.json");
const nations = read("fictional-nations-08-01.json");

const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/ +/g, " ");
const containsWords = (haystack: string, needle: string) => ` ${haystack} `.includes(` ${needle} `);
const REAL: string[] = [...list.nations, ...list.nationalTeams, ...list.firstClassTeams, ...list.professionalT20Teams];
function clashes(generated: string): string[] {
  const g = normalise(generated);
  return REAL.filter((real) => {
    const r = normalise(real);
    return r.length > 0 && (containsWords(g, r) || containsWords(r, g));
  });
}

describe("fictional-name check", () => {
  it("records a list of real names with a stated rule", () => {
    expect(list.listVersion).toBe("LC_REAL_NAME_CHECK_LIST_V1");
    expect(list.nations.length).toBeGreaterThanOrEqual(190);
    expect(list.nationalTeams.length).toBeGreaterThanOrEqual(12);
    expect(list.firstClassTeams.length).toBeGreaterThanOrEqual(50);
    expect(list.professionalT20Teams.length).toBeGreaterThanOrEqual(40);
    expect(new Set(REAL.map(normalise)).size).toBeGreaterThan(500);
  });
  it.each([
    ["Kent", ["Kent"]],
    ["Victoria Falls Ground", ["Victoria"]],
    ["The Sydney Sixers", ["Sydney Sixers"]],
    ["NEW-ZEALAND", ["New Zealand"]],
    ["Quillbridge Rovers", []],
    ["Kentmere Vale", []],
  ])("matches whole-word sequences only: %s", (name, expected) => {
    for (const real of expected) expect(clashes(name)).toContain(real);
    if (expected.length === 0) expect(clashes(name)).toEqual([]);
  });
  it("finds no clash in any nation, club, ground or player name", () => {
    const names: string[] = [
      ...nations.nations.map((n: { name: string }) => n.name),
      ...world.teams.map((t: { name: string }) => t.name),
      ...world.grounds.map((g: { name: string }) => g.name),
      ...world.players.map((p: { name: string }) => p.name),
    ];
    expect(names).toHaveLength(8 + 24 + 24 + 480);
    const found = names.map((name) => [name, clashes(name)] as const).filter(([, c]) => c.length > 0);
    expect(found).toEqual([]);
  });
});
