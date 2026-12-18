/**
 * Owner item 182 (docs/decisions/OWNER_DECISIONS_2026-12-07.md; docs/pavilion/editor/STAGE_E2A_ROSTER_PATH.md): a player
 * edit set with ability edits becomes the existing roster import (`LC_ROSTER_IMPORT_V1`), validated and staged by the
 * unchanged roster import, and its edited abilities reach the T20, one-day and red-ball engines through the roster
 * match path. Empty and names-only sets keep today's paths.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, RosterImportSourceSchema, WorldPackSchema, type PlayerEditSetV1, type StagedRosterPack } from "@lcxxvi/contracts";
import { FROZEN_WORLD_PINS, RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import {
  applyPlayerEditSet, clonePlayerIntoSquad, createStagedRosterPack, executeT20Command, fixtureAutopilotStep, GAMEPLAY_ODI_MODEL_ID,
  GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, newPlayerEditSet, playerEditSetToRosterSource, playerEditRosterSourceId, rosterSourceFromWorld,
  sealPlayerEditSet, playerEditSetCore, setPlayerEditField, setPlayerEditMode, stagePlayerEditSetAsRoster, validateStagedRosterPack, verifyPlayerEditSet, type T20Session,
} from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { createNewGameWorldCopy } from "../../apps/web/src/world/new-game-world.js";
import { stageEditSetForExhibition } from "../../apps/web/src/world/player-edit-staging.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
const AT = "2026-12-18T00:00:00.000Z";
const RULES = RULE_MANIFESTS.map(rule => rule.rulesId);
const VARIATIONS = SYNTHETIC_ALPHA_PACK.manifest.variationIds;
const BATTING = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin"] as const;

function fresh(mode: PlayerEditSetV1["mode"], editSetId = "es-00000000000000f1"): PlayerEditSetV1 {
  return newPlayerEditSet({ editSetId, label: "Roster path", base, baseWorldCanonicalSha256: FROZEN_WORLD_PINS.worldCanonicalSha256, mode, now: AT });
}
const withoutProvenance = (players: StagedRosterPack["world"]["players"]) => players.map(player => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));

/** The first player of team 0's suggested T20 eleven, as the exhibition set-up suggests it. */
function suggested() {
  const ctl = createMatchController(worldBytes, manifest, () => "unused");
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  return { teams: boot.catalog!.teams, groundId: boot.catalog!.grounds[0]!.id };
}

/** An Unrestricted set that makes team 0's first three suggested batters perfect batters in every format. */
function strongBatters(): { set: PlayerEditSetV1; ids: string[] } {
  const ids = suggested().teams[0]!.suggested.playerIds.slice(0, 3);
  let set = fresh("UNRESTRICTED");
  for (const id of ids) for (const format of ["T20", "ODI", "RED_BALL"] as const) for (const key of BATTING) set = setPlayerEditField(set, base, id, `skills.${format}.${key}`, 100, AT);
  return { set, ids };
}

