# Computer clubs resting tired players (item 403)

31 December 2026. **Not built.** Tiredness between matches does nothing in a career today, so resting a player would only make a club weaker. The work stopped before any code of a rest rule, and the owner has a choice to make (section 5).

## 1. What was found

**No player is ever tired when an eleven is picked.** Not "rarely", and not only in ties: the number is zero for everyone, every time.

| | |
| --- | --- |
| Places in elevens looked at (4 seasons of V27) | 16,896 |
| Places where the player's tiredness was above zero | **0** |
| Most tiredness any player had straight after a match day | 499 |
| Tiredness a night takes off | 2,000 |
| Shortest gap between two matches of one player | 1 day |

- **How it builds.** By balls bowled (item 394): 20 a ball for a pace bowler and 12 for a spinner, times 0.8 to 1.3 for effort. A player who does not bowl gains none. The middle bowler ends a match day on 210 and the busiest on 499.
- **How it goes.** Every player in a three-tier career is set to rest each day, which takes off 2,000. One night clears four times the highest number seen.
- **What it does in a match: nothing.** Every match starts every player at zero tiredness and full stamina. The career's number is not among the things a match is given. 48 matches were played twice, the second time with every player at 9,000 out of 10,000. All 48 gave the same balls.
- **Correction.** [CAREERS_V27_RESULTS.md](CAREERS_V27_RESULTS.md) says tiredness decided no place because it only separates players with equal scores. That is true of the rule, but there was also no tiredness to compare. ADR 054's mark C5 could not have failed.

### How elevens are picked

| Eleven | Rule | Tiredness |
| --- | --- | --- |
| Computer clubs | `LC_SEASON_XI_POSITIONS_V4`: skill, readiness and morale | Breaks exact ties, always 0 against 0 |
| Internationals | The same without morale, and no player always plays | The same |
| National squads, when named | `LC_SEASON_XI_BASELINE_V2` | The same |
| Suggested eleven for the player's club | The computer clubs' rule | The same |
| The player's own eleven | The player's | None |

### How much cricket they play

A club plays every three days, and internationals fall between rounds. The middle player has 13 matches in a season and the most is 16.

| | |
| --- | --- |
| Squad | 18 to 20 players; 14 to 20 available on the day |
| Balls bowled by a picked bowler in the seven days before | middle 36, most 72 |
| Skill lost by leaving out one bowler, points a skill, tiers 1 / 2 / 3 | middle 4.7 / 5.3 / 3.3 |
| The same for a batter or keeper | middle 5.5 / 4.8 / 3.5 |

**A side effect.** Morale takes 3 points from a regular who is fit and left out, and gives "dropped" as the reason. A rested regular would be treated the same way.

These figures come from `scripts/step13/careers/tiredness-look.ts` at `e8dc8da`: careers 1 and 2, two seasons each, everything on auto, seeds `lcxxvi-rest-look-01` and `-02`. They are a look and not a test of any mark.

## 2. Is another save version needed?

**Not for the design below.** Who bowled how many balls on which day is already in the stored results of the season under way. The name of the selection rule is saved only inside a hash. No field and no format changes.

- It must go in **before** new careers start on V27. After that, a changed rule would pick different elevens in careers already under way, so it would need a new world state.
- **Making tired players play worse would need new formats.** A match request has a fixed list of fields and none is for tiredness. It would take a new roster set-up and engine version at least, with the launch and archive that carry them. That was not started.

## 3. The design, if the owner wants resting anyway

`LC_SEASON_XI_RESTED_V5`, for V27 careers only. It picks V4's eleven, then may leave out one bowler.

1. **Who is due a rest:** a bowler who bowled 84 balls or more (14 overs) in the 12 days before, internationals included, and who bowled in the last four days. That is almost four full spells in four matches. The four days stop a club resting the same bowler twice running.
2. **Who is never rested:** the captain, the keeper and a player who always plays.
3. **The cost limit:** the club picks again without the bowler. The rest goes ahead only if one player comes in and is at most 4 points a skill worse: bowling skills, morale included.
4. **One a match.** The busiest goes first, then the one who costs least, then by player id.
5. **If the new eleven would not be legal,** nobody is rested.

