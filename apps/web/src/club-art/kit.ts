import { CLUB_CAPS, clubColours, clubDesign, type CollarId, type PatternId } from "./designs.js";
import { clubPalette, colourDistance, contrast, fromHsl, inkOn, luminance, toHsl, type ClubPalette } from "./palette.js";

/**
 * A club's shirts as plain data: colours, pattern paths and collar. No React here, so the match view can paint the same
 * kit on a canvas (`new Path2D(path)`), clipped to `SHIRT.body` and the sleeves in the same 240 by 250 box.
 */
export type Kit = {
  which: "home" | "alternate";
  base: string; light: string; dark: string; second: string; accent: string;
  /** The printed pattern's two colours: bold at home, tonal on the alternate so the two shirts never look alike. */
  print: string; printLine: string;
  /** The number and lettering colour, always at least 4.5 to 1 on the shirt's base colour. */
  ink: string; inkEdge: string;
  pattern: PatternId; collar: CollarId; palette: ClubPalette;
  /** The cap's own colours, for a club whose cap is not in its shirt's. */
  cap?: (typeof CLUB_CAPS)[string];
};

export const SHIRT = {
  body: "M84 20C96 34 144 34 156 20L188 34C184 58 183 76 183 96C182 140 184 192 188 234C150 244 90 244 52 234C56 192 58 140 57 96C57 76 56 58 52 34Z",
  sleeve: "M52 34C36 42 22 64 4 106C16 116 30 122 46 126L57 100C57 76 56 58 52 34Z",
  cuff: "M8.5 96L4 106C16 116 30 122 46 126L50 116C34 112 20 105 8.5 96Z",
} as const;

export function clubKit(teamId: string, name: string, colours: readonly string[] | undefined, which: Kit["which"] = "home"): Kit {
  const d = clubDesign(teamId, name);
  const p = clubPalette(clubColours(teamId, colours, name), d.accent, d.metal);
  const home = which === "home";
  // The alternate swaps cloth and pattern: a light shirt for most clubs, a dark one for the few whose second colour is dark.
  const base = home ? p.main : p.trim;
  const second = home ? p.trim : p.main;
  const [h, sat, l] = toHsl(base);
  const print = home ? second : fromHsl([h, sat, l > 0.5 ? l * 0.86 : l * 1.5 + 0.06]);
  let ink = second;
  if (contrast(ink, base) < 4.5) ink = inkOn(base);
  return {
    which, base, light: home ? p.bright : "#ffffff", dark: home ? p.deep : p.trimDark, second, accent: p.accent, print, printLine: home ? p.accent : p.main, ink,
    inkEdge: luminance(ink) > 0.4 ? p.night : "#ffffff", pattern: d.pattern, collar: d.collar, palette: p,
    ...(Object.hasOwn(CLUB_CAPS, name.trim()) ? { cap: CLUB_CAPS[name.trim()]! } : {}),
  };
}

/** Under this colour difference two shirts are too alike to tell apart from the boundary. */
export const CLASH = 34;
export type ClubRef = { teamId: string; name: string; colours?: readonly string[] | undefined };

/** The shirts for a match. The first side keeps its own; the second changes only when the two would be confused. */
export function matchKits(first: ClubRef, second: ClubRef): [Kit, Kit] {
  const a = clubKit(first.teamId, first.name, first.colours);
  const b = clubKit(second.teamId, second.name, second.colours);
  if (colourDistance(a.base, b.base) >= CLASH) return [a, b];
  const other = clubKit(second.teamId, second.name, second.colours, "alternate");
  return [a, colourDistance(a.base, other.base) > colourDistance(a.base, b.base) ? other : b];
}

/** A shirt number for a player, 1 to 99, fixed by the player's id. It is decoration: the game stores no numbers. */
export function shirtNumber(playerId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < playerId.length; i += 1) h = Math.imul(h ^ playerId.charCodeAt(i), 0x01000193) >>> 0;
  return 1 + (h % 99);
}

const rows = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
const both = (f: (x: (v: number) => number) => string) => f((v) => v) + f((v) => 240 - v);

