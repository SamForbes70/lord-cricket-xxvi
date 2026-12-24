/**
 * Item 232: whether the player set the batting order of a three-tier match, for the match screen's openers and labels.
 * A note for this tab only, beside the match link: it is in no save, link or hash. Without it (another tab, or storage
 * blocked) the match asks for the openers, as it does for a suggested order.
 */
const KEY = "lcxxvi-tiered-own-order";

/** `suggested` is the computer's order for the same eleven; for another eleven it says nothing, so none is noted. */
export function noteOwnOrder(matchGameId: string, order: readonly string[], suggested: readonly string[]): void {
  try {
    if (order.every((id) => suggested.includes(id)) && order.join() !== suggested.join()) sessionStorage.setItem(KEY, matchGameId);
    else sessionStorage.removeItem(KEY);
  } catch { /* the match then asks for the openers */ }
}

export function hasOwnOrder(matchGameId: string | undefined): boolean {
  try {
    return matchGameId !== undefined && sessionStorage.getItem(KEY) === matchGameId;
  } catch {
    return false;
  }
}
