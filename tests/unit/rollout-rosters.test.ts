/**
 * Rollout step 5, slice 3 (docs/decisions/ADR-040-GAMEPLAY-MODEL-IMPORTED-ROSTERS.md): a new imported-roster T20
 * exhibition names the gameplay model in its START, as every standalone T20 exhibition does, and is an
 * LC_T20_ROSTER_SETUP_V3 match on calibrated-t20-03 (the roster set-up and manifest V3 of ADR 037). Its save rebuilds it
 * on that model, and its export is the existing LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL. One-day and red-ball rosters stay
 * on synthetic-alpha-01. tests/unit/rollout-rosters-compat.test.ts shows that existing matches are unchanged.
 */
import { describe, expect, it } from "vitest";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import { executeT20Command, fixtureAutopilotStep, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, rehydrateRosterT20Session, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { fixtureRosterPack, rosterPins, summaryFor, worldBytes, worldManifest } from "../helpers/rollout-rosters-fixture.js";

const ROSTER = { engine: "LC_T20_MATCH_ROSTER_V2", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random, model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash };
const IMPORT = [ROSTER, ...GAMEPLAY_ARCHIVE_PINS.map((p) => ({ ...ROSTER, engine: "LC_T20_MATCH_ROSTER_V3", model: p.model, modelHash: p.modelHash }))];

function startRoster(model: boolean, seed = "rollout5-roster-new") {
  const ctl = createMatchController(worldBytes, worldManifest, () => seed, () => ({ gameId: "game-rollout5-roster-new", matchId: "human-t20" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [teams[0]!.suggested, teams[1]!.suggested],
    groundId: boot.catalog!.grounds[0]!.id, rosterPack: fixtureRosterPack(), ...(model ? { model: GAMEPLAY_T20_MODEL_ID } : {}) });
  return { ctl, started };
}

describe("rollout step 5, slice 3: imported-roster T20 exhibitions on the gameplay model", () => {
  it("a new imported-roster T20 match is a roster set-up V3 match on calibrated-t20-03, and its view says so", () => {
    const { ctl, started } = startRoster(true);
    expect(started.error).toBeNull();
    expect(started.view?.teams[0]?.name).toBe("Imported Harbour");
    // Projections read the model the match records (C8): the view reports it.
    expect(started.view?.modelId).toBe(GAMEPLAY_T20_MODEL_ID);
    const s = ctl.snapshot()!;
    expect((s.setup as unknown as { setupVersion: string }).setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.engine]).toEqual([GAMEPLAY_T20_MODEL_ID, GAMEPLAY_T20_MODEL_HASH, "LC_T20_MATCH_ROSTER_V3"]);
    // Without the model the START is exactly as before: roster set-up V2 on synthetic-alpha-01.
    const old = startRoster(false);
    const o = old.ctl.snapshot()!;
    expect((o.setup as unknown as { setupVersion: string }).setupVersion).toBe("LC_T20_ROSTER_SETUP_V2");
    expect([o.setup.versions.model, o.executionManifest.engine]).toEqual(["synthetic-alpha-01", "LC_T20_MATCH_ROSTER_V2"]);
  });

  it("plays on its model, survives a save round trip on it, and exports as V7", async () => {
    const pack = fixtureRosterPack();
    const { ctl } = startRoster(true);
    let s = ctl.snapshot()!;
    while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
    const synthetic = startRoster(false).ctl;
    let o = synthetic.snapshot()!;
    while (o.core.phase !== "COMPLETE") o = executeT20Command(o, fixtureAutopilotStep(o)).session;
    expect(s.lastEventHash).not.toBe(o.lastEventHash);
    // A save is rebuilt on the model it records.
    const saved = JSON.parse(JSON.stringify(s));
    expect(rehydrateRosterT20Session(saved, pack).setup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);
    const restored = createMatchController(worldBytes, worldManifest, () => "unused");
    restored.restore(saved, pack);
    expect(restored.snapshot()!.lastEventHash).toBe(s.lastEventHash);
    const archive = await createPortableArchive(s as T20Session, summaryFor(s as never), rosterPins(s as never), "2026-11-30T00:00:00.000Z", null, pack, null, null);
    const read = await readPortableArchive(archive, IMPORT);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL");
    expect(read.manifest.pins.model).toBe(GAMEPLAY_T20_MODEL_ID);
  }, 60_000);

  it("a red-ball roster still refuses the model; a one-day roster takes only the one-day model (ADR 047)", () => {
    for (const [make, format, model] of [[createODIMatchController, "ODI", GAMEPLAY_T20_MODEL_ID], [createRed5MatchController, "RED_BALL", GAMEPLAY_T20_MODEL_ID], [createRed5MatchController, "RED_BALL", GAMEPLAY_ODI_MODEL_ID]] as const) {
      const ctl = make(worldBytes, worldManifest, () => "seed", () => ({ gameId: "g", matchId: "m" }));
      const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
      const teams = boot.catalog!.teams;
      const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format, selections: [teams[0]!.suggested, teams[1]!.suggested],
        groundId: boot.catalog!.grounds[0]!.id, rosterPack: fixtureRosterPack(), model });
      // ADR 047: the one-day controller takes the one-day model with an imported roster (tests/unit/rollout-odi-remaining.test.ts),
      // and still refuses the T20 one by name.
      expect(r.error).toMatch(format === "ODI" ? /cannot use the T20 match engine/ : /use the synthetic match engine only/);
      expect(ctl.snapshot()).toBeNull();
    }
  });
});
