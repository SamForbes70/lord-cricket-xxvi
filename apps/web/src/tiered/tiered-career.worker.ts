import worldUrl from "../../../../packages/data/worlds/fictional-tiers-24-01.json?url";
import worldManifest from "../../../../packages/data/worlds/fictional-tiers-24-01.manifest.json" with { type: "json" };
import nationsText from "../../../../packages/data/worlds/fictional-nations-08-01.json?raw";
import nameLayerUrl from "../../../../packages/data/worlds/australian-domestic-names-24-01.json?url";
import nameLayerV2Url from "../../../../packages/data/worlds/australian-indian-names-24-02.json?url";
import nameLayerV3Url from "../../../../packages/data/worlds/australian-indian-names-24-03.json?url";
import abilitiesUrl from "../../../../packages/data/worlds/namesake-abilities-24-01.json?url";
import realNationsUrl from "../../../../packages/data/worlds/real-nations-08-01.json?url";
import { IndexedDbTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type RenewalsView, type TieredClubChoice, type TieredOrderView, type TieredProgress, type TieredRuntime, type TieredView, type TieredWorldChoice } from "./tiered-runtime.js";
import type { TieredUserOrder } from "@lcxxvi/simulation/tiered";
import type { TieredRenewalDecision } from "@lcxxvi/contracts/tiered";
import type { HistoryRowView, PlayerProfileView, ReplayView } from "./tiered-views.js";
import type { ShownInspection } from "../match/scouted-inspection.js";
import type { AuctionRoomView } from "./tiered-auction.js";
import { pageLaunch } from "../match/tiered-launch.js";
import { errorText } from "./tiered-problem.js";
import { spacedProgress } from "./spaced-progress.js";

/**
 * Plan step 5, stage 4A: the three-tier career's worker. The simulation, the save store and the streamed export and
 * import run here, off the page's main thread (the owner's item 30). The worker's name is the tab's writer owner, as
 * for the match worker, so a second tab cannot write the same career. Stage 7A.0 (owner decision 62): the export and
 * import code is a separate chunk (`@lcxxvi/persistence/tiered-portable`) that tiered-runtime.ts loads with `import()`,
 * so this worker fetches it only when the player first exports or imports.
 */
export type TieredWorkerRequest =
  | { id: number; type: "OPEN" }
  /** Opens another saved three-tier career, which becomes the one Continue resumes. */
  | { id: number; type: "OPEN_SAVE"; saveId: string }
  /** Continues the open career, whose newest save is damaged, from its earlier save in a new copy. */
  | { id: number; type: "RECOVER" }
  /** Whether the open career is the copy recovered from that one (the answer is `applied`). */
  | { id: number; type: "COPIED_FROM"; saveId: string }
  /** With `names` "DEFAULT", a career shown with the second name layer and with the six star players (owner items 242 to 248 and 272). */
  /** Stage E2b: every new career is world state V19 (from stage 9B, V20); with `editSetId`, from that saved three-tier player edit set. */
  | { id: number; type: "CREATE"; teamId: string; names?: "DEFAULT"; editSetId?: string }
  /** The new-career choice with the name layer's names (the layer is fetched the first time it is asked for). */
  | { id: number; type: "LAYER_CLUBS" }
  /** Stage E2b: the saved three-tier player edit sets a new career can start from. */
  | { id: number; type: "WORLD_CHOICES" }
  /** Stage E2b: the new-career club choice from an edit set (its names, and the layer's when asked). */
  | { id: number; type: "WORLD_CLUBS"; editSetId: string; names?: "DEFAULT" }
  | { id: number; type: "ADVANCE" }
  /** The open career, or with `saveId` that saved one, which is not opened (a backup before it is abandoned). */
  | { id: number; type: "EXPORT"; saveId?: string }
  | { id: number; type: "IMPORT"; file: Blob }
  | { id: number; type: "PLAYER"; playerId: string }
  | { id: number; type: "HISTORY" }
  /** Item 294, phase 2: the Hall of Fame, worked out from the career's own records; nothing is saved. */
  | { id: number; type: "HALL" }
  /** Stage 7B: the full launch (with the roster pack) is posted into the port in `ports`, which the page passes on unread. */
  | { id: number; type: "PREPARE"; playerIds: string[]; order?: TieredUserOrder; ports: MessagePort[] }
  /** Items 230 to 239: the batting order, keeper and captain the picked XI starts from (the answer is `order`). */
  | { id: number; type: "ORDER"; playerIds: string[] }
  /**
   * Stage 7B: the finished match's session (every player's true skills) comes through the port in `ports`, from the
   * match worker that rebuilt it; the page never holds it. A session in the message is still taken (unit tests).
   */
  | { id: number; type: "APPLY"; launch: { saveId: string; fixtureId: string }; session?: unknown; ports?: MessagePort[] }
  | { id: number; type: "REPLAY"; fixtureId: string }
  | { id: number; type: "WHY"; fixtureId: string; sequence: number }
  | { id: number; type: "SCOUTING"; level: string }
  | { id: number; type: "ADD_SCOUTING" }
  /** Step 6 (owner decision 78): the one-way upgrade of a V11 career to the pre-season auction, at a season opening. */
  | { id: number; type: "ADD_AUCTION" }
  | { id: number; type: "TARGETS"; playerIds: string[] }
  | { id: number; type: "ADD_TARGETS" }
  /** Step 6: the auction room as it stands (no decision), or after a bid (B) or a drop-out (D; the clock running out sends D). */
  | { id: number; type: "AUCTION"; decision: "B" | "D" | null }
  /** Stage 7F: the renewal screen as it stands (no change), or the user's choices (saved; final with `confirm`). */
  | { id: number; type: "RENEWALS"; change: { decisions: TieredRenewalDecision[]; confirm: boolean } | null }
  /** Stage 7F (item 113): the one-way upgrade of a V13 career to the renewal screen, at a season opening. */
  | { id: number; type: "ADD_RENEWALS" }
  /** Stage 8A (item 135): the one-way upgrade of a V14 career to morale, at a season opening. */
  | { id: number; type: "ADD_MORALE" }
  | { id: number; type: "ADD_TRAITS" }
  /** Stage 8C (item 173, Q10): the one-way upgrade of a V17 career to press conferences, at a season opening. */
  | { id: number; type: "ADD_PRESS" }
  /** Stage 9B (item 206, Q9): the one-way upgrade of a V18 or V19 career to wash-outs, at a season opening. */
  | { id: number; type: "ADD_WEATHER" }
  /** Owner item 239: the one-way upgrade of a V20 career to the remembered batting order, at a season opening. */
  | { id: number; type: "ADD_ORDER" }
  /** Stage 8C: the answers to the club's open press conference (one per question, 0 to 2), or null for the assistant's. */
  | { id: number; type: "PRESS"; answers: number[] | null }
  /** Stage 8A (item 130): names the club's captain, at a season opening. */
  | { id: number; type: "CAPTAIN"; playerId: string };
