/** Owner items 406 and 407: the selection list of a V27 career shows how tired the user's own players start the next match, the figure the match itself uses. */
import { beforeAll, describe, expect, it } from "vitest";
import { PERSISTENT_WORLD_STATE_V26_VERSION } from "@lcxxvi/contracts/tiered";
import * as sim from "@lcxxvi/simulation/tiered";
import { staminaCounts } from "../../apps/web/src/world/freshness.js";
import { LATER_MATCH, runtimeOn, v27LaterFile } from "../helpers/tiered-v27-career.js";
import { tieredCareer } from "../helpers/tiered-t20-06.js";

let later: Awaited<ReturnType<typeof v27LaterFile>>;
beforeAll(async () => { later = await v27LaterFile(LATER_MATCH); }, 180_000);

describe("tiredness on the squad list", () => {
  it("is what the player's next match starts them with, for the whole squad, and stamina is shown", async () => {
    const { file, launch } = later, { runtime } = runtimeOn();
    const view = await runtime.importCareer(file, () => undefined), shown = view.players.map((p) => ({ id: p.playerId, f: p.facts!.freshness! }));
    const own = new Set(shown.map((p) => p.id)), eleven = launch.selections.find((t) => t.playerIds.every((id) => own.has(id)))!.playerIds;
    expect(shown.every((p) => p.f !== undefined)).toBe(true);
    for (const id of eleven) expect(shown.find((p) => p.id === id)!.f.tiredPercent, id).toBe(Math.round((launch.startingTiredness[id] ?? 0) / 100));
    expect(eleven.some((id) => launch.startingTiredness[id] !== undefined)).toBe(true);
    // Nothing else of the working goes to the page.
    expect(Object.keys(shown[0]!.f).sort()).toEqual(["label", "level", "text", "tiredPercent"]);
    expect(staminaCounts(view.modelId)).toBe(true);
  });
  it("is not there in an older career, where tiredness never counted", () => {
    const old = tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names: false, seed: "lcxxvi-freshness-old", controlledTeamId: "team-17" }) as unknown as sim.TieredCareerSaveState;
    expect(sim.tieredSaveFreshness(old, ["p001"])).toBeNull();
  });
});
