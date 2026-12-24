/**
 * Recent scores for the match cards. An eight-team career hands its league record over in memory
 * (career-intro-handoff.ts). A three-tier career leaves its own squad's here, beside the match link: for this tab only,
 * read from recorded club matches, in no save, link, export or hash.
 */
export type RecentScores = { batting: string[]; bowling: string[] };
export type RecentSource = { players: Record<string, RecentScores>; none: string };
const KEY = "lcxxvi-tiered-recent-scores";

export function noteRecentScores(matchGameId: string, players: Record<string, RecentScores>): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ matchGameId, players })); } catch { /* the match then says they are not at hand */ }
}

export function notedRecentScores(matchGameId: string | undefined): RecentSource | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const kept = raw ? (JSON.parse(raw) as { matchGameId?: unknown; players?: Record<string, RecentScores> }) : null;
    return kept && matchGameId !== undefined && kept.matchGameId === matchGameId && kept.players ? { players: kept.players, none: "No scores this season" } : null;
  } catch {
    return null;
  }
}
