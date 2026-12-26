# New default names and six star players: build note

Branch `step5/tier-names-v2`, built on `step12/plain-cricket-words` at `ea7bd80`. Design: [TIER_NAMES_V2_DESIGN.md](TIER_NAMES_V2_DESIGN.md). Built to owner items 144 to 152, 242 to 248 and 269 to 273; where items 268 to 273 differ from the design, the items win.

## What the player gets

- A new three-tier career has a tick box, **Use altered names of real clubs and players**, on at first. Tier 1 is the Big Bash League clubs, tier 2 is eight Indian Premier League clubs, tier 3 is state, second-eleven and academy sides, all men's.
- Youth players, new free agents and top-up signings have ordinary names that suit their academy's competition. No two players in a career ever share a name, and no player's name changes.
- Six star players start in tier 1, one at each of six clubs (owner items 269, 285 and 289), each on a three-season contract:

  | Player | Club | Plays as |
  |---|---|---|
  | Paul Bracewell | Adelaide | Middle-order batter, strongest against spin |
  | Sam Forbes | Brisbane | Leg-spinner who hits hard and fields brilliantly |
  | Julian Penwright | Hobart | Keeper-batter |
  | Alex Forbes | Melbourne Starrs | Opening batter |
  | Lachlan Stuart | Perth | Fast bowler |
  | Wade Taylor | Sydney Sixors | Off-spinner |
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
| **Take the place and id of one player at each club (built)** | Squad sizes, list orders, club nationality counts and every draw keyed by a player id stay as they were. Only those six players' own names, ages, hands and ratings differ |
| Add them as 21st players | Squads of 21, new contracts and wage totals at two clubs, and changed list orders |
| Sign them as free agents | The user might never meet them, and an auction would place them |

The places are `p020`, `p029`, `p041`, `p093`, `p103` and `p125` (`team-01`, `02`, `03`, `05`, `06` and `07`). The pack is `TIERED_FEATURED_PACK` in `packages/data/src/tiered-featured-players.ts`, pinned by its canonical hash. Nothing is drawn.

- **They come with the default names.** With the box unticked there are none. The other ways are to have them always, or to give them a box of their own.
- **Limit.** Their strong ratings go up to 95 and may stay there when players develop. Every other player keeps the usual limit. They age, tire, lose form, ask for wages and retire as anyone does.
- **The user's own edits win.** If a career's edit set changes that player in any way, the star stays out.
- **They are not in the eight-team career, exhibitions, tournaments or scenarios.**

### What the star players do to results

Measured with `scripts/names/star-players-soak.ts`: the same base seeds played for one season with and without the six, on auto, with the user's club elsewhere (`team-12`). Three seasons with them and two without finished (the third run without them hit its time limit), so read these as rough sizes.

| Player | Matches | Figures over three seasons |
|---|---:|---|
| Sam Forbes | 29 | 32 wickets at about 3.9 runs an over; 878 runs |
| Lachlan Stuart | 28 | 27 wickets at about 3.5 runs an over |
| Wade Taylor | 29 | 36 wickets at about 2.9 runs an over |
| Paul Bracewell | 28 | 1,270 runs, strike rate 140 to 159 |
| Julian Penwright | 27 | 956 runs, strike rate 135 to 146 |
| Alex Forbes | 28 | 1,058 runs, strike rate 128 to 141 |

- **Sam Forbes's bowling came down** from 92 to 95 in each skill to 87 to 89 (owner item 285). At the higher figures the cost was 2.7 runs an over in an earlier six-season run.
- **One star does not carry a club.** Sydney's side finished last in all three seasons with Wade Taylor.
- **The computer sends in its best batters first,** so Paul Bracewell opens for a computer club. A user who runs the club can set the order.
- **The game has no bowling speed yet,** so Lachlan Stuart's pace shows only as strong movement and variation.
- They age, tire, lose form and may leave when a contract ends.

## Formats

| New | Contents |
|---|---|
| World state V22 and its match-day save | V21's fields, `nameLayer` (either layer's reference, or null) and `featuredPlayers` (the pack's reference with the ids placed, or null) |
| Stored opening V13 | A V22 opening as stored |
| Export V23 | Export V22's layout for a V22 save |
| Name layer V2 | V1's layout with the new competitions and the lists of names for created players |

`featuredPlayers` names up to six players. That is 13 new schema files (768 in all). No earlier schema file changed. Every save, load and import refuses a reference to any other name file or star pack, and any other player id.

## The names file

`packages/data/worlds/australian-indian-names-24-02.json` holds altered names only and is pinned by size and hash. 180 of the 480 starting players differ from the first layer. The 180 new names were compared with 39,242 cricketer labels from Wikidata and none matched; nor did either star's name or any created-name pair. That does not prove that no real player has one of them. The ages of the 20 ACT players could not be confirmed there [Unverified].

## Still showing invented names

- The eight nations (item 274 is separate work).
- The player editor and the exhibitions between the 24 clubs. They work on the generated world itself.
- The eight-club game: career, quick match, tournaments, rain and scenarios (items 268 to 271 are separate work). So "saved single matches and tournaments show the new names too" (item 272) is not built here.

## Bundle size

Measured with `npm run build && npm run budgets:check`: FAIL. The limits are the owner's and are not changed here.

| Metric | Measured | Limit |
|---|---:|---:|
| `assets/australian-indian-names-24-02.json` raw / gzip | 143,651 / 13,781 | none yet |
| `assets/TieredCareerApp.js` gzip | 16,430 | 16,400 |
| `assets/managed-match.js` raw | 66,327 | 66,300 |
| `assets/tiered-base.js` raw / gzip | 64,955 / 20,345 | 63,500 / 20,000 |
| `assets/tiered-career.worker.js` raw / gzip | 728,691 / 221,426 | 720,200 / 218,800 |
| `offline-manifest.json` raw / gzip | 2,701 / 1,002 | 2,700 / 1,000 |
| `sw.js` raw / gzip | 4,646 / 1,908 | 4,600 / 1,900 |
| `total:script` raw / gzip | 2,448,574 / 663,472 | 2,446,600 / 662,900 |
| `total:other` raw / gzip / files | 1,228,162 / 100,866 / 5 | 1,084,500 / 87,100 / 4 |
| `total:worker` gzip | 809,765 | 807,000 |
| `total:precache` raw / gzip / files | 7,786,578 / 2,141,165 / 57 | 7,632,200 / 2,124,100 / 56 |

Most of the growth is the second names file. The first must stay for careers that use it.
