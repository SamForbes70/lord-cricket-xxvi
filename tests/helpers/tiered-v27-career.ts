/**
 * World state V27 careers for tests (ADR 054). The game does not start one yet, so a test makes one here, exports it as the game
 * would, and imports the file as a player would. Nothing in the app knows about this file.
 */
import { readFileSync } from "node:fs";
import { emptyDirectiveJournalV5, type MatchMomentSetup, type StagedRosterPack, type T20Command } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION } from "@lcxxvi/contracts/tiered";
import type { T20CommandV6 } from "@lcxxvi/contracts/t20-review";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { createPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { buildLifecycleRosterPack, fixtureAutopilotStep, type T20Session } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { CAREER_LAUNCH_V8_TIERED_REVIEWS, CareerFixtureLaunchSchema, type CareerFixtureLaunch } from "../../apps/web/src/match/protocol.js";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { tieredCareer } from "./tiered-t20-06.js";

export const AT = "2027-03-01T00:00:00.000Z";
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const realSetTimeout = globalThis.setTimeout;
export const turn = () => new Promise<void>((resolve) => { realSetTimeout(resolve, 0); });
export type LaunchV8 = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V8_TIERED_REVIEWS }>;

/** The export file (V28) of a new V27 career. */
export async function v27CareerFile({ seed, controlledTeamId = "team-17", names = false }: Readonly<{ seed: string; controlledTeamId?: string; names?: boolean }>): Promise<Uint8Array> {
  const state = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names, seed, controlledTeamId }), repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "owner", 1_000);
  await repo.commit({
    saveId: "s", kind: "AUTO", title: "Reviews career", ownerId: "owner", updatedAt: AT, expectedRevision: null, state, now: 1_000,
    rosterPacks: [buildLifecycleRosterPack(state.lifecycle.activeWorld, "world-t20-06", state.currentSeasonNumber, 0)],
  } as never);
  return exportPortableCurrentStreamed(repo, "s", AT);
}
let made = 0;
/** The career worker's runtime on a store in memory. */
export function runtimeOn(store = new MemoryTieredWorldStore()) {
  return { store, runtime: createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), store, ownerId: "owner-v27", now: () => 1_000, isoNow: () => AT, newId: () => `v27career${(made += 1)}`, turn,
  }) };
}
type Runtime = ReturnType<typeof runtimeOn>["runtime"];
/** The launch of the club's next match, as the match worker gets it. */
export async function nextLaunch(runtime: Runtime, eleven: readonly string[]): Promise<LaunchV8> {
  const prepared = await runtime.prepareMatch(eleven);
  if (!("launch" in prepared)) throw new Error("the fixture was washed out: choose another seed");
  return CareerFixtureLaunchSchema.parse(prepared.launch) as LaunchV8;
}

/** Three-tier careers whose own match after `played` others has a planned moment, against bowlers who start it tired. Found by trying seeds in order. */
export const LATER_MATCH = { seed: "lcxxvi-close-leaks-73", played: 3 } as const;
/** A career played on by the computer to the club's match after `played` others: its export, and that match's launch with the suggested eleven. */
export async function v27LaterFile({ seed, played }: Readonly<{ seed: string; played: number }>): Promise<{ file: Uint8Array; launch: LaunchV8 }> {
  const { runtime } = runtimeOn();
  let view = await runtime.importCareer(await v27CareerFile({ seed }), () => undefined);
  while (view.table.find((r) => r.isUser)!.played < played) view = await runtime.advance(() => undefined);
  return { file: (await runtime.exportCareer(() => undefined)).bytes, launch: await nextLaunch(runtime, view.userMatch!.suggested) };
}

export const startLaunch = (l: LaunchV8, moment: MatchMomentSetup = l.moment): RosterT20SessionV4 => createRosterT20ReviewSession(l.rosterPack, {
  setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: l.modelId, gameId: l.matchGameId, matchId: l.matchId, seed: l.matchSeed, format: "T20", selection: { groundId: l.groundId, teams: l.selections }, moment, startingTiredness: l.startingTiredness,
});
export type PlayLaunch = Readonly<{
  /** Stops before the next command. */
  until?: (s: RosterT20SessionV4) => boolean;
  /** The player's club: its commands are signed as the player's. */
  user?: string;
  /** What the player's club answers when it is asked; the computer's review captain otherwise. */
  choose?: (s: RosterT20SessionV4) => boolean;
}>;
/** Plays on with captain V9 on both sides, one ball at a time, as the match screen does. */
export function playLaunch(from: RosterT20SessionV4, { until = () => false, user, choose }: PlayLaunch = {}): RosterT20SessionV4 {
  let s = from;
  while (s.core.phase !== "COMPLETE" && !until(s)) {
    if (s.revision > 4000) throw new Error("no progress");
    const appeal = s.core.reviews.pending, by = (team: string) => `${team === user ? "USER" : "AI"}:${team}`, id = { commandId: `ui-${s.revision + 100}`, expectedRevision: s.revision };
    if (appeal) {
      const team = appeal.reviewTeamId, review = team === user && choose ? choose(s) : captainReviews(rosterT20ReviewNoteFor(s)!);
      s = executeRosterT20ReviewCommand(s, { ...id, actorId: by(team), kind: "REVIEW_DECISION", payload: { teamId: team, review } } satisfies T20CommandV6).session;
      continue;
    }
    const match = rosterT20ReviewMatchAsV5(s) as T20Session;
    const asked = s.setup.teams.reduce<T20Command | null>((had, t) => had ?? proposeOpponentT20Command(match, t.teamId, undefined, false, false, { version: "V9" }), null)
      ?? (s.core.phase === "READY" ? { ...id, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } as T20Command : fixtureAutopilotStep(match));
    s = executeRosterT20ReviewCommand(s, { ...asked, ...id, actorId: user && asked.actorId === `AI:${user}` ? by(user) : asked.actorId }).session;
  }
  return s;
}
/** The pins and the export file (LC_ARCHIVE_V22_ROSTER_T20_REVIEWS) of a match, as the match worker writes one. */
export function v22Of(s: RosterT20SessionV4) {
  const v = s.setup.versions, pins = { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
  const summary: SaveSummary = { saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Own match", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name,
    phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE" };
  return { pins, file: (pack: StagedRosterPack) => createPortableArchive(s as never, summary, pins as never, AT, null, pack, null, null, emptyDirectiveJournalV5()) };
}
