# Players who play like their namesakes

**Status: the first release is built.** It is published on the branch `feature/namesake-players`; the commits named below are from the unpublished working branch. It answers requests 12 and 13 in [OWNER_REQUESTS_2026-12-26.md](OWNER_REQUESTS_2026-12-26.md). The plan was written against `c18b126`. This document uses altered names only. The research is kept outside the repository.

## 1. The short version

- **Before this, the names meant nothing.** 369 of the 480 starting players had the wrong role, batting hand, bowling hand or bowling type for their name, or 426 when missing part-time bowling is counted too (section 3).
- **What was built:** a fixed list of abilities, used only by new three-tier careers that use the altered names. Fast bowlers bowl fast, spinners spin the right way, and batters bat the right way round and in their usual place.
- **Balance.** Four lists have been judged on matches. The first two failed and the third passed. **The fourth, the one shipped, passes all 14 season marks** on 24 new seeds (section 6).
- **39 entries have no birth date,** so they keep their names but get no likeness until one turns up (section 4).
- **Andrew Yoland, Richard Atkins and Mark Bryn** join the same new version, at three different clubs in each new career.
- **Older careers do not change.** Quick match and the eight-team career come later.

The decisions taken are in section 12.

## 2. What the owner has already decided

These are the owner's answers of 26 December ("1 ok, 2 just modify them slightly 3. Yes 4. JAN 2"), as passed on by the coordinator.

309. **Namesake abilities get a new save version,** for new careers only. It is one new world version, shared with the three new players. The owner saw this plan before building began.
310. **People who appear twice are modified slightly.** They are not linked and not renamed wholesale. Both are the same kind of player, scaled to their competition, with slightly different ratings. Where only an initial separates the names, a small extra change is proposed (appendix).
311. **The three new players are approved.** Andrew Yoland bats six or seven, defends best and is very hard to get out. Richard Atkins is weak with bat and ball and has the best catching in the game. Mark Bryn keeps wicket and bats in the middle order; his jokes belong to commentary and interviews. They are at different clubs in each new career, and in quick matches.
312. **The target is the playtest version of 2 January 2027.**

## 3. What was wrong

Each count compares the generated player, still used by older careers ("today" below), with the list ("draft" below).

| Mismatch | Players |
|---|---:|
| Batting hand | 213 |
| Role (batter, bowler, all-rounder, keeper) | 146 |
| of which: a specialist batter who should be a main bowler or all-rounder | 83 |
| Pace where it should be spin, or spin where it should be pace | 100 |
| Wrong kind of spin | 27 |
| Fast where it should be medium, or medium where it should be fast | 23 |
| Bowling hand (players who bowl in both) | 76 |
| Batter with no part-time bowling who should have some | 107 |
| **Players with at least one mismatch** | **426** |
| **The same, not counting part-time bowling** | **369** |

The first version of section 1 said 385, which was wrong.

- One player can be in several rows.
- 96 players today have a hand and style that cannot go together, such as a right-handed "slow left-arm" bowler. The draft has none.
- Today every bowling type has exactly 36 players. In the draft, pace has 206 and spin 92. Each club goes from 2 to 4 pace bowlers to between 5 and 12.
- 106 people appear at two or three clubs. For 67 of them, today's records disagree on role, batting hand or bowling type. In the draft none do.

### Ten examples

| Altered name | Tier | Today | Draft |
|---|---:|---|---|
| Mitchel N. Stark | 1 | Batter, right hand | Bowler, left-arm fast, bats left |
| Mitchel Stark | 3 | Bowler, off spin | Bowler, left-arm fast, bats left |
| Adam S. Zampah | 1 | Bowler, off spin | Bowler, leg spin |
| Adam Zampah | 3 | Bowler, medium pace, bats left | Bowler, leg spin, bats right |
| Marnus E. Labuschang | 1 | Batter, does not bowl | Batter, bowls some leg spin, number three |
| Rishabh Pantt | 2 | Keeper, bats right | Keeper, bats left, stronger batter |
| Ashton Ager | 1 | All-rounder, off spin, bats right | Bowler, slow left-arm, bats left |
| Camron M. Green | 1 | Batter, does not bowl | All-rounder, fast |
| Nathan Lyonn | 3 | Bowler, leg spin, bats left | Bowler, off spin, bats right |
| Josh C. Hazelwood | 1 | Batter, right hand | Bowler, right-arm fast, bats left |

## 4. How sure we are

Facts came from board and league pages, scorecards, player profiles and an online encyclopaedia. Each has a private source and confidence.

| Role, batting hand and bowling type together | Entries of 480 | Tier 1 | Tier 2 | Tier 3 |
|---|---:|---:|---:|---:|
| All three established with high confidence | 358 | 125 | 123 | 110 |
| Partly: one rests on a single source, conflicts or is missing | 119 | 35 | 37 | 47 |
| Unknown: two or more missing | 3 | 0 | 0 | 3 |

- **Missing facts:** batting hand for 15 entries and bowling type for 6, nearly all in the ACT side or the national select eleven.
- **Batting position in T20:** 162 entries rest on three or more innings in saved scorecards and 101 on one or two. The other 217 have no scorecard yet.
- **Outstanding fielding, death bowling and grit** have no published measure in this research. The draft gives no bonus for them. Power hitting and new-ball bowling are used only where scorecards show them.
- **Standing:** about 55 people had no career figures in the sources read. The draft puts them a little below the middle.

