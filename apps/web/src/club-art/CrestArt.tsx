import { useId, type ReactNode } from "react";
import { clubColours, clubDesign, SHAPES, type FieldId, type Finish } from "./designs.js";
import { Lettering, ribbonName } from "./lettering.js";
import { motifLayers, type Layer, type MotifId } from "./motifs.js";
import { clubPalette, inkOn, type ClubPalette } from "./palette.js";

/** Below this height a crest is drawn plainer and bolder, so it still reads in a table row. */
export const DETAIL_HEIGHT = 46;
const RIBBON_HEIGHT = 100;

/** Resolves an emblem's one-letter paints. */
export function paints(p: ClubPalette, id: string | null): (key: string) => string {
  const [light, mid, dark] = p.metal;
  const map: Record<string, string> = {
    g: id ? `url(#${id}m)` : mid, h: light, d: dark, p: p.main, P: p.bright, q: p.night, s: p.trim, S: p.trimDark,
    a: p.accent, A: p.accentDark, w: "#ffffff", k: p.night,
  };
  return (key) => map[key] ?? key;
}

function layerPaths(layer: Layer, attrs: (shaded: boolean) => Record<string, unknown>, key: number): ReactNode[] {
  return layer.turns.flatMap((turn, t) => (layer.mirror ? [false, true] : [false]).map((flip) => (
    <path
      key={`${key}-${t}-${flip}`}
      d={layer.path}
      transform={`${turn ? `rotate(${turn}) ` : ""}${flip ? "scale(-1 1)" : ""}`.trim() || undefined}
      {...attrs(flip && layer.mirror === "+")}
    />
  )));
}

/** An emblem on its own: cast shadow, dark edge, then the paints, with the right side of mirrored parts in shade. */
export function Emblem(props: { motif: MotifId; palette: ClubPalette; id: string | null; edge: number; stitched?: boolean }) {
  const layers = motifLayers(props.motif);
  const paint = paints(props.palette, props.id);
  const outline = (layer: Layer, key: number, colour: string, extra: number) =>
    layerPaths(layer, () => ({ fill: layer.width ? "none" : colour, stroke: colour, strokeWidth: layer.width + extra }), key);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {props.id && <g transform="translate(2 4)" opacity="0.42">{layers.map((l, i) => outline(l, i, "#000", props.edge))}</g>}
      {layers.map((l, i) => outline(l, i, props.palette.night, props.edge))}
      {layers.map((l, i) => layerPaths(l, () => (l.width ? { fill: "none", stroke: paint(l.paint), strokeWidth: l.width } : { fill: paint(l.paint) }), i)
        .concat(l.mirror === "+" && !l.width ? [<path key={`${i}s`} d={l.path} transform="scale(-1 1)" fill="#000" opacity="0.2" />] : []))}
      {props.stitched && props.id && layers.filter((l) => !l.width).map((l, i) => layerPaths(l, () => ({ fill: `url(#${props.id}t)` }), i))}
    </g>
  );
}

