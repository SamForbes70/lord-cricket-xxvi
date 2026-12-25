# New default names and two star players: build note

Branch `step5/tier-names-v2`, built on `step12/plain-cricket-words` at `ea7bd80`. Design: [TIER_NAMES_V2_DESIGN.md](TIER_NAMES_V2_DESIGN.md). Built to owner items 144 to 152, 242 to 248 and 269 to 273; where items 268 to 273 differ from the design, the items win.

## What the player gets

- A new three-tier career has a tick box, **Use altered names of real clubs and players**, on at first. Tier 1 is the Big Bash League clubs, tier 2 is eight Indian Premier League clubs, tier 3 is state, second-eleven and academy sides, all men's.
- Youth players, new free agents and top-up signings have ordinary names that suit their academy's competition. No two players in a career ever share a name, and no player's name changes.
- Two invented star players start: Julian Penwright, a keeper-batter at the Hobart club, and Sam Forbes, a leg-spinner who hits hard and fields brilliantly, at the Brisbane club.
- Unticked, the career has the game's invented names and no star player, as before.
- Careers already started keep the names they have. None is offered an upgrade.

## Names never change a result

The names are shown over the generated world. The save, its seeds and its hashes keep the generated names, so the same seed gives the same results with either set. A test plays two match days of a V21 career and of a V22 career with the new names and compares everything except the version, the hashes and the two new fields.

Names of players made during a career are worked out when shown (`packages/simulation/src/tiered-created-names.ts`). The career's nationality ledger lists every such player in the order they came and is only added to. The code walks it: the first name tried follows from the career's seed and the player's id, and a name already taken moves on to the next.

Two generated names can be the same, so text alone cannot always tell two players apart. The match worker is therefore given the shown names by player id before its first request, and writes its own text with them. The names are also held in the page's memory, so a match still shows them when the browser keeps nothing for the site.

## The star players

Decided here, because the design leaves it open: how they enter the world.

| Option | Effect |
|---|---|
| **Take the place and id of one player at each club (built)** | Squad sizes, list orders, club nationality counts and every draw keyed by a player id stay as they were. Only those two players' own names, ages, hands and ratings differ |
| Add them as 21st players | Squads of 21, new contracts and wage totals at two clubs, and changed list orders |
| Sign them as free agents | The user might never meet them, and an auction would place them |

The places are `p029` (Brisbane, `team-02`) and `p041` (Hobart, `team-03`). The pack is `TIERED_FEATURED_PACK` in `packages/data/src/tiered-featured-players.ts`, pinned by its canonical hash. Nothing is drawn.

- **They come with the default names.** With the box unticked there are none. The other ways are to have them always, or to give them a box of their own.
- **Limit.** Their strong ratings go up to 95 and may stay there when players develop. Every other player keeps the usual limit. They age, tire, lose form, ask for wages and retire as anyone does.
- **The user's own edits win.** If a career's edit set changes that player in any way, the star stays out.
- **They are not in the eight-team career, exhibitions, tournaments or scenarios.**