**UNKNOWN stays UNKNOWN.** A missing fact keeps today's value. A position without a scorecard is left blank, even where it was remembered, and that player is placed by rating as before. The list ships 249 positions: the 263 above less those of the 41 entries below. Nobody at `team-23` or `team-24` has one, so those clubs are ordered by rating alone.

**Two entries are under 18:** `p273` and `p280`, both in tier 2. Item 286 kept the name of one of them. The list gives neither any likeness: both keep their names and their invented abilities, hands and roles, and have no position. A test pins this.

**39 other entries have no birth date in the research,** so it is not confirmed that they are adults. The owner decided on 27 December that they keep their names but get no likeness until a birth date turns up; the balance test is then run again. No age is guessed here.

- **They keep their invented role, hands, bowling type, name and ratings, and have no position.** No fact about a real player is used for any of them.
- **Only their T20 ratings move, and only with their club** when the clubs are levelled (section 5, point 6), by the same amount as the club's other players who are not stars. The largest move is 4 points; 19 of the 39 do not move. One-day and five-day ratings are untouched. A test pins each of the 39 to its invented rating plus its club's movement.
- All 20 players at `team-23` are among them.
- Eight are places kept ready for one of the new three (section 10). Where a new player takes the place, that entry is not in the career.

| Tier | Entries | Ids |
|---|---:|---|
| 1 | 2 | `p068`, `p080` |
| 2 | 14 | `p178`, `p191`, `p199`, `p215`, `p227`, `p237`, `p257`, `p276`, `p277`, `p285`, `p290`, `p300`, `p308`, `p320` |
| 3 | 23 | `p416`, `p441`, `p442`, `p443`, `p444`, `p445`, `p446`, `p447`, `p448`, `p449`, `p450`, `p451`, `p452`, `p453`, `p454`, `p455`, `p456`, `p457`, `p458`, `p459`, `p460`, `p473`, `p480` |

## 5. The rule for abilities

The same rule applies to everybody. Nobody is tuned by hand.

1. **Role, hands and bowling type** come from the facts, using the game's existing kinds. Fast and fast-medium become FAST; medium and medium-fast become MEDIUM. A player with two styles gets one: the owner's example, Labuschang, gets leg spin.
2. **Standing** is worked out from matches played. Star: 30 or more internationals. Regular: 40 or more matches in one format. Squad: 10 to 39. Fringe: fewer than 10.
3. **A score** joins standing with career averages in the nearest formats, plus scoring rate and economy in T20. Short records count for less.
4. **Players are ranked within their tier and role, and take ratings from today's range for that tier and role.** The best batter in the tier gets about today's best batting. No new rating scale is invented, so tier 3 stays below tier 1.
5. **Small fixed differences** come from the player id. They are as large as the differences between a generated player's own ratings, and keep two records of one person from being identical. In T20 they no longer decide what a player is worth in a match (section 6): a lucky difference is halved for everyone but a star, and an unlucky one is removed.
6. **T20 is levelled on what wins matches,** with the star players in their places and the eleven in the order it bats.
   - **Tiers.** In every tier, each skill's average over the clubs' elevens is set to today's, moved by the fixed amounts below. A player counts by the balls he usually faces or bowls.
   - **Clubs.** A club's bowlers move up or down until the clubs of a tier are worth nearly the same. No bowler moves more than 4.5 points for this, and no star more than 1.5, so the lesser bowlers carry most of it. Where that is not enough, the club's batters other than its stars move by up to 2.5. If the plain batting gap between clubs is wider than today's, it is cut to today's.
   - **What a club is worth** is its ratings times the weights in section 6, plus the part of its measured strength in the tuning matches that the weights miss. That part is measured in the same way for all 24 clubs and shrunk by a fifth. It is between -0.5 and +0.3. It was measured again for the fourth list, on 44 tuning seasons and 10 tuning seeds of the gauge.
   - **The 39 with no birth date** (section 4) take their club's movement but not the tier amounts. The two under 18 do not move at all.
   - One-day and five-day ratings keep the older way: each skill's tier average is today's, and a gap between clubs wider than today's is cut to today's.
7. **Part-time bowlers** are batters with a bowling type and low bowling ratings. The match engines already let them bowl, so no engine changes.

**The tier amounts,** in rating points against today, the same for all eight clubs of a tier:

| Skill | Tier 1 | Tier 2 | Tier 3 |
|---|---:|---:|---:|
| Timing | -1.7 | -0.5 | 0 |
| Power, rotation | -1.7 | -0.7 | 0 |
| Against pace | -1.7 | -1.5 | -1.2 |
| Against spin | -1.7 | -3.8 | -2.8 |
| Defence | -1.7 | -4.5 | -2.8 |
| Control, movement | -0.75 | -0.3 | +0.15 |
| Variation | -0.3 | -1.5 | -1.5 |

They are weighted by balls faced and bowled. The plain averages in section 6 move less, because the usual batting places put some weaker bats early. They keep runs and wickets near today's, and they bring tier 1 and tier 2 a little closer: uneven clubs blur the gap between tiers, so evening the clubs out makes the better tier win more surely unless the gap narrows too.

Ages stay invented. Real birth dates are not used. Fielding and keeping ratings stay spread as today.

## 6. Keeping it balanced

Older careers ("today") against the list ("draft"), worked out from ratings alone, before the star players. "Best eleven" is the computer's own choice for each club.

