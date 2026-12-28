import { useScenes } from "./scene-setting.js";
import { reportLine, shownIn } from "./unusual-list.js";

/** One line in the end-of-match report, when this match stopped for something unusual and the player saw it. */
export default function MomentLine({ match }: { match: string | undefined }) {
  const shown = shownIn(match), scenes = useScenes();
  return shown && scenes === "all" && <p data-testid="moment-line">{reportLine(shown)}</p>;
}
