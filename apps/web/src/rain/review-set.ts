import { matchKits, type ClubRef } from "../club-art/kit.js";
import { crestPicture } from "../scenes/crest.js";
import { makeArena } from "../scenes/set.js";
import type { Side } from "../scenes/third-umpire.js";
import { lightFor } from "../stadium/venue.js";

export type Club = ClubRef & { colours: string[] };
const pause = () => new Promise<void>((done) => { setTimeout(done, 0); });

/** The ground and the two crests, made once for a match and an innings, so that an appeal never waits for them. */
export async function makeSet(clubs: readonly [Club, Club], format: "T20" | "ODI", innings: number) {
  const [a, b] = clubs, kits = matchKits(a, b), hour = lightFor(format, innings, null), home = kits[0];
  const crests = await Promise.all([crestPicture(a, 200), crestPicture(b, 200)]);
  const arena = await makeArena({ club: [home.palette.main, home.palette.trim], ink: home.ink, hour, seed: `${a.teamId}|${b.teamId}`, big: true, words: [a.name.toUpperCase(), b.name.toUpperCase()] }, pause);
  return { hour, arena, sides: [0, 1].map((i): Side => ({ club: clubs[i]!, kit: kits[i]!, crest: crests[i]! })) };
}
/** The sets of one match. One that could not be made is tried again. */
export function setsOf(clubs: readonly [Club, Club], format: "T20" | "ODI") {
  const made = new Map<number, ReturnType<typeof makeSet>>();
  return (innings: number) => { let set = made.get(innings); if (!set) { set = makeSet(clubs, format, innings); made.set(innings, set); set.catch(() => made.delete(innings)); } return set; };
}