/** What is painted on the shield behind the emblem, as [paint, opacity, path]. */
function field(id: FieldId): [string, number, string][] {
  const wedge = (n: number, share: number) => Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n, b = a + (2 * Math.PI * share) / n, at = (t: number) => `${(90 * Math.sin(t)).toFixed(1)} ${(-90 * Math.cos(t)).toFixed(1)}`;
    return `M0 0L${at(a)}L${at(b)}Z`;
  }).join("");
  const wave = (y: number) => `M-60 ${y}C-50 ${y - 7} -40 ${y - 7} -30 ${y}S-10 ${y + 7} 0 ${y}S20 ${y - 7} 30 ${y}S50 ${y + 7} 60 ${y}V70H-60Z`;
  switch (id) {
    case "plain": return [];
    case "rays": return [["P", 0.75, wedge(16, 0.5)]];
    case "gyron": return [["q", 0.6, wedge(8, 0.5)], ["P", 0.28, wedge(16, 0.12)]];
    case "pale": return [["s", 1, "M-22 -70H22V70H-22Z"], ["g", 1, "M-26 -70H-22V70H-26ZM22 -70H26V70H22Z"]];
    case "bend": return [["s", 1, "M-60 -34L-34 -60L60 34L34 60Z"], ["P", 0.9, "M-60 -22L-60 -14L14 60H22ZM60 22V14L-14 -60H-22Z"]];
    case "chevron": return [["s", 1, "M-60 46L0 -4L60 46V74L0 24L-60 74Z"], ["P", 0.9, "M-60 36L0 -14L60 36V42L0 -8L-60 42Z"]];
    case "fess": return [["s", 1, "M-60 -14H60V22H-60Z"], ["g", 1, "M-60 -18H60V-14H-60ZM-60 22H60V26H-60Z"]];
    case "chief": return [["s", 1, "M-60 -70H60V-22H-60Z"], ["g", 1, "M-60 -22H60V-18H-60Z"], ["P", 0.45, "M-60 10H60V22H-60ZM-60 34H60V46H-60Z"]];
    case "quarters": return [["s", 1, "M-60 -70H0V0H-60ZM0 0H60V70H0Z"], ["g", 1, "M-1.5 -70H1.5V70H-1.5ZM-60 -1.5H60V1.5H-60Z"]];
    case "split": return [["s", 1, "M0 -70H60V70H0Z"], ["g", 1, "M-1.5 -70H1.5V70H-1.5Z"]];
    case "hoops": return [["s", 0.9, "M-60 -40H60V-24H-60ZM-60 -8H60V8H-60ZM-60 24H60V40H-60Z"]];
    case "stripes": return [["P", 0.8, "M-44 -70H-32V70H-44ZM-20 -70H-8V70H-20ZM8 -70H20V70H8ZM32 -70H44V70H32Z"]];
    case "checks": return [["P", 0.55, Array.from({ length: 40 }, (_, i) => { const r = Math.floor(i / 4), x = -60 + (i % 4) * 32 + (r % 2) * 16; return `M${x} ${-70 + r * 14}h16v14h-16Z`; }).join("")]];
    case "waves": return [["P", 0.55, wave(6)], ["p", 1, wave(16)], ["s", 0.9, wave(28)], ["p", 1, wave(33)], ["P", 0.8, wave(44)]];
    case "hills": return [["h", 0.2, "M0 -34A30 30 0 1 0 .1 -34Z"], ["P", 0.75, "M-60 8C-40 -14 -20 -10 0 6C20 -12 44 -10 60 4V70H-60Z"], ["q", 0.6, "M-60 26C-36 10 -10 18 8 28C28 14 44 18 60 26V70H-60Z"]];
    case "night": return [["q", 0.7, "M-60 -70H60V-6C30 -18 -30 -18 -60 -6Z"], ["h", 0.95, [[-34, -34, 1.6], [-22, -46, 1], [30, -40, 1.7], [38, -18, 1.1], [-38, -10, 1.2], [14, -48, 1.1], [-40, 14, 1], [40, 8, 1.5], [-30, 30, 1.2], [32, 30, 1]].map(([x, y, r]) => `M${x} ${y! - r! * 3}L${x! + r!} ${y! - r!}L${x! + r! * 3} ${y}L${x! + r!} ${y! + r!}L${x} ${y! + r! * 3}L${x! - r!} ${y! + r!}L${x! - r! * 3} ${y}L${x! - r!} ${y! - r!}Z`).join("")]];
    case "rings": return [["P", 0.6, "M0 -46A46 46 0 1 0 .1 -46ZM0 -39A39 39 0 1 1 -.1 -39Z"], ["q", 0.35, "M0 -30A30 30 0 1 0 .1 -30Z"]];
    case "lozenge": return [["P", 0.4, Array.from({ length: 50 }, (_, i) => { const r = Math.floor(i / 5), x = -54 + (i % 5) * 26 + (r % 2) * 13; return `M${x} ${-66 + r * 14}l6.5 14l-6.5 14l-6.5 -14Z`; }).join("")]];
    case "saltire": return [["s", 0.95, "M-60 -66L-44 -70L0 -14L44 -70L60 -66L12 0L60 66L44 70L0 14L-44 70L-60 66L-12 0Z"]];
    case "pile": return [["s", 1, "M-44 -70H44L0 58Z"], ["p", 1, "M-32 -70H32L0 36Z"]];
  }
}

