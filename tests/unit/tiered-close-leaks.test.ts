/**
 * Plan step 7, stage 7B (docs/pavilion/step7/STAGE7B_CLOSE_LEAKS.md, owner items 61, 65, 85 and 86): the page's copy of
 * a three-tier launch holds no roster pack; the match worker rebuilds the full launch only from the pack the copy names;
 * replies to the page carry no full launch, skills or completed session; the cached result and the diagnostic export hold
 * no skills. All of it is checked twice (ADR 054): on the career the page starts now (world state V27: launches V8 and V9,
 * the match engine with umpires and reviews), and on one started before it (world state V26: launches V6 and V7), which
 * plays on. Each career's first match is prepared as the career worker prepares it and played to the end by the fixture
 * autopilot. Then a later match of a V27 career is played on the match worker's controller, and every reply is searched for
 * what only that engine has: the other side's tiredness, effort, speeds and orders, and a moment before it happens.
 *
 * The page's launch V9 names the player's own side's starting tiredness only, and no moment.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type StagedRosterPack } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V26_VERSION } from "@lcxxvi/contracts/tiered";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, type T20Session } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand } from "@lcxxvi/simulation/roster-t20-review";
import { tieredReviewsAutopilotStep } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import {
  CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V7_TIERED_PAGE, CAREER_LAUNCH_V8_TIERED_REVIEWS, CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE, CareerFixtureLaunchSchema, UI_VERSION,
  careerLaunchGameplayModel, careerLaunchRosterPack, careerLaunchRoute, type CareerFixtureLaunch, type Request, type Response,
} from "../../apps/web/src/match/protocol.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { REVIEW_ENGINE } from "../../apps/web/src/match/review-runtime.js";
import { ROSTER_REVIEW_ENGINE } from "../../apps/web/src/match/roster-review-runtime.js";
import { explanationHeldBack, LABEL_FATIGUE_BP } from "../../apps/web/src/match/side-view.js";
import { checkedFullLaunch, fullLaunch, isTieredLaunch, isTieredPageLaunch, pageLaunch } from "../../apps/web/src/match/tiered-launch.js";
import { scoutMatchReply, tieredHiddenPlayerIds } from "../../apps/web/src/match/scouted-match-view.js";
import { regenerateManagedResult } from "../../apps/web/src/match/managed-result.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";
import { tieredCareer } from "../helpers/tiered-t20-06.js";
import { LATER_MATCH, playLaunch, startLaunch, v27LaterFile, type LaunchV8 } from "../helpers/tiered-v27-career.js";
import { v27Leaks } from "../helpers/v27-secrets.js";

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

type Full = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V6_TIERED | typeof CAREER_LAUNCH_V8_TIERED_REVIEWS }>;
type Page = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V7_TIERED_PAGE | typeof CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE }>;
const AT = "2027-03-01T00:00:00.000Z";

/** The export of a career started before world state V27, which the page imports and plays on. */
async function v26File(): Promise<Uint8Array> {
  const state = tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names: false, seed: "lcxxvi-tiered-stage7b0000000001", controlledTeamId: "team-17" }), repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "owner", 1_000);
  await repo.commit({
    saveId: "s", kind: "AUTO", title: "V26", ownerId: "owner", updatedAt: AT, expectedRevision: null, state, now: 1_000,
    rosterPacks: [buildLifecycleRosterPack(state.lifecycle.activeWorld, "world-t20-06", state.currentSeasonNumber, 0)],
  } as never);
  return exportPortableCurrentStreamed(repo, "s", AT);
}
/** The match screen's match, played to the end by the fixture autopilot. */
function playedOut(full: Full): unknown {
  const asked = { gameId: full.matchGameId, matchId: full.matchId, seed: full.matchSeed, format: "T20", selection: { groundId: full.groundId, teams: full.selections } } as const;
  if (full.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS) {
    let s = createRosterT20ReviewSession(full.rosterPack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: full.modelId, ...asked, moment: full.moment, startingTiredness: full.startingTiredness });
    while (s.core.phase !== "COMPLETE") s = executeRosterT20ReviewCommand(s, tieredReviewsAutopilotStep(s, reviewCaptain)).session;
    return s;
  }
  let s = createRosterT20Session(full.rosterPack, asked, { modelId: full.modelId, modelHash: full.modelHash } as never);
  while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV2(s as never)).session;
  return s;
}

