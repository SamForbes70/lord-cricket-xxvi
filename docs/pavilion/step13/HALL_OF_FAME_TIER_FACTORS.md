# Hall of Fame in three tiers: how the tier factors are measured

31 December 2026. Phase 2 of [the design](HALL_OF_FAME_DESIGN.md) (owner item 294). Sections 1 to 4 were written and committed **before anything was measured**. The marks do not change afterwards. A mark that is missed is reported as missed.

## 1. The question

A player is rated against the average player of their own tier. A tier 3 star would then look equal to a tier 1 star. The design multiplies good performances by a factor for each tier, and guessed four numbers: 1,000, 920 and 850 thousandths for tiers 1 to 3, and 1,080 for internationals. This page replaces the guesses.

**What a factor means.** Take the average player of a tier and put them in tier 1 for a day. The factor is what they would score there, where the average tier 1 player scores 1,000.

## 2. The method

**The matches.** At one point in a career, all 24 clubs and the eight national squads are taken as they are. Then, with nobody tired and nobody away:

- each tier plays itself, and the nations play each other: every pair home and away, 56 matches each. This gives each level's **par**, worked out as the Hall works it out (`pavilionPar`);
- each tier 2 club, tier 3 club and nation plays each tier 1 club, home and away: 128 matches for each of the three.

Elevens, captain (`LC_FIXTURE_CAPTAIN_V3`) and model (`calibrated-t20-03`) are those of a new career (world state V26). A national squad's players are copies, because a player cannot be in two squads of one pack. The seed of each match is `lcxxvi-hof3-factors:<career>:<season>:<home>:<away>`.

**Two readings of each factor,** from the cross-level matches, for each of batting, bowling, fielding and keeping:

- **A:** the lower side's players, measured against tier 1's par. An average player gives 1.0, so A is the factor itself.
- **B:** tier 1's players in the same matches, measured against the other level's par. 1 divided by B is the factor again.

Each reading is all points divided by all weight, times 1,000. The factor is the square root of A divided by B.

**The careers.** New careers with the default names, played day by day by the computer, seeds `lcxxvi-hof3-measure-01`, `-02` and `-03`, eight seasons each. Factors are read from the squads of seasons 1, 4 and 8. Every season 1 starts from the same squads, so season 1 is read once, from `-01`. That makes seven worlds and 4,256 matches.

**Freezing.** The frozen factor is the mean over the seven worlds, rounded to the nearest 10 thousandths. Two rules, fixed now:

1. If a factor is less than two standard errors from 1,000, it is frozen as 1,000. A difference that cannot be told from chance is not used.
2. If all four disciplines of a level are within 30 thousandths of their mean, that level gets one number. Otherwise each discipline keeps its own.

**First seasons.** A career's first season has no season before it. Its par is the mean of the three measuring careers' real first seasons, one for each tier and one for internationals.

## 3. The marks for the factors

| | What | Pass |
| --- | --- | --- |
| **F1** | Standard error of each factor over the worlds | 30 thousandths or less for batting, bowling and fielding; 50 for keeping |
| **F2** | Order, batting and bowling | tier 3 below tier 2, tier 2 below 1,000, internationals above 1,000 |
| **F3** | Steady as a career grows: mean of the season 8 worlds against season 1, batting and bowling | within 60 thousandths |
| **F4** | The two readings agree, batting and bowling | A and 1 divided by B within 80 thousandths |
| **F5** | Real players who changed tier between two seasons, never used to set the factors: their form after the factors, higher tier against lower, up and down movers given equal weight, batting and bowling | within 60 thousandths of level, and closer to level than with no factors |

F5 uses only players with at least 8 innings or 120 balls in both seasons. It reads the three measuring careers and the four older saved careers named in section 4.

## 4. The marks for the ratings

Judged on careers the factors never saw: `lcxxvi-hof3-check-01` (a new career, eight seasons) and four older 20-season careers kept from the wash-out trial: `pair-a-v19-pair`, `pair-b-v20`, `pair-c-v19-pair` and `pair-d-v20` (world states V19 and V20, invented names, the older captain).

| | What | Pass |
| --- | --- | --- |
| **S1** | Best club peak ever in batting, bowling and fielding | 780 to 950 |
| **S2** | Middle player on each club "now" list, all four boards | 420 to 560 |
| **S3** | Batting and bowling, top ten now, all careers together | more tier 1 players than tier 3 players; and somebody outside tier 1 in the top 50 |
| **S4** | Internationals after eight seasons: batters and bowlers ranked, and the best peak | at least 10 of each; 720 to 950 |
| **S5** | Highest rating of anyone on any board | below 960 |

**Time and memory,** in the career worker's own code, on the build machine:

| | What | Pass |
| --- | --- | --- |
| **P1** | First opening after eight seasons | 15 s or less |
| **P2** | Memory still held afterwards | 10 MB or less |
| **P3** | Opening it again in the same session | at most 100 ms more than loading the save, which every command does |

International boards ask for half of the club numbers: 10 innings, 200 balls, 20 matches in the field or 13 with the gloves. A nation plays six matches a season.

## 5. Results

Measured on 31 December 2026 at revisions `aea37a8` (matches) and `43d79fc` (checks), with the scripts in `scripts/step13/hall/`. The summary script was corrected once while the matches were running: it printed the second reading 1,000 times too large. The method and marks did not change.

**The frozen factors,** `LC_PAVILION_TIER_FACTORS_V1` in `packages/projections/src/pavilion-tiers.ts`, in thousandths. Measured value and standard error in brackets.

| | Batting | Bowling | Fielding | Keeping |
| --- | --- | --- | --- | --- |
| Tier 1 | 1,000 | 1,000 | 1,000 | 1,000 |
| Tier 2 | 1,000 (963, 23) | 900 (896, 22) | 950 (951, 16) | 1,000 (874, 73) |
| Tier 3 | 910 (911, 17) | 830 (829, 33) | 900 (896, 9) | 1,000 (935, 93) |
| Internationals | 1,090 (1,089, 15) | 1,110 (1,109, 29) | 1,080 (1,082, 17) | 1,000 (1,089, 52) |

The guesses were 920, 850 and 1,080 for everything. Tiers differ more in bowling than in batting. Tier 2 batting and all keeping are 1,000 because of rule 1 in section 2: the difference is smaller than two standard errors.

| Mark | Result | What was found |
| --- | --- | --- |
| **F1** | **FAIL** | Tier 3 bowling 33 against 30. Keeping 73, 93 and 52 against 50. The other eight pass |
| **F2** | PASS | Batting 911, 963, 1,000, 1,089. Bowling 829, 896, 1,000, 1,109 |
| **F3** | PASS | Largest change by season 8 is 51, internationals batting |
| **F4** | **FAIL** | Batting readings are 119, 142 and 177 apart against 80. Bowling 14, 43 and 47 |
| **F5** | PASS | Batting 964 with factors, 917 without (3,731 moves). Bowling 966 and 877 (3,452 moves) |
| **S1** | PASS | Best club peaks 800 to 906 |
| **S2** | **FAIL** | Four middle values under 420: fielding 404, 413 and 417, bowling 414. The other 16 pass |
| **S3** | PASS | Top ten by tier: batting 25, 18, 7; bowling 32, 13, 5. Tiers 2 and 3 are in both top 50s |
| **S4** | PASS | 74 batters and 44 bowlers ranked. Best peaks 869 and 844 |
| **S5** | PASS | Highest anywhere 907 |
| **P1** | PASS | 6.0 s after eight seasons, 533 matches opened |
| **P2** | PASS | 5.7 MB held |
| **P3** | PASS | 2.4 s, against 3.2 s to load the save. No match read again |

**What the three failures mean.**

- **F1, keeping.** One keeper a side gives too few chances to measure. Rule 1 leaves keeping alone. Tier 3 bowling just missed.
- **F4.** The average batter scores 1,077 to 1,082 against their own level's par, not 1,000, because quick scoring adds a little extra (`own-level-check.ts`). That lifts both readings alike and cancels in their mean, so it does not move the factor. Taking it out leaves gaps of 29 or less. The mark was written without knowing this and still counts as failed.
- **S2.** The middle ranked fielder, and in one career the middle bowler, is a little lower than wanted. Many part-timers are ranked. The top of each list is not affected.

**The spread.** Lowest, lower quarter, middle, upper quarter and top of today's club lists in `check-01`: batting 111, 325, 482, 584, 851; bowling 66, 310, 455, 568, 848; fielding 134, 304, 429, 584, 873; keeping 338, 424, 464, 542, 709.

**Longer careers.** Twenty finished seasons (1,318 to 1,423 matches opened) took 8.9 to 12.4 s, held 7 MB or less, and used up to about 510 MB of short-lived memory in Node on a busy machine.

**Limits.** The factors belong to the model `calibrated-t20-03`. A career on another model needs them measured again under a new version, or the owner's agreement to keep these.

## 6. New careers on world state V27: the method and marks (owner item 411)

Written and committed on 31 December 2026 (UTC) **before anything was measured on V27**. The marks do not change afterwards.

A V27 career plays every match on `calibrated-t20-06`, with bowling speeds, umpires, reviews and tiredness between matches. The numbers in section 5 were measured on another model, so V27 careers get their own, `LC_PAVILION_TIER_FACTORS_V2`. Careers on V26 and earlier keep V1, and their ratings do not change.