type CrestProps = { teamId: string; name: string; colours?: readonly string[] | undefined };

/** The crest in a -56 to 56 by -66 to 66 box, to place inside any drawing (a shirt, a cap, a page). */
/** Emblems that are a view with a floor: kept inside the shield, where the others may overlap its rim. */
const LANDSCAPES: ReadonlySet<string> = new Set(["valley", "peaks", "bridge", "volcano", "breaker"]);

export function CrestShape(props: CrestProps & { detail: boolean; ribbon?: boolean; flat?: boolean }) {
  const id = `c${useId().replace(/\W/g, "")}`;
  const d = clubDesign(props.teamId, props.name);
  const p = clubPalette(clubColours(props.teamId, props.colours, props.name), d.accent, d.metal);
  const [light, mid, dark, deepest] = p.metal;
  const outline = SHAPES[d.shape];
  const paint = paints(p, id);
  const ribbon = props.ribbon ? ribbonName(props.name) : "";
  const scale = props.detail ? d.scale * (ribbon ? 0.96 : 1.04) : d.scale * 1.2;
  const dy = props.detail ? d.dy - (ribbon ? 9 : 0) : d.dy;
  return (
    <g>
      <defs>
        <clipPath id={`${id}c`}><path d={outline} /></clipPath>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          {[[0, light], [0.22, mid], [0.42, dark], [0.55, light], [0.74, mid], [1, dark]].map(([o, colour]) => <stop key={o} offset={o} stopColor={colour as string} />)}
        </linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0.25" y2="1">
          {[[0, light], [0.45, mid], [1, dark]].map(([o, colour]) => <stop key={o} offset={o} stopColor={colour as string} />)}
        </linearGradient>
        <radialGradient id={`${id}f`} cx="0.4" cy="0.25" r="0.95">
          <stop offset="0" stopColor={p.bright} /><stop offset="0.45" stopColor={p.main} /><stop offset="1" stopColor={p.deep} />
        </radialGradient>
        {props.detail && (
          <>
            <radialGradient id={`${id}v`} cx="0.5" cy="0.42" r="0.62"><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.55" /></radialGradient>
            <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={d.finish === "stitch" ? 0.1 : 0.38} /><stop offset="1" stopColor="#fff" stopOpacity="0.02" /></linearGradient>
            <pattern id={`${id}t`} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
              <path d="M0 .6H2.6" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.7" /><path d="M0 1.7H2.6" stroke="#000" strokeOpacity="0.26" strokeWidth="0.7" />
            </pattern>
          </>
        )}
      </defs>
      {props.detail && !props.flat && <path d={outline} transform="translate(1.5 4)" fill="#000" opacity="0.45" stroke="#000" strokeWidth="9" strokeLinejoin="round" />}
      {/* The rim: dark edge, then metal, then a bright bevel line. */}
      <path d={outline} fill={deepest} stroke={deepest} strokeWidth={props.detail ? 11 : 10} strokeLinejoin="round" />
      <path d={outline} fill="none" stroke={props.detail ? `url(#${id}r)` : mid} strokeWidth={props.detail ? 8.5 : 6.5} strokeLinejoin="round" />
      {props.detail && <path d={outline} fill="none" stroke={light} strokeOpacity="0.85" strokeWidth="1" strokeLinejoin="round" transform="scale(1.045)" />}
      <g clipPath={`url(#${id}c)`}>
        <g transform={props.detail ? "scale(0.93)" : undefined}>
          <path d={outline} fill={`url(#${id}f)`} />
        </g>
        <g>
          {field(d.field).map(([key, opacity, path], n) => <path key={n} d={path} fill={key === "g" ? `url(#${id}m)` : paint(key)} opacity={opacity} />)}
        </g>
        {props.detail && d.finish === "stitch" && <path d={outline} fill={`url(#${id}t)`} opacity="0.55" />}
        {props.detail && <path d={outline} fill={`url(#${id}v)`} />}
        {props.detail && <path d={outline} fill="none" stroke={deepest} strokeWidth="10" strokeLinejoin="round" />}
        {props.detail && <path d={outline} transform="scale(0.88)" fill="none" stroke={d.finish === "stitch" ? p.trim : `url(#${id}r)`} strokeWidth="1.8" strokeDasharray={d.finish === "stitch" ? "4 2.4" : undefined} strokeLinejoin="round" />}
      </g>
      <g clipPath={LANDSCAPES.has(d.motif) ? `url(#${id}c)` : undefined}><g transform={`translate(0 ${dy}) scale(${scale})`}>
        <Emblem motif={d.motif} palette={p} id={props.detail ? id : null} edge={props.detail ? 4.5 : 6} stitched={d.finish === "stitch"} />
      </g></g>
      {props.detail && d.finish !== "stitch" && (
        <g clipPath={`url(#${id}c)`}><path d="M-60 -70H60V-26C24 -6 -20 -20 -60 12Z" fill={`url(#${id}g)`} /></g>
      )}
      {ribbon && <NamePlate text={ribbon} finish={d.finish} palette={p} id={id} />}
    </g>
  );
}

