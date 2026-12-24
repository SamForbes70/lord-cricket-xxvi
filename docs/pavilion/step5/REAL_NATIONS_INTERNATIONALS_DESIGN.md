# Real cricketing nations, a ranking, and juniors in internationals (design)

Design only, 24 December 2026, branch `design/real-nations`, from `main` at `cf3dae8`. No game code. Nothing here is built or approved.

Owner direction, 24 December: "Also ensure that Internationals are played between real cricketing nations and they are ranked accordingly. The best players out of the 3 tiers will be selected up for the Internationals, allowing teams to blood some up and coming juniors."

This page is the authority on nations. The IPL and names design (branch `design/ipl-second-tier`) owns club lists, player names and the names save version (section 11). Owner items 235 to 248 are in pull request 371, not yet on `main`.

## 1. Recommendation in short

1. **Eight real nations**, starting in the order of a dated published ranking.
2. **Each player's nationality follows the player he is listed as.** An Australian-listed player plays only for Australia.
3. **Nations short of club players are topped up with home-based players**: invented players who belong to no club and appear only in internationals.
4. **A ranking that moves**, using a points method of our own, shown to the player and used to set one of the two windows' fixtures.
5. **Selection on ability plus recent form**, from all three tiers.
6. **One extra squad place for a player aged 21 or under**, with a fixed rule for when he plays.
7. **New careers only.** Existing careers keep the eight invented nations.

The catch: Pakistan and Bangladesh would be mostly home-based players at first, because the club lists hold only one or two of their players each.

## 2. What happens today

| Question | Today | Where |
| --- | --- | --- |
| Which nations? | Eight invented ones, 60 of the 480 players each: 14 home players and 6 from other nations at every club | `packages/data/worlds/fictional-nations-08-01.json`; checked in `packages/data/src/tiered-world.ts:100` to `:122` |
| Who is eligible? | Any player at any of the 24 clubs with that nationality. Free agents and academy players are not | `packages/simulation/src/tiered-call-ups.ts`, `poolOf` |
| How is a squad chosen? | Best eleven on T20 ratings plus training readiness, then a spare keeper and a spare bowler: 13. Fatigue only breaks ties | `tiered-call-ups.ts`; `packages/simulation/src/fixture-policy-v2.ts:36` to `:79` |
| Do tiers matter? | No. A tier 3 player with better ratings is picked ahead of a tier 1 player | same |
| Does form matter? | No. Runs and wickets this season are not read | same |
| How do juniors get in? | On ratings only. No place is kept for them | same |
| What protects clubs? | A call-up is passed over if the club would have fewer than 14 players, no keeper, or fewer than six bowlers | owner items 4 and 25 |
| What is played? | Two windows a season, four three-match series in each: 24 matches, all by the computer. A called-up player misses two club rounds a window | `packages/simulation/src/tiered-international-calendar.ts` |
| Who meets whom? | A fixed rotation. Strength and past results play no part | same, `internationalPairingStep` |
| How do results count? | A nations table for the season, marked "For display only". It starts from nothing each season | `packages/simulation/src/tiered-tables.ts:125`; `apps/web/src/tiered/TieredCareerApp.tsx:676` |
| Is there a ranking? | No | |
| Do internationals develop a player? | Yes, a little. They count with club matches at the season close (40 balls faced, 36 balls bowled or 4 matches each give a chance of extra growth) | `packages/simulation/src/tiered-career.ts:74`; `packages/simulation/src/player-lifecycle.ts:880` to `:950` |
| New players' nations? | Youth take their club's home nation, free agents a seeded draw. Both lean towards nations under 60 | `packages/simulation/src/tiered-nationality.ts` |

**Already works:** selection from all three tiers on ability, call-ups with club protection, international statistics and caps, and some development from playing. **Does not exist:** real nations, a ranking, form in selection, and any place for juniors.

### Scratch measurement

A small script on the shipped world files, not committed. It uses a simplified copy of the selection and protection rules, so treat the figures as estimates. The nationality rows use the overseas marks in the current tier 1 list and 200 random draws of six overseas players for each IPL side, weighted by my own guess at their countries. The real IPL draft will differ.

