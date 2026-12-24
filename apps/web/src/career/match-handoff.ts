import type { ManagedMatchBindings } from "@lcxxvi/persistence";

/**
 * The page copies of a career match in this tab: its launch, and its result once it is over. The match screen shows a
 * career match for as long as the launch is here. They are caches: the durable match link (`ManagedMatchBindings`) and
 * the saved match say what is still to be added to a career.
 */
const LAUNCH_KEY = "lcxxvi-career-match-launch";
const RESULT_KEYS = ["lcxxvi-career-match-result", "lcxxvi-roster-career-match-result"] as const;

type MatchOf = { fixtureId?: unknown; matchId?: unknown };
type PageLaunch = MatchOf & { saveId?: unknown; matchGameId?: unknown };

export function readPageLaunch(storage: Pick<Storage, "getItem">): PageLaunch | null {
  try {
    return JSON.parse(storage.getItem(LAUNCH_KEY) ?? "null") as PageLaunch | null;
  } catch {
    return null;
  }
}

const sameMatch = (a: MatchOf, b: MatchOf) => a.fixtureId === b.fixtureId && a.matchId === b.matchId;

/**
 * Lets go of the page's match once its durable link says it is settled: added to its career, or set aside because the
 * fixture was played without it. A link still pending, damaged or missing changes nothing, so a page that closes at any
 * point between the career's save and this call loses nothing, and the next settling clears what was left.
 */
export async function forgetSettledMatch(links: Pick<ManagedMatchBindings, "get">, storage: Pick<Storage, "getItem" | "removeItem">): Promise<void> {
  try {
    const launch = readPageLaunch(storage);
    if (typeof launch?.matchGameId !== "string") return;
    const link = await links.get(launch.matchGameId);
    if (!link || link.status === "PENDING") return;
    const [career, roster] = RESULT_KEYS;
    const result = JSON.parse(storage.getItem(career) ?? "null") as MatchOf | null;
    if (result && sameMatch(result, link)) storage.removeItem(career);
    if (link.careerKind === "ROSTER") storage.removeItem(roster);
    storage.removeItem(LAUNCH_KEY);
  } catch {
    /* a damaged link or blocked storage: the page copy stays, and the durable link still decides */
  }
}

/** Whether a finished match left in this tab is for the open career's season, and not another career's. */
export function resultIsForCareer(
  result: MatchOf & { seasonId?: unknown; scheduleSha256?: unknown }, launch: PageLaunch | null, career: { saveId: string | null; seasonId: string; scheduleSha256: string } | null,
): boolean {
  if (!career || result.seasonId !== career.seasonId || result.scheduleSha256 !== career.scheduleSha256) return false;
  return !launch || !sameMatch(launch, result) || launch.saveId === career.saveId;
}
