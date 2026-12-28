import { careerOrderOf, momentV1, type MomentLaunch, type MomentMatch, type MomentPlan, type Notes, type Owed } from "@lcxxvi/data/moments";
import { MOMENT_IDS, type MomentId } from "./unusual-list.js";

/**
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
