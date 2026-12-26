import type { CSSProperties, ReactNode } from "react";
import { CrestArt } from "./CrestArt.js";
import { clubColours, clubDesign } from "./designs.js";
import { KitArt } from "./KitArt.js";
import { matchKits, type ClubRef, type Kit } from "./kit.js";
import { clubPalette } from "./palette.js";

/** Large club pictures for the big moments. All decoration: the words beside them carry the meaning. */
const SCENE: CSSProperties = { display: "flex", alignItems: "center", overflow: "hidden", position: "relative", isolation: "isolate" };

const palette = (club: ClubRef) => {
  const d = clubDesign(club.teamId, club.name);
  return clubPalette(clubColours(club.teamId, club.colours, club.name), d.accent, d.metal);
};

function Art({ box, height, children, style }: { box: readonly [number, number, number, number]; height: number; children: ReactNode; style?: CSSProperties }) {
  return <svg width={(height * box[2]) / box[3]} height={height} viewBox={box.join(" ")} style={{ flex: "none", ...style }}>{children}</svg>;
}
const Crest = ({ club, height }: { club: ClubRef; height: number }) => (
  <Art box={[-68, -70, 136, 140]} height={height}><CrestArt {...club} size={height} ribbon={height >= 96} /></Art>
);

/** One club: its crest, its gear laid out and its two shirts, under floodlight beams in the club's colour. */
export function ClubBanner({ club, height }: { club: ClubRef; height: number }) {
  const p = palette(club);
  const beams = `repeating-linear-gradient(112deg, transparent 0 90px, ${p.main} 91px 150px, transparent 151px 180px, ${p.main} 181px 200px, transparent 201px 330px)`;
  return (
    <div style={{ ...SCENE, height, justifyContent: "space-around", flexWrap: "wrap", gap: "0 12px", borderRadius: 12, border: `1px solid ${p.metal[2]}`, borderBottom: `4px solid ${p.accent}`, background: `radial-gradient(ellipse at 22% 30%, ${p.main}, ${p.deep} 48%, ${p.night})` }}>
      <div style={{ position: "absolute", inset: 0, zIndex: -1, opacity: 0.35, background: beams }} />
      <Crest club={club} height={height * 0.94} />
      <Art box={[-14, 2, 452, 360]} height={height * 0.88}><KitArt {...club} view="locker" number={26} /></Art>
      <Art box={[-4, -6, 392, 282]} height={height * 0.84}><KitArt {...club} view="pair" /></Art>
    </div>
  );
}

/** Two clubs before or after a match: crests in the middle, shirts outside, the second side in its other shirt on a clash. */
export function MatchUp({ clubs, height }: { clubs: readonly [ClubRef, ClubRef]; height: number }) {
  const kits = matchKits(clubs[0], clubs[1]);
  // Each shirt sits in the room beside the crests. Where it does not fit whole it wraps below the edge, out of sight.
  const shirt = (club: ClubRef, kit: Kit, side: number) => (
    <div style={{ flex: "1 1 0", minWidth: 0, height, overflow: "hidden", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: side < 0 ? "flex-end" : "flex-start" }}><i style={{ width: 0, height: "100%" }} />
    <Art box={[-6, -4, 252, 256]} height={height * 0.92} style={{ transform: `rotate(${side * 4}deg)`, flex: "none" }}><KitArt {...club} view="shirt" kit={kit} /></Art></div>
  );
  return (
    <div style={{ ...SCENE, height, width: "100%", justifyContent: "center" }}>
      {shirt(clubs[0], kits[0], -1)}
      <Crest club={clubs[0]} height={height * 0.8} />
      <svg width={height * 0.2} height={height * 0.24} viewBox="0 0 40 48" style={{ flex: "none", margin: "0 2px" }}><path d="M4 8L20 42L36 8" fill="none" stroke="#1a1206" strokeWidth="13" strokeLinejoin="round" /><path d="M4 8L20 42L36 8" fill="none" stroke="#f3d48a" strokeWidth="7" strokeLinejoin="round" /></svg>
      <Crest club={clubs[1]} height={height * 0.8} />
      {shirt(clubs[1], kits[1], 1)}
    </div>
  );
}
