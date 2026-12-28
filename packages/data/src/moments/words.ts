import type { LimitedOversMomentEvent, MatchMomentId, MomentConsequence } from "@lcxxvi/contracts";

/** What stopped play, for the commentary and the report. */
export const MOMENT_REPORT: Readonly<Record<MatchMomentId, string>> = {
  bees: "Bees stopped play", toast: "Burnt toast stopped play", wombat: "A wombat stopped play", dog: "A dog stopped play and gave the ball back",
  sprinklers: "The sprinklers stopped play", lights: "The lights went out", balloon: "A hot air balloon stopped play", kangaroo: "A kangaroo stopped play",
  tent: "A tent on the outfield stopped play", car: "A lost driver stopped play", proposal: "A proposal in the stand stopped play, and the answer was yes",
};
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const some = (n: number, what: string) => `${SMALL[n] ?? n} ${what}${n === 1 ? "" : "s"}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
type Happened = Readonly<{ consequence: MomentConsequence; innings: number; target?: LimitedOversMomentEvent["target"] | undefined }>;

/** The consequence in one sentence, as the card and the commentary say it. */
export function consequenceSentence({ consequence: c, innings, target }: Happened): string {
  const time = c.minutesLost ? `${c.minutesLost} minutes lost` : "";
  switch (c.kind) {
    case "NONE": return "No overs are lost.";
    case "REST": return "The bowlers have had a rest.";
    case "DAMP_BALL": return `The ball is damp: less swing and turn for ${some(c.dampOvers, "over")}${time ? `, and ${time}` : ""}.`;
    case "OVERS_LOST": return innings === 0 ? `${capital(some(c.oversLost, "over"))} lost for each side.` : `${capital(some(c.oversLost, "over"))} lost${target ? `, and the target is now ${target.after}` : ""}.`;
    case "SCUFFED_PITCH": return `The wheels have scuffed the pitch: a little more turn from here${time ? `, and ${time}` : ""}.`;
    case "TIME_LOST": return `${time}.`;
  }
}
function afterwards({ consequence: c, innings, target }: Happened): string {
  const time = c.minutesLost ? `, and ${c.minutesLost} minutes were lost` : "";
  switch (c.kind) {
    case "NONE": return "No overs were lost.";
    case "REST": return "The bowlers had a rest, and no overs were lost.";
    case "DAMP_BALL": return `The ball was damp for the next ${some(c.dampOvers, "over")}${time || ", and no overs were lost"}.`;
    case "OVERS_LOST": return innings === 0 ? `Each side lost ${some(c.oversLost, "over")}.` : `The chasing side lost ${some(c.oversLost, "over")}${target ? `, and the target went from ${target.before} to ${target.after}` : ""}.`;
    case "SCUFFED_PITCH": return `The wheels scuffed the pitch and left a little more turn${time || ", and no overs were lost"}.`;
    case "TIME_LOST": return `${c.minutesLost} minutes were lost.`;
  }
}
/** The line in the match report. */
export const momentReport = (m: Happened & Readonly<{ id: MatchMomentId; over: number }>): string =>
  `${MOMENT_REPORT[m.id]}. It was after the ${nth(m.over)} over of the ${["first", "second", "third", "fourth"][m.innings] ?? "last"} innings. ${afterwards(m)}`;
