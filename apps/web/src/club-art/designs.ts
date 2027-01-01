import type { MotifId } from "./motifs.js";
import type { Metal } from "./palette.js";

/**
 * Which crest and kit each club wears. A club is found by its shown name first, so an invented club and an altered-real
 * club that share a team id each look right; any other name (one the player typed, say) keeps its team id's own art.
 * The colours always come from the club, so an edited club colour changes the crest and the kit.
 */
export type ShapeId = keyof typeof SHAPES;
export type FieldId =
  | "plain" | "rays" | "pale" | "bend" | "chevron" | "fess" | "quarters" | "gyron" | "hoops" | "checks" | "waves" | "hills"
  | "night" | "stripes" | "chief" | "split" | "rings" | "lozenge" | "saltire" | "pile";
export type PatternId =
  | "plain" | "hoops" | "sash" | "halves" | "pins" | "chevron" | "yoke" | "centre" | "fade" | "shards" | "waves" | "quarters"
  | "sides" | "diamonds" | "rays" | "brush" | "contour" | "band" | "saltire" | "claws" | "scales" | "steps" | "bolts" | "sleeves";
export type CollarId = "polo" | "vee" | "crew" | "stand" | "wrap";
export type Finish = "enamel" | "stitch" | "metal";
export type Design = {
  motif: MotifId; shape: ShapeId; field: FieldId; finish: Finish; metal: Metal; accent: string;
  pattern: PatternId; collar: CollarId; scale: number; dy: number;
};

/** Shield outlines in a -50 to 50 by -60 to 60 box. */
export const SHAPES = {
  heater: "M-48 -56H48V0C48 30 24 50 0 60C-24 50 -48 30 -48 0Z",
  gothic: "M0 -60C24 -48 44 -32 48 -8V44L0 60L-48 44V-8C-44 -32 -24 -48 0 -60Z",
  roundel: "M0 -54A54 54 0 1 0 .1 -54Z",
  swiss: "M-48 -50C-32 -44 -16 -48 0 -58C16 -48 32 -44 48 -50C46 -30 54 -6 46 14C38 38 18 50 0 60C-18 50 -38 38 -46 14C-54 -6 -46 -30 -48 -50Z",
  hexagon: "M0 -60L50 -32V32L0 60L-50 32V-32Z",
  oval: "M0 -60C32 -60 48 -32 48 0C48 32 32 60 0 60C-32 60 -48 32 -48 0C-48 -32 -32 -60 0 -60Z",
  octagon: "M-22 -56H22L50 -26V26L22 56H-22L-50 26V-26Z",
  square: "M-48 -54H48V34C48 46 40 50 28 50H12L0 60L-12 50H-28C-40 50 -48 46 -48 34Z",
  eared: "M-50 -48L-34 -58L-16 -50H16L34 -58L50 -48L44 -28C54 4 42 38 0 60C-42 38 -54 4 -44 -28Z",
  arch: "M-46 56V-10C-46 -42 -24 -60 0 -60C24 -60 46 -42 46 -10V56L23 48L0 56L-23 48Z",
  pennant: "M-46 -58H46V24L0 60L-46 24Z",
  diamond: "M0 -62L52 0L0 62L-52 0Z",
  scallop: "M0 -56C10 -62 22 -58 26 -50C36 -52 46 -44 46 -34C54 -28 56 -16 50 -8C56 2 54 14 46 20C46 32 36 40 26 38C22 48 10 54 0 60C-10 54 -22 48 -26 38C-36 40 -46 32 -46 20C-54 14 -56 2 -50 -8C-56 -16 -54 -28 -46 -34C-46 -44 -36 -52 -26 -50C-22 -58 -10 -62 0 -56Z",
  kite: "M0 -60C30 -58 48 -44 48 -22C48 10 22 40 0 62C-22 40 -48 10 -48 -22C-48 -44 -30 -58 0 -60Z",
  flame: "M-46 -56C-34 -46 -26 -46 -18 -56C-12 -46 -6 -46 0 -60C6 -46 12 -46 18 -56C26 -46 34 -46 46 -56C52 -20 52 14 34 36C24 48 12 52 0 62C-12 52 -24 48 -34 36C-52 14 -52 -20 -46 -56Z",
  notched: "M-36 -58H36L48 -46V8C48 32 26 48 0 60C-26 48 -48 32 -48 8V-46Z",
  badge: "M0 -60L14 -50L32 -54L38 -38L52 -28L46 -10L50 10L36 20L34 38L16 42L0 60L-16 42L-34 38L-36 20L-50 10L-46 -10L-52 -28L-38 -38L-32 -54L-14 -50Z",
  wide: "M-54 -44C-36 -52 -18 -54 0 -54C18 -54 36 -52 54 -44V-4C54 26 30 44 0 58C-30 44 -54 26 -54 -4Z",
  spade: "M-44 -58L0 -46L44 -58C54 -34 52 -8 40 14C30 32 16 44 0 62C-16 44 -30 32 -40 14C-52 -8 -54 -34 -44 -58Z",
  ticket: "M-48 -56H48V-14C40 -14 40 2 48 2V32L24 56H-24L-48 32V2C-40 2 -40 -14 -48 -14Z",
  tower: "M-48 -58H-28V-50H-10V-58H10V-50H28V-58H48V10C48 34 24 48 0 60C-24 48 -48 34 -48 10Z",
  drop: "M0 -62C14 -40 50 -24 50 10C50 38 28 58 0 58C-28 58 -50 38 -50 10C-50 -24 -14 -40 0 -62Z",
  bolt: "M-50 -52L-8 -52L0 -60L8 -52L50 -52L40 -20L50 -6L24 40L0 60L-24 40L-50 -6L-40 -20Z",
  seven: "M0 -60L42 -42L54 0L38 40H16L0 58L-16 40H-38L-54 0L-42 -42Z",
} as const;

