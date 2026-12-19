/**
 * Player Editor stage E2a: an exhibition started from an empty edit set, or from one that changes names only, plays
 * exactly as an exhibition does today (the same seed gives the same events, hash and result). A set with ability edits
 * plays as an imported roster (owner item 182; tests/unit/player-edit-roster.test.ts), and its names can be used alone.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, WorldPackSchema, type PlayerEditSetV1 } from "@lcxxvi/contracts";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import { EXHIBITION_T20_MODEL_ID, executeT20Command, fixtureAutopilotStep, newPlayerEditSet, setPlayerEditField, setPlayerEditIdentity, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { stageEditSetForExhibition } from "../../apps/web/src/world/player-edit-staging.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
const AT = "2026-12-18T00:00:00.000Z";

function fresh(mode: PlayerEditSetV1["mode"]): PlayerEditSetV1 {
  return newPlayerEditSet({ editSetId: "es-00000000000000e2", label: "Exhibition", base, baseWorldCanonicalSha256: FROZEN_WORLD_PINS.worldCanonicalSha256, mode, now: AT });
}

/** A full seeded T20 exhibition on calibrated-t20-04, played to the end by the fixture autopilot. */
function play(extra: Record<string, unknown>): T20Session {
  const ctl = createMatchController(worldBytes, manifest, () => "e2a-determinism-seed", () => ({ gameId: "game-e2a-determinism", matchId: "human-t20" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  const started = ctl.handle({
    version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, model: EXHIBITION_T20_MODEL_ID, ...extra,
  });
  if (started.error) throw new Error(started.error);
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  return s;
}

describe("Player Editor E2a: exhibitions", () => {
  it("an empty edit set starts the original world, and the match is identical to today's", () => {
    const staged = stageEditSetForExhibition(setPlayerEditIdentity(fresh("REALISM"), "p001", "nickname", "Gloves", AT), base);
    expect(staged).toEqual({ kind: "ORIGINAL" });
    const today = play({});
    const fromEmptySet = play({});
    expect(fromEmptySet.lastEventHash).toBe(today.lastEventHash);
    expect(canonicalJson(fromEmptySet.core.result)).toBe(canonicalJson(today.core.result));
    expect(fromEmptySet.events.length).toBe(today.events.length);
    expect(canonicalJson(fromEmptySet.events)).toBe(canonicalJson(today.events));
  });
  it("a names-only set becomes an existing names-and-colours world copy, and the engine result is unchanged", () => {
    const set = setPlayerEditField(setPlayerEditField(fresh("NAME_CORRECTION"), base, "p001", "name", "Renamed Keeper", AT), base, "p021", "name", "Renamed Opener", AT);
    const staged = stageEditSetForExhibition(set, base);
    expect(staged.kind).toBe("WORLD_COPY");
    if (staged.kind !== "WORLD_COPY") return;
    expect(staged.copy.copyVersion).toBe("LC_NEW_GAME_WORLD_COPY_V1");
    expect(staged.copy.world.players.find(p => p.playerId === "p001")!.name).toBe("Renamed Keeper");
    const today = play({});
    const renamed = play({ worldCopy: staged.copy });
    expect(renamed.lastEventHash).toBe(today.lastEventHash);
    expect(canonicalJson(renamed.core.result)).toBe(canonicalJson(today.core.result));
    expect(canonicalJson(renamed.events)).toBe(canonicalJson(today.events));
  });
  it("a set with ability edits plays as an imported roster; its names can still be used alone", () => {
    let set = setPlayerEditField(fresh("REALISM"), base, "p035", "skills.T20.defence", 90, AT);
    const abilityOnly = stageEditSetForExhibition(set, base);
    expect(abilityOnly.kind).toBe("ROSTER");
    if (abilityOnly.kind !== "ROSTER") return;
    expect(abilityOnly.namesOnly).toBeNull();
    expect(abilityOnly.pack.version).toBe("LC_STAGED_ROSTER_PACK_V1");
    set = setPlayerEditField(set, base, "p035", "name", "The Wall", AT);
    const staged = stageEditSetForExhibition(set, base);
    expect(staged.kind).toBe("ROSTER");
    if (staged.kind !== "ROSTER") return;
    const p035 = staged.namesOnly!.world.players.find(p => p.playerId === "p035")!;
    expect(p035.name).toBe("The Wall");
    expect(p035.skills.T20!.defence).toBe(base.players.find(p => p.playerId === "p035")!.skills.T20!.defence);
  });
});
