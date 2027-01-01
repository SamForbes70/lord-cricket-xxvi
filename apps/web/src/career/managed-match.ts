import worldText from "../../../../packages/data/worlds/fictional-eight-01.json?raw";
import type { T20TeamSelection } from "@lcxxvi/contracts";
import worldManifest from "../../../../packages/data/worlds/fictional-eight-01.manifest.json" with { type: "json" };
import {
  IndexedDbPersistentWorldRepository,
  IndexedDbSaveRepository,
  ManagedBindingError,
  createManagedMatchBindings,
  type ManagedBinding,
  type ManagedMatchBindings,
} from "@lcxxvi/persistence";
import { CareerFixtureLaunchSchema, UI_VERSION, type CareerFixtureLaunch, type Response } from "../match/protocol.js";
import { regenerateManagedResult, type RegeneratedManagedResult } from "../match/managed-result.js";
import { forgetSettledMatch } from "./match-handoff.js";
import { holdLaunchPort } from "../match/launch-port.js";
import { isFullTieredLaunch } from "../match/tiered-launch.js";
import { noteOwnOrder } from "../match/own-order.js";
import { noteRecentScores, type RecentScores } from "../match/recent-scores.js";
import { TIERED_SCOUTED_KEY } from "../match/scouted-inspection.js";
import { writeMatchDisplayNames, type DisplayNames } from "../tiered/display-names.js";

const worldBytes = new TextEncoder().encode(worldText);

export const managedBindings: ManagedMatchBindings = createManagedMatchBindings(() => new Date().toISOString());
const matchRepository = new IndexedDbSaveRepository();
const careerRows = new IndexedDbPersistentWorldRepository();
/** Whether any career, readable or not, is stored under this id. */
export const careerIsStored = async (saveId: string) => (await careerRows.recordTypeOf(saveId)) !== null;

export function launchKind(launch: CareerFixtureLaunch): "STANDARD" | "ROSTER" {
  return launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" ? "ROSTER" : "STANDARD";
}

/**
 * Writes the durable binding before the match is launched and returns the launch to use.
 * If the fixture already has a pending binding (for example after a closed tab), the stored launch is
 * returned so the same match is resumed rather than a second, different one being started.
 */
export async function recordManagedLaunch(rawLaunch: unknown): Promise<CareerFixtureLaunch> {
  const parsed = CareerFixtureLaunchSchema.parse(rawLaunch);
  // Another tab may have abandoned the career: no link is made to one that is gone.
  if (!(await careerIsStored(parsed.saveId))) throw new Error("This career is no longer saved in this browser.");
  const { bindings: existingBindings } = await managedBindings.list();
  const existing = existingBindings.find(
    (b) => b.careerSaveId === parsed.saveId && b.fixtureId === parsed.fixtureId && b.status !== "APPLIED",
  );
  if (existing?.status === "PENDING") return CareerFixtureLaunchSchema.parse(existing.launch);
  const launch = existing ? { ...parsed, matchGameId: existing.matchGameId } : parsed;
  const input = {
    careerKind: launchKind(launch),
    careerSaveId: launch.saveId,
    matchGameId: launch.matchGameId,
    matchId: launch.matchId,
    fixtureId: launch.fixtureId,
    seasonId: launch.seasonId,
    scheduleSha256: launch.scheduleSha256,
    careerStateSha256: launch.careerStateSha256,
    launch,
  };
  try {
    return CareerFixtureLaunchSchema.parse((await managedBindings.create(input)).launch);
  } catch (error) {
    if (error instanceof ManagedBindingError && error.code === "BINDING_CONFLICT") {
      const stored = await managedBindings.get(launch.matchGameId);
      if (stored?.status === "PENDING" && stored.careerSaveId === launch.saveId) return CareerFixtureLaunchSchema.parse(stored.launch);
    }
    throw error;
  }
}

/** The durable match for a binding: a completed or active recovered copy first, then the managed autosave. */
async function loadMatchFor(binding: ManagedBinding) {
  const direct = `auto:${binding.matchGameId}`;
  const saves = await matchRepository.list();
  const candidates = [
    ...saves.filter((save) => save.saveId.startsWith("recovered-") && save.matchGameId === binding.matchGameId && save.completed),
    ...saves.filter((save) => save.saveId.startsWith("recovered-") && save.matchGameId === binding.matchGameId && !save.completed),
    ...saves.filter((save) => save.saveId === direct),
  ];
  for (const candidate of candidates) {
    try {
      const loaded = await matchRepository.load(candidate.saveId);
      if (loaded) return loaded;
    } catch {
      /* a damaged candidate is skipped; the next candidate or the pending state stands */
    }
  }
  return null;
}