| Tier, T20 | Batting, top seven | Gap between clubs | Bowling, best five | Gap between clubs |
|---|---|---|---|---|
| 1 | 61.3, draft 60.6 | 1.4, draft 1.2 | 64.6, draft 63.8 | 2.9, draft 2.5 |
| 2 | 60.5, draft 61.1 | 0.9, draft 0.9 | 64.0, draft 63.3 | 2.7, draft 1.6 |
| 3 | 58.2, draft 58.8 | 1.2, draft 0.9 | 62.9, draft 62.5 | 1.6, draft 1.6 |

The gap is the standard deviation between clubs. One-day and five-day ratings match to within 0.1. This is partly by design, because the rule sets each tier to today's level.

**The real risk is the mix, not the level.** With about three times as many pace bowlers, scoring, wickets and pitch effects may move. Only matches can show that, so whole seasons were played.

### Pass marks

| Check | Pass mark |
|---|---|
| Best-eleven batting and bowling, each tier and format | Within 1.0 of today |
| Gap between clubs in a tier | No more than 0.5 above today |
| Spread of single ratings among batters and among bowlers | Within 1.5 of today |
| Every club, with stars and each possible placing of the new three | A legal eleven in every format: a real keeper, six bowlers, at least two pace and one spin |
| Runs an innings, wickets and run rate in unwatched T20 seasons, each tier | Within 3% of today on the same seeds, with the uncertainty shown |
| Tier 1 against tier 2, and tier 2 against tier 3 | Win share within 3 points of today |
| Any one club's titles | No club wins more than half its tier's titles over at least 20 seeds |
| Old careers | Same results and same hashes |

The marks, the measures and the seeds are in `scripts/names/player-likeness-marks.json`, committed before the result was run. `scripts/names/player-likeness-soak.ts` plays and judges them.

### Results

Four lists have been made. The first and second failed; the third and fourth passed. The fourth is the one shipped.

**The first list failed.** On result seeds 01, 02, 03 and 13 runs an innings fell by 9.2%, 7.5% and 9.3% in tiers 1, 2 and 3, against a mark of 3%, and wickets rose by 3.4% to 4.8%. The run was stopped there. The mix of pace and spin was not the cause: turning half of the pace bowlers into spinners changed nothing. The rule had ranked batters, all-rounders and keepers together, so the averages matched while the top four were 2 to 6 points weaker and places five to eight stronger. Points 4 to 6 of section 5 were changed, for every player alike, and tried on the tuning seeds.

**The second list also failed.** Twenty-four fresh seeds, each played with the older players and the new ones, at `1d4895e`:

| Check | Older | New | Change (95% interval) | Mark | Result |
|---|---:|---:|---|---:|---|
| Tier 1 runs an innings | 128.83 | 125.51 | -2.58% (-3.34 to -1.82) | 3% | PASS |
| Tier 1 wickets an innings | 4.62 | 4.69 | 1.68% (0.59 to 2.76) | 3% | PASS |
| Tier 1 runs an over | 6.75 | 6.57 | -2.76% (-3.23 to -2.29) | 3% | PASS |
| Tier 2 runs an innings | 131.93 | 130.11 | -1.38% (-2.20 to -0.55) | 3% | PASS |
| Tier 2 wickets an innings | 4.52 | 4.61 | 2.01% (0.94 to 3.08) | 3% | PASS |
| Tier 2 runs an over | 6.92 | 6.81 | -1.57% (-2.03 to -1.11) | 3% | PASS |
| Tier 3 runs an innings | 133.37 | 133.69 | 0.24% (-0.38 to 0.87) | 3% | PASS |
| Tier 3 wickets an innings | 4.41 | 4.46 | 1.09% (-0.45 to 2.62) | 3% | PASS |
| Tier 3 runs an over | 6.99 | 6.95 | -0.66% (-1.10 to -0.23) | 3% | PASS |
| Tier 1 beats tier 2 | 76.21% | 80.96% | 4.75 points (3.47 to 6.03) | 3 points | **FAIL** |
| Tier 2 beats tier 3 | 53.65% | 51.46% | -2.20 points (-3.74 to -0.65) | 3 points | PASS |
| Most titles, tier 1 | `team-05`, 11 of 24 | `team-02`, 16 of 24 | | 12 of 24 | **FAIL** |
| Most titles, tier 2 | `team-15`, 14 of 24 | `team-13`, 22 of 24 | | 12 of 24 | **FAIL** |
| Most titles, tier 3 | `team-21`, 19 of 24 | `team-22`, 10 of 24 | | 12 of 24 | PASS |

- The older players break the titles mark too, in tiers 2 and 3. The mark was set for the new list, so the result stands.
- After this run the batting order was corrected so that a usual place in the top four is taken exactly (section 9): Labuschang had batted at two and at four for his two clubs. The third list was played with that order.
- Seven seeds were looked at while the run was going. Nothing was changed because of them.

**The third list,** made by the rule in section 5, is judged once, on 24 new seeds (`lcxxvi-likeness-third-01` to `24`) committed before they were played. The marks are the same. **It passes all 14:**