type Row = [MotifId, ShapeId, FieldId, Finish, Metal, string, PatternId, CollarId, number?, number?];
const design = ([motif, shape, field, finish, metal, accent, pattern, collar, scale, dy]: Row): Design =>
  ({ motif, shape, field, finish, metal, accent, pattern, collar, scale: scale ?? 0.8, dy: dy ?? 0 });

/** The invented clubs, in team id order. These are also the art a team id falls back to. */
const BY_ID: Row[] = [
  ["aster", "heater", "waves", "enamel", "gold", "#a06be0", "waves", "polo"],
  ["valley", "pennant", "plain", "enamel", "bronze", "#ff9a3c", "chevron", "vee", 0.84],
  ["peaks", "gothic", "night", "metal", "silver", "#5ff0b0", "steps", "stand", 0.82, 4],
  ["galleon", "roundel", "rings", "enamel", "gold", "#e5559a", "sash", "polo", 0.82, 2],
  ["phoenix", "flame", "rays", "metal", "gold", "#ff7a1f", "rays", "crew", 0.86, -2],
  ["heron", "oval", "split", "stitch", "silver", "#f2b33d", "pins", "polo", 0.84],
  ["larch", "hexagon", "hills", "stitch", "gold", "#e8882e", "yoke", "wrap", 0.84],
  ["moonstone", "scallop", "night", "enamel", "silver", "#7fd6f5", "fade", "vee", 0.8],
  ["hound", "eared", "quarters", "stitch", "bronze", "#c9853c", "hoops", "polo", 0.8, 2],
  ["volcano", "tower", "pile", "metal", "silver", "#ff6a26", "shards", "stand", 0.8, 0],
  ["owl", "arch", "night", "enamel", "silver", "#ffb84a", "scales", "crew", 0.84, 0],
  ["fox", "notched", "stripes", "stitch", "gold", "#e9762b", "band", "wrap", 0.84, 0],
  ["prism", "octagon", "gyron", "enamel", "silver", "#ffd257", "diamonds", "stand", 0.8],
  ["holly", "wide", "chevron", "stitch", "gold", "#e0323f", "saltire", "polo", 0.8, -2],
  ["fluke", "drop", "waves", "enamel", "gold", "#37b6c9", "contour", "crew", 0.78, 8],
  ["kestrel", "seven", "rays", "metal", "bronze", "#f3a83b", "bolts", "vee", 0.88, -2],
  ["lantern", "swiss", "rays", "enamel", "gold", "#ffb52e", "centre", "polo", 0.82, 2],
  ["compass", "badge", "rings", "metal", "silver", "#ff8a4c", "quarters", "vee", 0.84, -2],
  ["ram", "square", "checks", "stitch", "gold", "#c9543f", "sides", "crew", 0.86, -2],
  ["hammers", "ticket", "fess", "metal", "bronze", "#c9a2f0", "halves", "stand", 0.82],
  ["crab", "kite", "waves", "enamel", "gold", "#ff7d5c", "brush", "vee", 0.84, -6],
  ["bear", "spade", "lozenge", "stitch", "bronze", "#a9663a", "claws", "crew", 0.82, -6],
  ["wren", "diamond", "plain", "stitch", "gold", "#c98a4b", "sleeves", "wrap", 0.74],
  ["arrows", "bolt", "saltire", "metal", "gold", "#f0a3c0", "hoops", "vee", 0.82, 0],
];

