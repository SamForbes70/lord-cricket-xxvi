import type { LimitedOversMomentEvent } from "@lcxxvi/contracts";
import type { T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { momentReport } from "@lcxxvi/data/moments";

type Umpired = Readonly<{ core: { moment?: LimitedOversMomentEvent | null }; events: readonly Readonly<{ sequence: number; type: string; payload: unknown }>[] }>;
const count = (n: number, one: string, many = `${one}s`) => `${n === 0 ? "No" : n} ${n === 1 ? one : many}`;
/**
 * What a kept match with umpires and reviews (ADR 054) adds to the replay's text: a line for its unusual moment, a line for its
 * reviews, and a note beside each ball whose decision a review changed, by the ball's own number.
 */
export function replayReviews(match: Umpired): { lines: string[]; changed: ReadonlyMap<number, string> } {
  const decided = match.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => ({ ball: e.sequence + 1, ...(e.payload as T20ReviewEvent) }));
  const reviewed = decided.filter((r) => r.outcome !== "NOT_REVIEWED" && r.outcome !== "NO_REVIEWS_LEFT"), changed = reviewed.filter((r) => r.outcome === "OVERTURNED");
  return {
    lines: [
      ...(match.core.moment ? [`${momentReport(match.core.moment)}.`.replace(/\.\.$/, ".")] : []),
      `${count(reviewed.length, "review")} taken. ${count(changed.length, "decision")} changed.`,
    ],
    changed: new Map(changed.map((r) => [r.ball, r.final === "OUT" ? "given out on review" : "not out on review"] as const)),
  };
}
