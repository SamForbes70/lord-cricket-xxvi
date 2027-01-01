import { memo, useId } from "react";
import { useClubArt, type ClubRef } from "./ClubArt.js";
import { isRedhead, ratingTier, ROLE_LABEL } from "./player-visuals.js";

/**
 * A fictional player's portrait: head and shoulders in the club's own kit, drawn as inline SVG from the player's id.
 * `club` names the club whose shirt, cap and helmet to draw; without it only the kit colours are used. Always
 * decorative: the player's name is written next to it, so screen readers skip it.
 */
type PortraitProps = { playerId: string; role: string; kit: readonly string[]; club?: Pick<ClubRef, "teamId" | "name"> | undefined; size?: number };

/** Memoised on its inputs: the match screen re-renders every ball, and a portrait only changes when the player does. */
const Memoised = memo(PlayerPortraitSvg, (a, b) =>
  a.red === b.red && a.playerId === b.playerId && a.role === b.role && a.size === b.size && a.kit[0] === b.kit[0] && a.kit[1] === b.kit[1] && a.club?.teamId === b.club?.teamId && a.club?.name === b.club?.name);

/** The same id can be another person in the next career, so whether this one is a redhead is asked each time. */
export const PlayerPortrait = (props: PortraitProps) => <Memoised {...props} red={isRedhead(props.playerId)} />;

function PlayerPortraitSvg(props: PortraitProps & { red: boolean }) {
  const art = useClubArt();
  const size = props.size ?? 48;
  const clip = `pp-${useId().replace(/\W/g, "")}`;
  const trim = props.kit[1] ?? "#f0f0f0";
  return (
    <svg className="player-portrait" aria-hidden="true" width={size} height={size} viewBox="0 0 200 200" focusable="false">
      <clipPath id={clip}><circle cx="100" cy="100" r="98" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d="M0 0H200V200H0Z" fill={props.kit[0] ?? "#2f4f4f"} />
        {art && <art.PortraitArt playerId={props.playerId} role={props.role} small={size < 64} club={{ teamId: props.club?.teamId ?? "", name: props.club?.name ?? "", colours: props.kit }} />}
      </g>
      <circle cx="100" cy="100" r="97" fill="none" stroke={trim} strokeOpacity="0.7" strokeWidth="5" />
    </svg>
  );
}

/** The overall rating badge: a big number over "OVR", coloured by band. Decorative when the rating is written nearby. */
export function RatingBadge(props: { rating: number; label?: string; decorative?: boolean }) {
  return (
    <span className="rating-badge" data-tier={ratingTier(props.rating)} {...(props.decorative ? { "aria-hidden": true } : { role: "img", "aria-label": `Rated ${props.rating}` })}>
      <strong>{props.rating}</strong>
      <small>{props.label ?? "OVR"}</small>
    </span>
  );
}

/** A role chip with a small icon (bat, ball, gloves, or bat and ball). */
export function RoleChip(props: { role: string; decorative?: boolean }) {
  const icon =
    props.role === "BOWLER" ? <circle cx="8" cy="8" r="5.5" fill="#c94a3a" stroke="#f3d6c9" strokeWidth="0.8" /> :
    props.role === "KEEPER" ? <path d="M3 5 C3 2 13 2 13 5 L13 12 C13 14 3 14 3 12 Z" fill="#e7bb5f" /> :
    props.role === "ALLROUNDER" ? <g><path d="M3 13 L10 2 L12 3.2 L5 14 Z" fill="#e8d3a2" /><circle cx="11.5" cy="11.5" r="3" fill="#c94a3a" /></g> :
    <path d="M4 14 L11 2 L13 3.2 L6 15 Z" fill="#e8d3a2" />;
  return (
    <span className="role-chip" data-role={props.role} {...(props.decorative ? { "aria-hidden": true } : {})}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">{icon}</svg>
      {ROLE_LABEL[props.role] ?? props.role}
    </span>
  );
}