export type TieredWorkerDone = {
  id: number; kind: "DONE"; view: TieredView | null; clubs?: TieredClubChoice[]; worlds?: TieredWorldChoice[]; file?: { fileName: string; bytes: Uint8Array }; error: string | null;
  player?: PlayerProfileView; history?: HistoryRowView[]; hall?: import("./tiered-hall.js").TieredHallView; applied?: boolean;
  /** Stage 7B: with PREPARE, the page's copy of the launch (no roster pack), and the sending end of the page's port. */
  launch?: Record<string, unknown>; port?: MessagePort;
  order?: TieredOrderView;
  /** With `launch`: the computer's order for the XI, and the remembered one when it was filled in. */
  orders?: { suggested: string[]; remembered: string[] | null };
  /** Stage 9B: the answer to PREPARE when the fixture is washed out: its result line. The day is saved and in `view`. */
  abandoned?: string;
  replay?: ReplayView;
  /** Stage 7A: with `launch`, the user's club's range text for the other eleven (never a true rating). */
  scouted?: Record<string, string>;
  /** The name layer: with `launch`, the names the match screen shows instead of the fictional ones (null without it). */
  displayNames?: import("./display-names.js").DisplayNames | null;
  /** Stage 7A: the answer to WHY, with the ratings of players outside the user's squad removed. */
  inspection?: ShownInspection;
  /** Step 6: the auction room (ranges as text for the user's club only; no true rating). */
  room?: AuctionRoomView;
  /** Stage 7F: the renewal screen (the user's own club's expiring players only). */
  renewals?: RenewalsView;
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
    nameLayerBytes: async (id) => {
      const layerResponse = await fetch(id === "australian-indian-names-24-03" ? nameLayerV3Url : id === "australian-indian-names-24-02" ? nameLayerV2Url : nameLayerUrl);
      if (!layerResponse.ok) throw new Error("The names of real clubs and players could not be loaded.");
      return new Uint8Array(await layerResponse.arrayBuffer());
    },
    realNationBytes: async () => {
      const nationsResponse = await fetch(realNationsUrl);
      if (!nationsResponse.ok) throw new Error("The nations could not be loaded.");
      return new Uint8Array(await nationsResponse.arrayBuffer());
    },
    abilitiesBytes: async () => {
      const abilitiesResponse = await fetch(abilitiesUrl);
      if (!abilitiesResponse.ok) throw new Error("The players' abilities could not be loaded.");
      return new Uint8Array(await abilitiesResponse.arrayBuffer());
    },
    // Stage E2b: the player editor's saved sets, read from the game's database when a new career is being chosen.
    editSets: async () => {
      const { PlayerEditSetStore } = await import("@lcxxvi/persistence");
      return (await new PlayerEditSetStore().list()).sets;
    },
  });
  return runtime;
}

