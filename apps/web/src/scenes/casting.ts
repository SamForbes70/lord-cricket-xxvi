import { shirtNumber, type ClubRef, type Kit } from "../club-art/kit.js";
import { seeded } from "../stadium/venue.js";
import { portraitSpec } from "../world/player-visuals.js";
import type { HairStyle, Look, Wear } from "./people.js";

/** Who is in a scene and what they wear. Players keep the face and hair of their portrait; everyone else is made up. */
export type Member = { playerId: string; name: string; role: string };
export type Part = { look: Look; wear: Wear; name: string };

const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const EYES = ["#4a2f1a", "#3a2415", "#5b7f94", "#4f7a55", "#7a5a30", "#2e1c12"] as const;
const SKINS = ["#f3cfae", "#f1c9a5", "#e0ac83", "#d59b6f", "#c68b5f", "#a86e45", "#8a5836", "#7d4f30", "#5a3824"] as const;
const HAIRS = ["#17110d", "#241812", "#3b2a1c", "#5a3a22", "#7b4a2a", "#a7583f", "#c08a4a", "#dcb877", "#8f8f8c", "#d8d5cf"] as const;
const MEN: readonly HairStyle[] = ["crop", "part", "curls", "fringe", "crop", "bald", "tied", "afro", "part"];
const WOMEN: readonly HairStyle[] = ["long", "waves", "pony", "bob", "bun", "ringlets", "braids", "scarf", "long", "waves", "pony"];
/** Portrait hair 0 to 3 is a side part, a curly crop, a fade and a fringe. */
const PORTRAIT_HAIR: readonly HairStyle[] = ["part", "curls", "crop", "fringe"];

export function playerPart(m: Member, club: ClubRef, kit: Kit, o: { whites?: boolean; hat?: Look["hat"]; seasoned?: boolean } = {}): Part {
  const spec = portraitSpec(m.playerId, m.role, club.colours ?? []), r = seeded(`scene|${m.playerId}`), dark = kit.which === "alternate" ? kit.palette.deep : kit.dark;
  const look: Look = {
    skin: spec.skin, hair: spec.hair, style: PORTRAIT_HAIR[spec.hairStyle]!, woman: false, beard: spec.beard ? 3 : spec.hairStyle % 2 ? 1 : 0, eye: spec.browTilt > 0 ? "#4f7f8c" : pick(r, EYES), jaw: 0.94 + ((spec.faceWidth - 15) / 3) * 0.12, age: r() * 0.4,
    hat: o.hat ?? "none", hatColours: o.whites ? [kit.palette.main, kit.palette.night] : [dark, kit.palette.night], broad: 0.95 + r() * 0.13, tall: 0.97 + r() * 0.06,
  };
  const wear: Wear = {
    top: o.whites ? "whites" : "kit", main: o.whites ? "#f3f1e8" : kit.base, second: o.whites ? "#e4dfcf" : kit.second, kit: o.whites ? null : kit, number: shirtNumber(m.playerId), name: m.name.split(" ").slice(-1)[0]!.toUpperCase(),
    legs: o.whites ? "#efede3" : dark, shoes: "#f4f6f8",
  };
  return { look, wear, name: m.name };
}

/** Someone in the stand. Rather more than half wear the club's colours. */
export function spectator(seed: string, club: readonly [string, string], share = 0.6): Part {
  const r = seeded(`fan|${seed}`), woman = r() < 0.5, fan = r() < share, age = r(), skin = pick(r, SKINS), pale = skin <= "#e0" ? 6 : HAIRS.length, style = pick(r, woman ? WOMEN : MEN);
  let hair: string = age > 0.82 ? pick(r, HAIRS.slice(8)) : pick(r, HAIRS.slice(0, Math.min(8, pale)));
  if (style === "scarf") hair = pick(r, ["#22335c", "#7a2f45", "#2d5a50", "#c9b48a", club[0]]);
  const look: Look = {
    skin, hair, style, woman, beard: woman ? 0 : pick(r, [0, 0, 1, 2, 3, 0]), moustache: !woman && r() < 0.08, eye: pick(r, EYES), jaw: 0.93 + r() * 0.15, age, glasses: r() < 0.16, shades: false, earrings: woman && r() < 0.6,
    hat: style === "scarf" || style === "afro" ? "none" : r() < (woman ? 0.12 : 0.34) ? pick(r, ["cap", "sunhat", "beanie", "cap"] as const) : "none", hatColours: fan ? club : pick(r, [["#2b3a58", "#e8e4d8"], ["#e9e2d0", "#7d2f35"], ["#3a3f47", "#d9b465"]] as const),
    paint: fan && r() < 0.24 ? club : null, broad: 0.92 + r() * 0.22, tall: 0.95 + r() * 0.09, ...(woman ? { lips: pick(r, ["#b8394a", "#a83246", "#c25a5e", "#8f2c3c"]) } : {}),
  };
  const plain = pick(r, ["#e9e6dd", "#31496b", "#8d2f34", "#3d6f5a", "#d98a3d", "#3a3f4a", "#6f8fb8", "#b9899c", "#7a6aa8", "#d3b04a"]);
  const top = pick(r, woman ? (["tee", "tee", "hoodie", "shirt", "dress", "polo"] as const) : (["tee", "tee", "hoodie", "shirt", "polo"] as const)), main = fan ? club[r() < 0.75 ? 0 : 1] : plain;
  const wear: Wear = { top, main, second: fan ? (main === club[0] ? club[1] : club[0]) : pick(r, ["#ffffff", "#20283a", "#e8d9a8"]), legs: pick(r, ["#26304a", "#3b4252", "#5b4a3a"]), shoes: "#dfe3e8", scarf: fan && r() < 0.42 ? club : null };
  return { look, wear, name: "" };
}