describe.each([
  { career: "a new career (world state V27)", old: false, versions: [CAREER_LAUNCH_V8_TIERED_REVIEWS, CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE] },
  { career: "a career started on world state V26", old: true, versions: [CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V7_TIERED_PAGE] },
])("$career", ({ old, versions }) => {
let full: Full;
let page: Page;
let scouted: Record<string, string>;
let session: unknown;

beforeAll(async () => {
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "owner-7b", now: () => 1_000, isoNow: () => AT, newId: () => "stage7b0000000001", turn,
  });
  const view = old ? await runtime.importCareer(await v26File(), () => undefined) : await runtime.create("team-17");
  const prepared = await runtime.prepareMatch(view.userMatch!.suggested);
  if ("abandoned" in prepared) throw new Error("the fixture was washed out");
  full = CareerFixtureLaunchSchema.parse(prepared.launch) as Full;
  scouted = prepared.scouted;
  page = CareerFixtureLaunchSchema.parse(await pageLaunch(prepared.launch)) as Page;
  // As the match worker saves it (JSON).
  session = JSON.parse(JSON.stringify(playedOut(full)));
}, 300_000);

describe("stage 7B: the page's copy of a three-tier launch", () => {
  it("holds no roster pack or skills, names the pack by its hash and keeps every other field of the full launch", async () => {
    expect([full.launchVersion, page.launchVersion]).toEqual(versions);
    expect(keyPaths(page, SECRET_KEYS)).toEqual([]);
    expect(canonicalJson(page)).not.toContain("\"skills\"");
    const { rosterPack, launchVersion: _full, moment: _moment, ...rest } = full as LaunchV8;
    const { rosterPackSha256, launchVersion: _page, keptSha256, ...pageRest } = page as Page & { keptSha256?: string };
    void _full; void _page; void _moment;
    expect(canonicalJson(pageRest)).toBe(canonicalJson(rest));
    // V9 has a hash where V8 has its moment and the other side's tiredness (nobody is tired before this first match).
    expect(keptSha256 !== undefined).toBe(!old);
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(rosterPack)))), (b) => b.toString(16).padStart(2, "0")).join("");
    expect(rosterPackSha256).toBe(sha);
    // The page's copy goes back to the three-tier career, on the season's model, and carries no roster for the page.
    expect(careerLaunchRoute(page)).toBe("#tiered-career");
    expect(careerLaunchGameplayModel(page)).toEqual({ modelId: full.modelId, modelHash: full.modelHash });
    expect(careerLaunchRosterPack(page)).toBeNull();
    expect(isTieredLaunch(page) && isTieredLaunch(full) && isTieredPageLaunch(page) && !isTieredPageLaunch(full)).toBe(true);
    // The full launch still parses: a binding or session storage an earlier build left is still read.
    expect(CareerFixtureLaunchSchema.safeParse(full).success).toBe(true);
    // Any other launch passes through unchanged.
    const v5 = { ...rest, launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL" };
    expect(await pageLaunch(v5)).toBe(v5);
  });

  it("is turned back into the full launch only with the pack it names, or a sent launch that matches it", async () => {
    expect(canonicalJson(await fullLaunch(page, full.rosterPack, full))).toBe(canonicalJson(full));
    expect((await fullLaunch(page, full.rosterPack)) !== null).toBe(old);
    const other = structuredClone(full.rosterPack) as StagedRosterPack;
    other.world.players[0]!.name = `${other.world.players[0]!.name} II`;
    expect(await fullLaunch(page, other, full)).toBeNull();
    expect(await fullLaunch(page, null, full)).toBeNull();
    expect(canonicalJson(await checkedFullLaunch(full, page))).toBe(canonicalJson(full));
    // A reopened binding keeps its game id: the sent launch is taken on the copy's game.
    const reopened = { ...page, matchGameId: "older-game-id" };
    expect((await checkedFullLaunch(full, reopened))?.matchGameId).toBe("older-game-id");
    expect(await checkedFullLaunch({ ...full, rosterPack: other }, page)).toBeNull();
    expect(await checkedFullLaunch({ ...full, selections: [full.selections[1], full.selections[0]] }, page)).toBeNull();
    expect(await checkedFullLaunch(page, page)).toBeNull();
    expect(await checkedFullLaunch(null, page)).toBeNull();
  });

  it("hides the other eleven as the full launch does, and never lets a full launch through in a reply", () => {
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
    const launch = await fullLaunch(page, full.rosterPack, (session as T20Session).setup);
    const result = regenerateManagedResult({ session, rosterPack: full.rosterPack }, launch, new Uint8Array(eightWorld), eightManifest, ROSTER_REVIEW_ENGINE);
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
    expect(() => regenerateManagedResult({ session, rosterPack: other }, launch, new Uint8Array(eightWorld), eightManifest, ROSTER_REVIEW_ENGINE)).toThrow();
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
});

