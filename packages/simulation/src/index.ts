import type {
  RandomService,
  MatchVersions,
  MatchState,
  DeliveryRecorded,
} from "@lcxxvi/contracts";
/** Reserved boundary. No model, sampler, fake outcome or match runner is supplied. */
export interface SimulationEngine {
  readonly versions: MatchVersions;
  readonly random: RandomService;
  nextDelivery(state: Readonly<MatchState>): DeliveryRecorded;
}

export * from "./determinism.js";
export * from "./probability.js";
export * from "./model-registry.js";

export * from "./generator.js";
export * from "./world-setup.js";
export * from "./t20-match.js";
export { staminaLabel as t20StaminaLabel } from "@lcxxvi/data/t20-05";
export { planIsBowlable, recordedBalls, staminaState as t20StaminaState, type BallBefore, type BowledT20Ball, type OpposingBowlerSummary, type OwnBowlerSummary } from "./t20-bowling.js";

export * from "./odi-match.js";

export * from "./red-ball-match.js";

export * from "./red-ball-clock.js";

export * from "./season-scheduler.js";

export * from "./career-condition.js";

export * from "./offscreen-fixture.js";
export * from "./fixture-policy-v2.js";
export * from "./fixture-policy-v3.js";
export * from "./odi-autopilot-v2.js";

export * from "./roster-import.js";
export * from "./player-edit-set.js";
export * from "./player-edit-roster.js";
export * from "./roster-t20-match.js";
export * from "./roster-odi-match.js";
export * from "./roster-red5-match.js";
export * from "./roster-season-schedule.js";
export * from "./roster-career-condition.js";
export * from "./roster-offscreen-fixture.js";
export * from "./career-replay.js";
export * from "./persistent-world.js";
export * from "./player-lifecycle.js";
export * from "./squad-economy.js";
export * from "./red5-continuation.js";
export * from "./red5-weather.js";
export * from "./t20-super-over.js";
export * from "./rain-targets.js";
export * from "./rain-match.js";
export * from "./umpire-reviews.js";
/**
 * Owner item 67 (13 December 2026): the delivery inspector's code is on its own entry, `@lcxxvi/simulation/inspector`,
 * so a worker can load it on demand; this entry keeps only its types.
 */
export type { DeliveryInspection, InspectorCategory, InspectorFactors, InspectorOutcomeId, InspectorStage } from "./delivery-inspector.js";
