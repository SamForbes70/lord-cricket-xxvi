import { careerOrderOf, momentV1, streakerBall, type MomentLaunch, type MomentMatch, type MomentPlan, type Notes, type Owed } from "@lcxxvi/data/moments";
import { MOMENT_IDS, type MomentId, type Stoppage } from "../scenes/unusual-list.js";
import type { View } from "./protocol.js";

/**
 * What may stop a match, chosen here and not by the drawings, which are only told (scenes/MatchReplay.tsx).
 *
 * LC_UNUSUAL_MOMENT_DRAW_V1 with the page's own list and the browser's notes: a picture only, for matches whose set-up has no
 * moment of its own (docs/pavilion/step13/UNUSUAL_MOMENTS_DESIGN.md). The draw itself is in packages/data/src/moments, beside
 * V2, which matches from LC_T20_MATCH_V5 on carry in their set-up.
 */
export { careerMatchNumber, careerPlace, UNUSUAL_ONE_IN, UNUSUAL_SLOTS, UNUSUAL_VERSION, type MomentLaunch, type MomentMatch, type Notes, type Owed } from "@lcxxvi/data/moments";
export type Plan = MomentPlan<MomentId>;
export const careerOrder = (saveId: string): MomentId[] => careerOrderOf(MOMENT_IDS, saveId);
export const unusualFor = (view: MomentMatch, launch: MomentLaunch, notes: Notes): Plan | null => momentV1(MOMENT_IDS, view, launch, notes);

/** The page copy of this tab's career match (`LAUNCH_KEY` in career/match-handoff.ts), read only to learn which match of which career it is. */
export function pageLaunch(): MomentLaunch { try { return JSON.parse(sessionStorage.getItem("lcxxvi-career-match-launch") ?? "null") as MomentLaunch; } catch { return null; } }

const OWED = "lcxxvi-moment-owed";
/** The one thing that is remembered, in this browser and beside no save. Without storage a pushed-out moment is lost, and nothing else changes. */
export const browserNotes: Notes = {
  read: (saveId) => { try { const o = JSON.parse(localStorage.getItem(JSON.stringify([OWED, saveId])) ?? "null") as Owed | null; return o && Number.isInteger(o.block) && (o.match === null || typeof o.match === "string") ? o : null; } catch { return null; } },
  write: (saveId, owed) => { try { localStorage.setItem(JSON.stringify([OWED, saveId]), JSON.stringify(owed)); } catch { /* blocked storage */ } },
};

/** The first guided match (`GUIDED_MATCH_KEY` in TitleScreen.tsx) has enough to explain already. */
const guided = () => { try { return localStorage.getItem("lcxxvi-guided-match") === "1"; } catch { return false; } };
/** Chosen once, when a match is first seen, and kept for it. */
let chosen: { match: string; plan: Plan | null } | null = null;
/**
 * The runner's ball and the unusual moment of the match on show. ADR 052: a match whose events say what happened is asked for
 * nothing else, and brings its card's sentence. An older match gets the picture V1 plans for it.
 */
export function stoppagesOf(view: View): { runnerAt: number | null; moment: Stoppage | null; counts: boolean } {
  const match = view.matchId ?? "", runnerAt = streakerBall(match), m = view.moment;
  if (m !== undefined) return { runnerAt, moment: m && { id: m.id, innings: m.innings, over: m.over, after: m.card }, counts: true };
  if (chosen?.match !== match) chosen = { match, plan: !match || guided() ? null : unusualFor(view, pageLaunch(), browserNotes) };
  return { runnerAt, moment: chosen.plan, counts: false };
}
