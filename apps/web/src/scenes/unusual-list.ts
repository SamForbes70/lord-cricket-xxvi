/** The unusual moments and the true stories behind them, and the note of the one that was shown. Kept apart from the chooser (`match/unusual-choice.ts`), which the scenes and the report do not need. */
export const MOMENTS = {
  bees: { place: "Chester-le-Street", year: "2019", label: "Play stops. A swarm of bees has come to the match.", report: "Bees stopped play" },
  toast: { place: "Brisbane", year: "2017/18", label: "Play stops. Burnt toast has set off the fire alarm.", report: "Burnt toast stopped play" },
  // Two true stories played by a local cast, at the owner's wish: `was` is the animal that really did it.
  wombat: { place: "Gloucester", year: "1957", was: "hedgehog", label: "Play stops. A wombat is walking across the pitch.", report: "A wombat stopped play" },
  dog: { place: "Bready", year: "2021", label: "Play stops. A dog has the ball.", report: "A dog stopped play and gave the ball back" },
  sprinklers: { place: "Dehradun", year: "2019", label: "Play stops. The sprinklers have come on.", report: "The sprinklers stopped play" },
  lights: { place: "Cuttack", year: "2025", label: "Play stops. The lights have gone out.", report: "The lights went out" },
  balloon: { place: "Lurgashall", year: "2023", label: "Play stops. A hot air balloon is landing on the ground.", report: "A hot air balloon stopped play" },
  kangaroo: { place: "Cape Town", year: "2016", was: "squirrel", label: "Play stops. A kangaroo is hopping between the wickets.", report: "A kangaroo stopped play" },
  tent: { place: "Canterbury", year: "2015", label: "Play stops. Somebody has put up a tent on the outfield.", report: "A tent on the outfield stopped play" },
  car: { place: "India", year: "2017", label: "Play stops. A lost driver is on the outfield.", report: "A lost driver stopped play" },
  proposal: { place: "Manchester", year: "2021", label: "Play stops. There is a proposal in the stand.", report: "A proposal in the stand stopped play, and the answer was yes" },
} as const;
export type MomentId = keyof typeof MOMENTS;
export const MOMENT_IDS = Object.keys(MOMENTS) as MomentId[];
/** An unusual moment, as the match gives it: which one, after which over and, when it counts, what its card says it did. */
export type Stoppage = { readonly id: MomentId; readonly innings: number; readonly over: number; readonly after?: string };

const SHOWN = "lcxxvi-moment-shown";
export type Shown = { match: string; id: MomentId; innings: number; over: number };
/** Kept in this tab for the line in the end-of-match report. Only a moment the player was shown is in it. */
export function noteShown(shown: Shown): void { try { sessionStorage.setItem(SHOWN, JSON.stringify(shown)); } catch { /* blocked storage */ } }
export function shownIn(match: string | undefined): Shown | null {
  try { const s = JSON.parse(sessionStorage.getItem(SHOWN) ?? "null") as Shown | null; return s && match && s.match === match && Object.hasOwn(MOMENTS, s.id) ? s : null; } catch { return null; }
}
const ORDINAL = ["first", "second", "third", "fourth"] as const;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const reportLine = (s: Shown): string => `${MOMENTS[s.id].report}. It was after the ${nth(s.over)} over of the ${ORDINAL[s.innings] ?? "last"} innings, and no overs were lost.`;
