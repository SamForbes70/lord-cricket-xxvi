import { useId } from "react";
import { portraitSpec, shade } from "../world/player-visuals.js";
import { CapShape, HelmetShape, ShirtShape } from "./KitArt.js";
import { clubKit, type ClubRef } from "./kit.js";
import { luminance } from "./palette.js";

/**
 * A player in club kit, head and shoulders, in a 200 by 200 box. The face comes from the player's id alone, as it always
 * has, so a player keeps their face; none is modelled on a real person.
 */
const HAIR = [
  // A side part swept across, a curly crop, a short fade and a loose fringe.
  "M-33 0C-40 -30 -30 -50 -8 -53C14 -58 38 -48 36 -22C36 -12 34 -4 32 2L28 -10C28 -20 24 -26 16 -28C2 -24 -14 -26 -22 -34C-22 -24 -28 -18 -28 -10Z",
  "M-32 0C-40 -4 -42 -14 -37 -20C-43 -30 -36 -40 -28 -41C-26 -51 -14 -54 -7 -49C0 -57 14 -55 17 -47C27 -50 37 -42 34 -32C42 -27 42 -14 36 -10C38 -6 36 0 32 2L28 -12C24 -18 22 -24 15 -25C8 -21 2 -26 -4 -24C-12 -21 -18 -27 -22 -20C-26 -16 -27 -12 -28 -8Z",
  "M-31 -6C-36 -34 -22 -49 0 -49C22 -49 36 -34 31 -6L27 -20C22 -28 12 -31 0 -31C-12 -31 -22 -28 -27 -20Z",
  "M-33 4C-42 -26 -30 -52 -2 -52C26 -54 42 -30 33 4L28 -10C26 -14 24 -18 22 -22L16 -13L10 -23L2 -12L-4 -23L-12 -12L-16 -23C-22 -20 -26 -14 -28 -8Z",
];

