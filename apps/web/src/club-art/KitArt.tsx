import { useId, type ReactNode } from "react";
import { CrestShape } from "./CrestArt.js";
import { clubKit, patternPaths, SHIRT, type ClubRef, type Kit } from "./kit.js";
import { Lettering } from "./lettering.js";

const useArtId = () => `k${useId().replace(/\W/g, "")}`;
const Mirror = ({ children }: { children: ReactNode }) => <>{children}<g transform="translate(240 0) scale(-1 1)">{children}</g></>;

/** Collars in the shirt box. The dark shape is the inside of the neck. */
function Collar({ kit, back }: { kit: Kit; back: boolean }) {
  const { second, accent, dark, palette: { night } } = kit;
  const trim = kit.pattern === "yoke" || kit.pattern === "centre" ? accent : second;
  if (back) return (
    <g stroke={night} strokeWidth="1.4" strokeLinejoin="round">
      <path d="M82 19C98 9 142 9 158 19C146 30 94 30 82 19Z" fill={trim} /><path d="M88 19C102 14 138 14 152 19" fill="none" stroke={accent} strokeWidth="2.4" />
    </g>
  );
  const inside = <path d="M84 20C100 8 140 8 156 20C150 40 134 54 120 62C106 54 90 40 84 20Z" fill={night} stroke={night} strokeWidth="1.4" />;
  const nape = <path d="M88 18C102 10 138 10 152 18C140 23 100 23 88 18Z" fill={dark} />;
  switch (kit.collar) {
    case "polo": return (
      <g strokeLinejoin="round" stroke={night} strokeWidth="1.4">
        <path d="M84 20C100 8 140 8 156 20L120 50Z" fill={night} />{nape}
        <path d="M112 44H128V96H112Z" fill={trim} /><path d="M119 44H121V96H119Z" fill={accent} stroke="none" />
        <circle cx="120" cy="64" r="2.2" fill="#fff" stroke="none" /><circle cx="120" cy="82" r="2.2" fill="#fff" stroke="none" />
        <path d="M86 12C78 18 74 30 78 44L98 58L120 42C106 36 94 26 86 12ZM154 12C162 18 166 30 162 44L142 58L120 42C134 36 146 26 154 12Z" fill={trim} />
        <path d="M79 39L98 52L115 40M161 39L142 52L125 40" fill="none" stroke={accent} strokeWidth="2.2" />
      </g>
    );
    case "vee": return (
      <g strokeLinejoin="round">{inside}{nape}
        <path d="M84 20C90 44 106 62 120 74C134 62 150 44 156 20" fill="none" stroke={night} strokeWidth="12" /><path d="M84 20C90 44 106 62 120 74C134 62 150 44 156 20" fill="none" stroke={trim} strokeWidth="9.4" />
        <path d="M84 20C90 44 106 62 120 74C134 62 150 44 156 20" fill="none" stroke={accent} strokeWidth="2.4" />
      </g>
    );
    case "crew": return (
      <g>
        <path d="M84 20C100 8 140 8 156 20C152 46 88 46 84 20Z" fill={night} />{nape}
        <path d="M84 20C88 48 152 48 156 20" fill="none" stroke={night} strokeWidth="12.4" /><path d="M84 20C88 48 152 48 156 20" fill="none" stroke={trim} strokeWidth="9.8" /><path d="M84 20C88 48 152 48 156 20" fill="none" stroke={accent} strokeWidth="2.2" />
      </g>
    );
    case "stand": return (
      <g strokeLinejoin="round" stroke={night} strokeWidth="1.4">
        <path d="M86 10C100 2 140 2 154 10L156 30C146 38 128 40 120 48C112 40 94 38 84 30Z" fill={night} /><path d="M89 9C102 4 138 4 151 9C140 15 100 15 89 9Z" fill={dark} stroke="none" />
        <path d="M86 10C90 22 108 26 118 30V52C106 42 90 38 82 30ZM154 10C150 22 132 26 122 30V52C134 42 150 38 158 30Z" fill={trim} />
        <path d="M84 25C94 32 108 34 118 43M156 25C146 32 132 34 122 43" fill="none" stroke={accent} strokeWidth="2.4" /><path d="M120 30V92" stroke={night} strokeWidth="3" /><path d="M120 34V92" stroke="#dfe6ea" strokeWidth="1.4" strokeDasharray="1.6 1.6" /><path d="M118 88H122V98H118Z" fill="#dfe6ea" />
      </g>
    );
    case "wrap": return (
      <g strokeLinejoin="round">{inside}{nape}
        <path d="M156 20C148 48 132 60 106 78" fill="none" stroke={night} strokeWidth="13" /><path d="M156 20C148 48 132 60 106 78" fill="none" stroke={accent} strokeWidth="10.4" />
        <path d="M84 20C92 46 108 60 138 82" fill="none" stroke={night} strokeWidth="13" /><path d="M84 20C92 46 108 60 138 82" fill="none" stroke={trim} strokeWidth="10.4" />
      </g>
    );
  }
}