**The same as before:** the worlds, the pairs of sides, the two readings, the factor, both freezing rules, the first seasons and the time and memory marks. Nobody is tired, nobody is away and no match has an unusual moment.

**Different, and why:**

- Matches are played as a V27 career plays them (`playTieredReviewsMatch`: captain V3 and the review captain).
- Each match is played **three times** with different seeds, adding `:1`, `:2` or `:3`. Mark F1 failed on V1 because there were too few balls. That makes 12,768 matches.
- **F4** compares A and 1 divided by B after dividing each by what the average player of that par's own level scores against it. Section 5 found that this value is not 1,000 for batting, which failed the old mark without showing anything about the factor. The factor itself is worked out as before.
- **The careers:** seeds `lcxxvi-hof3-v27-measure-01`, `-02` and `-03` set the factors. Marks S1 to S5 and P1 to P3 are judged on `lcxxvi-hof3-v27-check-01` and `-02`, which the factors never saw. All have eight seasons. S4 is judged on `check-01`. There are no 20-season V27 careers, so nothing is said about ratings that late.
- **F5** reads all five careers.

All other marks are those of sections 3 and 4, with the same limits. S2 failed on V1 and was accepted by the owner (item 410). It is judged again with the same limits.

## 7. Results for V27

Measured on 1 January 2027 (UTC). The method, the careers and the matches are at revision `1028dad`; the checks ran on the revision that adds this section. All five careers finished their eight seasons and all 12,768 matches were played.

**The frozen factors,** `LC_PAVILION_TIER_FACTORS_V2` in `packages/projections/src/pavilion-tiers.ts`, in thousandths. Measured value and standard error in brackets. `pavilionTierFactors` gives V2 to a career whose opening is world state V27, and V1 to every other.

| | Batting | Bowling | Fielding | Keeping |
| --- | --- | --- | --- | --- |
| Tier 1 | 1,000 | 1,000 | 1,000 | 1,000 |
| Tier 2 | 920 (924, 19) | 860 (861, 12) | 910 (909, 8) | 1,000 (1,015, 33) |
| Tier 3 | 920 (920, 21) | 810 (812, 18) | 890 (895, 14) | 1,000 (990, 38) |
| Internationals | 1,110 (1,111, 11) | 1,090 (1,092, 10) | 1,050 (1,055, 11) | 1,000 (1,147, 79) |

| Mark | Result | What was found |
| --- | --- | --- |
| **F1** | **FAIL** | Internationals keeping 79 against 50. The other eleven pass |
| **F2** | PASS | Batting 920, 924, 1,000, 1,111. Bowling 812, 861, 1,000, 1,092 |
| **F3** | **FAIL** | Batting by season 8 against season 1: tier 2 up 102, tier 3 up 94, against 60. Internationals batting 45; bowling 17, 20 and 23 |
| **F4** | PASS | Largest gap 50, tier 3 bowling |
| **F5** | PASS | Batting 951 with factors, 911 without (1,696 moves). Bowling 964 and 864 (1,231 moves) |
| **S1** | PASS | Best club peaks 818 to 914 |
| **S2** | **FAIL** | One middle value of eight under 420: bowling 406 in `check-02` |
| **S3** | PASS | Top ten by tier: batting 9, 5, 6; bowling 14, 6, 0. Tiers 2 and 3 are in both top 50s |
| **S4** | PASS | 67 batters and 40 bowlers ranked. Best peaks 891 and 902 |
| **S5** | PASS | Highest anywhere 914 |
| **P1** | PASS | 5.4 s and 5.3 s after eight seasons, 568 and 554 matches opened |
| **P2** | PASS | 3.4 MB held, and nothing measurable |
| **P3** | PASS | 1.7 s both times, against 2.4 s to load the save. No match read again |

**What the three failures mean.**

- **F1.** One keeper a side and few international chances, as on V1. Rule 1 leaves keeping alone, so the noisy number is not used.
- **F3.** Season 1 is a single world, and one world's tier 2 or 3 batting reading varies by about 50, so most of a difference near 100 could be chance: it is under two standard errors. It could also be real, with batting in the lower tiers catching up as a career ages. Seven worlds cannot tell. If it is real, a good day by a tier 2 or 3 batter counts for about 7 or 8 in 100 too much in season 1, and about 3 or 4 in 100 too little by season 8.
- **S2.** As on V1, many part-time bowlers are ranked, which pulls the middle down. The top of the list is not affected.

**Limits.** Nothing was measured after season 8. Two check careers are few: S1 to S5 say what those two look like, not what every career will.
