import type { Dress } from "../stadium/figure.js";
import { hashOf } from "./moments.js";

/**
 * The ten umpires, all invented, and which three have a match. No drawing is in this file, so the ground picture can
 * dress its two small umpires without fetching the filmed ones (umpires.ts).
 */
export const UMPIRE_IDS = ["bettina", "horace", "nalini", "tavita", "osric", "perpetua", "magnus", "hyacinth", "cornelius", "dulcie"] as const;
export type UmpireId = (typeof UMPIRE_IDS)[number];
type Far = Partial<Pick<Dress, "hat" | "cap" | "peak" | "brim" | "puff" | "waist" | "boots">>;
export type UmpireFacts = {
  id: UmpireId; name: string; age: number;
  /** How they give somebody out, and what they are known for. */
  signal: string; quirk: string;
  /** What they say with each decision: a caption, never a recording. */
  out: string; notOut: string;
  /** Skin, hair and build, the same close up and far away. */
  skin: string; hair: string; tall: number; broad: number;
  /** What tells them apart on the ground, where a figure is only a few dozen dots high. */
  far: Far;
};
type Row = readonly [name: string, age: number, signal: string, quirk: string, out: string, notOut: string, skin: string, hair: string, tall: number, broad: number, far: Far];
const ROWS: Record<UmpireId, Row> = {
  bettina: ["Bettina Quillfeather", 61, "Raises the finger as if ordering more tea", "Does the crossword between overs", "Three letters, ends in T. Off you go.", "Not out. Also seven across.", "#f0cba8", "#c7ccd4", 0.97, 0.96, { hat: "none", puff: 1.12 }],
  horace: ["Horace Applequist", 58, "Must first find a free hand", "His pockets hold everything", "That's out. Hold my sandwich.", "Not out. Is this your glove?", "#e6b48c", "#6a4a30", 1.06, 0.98, { hat: "cap", waist: "#c23b3b" }],
  nalini: ["Nalini Brindlecombe", 44, "A conductor's flick", "Hums while she thinks. The tune tells you nothing", "Out, in B flat.", "Not out. From the top, please.", "#8a5836", "#21140e", 0.98, 0.95, { brim: 1.45, puff: 1.2, boots: "#f2c230" }],
  tavita: ["Tavita Marrowfield", 39, "Hand on heart, then the finger", "Hates giving bad news", "I'm so sorry. You're ever so out.", "Not out! Oh, I am pleased.", "#a8714a", "#17110d", 1.03, 1.16, { hat: "none", puff: 1.1 }],
  osric: ["Osric Pockleby", 67, "Checks the sky, then points at it", "Forecasts the weather, always wrongly", "Out. And it'll snow by tea.", "Not out. Bring a coat.", "#f2c6a4", "#e2dfd8", 0.94, 1.18, { cap: "#ead9ae", peak: "#6b4a2a", brim: 1.3 }],
  perpetua: ["Perpetua Sprockett", 52, "Perfectly upright. She checks", "Measures things", "Out. Ninety degrees exactly.", "Missing by one biscuit. I measured the biscuit.", "#5e3b27", "#1a1310", 1.01, 0.94, { hat: "none" }],
  magnus: ["Magnus Featherwick", 35, "A full turn, a pause, the finger", "Believes the crowd came for him", "The finger has spoken.", "Not out! Hold your applause.", "#f1c9a5", "#c08a4a", 1.02, 0.97, { hat: "none" }],
  hyacinth: ["Hyacinth Dapplegate", 70, "A teacher's point to the door", "Taught half the players and marks their work", "Out. See me afterwards.", "Not out. Good footwork. Seven out of ten.", "#dba67c", "#f1efe9", 0.95, 0.97, { hat: "none", puff: 1.18 }],
  cornelius: ["Cornelius Wigglesby", 49, "Pats the bails, then decides", "Has named the bails Gerald and Maureen", "Out. Maureen saw everything.", "Gerald is unharmed. Not out.", "#7d4f30", "#2a1d17", 0.99, 1, { hat: "none", puff: 1.62 }],
  dulcie: ["Dulcie Overwater", 46, "Starts it, thinks, finishes it", "Never quite ends a sentence", "That's... yes. Off you...", "Not out, because the ball was... well.", "#f3cfae", "#a7583f", 1, 0.95, { hat: "cap", peak: "#a7583f" }],
};
export const FACTS = Object.fromEntries(UMPIRE_IDS.map((id) => {
  const [name, age, signal, quirk, out, notOut, skin, hair, tall, broad, far] = ROWS[id];
  return [id, { id, name, age, signal, quirk, out, notOut, skin, hair, tall, broad, far }];
})) as unknown as Record<UmpireId, UmpireFacts>;

/** The three umpires of a match: two on the field, who keep their own ends, and one upstairs with the screens. */
export type Panel = { ends: readonly [UmpireId, UmpireId]; upstairs: UmpireId };
/** Chosen from the match's own public name by a hash of its own. The match's random numbers are never asked. */
export function panelFor(matchId: string | undefined): Panel {
  let h = hashOf(`umpires|${matchId ?? ""}`);
  const left = [...UMPIRE_IDS], take = () => { const n = left.length, [id] = left.splice(h % n, 1); h = Math.floor(h / n); return id!; };
  return { ends: [take(), take()], upstairs: take() };
}
/** Who stands where for an over ("14.3", "14.3wd" or 14). The bowling changes ends and the umpires do not, so they take turns behind the stumps. */
export function standing(panel: Panel, over: string | number): { bowlers: UmpireId; square: UmpireId } {
  const n = parseInt(String(over), 10) || 0, [a, b] = panel.ends;
  return n % 2 ? { bowlers: b, square: a } : { bowlers: a, square: b };
}

/** The umpire as the ground picture draws people. */
export function farDress(id: UmpireId): Dress {
  const f = FACTS[id], white = "#f3f5f6", navy = "#1b222b";
  return { shirt: white, sleeve: white, trousers: navy, cap: white, peak: navy, ink: navy, collar: navy, skin: f.skin, hair: f.hair, hat: "sunhat", pads: null, gloves: null, long: true, kit: null, number: null, tall: f.tall * 0.98, broad: f.broad * 1.06, ...f.far };
}
/** The two small umpires for a ball: at the bowler's end, and at square leg. */
export function groundUmpires(matchId: string | undefined, over = "0"): readonly [Dress, Dress] {
  const { bowlers, square } = standing(panelFor(matchId), over);
  return [farDress(bowlers), farDress(square)];
}
