import type { Player } from "@lcxxvi/contracts";

/**
 * Brighton Dads and Lads (owner request 22; docs/pavilion/step13/BRIGHTON_DADS_AND_LADS.md, which gives the sources). Words for
 * the screens only: no engine, captain, selection, rating or save reads any of it.
 */
export const BRIGHTON_NAME = "Brighton Dads and Lads";

/** Shown with the club's list details. Every line is from the club's own public pages. */
export const BRIGHTON_HISTORY: readonly string[] = [
  "Brighton Cricket Club was founded in 1842. It calls itself the second oldest turf cricket club in Australia.",
  "Its fifth eleven began as the Club XI in 1922/23 and won its first premiership in 1929/30.",
  "The side was brought back in 2023/24 for dads and lads to play together: Sunday afternoons, 35 overs each, with a pink ball.",
  "They wear baggy pink caps with the player's first season sewn on. Pink, because the ball was, and because the blue ones had sold out.",
  "The Dads play the Lads for the Champions Trophy. The Lads won it in the first season back.",
];

/** The two with red hair, by shown name and birth date, as quirks are: a place's id, or a name alone, may be somebody else. */
const REDHEADS: readonly Pick<Player, "name" | "birthDate">[] = [
  { name: "Julian Penwright", birthDate: "1989-09-17" },
  { name: "Harry Penwright", birthDate: "2005-02-17" },
];
export const isBrightonRedhead = (shownName: string, birthDate: string): boolean => REDHEADS.some((r) => r.name === shownName && r.birthDate === birthDate);
/** Whether someone is 18 or older on a date (both written YYYY-MM-DD). */
export const adultOn = (birthDate: string, date: string): boolean => `${Number(birthDate.slice(0, 4)) + 18}${birthDate.slice(4)}` <= date;