/** Clubs whose art follows the name. */
const BY_NAME: Record<string, Row> = {
  // The first altered-real list: Big Bash League sides, their women's sides, then the states.
  "Adelaide Stryckers": ["strike", "octagon", "saltire", "enamel", "gold", "#ffc53d", "bolts", "vee", 0.88],
  "Brisbane Heet": ["bridge", "arch", "plain", "metal", "bronze", "#ffa62b", "rays", "crew", 0.86, 2],
  "Hobart Hurricains": ["cyclone", "kite", "rays", "enamel", "silver", "#ffd23f", "contour", "stand", 0.8, -4],
  "Melbourne Renegaids": ["brumby", "notched", "bend", "metal", "silver", "#f05a6e", "sash", "wrap", 0.84, 0],
  "Melbourne Starrs": ["comet", "swiss", "night", "enamel", "gold", "#ff8f3a", "fade", "polo", 0.82, 0],
  "Perth Scorchors": ["scorpion", "flame", "pile", "metal", "silver", "#ffe2a8", "shards", "vee", 0.84, 0],
  "Sydney Sixors": ["helm", "hexagon", "waves", "enamel", "gold", "#e9b04a", "diamonds", "crew", 0.84],
  "Sydney Thundor": ["rhino", "heater", "rings", "metal", "silver", "#f2c53d", "chevron", "stand", 0.8, -4],
  "Adelaide Stryckers W": ["serpent", "drop", "rings", "enamel", "gold", "#f0a13a", "scales", "wrap", 0.76, 8],
  "Brisbane Heet W": ["sunburst", "roundel", "plain", "metal", "gold", "#ff7a2a", "halves", "vee", 0.92],
  "Hobart Hurricains W": ["kraken", "seven", "gyron", "enamel", "silver", "#b58cf2", "waves", "crew", 0.86, -2],
  "Melbourne Renegaids W": ["wolf", "spade", "quarters", "stitch", "silver", "#f2d13a", "claws", "polo", 0.84, -4],
  "Melbourne Starrs W": ["observatory", "gothic", "night", "enamel", "gold", "#ffd76a", "pins", "stand", 0.8, 4],
  "Perth Scorchors W": ["goanna", "scallop", "rays", "enamel", "bronze", "#ff9a3a", "brush", "crew", 0.82, 0],
  "Sydney Sixors W": ["bee", "badge", "lozenge", "enamel", "gold", "#ffc02e", "hoops", "vee", 0.78, -2],
  "Sydney Thundor W": ["drum", "wide", "stripes", "metal", "bronze", "#d8452f", "band", "polo", 0.8, -2],
  "New South Wales Bleus": ["breaker", "oval", "split", "enamel", "gold", "#3aa7f0", "waves", "polo", 0.8, 2],
  "Queensland Bulles": ["bull", "square", "chief", "metal", "gold", "#f2c14e", "sash", "stand", 0.8, 0],
  "South Austrailia": ["grapes", "eared", "hills", "stitch", "gold", "#9b4fc4", "centre", "crew", 0.82, 2],
  "Tasmanian Tygers": ["tiger", "ticket", "pale", "stitch", "gold", "#f2902e", "claws", "vee", 0.86, 0],
  "Victorian Menn": ["cockatoo", "tower", "bend", "enamel", "silver", "#ffd23f", "halves", "wrap", 0.8, 2],
  "Westurn Australia": ["boab", "diamond", "plain", "enamel", "bronze", "#ff9447", "sides", "polo", 0.72, 0],
  "ACT Meteors W": ["moth", "bolt", "night", "enamel", "gold", "#e0955a", "yoke", "stand", 0.82, -2],
  "Austrailia A XI": ["bats", "pennant", "pale", "metal", "gold", "#e8c14a", "steps", "vee", 0.82, -4],
  // The second list's new clubs.
  "Chennai Super Kyngs": ["elephant", "scallop", "rays", "enamel", "gold", "#ffb92e", "quarters", "stand", 0.8, 0],
  "Delhi Capitols": ["gateway", "arch", "gyron", "metal", "silver", "#ff8a3d", "steps", "crew", 0.78, 2],
  "Punjab Kinges": ["wheat", "drop", "waves", "stitch", "gold", "#c8b0f5", "pins", "vee", 0.78, 8],
  "Kolkata Knight Rydars": ["lances", "wide", "quarters", "metal", "gold", "#e84f5e", "saltire", "stand", 0.82, -2],
  "Mumbai Indyans": ["dolphin", "roundel", "split", "enamel", "silver", "#ffb347", "brush", "polo", 0.86, 0],
  "Rajasthan Royels": ["peacock", "seven", "lozenge", "enamel", "gold", "#2fc4b2", "scales", "crew", 0.86, 14],
  "Royal Challengars Bengaluru": ["gauntlet", "heater", "saltire", "metal", "silver", "#f0b13a", "hoops", "wrap", 0.8, -2],
  "Sunrisors Hyderabad": ["pearl", "spade", "plain", "enamel", "gold", "#ff9b3d", "rays", "vee", 0.8, -2],
  "ACT Comits": ["planet", "badge", "night", "enamel", "gold", "#f58f4a", "fade", "stand", 0.8, -4],
  // The third list's (owner request 22).
  "Brighton Dads and Lads": ["lionunicorn", "heater", "quarters", "enamel", "gold", "#f2b632", "quarters", "polo", 0.84, -2],
  // The eight clubs of the main game to come.
  Clarence: ["lighthouse", "gothic", "split", "enamel", "gold", "#e2473f", "waves", "polo", 0.8, 4],
  Glenorchy: ["thistle", "swiss", "bend", "stitch", "silver", "#b06be8", "quarters", "vee", 0.8, 2],
  Devonport: ["anchor", "octagon", "waves", "metal", "gold", "#4fd0e0", "band", "crew", 0.82, 0],
  "North Hobart": ["penguin", "oval", "hills", "stitch", "silver", "#ffb12e", "chevron", "stand", 0.82, 0],
  Valley: ["dragon", "notched", "rays", "metal", "gold", "#e8472c", "scales", "wrap", 0.84, -2],
  "South Brisbane": ["flyingfox", "wide", "gyron", "enamel", "gold", "#f08b3c", "shards", "polo", 0.88, -2],
  "Wynnum Manly": ["pelican", "roundel", "plain", "stitch", "gold", "#ffb03a", "hoops", "crew", 0.84, 0],
  Norths: ["axes", "hexagon", "night", "metal", "silver", "#6fc8ff", "sash", "vee", 0.84, 0],
};

