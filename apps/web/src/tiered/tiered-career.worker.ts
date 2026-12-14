import worldUrl from "../../../../packages/data/worlds/fictional-tiers-24-01.json?url";
import worldManifest from "../../../../packages/data/worlds/fictional-tiers-24-01.manifest.json" with { type: "json" };
import nationsText from "../../../../packages/data/worlds/fictional-nations-08-01.json?raw";
import { IndexedDbTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type TieredClubChoice, type TieredProgress, type TieredRuntime, type TieredView } from "./tiered-runtime.js";
import type { HistoryRowView, PlayerProfileView, ReplayView } from "./tiered-views.js";
import type { ShownInspection } from "../match/scouted-inspection.js";
import type { AuctionRoomView } from "./tiered-auction.js";

/**
 * Plan step 5, stage 4A: the three-tier career's worker. The simulation, the save store and the streamed export and
 * import run here, off the page's main thread (the owner's item 30). The worker's name is the tab's writer owner, as
 * for the match worker, so a second tab cannot write the same career. Stage 7A.0 (owner decision 62): the export and
 * import code is a separate chunk (`@lcxxvi/persistence/tiered-portable`) that tiered-runtime.ts loads with `import()`,
 * so this worker fetches it only when the player first exports or imports.
 */
export type TieredWorkerRequest =
  | { id: number; type: "OPEN" }
  | { id: number; type: "CREATE"; teamId: string }
  | { id: number; type: "ADVANCE" }
  | { id: number; type: "EXPORT" }
  | { id: number; type: "IMPORT"; file: Blob }
  | { id: number; type: "PLAYER"; playerId: string }
  | { id: number; type: "HISTORY" }
  | { id: number; type: "PREPARE"; playerIds: string[] }
  | { id: number; type: "APPLY"; launch: { saveId: string; fixtureId: string }; session: unknown }
  | { id: number; type: "REPLAY"; fixtureId: string }
  | { id: number; type: "WHY"; fixtureId: string; sequence: number }
  | { id: number; type: "SCOUTING"; level: string }
  | { id: number; type: "ADD_SCOUTING" }
  /** Step 6 (owner decision 78): the one-way upgrade of a V11 career to the pre-season auction, at a season opening. */
  | { id: number; type: "ADD_AUCTION" }
  /** Step 6: the auction room as it stands (no decision), or after a bid (B) or a drop-out (D; the clock running out sends D). */
  | { id: number; type: "AUCTION"; decision: "B" | "D" | null };
export type TieredWorkerDone = {
  id: number; kind: "DONE"; view: TieredView | null; clubs?: TieredClubChoice[]; file?: { fileName: string; bytes: Uint8Array }; error: string | null;
  player?: PlayerProfileView; history?: HistoryRowView[]; launch?: Record<string, unknown>; applied?: boolean;
  replay?: ReplayView;
  /** Stage 7A: with `launch`, the user's club's range text for the other eleven (never a true rating). */
  scouted?: Record<string, string>;
  /** Stage 7A: the answer to WHY, with the ratings of players outside the user's squad removed. */
  inspection?: ShownInspection;
  /** Step 6: the auction room (ranges as text for the user's club only; no true rating). */
  room?: AuctionRoomView;
};
export type TieredWorkerResponse = { id: number; kind: "PROGRESS"; progress: TieredProgress | { done: number; total: number } } | TieredWorkerDone;

const post = (message: TieredWorkerResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);
let runtime: TieredRuntime | null = null;
const realSetTimeout = globalThis.setTimeout;
async function getRuntime(): Promise<TieredRuntime> {
  if (runtime) return runtime;
  const response = await fetch(worldUrl);
  if (!response.ok) throw new Error("The three-tier world could not be loaded.");
  runtime = createTieredRuntime({
    worldBytes: new Uint8Array(await response.arrayBuffer()), manifest: worldManifest, nationBytes: new TextEncoder().encode(nationsText),
    store: new IndexedDbTieredWorldStore(), ownerId: self.name || "tiered-worker",
    now: () => Date.now(), isoNow: () => new Date().toISOString(), newId: () => crypto.randomUUID().replaceAll("-", "").slice(0, 16),
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  return runtime;
}

// One command at a time, in the order sent.
let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<TieredWorkerRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    const progress = (p: TieredProgress | { done: number; total: number }) => post({ id: request.id, kind: "PROGRESS", progress: p });
    try {
      const rt = await getRuntime();
      if (request.type === "OPEN") post({ id: request.id, kind: "DONE", view: await rt.current(), clubs: rt.clubs(), error: null });
      else if (request.type === "CREATE") post({ id: request.id, kind: "DONE", view: await rt.create(request.teamId), error: null });
      else if (request.type === "ADVANCE") post({ id: request.id, kind: "DONE", view: await rt.advance(progress), error: null });
      else if (request.type === "EXPORT") {
        const file = await rt.exportCareer((done, total) => progress({ done, total }));
        post({ id: request.id, kind: "DONE", view: await rt.current(), file, error: null }, [file.bytes.buffer]);
      } else if (request.type === "PLAYER") {
        post({ id: request.id, kind: "DONE", view: null, player: await rt.player(request.playerId, (done, total) => progress({ done, total })), error: null });
      } else if (request.type === "HISTORY") {
        post({ id: request.id, kind: "DONE", view: null, history: await rt.history((done, total) => progress({ done, total })), error: null });
      } else if (request.type === "PREPARE") post({ id: request.id, kind: "DONE", view: null, ...(await rt.prepareMatch(request.playerIds)), error: null });
      else if (request.type === "APPLY") post({ id: request.id, kind: "DONE", ...(await rt.applyMatch(request.launch, request.session, progress)), error: null });
      else if (request.type === "SCOUTING") post({ id: request.id, kind: "DONE", view: await rt.setScouting(request.level), error: null });
      else if (request.type === "ADD_SCOUTING") post({ id: request.id, kind: "DONE", view: await rt.addScouting(), error: null });
      else if (request.type === "ADD_AUCTION") post({ id: request.id, kind: "DONE", view: await rt.addAuction(), error: null });
      else if (request.type === "REPLAY") post({ id: request.id, kind: "DONE", view: null, replay: await rt.replay(request.fixtureId), error: null });
      else if (request.type === "AUCTION") post({ id: request.id, kind: "DONE", ...(await rt.auction(request.decision)), error: null });
      else if (request.type === "WHY") post({ id: request.id, kind: "DONE", view: null, inspection: await rt.why(request.fixtureId, request.sequence), error: null });
      else post({ id: request.id, kind: "DONE", view: await rt.importCareer(request.file, (done, total) => progress({ done, total })), error: null });
    } catch (error) {
      post({ id: request.id, kind: "DONE", view: null, error: error instanceof Error ? error.message : "The three-tier career could not continue." });
    }
  });
};