export type ManagedSettlement = {
  applied: string[];
  abandoned: string[];
  /** Pending bindings whose match is still in progress or missing. */
  pending: ManagedBinding[];
  errors: string[];
};

export type ManagedApply = (input: { binding: ManagedBinding; launch: CareerFixtureLaunch; result: Extract<RegeneratedManagedResult, { complete: true }> }) => Promise<void>;

/**
 * Applies every pending binding of one career whose match is complete, then marks it applied.
 * The apply callback must be idempotent (an identical completion is a no-op, a conflicting one throws).
 * A binding is cleared only after the career commit succeeded. Errors keep the binding and the match.
 */
export async function settleManagedMatches(options: {
  careerSaveId: string;
  careerKind: "STANDARD" | "ROSTER";
  isFixtureCompleted: (fixtureId: string) => boolean;
  apply: ManagedApply;
}): Promise<ManagedSettlement> {
  const outcome: ManagedSettlement = { applied: [], abandoned: [], pending: [], errors: [] };
  const { bindings, damaged } = await managedBindings.pendingForCareer(options.careerSaveId);
  for (const key of damaged) outcome.errors.push(`A saved career match link (${key}) is damaged. It was kept and not used.`);
  for (const binding of bindings.filter((b) => b.careerKind === options.careerKind)) {
    try {
      const parsed = CareerFixtureLaunchSchema.safeParse(binding.launch);
      if (!parsed.success) throw new Error(`The career link for ${binding.fixtureId} is not a valid launch. It was kept and not used.`);
      const loaded = await loadMatchFor(binding);
      const result = loaded ? regenerateManagedResult(loaded, parsed.data, worldBytes, worldManifest) : { complete: false as const };
      if (result.complete) {
        await options.apply({ binding, launch: parsed.data, result });
        await managedBindings.resolve(binding.matchGameId, "APPLIED", "RESULT_APPLIED");
        outcome.applied.push(binding.fixtureId);
      } else if (options.isFixtureCompleted(binding.fixtureId)) {
        await managedBindings.resolve(binding.matchGameId, "ABANDONED", "FIXTURE_COMPLETED_ELSEWHERE");
        outcome.abandoned.push(binding.fixtureId);
      } else outcome.pending.push(binding);
    } catch (error) {
      outcome.errors.push(error instanceof Error ? error.message : `The match for ${binding.fixtureId} could not be applied.`);
      outcome.pending.push(binding);
    }
  }
  return outcome;
}

/**
 * Stage 4C, stage 7B: records a three-tier fixture's page copy (no roster pack) as the durable binding, keeps it and the
 * club's ranges for the other eleven (stage 7A, shown by the match screen's "Why?") in session storage, and holds the
 * port with the full launch for the match screen to hand, unread, to the match worker.
 */
export async function launchTieredMatch(rawLaunch: unknown, ports: [MessagePort, MessagePort], scouted: Record<string, string> | undefined, displayNames?: DisplayNames | null, orders?: { suggested: readonly string[]; remembered: readonly string[] | null }, recent?: Record<string, RecentScores>): Promise<void> {
  const fresh = CareerFixtureLaunchSchema.parse(rawLaunch);
  const recorded = await recordManagedLaunch(fresh);
  // A binding an earlier build left pending holds the full launch (V6): the page keeps only the new copy, on its game.
  const launch = isFullTieredLaunch(recorded) ? { ...fresh, matchGameId: recorded.matchGameId } : recorded;
  holdLaunchPort(...ports);
  sessionStorage.setItem("lcxxvi-career-match-launch", JSON.stringify(launch));
  try { sessionStorage.setItem(TIERED_SCOUTED_KEY, JSON.stringify({ matchGameId: launch.matchGameId, ratings: scouted ?? {} })); } catch { /* the screen then says they are not known */ }
  noteRecentScores(launch.matchGameId, recent ?? {});
  // Item 232: a match resumed keeps the order it started with, so that is the one compared with the suggestion.
  const orderOf = (l: CareerFixtureLaunch) => l.selections.find((s) => s.teamId === l.managedTeamId)?.playerIds ?? [];
  noteOwnOrder(launch.matchGameId, orderOf(launch), orders?.suggested ?? orderOf(fresh), orders?.remembered);
  // The name layer: the names the match screen shows for a V16 career's match (none for any other match).
  writeMatchDisplayNames(launch.matchGameId, displayNames);
}

