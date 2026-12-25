import { memo } from "react";
import { useClubArt } from "./ClubArt.js";
import { CREST_OUTLINES, crestSpec } from "./crest.js";

type CrestProps = { teamId: string; name: string; colours: readonly string[]; size?: number; decorative?: boolean; ribbon?: boolean };

/**
 * A team's built-in crest (owner decisions C1a and C3a). Drawn as inline SVG from the team's id, name and kit colours,
 * through React elements only (no markup strings), so nothing outside the game can reach the page through it.
 * From about 100 pixels high it carries the club's name on a ribbon, unless `ribbon` says otherwise.
 *
 * Next to the team's written name, pass `decorative` so screen readers do not hear the name twice.
 */
export const TeamCrest = memo(TeamCrestSvg, (a, b) =>
  a.teamId === b.teamId && a.name === b.name && a.size === b.size && a.decorative === b.decorative && a.ribbon === b.ribbon && a.colours.join() === b.colours.join());

function TeamCrestSvg(props: CrestProps) {
  const art = useClubArt();
  const size = props.size ?? 24;
  return (
    <svg
      className="team-crest"
      {...(props.decorative ? { "aria-hidden": true } : { role: "img", "aria-label": `${props.name} crest` })}
      width={Math.round((size * 136) / 140)}
      height={size}
      viewBox="-68 -70 136 140"
      style={{ verticalAlign: "middle", marginRight: "0.35em" }}
    >
      {art ? <art.CrestArt teamId={props.teamId} name={props.name} colours={props.colours} size={size} {...(props.ribbon === undefined ? {} : { ribbon: props.ribbon })} /> : <PlainCrest {...props} />}
    </svg>
  );
}

/** What shows until the art arrives: the club's colours and initials on a plain shield. */
function PlainCrest(props: CrestProps) {
  const spec = crestSpec(props.teamId, props.name, props.colours);
  return (
    <g transform="translate(-55 -66) scale(2.75)">
      <path d={CREST_OUTLINES[spec.shape]} fill={spec.primary} stroke={spec.secondary} strokeWidth="2.5" />
      <text x="20" y="25" textAnchor="middle" dominantBaseline="middle" fontSize="14" fontWeight="700" fontFamily="system-ui, sans-serif" fill={spec.ink}>{spec.initials}</text>
    </g>
  );
}
