import type {
  ID,
  Format,
  InningsState,
  ClockState,
  Command,
  Player,
} from "@lcxxvi/contracts";
/** Explicit allow-list. Seed, draw addresses and future weather are intentionally absent. */
export interface CaptainPublicView {
  readonly matchId: ID;
  readonly revision: number;
  readonly format: Format;
  readonly ownTeamId: ID;
  readonly innings: Readonly<InningsState>;
  readonly clock: Readonly<ClockState>;
  readonly knownPlayers: readonly Player[];
  readonly observedWeather: "DRY" | "OVERCAST" | "RAIN" | "UNSAFE_LIGHT";
  readonly ownFatigueBp: Readonly<Record<ID, number>>;
}
export interface CaptainPolicy {
  readonly policyId: ID;
  choose(view: CaptainPublicView, legalCommands: readonly Command[]): Command;
}
export * from "./bowling-plan.js";
export * from "./batting-policy.js";
export * from "./t20-captain.js";
export * from "./directives.js";
export * from "./pace-captain.js";
export * from "./odi-directives.js";
export * from "./odi-captain.js";
export * from "./red5-captain.js";
export * from "./red5-utility.js";
export * from "./tiered-press.js";