type ShirtProps = ClubRef & { kit?: Kit; back?: boolean; number?: number | undefined; crest?: boolean };

/** A shirt in its 240 by 250 box: cloth, printed pattern, folds, seams, collar, crest and number. */
export function ShirtShape(props: ShirtProps) {
  const id = useArtId();
  const kit = props.kit ?? clubKit(props.teamId, props.name, props.colours);
  const { night } = kit.palette;
  const print = patternPaths(kit).map(([colour, opacity, d], n) => <path key={n} d={d} fill={colour} opacity={opacity} />);
  const cuff = kit.pattern === "sleeves" ? kit.accent : kit.second;
  return (
    <g>
      <defs>
        <clipPath id={`${id}b`}><path d={SHIRT.body} /></clipPath>
        <clipPath id={`${id}s`}><path d={SHIRT.sleeve} /><path d={SHIRT.sleeve} transform="translate(240 0) scale(-1 1)" /></clipPath>
        <linearGradient id={`${id}l`} x1="0" x2="1" y1="0" y2="0">
          {[[0, "#000", 0.5], [0.14, "#000", 0.08], [0.3, "#fff", 0.2], [0.5, "#fff", 0.03], [0.7, "#fff", 0.14], [0.87, "#000", 0.14], [1, "#000", 0.55]].map(([o, c, a]) => <stop key={o} offset={o} stopColor={c as string} stopOpacity={a} />)}
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.16" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.32" /></linearGradient>
        <pattern id={`${id}m`} width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.7" fill="#000" opacity="0.16" /><circle cx="3" cy="3" r="0.7" fill="#fff" opacity="0.1" /></pattern>
      </defs>
      <path d={SHIRT.body} fill={night} stroke={night} strokeWidth="4" strokeLinejoin="round" />
      <Mirror><path d={SHIRT.sleeve} fill={night} stroke={night} strokeWidth="4" strokeLinejoin="round" /></Mirror>
      <g clipPath={`url(#${id}s)`}>
        <path d="M0 0H240V130H0Z" fill={kit.base} />{print}
        <Mirror>
          <path d={SHIRT.cuff} fill={cuff} /><path d="M10 93L8.5 96C20 105 34 112 50 116L51 113C36 109 21 102 10 93Z" fill={kit.accent} />
          {/* Under-arm shade and the folds that run from the shoulder to the cuff. */}
          <path d="M57 60C50 84 46 104 42 126L58 128V60Z" fill="#000" opacity="0.38" /><path d="M46 40C34 56 24 76 16 100L24 104C30 80 38 60 50 44Z" fill="#fff" opacity="0.18" /><path d="M50 62C42 78 36 94 32 112L36 114C42 96 48 82 54 70Z" fill="#000" opacity="0.2" />
        </Mirror>
        <path d="M0 0H240V130H0Z" fill={`url(#${id}m)`} />
      </g>
      <g clipPath={`url(#${id}b)`}>
        <path d="M40 0H200V250H40Z" fill={kit.base} />{print}
        <path d="M40 0H200V250H40Z" fill={`url(#${id}m)`} />
        <path d="M40 0H200V250H40Z" fill={`url(#${id}l)`} /><path d="M40 0H200V250H40Z" fill={`url(#${id}v)`} />
        {/* Hanging folds: a soft dark crease beside a soft light one. */}
        <path d="M57 98C74 128 78 176 70 240L80 242C88 180 82 132 57 98ZM183 98C168 130 162 180 170 240L160 242C152 184 160 134 183 98ZM104 176C108 200 106 224 102 244L110 244C114 222 112 198 104 176Z" fill="#000" opacity="0.2" />
        <path d="M66 112C86 140 92 184 84 242L92 243C98 184 90 144 66 112ZM174 112C156 144 150 190 156 242L149 243C142 186 150 146 174 112ZM132 160C140 190 140 220 136 243L142 243C146 216 144 186 132 160Z" fill="#fff" opacity="0.13" />
        <path d="M52 228C90 238 150 238 188 228" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1.2" /><path d="M52 230C90 240 150 240 188 230" fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="1" />
      </g>
      <Mirror><path d="M52 34C57 58 57 78 57 100" fill="none" stroke={night} strokeOpacity="0.75" strokeWidth="1.6" /><path d="M54 34C59 58 59 78 59 100" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" /></Mirror>
      {props.back && <Lettering text={String(props.number ?? 26)} x={120} y={118} width={88} height={84} layers={[[kit.inkEdge, 3.4], [kit.ink, 2]]} />}
      <Collar kit={kit} back={!!props.back} />
      {!props.back && props.crest !== false && <g transform="translate(151 86) scale(0.33)"><CrestShape teamId={props.teamId} name={props.name} colours={props.colours} detail /></g>}
      {!props.back && props.number !== undefined && <Lettering text={String(props.number)} x={88} y={86} width={27} height={23} layers={[[kit.inkEdge, 4.6], [kit.ink, 2.1]]} />}
    </g>
  );
}