/** Stage 9B: whether a match already started for this fixture still waits for its result (only the page can see the link). */
export async function tieredMatchWaiting(careerSaveId: string, fixtureId: string | undefined): Promise<boolean> {
  return (await managedBindings.pendingForCareer(careerSaveId)).bindings.some((b) => b.fixtureId === fixtureId);
}

/**
 * The user's eleven in the match already started for this fixture, or null when none was. "Play match" goes on with that
 * match, whatever is picked: a match waiting for its result, or one abandoned whose saved game is still here.
 */
export async function startedEleven(careerSaveId: string, fixtureId: string): Promise<T20TeamSelection | null> {
  const link = (await managedBindings.list()).bindings.find((b) => b.careerSaveId === careerSaveId && b.fixtureId === fixtureId && b.status !== "APPLIED");
  if (!link || (link.status === "ABANDONED" && !(await matchRepository.list()).some((save) => save.matchGameId === link.matchGameId))) return null;
  const launch = CareerFixtureLaunchSchema.safeParse(link.launch).data;
  return launch?.selections.find((s) => s.teamId === launch.managedTeamId) ?? null;
}

let settleSerial = 0;
/** Stage 7B: one request to a match worker started to settle three-tier matches, with its port. */
function askSettler(worker: Worker, request: Record<string, unknown>, port: MessagePort): Promise<Response> {
  const requestId = `ui-${++settleSerial}`;
  return new Promise((resolve) => {
    worker.onmessage = (event: MessageEvent<Response>) => { if (event.data?.requestId === requestId) resolve(event.data); };
    worker.onerror = () => resolve({ error: "The finished match could not be read." } as Response);
    worker.postMessage({ version: UI_VERSION, requestId, expectedRevision: 0, ...request }, [port]);
  });
}

/**
 * Plan step 5, stage 4C: settles a three-tier career's pending matches. A finished match is handed to `apply`, which
 * answers whether the career took it (false: the fixture was already played, so the match is set aside). An unfinished
 * match is kept for "Play match" to resume while its fixture is still the one to play, and set aside once it is not.
 * Returns the problems, in plain words; a binding that fails stays pending.
 *
 * Stage 7B (item 65, place 3): the page no longer loads the match or its session. A match worker started for the
 * purpose rebuilds each finished match from its save and sends the completed session through a port straight to the
 * career worker (`apply` passes the other end of the port with its APPLY).
 *
 * `adding` is called first when a finished match is waiting, for the page to say so: reading it can take many seconds.
 * The page's own copy of the match goes only once its link is settled here, or was before (`forgetSettledMatch`).
 */
export async function settleTieredMatches(
  careerSaveId: string, playableFixtureId: string | null, apply: (launch: { saveId: string; fixtureId: string }, ports: MessagePort[]) => Promise<boolean>, adding: () => void,
): Promise<string[]> {
  const errors: string[] = [];
  const { bindings } = await managedBindings.pendingForCareer(careerSaveId);
  if (bindings.length === 0) {
    await forgetSettledMatch(managedBindings, sessionStorage);
    return errors;
  }
  const finished = new Set((await matchRepository.list().catch(() => [])).filter((save) => save.completed).map((save) => save.matchGameId));
  if (bindings.some((b) => finished.has(b.matchGameId))) adding();
  const settler = new Worker(new URL("../match/match.worker.ts", import.meta.url), { type: "module", name: "tiered-settle" });
  try {
    for (const binding of bindings) {
      try {
        const { port1, port2 } = new MessageChannel();
        const answer = await askSettler(settler, { type: "TIERED_SETTLE", matchGameId: binding.matchGameId, careerSaveId }, port1);
        if (answer.error) throw new Error(answer.error);
        const applied = answer.tieredSettle?.complete ? await apply({ saveId: careerSaveId, fixtureId: binding.fixtureId }, [port2])
          : binding.fixtureId === playableFixtureId ? null : false;
        if (applied !== null) await managedBindings.resolve(binding.matchGameId, applied ? "APPLIED" : "ABANDONED", applied ? "RESULT_APPLIED" : "FIXTURE_COMPLETED_ELSEWHERE");
      } catch (error) {
        errors.push(error instanceof Error ? error.message : `The match for ${binding.fixtureId} could not be applied.`);
      }
    }
  } finally {
    settler.terminate();
  }
  await forgetSettledMatch(managedBindings, sessionStorage);
  return errors;
}