| Measure, window 1 | Today | Nationality by listed player, no top-up |
| --- | ---: | ---: |
| Players called up | 103 | about 67 |
| From tier 1 / tier 2 / tier 3 | 41 / 38 / 24 | 25 / 39 / 3 |
| Most from one club | 6 | 6 |
| Called-up players aged 21 or under | 14 | not measured |

Expected club players by nation under the same assumptions: Australia 304, India 112, England 23, New Zealand 14, South Africa 10, West Indies 7, Afghanistan 4, Sri Lanka 3, Bangladesh 2, Pakistan 1. Only Australia, India and usually England could name 13 without help.

Real nationalities alone would therefore stop the season: a nation without a legal eleven ends it with `INTERNATIONAL_SQUAD_BELOW_MINIMUM` (item 47). Tier 3 players would rarely be called up, because nearly all are Australian and Australia has 13 places for about 304 players. That is believable, but it is a change from today.

## 3. The hard problem: three answers and a mix

- **A. Nationality by listed player**, with thin nations naming short squads or borrowing.
- **B. Real country names over today's equal split.** Nothing moves; "Aldmoor" becomes a real country.
- **C. Overseas players who exist only for internationals**, for every nation except Australia and India.
- **D. A and C together:** club players keep their listed nationality, and home-based players only fill the gaps.

| Test | A | B | C | D (recommended) |
| --- | --- | --- | --- | --- |
| Believable? | Players yes, but about four of the eight nations cannot field a side | No. A player with an Australian name could play for Pakistan | Partly. An English player at a Big Bash club could never play for England | Yes, though two nations are mostly invented players at first |
| Best of the three tiers? | Yes, where a side exists | Yes, by ratings | Only for Australia and India | Yes. Club players are preferred |
| Effect on clubs | About 67 call-ups a window, few from tier 3 | None: 103, as today | About 26 | About 67 |
| Protection rule | Unchanged, but the season stops | Unchanged | Unchanged and rarely tested | Unchanged, and a legal side always exists |
| Save size | No real change | No change | About 0.1 MB more | About 0.1 MB more |
| Effort [Inference] | Medium, and incomplete | Small | Medium | Medium to large |

**Recommend D.** B is the cheapest and could ship first, but it breaks the thing the owner asked for as soon as a squad list is opened. A does not work alone.

The save size figure is 96 home-based players at about 1,040 bytes each (the average player record in the world file). A whole save holds 5.7 MB at the second season and 15.8 MB at the twenty-first ([stage 5D](STAGE5D_PROOF_RERUN.md)).

## 4. Nations and the starting ranking

The International Cricket Council's annual update, released 5 May 2026 ([source](https://www.icc-cricket.com/media-releases/india-and-australia-retain-top-positions-in-men-s-and-women-s-t20i-team-rankings-after-annual-update)), gives the men's T20 order below. It informs the starting order only. Its ratings and its method are not copied into the game.

| Start | Nation | Our starting points |
| ---: | --- | ---: |
| 1 | India | 1,105 |
| 2 | England | 1,075 |
| 3 | Australia | 1,045 |
| 4 | New Zealand | 1,015 |
| 5 | South Africa | 985 |
| 6 | Pakistan | 955 |
| 7 | West Indies | 925 |
| 8 | Bangladesh | 895 |

Sri Lanka and Afghanistan were ninth and tenth. A more recent table on Wikipedia, last updated in December 2026, puts England first and India second with the same eight nations. Its dates disagree with each other and the council's own page did not show its table when read, so the December order is [Unverified].

**Why eight?** Eight keeps 24 matches a season and fits the match and call-up records as they are. The numbers of nations and matches are fixed in the saved formats, so more nations means more new formats.

| Choice | Matches a season | Gain | Cost |
| --- | ---: | --- | --- |
| **Eight (recommended)** | 24 | Same season length and club effect as today | IPL players from Sri Lanka or Afghanistan have no national side |
| Ten | 30 | Adds Sri Lanka and Afghanistan | Two more mostly invented sides, new match and archive formats |
| Twelve | 36 | Adds Ireland and Zimbabwe; two divisions of six | Four more mostly invented sides, half as many matches again |