/** The first world's colours, for the places that know a club but are not given its colours. */
const DEFAULT_COLOURS =
  "254B69E6C97D9B4A32EEE5D1254A3DD1DBDC433E79E7CBE5A43D3827282E5F7480F3E6CA395431F3B76D2A5B69D9DDEA6B4F3AE9DCC33B3B45E58E4B2F3C66C9B8E02E5E3ADDE8C94A7C8CF1F1E67A2E3BEBD2B43E5A4FE2C26E8A5A2BD6E2EAB0702A2B2B33356E9EF2E9D86E6A63E8D9A85B4B6ED9CFC02F6B6BF0E4C86A3D2EC8D4B84E6B2FEADFD08C3F5CE6E0C6";

/** Clubs with altered real names wear colours close to the real clubs' (owner decision 279), in this game's own patterns. */
const TRUE_COLOURS: Record<string, string> = {
  "Adelaide Stryckers": "0B6FC2FFFFFF", "Brisbane Heet": "0FA3A3C42B33", "Hobart Hurricains": "5B2D91F1EEF7", "Melbourne Renegaids": "C8202B1A1A1E",
  "Melbourne Starrs": "0A763A0E1F17", "Perth Scorchors": "F0701C2B2B2E", "Sydney Sixors": "D91A78F7E9F0", "Sydney Thundor": "8CC63E1E2A1C",
  "New South Wales Bleus": "6CB4E40F2A5F", "Queensland Bulles": "701C32E9B949", "South Austrailia": "C6202F1B2440", "Tasmanian Tygers": "0C5B3AE3B23C",
  "Victorian Menn": "14285AF2F4F8", "Westurn Australia": "E8B52A17171A", "ACT Meteors W": "1F4FA0F2C230", "ACT Comits": "1F4FA0F2C230", "Austrailia A XI": "0B6B3FF4C430",
  "Chennai Super Kyngs": "F6C71A1F4C9A", "Delhi Capitols": "1D4FA8D9252F", "Punjab Kinges": "D41F2DD9DCE1", "Kolkata Knight Rydars": "45236FE0B24A",
  "Mumbai Indyans": "0E54A6E3BE5C", "Rajasthan Royels": "E73C8A20397D", "Royal Challengars Bengaluru": "C8181F161616", "Sunrisors Hyderabad": "F2661F17171A",
  // From the real club's badge: red and royal blue, with its gold as the accent.
  "Brighton Dads and Lads": "C9202B2146A6",
};
const pair = (hex: string): readonly string[] => [`#${hex.slice(0, 6)}`, `#${hex.slice(6, 12)}`];

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
const slot = (teamId: string) => {
  const n = Number(/^team-(\d+)$/.exec(teamId)?.[1] ?? 0);
  return n >= 1 && n <= BY_ID.length ? n - 1 : -1;
};

