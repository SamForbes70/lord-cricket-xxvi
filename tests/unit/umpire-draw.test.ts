import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { MatchUmpiresSetupSchema } from "@lcxxvi/contracts/t20-review";
import { umpirePanelFor } from "@lcxxvi/data/umpire-draw";
import { matchUmpiresFor, UMPIRE_NUMBERS } from "@lcxxvi/data/umpires";
import { umpiresOf } from "../../apps/web/src/match/umpire-choice.js";

/** ADR 053: the person in the picture is the person in the match, so there is one draw and it never changes. */
const names = [...Array.from({ length: 10_000 }, (_, i) => `match-${i.toString(16).padStart(24, "0")}`), ...Array.from({ length: 10_000 }, (_, i) => `m-t20-${i}-r${i % 700}`), "", "tour-m3", "match-review-contracts"];

it("gives every match name the three it had when the pictures drew them", () => {
  // Worked out with `panelFor` of apps/web/src/scenes/umpire-list.ts at c1f5c92, before the draw moved here.
  const told = names.map((n) => { const p = umpirePanelFor(n); return `${n}:${p.ends[0]},${p.ends[1]},${p.upstairs}`; }).join("\n");
  expect(createHash("sha256").update(told).digest("hex")).toBe("d77be53265c00a65fb3d2d697927ee0d6710da4924900d8da0a37fdc6ebdd113");
  expect(umpirePanelFor(undefined)).toEqual({ ends: ["magnus", "cornelius"], upstairs: "nalini" });
});
it("puts the same three, with their numbers, in the set-up", () => {
  for (const name of names.slice(0, 500)) {
    const panel = umpirePanelFor(name), setup = MatchUmpiresSetupSchema.parse(matchUmpiresFor(name));
    expect([...setup.ends.map((u) => u.id), setup.upstairs.id]).toEqual([...panel.ends, panel.upstairs]);
    for (const u of [...setup.ends, setup.upstairs]) expect(u).toEqual(UMPIRE_NUMBERS.umpires[u.id]);
    expect(umpiresOf(name)).toEqual(panel);
  }
  expect(umpiresOf("one")).toBe(umpiresOf("one"));
});
it("is the only copy: no drawing works the three out for itself", () => {
  for (const folder of ["stadium", "scenes"]) for (const file of readdirSync(`apps/web/src/${folder}`)) expect(readFileSync(`apps/web/src/${folder}/${file}`, "utf8"), file).not.toMatch(/\(`umpires\||umpirePanelFor\(/);
});
