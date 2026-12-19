/**
 * Plan step 9, stage 9A (owner item 171; docs/pavilion/step9/STAGE9A_PITCH_DISPLAY.md): the pitch report, ground guide
 * and selection advice are views only. A season is played twice from the same new career, once as it is and once
 * with every stage 9A view worked out after each day; the world state, the season record and the digests must hash
 * the same, and the opening state the views read must be unchanged. Two seasons: about 200 to 380 s on a Linux
 * container at one worker.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { groundCharacter, groundReport, pitchSelectionAdvice } from "@lcxxvi/projections";
import { advanceTieredWorldSeasonAsync, createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { tieredPitchView } from "../../apps/web/src/tiered/tiered-pitch-view.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const CAREER = {
  worldId: "world-stage9a-determinism", careerId: "career-stage9a-determinism", baseSeed: "lcxxvi-stage9a-determinism-v1", startDate: "2027-03-01",
  world, nationPack, controlledTeamId: "team-09",
} as const;

async function season(withViews: boolean) {
  const { state } = createNewTieredWorldState(CAREER);
  const before = canonicalJson(state);
  let views = 0;
  const advance = await advanceTieredWorldSeasonAsync({ state, nationPack }, async (progress) => {
    if (withViews) {
      const view = tieredPitchView(state, progress.date);
      for (const g of view.grounds) groundCharacter(g.seamBp, g.turnBp);
      if (view.next) {
        groundReport(view.next.ground.seamBp, view.next.ground.turnBp, "T20");
        const pace = view.squad.filter((p) => p.bowling === "PACE").length;
        const spin = view.squad.filter((p) => p.bowling === "SPIN").length;
        pitchSelectionAdvice({ seamBp: view.next.ground.seamBp, turnBp: view.next.ground.turnBp, picked: { pace: Math.min(pace, 4), spin: Math.min(spin, 2) }, available: { pace, spin } });
      }
      views += 1;
    }
    await turn();
  });
  expect(canonicalJson(state)).toBe(before);
  return {
    views,
    stateSha256: advance.state.stateSha256,
    recordSha256: advance.completedRecord.recordSha256,
    digests: canonicalJson(advance.digestSet),
    archives: advance.archives.length,
  };
}

describe("stage 9A views leave a season unchanged", () => {
  it("hashes the same season with and without the pitch views", async () => {
    const plain = await season(false);
    const viewed = await season(true);
    expect(plain.views).toBe(0);
    expect(viewed.views).toBeGreaterThan(14);
    expect(viewed.stateSha256).toBe(plain.stateSha256);
    expect(viewed.recordSha256).toBe(plain.recordSha256);
    expect(viewed.digests).toBe(plain.digests);
    expect(viewed.archives).toBe(plain.archives);
  }, 900_000);
});