/** The people at work at a presentation: the presenter, the officials with the medals, the camera crew. */
export function crew(kind: "presenter" | "host" | "auctioneer" | "bidder" | "official" | "steward" | "police" | "umpire", seed: string, club: readonly [string, string]): Part {
  const r = seeded(`crew|${kind}|${seed}`);
  const base = { eye: pick(r, EYES), jaw: 1, age: 0.3, hat: "none", hatColours: club, broad: 0.97, tall: 1, beard: 0 } as const;
  if (kind === "presenter") {
    const [skin, hair, style] = pick(r, [["#e8b88f", "#5a3218", "waves"], ["#a86e45", "#1d120d", "long"], ["#f1c9a5", "#c9965a", "waves"], ["#7d4f30", "#17100c", "ringlets"]] as const);
    return { name: "", look: { ...base, skin, hair, style, woman: true, lips: "#b52b40", earrings: true, age: 0.15 }, wear: { top: "blazer", main: pick(r, ["#8d1737", "#0f5b66", "#23407c"]), second: "#fbf4e8", legs: "#1b2030", shoes: "#141414" } };
  }
  if (kind === "host") {
    const [skin, hair, style, beard] = pick(r, [["#c68b5f", "#17110d", "part", 1], ["#f1c9a5", "#5a3a22", "part", 2], ["#7d4f30", "#17110d", "crop", 2]] as const), main = pick(r, ["#1d2b4d", "#2f3542", "#4a1f33"]);
    return { name: "", look: { ...base, skin, hair, style, woman: false, beard, age: 0.2 }, wear: { top: "blazer", main, second: "#ffffff", accent: pick(r, ["#b9903a", "#8d1737", "#2f6f8f"]), legs: main, shoes: "#141414" } };
  }
  if (kind === "auctioneer") {
    const woman = r() < 0.5;
    return { name: "", look: { ...base, skin: pick(r, ["#f1c9a5", "#a86e45", "#5a3824", "#d59b6f"]), hair: woman ? pick(r, ["#241812", "#a7583f"]) : pick(r, ["#8f8f8c", "#17110d"]), style: woman ? "bun" : "part", woman, age: 0.45, beard: woman ? 0 : 2, glasses: !woman, ...(woman ? { lips: "#a83246", earrings: true } : {}) }, wear: { top: "blazer", main: "#191d2c", second: "#ffffff", accent: "#c39a3c", legs: "#191d2c", shoes: "#141414" } };
  }
  if (kind === "bidder") {
    // Somebody from a club's front office, in the club's colours.
    const woman = r() < 0.5, skin = pick(r, SKINS), pale = skin <= "#e0" ? 6 : 8;
    return { name: "", look: { ...base, skin, hair: r() < 0.25 ? "#a5a29c" : HAIRS[Math.floor(r() * pale)]!, style: pick(r, woman ? (["long", "bob", "waves", "bun", "pony", "ringlets"] as const) : (["crop", "part", "curls", "bald", "part"] as const)), woman, age: 0.25 + r() * 0.6, beard: woman ? 0 : pick(r, [0, 1, 2, 3]), glasses: r() < 0.3, broad: 0.93 + r() * 0.16, ...(woman ? { lips: "#a83a48", earrings: true } : {}) }, wear: { top: "blazer", main: pick(r, ["#23293a", "#2d3140", "#3a3340", "#1f3140"]), second: "#f5f2ea", accent: club[0], legs: "#23293a", shoes: "#141414" } };
  }
  if (kind === "police") return { name: "", look: { ...base, skin: pick(r, SKINS), hair: pick(r, HAIRS.slice(0, 6)), style: pick(r, ["crop", "pony"] as const), woman: r() < 0.5, hat: "police", hatColours: ["#1c2748", "#0f1730"] }, wear: { top: "shirt", main: "#9fc0e2", second: "#1c2748", long: false, legs: "#1c2748", shoes: "#141414" } };
  if (kind === "official") return { name: "", look: { ...base, skin: pick(r, ["#e0ac83", "#7d4f30", "#c68b5f"]), hair: pick(r, ["#b9b6b0", "#3b2a1c"]), style: "bob", woman: true, age: 0.7, lips: "#a83a48", earrings: true }, wear: { top: "blazer", main: "#1f2d4f", second: "#f3ede0", legs: "#1f2d4f", shoes: "#1a1a1a" } };
  if (kind === "umpire") return { name: "", look: { ...base, skin: pick(r, ["#c98f63", "#8a5836", "#e0ac83"]), eye: "#3a2415", hair: "#8f8f8c", style: "crop", woman: r() < 0.4, age: 0.8, hat: "sunhat", hatColours: ["#f4f3ee", "#1b222b"] }, wear: { top: "whites", main: "#f6f4ea", second: "#1f2d4f", long: true, legs: "#1b222b", shoes: "#141414" } };
  return { name: "", look: { ...base, skin: pick(r, SKINS), hair: pick(r, HAIRS), style: pick(r, ["crop", "pony"] as const), woman: r() < 0.5, hat: "cap", hatColours: ["#20242c", "#20242c"] }, wear: { top: "vest", main: "#d7e23a", second: "#2a303a", legs: "#20242c", shoes: "#141414" } };
}