/** Cap and helmet are drawn round a head centred on 0, 0 that is 60 wide, so a portrait can wear them. */
export function CapShape(props: ClubRef & { kit?: Kit; plain?: boolean | undefined }) {
  const id = useArtId();
  const kit = props.kit ?? clubKit(props.teamId, props.name, props.colours);
  const { night } = kit.palette;
  const cloth = kit.cap ?? { light: kit.light, base: kit.base, dark: kit.dark, peak: kit.second };
  return (
    <g strokeLinejoin="round">
      <defs>
        <radialGradient id={`${id}d`} cx="0.36" cy="0.2" r="0.95"><stop offset="0" stopColor={cloth.light} /><stop offset="0.45" stopColor={cloth.base} /><stop offset="1" stopColor={cloth.dark} /></radialGradient>
        <linearGradient id={`${id}p`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.3" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.5" /></linearGradient>
      </defs>
      <path d="M-37 -10C-42 -48 -20 -62 0 -62C20 -62 42 -48 37 -10C14 -17 -14 -17 -37 -10Z" fill={`url(#${id}d)`} stroke={night} strokeWidth="2" />
      <path d="M-14 -60C-22 -46 -24 -30 -23 -14M14 -60C22 -46 24 -30 23 -14" fill="none" stroke={kit.second} strokeWidth="1.8" /><path d="M-30 -50C-36 -36 -36 -22 -34 -12M30 -50C36 -36 36 -22 34 -12" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="1.4" />
      <circle cx="0" cy="-62" r="3.4" fill={kit.accent} stroke={night} strokeWidth="1.2" />
      <g transform="translate(0 -36) scale(0.27)"><CrestShape teamId={props.teamId} name={props.name} colours={props.colours} detail={!props.plain} /></g>
      <path d="M-38 -11C-14 -19 14 -19 38 -11L37 -7C14 -14 -14 -14 -37 -7Z" fill={kit.accent} stroke={night} strokeWidth="1" />
      <path d="M-37 -9C-14 -17 14 -17 37 -9C44 -4 46 2 42 5C26 -5 -26 -5 -42 5C-46 2 -44 -4 -37 -9Z" fill={cloth.peak} stroke={night} strokeWidth="2" />
      <path d="M-37 -9C-14 -17 14 -17 37 -9C44 -4 46 2 42 5C26 -5 -26 -5 -42 5C-46 2 -44 -4 -37 -9Z" fill={`url(#${id}p)`} />
      <path d="M-38 -4C-16 -11 16 -11 38 -4" fill="none" stroke={night} strokeOpacity="0.5" strokeWidth="0.9" strokeDasharray="2.4 1.6" />
    </g>
  );
}

export function HelmetShape(props: ClubRef & { kit?: Kit; plain?: boolean | undefined }) {
  const id = useArtId();
  const kit = props.kit ?? clubKit(props.teamId, props.name, props.colours);
  const { night } = kit.palette;
  const shell = "M-42 6C-48 -46 -26 -66 0 -66C26 -66 48 -46 42 6L34 10C36 -8 32 -16 26 -18H-26C-32 -16 -36 -8 -34 10Z";
  const bars = "M-36 8C-20 15 20 15 36 8M-37 17C-20 25 20 25 37 17M-34 26C-18 35 18 35 34 26M-26 36C-14 42 14 42 26 36M0 13V41M-18 10V39M18 10V39";
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <radialGradient id={`${id}h`} cx="0.34" cy="0.18" r="0.95"><stop offset="0" stopColor={kit.light} /><stop offset="0.4" stopColor={kit.base} /><stop offset="1" stopColor={kit.dark} /></radialGradient>
        <linearGradient id={`${id}p`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></linearGradient>
      </defs>
      <path d={bars} fill="none" stroke={night} strokeWidth="4.6" /><path d={bars} fill="none" stroke="#aeb9c1" strokeWidth="2.8" /><path d={bars} fill="none" stroke="#fff" strokeWidth="0.9" transform="translate(-0.5 -0.7)" />
      <path d={shell} fill={`url(#${id}h)`} stroke={night} strokeWidth="2.2" />
      <path d="M-7 -65.5C-11 -50 -12 -34 -11 -19H11C12 -34 11 -50 7 -65.5C3 -66.2 -3 -66.2 -7 -65.5Z" fill={kit.second} opacity="0.95" /><path d="M-11 -64.8C-16 -50 -16.5 -34 -15.5 -19H-12.5C-13.5 -34 -12.5 -50 -8.5 -65.3ZM11 -64.8C16 -50 16.5 -34 15.5 -19H12.5C13.5 -34 12.5 -50 8.5 -65.3Z" fill={kit.accent} />
      <path d="M-34 -36C-31 -44 -26 -50 -20 -54L-18 -50C-23 -46 -27 -41 -30 -34ZM34 -36C31 -44 26 -50 20 -54L18 -50C23 -46 27 -41 30 -34Z" fill={night} />
      <path d="M-34 -26C-32 -46 -20 -57 -8 -61C-22 -50 -28 -40 -29 -24Z" fill="#fff" opacity="0.42" />
      <g transform="translate(0 -39) scale(0.25)"><CrestShape teamId={props.teamId} name={props.name} colours={props.colours} detail={!props.plain} /></g>
      <path d="M-37 -20C-14 -28 14 -28 37 -20C44 -14 46 -9 42 -7C24 -16 -24 -16 -42 -7C-46 -9 -44 -14 -37 -20Z" fill={kit.second} stroke={night} strokeWidth="2" /><path d="M-37 -20C-14 -28 14 -28 37 -20C44 -14 46 -9 42 -7C24 -16 -24 -16 -42 -7C-46 -9 -44 -14 -37 -20Z" fill={`url(#${id}p)`} />
      <path d="M-42 4C-46 12 -46 22 -42 30L-34 26V8ZM42 4C46 12 46 22 42 30L34 26V8Z" fill={kit.dark} stroke={night} strokeWidth="1.8" /><circle cx="-39" cy="13" r="2.4" fill={kit.accent} /><circle cx="39" cy="13" r="2.4" fill={kit.accent} />
    </g>
  );
}

/** Batting pad in a 60 by 150 box. */
function PadShape({ kit }: { kit: Kit }) {
  const { night } = kit.palette;
  return (
    <g strokeLinejoin="round" stroke={night} strokeWidth="2">
      <path d="M8 28C4 8 18 0 30 0C42 0 56 8 52 28L56 44C52 80 52 110 54 140C40 152 20 152 6 140C8 110 8 80 4 44Z" fill="#f6f3ea" />
      <path d="M13 60C12 90 13 114 14 142M24 60C23 92 24 118 24 147M36 60C37 92 36 118 36 147M47 60C48 90 47 114 46 142" fill="none" stroke="#b9b4a4" strokeWidth="1.6" />
      <path d="M4 36C18 44 42 44 56 36V58C42 66 18 66 4 58Z" fill={kit.base} /><path d="M4 43C18 51 42 51 56 43V48C42 56 18 56 4 48Z" fill={kit.second} stroke="none" />
      <path d="M12 26C10 12 20 6 30 6C40 6 50 12 48 26C40 32 20 32 12 26Z" fill="#fff" stroke="#b9b4a4" strokeWidth="1.4" /><path d="M7 126C22 134 38 134 53 126L54 140C40 152 20 152 6 140Z" fill={kit.base} /><path d="M7 122C22 130 38 130 53 122V126C38 134 22 134 7 126Z" fill={kit.accent} stroke="none" />
      <path d="M44 4C54 10 55 20 52 28L56 44C52 80 52 110 54 140C50 144 46 146 42 148C44 110 46 70 44 4Z" fill="#000" opacity="0.14" stroke="none" />
    </g>
  );
}
/** A batting glove, fingers up, in a 60 by 80 box. */
function BattingGloveShape({ kit }: { kit: Kit }) {
  const { night } = kit.palette;
  return (
    <g strokeLinejoin="round" stroke={night} strokeWidth="1.8">
      <path d="M10 44C0 40 -4 28 2 20C8 18 14 24 18 34Z" fill="#f6f3ea" />
      <path d="M12 8C12 0 21 0 21 8V36H12ZM22 4C22 -4 32 -4 32 4V36H22ZM33 6C33 -2 43 -2 43 6V36H33ZM44 12C44 5 53 5 53 12V38H44Z" fill="#f6f3ea" />
      <path d="M12 14H21M12 23H21M22 11H32M22 21H32M33 13H43M33 22H43M44 19H53M44 28H53" stroke={kit.base} strokeWidth="2.6" />
      <path d="M10 34H54L52 60H14Z" fill={kit.base} /><path d="M16 38H50V44H16ZM17 48H49V53H17Z" fill="#f6f3ea" stroke="none" /><path d="M12 60H54V74C40 80 26 80 12 74Z" fill={kit.second} /><path d="M12 65H54V69H12Z" fill={kit.accent} stroke="none" />
    </g>
  );
}
/** A keeper's glove in the same box: broad, webbed, with a deep cuff. */
function KeeperGloveShape({ kit }: { kit: Kit }) {
  const { night } = kit.palette;
  return (
    <g strokeLinejoin="round" stroke={night} strokeWidth="1.8">
      <path d="M6 42C-8 34 -10 16 -2 8C6 6 10 14 12 22L16 6Z" fill={kit.accent} /><path d="M2 38C-6 30 -8 16 -2 8C6 6 12 16 16 30Z" fill={kit.base} />
      <path d="M14 12C13 0 24 -2 25 8L26 4C26 -6 37 -6 37 4L38 8C39 -2 50 0 49 12L54 18C58 12 64 18 61 26L54 54H12Z" fill={kit.base} />
      <path d="M25 8V28M37 6V28M49 12L48 30" fill="none" stroke={kit.dark} strokeWidth="2" /><path d="M18 32C28 26 42 26 51 32L49 50H19Z" fill={kit.second} /><path d="M22 36L46 46M46 36L22 46" stroke={kit.accent} strokeWidth="2.2" />
      <path d="M10 54H56L60 78C42 84 24 84 6 78Z" fill={kit.accent} /><path d="M9 62H57L58.5 68H8Z" fill={kit.second} stroke="none" />
    </g>
  );
}
function BatShape({ kit }: { kit: Kit }) {
  const { night } = kit.palette;
  return (
    <g strokeLinejoin="round" stroke={night} strokeWidth="1.8">
      <path d="M-4 -70H4V-20H-4Z" fill={kit.accent} /><path d="M-4 -60L4 -56M-4 -50L4 -46M-4 -40L4 -36M-4 -30L4 -26" stroke={night} strokeWidth="1.2" />
      <path d="M-4 -22C-6 -12 -14 -14 -14 -4V112C-14 122 14 122 14 112V-4C14 -14 6 -12 4 -22Z" fill="#e9cf98" /><path d="M2 -14C8 -12 14 -12 14 -4V112C14 118 6 120 2 120Z" fill="#c89f5c" stroke="none" />
      <path d="M-14 8H14V40L0 52L-14 40Z" fill={kit.base} /><path d="M-14 14H14V20H-14Z" fill={kit.second} stroke="none" /><path d="M-9 60V108M-4 58V112" stroke="#b98f4e" strokeWidth="0.8" fill="none" />
    </g>
  );
}

const Ground = ({ id, cx, cy, rx }: { id: string; cx: number; cy: number; rx: number }) => <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.09} fill={`url(#${id}q)`} />;

