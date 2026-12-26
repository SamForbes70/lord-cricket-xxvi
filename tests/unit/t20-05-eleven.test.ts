import { describe, expect, it } from "vitest";
import type { WorldPack } from "@lcxxvi/contracts";
import { suggestedEleven } from "@lcxxvi/data";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { t20BowlerOnNow, type T20Session } from "@lcxxvi/simulation";
import { setupWithHalen } from "../../scripts/step13/balls/ball-measure.js";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { playOn, worldBytes, worldManifest } from "../helpers/t20-05.js";

/** ADR 051: Halen Orinmere is in Moonstone Bay's suggested eleven for a calibrated-t20-05 match, and for no other. */
const HALEN = "p143", MOONSTONE = "team-08", OTHER = "team-01";
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack;
const squad = (teamId: string) => world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!);
const boot = (options: Parameters<typeof createMatchController>[4]) => {
  const ctl = createMatchController(worldBytes, worldManifest, () => "t2005-eleven", () => ({ gameId: "g-eleven", matchId: "human-t20" }), options);
  return { ctl, catalog: ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog! };
};

describe("the suggested eleven of a calibrated-t20-05 match", () => {
  it("has Halen Orinmere last in the order, in place of the lowest specialist bowler, and changes nobody else", () => {
    const usual = suggestedEleven(squad(MOONSTONE), "T20"), now = suggestedElevenT2005(squad(MOONSTONE), world.packId);
    expect(usual.playerIds).not.toContain(HALEN);
    expect(now.playerIds.at(-1)).toBe(HALEN);
    const out = usual.playerIds.filter((id) => !now.playerIds.includes(id));
    expect(out).toHaveLength(1);
    expect(now).toEqual({ ...usual, playerIds: [...usual.playerIds.filter((id) => id !== out[0]), HALEN] });
    expect(suggestedElevenT2005([...squad(MOONSTONE)].reverse(), world.packId)).toEqual(now);
  });
  it("is the swap the ball trial makes", () => {
    for (let index = 0, seen = 0; seen < 1; index += 1) {
      const raw = seededCase(index, 0) as unknown as { teamIds: string[] };
      if (!raw.teamIds.includes(MOONSTONE)) continue;
      seen += 1;
      const trial = setupWithHalen(raw).teams.find((t) => t.teamId === MOONSTONE)!;
      expect(suggestedElevenT2005(squad(MOONSTONE), world.packId)).toEqual({ playerIds: [...trial.playerIds], captainId: trial.captainId, keeperId: trial.keeperId });
    }
  });
  it("is the usual one for every other side and any other world", () => {
    for (const { teamId } of world.teams) if (teamId !== MOONSTONE) expect(suggestedElevenT2005(squad(teamId), world.packId)).toEqual(suggestedEleven(squad(teamId), "T20"));
    expect(suggestedElevenT2005(squad(MOONSTONE), "another-world")).toEqual(suggestedEleven(squad(MOONSTONE), "T20"));
  });
  it("is offered beside the usual one, only where a match can be started, and the match can be played with it", () => {
    const today = boot({}).catalog, { ctl, catalog } = boot({ unreleased: true, playInstead: "calibrated-t20-05" });
    expect(JSON.stringify(today)).not.toContain("suggestedT2005");
    expect(catalog.teams.map((t) => t.suggested)).toEqual(today.teams.map((t) => t.suggested));
    expect(catalog.teams.filter((t) => t.suggestedT2005).map((t) => t.id)).toEqual([MOONSTONE]);
    const pick = (id: string) => { const t = catalog.teams.find((x) => x.id === id)!; return t.suggestedT2005 ?? t.suggested; };
    const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [pick(MOONSTONE), pick(OTHER)], groundId: catalog.grounds[0]!.id, model: "calibrated-t20-04" });
    expect(started.error).toBeNull();
    let fastest = 0;
    const done = playOn(ctl.snapshot() as T20Session, (s) => { const on = t20BowlerOnNow(s); if (on?.playerId === HALEN) fastest = on.topTenths; return null; }, () => false);
    expect(done.setup.versions.model).toBe("calibrated-t20-05");
    expect(fastest).toBe(1615);
    ctl.restore(done);
    const selection = JSON.stringify(ctl.currentResponse("ui-3").view!.postMatchAnalysis);
    expect(selection.match(/The eleven matched the suggested eleven/g)).toHaveLength(2);
  });
});
