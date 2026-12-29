import type { Length, Reading, Tracking } from "./ball-path.js";

/** The words of a television review. The pictures, the screen reader and the plain lines all use these. */
export type Kind = "LBW" | "CAUGHT_BEHIND";
export type Verdict = { outcome: "OVERTURNED" | "STRUCK_DOWN" | "UMPIRES_CALL"; out: boolean; tracking: Tracking | null; length: Length | null; left: number };
export const READ = {
  pitching: { IN: "In line", UMPIRES_CALL: "Umpire's call", OUT: "Outside leg" },
  impact: { IN: "In line", UMPIRES_CALL: "Umpire's call", OUT: "Outside the line" },
  wickets: { IN: "Hitting", UMPIRES_CALL: "Umpire's call", OUT: "Missing" },
} as const satisfies Record<keyof Tracking, Record<Reading, string>>;
export const appealWord = (kind: Kind): string => (kind === "LBW" ? "leg before" : "caught behind");
export const given = (out: boolean): string => (out ? "OUT" : "NOT OUT");
/** Whether the bat was touched, from the verdict itself. A leg-before review that got as far as tracking had no edge. */
export const edged = (kind: Kind, v: Pick<Verdict, "out">): boolean => kind === "CAUGHT_BEHIND" && v.out;
export const pitched = (t: Tracking, length: Length | null): string => (length === "FULL_TOSS" && t.pitching === "IN" ? "a full toss, so it did not pitch" : READ.pitching[t.pitching].toLowerCase());
/** The three checks, in order. */
export function checks(kind: Kind, v: Verdict): [string, string, string] {
  const t = v.tracking;
  return ["No-ball check: fair delivery.", `Edge trace: ${edged(kind, v) ? "one spike. An edge." : "a flat line. No edge."}`, t ? `Ball tracking: pitching, ${pitched(t, v.length)}; impact, ${READ.impact[t.impact].toLowerCase()}; wickets, ${READ.wickets[t.wickets].toLowerCase()}.` : "Ball tracking: not needed for a catch."];
}
export const speech = (v: Pick<Verdict, "outcome">): string => (v.outcome === "OVERTURNED" ? "You will need to change your decision." : "Stay with your on-field decision.");
export const reviewsLeft = (n: number): string => `Reviews left: ${n}.`;
export const KEPT = "Umpire's call. The review is kept.";
/** Whether a line of the match's public log is of a review that was made, and not of an appeal that nobody reviewed. */
export const reviewMade = (line: string): boolean => / reviewed(:| and) /.test(line);