/** A club whose cap is not in its shirt's colours, as light, middle and dark cloth and the peak: Brighton's baggy pink. */
export const CLUB_CAPS: Readonly<Record<string, { light: string; base: string; dark: string; peak: string }>> = {
  "Brighton Dads and Lads": { light: "#ffc4de", base: "#f283b2", dark: "#a83c70", peak: "#e96aa0" },
};

export const NAMED_CLUBS: readonly string[] = Object.keys(BY_NAME);

export function clubDesign(teamId: string, name: string): Design {
  const named = Object.hasOwn(BY_NAME, name.trim()) ? BY_NAME[name.trim()] : undefined;
  if (named) return design(named);
  const at = slot(teamId);
  if (at >= 0) return design(BY_ID[at]!);
  // A side from outside the worlds (a tournament's or a nation's): a stable mix of parts, so it still has its own look.
  const h = hash(teamId);
  const parts = BY_ID[h % BY_ID.length]!, other = BY_ID[(h >>> 7) % BY_ID.length]!, kit = BY_ID[(h >>> 13) % BY_ID.length]!;
  return { ...design(parts), shape: other[1], field: other[2], pattern: kit[6], collar: kit[7], scale: 0.72, dy: 0 };
}

/**
 * The colours a club wears: those it was given, or its place's in the first world. An altered-real club still in that
 * place's colours wears its true ones; colours the player chose always win.
 */
export function clubColours(teamId: string, colours: readonly string[] | undefined, name = ""): readonly string[] {
  const at = slot(teamId), given = colours && colours.length > 0 ? colours : undefined;
  const usual = at < 0 ? undefined : pair(DEFAULT_COLOURS.slice(at * 12, at * 12 + 12));
  const club = name.trim().replace(/^(Adelaide|Brisbane|Hobart|Melbourne|Perth|Sydney)(.*) W$/, "$1$2");
  const own = Object.hasOwn(TRUE_COLOURS, club) ? TRUE_COLOURS[club] : undefined;
  if (own && (!given || given.join().toUpperCase() === usual?.join().toUpperCase())) return pair(own);
  return given ?? usual ?? [];
}
