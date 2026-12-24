/**
 * Which one-day batting orders the game offers. The owner approved the whole batting set (item 227), with the rule that an
 * order that wins matches for free is dropped or changed first. The measurement (docs/design/ONE_DAY_STANDING_ORDERS_BUILD.md)
 * found such orders, so they are held back here, on the panel and in the match worker. The journal, the compiler and the
 * export already hold the whole approved set, so offering one later changes only this file, not a saved format.
 * A custom tempo, and a named bowler to target or see off, are held back with them: each can say the same thing.
 */
import type { DirectiveSheet } from "@lcxxvi/contracts";

export const ONE_DAY_ORDERS_OFFERED: { tempo: readonly string[]; strike: readonly string[]; target: boolean; seeOff: boolean } = {
  tempo: ["ANCHOR"],
  strike: ["ROTATE"],
  target: false,
  seeOff: false,
};
export const ONE_DAY_ORDER_NOT_OFFERED = "That order is not offered in one-day matches.";

/** True when every order on the sheet is offered in one-day matches. */
export function oneDaySheetOffered(sheet: Pick<DirectiveSheet, "batters" | "target" | "seeOff">): boolean {
  const { tempo, strike, target, seeOff } = ONE_DAY_ORDERS_OFFERED;
  return (target || sheet.target === null) && (seeOff || sheet.seeOff === null) && Object.values(sheet.batters).every((order) =>
    (!order.tempo || tempo.includes(order.tempo.role)) && (!order.strike || strike.includes(order.strike)));
}
