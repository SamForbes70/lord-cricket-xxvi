# All-time greats: design

> **Owner decision, 26 December:** the greats use their real names (item 296), not the altered names recommended below. Building waits until after the release (item 300). The trade mark findings below still stand and need settling before real names ship.

> **28 December 2026:** the match is built (sections 4 and 6). The owner's later decisions replace parts of this page: any great up to 1990, living or not, under real names, with "Don Bradsmen" the one exception (items 304 to 308), and building before the release (items 346 and 347). There are now 66 players in six elevens. Results: [GREATS_BALANCE.md](GREATS_BALANCE.md).

26 December 2026. Request 5 in [the owner's requests](OWNER_REQUESTS_2026-12-26.md). **Design only. Nothing is built.** Code was read at `0b6f422`. No test or build was run for this page: NOT RUN.

**This page is not legal advice.** It is a summary of web research by an AI. A lawyer should check it before the game is sold or widely promoted.

This page names no proposed player. The list of 33, with sources and ratings, is a private working file for the owner. It must not be added to this public repository.

## 1. The short answer

- **The owner's assumption is half right.** Copyright is mostly not the problem, for old or new players. Age does not settle it: trade marks, and rules against suggesting a link or endorsement, can still apply.
- **Use altered names**, as the project already requires. Use deceased players only, no photos, no signatures and no real names in advertising.
- **"Our team versus the greats" can be built with no new saved format**, using the same path as today's touring sides.
- **Greats can also join a new three-tier career** through the existing world editing path, with one large side effect (section 5).
- **Ratings above 86 need the owner's word.** Item 269 allows only two named players above the normal limits.

## 2. Is it safe to use old players?

| Question | What was found | What it means here |
| --- | --- | --- |
| Copyright in names | Names are [generally not protected by copyright](https://www.ag.gov.au/rights-and-protections/copyright/copyright-basics) in Australia. The [Arts Law Centre](https://www.artslaw.com.au/information-sheet/protecting-your-professional-name/) says much the same | Not the main risk |
| Copyright in figures | Australian copyright [does not protect facts themselves](https://www.minterellison.com/articles/no-copyright-in-white-and-yellow-pages-directories-in-australia-telstras-appeal-fails), though an original compilation can be protected | Look up figures; do not copy a site's text, tables or database |
| Photos | A photo can have its own copyright | Draw our own generic figures |
| Trade marks | A name can be registered, whatever the player's era | Check each name |
| Passing off, Australia | There is [no separate image right](https://legalvision.com.au/celebrity-image), but passing off and misleading conduct law apply. A [commentary on the Bradman name](https://www.mondaq.com/australia/corporate-and-company-law/121602/sir-donald-bradman-a-loved-and-missed-family-member-or-a-brand-name-like-mickey-mouse) says an estate generally holds a dead celebrity's rights | No suggestion that a player, family or board approves |
| United Kingdom | [No general image right](https://dwfgroup.com/fr-ca/news-and-insights/insights/2026/6/celebrity-image-use-comparing-uk-and-us-law), but false endorsement can be challenged | The same |
| United States | Some states protect a person's name after death. [New York](https://www.nysenate.gov/legislation/laws/CVR/50-F) gives 40 years in some cases; California is reported at 70. College players [defeated a game maker's free speech defence](https://caselaw.findlaw.com/court/us-9th-circuit/1640527.html) at an early stage | The highest risk if sold there |
| India | A Delhi court held in 2023 that [names and statistics in the public domain could be used](https://globalfreedomofexpression.columbia.edu/cases/digital-collectibles-v-galactus/). That was an interim ruling | Helpful, not final |

**Not found:** a leading Australian court decision on whether passing off protects a person's reputation after death.

### The Bradman name

This name is a special case:

- **Company names.** The Corporations Regulations treat a company name as unacceptable if it wrongly suggests a link with Sir Donald Bradman ([Treasury extract](https://treasury.gov.au/publication/guidelines-for-ministerial-consent-to-body-corporate-names-under-the-corporations-act-2001/attachment-a-extracts-from-the-corporations-regulations), an older copy). ASIC has a [matching page for business names](https://asic.gov.au/for-business/registering-a-business-name/before-you-register-a-business-name/business-name-availability/guidelines-for-ministerial-consent/guidelines-for-ministerial-consent-undesirable-names-bradman-or-mackillop), seen only in search results because the page refused access. These rules cover company and business names. On our reading they do not directly cover a character in a game.
- **Trade marks.** The word BRADMAN is [registered to the Bradman Foundation](https://search.ipaustralia.gov.au/trademarks/search/view/573541/details), number 573541, for all goods in class 16. Other marks, and whether any covers games, were not checked.
- **Precedent.** Commercial cricket games with the name were made [under licence from the Foundation](https://mcvuk.com/business-news/media-pr/don-bradman-cricket-14-big-ants-cricket-game-gets-legendary/amp/).

The owner used this name as an example for the Hall of Fame. The game itself should not use it, or the famous average as a label.

### Players who may be alive

Some players of the 1950s are still alive or died recently. At least one leading 1950s player was [reported alive in April 2026](https://www.khaleejtimes.com/sports/cricket/gopinath-last-survivor-from-indias-first-test-winning-team-dies-at-96) and was left off the private list. Rule: no player goes in without a recorded death date from a named source.

### What altered names do and do not fix

They lower the risk and follow the house rule (items 145 and 150 in [the owner's decisions](../../decisions/OWNER_DECISIONS_2026-12-07.md)). They do not remove it. If players can still tell who is meant, a claim of a false link is still possible. So:

- respell both names, and never use a nickname that gives the player away;
- do not give the real home town, birth date or exact career record in the game;
- say "inspired by the great eras of cricket" and "not endorsed by any person or body";
- check that each altered name is not some other real player's name. **This has not been done yet.**

## 3. Who is in, by role

Three elevens, 33 players. Each eleven has the same shape:

| Role | In each eleven | In all |
| --- | --- | --- |
| Opening batters | 2 | 6 |
| Middle order batters | 3, one of whom can bowl | 9 |
| All-rounder | 1 | 3 |
| Wicketkeeper | 1 | 3 |
| Fast or medium bowlers | 2 | 6 |
| Spin bowlers | 2 | 6 |

This gives six bowlers a side. The import rule needs five and a keeper (`packages/simulation/src/roster-import.ts:45`). The suggested eleven aims for six (`packages/data/src/eleven.ts:12`). At least five of the 33 are chosen partly for great fielding, and left-handers and every main spin type are included.

All 33 are men. A women's eleven would be a good later addition with its own research.

**Method for each player**

1. Career figures, birth and death from a named public source.
2. Five-day ratings set by judgement, compared within the 33.
3. Twenty20 and one-day ratings made by a written rule. **These are guesses:** the players never played those formats.
4. An altered name, a playing age between 25 and 30 in 2027 and an invented birth date.
5. The owner approves names and ratings privately. Only then does a data file with altered names enter the repository.

Birth dates must be invented for a technical reason too. The game stops with an error for anyone born before 1900 (`packages/simulation/src/player-lifecycle.ts:151-153`), and real dates would retire everyone at once.

## 4. Our team versus the greats

**Recommended path: a two-side roster built when needed.** Today's touring sides already work this way. `generatedRosterPack` takes a world and two squads, makes a roster through the normal checks and stores nothing extra (`apps/web/src/tournament/generated-roster.ts:20-24`, `:70-97`). The match then starts as a custom match with a roster, which exists now (`apps/web/src/main.tsx:1979`). A saved match already carries its roster.

- **Who can play:** any of the eight clubs, a saved edited world, or later the user's own three-tier squad. The three-tier worker must hand over the user's club only, so other clubs' hidden ratings stay hidden.
- **Formats:** Twenty20, one-day and five-day. The five-day engine is still the early synthetic one, so its scores will be less realistic.
- **Screen:** a "Play the greats" choice in Custom match. Pick your side, one of three great elevens, the format and the ground. A later version lets the user pick any 11 of the 33.
- **Batting order:** the suggested order sorts by batting skill, so it may not open with the openers. The greats need a fixed order in their data.
- **Records:** these matches stay out of career statistics, as custom matches do now (`packages/projections/src/historical-stats.ts:38-39`).

**No new saved format is needed.**

A series against the greats is harder. Saved tournaments are tied to the eight-club world (`packages/contracts/src/custom-competition.ts:53`), so that needs its own check.

## 5. Selecting greats for your own club

| Way | New saved format | Notes |
| --- | --- | --- |
| Custom match, greats added to your squad | None | The same roster path. A player can be on one side only |
| **New** three-tier career | None expected | World edit sets can create players and already allow a `SHIPPED_PRESET` origin (`packages/contracts/src/world-edit-set.ts:36`). Each created player replaces an existing one (`packages/contracts/src/player-edit-set.ts:56-62`). |
| New eight-team career | Yes | Rating edits do not reach that career now |
| A career already under way | Yes | Players would have to join mid-career. World states V22 to V24 are reserved, so V25 at the earliest |

**The side effect.** In a career started from an edit set, **every** player may develop up to 95, not only the greats (item 194; `packages/simulation/src/tiered-lifecycle.ts:109-120`). Over many seasons ordinary players could catch the greats. Changing that needs a new development rule and the owner's approval. Also check that created players' altered names show correctly under the career's display names. This was not tested.

## 6. Rating limits

| Limit | Value | Where |
| --- | --- | --- |
| Highest shipped or normally developed rating | 86 | `packages/simulation/src/player-edit-set.ts:62`, `packages/simulation/src/player-lifecycle.ts:126` |
| Highest rating in the editor's Realism mode | 95 | `packages/simulation/src/player-edit-set.ts:41-54` |
| Highest Twenty20 total over 14 skills, Realism | 810 | The same |
| Roster import | 0 to 100, no total | `packages/simulation/src/roster-import.ts` |

**Proposed rule for greats**

- Each great has up to five signature skills from 87 to 95 in a format. Everything else is 86 or less.
- Nothing is above 95. Nobody is above 86 at everything.
- The Twenty20 total stays at 810 or less, except for eight players allowed up to 900.

**Why the exception.** The 810 limit does not suit true all-rounders. Batting, bowling and fielding all count, so a great all-rounder drafted by judgement came out near 1,000. Trimmed to 810, that player looks ordinary. In custom matches 900 works, because roster import has no total. In a Realism career it is refused, so those eight need a trimmed copy.

Match results above 86 are outside the range the match models were tuned on. Before release, play a batch of greats against club sides and report how often the greats win. A good target is a strong favourite, not a certain winner.

## 7. Phases

| Phase | What | Size | New saved format |
| --- | --- | --- | --- |
| 0 | Owner approves the private list; altered names checked | Small | None |
| 1 | Data file with altered names; validator; balance report | Small to medium, 1 pull request | None |
| 2 | "Play the greats" custom match | Medium, 1 pull request | None |
| 3 | Pick your own great eleven; use your three-tier squad | Medium, 1 pull request | None |
| 4 | Greats in a new three-tier career | Medium, 1 or 2 pull requests | None expected; confirm first |
| 5 | Greats in the eight-team career or one under way | Large | Yes |

Items 249 and 254 hold back new game modes until earlier work is done. Phase 2 is arguably a new kind of custom match, not a mode, but the owner should say.

## 8. Risks

- **Legal.** See section 2. The risk grows if the game is sold, advertised or offered in the United States.
- **Privacy of the list.** One careless commit puts real names in public history. Keep the private file outside the repository and run the unaltered-name check outside it too.
- **Balance.** Three elevens of 90s may crush club sides.
- **Arguments about ratings.** They are opinions. Say so on the screen.
- **Speed and stamina work.** Its [design](BOWLING_SPEED_AND_STAMINA_DESIGN.md) may give fast bowlers a top speed. Greats should get speeds after that settles, marked as estimates.

## 9. Decisions for the owner

1. **Altered names only, with no unaltered name in the game or repository?** Recommended: yes.
2. **Deceased players only, with a sourced death date?** Recommended: yes.
3. **For the most famous batter of all, use a name further from the original, and no famous average?** Recommended: yes. The other choice is to ask the Bradman Foundation for a licence.
4. **Approve the 33 names and ratings in the private list?** Recommended: review the names first, then the ratings.
5. **Extend item 269 so greats may be rated up to 95 in their signature skills?** Recommended: yes, for greats only.
6. **Allow eight greats a Twenty20 total of up to 900 in custom matches?** Recommended: yes, with trimmed copies for careers.
7. **Build the custom match first and careers later?** Recommended: yes.
8. **Is "Play the greats" allowed before the earlier work in items 249 and 254 is finished?** Recommended: queue it after that work.
9. **Get a lawyer's opinion before any paid release?** Recommended: yes.