/** The club's name across the foot of a large crest: a silk ribbon, a riveted metal plate or a sewn cloth tab. */
function NamePlate({ text, finish, palette: p, id }: { text: string; finish: Finish; palette: ClubPalette; id: string }) {
  const [light, , , deepest] = p.metal;
  const ink = (on: string) => (inkOn(on) === "#ffffff" ? "#ffffff" : p.night);
  if (finish === "metal") {
    const plate = "M-52 38H52L60 48L52 58H-52L-60 48Z";
    return (
      <g strokeLinejoin="round">
        <path d={plate} fill="#000" opacity="0.45" transform="translate(1 3)" />
        <path d={plate} fill={`url(#${id}r)`} stroke={deepest} strokeWidth="2.4" />
        <path d="M-49.500 40.500H49.500L55.500 48L49.500 55.500H-49.500L-55.500 48Z" fill={p.night} stroke={light} strokeWidth="0.8" />
        <Lettering text={text} x={0} y={48} width={92} height={8.4} layers={[[light, 2]]} />
      </g>
    );
  }
  if (finish === "stitch") {
    const tab = "M-55 40C-20 35 20 35 55 40V57C20 61 -20 61 -55 57Z";
    return (
      <g strokeLinejoin="round">
        <path d={tab} fill="#000" opacity="0.42" transform="translate(1 3)" />
        <path d={tab} fill={p.trim} stroke={deepest} strokeWidth="2.4" />
        <path d={tab} fill={`url(#${id}t)`} opacity="0.6" />
        <path d="M-52.500 42C-20 37.500 20 37.500 52.500 42V55C20 58.500 -20 58.500 -52.500 55Z" fill="none" stroke={ink(p.trim)} strokeOpacity="0.55" strokeWidth="1" strokeDasharray="3 2" />
        <Lettering text={text} x={0} y={48.2} width={94} height={8.6} bow={-3.5} layers={[[ink(p.trim), 2.1]]} />
      </g>
    );
  }
  return (
    <g strokeLinejoin="round">
      <path d="M-54 38L-66 53L-53 52L-46 61L-40 44ZM54 38L66 53L53 52L46 61L40 44Z" fill={p.trimDark} stroke={deepest} strokeWidth="2.2" />
      <path d="M-57 33C-30 43 30 43 57 33V50C30 60 -30 60 -57 50Z" fill="#000" opacity="0.4" transform="translate(1 3)" />
      <path d="M-57 33C-30 43 30 43 57 33V50C30 60 -30 60 -57 50Z" fill={p.trim} stroke={`url(#${id}r)`} strokeWidth="2.2" />
      <path d="M-55 36C-30 45 30 45 55 36" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
      <Lettering text={text} x={0} y={49.2} width={96} height={9} bow={7.5} layers={[[ink(p.trim), 2.1]]} />
    </g>
  );
}

/** A club's crest at any size. Width is worked out from the height. */
export function CrestArt(props: CrestProps & { size: number; ribbon?: boolean }) {
  const detail = props.size >= DETAIL_HEIGHT;
  const ribbon = props.ribbon ?? props.size >= RIBBON_HEIGHT;
  return <g><CrestShape teamId={props.teamId} name={props.name} colours={props.colours} detail={detail} ribbon={detail && ribbon} /></g>;
}