| Check | Older | New | Change (95% interval) | Mark | Result |
|---|---:|---:|---|---:|---|
| Tier 1 runs an innings | 128.76 | 127.52 | -0.96% (-1.49 to -0.44) | 3% | PASS |
| Tier 1 wickets an innings | 4.54 | 4.67 | 2.92% (1.83 to 4.01) | 3% | PASS |
| Tier 1 runs an over | 6.75 | 6.64 | -1.72% (-2.16 to -1.28) | 3% | PASS |
| Tier 2 runs an innings | 131.56 | 131.33 | -0.18% (-0.87 to 0.52) | 3% | PASS |
| Tier 2 wickets an innings | 4.58 | 4.63 | 1.13% (-0.06 to 2.33) | 3% | PASS |
| Tier 2 runs an over | 6.88 | 6.8 | -1.22% (-1.82 to -0.63) | 3% | PASS |
| Tier 3 runs an innings | 134.17 | 133.85 | -0.24% (-1.03 to 0.56) | 3% | PASS |
| Tier 3 wickets an innings | 4.34 | 4.43 | 2.17% (1.06 to 3.28) | 3% | PASS |
| Tier 3 runs an over | 7.03 | 6.92 | -1.53% (-2.01 to -1.05) | 3% | PASS |
| Tier 1 beats tier 2 | 75.41% | 74.37% | -1.04 points (-2.87 to 0.78) | 3 points | PASS |
| Tier 2 beats tier 3 | 54.16% | 53.59% | -0.57 points (-2.75 to 1.61) | 3 points | PASS |
| Most titles, tier 1 | `team-03` and `team-05`, 10 each of 24 | `team-01` and `team-03`, 5 each of 24 | | 12 of 24 | PASS |
| Most titles, tier 2 | `team-15`, 14 of 24 | `team-14`, 8 of 24 | | 12 of 24 | PASS |
| Most titles, tier 3 | `team-21`, 20 of 24 | `team-18`, 6 of 24 | | 12 of 24 | PASS |

- **This was the third list judged.** Trying three times makes a lucky pass more likely than trying once. Each list had its own seeds and the marks never moved.
- **Tier 1 wickets passed narrowly.** The interval runs past the mark, so another 24 seeds could land just outside it.
- Every tier 1 club but `team-08` won a title, and so did every club in tier 3.
- The figures were not looked at until all 96 parts were in. The run was made at `deaef4e`.

**The fourth list** is needed because of the owner's decision on the 39 entries with no birth date (section 4). The rule, caps and marks are the third list's. The clubs' measured strength was measured again. **This is the fourth list judged.** It is judged once, on 24 new seeds (`lcxxvi-likeness-fourth-01` to `24`) committed before they were played. **It passes all 14:**

| Check | Older | New | Change (95% interval) | Mark | Result |
|---|---:|---:|---|---:|---|
| Tier 1 runs an innings | 128.96 | 127.83 | -0.87% (-1.52 to -0.22) | 3% | PASS |
| Tier 1 wickets an innings | 4.6 | 4.71 | 2.22% (0.95 to 3.5) | 3% | PASS |
| Tier 1 runs an over | 6.75 | 6.63 | -1.82% (-2.28 to -1.35) | 3% | PASS |
| Tier 2 runs an innings | 131.99 | 131.68 | -0.23% (-0.97 to 0.5) | 3% | PASS |
| Tier 2 wickets an innings | 4.56 | 4.66 | 2.09% (0.97 to 3.2) | 3% | PASS |
| Tier 2 runs an over | 6.91 | 6.83 | -1.07% (-1.65 to -0.48) | 3% | PASS |
| Tier 3 runs an innings | 134.27 | 132.91 | -1.01% (-1.57 to -0.45) | 3% | PASS |
| Tier 3 wickets an innings | 4.41 | 4.5 | 2.15% (1.08 to 3.22) | 3% | PASS |
| Tier 3 runs an over | 7.02 | 6.86 | -2.28% (-2.74 to -1.82) | 3% | PASS |
| Tier 1 beats tier 2 | 76.65% | 78.43% | 1.78 points (0.03 to 3.52) | 3 points | PASS |
| Tier 2 beats tier 3 | 54.79% | 53.29% | -1.5 points (-3.55 to 0.55) | 3 points | PASS |
| Most titles, tier 1 | `team-01`, `team-03` and `team-05`, 8 each of 24 | `team-01`, `team-04` and `team-05`, 5 each of 24 | | 12 of 24 | PASS |
| Most titles, tier 2 | `team-15`, 11 of 24 | `team-14`, 5 of 24 | | 12 of 24 | PASS |
| Most titles, tier 3 | `team-21`, 18 of 24 | `team-23`, 6 of 24 | | 12 of 24 | PASS |

- The run was made at `86f24ec`. The figures were not looked at until all 96 parts were in.
- **Five intervals run past their mark:** wickets in all three tiers, and both comparisons between tiers. The results are inside, but another 24 seeds could put one just outside.

- **An earlier version was dropped on tuning evidence.** It left the 39 exactly as generated, so `team-23` could not be levelled. On tuning seeds that club won 11 of 18 tier 3 titles, then 5 of 12 with the clubs measured again, against a mark of half. The 39 were then allowed to move with their clubs, for that reason. No result seed had been played, and no result was read.
- **The final version was played on tuning seeds before it was frozen.** Over 18 of them every mark was inside. The closest were tier 1 wickets (+2.6%) and tier 1 against tier 2 (+2.1 points). `team-23` won 7 of the 18 titles.

### What wins a match

