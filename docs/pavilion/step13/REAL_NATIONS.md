# Real nations for internationals

Owner request of 24 December 2026 and decisions 274 and 275. The full design, whose recommendations those decisions accepted, is [REAL_NATIONS_INTERNATIONALS_DESIGN.md](../step5/REAL_NATIONS_INTERNATIONALS_DESIGN.md). This page says how it is built.

## How it was before

- The eight invented nations are in `packages/data/worlds/fictional-nations-08-01.json`: eight names and colours, each club's home nation (three clubs a nation) and the nation of each of the 480 starting players, 60 a nation.
- A player created during a career takes a nation in `tiered-nationality.ts`: a youth player takes the home nation of the club, a free agent a seeded draw, both leaning to a nation that has fallen below 60. The career saves it.
- At the two naming days `tiered-call-ups.ts` picks 13 for each nation: the best eleven, then a keeper and a bowler, while every club keeps 14 available players, a keeper and six who can bowl. Eight nations at 60 players each always fill.

## The ranking

[Unverified in the decision log] The log says only "the May 2026 ranking" and does not list it. The order is the one the step 5 design took from the International Cricket Council's release of 5 May 2026: India, England, Australia, New Zealand, South Africa, Pakistan, West Indies, Bangladesh. The pack keeps the release's date and address. It was not fetched again for this build.

The points are ours, not the council's: 1,105 for India down in steps of 30 to 895 for Bangladesh.

## What real nations change

The starting players of the third name layer give these numbers:

| Nation | At clubs |
| --- | --- |
| Australia | 304 |
| India | 109 |
| England | 24 |
| New Zealand | 15 |
| South Africa | 11 |
| West Indies | 8 |
| Bangladesh | 3 |
| Pakistan | 1 |
| Sri Lanka and Afghanistan, which are not in the eight | 3 and 2 |

Six nations cannot fill a squad from the clubs, so invented home-based players fill them.

## Version: a new one, world state V28

Decision 274 allows one new save version. Two ways were open.

- **Folding it into V27.** One version fewer. But V27 is measured, tested and queued, and the 9 January build needs it. Every V27 measurement would have to be taken again, and this work would hold V27 up.
- **A later version, V28 (chosen).** Safer. No schema, pack, pin or byte of V22 to V27 changes, and it can merge, wait or be dropped by itself.

V28 is V27 with one more field, `nations`: the pack by hash, and the ranking at the end of each finished season. Inside it the season state (V5), progress (V5), calendar (V2), call-ups (V2) and squads (V2) are new because the old ones name the invented pack or hold 13 players. The stored opening is V18 and the export V29. Finished-season records, completions and kept archives are V27's.

Only new careers with the default names use it. A career on the original names or on an edited world still opens as V27 with the invented nations, because the pack gives nations to the players of the third name layer.

## Whose nation is what

Nothing is looked up or guessed by name. In order:

1. A country marked beside the player in the name list is their nation.
2. Otherwise the country of the competition their club is listed in: Australia for the Big Bash League, the Sheffield Shield, the second eleven and Brighton; India for the Indian Premier League. The first and last of those competitions mark their overseas players, which is why an unmarked player is read as local. [Inference]
3. The five from Sri Lanka and Afghanistan keep their own country. They play no internationals and are never given another nation.
4. The 22 stars, guests and named cricketers have no nationality in the data. The owner shared them among the eight (item 446), and the pack names each one's nation: see "Built" at the end.

**Cases the data does not settle.** Rule 2 gave these a nation though their mark is not "local": 11 Big Bash League replacement players, 8 Big Bash League captains and 6 Indian Premier League captains. Their ids are in the pack under `unmarked`. The 103 players marked "Squad" in the Indian Premier League and the 120 in the Sheffield Shield carry no country mark either; the rule reads them as Indian and Australian.

The two listed players who are under 18 in real life, `p273` and `p280`, stay as they are: their shown names, invented ratings and invented birth dates (1992 and 2003) are untouched. Rule 2 makes them Indian, so they can be picked like anyone else in the game, as they can for an invented nation now.

## Home-based players

