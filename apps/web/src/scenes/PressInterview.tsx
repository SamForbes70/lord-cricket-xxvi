import { useCallback, useState, type ReactNode } from "react";
import type { ClubRef } from "../club-art/kit.js";
import type { Member } from "./casting.js";
import { crestPicture } from "./crest.js";
import { InlineScene } from "./InlineScene.js";
import { makePress, pressWords, type PressInput } from "./press.js";

/** Interviews already played on this visit. A page that is opened again shows the picture, with a button to watch. */
const shown = new Set<string>();

/** The interview beside the press conference. `subject` is the player a question names; without one the captain, or the first in the squad, faces the camera. */
export default function PressInterview({ id, club, squad, captainId, subject, occasion, questions, answers }: Pick<PressInput, "occasion" | "questions" | "answers"> & { id: string; club: ClubRef; squad: readonly Member[]; captainId: string | null; subject: string | null }): ReactNode {
  const player = squad.find((m) => m.name === subject) ?? squad.find((m) => m.playerId === captainId) ?? squad[0], key = `${id}|${answers ? "answers" : "questions"}`;
  const facts = JSON.stringify({ club, player: player && { playerId: player.playerId, name: player.name, role: player.role }, occasion, questions, answers });
  const [auto, setAuto] = useState<Record<string, boolean>>(() => ({ [key]: !shown.has(key) }));
  if (auto[key] === undefined) setAuto({ ...auto, [key]: !shown.has(key) });
  const make = useCallback(async (tick: () => Promise<void>) => { const o = JSON.parse(facts) as PressInput; return makePress(o, await crestPicture(o.club, 200), tick); }, [facts]);
  const started = useCallback(() => void shown.add(key), [key]);
  return player ? <InlineScene make={make} label={pressWords({ club, player, occasion })} auto={auto[key] ?? false} onStart={started} /> : null;
}