/** The shirt's pattern as [colour, opacity, path], painted in order over the base colour. */
export function patternPaths(k: Kit): [string, number, string][] {
  const { print: s, printLine: a, dark: d, light: l } = k;
  switch (k.pattern) {
    case "plain": return [];
    case "hoops": return [[s, 1, rows(4, (i) => `M0 ${62 + i * 46}H240V${84 + i * 46}H0Z`)], [a, 1, rows(4, (i) => `M0 ${87 + i * 46}H240V${90 + i * 46}H0Z`)]];
    case "sash": return [[s, 1, "M40 40L78 18L206 214L176 250Z"], [a, 1, "M82 16L90 12L218 208L210 218ZM34 44L28 50L164 256L172 252Z"], [d, 0.35, "M0 160L60 250H0Z"]];
    case "halves": return [[s, 1, "M120 0H240V250H120Z"], [a, 1, "M117 0H123V250H117Z"]];
    case "pins": return [[s, 0.8, rows(17, (i) => `M${8 + i * 14} 0h2.2v250h-2.2Z`)], [a, 0.9, rows(8, (i) => `M${15.5 + i * 28} 0h1.4v250h-1.4Z`)]];
    case "chevron": return [[s, 1, "M0 78L120 138L240 78V112L120 172L0 112Z"], [a, 1, "M0 118L120 178L240 118V128L120 188L0 128Z"], [l, 0.7, "M0 66L120 126L240 66V72L120 132L0 72Z"]];
    case "yoke": return [[s, 1, "M0 0H240V66C190 82 160 88 120 88C80 88 50 82 0 66Z"], [a, 1, "M0 70C50 86 80 92 120 92C160 92 190 86 240 70V77C190 93 160 99 120 99C80 99 50 93 0 77Z"]];
    case "centre": return [[s, 1, "M94 0H146V250H94Z"], [a, 1, "M86 0H91V250H86ZM149 0H154V250H149Z"], [d, 0.3, "M118.8 0H121.2V250H118.8Z"]];
    case "fade": return [[s, 1, rows(11, (i) => `M0 ${128 + i * 11}H240V${128 + i * 11 + 1.5 + i * 0.95}H0Z`)], [a, 0.95, rows(5, (i) => `M0 ${117 - i * 11}H240V${119.4 - i * 11.35}H0Z`)]];
    case "shards": return [[d, 0.7, "M0 250L96 120L70 250ZM240 40L150 150L240 130Z"], [s, 1, "M52 250L110 138L98 250ZM240 150L166 176L240 200ZM0 40L60 92L0 78Z"], [a, 1, "M104 250L136 160L128 250ZM240 208L172 190L240 226ZM0 84L56 104L0 100Z"], [l, 0.8, "M134 250L166 184L160 250Z"]];
    case "waves": return [[l, 0.6, wave(128)], [s, 1, wave(150)], [k.base, 1, wave(164)], [a, 1, wave(182)], [k.base, 1, wave(191)], [s, 0.9, wave(210)], [d, 1, wave(220)]];
    case "quarters": return [[s, 1, "M0 0H120V122H0ZM120 122H240V250H120Z"], [a, 0.9, "M118 0H122V250H118ZM0 120H240V124H0Z"]];
    case "sides": return [[s, 1, both((x) => `M${x(40)} 90C${x(84)} 120 ${x(86)} 200 ${x(78)} 250H${x(20)}Z`)], [a, 1, both((x) => `M${x(40)} 78C${x(92)} 112 ${x(96)} 200 ${x(86)} 250H${x(79)}C${x(88)} 200 ${x(84)} 122 ${x(40)} 92Z`)]];
    case "diamonds": return [[s, 0.95, rows(24, (i) => { const r = Math.floor(i / 4), x = 24 + (i % 4) * 64 + (r % 2) * 32; return `M${x} ${28 + r * 38}l14 26l-14 26l-14 -26Z`; })], [a, 1, rows(24, (i) => { const r = Math.floor(i / 4), x = 24 + (i % 4) * 64 + (r % 2) * 32; return `M${x} ${46 + r * 38}l4.5 8l-4.5 8l-4.5 -8Z`; })]];
    case "rays": return [[s, 0.95, rows(9, (i) => { const t = ((i - 4) * 22 * Math.PI) / 180, u = t + 0.17, f = (v: number) => `${(120 + 330 * Math.sin(v)).toFixed(0)} ${(236 - 330 * Math.cos(v)).toFixed(0)}`; return `M120 236L${f(t - 0.02)}L${f(u - 0.02)}Z`; })], [a, 1, "M120 190A46 46 0 0 0 74 250H166A46 46 0 0 0 120 190Z"], [l, 0.7, "M120 206A34 34 0 0 0 88 250H152A34 34 0 0 0 120 206Z"]];
    case "brush": return [[s, 1, "M-6 170L30 150L22 158L90 128L82 138L170 102L160 114L250 84V122L196 144L206 142L130 172L140 172L60 202L68 200L-6 226Z"], [a, 1, "M-6 236L60 210L52 216L150 180L140 188L250 146V158L170 190L178 190L80 226L88 226L-6 254Z"]];
    case "contour": return [[l, 0.5, contour(7, 30, 9)], [s, 0.95, contour(38, 30, 5)], [a, 0.95, contour(52, 30, 2.2)]];
    case "band": return [[s, 1, "M0 104H240V158H0Z"], [a, 1, "M0 96H240V101H0ZM0 161H240V166H0Z"], [d, 0.5, "M0 172H240V175H0Z"]];
    case "saltire": return [[s, 1, "M20 0H54L120 108L186 0H220L138 132L212 250H176L120 158L64 250H28L102 132Z"], [a, 1, "M58 0H65L120 92L175 0H182L120 104Z"]];
    case "claws": return [[d, 0.55, both((x) => `M${x(30)} 40C${x(70)} 60 ${x(90)} 96 ${x(94)} 134C${x(76)} 104 ${x(56)} 84 ${x(30)} 76Z`)], [s, 1, both((x) => `M${x(40)} 104C${x(72)} 112 ${x(92)} 130 ${x(100)} 158C${x(80)} 142 ${x(62)} 134 ${x(40)} 132ZM${x(40)} 146C${x(70)} 154 ${x(90)} 170 ${x(98)} 196C${x(78)} 180 ${x(62)} 174 ${x(40)} 172ZM${x(40)} 188C${x(68)} 196 ${x(86)} 210 ${x(94)} 234C${x(76)} 220 ${x(60)} 214 ${x(40)} 212ZM${x(0)} 76C${x(20)} 78 ${x(36)} 88 ${x(46)} 104C${x(30)} 98 ${x(14)} 96 ${x(0)} 98Z`)], [a, 1, both((x) => `M${x(40)} 137C${x(60)} 140 ${x(78)} 148 ${x(90)} 160C${x(74)} 152 ${x(58)} 147 ${x(40)} 144ZM${x(40)} 178C${x(58)} 181 ${x(74)} 188 ${x(86)} 199C${x(72)} 192 ${x(58)} 187 ${x(40)} 185Z`)]];
    case "scales": return [[s, 0.9, scale(17, 20, 3.2)], [a, 0.9, scale(9, 20, 2)]];
    case "steps": return [[s, 1, "M0 250V196H34V178H60V160H86V142H112V124H138V106H164V88H190V70H216V52H240V74H226V92H200V110H174V128H148V146H122V164H96V182H70V200H44V218H18V250Z"], [a, 1, "M24 250V224H50V206H76V188H102V170H128V152H154V134H180V116H206V98H240V104H212V122H186V140H160V158H134V176H108V194H82V212H56V230H30V250Z"]];
    case "bolts": return [[s, 1, both((x) => `M${x(60)} 10L${x(84)} 10L${x(72)} 84L${x(92)} 84L${x(58)} 186L${x(64)} 116L${x(40)} 116Z`)], [a, 1, both((x) => `M${x(88)} 10L${x(93)} 10L${x(82)} 76L${x(102)} 76L${x(62)} 196L${x(60)} 190L${x(95)} 81L${x(76)} 81Z`)]];
    case "sleeves": return [[s, 1, both((x) => `M${x(0)} 20H${x(53)}L${x(58)} 130H${x(0)}Z`)], [a, 1, both((x) => `M${x(0)} 82L${x(60)} 104V110L${x(0)} 88Z`)], [d, 0.35, "M0 210H240V250H0Z"], [a, 1, "M0 206H240V210H0Z"]];
  }
}
function contour(from: number, pitch: number, w: number): string {
  return rows(8, (i) => {
    const y = from + i * pitch, bend = 1 - i * 0.09;
    const line = (at: number) => [at, at - 34 * bend, at + 26 * bend, at - 6 * bend, at - 40 * bend, at + 10 * bend].map((v) => v.toFixed(1));
    const [t, t1, t2, t3, t4, t5] = line(y), [b, b1, b2, b3, b4, b5] = line(y + w);
    return `M0 ${t}C40 ${t1} 80 ${t2} 130 ${t3}C180 ${t4} 210 ${t4} 240 ${t5}V${b5}C210 ${b4} 180 ${b4} 130 ${b3}C80 ${b2} 40 ${b1} 0 ${b}Z`;
  });
}
function wave(y: number): string {
  return `M0 ${y}C20 ${y - 14} 40 ${y - 14} 60 ${y}S100 ${y + 14} 120 ${y}S160 ${y - 14} 180 ${y}S220 ${y + 14} 240 ${y}V250H0Z`;
}
function scale(r: number, pitch: number, w: number): string {
  return rows(88, (i) => {
    const row = Math.floor(i / 8), x = (i % 8) * pitch * 1.8 + (row % 2) * pitch * 0.9 - 8, y = 24 + row * pitch, q = r - w;
    return `M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}H${x + q}A${q} ${q} 0 0 1 ${x - q} ${y}Z`;
  });
}
