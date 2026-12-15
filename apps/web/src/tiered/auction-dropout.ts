/**
 * Stage 7E (docs/pavilion/step7/STAGE7E_AUCTION_DROPOUT.md; owner items 100 to 103): when the auction room answers Drop
 * out for the player. Pure, and the room's alone: the answer is sent as an ordinary D, the same message as the Drop out
 * button, so the engine, the replay, the progress row and the sealed record never know it was automatic (items 53, 55
 * and 79). The settings live in the room's component state only (item 103): nothing is saved.
 *
 * - Drop out of the rest: every decision still to come is answered D.
 * - Squad stop (item 102): once the managed club has 20 players, every decision is answered D, except on a player the
 *   squad still needs for its keeper or bowlers (the computer clubs' rule, item 75: a first keeper, or a bowler while it
 *   has fewer than six), who is still asked about.
 * - Threshold (item 101): off, or 40, 50, 55, 60 or 65; a lot whose player the managed club's scouts rate below it (the
 *   believed role rating from its own ranges, the estimate the computer clubs bid on; never a true rating) is answered D,
 *   except a player the squad needs, who is always asked about (item 105).
 */
export const DROPOUT_THRESHOLDS = [40, 50, 55, 60, 65] as const;
export const DROPOUT_SQUAD_STOP = 20;
export type DropoutReason = "rest" | "squad" | "threshold";
export const DROPOUT_TEXT: Record<DropoutReason, string> = {
  rest: "you chose to drop out of the rest",
  squad: `your squad has ${DROPOUT_SQUAD_STOP} players`,
  threshold: "below your threshold",
};

/** The reason to answer D on this decision without asking, or null to ask the player. */
export function autoDropReason(
  lot: { estimate: number | null; needed: boolean }, squadSize: number, threshold: number | null, rest: boolean,
): DropoutReason | null {
  if (rest) return "rest";
  if (lot.needed) return null;
  if (squadSize >= DROPOUT_SQUAD_STOP) return "squad";
  return threshold !== null && lot.estimate !== null && lot.estimate < threshold ? "threshold" : null;
}