A player from a country outside the eight shows his real country and is marked as not in the international programme. He is never given another nation.

The game uses plain country names, two plain colours and no crests, board names, trophy names or official marks. West Indies is one side, as in real cricket.

## 5. How results move the ranking

This is **our own points method**, called "Lord Cricket nation points". It is not the council's method and the screen must say so.

After each match the winner takes points from the loser, so the total never changes:

| Winner's points before the match, compared with the loser's | Points taken |
| --- | ---: |
| 100 or more above | 2 |
| 50 to 99 above | 4 |
| Within 49 either way | 5 |
| 50 to 99 below | 6 |
| 100 or more below | 8 |

- A tie moves 2 points from the higher-placed nation to the lower if they are 50 or more apart, otherwise none. No result moves none.
- Points carry over from season to season with no reset. Ties in the ranking go to more wins this season, then the previous place. Whole numbers only, no randomness.

Scratch check, 400 made-up runs of 20 seasons without the game engine: between 2.0 and 3.7 of the eight nations change place each season, depending on how the true strengths compare with the starting order. A first version with points of 5 to 16 moved 3.5 to 5.1 places and was dropped as too jumpy.

**Expect Australia to rise.** In the scratch measurement Australia's best 13 had the highest average rating (70.4), then India (69.3), because they draw on the most club players. The real order says how nations start, not how strong they are in this world.

## 6. Fixtures and groups of nations

- **Window 1, open series:** today's rotation, moved on one step a season, so every nation meets every other over seven seasons. The host still alternates by season.
- **Window 2, ranking series:** the top four play each other and the bottom four play each other, using the ranking at the season opening. Each group rotates through its three pairings, so first does not always meet second. The higher-placed nation hosts.
- The groups are only a fixture rule: nations move between them as the ranking moves. Both windows are fixed at the season opening, as today.

**Grounds.** Today a nation hosts at its three clubs' grounds. With real nations only Australia and India have clubs. Each other nation gets three venues shown as plain city names, each using the boundary and pitch values of one of the 24 existing grounds. The screen names the city. No new ground data reaches the match engine.

## 7. Selection

1. **Pool:** every available player at the 24 clubs with that nationality, plus the nation's home-based players if it has them.
2. **Score:** today's batting and bowling scores plus form. Tiers are not weighted in ability, because a rating means the same in every tier.
3. **Form:** worked out from club matches this season up to the naming day. It is worth at most 3 rating points up or down on each skill, and zero below 60 balls faced or 48 balls bowled. A good record counts in full in tier 1, 80% in tier 2 and 60% in tier 3. A poor record counts in full everywhere.
4. **Club players first:** a club player is treated as 5 rating points better than a home-based player. This follows the owner's words without picking eight bowlers because only bowlers play at clubs.
5. **Eleven, spare keeper, spare bowler:** as today.
6. **Junior place:** section 8.
7. **Order of naming:** the nation with the fewest club players picks first, so India does not use up an IPL club's spare places before West Indies names a side. If that leaves a later nation without a legal eleven, the stage 5C joint naming still runs.

The 3, 5, 80% and 60% are starting values to measure, not findings. Form can be passed in through the readiness value the selector already reads, so `selectSeasonXIV2` stays as it is. The national rule gets its own policy id. Club selection does not change.

**Home-based players**

- A nation with fewer than 30 club players at a season opening keeps a group of 16: at least 2 keepers and 7 who can bowl. That is enough for a legal eleven and both spares with no club player at all, which removes the item 47 stop for those nations.
- Under the assumptions in section 2, six nations have a group: 96 players.
- Their ratings aim for a squad average from about 69 for England down to about 65 for Bangladesh, close to the 65 to 68 of today's eight squads [Inference]. No home-based player is rated above 75, so the best players in a nation are normally at clubs.
- They have ordinary-sounding invented names for their country, ages and caps. They age by the existing rules, retire, and are replaced by players aged 18 to 21.
- They are never at a club, on a wage, in the auction or in club statistics, and they do not carry fatigue between matches (a simplification). Signing them for a club is a possible later stage.

## 8. Blooding juniors

**Who:** aged 21 or under on the naming day.