After the second failure the cause was measured before the rule was touched. `scripts/names/player-likeness-gauge.ts` plays head-to-heads through the careers' own autopilot. In 4,032 matches on tuning seeds 01 to 24, each skill of a whole eleven was moved up or down by 6.

| Skill, 5 points higher over a whole eleven | Win points gained (95% interval) |
|---|---|
| Control | 24.8 (±1.7) |
| Movement | 8.5 (±1.4) |
| Rotation | 8.2 (±1.3) |
| Power | 4.5 (±1.3) |
| Timing | 4.0 (±1.3) |
| Defence, against pace, against spin, stamina, all fielding, keeping | Between -2 and +1 |
| Variation | -2.3 (±1.3) |

- **Control decided titles.** The second list levelled the plain average of control, movement and variation, so chance differences in control made some clubs far stronger. The earlier guess that defence matters was wrong.
- **The weights hold up.** Applied to ratings alone they follow the clubs' win shares with a correlation of 0.89 to 0.96, today's generated clubs included, which were not used to find them.
- **The gauge follows the seasons in tiers 1 and 2** (rank correlation with ten tuning seasons 0.90 and 0.95) but poorly in tier 3 (0.38), so tier 3 was also set from 20 tuning seasons.
- `team-18` did better in the gauge than in seasons. International call-ups do not explain it: it loses the fewest players to them.
- **On the tuning seeds** the list before a last small change to the tier amounts was inside every mark over 12 seeds. The closest was tier 1 against tier 2, 2.2 points above today.

## 7. When a real squad breaks a squad rule

Built as the last column says. An eleven that would have no spinner in one-day or five-day cricket now takes the squad's best one in place of the pace bowler who adds least, while two pace bowlers stay. That was the fault at `team-17`.

| Rule | Draft | What was done |
|---|---|---|
| Two keepers | Six clubs have one: `team-02`, `03`, `04`, `12`, `20`, `24` | Name a **reserve keeper**: a batter with a record of keeping if there is one (only `team-12`), otherwise a lower-rated batter. The reserve keeps wicket only if the main keeper is missing. Julian Penwright fills the gap at `team-03` |
| Bowlers of both hands | `team-21` and `team-23` have none left-handed; `team-03` loses its last one to a star | Drop this rule for the new pack. The bowling hand changes nothing in a match, and inventing a left-armer would break the request |
| Six bowlers, three roles, both batting hands | All clubs pass | Nothing |
| Few specialist batters | Six clubs have four to six, counting keepers | Nothing. Their all-rounders bat, and every eleven is legal |

The order of repair is always the same: use a real second skill, then a star or new player's place, then a named reserve. Never change a well-known player.

## 8. People who appear twice

The choices were both alike and scaled, one renamed, or one linked person. The owner chose alike, scaled and slightly different (item 310). Linking would need international and transfer rules the game does not have.

93 first-and-last names repeat, one of them three times. 94 small changes were proposed, nearly all to the tier 3 record. **45 are used** (appendix) and travel in the abilities list, so no second names file is needed.

- None of the 94 matches a researched player, another starting name or a name for created players.
- The wider check compared them with 59,887 names of known cricketers. None matched exactly.
- The other 49 were left out because they look like slips rather than names.

## 9. Batting position

- **The list holds one usual T20 position** for each player where a scorecard shows it. It is a public fact, so it can be shown for every club without revealing hidden ratings.
- **Who plays hardly changes.** The computer picks on ratings as before, except for the reserve keeper, the spinner rule (section 7) and Atkins (section 10).
- **The order changes, for new careers only.** Players with a position are sorted by it. Others take the place their rating gives. Ties go to the better batter. A usual place in the top four is then taken exactly, so a number three bats at three whoever is around them.
- **Your saved order always wins.** The new order only fills gaps, as the computer's order does now.
- **Labuschang** has mostly batted at five in recent T20 matches and at three in longer ones. The owner named number three, so both his entries bat at three.
- **Later players** (youth, free agents and signings) stay invented, with no position. They are placed by rating.

## 10. The star players and the new three

### The six stars

Six well-known namesakes lost their place to a star, including Michael W. Nesar and Ben D. McDermot. In new careers each star takes a little-known place at the same club instead. The stars have no usual position and are placed by rating.

| Star | Club | Older careers | New careers |
|---|---|---|---|
| Paul Bracewell | `team-01` | `p020` | `p008` |
| Sam Forbes | `team-02` | `p029` | `p027` |
| Julian Penwright | `team-03` | `p041` | `p059` |
| Alex Forbes | `team-05` | `p093` | `p100` |
| Lachlan Stuart | `team-06` | `p103` | `p115` |
| Wade Taylor | `team-07` | `p125` | `p135` |

### The new three

| | Andrew Yoland | Richard Atkins | Mark Bryn |
|---|---|---|---|
| Role | Batter, position six | Batter, position eight | Keeper, position five |
| Hands | Right | Right, some medium pace | Right |
| Age at the start | 24, as the stars | 24 | 24 |
| Batting | Defence 93, against pace 86, against spin 84, timing 64, power 50 | All 34 to 46 | 66 to 76 |
| Bowling | None | 34 to 36 | None |
| Fielding | About 70 | **Catching 95**, ground fielding 95, throwing 93 | Keeping 88, catching 86 |

The owner accepted the hands and ages. Nobody else catches above 94.

**Where they play**

