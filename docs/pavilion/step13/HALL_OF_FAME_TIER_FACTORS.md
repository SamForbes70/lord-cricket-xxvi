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