export type KitView = "shirt" | "back" | "pair" | "locker";

/** A club's gear: one shirt, the home and alternate shirts together, or everything laid out as in a dressing room. */
export function KitArt(props: ClubRef & { view: KitView; number?: number | undefined; kit?: Kit }) {
  const id = useArtId();
  const club = { teamId: props.teamId, name: props.name, colours: props.colours };
  const kit = props.kit ?? clubKit(club.teamId, club.name, club.colours);
  const shade = <defs><radialGradient id={`${id}q`}><stop offset="0" stopColor="#000" stopOpacity="0.6" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient></defs>;
  if (props.view === "shirt" || props.view === "back") return <ShirtShape {...club} kit={kit} back={props.view === "back"} number={props.number} />;
  if (props.view === "pair") {
    const other = clubKit(club.teamId, club.name, club.colours, "alternate");
    return (
      <g>{shade}<Ground id={id} cx={190} cy={262} rx={180} />
        <g transform="translate(158 20) rotate(5 120 125) scale(0.9)"><ShirtShape {...club} kit={other} /></g>
        <g transform="translate(4 4) rotate(-3 120 125)"><ShirtShape {...club} kit={kit} number={props.number} /></g>
      </g>
    );
  }
  return (
    <g>{shade}<Ground id={id} cx={210} cy={336} rx={220} />
      <g transform="translate(398 176) rotate(11) scale(1.34)"><BatShape kit={kit} /></g>
      <g transform="translate(334 158) rotate(4) scale(1.14)"><PadShape kit={kit} /></g><g transform="translate(284 164) rotate(-3) scale(1.14)"><PadShape kit={kit} /></g>
      <g transform="translate(6 6) rotate(-3 120 125) scale(1.24)"><ShirtShape {...club} kit={kit} number={props.number} /></g>
      <g transform="translate(342 112) rotate(5) scale(1.34)"><HelmetShape {...club} kit={kit} /></g>
      <g transform="translate(62 318) rotate(-7) scale(1.24)"><CapShape {...club} kit={kit} /></g>
      <g transform="translate(140 258) rotate(-10)"><KeeperGloveShape kit={kit} /></g><g transform="translate(276 258) rotate(12) scale(-1 1)"><KeeperGloveShape kit={kit} /></g>
      <g transform="translate(330 264) rotate(12)"><BattingGloveShape kit={kit} /></g>
    </g>
  );
}
