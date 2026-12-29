import { useScenes } from "./scene-setting.js";
import { reportLine, shownIn } from "./unusual-list.js";

/**
 * One line in the end-of-match report. A moment that counts is always told, with what it did to the match: `line` is its
 * sentence from the match, null when nothing happened. An older match only stopped for a picture, so it is told of only when the player saw it.
 */
export default function MomentLine({ match, line: told }: { match: string | undefined; line: string | null | undefined }) {
  const shown = shownIn(match), scenes = useScenes();
  const line = told !== undefined ? told : shown && scenes === "all" && reportLine(shown);
  return line && <p data-testid="moment-line">{line}</p>;
}
