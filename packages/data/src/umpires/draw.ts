import type { MatchUmpireId } from "@lcxxvi/contracts/t20-review";
import { hashOf } from "../moments/draw-v1.js";

/**
 * LC_UMPIRE_DRAW_V1 (ADR 053): which three umpires a match has. The only copy: the pictures, which may not import it, are told
 * the answer, and a V6 set-up stores it. An entry of its own, `@lcxxvi/data/umpire-draw`, so that a page can ask without
 * carrying the contracts. The order below is part of the draw: changing it, or anything here, is a new version.
 */
const IN_ORDER = ["bettina", "horace", "nalini", "tavita", "osric", "perpetua", "magnus", "hyacinth", "cornelius", "dulcie"] as const satisfies readonly MatchUmpireId[];
/** The three umpires of a match: two on the field, who keep their own ends, and one upstairs with the screens. */
export type UmpirePanel = { ends: readonly [MatchUmpireId, MatchUmpireId]; upstairs: MatchUmpireId };
/** Chosen from the match's own public name by a hash of its own. The match's random numbers are never asked. */
export function umpirePanelFor(matchId: string | undefined): UmpirePanel {
  let h = hashOf(`umpires|${matchId ?? ""}`);
  const left: MatchUmpireId[] = [...IN_ORDER], take = () => { const n = left.length, [id] = left.splice(h % n, 1); h = Math.floor(h / n); return id!; };
  return { ends: [take(), take()], upstairs: take() };
}