A nation with fewer than 30 club players as a season opens has a group of 16: 2 keepers and 8 who can bowl, core ratings no higher than 75. Their usual level is 67, 66, 67, 65, 63, 65, 60 and 61 in the order of the ranking (first set at 65 to 69, which put Pakistan's thirteen invented players above India). They belong to no club, so they have no wage, auction, club statistics or tiredness, and a club that looks for them will not find them. A player leaves the group at 34 to 38 and one turning 19 to 21 that year takes the place. One place in every group is always held by someone of that age, who leaves at 22, so there is always a player aged 18 to 21 on both naming days and never anyone under 18. (As first built, one group in six had nobody of that age.)

They are not saved. Each follows from the pack, the career's seed and the season, so a reload gives the same people. Every invented name was checked against a register of 19,067 cricketers: no family name used is held there by anyone with the same first initial. That register is not in the repository.

## Selection, ranking and fixtures

- Form counts a little: at most 3 points either way, none below 60 balls faced or 48 bowled.
- A club player counts as 5 better than a home-based one. The nation with fewest club players names first.
- A 14th place goes to a player aged 18 to 21. They play the third match when the series is 2-0, or the first against a nation at least four places lower.
- Window 1 keeps the rotation, moved one step a season. Window 2 is set by the ranking as the season opens: the top four play each other and so do the bottom four.
- A nation without clubs plays at home at plain city names, each on the boundaries and pitch of a ground the game already has.
- Ranking points carry forward. A winner takes 2 to 8, more against a stronger side.

## Names, colours and emblems

Real country names, two plain colours each, and an emblem drawn in code for the game: a feather, an oak, a sun, a wave, a baobab, a peak, a shell and a boat. None follows a board's badge.

## Results

Measured on 1 January 2027, before the 22 were shared and with home-based levels of 67, 66, 67, 65, 63, 62, 61 and 60, with `nations-measure.ts`, `nations-summary.ts` and `nations-spread.ts` in `scripts/step13/careers`. Raw rows are not committed.

**Six seasons of one V28 career** (seed `lcxxvi-nations-02`, computer plays everything):

| Target | Result |
| --- | --- |
| No season stops | PASS, 6 of 6 |
| At least 14 available at every club | PASS, 14 |
| At most 6 away from one club in a window | PASS, 6 |
| 1.5 to 4 nations change place a season | PASS, 2.8 |
| First beats eighth 60 to 85% | PASS, 67%, but only 3 matches |
| A season under 150 s of processor time | FAIL, up to 205 s. V27 took 207 s on the same busy machine, so the nations add nothing measurable |
| At least 2 leaders in 20 seasons | 2 in 6 seasons (India, Australia). Twenty seasons NOT RUN |
| Import under 768 MiB of memory | NOT RUN |

| Nation | Invented players in a squad, mean (range) | Won of 36 | Points after season 6 (start) |
| --- | --- | --- | --- |
| India | 0 | 18 | 1,079 (1,105) |
| England | 3.9 (3 to 6) | 12 | 998 (1,075) |
| Australia | 0 | 33 | 1,148 (1,045) |
| New Zealand | 5.7 (5 to 6) | 16 | 1,020 (1,015) |
| South Africa | 5.6 (3 to 9) | 18 | 1,010 (985) |
| Pakistan | 13.0 (12 to 14) | 11 | 900 (955) |
| West Indies | 7.0 (5 to 9) | 12 | 901 (925) |
| Bangladesh | 9.8 (9 to 12) | 17 | 944 (895) |

**Australia is too strong.** In 672 innings between the first squads of two new careers it won 99% of its matches, and 40 innings of all nations ended under 60. With the stars, guests and named cricketers left out it won 80% (448 innings) and 9 ended under 60. No rating was changed, so this waits for the owner: rule 4 above is the cause.

**Club cricket.** On one seed the opening squads, contracts and club fixtures are the same as V27's, and so are all 48 club matches before the first squads are named. After that different players are away, so results differ.

**Older careers.** `v26-goldens.ts` passes: V24, V25 and V26 are the same bytes. One V27 season and its close gives the same hash at every match day as the code this branch started from.

## Evening out the nations

**Registered on 1 January 2027, before any arm below was measured.** The 99% and 80% above were known; they are why this section exists.

### Who counts as Australian only because the data gives no country

- **Six stars, three guests and thirteen named cricketers, 22 in all.** None of them is based on a real cricketer according to this repository: each is a name the owner gave (items 269, 285, 289 and 311, and request 20) with a role and ratings written for the game. They stay Australian. Some of the names may remind a reader of a real cricketer; the repository does not say so, and nothing is guessed from a name.
- **No great is among them.** The all-time greats have their countries in their own pack, and they play only in the exhibition mode, never in a three-tier career.
- **Uncertain, left as they are:** the 11 replacement players and 8 captains of the Big Bash League listed under `unmarked` in the pack. The 6 captains of the Indian Premier League there count as Indian by the same rule. The 120 Sheffield Shield players have no mark for anyone, and the list has no other country for them.

So no player has a country of their own to be moved to, and **arm (b) is the same as arm (a)**.

### Arms

| Arm | What it is |
| --- | --- |
| a | As built at `c083eeb` |
| b | Guests and greats in their own countries: the same as (a), as said above, so not played twice |
| c | (a) with the home-based levels set nation by nation, up or down, and always a player of 18 to 21 in each group |
| d | Only if (c) misses: (c) with at most so many of the 22 in one national squad |
| e | Only if (d) misses: other selection limits that change no rating. Reported as choices for the owner, not built |
| f | Added on 1 January after (a) was measured and levels were tried on careers 11 to 14, before any match of (f): the 22 shared among the eight nations, since they are invented people. This changes who the owner's cricketers play for, so it is a choice for the owner and is not built. Who goes where is set on careers 11 to 14 |

Every arm plays the first squads of careers `lcxxvi-nations-spread-1` to `4`, 16 matches a pairing in each, so 64 a pairing and 448 a nation. Levels are tried out on careers 11 to 14, whose figures are not results. A tie is half a win to each. At 64 matches a pairing is good to about 6 points either way (one standard error), and a nation's total to about 2.

### Marks

| Mark | Passes if |
| --- | --- |
| E1 | The strongest nation wins 60 to 75% overall |
| E2 | No nation wins under 30% |
| E3 | Among India, England, Australia, South Africa and New Zealand, no pairing is above 80% |
| E4 | In each nation with a home-based group, the club players named score better on average than the home-based players named, by the number selection itself uses (the better of batting and bowling) |
| E5 | No squad under 13, every club keeps 14 |

Nothing here may change an existing player's rating, or anything in V27 or older.

### Results, 1 January 2027

Each arm is 3,584 innings on careers 1 to 4. Share of matches won by each nation:

| Nation | a, and b | c | d, no stars at all | f |
| --- | --- | --- | --- | --- |
| India | 54% | 46% | 50% | 48% |
| England | 48% | 26% | 27% | 48% |
| Australia | 100% | 99% | 74% | 67% |
| New Zealand | 55% | 53% | 59% | 49% |
| South Africa | 48% | 46% | 51% | 56% |
| Pakistan | 40% | 58% | 64% | 40% |
| West Indies | 26% | 27% | 28% | 48% |
| Bangladesh | 30% | 44% | 47% | 43% |
| **E1** strongest, 60 to 75% | FAIL 99.8% | FAIL 99.2% | PASS 73.8% | PASS 66.9% |
| **E2** weakest, 30% or more | FAIL 26.5% | FAIL 25.9% | FAIL 27.5% | PASS 40.3% |
| **E3** widest pairing of the five, 80% or less | FAIL 100% | FAIL 100% | FAIL 89.1% | PASS 66.4% |
| **E4** club players ahead of home-based | FAIL, England | PASS | PASS | PASS |
| **E5** squads and clubs | See Results above | NOT RUN | NOT RUN | NOT RUN |

Home-based levels by ranking place (India and Australia have no group, so their 67 is not used): (a) as above; (c) and (d) 67, 56, 67, 68, 65, 68, 63, 65; (f) 67, 66, 67, 65, 63, 65, 60, 61.

- **(c) cannot work.** The stars lift Australia's squad by about 9 points, more than invented players can make up while real players stay ahead of them. England's own club players average about 61, so E4 holds its home-based players down with them.
- **(d) misses with no star in any squad.** A limit of one or more puts stars back into Australia, so looser limits were not run to the end.
- **(e) was not played on careers 1 to 4.** Tried on the tuning careers only, with no stars and at most 5 or at most 3 tier 1 players a squad: both missed.
- **(f) is the only arm that passes E1 to E4.** In a career's order of ability, the 22 go to: India, England, New Zealand, South Africa, West Indies, Bangladesh, Pakistan, Australia, India, England, Pakistan, Bangladesh, South Africa, England, India, Australia, England, West Indies, Bangladesh, South Africa, India, England.

**Recommended: (f), if the owner agrees** that these invented cricketers may play for different countries. It changes no rating, club or name. The owner agreed on 1 January 2027.

## Built: the 22 shared (item 446)

| Nation | Who |
| --- | --- |
| India | Paul Bracewell, Drew Yodel, Scott Headbutt, Callum Haggis |
| England | Alex Forbes, Neil Newton, Jimmy Temple, Regenald Kemp, Richard Atkins |
| Australia | Mark Bryn, Andrew Yoland |
| New Zealand | Julian Penwright |
| South Africa | Wade Taylor, Stan McDougal, Bobby Dazzler |
| Pakistan | Craze Parnham, John Elias |
| West Indies | Sam Forbes, Chris Thommo |
| Bangladesh | Lachlan Stuart, Gene Pahiry, Tone Baley |

It is the order of ability above with every tie settled once, so each has the same nation in every career. It is in the pack, which a career names by its hash. No rating, club or name changed.

**First squads, 16 matches a pairing and career** (`nations-spread.ts`, as arms (a) to (f)). Careers 5 to 8 had no part in choosing the split or the levels.

| Nation | Careers 1 to 4 | Careers 5 to 8, unseen | All eight |
| --- | --- | --- | --- |
| India | 51.1% | 54.0% | 52.6% |
| England | 45.1% | 54.6% | 49.8% |
| Australia | 64.1% | 59.5% | 61.8% |
| New Zealand | 51.3% | 48.1% | 49.7% |
| South Africa | 54.5% | 49.6% | 52.0% |
| Pakistan | 41.6% | 40.2% | 40.9% |
| West Indies | 47.9% | 46.1% | 47.0% |
| Bangladesh | 44.4% | 48.0% | 46.2% |
| **E1** strongest, 60 to 75% | PASS 64.1% | FAIL 59.5%, more even than the mark asks | PASS 61.8% |
| **E2** weakest, 30% or more | PASS 41.6% | PASS 40.2% | PASS 40.9% |
| **E3** widest pairing of the five, 80% or less | PASS 68.8% | PASS 66.4% | PASS 64.5% |
| **E4** club players ahead of home-based | PASS | FAIL, England, 66.9 against 67.0 | PASS |

117 of 7,168 innings ended under 60. Nothing was tuned after careers 5 to 8 were seen.

**E5, and six seasons of one career** (seed `lcxxvi-nations-02`, computer plays everything): PASS. No squad was under 13, and every club had at least 14 players available.

| Target | Result |
| --- | --- |
| At most 6 away from one club in a window | PASS, 6 |
| 1.5 to 4 nations change place a season | PASS, 2.5 |
| First beats eighth 60 to 85% | PASS, 67%, but only 3 matches |
| A season under 150 s of processor time | FAIL, up to 249 s on a busy machine. Not caused by the sharing, as far as V27's 207 s on a busy machine shows [Inference] |
| Nations that led the ranking | India, then Australia |

Australia won 27 of 36 there, 75%, and ended first; India won 22, West Indies 19, New Zealand, South Africa and Bangladesh 17 each, Pakistan 11 and England 9. One career is too few matches to judge a nation by.

**Import memory, limit 768 MiB: FAIL straight after a first launch, with or without real nations.** A career of five seasons (`nations-long.ts 5 <file>`), imported in Chromium 141 in a fresh profile with `scripts/step5/tiered-proof-browser-import.ts`, 2 January 2027, nothing else running:

| Import starts | V28, 29.1 MB | V27 without this work, 27.7 MB |
| --- | --- | --- |
| 3 s after the first page opens, as the script does | 788, 789, 834 MiB: FAIL | 701, 802, 779 MiB: FAIL in two of three |
| 60 s after | 653, 640 MiB: PASS | 647, 619 MiB: PASS |
| 3 s after, offline copy blocked | 769, 759 MiB | NOT RUN |

Every import succeeded. The excess is there without real nations, and most of it goes once the page has settled; the first launch is still storing the offline copy then. [Inference] How much real nations adds in the first seconds is not clear from three runs each. An import took about 33 s against 28 s. This is a fault of the game as it stands, for its own piece of work. It was found and dealt with on 2 January 2027: docs/pavilion/step13/IMPORT_MEMORY.md.

The five-season career also saved, closed, reopened, exported, imported and played on the same: PASS. `v26-goldens.ts`: PASS, the same bytes.

NOT RUN: twenty seasons, and the import of a career that long.
