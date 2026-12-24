/**
 * Plan step 7, stage 7B (docs/pavilion/step7/STAGE7B_CLOSE_LEAKS.md, owner items 61, 65, 85 and 86): the page's copy of
 * a three-tier launch (V7) holds no roster pack; the match worker rebuilds the full launch (V6) only from the pack the
 * copy names; replies to the page carry no full launch, skills or completed session; the cached result and the
 * diagnostic export hold no skills. A new three-tier career is created with the page's runtime (in memory), its first
 * match prepared as the career worker prepares it, and played to the end by the fixture autopilot. About 20 s.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type StagedRosterPack } from "@lcxxvi/contracts";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2 } from "@lcxxvi/simulation";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V7_TIERED_PAGE, CareerFixtureLaunchSchema, careerLaunchGameplayModel, careerLaunchRosterPack, careerLaunchRoute, type CareerFixtureLaunch } from "../../apps/web/src/match/protocol.js";
import { checkedFullLaunch, fullLaunch, isTieredLaunch, isTieredPageLaunch, pageLaunch } from "../../apps/web/src/match/tiered-launch.js";
import { scoutMatchReply, tieredHiddenPlayerIds } from "../../apps/web/src/match/scouted-match-view.js";
import { regenerateManagedResult } from "../../apps/web/src/match/managed-result.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const eightWorld = read("packages/data/worlds/fictional-eight-01.json");
const eightManifest = JSON.parse(read("packages/data/worlds/fictional-eight-01.manifest.json").toString("utf8"));

/** Every key path in a value whose key is one of `keys` and whose value is present. */
function keyPaths(value: unknown, keys: ReadonlySet<string>, path = "$", out: string[] = []): string[] {
  if (value === null || typeof value !== "object" || ArrayBuffer.isView(value)) return out;
  if (Array.isArray(value)) value.forEach((v, i) => keyPaths(v, keys, `${path}[${i}]`, out));
  else for (const [k, v] of Object.entries(value)) {
    if (keys.has(k) && v !== undefined && v !== null) out.push(`${path}.${k}`);
    keyPaths(v, keys, `${path}.${k}`, out);
  }
  return out;
}
const SECRET_KEYS = new Set(["rosterPack", "skills", "completedSession"]);

type Full = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V6_TIERED }>;
type Page = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V7_TIERED_PAGE }>;
let full: Full;
let page: Page;
let scouted: Record<string, string>;
let session: unknown;

beforeAll(async () => {
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "owner-7b", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "stage7b0000000001", turn,
  });
  const view = await runtime.create("team-17");
  const prepared = await runtime.prepareMatch(view.userMatch!.suggested);
  if ("abandoned" in prepared) throw new Error("the fixture was washed out");
  full = CareerFixtureLaunchSchema.parse(prepared.launch) as Full;
  scouted = prepared.scouted;
  page = CareerFixtureLaunchSchema.parse(await pageLaunch(prepared.launch)) as Page;
  // The match screen's match, played to the end by the fixture autopilot, as the match worker saves it (JSON).
  let s = createRosterT20Session(full.rosterPack, {
    gameId: full.matchGameId, matchId: full.matchId, seed: full.matchSeed, format: "T20", selection: { groundId: full.groundId, teams: full.selections },
  }, { modelId: full.modelId, modelHash: full.modelHash } as never);
  while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV2(s as never)).session;
  session = JSON.parse(JSON.stringify(s));
}, 300_000);