export function PortraitArt(props: { playerId: string; role: string; club: ClubRef; small?: boolean }) {
  const id = `p${useId().replace(/\W/g, "")}`;
  const { club } = props;
  const s = portraitSpec(props.playerId, props.role, club.colours ?? []);
  const kit = clubKit(club.teamId, club.name, club.colours);
  const dark = shade(s.skin, -0.24), light = shade(s.skin, 0.1), lip = shade(s.skin, -0.36);
  // Hair always stands clear of the skin beside it, whatever the pair.
  const apart = Math.abs(luminance(s.hair) - luminance(s.skin));
  const hair = apart > 0.09 ? s.hair : shade(s.hair, luminance(s.skin) > 0.12 ? -0.55 : 0.35);
  const w = s.faceWidth / 16.5;
  const face = "M-29 -10C-31 -32 -18 -42 0 -42C18 -42 31 -32 29 -10C29 6 26 18 19 28C13 36 7 40 0 40C-7 40 -13 36 -19 28C-26 18 -29 6 -29 -10Z";
  return (
    <g>
      <defs>
        <radialGradient id={`${id}b`} cx="0.5" cy="0.32" r="0.8"><stop offset="0" stopColor={kit.light} /><stop offset="0.5" stopColor={kit.dark} /><stop offset="1" stopColor={kit.palette.night} /></radialGradient>
        <linearGradient id={`${id}f`} x1="0" x2="1" y1="0" y2="0.2"><stop offset="0" stopColor={light} /><stop offset="0.55" stopColor={s.skin} /><stop offset="1" stopColor={dark} /></linearGradient>
        <clipPath id={`${id}c`}><path d={face} /></clipPath>
      </defs>
      <path d="M0 0H200V200H0Z" fill={`url(#${id}b)`} />
      <path d="M100 96L20 -10H50ZM100 96L74 -10H92ZM100 96L108 -10H126ZM100 96L150 -10H180ZM100 96L-10 40V66ZM100 96L210 40V66Z" fill="#fff" opacity="0.07" />
      <g transform="translate(-38 112) scale(1.15)"><ShirtShape {...club} kit={kit} crest={!props.small} /></g>
      {/* Neck, with the head's shadow on it. */}
      <path d="M81 100H119V134C122 146 110 158 100 170C90 158 78 146 81 134Z" fill={s.skin} /><path d="M81 110C92 126 108 126 119 110V130C112 142 88 142 81 130Z" fill={dark} />
      <g transform={`translate(100 82) scale(${(1.06 * w).toFixed(3)} 1.06)`}>
        <path d="M-29 -6C-38 -10 -38 12 -27 13ZM29 -6C38 -10 38 12 27 13Z" fill={s.skin} /><path d="M29 -6C38 -10 38 12 27 13Z" fill="#000" opacity="0.18" />
        <path d={face} fill={`url(#${id}f)`} />
        <g clipPath={`url(#${id}c)`}>
          <path d="M12 -44C26 -20 24 20 6 42H36V-44Z" fill="#000" opacity="0.1" />
          {s.beard && <path d="M-30 0C-26 12 -20 16 -13 15C-6 10 6 10 13 15C20 16 26 12 30 0V44H-30Z" fill={hair} opacity="0.92" />}
          {!s.beard && s.hairStyle % 2 === 1 && <path d="M-30 4C-24 18 -16 20 -10 17C-4 13 4 13 10 17C16 20 24 18 30 4V44H-30Z" fill={hair} opacity="0.2" />}
        </g>
        {s.freckles && <path d="M-19 9h0M-14 6h0M-15 12h0M-10 9h0M-9 14h0M-21 4h0M20 9h0M15 6h0M16 12h0M11 9h0M10 14h0M22 4h0M-3 6h0M4 5h0" stroke="#c07a4e" strokeWidth="2" strokeLinecap="round" opacity="0.75" />}
        {/* Eyes under a lid line, with brows that carry the expression. */}
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(${side * 12} -5)`}>
            <path d="M-6.5 1C-4 -4 4 -4 6.5 1C4 4 -4 4 -6.5 1Z" fill="#fbf8f2" /><circle cx={0.6} cy="0.3" r="3" fill={s.browTilt > 0 ? "#3f6a72" : "#3a2516"} /><circle cx={0.6} cy="0.3" r="1.5" fill="#0c0c0c" /><circle cx="-0.4" cy="-0.7" r="0.8" fill="#fff" />
            <path d="M-7 0.5C-4 -4.6 4 -4.6 7 0.5" fill="none" stroke="#1c1310" strokeWidth="1.5" strokeLinecap="round" />
            <path d={`M${side * -7} ${-8 + s.browTilt}C${side * -3} ${-11 + s.browTilt} ${side * 4} -11 ${side * 8} ${-7.5 - s.browTilt}`} fill="none" stroke={s.hair === "#c9a26b" || s.hair === "#8a8a86" ? shade(s.hair, -0.3) : s.hair} strokeWidth="2.8" strokeLinecap="round" />
          </g>
        ))}
        <path d="M2 -4C4 4 7 9 6 12C4 15 -3 15 -5 12" fill="none" stroke={dark} strokeWidth="2" strokeLinecap="round" /><path d="M-1 -4C-2 3 -2 7 -1 11" fill="none" stroke={light} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        <path d="M-9 22.5C-4 20.5 4 20.5 9 22.5C5 27.5 -5 27.5 -9 22.5Z" fill={lip} /><path d="M-9.5 22.5C-4 24 4 24 9.5 22" fill="none" stroke="#3a1a14" strokeWidth="1.2" strokeLinecap="round" />
        {s.headgear === "NONE" && <><path d={HAIR[s.hairStyle]!} fill={hair} /><path d="M-24 -34C-14 -46 8 -49 22 -41M-20 -31C-10 -40 6 -42 16 -37" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2.6" strokeLinecap="round" /></>}
        {s.headgear === "CAP" && <><path d="M-30 -18V2L-25 -2V-16ZM30 -18V2L25 -2V-16Z" fill={hair} /><path d="M-29 -12C-14 -20 14 -20 29 -12V-6C14 -13 -14 -13 -29 -6Z" fill="#000" opacity="0.32" /></>}
      </g>
      {s.headgear !== "NONE" && <g transform={`translate(100 ${s.headgear === "CAP" ? 73 : 80}) scale(${(0.94 * w).toFixed(3)} 0.94)`}>
        {s.headgear === "CAP" ? <CapShape {...club} kit={kit} plain={props.small} /> : <HelmetShape {...club} kit={kit} plain={props.small} />}
      </g>}
    </g>
  );
}