- **One goes to each tier,** so no club or tier collects them. Who goes to which tier, and to which of its eight clubs, changes with each career.
- **The career's own seed decides,** through a separate named hash. Nothing is drawn from an existing random stream, so nothing else moves. The same seed always gives the same clubs.
- **The user's choice of club makes no difference,** so nobody can pick their way to one.
- **Each club has one prepared place:** a little-known player with no international matches. The new player takes that place and id, as the stars do. Squad sizes, nations and lists stay the same.
- **The user's own edits win.** If the prepared player was edited, the next club in that career's order is used. If none is free, the new player stays out.

| Tier | Prepared places, in club order |
|---|---|
| 1 | `p019`, `p022`, `p058`, `p080`, `p088`, `p119`, `p138`, `p148` |
| 2 | `p177`, `p199`, `p215`, `p227`, `p257`, `p267`, `p285`, `p320` |
| 3 | `p337`, `p358`, `p366`, `p400`, `p418`, `p439`, `p443`, `p471` |

**Fairness.** On paper Yoland lifts his club's top-seven batting by 2.1 to 2.6 points, and Bryn by 2.0 to 2.4. That is more than the usual gap between clubs, so the season comparison in section 6 includes them.

**Atkins has a rule of his own.** The computer picks on batting and bowling, so it picked him in 1 of 72 trial elevens. A computer club therefore always plays him when he is fit, in place of its weakest specialist batter. His nation picks him only on merit. The game also places fielders by player id, not by skill, so his hands may be far from the ball. The first release leaves that alone. Placing the best catcher where the catches go changes matches and needs a new match version.

## 11. The first release as built

**In:** new three-tier careers with the altered names ticked, one fixed abilities list, one new world version, the batting order rule, the moved stars and the new three.
**Out:** quick match, the eight-team career, new fielding places, any engine change.

### Versions

| New | What it holds |
|---|---|
| World state V25, with its match-day save | V24's fields, a reference to the abilities list (or null), and a wider star reference: up to nine players and the place each took |
| Stored opening V15 | That opening as stored |
| Portable export V26 | The present layout for the new save |
| Abilities list `namesake-abilities-24-01` | Fixed by its hash: role, hands, type, position, ratings, reserve keepers and name changes |
| Star pack `featured-tiers-24-02` | The six in their new places, the new three and the 24 prepared places |
| Selection policy `LC_SEASON_XI_POSITIONS_V4` | The elevens and batting orders of careers with the list |

A new career without the altered names is also V25, with no list, and plays as V24 did. Nothing existing was widened. Every older career keeps its version, opens, plays and exports as before.

**The order at the start of a career:** world pack, the user's edits, abilities, stars, the new three. A player the user edited in any way keeps the user's version. A player the user only moved to another club keeps the list's abilities there, but no star or new player takes that place.

**On the page:** the Squad table shows each player's usual batting place ("Not set" when it is unknown) and bowling type, and a player's own page shows both.

### Where it is

| Area | Files |
|---|---|
| Formats | `packages/contracts/src/tiered-abilities.ts`, with 10 new generated schemas |
| Data | `packages/data/worlds/namesake-abilities-24-01.json`, `packages/data/src/tiered-abilities.ts`, `packages/data/src/tiered-featured-players-v2.ts` |
| Career, order and selection | `packages/simulation/src/tiered-abilities.ts`, `packages/simulation/src/tiered-selection-v4.ts`, `packages/simulation/src/tiered-world-state.ts` |
| Saves | `packages/persistence/src/tiered-world.ts`, `packages/persistence/src/tiered-portable.ts` |
| Tests | `tests/unit/tiered-abilities.test.ts`, and those that start a new career |

### Size

Measured with `main` at `8784e54` merged in. The list is 59,916 bytes, or 22,430 compressed (gzip). It loads only when a career uses it. The owner approved higher limits (item 331), and `docs/BUNDLE_BUDGETS.json` holds them.

| File | Size (raw, gzip) | Limit before (raw, gzip) |
|---|---|---|
| `namesake-abilities-24-01.json` | 59,916, 22,430 | None |
| `tiered-base.js` | 73,959, 23,198 | 66,500, 20,900 |
| `tiered-career.worker.js` | 789,508, 241,628 | 772,200, 235,800 |
| Everything kept offline | 8,722,408, 2,482,763 | 8,637,000, 2,452,000 |

### Later phases

1. **More research:** the 217 missing positions and the 119 partly known entries. A corrected list needs a new list id, because careers hold the first one by its hash.
2. **Quick match.** It is not nearly free: it uses the older eight-club world, which is fixed by hash, so new players there need a new match set-up version. The new three join it then, which also completes item 311.
3. **The eight-team career,** when its clubs become Clarence, Glenorchy, Devonport, North Hobart, Valley, South Brisbane, Wynnum Manly and Norths. The same rule works. Those are club sides, so public records are thin and many players would stay invented [Inference].
4. **Bowling speed.** The draft has 134 fast bowlers against 36 now. "One in eight is express" would give about 17, not 4 or 5. The speed work must be measured on this list.

## 12. Decisions taken

As passed on by the coordinator on 26 December.

