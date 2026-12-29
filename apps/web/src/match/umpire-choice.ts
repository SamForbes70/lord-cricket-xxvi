import { umpirePanelFor, type UmpirePanel } from "@lcxxvi/data/umpire-draw";

let known: { match: string | undefined; panel: UmpirePanel } | null = null;
/** Who umpires the match on show. Asked for here and not by the drawings, which are only told. The same object each time, so a picture is not made again. */
export function umpiresOf(matchId: string | undefined): UmpirePanel {
  if (!known || known.match !== matchId) known = { match: matchId, panel: umpirePanelFor(matchId) };
  return known.panel;
}
