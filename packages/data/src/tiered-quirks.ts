import type { Player } from "@lcxxvi/contracts";

/**
 * The quirks of the thirteen cricketers of owner request 20 (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 15). Colour
 * only: no engine, captain, selection or save reads or holds one.
 *
 * `quirk` may be shown for any club's player, so it names no rating and no ability. `freak` says in words which rating is
 * freakish. It gives that rating away, so it is shown only where the player's true ratings are.
 */
type Freak = Readonly<{ skill: keyof Player["skills"]["T20"]; words: string }>;
type Row = Readonly<{ featuredId: string; name: string; birthDate: string; quirk: string; freak: Freak | null }>;
const row = (featuredId: string, name: string, birthDate: string, quirk: string, freak: Freak | null = null): Row => ({ featuredId, name, birthDate, quirk, freak });

export const TIERED_QUIRKS: readonly Row[] = [
  row("stan-mcdougal", "Stan McDougal", "1997-08-14", "Taps the crease seven times before every ball, and starts again if interrupted."),
  row("john-elias", "John Elias", "1995-10-02", "Hums while bowling; the tune gets faster when a wicket is close."),
  row("regenald-kemp", "Regenald Kemp", "1999-05-21", "Jogs to the boundary and back between overs, to \"stay loose\".", { skill: "stamina", words: "Freak stamina: hardly ever tires." }),
  row("drew-yodel", "Drew Yodel", "2002-07-09", "Yodels instead of calling for a run."),
  row("bobby-dazzler", "Bobby Dazzler", "2000-04-18", "Polishes both boots before facing a ball, and wears sunglasses at night.", { skill: "power", words: "Freak power: few hit a ball harder." }),
  row("tone-baley", "Tone Baley", "1998-11-05", "Commentates on the match from behind the stumps."),
  row("callum-haggis", "Callum Haggis", "1997-01-25", "Has a hot haggis roll sent out at every drinks break."),
  row("craze-parnham", "Craze Parnham", "2004-09-12", "Changes plan halfway through the run-up, every time.", { skill: "variation", words: "Freak variation: no two balls alike." }),
  row("scott-headbutt", "Scott Headbutt", "2001-06-30", "Heads the ball back to mid-off instead of throwing it."),
  row("chris-thommo", "Chris Thommo", "2003-12-16", "Apologises to the stumps after hitting them."),
  row("neil-newton", "Neil Newton", "2005-12-25", "Explains gravity to the batter whenever a catch goes up.", { skill: "throwing", words: "Freak throwing arm: runs to this fielder are a risk." }),
  row("gene-pahiry", "Gene Pahiry", "1997-04-03", "Wears odd socks, and swaps feet after a wicketless over."),
  row("jimmy-temple", "Jimmy Temple", "1998-06-21", "Meditates at the non-striker's end.", { skill: "vsSpin", words: "Freak player of spin: reads it better than almost anyone." }),
];

/** From this rating the freak ability is still worth the words: ratings fall with age. */
export const FREAK_FROM = 90;

/** A player's quirk, and the freak ability while the rating is still freakish; null for anyone without a quirk. The name and birth date together say who it is, because a place's id belongs to somebody else in other careers. */
export function playerQuirk(p: Pick<Player, "name" | "birthDate">, skills: Player["skills"]["T20"]): Readonly<{ quirk: string; freak: string | null }> | null {
  const found = TIERED_QUIRKS.find((q) => q.name === p.name && q.birthDate === p.birthDate);
  if (!found) return null;
  return { quirk: found.quirk, freak: found.freak && skills[found.freak.skill] >= FREAK_FROM ? found.freak.words : null };
}