1. The first release is built as section 11 describes.
2. Position sets the computer's batting order in new careers, with Labuschang at three. The user's saved order always wins.
3. The small spelling changes are used only where the wider name check passes and they do not look like mistakes.
4. The two players under 18 keep their names and their invented abilities.
5. The six stars move to little-known places.
6. One new player goes to each tier, chosen by the career's seed.
7. The new three are right-handed and 24 at the start.
8. Computer clubs always play Richard Atkins when he is fit.
9. The "bowlers of both hands" rule is dropped for this list, and reserve keepers are named.
10. The 39 entries with no birth date keep their names but get no likeness until one turns up (27 December). Their invented T20 ratings may move with their club when clubs are levelled; the owner agreed on 27 December (item 340).

**Still open:** whether to hold this back from the playtest version if a mark fails (recommended: yes, and do not lower the mark), and legal advice before a public release (recommended: yes, section 13).

## 13. A point for legal advice

[Inference] An altered name on an invented player points only loosely at a real person. The same name with the right club, role, hands, bowling type and batting position points much more clearly. **This work makes real people easier to recognise.** The two under-18 entries deserve particular care. This is a question for a lawyer, not an opinion on the answer.

## 14. What was not done

- **A likeness for the 39 with no birth date.** It waits for a birth date, and the balance test must then be run again.
- **The new bowling version** (pull request 400) was not in the code the 24 seeds were played on. Careers do not use it. With `main` at `8784e54` merged in, seed 01 (both arms) and seeds 13 and 24 (new arm) were played again, season and cross-tier matches: all 8 rows are identical to the result run in everything but the time taken. The other 88 rows were not played again.
- **Evening out the clubs costs some likeness.** Lesser bowlers at strong clubs carry most of it: the largest single drop from the second list is 8.3 points (Nandre Burgar, 61.3 to 53). No star drops more than 3.7.
- **The strength the weights miss** (section 5, point 6) is measured club by club. The method is the same for all, but it fits these 24 squads. A later list, or one with new players, needs it measured again.
- Results are for the first season of a career. Later seasons, after transfers and retirements: NOT RUN.
- Any one-day or five-day match with the list: NOT RUN. Three-tier careers play T20 only.
- The three-tier browser tests on Firefox with this list: NOT RUN.
- The "Opener" and "Finisher" tags in the squad picker come from skill numbers and can disagree with a player's usual place.

## 15. The thirteen named cricketers

**Status: the lead's casting, approved by the owner on 31 December 2026** (item 423): the roles, the freak abilities and the quirks. The names and their spellings are the owner's (request 20). The ages, the exact ratings, and the hands the casting left open (Thommo's left arm, Temple's left-hand batting) were chosen in the build and were not part of that approval.

| Name | Age | Role | Main ratings | Freak ability | Quirk |
|---|---|---|---|---|---|
| Stan McDougal | 29 | Right-hand opening batter | Defence 74, timing 72, against pace 75 | | Taps the crease seven times before every ball, and starts again if interrupted. |
| John Elias | 31 | Off spinner, bats 9 | Control 74, movement 66, variation 68 | | Hums while bowling; the tune gets faster when a wicket is close. |
| Regenald Kemp | 27 | Fast-medium bowler | Control 70, movement 72, variation 62 | Stamina 95 | Jogs to the boundary and back between overs, to "stay loose". |
| Drew Yodel | 24 | Left-hand middle-order batter | Timing 74, power 72, rotation 72 | | Yodels instead of calling for a run. |
| Bobby Dazzler | 26 | Hitter, bats 6 | Timing 70, defence 48, against pace 70 | Power 95 | Polishes both boots before facing a ball, and wears sunglasses at night. |
| Tone Baley | 28 | Wicketkeeper, bats 7 | Keeping 76, rotation 74, timing 68 | | Commentates on the match from behind the stumps. |
| Callum Haggis | 30 | Medium-pace all-rounder | Timing 66, power 68, control 68 | | Has a hot haggis roll sent out at every drinks break. |
| Craze Parnham | 22 | Leg spinner | Control 62, movement 70 | Variation 95 | Changes plan halfway through the run-up, every time. |
| Scott Headbutt | 25 | Fast bowler | Control 66, movement 72, variation 67 | | Heads the ball back to mid-off instead of throwing it. |
| Chris Thommo | 23 | Fast bowler, left arm | Control 72, movement 68, variation 64 | | Apologises to the stumps after hitting them. |
| Neil Newton | 21 | Batter, bats 3, brilliant in the field | Timing 72, rotation 74, catching 78, ground fielding 78 | Throwing 95 | Explains gravity to the batter whenever a catch goes up. |
| Gene Pahiry | 29 | Slow left-arm spinner | Control 75, movement 67, variation 65 | | Wears odd socks, and swaps feet after a wicketless over. |
| Jimmy Temple | 28 | Left-hand patient batter, bats 4 | Defence 76, timing 70, rotation 74 | Against spin 95 | Meditates at the non-striker's end. |

Ages are at the start of a career, 1 March 2027. Ratings are the same in all three formats. The game has no fast-medium type, so Kemp counts as fast, as other fast-medium bowlers do.

**Where they play.** The career's seed sends four to each tier and a fifth to one of them, never two to a club. The club the user picks makes no difference. Each takes the place of a little-known player for whom no international match is recorded, and a place the user has edited is left alone. The three guests and five of the six stars stay where they were. From 1 January 2027 the sixth, Julian Penwright, is at Brighton in tier 3 (`team-24`, `p465`) and not at Hobart: see [BRIGHTON_DADS_AND_LADS.md](BRIGHTON_DADS_AND_LADS.md). This changed the pack before any release had it.