describe("ADR 054: what a V27 match keeps from the page while it is played", () => {
  const MINE = "team-17";
  const LABELS: readonly number[] = Object.values(LABEL_FATIGUE_BP);
  let launch: LaunchV8, hidden: ReadonlySet<string>, theirs: string;
  /** Every reply of the match as it leaves the worker, with the match behind it. */
  const replies: { reply: Response; match: T20Session }[] = [];

  beforeAll(async () => {
    ({ launch } = await v27LaterFile(LATER_MATCH));
    hidden = tieredHiddenPlayerIds(launch)!;
    theirs = launch.selections.find((s) => s.teamId !== MINE)!.teamId;
    const controller = createMatchController(new Uint8Array(eightWorld), eightManifest, () => "never-used", undefined, { reviews: () => REVIEW_ENGINE, rosterReviews: () => ROSTER_REVIEW_ENGINE, computerTeamId: () => theirs });
    const send = (request: object) => {
      const reply = controller.handle({ version: UI_VERSION, ...request } as unknown as Request);
      if (reply.error) throw new Error(reply.error);
      replies.push({ reply: scoutMatchReply(reply, launch), match: controller.peek() as unknown as T20Session });
    };
    const base = { requestId: "ui-1", expectedRevision: 0, careerFixture: launch };
    controller.handle({ version: UI_VERSION, ...base, type: "BOOT" } as unknown as Request);
    send({ ...base, requestId: "ui-2", type: "START", format: "T20", selections: launch.selections, groundId: launch.groundId, rosterPack: launch.rosterPack });
    // The same match as the captains play it, sent one command at a time.
    for (const command of playLaunch(startLaunch(launch), { user: MINE }).commands.slice(1)) {
      send({ type: "COMMAND", origin: command.actorId.startsWith("AI:") ? "AI" : "HUMAN", requestId: command.commandId, expectedRevision: command.expectedRevision, command });
    }
  }, 600_000);

  it("the other side starts tired and the match has a moment, so there is something to keep", () => {
    const tired = Object.entries(launch.startingTiredness).filter(([id]) => hidden.has(id));
    expect(tired.length).toBeGreaterThan(0);
    for (const [, bp] of tired) expect(LABELS).not.toContain(bp);
    expect(launch.moment.planned).not.toBeNull();
    expect(replies.at(-1)!.reply.view!.phase).toBe("COMPLETE");
  });

  it("the page's launch lists the player's own tired players only and no moment, and only the true facts make it whole again", async () => {
    const page = await pageLaunch(launch as never) as unknown as Extract<Page, { launchVersion: typeof CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE }>, tired = Object.entries(launch.startingTiredness);
    expect(page.startingTiredness).toEqual(Object.fromEntries(tired.filter(([id]) => !hidden.has(id))));
    expect(Object.keys(page.startingTiredness).length).toBeGreaterThan(0);
    expect(keyPaths(page, new Set([...SECRET_KEYS, "moment", "planned"]))).toEqual([]);
    expect(CareerFixtureLaunchSchema.safeParse(page).success).toBe(true);
    expect(CareerFixtureLaunchSchema.safeParse({ ...page, moment: launch.moment }).success).toBe(false);
    const whole = (kept: unknown) => fullLaunch(page, launch.rosterPack, kept);
    for (const kept of [launch, replies.at(-1)!.match.setup]) expect(canonicalJson(await whole(kept))).toBe(canonicalJson(launch));
    const [theirTired, bp] = tired.find(([id]) => hidden.has(id))!, without = Object.fromEntries(tired.filter(([id]) => id !== theirTired));
    expect(await whole({ ...launch, startingTiredness: without })).toBeNull();
    expect(await whole({ ...launch, startingTiredness: { ...without, [theirTired]: bp - 1 } })).toBeNull();
    expect(await whole({ ...launch, moment: { ...launch.moment, planned: null } })).toBeNull();
    expect(await whole(null)).toBeNull();
    // A link left by an earlier "Play match" may name another eleven of the player's: the copy's own side stands, theirs comes from what was sent.
    const swapped = { ...page, startingTiredness: {} };
    expect((await fullLaunch(swapped, launch.rosterPack, launch) as LaunchV8).startingTiredness).toEqual({ [theirTired]: bp });
  });
  it("no reply tells the other side's tiredness, effort, speeds or orders, or a moment before it happens", () => {
    const secrets = { hidden, planned: launch.moment.planned };
    expect(replies.flatMap(({ reply }) => v27Leaks(reply.view!, secrets))).toEqual([]);
    for (const { reply } of replies) expect(keyPaths(reply, new Set([...SECRET_KEYS, "startingTiredness", "planned"]))).toEqual([]);
    // The moment is told once it has happened, and the last reply, when the match is over, holds the true figures.
    expect(replies.some(({ reply }) => reply.view!.phase !== "COMPLETE" && reply.view!.moment?.id === launch.moment.planned!.id)).toBe(true);
    expect(replies.at(-1)!.reply.view!.fatigueBp).toEqual(replies.at(-1)!.match.core.fatigueBp);
  });

  it("the check finds each of them in the match's own figures", () => {
    const during = replies.find(({ reply: { view } }) => view!.phase === "READY" && view!.duel?.bowler && hidden.has(view!.duel.bowler.playerId) && view!.duel.balls.length > 0)!;
    const view = during.reply.view!, secrets = { hidden, planned: launch.moment.planned }, on = view.duel!.bowler!, core = during.match.core;
    const finds = (change: object, what: RegExp) => expect(v27Leaks({ ...view, ...change }, secrets).join("; ")).toMatch(what);
    finds({ fatigueBp: core.fatigueBp }, /^tiredness /);
    finds({ bowlingPlan: { ...view.bowlingPlan!, effort: "MAXIMUM" } }, /^bowling plan /);
    finds({ duel: { ...view.duel!, bowler: { ...on, stamina: 70 } } }, /^stamina /);
    finds({ duel: { ...view.duel!, bowler: { ...on, usual: 1300 } } }, /^speed /);
    finds({ duel: { ...view.duel!, balls: view.duel!.balls.map((b) => ({ ...b, effort: "NORMAL" as const })) } }, /^effort of ball /);
    // The moment, in the last view before it happened.
    const at = replies.findIndex(({ reply }) => reply.view!.moment), early = replies[at - 1]!.reply.view!, moment = replies[at]!.reply.view!.moment!;
    expect(v27Leaks(early, secrets)).toEqual([]);
    expect(v27Leaks({ ...early, moment }, secrets).join("; ")).toMatch(/^moment kangaroo after \d+ balls$/);
    expect(v27Leaks({ ...early, commentary: [{ text: moment.report }] } as never, secrets)).toEqual(["moment kangaroo in words"]);
    finds({ startingTiredness: launch.startingTiredness }, /^field startingTiredness$/);
  });

  it("a ball their bowlers bowled is explained only when the match is over; one of the player's own bowlers' at once", () => {
    const deliveries = replies.at(-1)!.match.events.filter((e) => e.type === "DELIVERY_RECORDED");
    const byThem = (e: (typeof deliveries)[number]) => hidden.has((e.payload as unknown as { event: { bowlerId: string } }).event.bowlerId);
    const late = replies.filter(({ match }) => match.core.phase !== "COMPLETE").at(-1)!.match;
    const known = deliveries.filter((e) => late.events.some((x) => x.sequence === e.sequence));
    expect([known.some(byThem), known.every(byThem)]).toEqual([true, false]);
    for (const e of known) expect(explanationHeldBack(late, e.sequence, theirs), String(e.sequence)).toBe(byThem(e));
    for (const e of deliveries) expect(explanationHeldBack(replies.at(-1)!.match, e.sequence, theirs)).toBe(false);
  });
});