**How many:** one extra place, the fourteenth, in every squad. The best junior by the section 7 score who is not already picked takes it. Juniors good enough for the eleven are still picked on merit and do not use it. Today's rule already picks about 14 juniors in 103, but competition for Australian places will be far harder, so a kept place matters most there.

**When he plays:** in match 3 if the series is already decided 2-0, and in match 1 if the opponent is ranked at least four places lower. He replaces the lowest-scored player of the same kind (keeper, bowler or batter), so the side stays legal. In any other match he stays in the squad unless selected on form or fitness.

**Club protection** applies to him in full. If every junior would leave a club short, the place stays empty. **Cost to clubs:** up to 8 more players a window, though some are home-based.

**Does playing help him?** Yes, through the season-close rules that exist now, plus the +1 morale for each international. The effect is modest: one or two matches add balls and a match towards thresholds he may reach at his club anyway, and he misses two club rounds. Recommendation: add no bonus at first, and compare called-up juniors with similar juniors in the soak. A bonus would need a new development model version and could make call-ups too valuable.

## 9. What the player sees

- **Squad and match-day screens:** the existing "On international duty (England), back for round 7" badge, with "junior place" added where it applies.
- **Home:** one line on the naming day, for example "Two of your players are called up for window 1: one for Australia, one for New Zealand (junior place)". It lists who is away and for which rounds before the next side is picked.
- **Internationals:** a World ranking panel first (place, nation, points, places moved this season) with one line on the method. Then fixtures and squads. Each squad row shows club and tier, or "home-based player", and "junior".
- **Player profile:** nationality, caps, first cap and junior call-ups. Home-based players get a short card, because the profile page expects a club.
- **History:** each season's final ranking.

Selection reasons stay in words ("in form", "junior place"). Other clubs' true ratings and exact form scores must not reach the page (items 59, 65 and 85). The user still has no say in call-ups (item 4 and design section 6.3).

## 10. Saves, versions and old careers

Nothing existing is widened. The chain is one line: V20 (wash-outs), V21 (remembered order, item 235), then the names version (item 248), then this. If the names version is V22, this stage is **world state V23** with its match-day save, and **export V24**. The numbers are settled when the names version merges.

| New record | Why a new one is needed |
| --- | --- |
| Nation pack V2: names, colours, venues, starting points, home nation of each club, nationality of each of 480 players, other countries | V1 fixes its id, three clubs a nation and 60 players a nation |
| World identity, next version | The current one names the invented nation pack as a fixed value |
| International calendar V2 | Same reason, plus the ranking it was built from and the venue names |
| Call-ups V2 and national squad V2 | 14 places, junior mark, form reason |
| Nation ranking V1 | Current points and place, and each season's final order |
| Home-based players V1 | The groups, kept outside club squads and the roster pack |
| Season state, stored opening, progress and finished-season record, next versions | They contain the records above |

The match completion and archive formats can stay, because eight nations keep the ids `nation-01` to `nation-08` and 24 matches. The archive already carries its own national roster. This needs a check in stage N1. The competition manifest also stays; the new rules go in a separate international programme record, so the tier schedules do not change.

**Existing careers keep their eight invented nations, players' nationalities and results.** No upgrade is offered: changing a player's nation mid-career would contradict his caps. This also holds if the invented world is removed from the new-career screen, because old saves still need its files.

**Frozen parts:** no change to the scoring kernel, engines, generator, random stream, probability tables, match models or club fixtures. Match engines receive a normal roster, as now.

**World edit sets:** the editor requires 14 home players, 6 others and 60 a nation (`packages/simulation/src/world-edit-set.ts:347` to `:361`). An edited world on real nations needs its own checks: every player has a country, and every nation can field a legal squad with its home-based group. Until those exist, edited worlds keep the invented nations.

**New players:** youth take their club's country with no lean, so an Australian academy does not produce a Pakistani player. Generated free agents are drawn towards the nations below their starting number of club players. Without this the overseas share would drain away as listed players retire.

## 11. Fitting with the IPL and names design

This page needs from that one:

1. The checked list with **a country for every one of the 480 players**, including the overseas players at Big Bash and IPL clubs. The current list marks overseas players in `contractStatus`; the new list should have a proper country field.
2. Ordinary-sounding name lists **by country**, for the nations here. A new player's country must be known before he is named, which reverses today's order.
3. Its save version merged first.

That page should not set nationality rules. A person listed at both an Australian club and an IPL club stays two separate players, as in the current list. If both would make one national squad, the second is passed over, so the list needs a shared mark for repeated entries. The owner's two new star players are treated as Australian [Inference] and picked on the same rules as everyone else.

The eight-team career has no internationals and is not affected.

## 12. Proof before release

| Measure, 20 seasons on six seeds | Target |
| --- | --- |
| Seasons stopped by squad naming | 0 |
| Club-protection breaches; fewest available for a club match | 0; 14 |
| Most players away from one club in a window | 6 |
| Call-ups by tier and by club; gap in points between clubs that lose many and few players | Reported, compared with today's rules on the same seeds |
| Different nations ranked first over 20 seasons | At least 2 on most seeds |
| Average nations changing place a season | 1.5 to 4 |
| Win rate of first against eighth | 60% to 85% |
| Club players of each thin nation at season 20 | At least half its starting number |
| Juniors given a first cap a season; their growth against similar juniors | At least 8; reported |
| Season time; import memory | Under 150,000 ms; under 768 MiB (item 44) |

Targets are proposals. The IPL tier will carry the most call-ups. Each tier has its own table, so what matters is the spread inside a tier.

**Tests:** data checks on the pack; hand-worked points cases, including the total staying the same; form limits and small samples; junior age on the naming day itself; the junior rule at 2-0 and 1-1; a nation with no club players; home-based players never in clubs, wages, auction or leaders; ranking to fixtures; export, import and resume; an old career byte for byte unchanged; no hidden ratings on the page; one browser test of the ranking and squads.

## 13. Build order

Sizes are rough line counts of code and tests [Inference].

| Stage | Work | Size |
| --- | --- | ---: |
| N1 | Records, nation pack, venues, data checks | 1,000 |
| N2 | Ranking, fixtures, form, junior place, home-based players, without saving | 1,600 |
| N3 | World state, export, import, resume, old-career checks | 1,300 |
| N4 | Screens and call-up notices | 700 |
| N5 | Six-seed soak and tuning, then new careers switch over | 300 |

N1 starts once the names version and the checked player list are merged. N1 to N3 stay switched off for players. N3 takes the one save-version place in the merge queue. The worker and screen files are close to their size limits, so N3 and N4 will need budget raises, measured first and put to the owner.

## 14. Owner questions

1. **How do we fill real nations?** (a) Listed nationality plus home-based players for thin nations. (b) Real country names over today's equal split. (c) International-only players for every nation but Australia and India. **Recommended: (a).**
2. **How many nations?** (a) Eight. (b) Ten, adding Sri Lanka and Afghanistan. (c) Twelve, adding Ireland and Zimbabwe as well. **Recommended: (a)**, knowing that Sri Lankan and Afghan IPL players would have no national side.
3. **Which starting order?** (a) The council's 5 May 2026 order in section 4. (b) The latest order that can be confirmed on the day the list is made. **Recommended: (a)**, because it is dated and confirmed.
4. **Do you approve our own points method** in section 5, with points carried from season to season? (a) Yes. (b) Yes, but start afresh each season. **Recommended: (a).**
5. **Should the ranking set the window 2 fixtures?** (a) Yes, top four and bottom four play among themselves. (b) No, keep today's rotation in both windows. **Recommended: (a).**
6. **Should form count in selection?** (a) Yes, up to 3 rating points either way. (b) No, ability only. **Recommended: (a).**
7. **How are juniors blooded?** (a) One extra place for a player aged 21 or under, playing by the section 8 rule. (b) Two extra places. (c) No kept place. **Recommended: (a).** Two places would take up to 16 more players a window.
8. **Should internationals give juniors extra growth?** (a) No bonus at first; measure it. (b) Add a bonus now. **Recommended: (a).**
9. **Do you approve the new save formats in section 10**, for new careers only? Older versions of the game could not open those careers, and existing careers would keep the invented nations. **Recommended: yes.**