describe("stage 7B: the page's copy of a three-tier launch", () => {
  it("is V7, holds no roster pack or skills, names the pack by its hash and keeps every other field of V6", async () => {
    expect(full.launchVersion).toBe(CAREER_LAUNCH_V6_TIERED);
    expect(page.launchVersion).toBe(CAREER_LAUNCH_V7_TIERED_PAGE);
    expect(keyPaths(page, SECRET_KEYS)).toEqual([]);
    expect(canonicalJson(page)).not.toContain("\"skills\"");
    const { rosterPack, launchVersion: _v6, ...rest } = full;
    const { rosterPackSha256, launchVersion: _v7, ...pageRest } = page;
    void _v6; void _v7;
    expect(canonicalJson(pageRest)).toBe(canonicalJson(rest));
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(rosterPack)))), (b) => b.toString(16).padStart(2, "0")).join("");
    expect(rosterPackSha256).toBe(sha);
    // The page's copy goes back to the three-tier career, on the season's model, and carries no roster for the page.
    expect(careerLaunchRoute(page)).toBe("#tiered-career");
    expect(careerLaunchGameplayModel(page)).toEqual({ modelId: full.modelId, modelHash: full.modelHash });
    expect(careerLaunchRosterPack(page)).toBeNull();
    expect(isTieredLaunch(page) && isTieredLaunch(full) && isTieredPageLaunch(page) && !isTieredPageLaunch(full)).toBe(true);
    // V6 still parses: a binding or session storage an earlier build left is still read.
    expect(CareerFixtureLaunchSchema.safeParse(full).success).toBe(true);
    // Any other launch passes through unchanged.
    const v5 = { ...rest, launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL" };
    expect(await pageLaunch(v5)).toBe(v5);
  });

  it("is turned back into the full launch only with the pack it names, or a sent launch that matches it", async () => {
    expect(canonicalJson(await fullLaunch(page, full.rosterPack))).toBe(canonicalJson(full));
    const other = structuredClone(full.rosterPack) as StagedRosterPack;
    other.world.players[0]!.name = `${other.world.players[0]!.name} II`;
    expect(await fullLaunch(page, other)).toBeNull();
    expect(await fullLaunch(page, null)).toBeNull();
    expect(canonicalJson(await checkedFullLaunch(full, page))).toBe(canonicalJson(full));
    // A reopened binding keeps its game id: the sent launch is taken on the copy's game.
    const reopened = { ...page, matchGameId: "older-game-id" };
    expect((await checkedFullLaunch(full, reopened))?.matchGameId).toBe("older-game-id");
    expect(await checkedFullLaunch({ ...full, rosterPack: other }, page)).toBeNull();
    expect(await checkedFullLaunch({ ...full, selections: [full.selections[1], full.selections[0]] }, page)).toBeNull();
    expect(await checkedFullLaunch(page, page)).toBeNull();
    expect(await checkedFullLaunch(null, page)).toBeNull();
  });

  it("hides the other eleven as V6 does, and never lets a full launch through in a reply", () => {
    const hidden = tieredHiddenPlayerIds(page)!;
    expect([...hidden].sort()).toEqual([...tieredHiddenPlayerIds(full)!].sort());
    expect([...hidden].sort()).toEqual(Object.keys(scouted).sort());
    const leaked = scoutMatchReply({ type: "STATE", careerFixture: full } as never, null) as { careerFixture: unknown };
    expect(leaked.careerFixture).toBeNull();
    const kept = scoutMatchReply({ type: "STATE", careerFixture: page } as never, null) as { careerFixture: unknown };
    expect(kept.careerFixture).toEqual(page);
  });
});

describe("stage 7B: the finished match", () => {
  it("is rebuilt from its save with the copy's pack; the reply and the cached result hold no skills or session", async () => {
    const launch = await fullLaunch(page, full.rosterPack);
    const result = regenerateManagedResult({ session, rosterPack: full.rosterPack }, launch, new Uint8Array(eightWorld), eightManifest);
    expect(result.complete).toBe(true);
    if (!result.complete) return;
    // The career worker gets this through the port: it holds every player's skills.
    expect(keyPaths(result.careerResult?.completedSession, new Set(["skills"])).length).toBeGreaterThan(0);
    // The page gets the reply after scoutMatchReply (bound, or by the binding's launch): no session, no skills.
    for (const fixture of [full, page] as CareerFixtureLaunch[]) {
      const reply = scoutMatchReply({ type: "STATE", careerResult: result.careerResult, careerFixture: page } as never, fixture);
      expect(keyPaths(reply, SECRET_KEYS)).toEqual([]);
    }
    // A full launch of the wrong roster is refused, as before.
    const other = structuredClone(full.rosterPack) as StagedRosterPack;
    other.world.players[0]!.name = `${other.world.players[0]!.name} II`;
    expect(() => regenerateManagedResult({ session, rosterPack: other }, launch, new Uint8Array(eightWorld), eightManifest)).toThrow();
  });

  it("gives a diagnostic export with no roster pack, skills or setup", async () => {
    const { bytes } = await createDiagnostic(session as never, null, false);
    const report = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    expect(keyPaths(report, SECRET_KEYS)).toEqual([]);
    expect("setup" in report).toBe(false);
    const text = new TextDecoder().decode(bytes);
    for (const key of ["\"defence\"", "\"timing\"", "\"control\"", "\"movement\"", "\"keeping\""]) expect(text).not.toContain(key);
  });
});