describe("owner item 182: edit set to roster import", () => {
  it("round trip: the roster pack carries exactly the edit set's effective world, with no priors", () => {
    const set = setPlayerEditField(setPlayerEditField(fresh("REALISM"), base, "p035", "skills.T20.defence", 90, AT), base, "p035", "name", "The Wall", AT);
    const source = playerEditSetToRosterSource(set, base);
    expect(RosterImportSourceSchema.parse(source)).toEqual(source);
    expect(source.sourceId).toBe("edit-set-es-00000000000000f1");
    const pack = stagePlayerEditSetAsRoster(set, base);
    const effective = verifyPlayerEditSet(set, base).world;
    expect(pack.version).toBe("LC_STAGED_ROSTER_PACK_V1");
    expect(pack.priorFields).toEqual([]);
    expect(withoutProvenance(pack.world.players)).toEqual(withoutProvenance(effective.players));
    expect(pack.world.teams).toEqual(effective.teams);
    expect(pack.world.grounds).toEqual(effective.grounds);
    expect(pack.world.rulesIds).toEqual(base.rulesIds);
    const p035 = pack.world.players.find(p => p.playerId === "p035")!;
    expect([p035.name, p035.skills.T20.defence]).toEqual(["The Wall", 90]);
    // Every player is marked user supplied, exactly as the roster import marks an imported file's players.
    expect(new Set(pack.world.players.map(p => p.provenance.kind))).toEqual(new Set(["USER_SUPPLIED"]));
    expect(new Set(pack.world.players.map(p => p.provenance.sourceId))).toEqual(new Set([playerEditRosterSourceId(set.editSetId)]));
    // The same pack comes from the source text through the existing import; a saved copy re-validates.
    expect(canonicalJson(createStagedRosterPack(pack.sourceText, RULES, VARIATIONS))).toBe(canonicalJson(pack));
    expect(canonicalJson(validateStagedRosterPack(JSON.parse(JSON.stringify(pack)), RULES, VARIATIONS))).toBe(canonicalJson(pack));
    // Pure: the same set gives the same bytes.
    expect(canonicalJson(stagePlayerEditSetAsRoster(set, base))).toBe(canonicalJson(pack));
  });

  it("a created player takes his place in the roster and the player he replaced leaves it", () => {
    const set = clonePlayerIntoSquad(fresh("REALISM"), base, "p035", "p020", AT);
    const createdId = set.created[0]!.player.playerId;
    const pack = stagePlayerEditSetAsRoster(set, base);
    expect(pack.world.players.some(p => p.playerId === "p020")).toBe(false);
    expect(pack.world.players.some(p => p.playerId === createdId)).toBe(true);
    const team = base.teams.find(t => t.squadIds.includes("p020"))!;
    expect(pack.world.teams.find(t => t.teamId === team.teamId)!.squadIds).toContain(createdId);
    expect(pack.world.players.length).toBe(base.players.length);
  });

  it("refuses an edit set that does not verify", () => {
    const set = setPlayerEditField(fresh("REALISM"), base, "p035", "skills.T20.defence", 90, AT);
    const tampered = structuredClone(set);
    tampered.overrides[0]!.skills!.T20!.defence = 91;
    expect(() => playerEditSetToRosterSource(tampered, base)).toThrow("PLAYER_EDIT_SET_SEAL_MISMATCH");
    // Resealed, a Realism set with a value only Unrestricted allows is refused by its own mode check.
    const core = playerEditSetCore(set);
    core.overrides[0]!.skills!.T20!.defence = 99;
    expect(() => stagePlayerEditSetAsRoster(sealPlayerEditSet(core), base)).toThrow("PLAYER_EDIT_SET_INVALID");
  });

  it("the existing roster validation refuses a converted world it would refuse from a file", () => {
    const effective = applyPlayerEditSet(base, playerEditSetCore(fresh("UNRESTRICTED")));
    const stage = (world: typeof effective) => createStagedRosterPack(canonicalJson(rosterSourceFromWorld(world, "edit-set-es-00000000000000f1")), RULES, VARIATIONS);
    expect(() => stage(effective)).not.toThrow();
    // No keeper in a squad: no valid eleven.
    const noKeeper = structuredClone(effective);
    const squad = new Set(noKeeper.teams[0]!.squadIds);
    for (const p of noKeeper.players) if (squad.has(p.playerId) && p.role === "KEEPER") p.role = "BATTER";
    expect(() => stage(noKeeper)).toThrow("Roster cannot form a valid XI");
    // A rating above 100.
    const tooHigh = structuredClone(effective);
    tooHigh.players[0]!.skills.T20.defence = 101;
    expect(() => stage(tooHigh)).toThrow();
    // A player in two squads.
    const twice = structuredClone(effective);
    twice.teams[1]!.squadIds = [...twice.teams[1]!.squadIds.slice(1), twice.teams[0]!.squadIds[0]!];
    expect(() => stage(twice)).toThrow();
    // A name with surrounding spaces.
    const spaced = structuredClone(effective);
    spaced.players[0]!.name = " Spaced";
    expect(() => stage(spaced)).toThrow();
    // A pack changed after staging no longer validates.
    const pack = JSON.parse(JSON.stringify(stage(effective))) as StagedRosterPack;
    pack.world.players[0]!.skills.T20.defence = 99;
    expect(() => validateStagedRosterPack(pack, RULES, VARIATIONS)).toThrow();
  });

  it("empty and names-only sets keep today's paths, byte for byte; only ability edits take the roster path", () => {
    expect(stageEditSetForExhibition(fresh("REALISM"), base)).toEqual({ kind: "ORIGINAL" });
    const names = setPlayerEditField(fresh("NAME_CORRECTION"), base, "p001", "name", "Renamed Keeper", AT);
    const staged = stageEditSetForExhibition(names, base);
    expect(staged.kind).toBe("WORLD_COPY");
    if (staged.kind !== "WORLD_COPY") return;
    // Byte-identical to the E2a copy: the copy of the edit set's effective world.
    expect(canonicalJson(staged.copy)).toBe(canonicalJson(createNewGameWorldCopy(applyPlayerEditSet(base, playerEditSetCore(names)), base)));
    const ability = stageEditSetForExhibition(setPlayerEditField(setPlayerEditMode(names, "REALISM", AT), base, "p035", "skills.T20.defence", 90, AT), base);
    expect(ability.kind).toBe("ROSTER");
    if (ability.kind !== "ROSTER") return;
    expect(ability.namesOnly!.world.players.find(p => p.playerId === "p001")!.name).toBe("Renamed Keeper");
    expect(ability.namesOnly!.world.players.find(p => p.playerId === "p035")!.skills.T20.defence).toBe(base.players.find(p => p.playerId === "p035")!.skills.T20.defence);
    expect(ability.pack.world.players.find(p => p.playerId === "p035")!.skills.T20.defence).toBe(90);
  });
});

