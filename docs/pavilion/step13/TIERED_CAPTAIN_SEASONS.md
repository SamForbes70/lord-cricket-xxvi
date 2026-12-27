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