- **Computer clubs only.** National sides do not rest players, but the balls bowled for them count.
- **The player's club never rests anyone:** not in the suggested eleven, and not on auto. Resting would only weaken it, so the game should not suggest it.
- **Public information only:** the scorecards, and the club's own squad.
- **Morale:** a regular who is due a rest and left out by a computer club loses no points. This is worked out from the stored results, so nothing new is saved.

The settings were chosen from the look. Counted on its rows and not played, this rule rests 3.0 players a club a season, at most 10 at one club, at a mean cost of 2.1 points a skill. 16% of clubs rest nobody.

**Changed after the marks were registered, before any code.** The four days in rule 1 were added because the first draft could rest a bowler twice running when internationals fell between rounds. The count above is for the rule as it now stands. No mark changed.

## 4. Pass marks

**Registered on 31 December 2026, before any code of the rule.** They bind only if the owner chooses to build it. All must hold. A failed mark is reported as failed, the work stops there, and no mark is moved.

*Played:* 4 careers of 4 seasons on V27, on auto, once with the rule and once without. Seeds `lcxxvi-rest-01` to `-04`, managed clubs `team-03`, `team-09`, `team-15`, `team-21`. Seed `lcxxvi-rest-smoke` is for trying the program only. For R5, every match with a rested player is played again with V4's elevens and the same seed.

| | What | Pass |
| --- | --- | --- |
| R1 | Players rested, a computer club a season | mean 1.5 to 5; no club over 10; at least 75% of clubs rest somebody; nobody rested in two of the club's matches running |
| R2 | A much better tired player still plays | no rest costs more than 4 points a skill; no captain, keeper or always-picked player rested |
| R3 | Legal | every eleven has 11 available players, a keeper and five other bowlers, and is led by the club captain when picked, otherwise by the keeper; no break of the laws in any match |
| R4 | League scoring, with the rule against without | runs and wickets a match each within 2% |
| R5a | No tier gains | mean rests a club a season between 1.5 and 5 in each tier |
| R5b | Resting costs little | the resting side's share of wins at most 3 points lower than in the same matches played again without the rest |
| R5c | The player's club gains little | its share of wins at most 5 points higher with the rule than without |
| R5d | Home and away | the home side's share of wins within 2 points |
| R6 | Processor time for a season | at most 1.05 times V27 without the rule |
| R7 | Same seed, same career | season 1 of career `01` twice gives the same bytes; exported and imported at every match day, it gives the same bytes at the next |
| R8 | Older careers | `scripts/step13/careers/v26-goldens.ts` passes, and V4 is the only rule V26 calls |
| R9 | The player's own eleven | the eleven and order the player set are played as set; the suggested eleven equals V4's every time |
| R10 | Morale | no player loses "dropped" points for a match they were rested from |
| R11 | Saves | no schema changes; the export after season 4 within 1% of the size without the rule |

R5c rests on about 220 matches each way, so chance alone could move it by about 5 points. It would catch only a large gain. The limits are judgement: nothing has been played with the rule.

## 5. What the owner decides

1. **Leave it out of V27 (recommended).** Resting has no benefit to the club that does it, and a player who never rests anyone gains a little from every rival that does. The owner's "yes" to item 403 was given before this was known.
2. **Build section 3 as it stands.** Computer clubs would visibly rotate their bowlers. It is for appearance only, and it has to be ready before new careers start on V27.
3. **Make tiredness matter first, then rest players.** A bowler with too much recent work would start a match short of stamina, for the player's club too. Then resting is a real choice for both sides. It needs its own save version and its own scoring marks, and changes match results.

If the owner wants resting in the game, the recommendation is option 3 after the January playtest, with option 1 for now.