// One command at a time, in the order sent.
let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<TieredWorkerRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    const { id, type } = request;
    const progress = (p: TieredProgress | { done: number; total: number }) => post({ id, kind: "PROGRESS", progress: p });
    const done = (reply: Partial<TieredWorkerDone>, transfer?: Transferable[]) => post({ id, kind: "DONE", view: null, error: null, ...reply }, transfer);
    const fileProgress = spacedProgress((done, total) => progress({ done, total }));
    try {
      const rt = await getRuntime();
      if (type === "OPEN") {
        const clubs = rt.clubs();
        // With the clubs even when the career last open cannot be read: the page can still open or start another.
        await rt.current().then((view) => done({ view, clubs }), (error: unknown) => done({ clubs, error: errorText(error) }));
      } else if (type === "OPEN_SAVE") done({ view: await rt.openCareer(request.saveId) });
      else if (type === "CREATE") done({ view: await rt.create(request.teamId, request.names, request.editSetId) });
      else if (type === "LAYER_CLUBS") done({ clubs: await rt.layerClubs() });
      else if (type === "COPIED_FROM") done({ applied: await rt.copiedFrom(request.saveId) });
      else if (type === "RECOVER") done({ view: await rt.recoverCopy(fileProgress) });
      else if (type === "WORLD_CHOICES") done({ worlds: await rt.worldChoices() });
      else if (type === "WORLD_CLUBS") done({ clubs: await rt.worldClubs(request.editSetId, request.names) });
      else if (type === "ADVANCE") done({ view: await rt.advance(progress) });
      else if (type === "EXPORT") {
        const file = await rt.exportCareer(fileProgress, request.saveId);
        done({ view: request.saveId ? null : await rt.current(), file }, [file.bytes.buffer]);
      } else if (type === "PLAYER") done({ player: await rt.player(request.playerId, fileProgress) });
      else if (type === "HISTORY") done({ history: await rt.history(fileProgress) });
      else if (type === "HALL") done({ hall: await rt.hall(fileProgress) });
      else if (type === "PREPARE") {
        // Stage 7B: the full launch goes into the page's port, and the port goes back to the page (Firefox drops a
        // message still queued from a port whose worker has ended); the page gets its copy without the roster pack.
        const prepared = await rt.prepareMatch(request.playerIds, progress, request.order);
        if ("abandoned" in prepared) return done(prepared);
        const { launch, scouted, displayNames, orders } = prepared;
        const port = request.ports![0]!;
        port.postMessage(launch);
        done({ launch: await pageLaunch(launch), scouted, displayNames, orders, port }, [port]);
      } else if (type === "ORDER") done({ order: await rt.suggestOrder(request.playerIds) });
      else if (type === "APPLY") {
        const port = request.ports?.[0];
        const session = port ? await new Promise((resolve) => { port.onmessage = (e) => resolve(e.data); }) : request.session;
        done(await rt.applyMatch(request.launch, session, progress));
      } else if (type === "SCOUTING") done({ view: await rt.setScouting(request.level) });
      else if (type === "ADD_SCOUTING") done({ view: await rt.addScouting() });
      else if (type === "ADD_AUCTION") done({ view: await rt.addAuction() });
      else if (type === "TARGETS") done({ view: await rt.setTargets(request.playerIds) });
      else if (type === "ADD_TARGETS") done({ view: await rt.addTargets() });
      else if (type === "REPLAY") done({ replay: await rt.replay(request.fixtureId) });
      else if (type === "AUCTION") done(await rt.auction(request.decision));
      else if (type === "RENEWALS") done(await rt.renewals(request.change));
      else if (type === "ADD_RENEWALS") done({ view: await rt.addRenewals() });
      else if (type === "ADD_MORALE") done({ view: await rt.addMorale() });
      else if (type === "ADD_TRAITS") done({ view: await rt.addTraits() });
      else if (type === "ADD_PRESS") done({ view: await rt.addPress() });
      else if (type === "ADD_WEATHER") done({ view: await rt.addWeather() });
      else if (type === "ADD_ORDER") done({ view: await rt.addOrder() });
      else if (type === "PRESS") done({ view: await rt.answerPress(request.answers) });
      else if (type === "CAPTAIN") done({ view: await rt.nameCaptain(request.playerId) });
      else if (type === "WHY") done({ inspection: await rt.why(request.fixtureId, request.sequence) });
      else done({ view: await rt.importCareer(request.file, fileProgress) });
    } catch (error) {
      done({ error: errorText(error) });
    }
  });
};
