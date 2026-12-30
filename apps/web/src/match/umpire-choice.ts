import type { SeenAppeal, View } from "./protocol.js";
import { umpirePanelFor, type UmpirePanel } from "@lcxxvi/data/umpire-draw";

let known: { match: string | undefined; panel: UmpirePanel } | null = null;
/** Who umpires the match on show. Asked for here and not by the drawings, which are only told. The same object each time, so a picture is not made again. */
export function umpiresOf(matchId: string | undefined): UmpirePanel {
  if (!known || known.match !== matchId) known = { match: matchId, panel: umpirePanelFor(matchId) };
  return known.panel;
}
/** The appeal of the last ball bowled, when it had one. */
export function lastBallAppeal(view: View): SeenAppeal | null {
  const balls = view.fieldPresentation?.recentHighlights ?? [], ball = balls.at(-1), before = balls.at(-2), x = view.reviews?.seen.at(-1);
  return ball && x && x.appeal.inningsIndex === ball.inningsIndex && x.sequence < ball.sequence && (!before || x.sequence > before.sequence) ? x : null;
}
