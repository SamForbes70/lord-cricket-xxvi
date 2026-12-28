# The newer computer captain over full three-tier seasons

Owner item 343. [TIERED_CAPTAIN_TEST](TIERED_CAPTAIN_TEST.md) found that `LC_FIXTURE_CAPTAIN_V3` brings the club matches the computer plays alone close to the scoring of the ones the player plays, but tier 1 then beats tier 2 less often. This test plays whole careers to see what that does to promotion, relegation, titles and the players. **Nothing in the game changes.** The owner sees the results first.

## 1. Registered before any result

**Set-up.** New careers as the game starts them: world state V25, the abilities list, the star players and guests, weather, morale, press and internationals. Every match is played by the computer. The managed club, `team-12`, keeps the players the computer would keep and takes no part in the auction. The only difference between the two arms is the captain of club matches, V2 or V3. The game has no such switch, so `scripts/step13/tiered-captain/club-captain-v3.patch` adds one in a scratch checkout. It is not part of the game.

**Size.** 8 careers of 10 seasons under each captain, base seeds `lcxxvi-tiered-seasons-result-01` to `08`. After season 1 the two arms are different worlds, so the pairing is weak and intervals are over the 8 careers.

**Marks for V3.** All seven must hold. A mark is judged on the measured difference, and its interval is reported beside it.

1. No club's balance falls below zero, and no ordinary player passes 90.
2. In season 10 the mean rating of each tier's best seven batters and best five bowlers a club is within 1.0 of V2's.
3. The share of promoted clubs that go straight back down moves by no more than 10 points, into tier 1 and into tier 2.
4. In tier 1 no club wins more than half the titles on average, and the number of different champions in 10 seasons is within 1.5 of V2's.
5. In each tier the champion's place by strength at the season's start is no more than 1 place lower on average.
6. The change in first innings from the first three seasons to the last three is within 5 runs of V2's in each tier.
7. Playing a season takes no more than 25% longer.

**Seen before registering.** One season of `lcxxvi-tiered-seasons-timing-01` was played under each captain to test and time the script. Its figures were seen and are used for nothing. Playing it took 107 s under V2 and 114 s under V3.

**Not covered.** The player's own matches among them, a club the player runs well or badly, edited careers, and more than 10 seasons. With 8 careers, a small real change in promotion or titles can be missed.

## 2. Result, 28 December 2026

**V3 passes six of the seven marks and fails mark 3.** By the rule in section 1 that is a fail, and the marks are not changed. All 16 careers finished. Figures are V2, then V3, then the change with a 95% interval over 8 careers. Source: [tiered-captain-seasons-summary.json](tiered-captain-seasons-summary.json).

| Mark | Tier | V2 | V3 | Change | Result |
|---|---|---|---|---|---|
| 1. Lowest balance; highest ordinary rating | all | 0; 86 | 0; 86 | none | PASS |
| 2. Batting level, season 10 | 1 / 2 / 3 | 71.2 / 68.9 / 67.6 | 70.7 / 69.4 / 68.5 | -0.5 / +0.5 / +1.0 | PASS |
| 2. Bowling level, season 10 | 1 / 2 / 3 | 71.3 / 70.6 / 67.0 | 71.0 / 69.9 / 66.9 | -0.3 / -0.8 / -0.1 | PASS |
| 3. Promoted, then straight back down | into 1 | 47.9% | 34.0% | -13.9 (-27.0 to -0.8) | **FAIL** |
| 3. Promoted, then straight back down | into 2 | 27.8% | 28.5% | +0.7 (-9.7 to +11.0) | PASS |
| 4. Most titles by one club in 10 seasons | 1 | 4.25 | 4.25 | 0.0 (-1.4 to +1.4) | PASS |
| 4. Different champions in 10 seasons | 1 | 5.4 | 5.1 | -0.3 (-1.1 to +0.6) | PASS |
| 5. Champion's place by strength | 1 / 2 / 3 | 2.8 / 3.2 / 3.3 | 2.9 / 3.2 / 2.7 | +0.2 / 0.0 / -0.6 | PASS |
| 6. First innings, last three seasons less first three | 1 / 2 / 3 | -6.8 / -5.3 / -2.2 | -9.8 / -5.2 / -0.2 | -3.0 / +0.1 / +2.0 | PASS |
| 7. Time to play a season | all | 122 s | 131 s | +7% | PASS, see below |

**What mark 3 says.** With V3, clubs promoted to tier 1 survive their first season there more often: about a third go straight back down, not about half. The mark allowed 10 points either way. The interval is wide, so the true change could be close to nothing or twice as large. The direction fits the earlier finding that tier 1 beats tier 2 less often under V3.

**Close to a limit.** Tier 3 batting in season 10 is 0.99 above V2's against a limit of 1.0, with an interval of -0.2 to +2.2.

**What V3 was meant to do.** First innings average 154, 159 and 163 in tiers 1, 2 and 3 (V2: 131, 133 and 137); matches the player plays average 160. Sides batting second are all out in 23% of matches (V2: 3%).

**Time.** Other tests ran on the same machine during part of the run, so the times in the table are unreliable. Two further seasons were timed with only the two captains running side by side (`lcxxvi-tiered-seasons-timing-02`, used for time alone): 98 s and 109 s under V2, 105 s and 116 s under V3, about 7% more.

**Nothing in the game changes on this result.** Whether new careers use V3 is the owner's decision.

**Decided 28 December 2026 (owner items 351 and 352):** new careers use V3 in these matches, on their own save version, world state V26. Careers already started keep V2.