describe("owner item 182: edited abilities reach the engines", () => {
  function startT20(pack: StagedRosterPack, seed: string) {
    const { teams, groundId } = suggested();
    const ctl = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-item182", matchId: "human-t20" }));
    ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [teams[0]!.suggested, teams[1]!.suggested], groundId, rosterPack: pack, model: GAMEPLAY_T20_MODEL_ID });
    expect(started.error).toBeNull();
    return ctl;
  }

  it("a T20 exhibition from an ability-edited set plays the edited ratings on the roster calibration", () => {
    const { set, ids } = strongBatters();
    const edited = stagePlayerEditSetAsRoster(set, base);
    const unedited = stagePlayerEditSetAsRoster(fresh("UNRESTRICTED"), base);
    let s = startT20(edited, "item182-seed").snapshot()!;
    // The roster set-up V3 on calibrated-t20-03, as for any imported roster.
    expect((s.setup as unknown as { setupVersion: string }).setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.engine]).toEqual([GAMEPLAY_T20_MODEL_ID, GAMEPLAY_T20_MODEL_HASH, "LC_T20_MATCH_ROSTER_V3"]);
    // The engine's frozen set-up holds the edited ratings, not the shipped ones.
    const xi = (s.setup.teams[0] as unknown as { xi: StagedRosterPack["world"]["players"] }).xi;
    for (const id of ids) {
      const player = xi.find(p => p.playerId === id)!;
      const shipped = base.players.find(p => p.playerId === id)!;
      expect(BATTING.map(key => player.skills.T20[key])).toEqual(BATTING.map(() => 100));
      expect(BATTING.some(key => shipped.skills.T20[key] !== 100)).toBe(true);
    }
    let u = startT20(unedited, "item182-seed").snapshot()!;
    expect(s.setup.versions.worldHash).not.toBe(u.setup.versions.worldHash);
    while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
    while (u.core.phase !== "COMPLETE") u = executeT20Command(u, fixtureAutopilotStep(u)).session;
    // Same seed, same selections: the edited ratings change the match.
    expect(s.lastEventHash).not.toBe(u.lastEventHash);
    // And the edited match replays to the same end.
    let again = startT20(edited, "item182-seed").snapshot()! as T20Session;
    while (again.core.phase !== "COMPLETE") again = executeT20Command(again, fixtureAutopilotStep(again)).session;
    expect(again.lastEventHash).toBe(s.lastEventHash);
  }, 120_000);

  it("one-day and red-ball exhibitions take the same pack and hold the edited ratings", () => {
    const { set, ids } = strongBatters();
    const pack = stagePlayerEditSetAsRoster(set, base);
    const { teams, groundId } = suggested();
    for (const [make, format, model] of [[createODIMatchController, "ODI", GAMEPLAY_ODI_MODEL_ID], [createRed5MatchController, "RED_BALL", null]] as const) {
      const ctl = make(worldBytes, manifest, () => "item182-seed", () => ({ gameId: "game-item182", matchId: "human-match" }));
      ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
      const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format, selections: [teams[0]!.suggested, teams[1]!.suggested], groundId, rosterPack: pack, ...(model ? { model } : {}) });
      expect(r.error).toBeNull();
      const xi = (ctl.snapshot()!.setup.teams[0] as unknown as { xi: StagedRosterPack["world"]["players"] }).xi;
      for (const id of ids) expect(xi.find(p => p.playerId === id)!.skills[format].defence).toBe(100);
    }
  });
});
