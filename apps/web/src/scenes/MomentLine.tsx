import { momentReport } from "@lcxxvi/data/moments";
import type { View } from "../match/protocol.js";
import { useScenes } from "./scene-setting.js";
import { reportLine, shownIn } from "./unusual-list.js";

/**
 * One line in the end-of-match report. A moment that counts is always told, with what it did to the match (`moment`, from the
 * match's own events). An older match only stopped for a picture, so it is told of only when the player saw it.
 */
export default function MomentLine({ match, moment }: { match: string | undefined; moment: View["moment"] }) {
  const shown = shownIn(match), scenes = useScenes();
  const line = moment !== undefined ? moment && momentReport(moment) : shown && scenes === "all" && reportLine(shown);
  return line && <p data-testid="moment-line">{line}</p>;
}
