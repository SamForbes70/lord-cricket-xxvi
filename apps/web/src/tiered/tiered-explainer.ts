import type { T20Session } from "@lcxxvi/simulation";
import { inspectT20Delivery } from "@lcxxvi/simulation/inspector";
import { hideInspectionRatings, type ShownInspection } from "../match/scouted-inspection.js";

/**
 * Plan step 7, stage 7A (owner item 67 of 13 December 2026): the replay's "Why?" delivery explainer, in its own chunk.
 * The career worker loads this module with `import()` the first time the player opens "Why?", so the explainer's code
 * is not part of the worker's first load. It still runs inside the career worker, on the session the worker replayed,
 * and the true ratings of every player outside the user's squad are removed before the answer leaves the worker
 * (owner item 65). A three-tier career plays T20 only, so it uses the T20 inspector, which leaves the one-day engine's
 * replay out of the chunk and the worker.
 */
export function explainTieredDelivery(session: T20Session, sequence: number, hidden: (playerId: string) => boolean): ShownInspection {
  return hideInspectionRatings(inspectT20Delivery(session, sequence), hidden);
}
