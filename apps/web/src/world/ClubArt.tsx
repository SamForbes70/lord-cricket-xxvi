import { useSyncExternalStore } from "react";

/**
 * Club art on demand (graphics stage 1). The drawings live in one lazy chunk, `src/club-art/`; this file only asks for it
 * the first time a crest, shirt or portrait is on screen, and keeps the art's space until it arrives, so nothing moves.
 * If the chunk cannot be loaded the plain crest and portrait stay, and every name is still written in words.
 */
type Art = typeof import("../club-art/club-art.js");
export type ClubRef = { teamId: string; name: string; colours?: readonly string[] | undefined };

let art: Art | null = null;
let asked = false;
const waiting = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  waiting.add(listener);
  if (!asked) {
    asked = true;
    import("../club-art/club-art.js").then((loaded) => {
      art = loaded;
      waiting.forEach((tell) => tell());
    }, () => { asked = false; });
  }
  return () => waiting.delete(listener);
}
const current = () => art;
export const useClubArt = (): Art | null => useSyncExternalStore(subscribe, current, current);

const VIEWS = { shirt: [-6, -4, 252, 256], back: [-6, -4, 252, 256], pair: [-4, -6, 392, 282], locker: [-14, 2, 452, 360] } as const;

/** A club's shirt (front or back), home and alternate shirts, or full gear. Always decorative. */
export function ClubKit(props: ClubRef & { view: keyof typeof VIEWS; height: number; number?: number; className?: string }) {
  const loaded = useClubArt();
  const box = VIEWS[props.view];
  return (
    <svg className={`club-kit ${props.className ?? ""}`} aria-hidden="true" focusable="false" height={props.height} width={Math.round((props.height * box[2]) / box[3])} viewBox={box.join(" ")}>
      {loaded && <loaded.KitArt teamId={props.teamId} name={props.name} colours={props.colours} view={props.view} number={props.number} />}
    </svg>
  );
}

/** A wide picture of one club: crest, gear and both shirts. */
export function ClubBanner({ height = 168, ...club }: ClubRef & { height?: number }) {
  const loaded = useClubArt();
  return <div className="club-banner" aria-hidden="true" style={{ height, marginBottom: 14 }}>{loaded && <loaded.ClubBanner club={club} height={height} />}</div>;
}

/** Two clubs facing each other: crests and shirts, with the second side changing on a colour clash. */
export function MatchUp({ clubs, height }: { clubs: readonly ClubRef[]; height: number }) {
  const loaded = useClubArt();
  const [first, second] = clubs;
  return <div className="match-up" aria-hidden="true" style={{ height, width: "100%", minWidth: 0 }}>{loaded && first && second && <loaded.MatchUp clubs={[first, second]} height={height} />}</div>;
}

/** The back of a player's shirt with their number, which is decoration: fixed by the player's id and stored nowhere. */
export function PlayerShirt({ playerId, height, ...club }: ClubRef & { playerId: string; height: number }) {
  return <ClubKit {...club} className="player-shirt" view="back" height={height} number={useClubArt()?.shirtNumber(playerId) ?? 0} />;
}