**Are they picked?** Nobody is forced into a side. Over 200 careers, each is in the club's first-choice T20 eleven in 93% to 100% of them: 98% to 100% of the time in tiers 2 and 3, and 76% to 100% in tier 1. In three careers played for 14 match days, each played 69% to 100% of their club's matches, against 67% to 100% for the stars and guests. Eleven of the thirteen, and eight of the nine stars and guests, also played for their countries in that time. Measured by `scripts/names/thirteen-cricketers.ts`.

**Quirks change no result.** They show on the player's page and on the player card in a match, for any club's player. The words about a freak ability show only for the user's own player, because at another club they would give a true rating away. They stop once age takes that rating below 90.

### Do they change the scoring?

**Registered on 31 December 2026, before any season was played with tiredness and the thirteen together.** Sixteen seasons, four careers of four, on the seeds and clubs of A6 in [REST_TIRED_PLAYERS.md](REST_TIRED_PLAYERS.md), against the 16 seasons with tiredness measured there at `acf2ee8` without the thirteen. The program and the rules are the same on both sides.

| Mark | Passes if |
|---|---|
| N1 | Runs in a club match are within 3% of the seasons without them |
| N2 | In each tier, within 4% |
| N3 | Sides all out batting second stay inside 25% to 31% |
| N4 | Runs in an international are within 5% |
| N5 | No broken rule in any match |

The change against V26 careers (mark T8 there, which already failed) is given beside them and is not a mark here.

**Results, 31 December 2026, at `9786364`: all five PASS.** Nothing was tuned.

| Mark | Result | Without them, with them |
|---|---|---|
| N1 | PASS | 294.1 and 287.9 runs a match: 2.09% fewer (1.1 either way) |
| N2 | PASS, tier 3 close | Tiers 1, 2 and 3: 2.10%, 0.54% and 3.59% fewer (about 2 either way) |
| N3 | PASS | 27.2% and 27.7% |
| N4 | PASS | 279.9 and 279.6 runs: 0.13% fewer (2.9 either way) |
| N5 | PASS | None in 2,938 matches |

**Against V26.** Chained through the same seasons without tiredness, new careers now score 5.4% fewer runs than V26 careers, inside the 4 to 9% of mark T8, with 27.2% all out batting second. T8 stays recorded as FAILED: it was set for tiredness alone. Why they lower the scoring was not measured. [Inference] Seven of the thirteen bowl, and tier 3, where they stand out most, falls the most.

**In the code.** The pack `featured-tiers-24-03` is in `packages/data/src/tiered-featured-players-v3.ts` and the quirks in `packages/data/src/tiered-quirks.ts`. Only world state V27 refers to this pack. Careers on V26 and older keep the pack they started with.

## Appendix: the 45 spellings used

Used only in new careers, for one record of each person who appears twice.

Josh Philipe (p321) -> Joss Philipe; Lachlan Shew (p322) -> Lochlan Shew; Josh Hazelwood (p324) -> Joss Hazelwood; Sean Abbot (p327) -> Shaun Abbot; Tanveer Sanga (p331) -> Tanvir Sanga; Nic Madinson (p334) -> Nick Madinson; Jimmy Peirsen (p341) -> Jimmie Peirsen; Xavier Bartlet (p343) -> Zavier Bartlet; Mark Steketey (p346) -> Marc Steketey; Tom Strayker (p348) -> Thom Strayker; Hayden Ker (p350) -> Haydn Ker; Lachlan Heerne (p356) -> Lochlan Heerne; Hugh Waibgen (p357) -> Huw Waibgen; Callum Vidlar (p358) -> Calum Vidlar; Tom Whitnie (p359) -> Thom Whitnie; Alex Cairy (p361) -> Alec Cairy; Matthew Gilkas (p362) -> Mathew Gilkas; Brendan Dogget (p363) -> Brenden Dogget; Spencer Johnsen (p364) -> Spenser Johnsen; Lloyd Popp (p367) -> Loyd Popp; Henry Thornten (p368) -> Henri Thornten; Jason Sanga (p378) -> Jayson Sanga; Harry Neylsen (p380) -> Harrie Neylsen; Matthew Kuhneman (p384) -> Mathew Kuhneman; Riley Maredith (p385) -> Reilly Maredith; Billy Stenlake (p386) -> Billie Stenlake; Beau Webstar (p389) -> Bo Webstar; Jordan Sylk (p392) -> Jorden Sylk; Caleb Jewel (p393) -> Kaleb Jewel; Nikhil Chaudhari (p396) -> Nikil Chaudhari; Iain Cerlisle (p398) -> Ian Cerlisle; Will Prastwidge (p399) -> Wil Prastwidge; Marcus Been (p400) -> Markus Been; Todd Murphi (p404) -> Tod Murphi; Tom Rogars (p407) -> Thom Rogars; Will Sutherlend (p409) -> Wil Sutherlend; Marcus Haris (p412) -> Markus Haris; Harry Dixen (p415) -> Harrie Dixen; Austin Anlezerk (p420) -> Austen Anlezerk; Josh Ingles (p421) -> Joss Ingles; Jhye Richardsen (p423) -> Jye Richardsen; Corey Rochiccioli (p426) -> Cory Rochiccioli; Brody Couche (p428) -> Brodie Couche; Hilton Certwright (p431) -> Hylton Certwright; Aaron Hardey (p437) -> Arron Hardey.
