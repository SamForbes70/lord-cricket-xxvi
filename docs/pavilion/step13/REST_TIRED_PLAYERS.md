# Tired bowlers in careers, and clubs that rest them (items 403 and 407)

31 December 2026. **Built and measured. Marks T4, T5, T8 and T9 FAILED (A7). The owner then kept tiredness and stopped clubs resting players for it (item 422). A8 is the rule now and its re-check, in which T8 and T11 FAILED. A4 is history.** The first look found that tiredness between matches does nothing in a career (part B). The owner then decided: "yes, make tiredness count and have clubs rest players." (item 407). Part A is the design and the pass marks for that decision. They were written before any code of the rule.

# Part A. The design for item 407

It is for new three-tier careers only (world state V27, which no player has yet). Every career, match and save that exists now stays as it is.

## A1. What a player will notice

- A bowler who has bowled a lot in the last twelve days starts the next match short of stamina, and stays short for the whole match. A spinner, or a pace bowler on three overs a match or fewer, pays little or nothing. A pace bowler on a full four overs every round starts about 30% tired. That is ordinary for them and costs little, so the game should not word it as a warning.
- **What a very tired bowler loses:** they miss their length more often, beat the bat a little less, and get less movement. Below 40% stamina they also lose speed, up to 5 km/h at the most tired start. They have less in hand for a flat-out spell. Computer captains give them fewer overs.
- **How much:** in the look below, a side whose whole attack started at 60% tired gave away about 8 more runs an innings. That is what 1.7 points of bowling skill are worth. The most anyone can start with is 80% tired, about 2 points.
- So a tired star is still a better pick than most replacements. A tired bowler with a team-mate about as good is worth resting.
- It is the same for every club, the player's included, and for national sides. Only bowling tires a player between matches.

## A2. How work builds and fades

`LC_T20_RECENT_WORK_V1`, worked out from the results of the season under way:

1. Take each match the player bowled in, club or international, in the twelve days before.
2. Count the legal balls. A spinner's ball counts six tenths of a pace bowler's.
3. A match counts less as it gets older: all of it on the day, none of it after twelve days, in a straight line.
4. The first 24 balls of the total are free. Each ball over that is 2.5% tired. The most is 80%.

| Work before today's match | Starts at |
| --- | --- |
| Four overs of pace in each of the last three matches, three days apart | 30% tired |
| The same, with four overs in an international two days ago as well | 80% tired, the most |
| Three overs of pace in each of the last three matches | 7.5% tired |
| Four overs of spin in each of the last three matches | fresh |
| First match of a season | fresh |

- **No new career state is saved.** The balls and the dates are already in the stored results. A new season has no results yet, so everyone starts it fresh.
- The old number in the career (`condition.fatigueBp`, item 394) stays as it was. It is still always zero at selection, and nothing reads it for this.

## A3. How it enters a match

- The match request and set-up `LC_T20_ROSTER_SETUP_V4` get one field, `startingTiredness`: the picked players who do not start fresh, each with a whole number from 1 to 8,000. A player outside the two elevens, or a number out of range, is refused.
- **These formats are not on `main` and no player has them.** That is why the field can go in without a new version. The set-up's hash, the match's own save, the kept matches (V5 and V6), the export (V22) and the launch (V8 and V9) all carry it.
- The engine `LC_T20_MATCH_ROSTER_V4` starts those players on that much tiredness. Rest during the match never takes a player above the stamina they came in with. Without that, one rest between innings would wipe it out.
- Everything else is the stamina the match model already has. The scoring kernel, delivery generator, random stream, probability tables, the V5 and V6 match engines and all older engines are not edited.
- When the player's own match comes back, the career works the numbers out again and refuses a match that holds others.
- With nobody tired, a match is ball for ball what it was.

## A4. How clubs rest bowlers

**Removed on 31 December 2026 (item 422, A8).** It was never released. The code is at `3c4eb0c`. The rest of this section is as it was built.

`LC_SEASON_XI_RESTED_V5` is `LC_SEASON_XI_POSITIONS_V4` with one change: a bowler's bowling score goes down by 0.4 points a skill for each 10% tired. The rest of V4 then does the weighing. A replacement comes in only when the replacement is the better bowler today.

**Added on 31 December 2026, before any measuring:** V4 alone did not keep that promise. It gave one tired all-rounder's place to a better batter who bowled 7 points a skill worse, and once dropped a good fresh quick to keep a spinner in the side. V5 now checks that whoever comes in bowls at least as well today as whoever goes out. When they do not, that tiredness is set aside and the eleven is picked again. No mark moved.

- **0.4 is a judgement between two looks.** A whole tired attack cost 0.28 points a skill for each 10%. One tired bowler a side seemed to cost more, about 0.6, because captains then use lesser bowlers; that figure is very uncertain.
- The club's captain and a player who always plays are never rested.
- **Public information only:** scorecards, and the club's own squad.
- **National sides use the same rule** when they pick an eleven. They do not use it to name a squad.
- **The player's club:** the suggested eleven and auto use the same rule. An eleven the player sets is played as set, tired players and all.
- **Morale:** a regular who is fit, not fresh and left out has been rested, and loses no "dropped" points, at any club. This is worked out from the stored results. A fresh regular left out loses 3 as before.
- Clubs look at today's match only. They do not save a bowler for next week.

## A5. The looks behind the numbers

They are looks, not tests of a mark. The program is `scripts/step13/careers/tiredness-cost.ts`, which put the tiredness in from outside the game at `0d75580`. It now uses the real field.

| Every bowler of both sides, 130 matches each played every way | Runs a match, both sides | Runs off 24 balls, pace / spin |
| --- | --- | --- |
| Fresh | | 30.7 / 28.6 |
| 20% tired | +4.7 (3.9 either way) | 31.1 / 28.9 |
| 40% tired | +9.8 (4.5) | 31.7 / 29.6 |
| 60% tired | +15.9 (5.1) | 32.1 / 29.9 |
| 80% tired | +18.1 (5.8) | 32.5 / 30.3 |
| Fresh, 5 points a skill worse | +46.9 (5.6) | 35.6 / 33.3 |

| Only the best pace bowler of each side, 188 matches | Runs a match, both sides |
| --- | --- |
| 60% tired | +5.9 (5.0 either way) |
| 2 points a skill worse | +0.7 (4.1) |
| 5 points a skill worse | +8.6 (4.7) |

Counted on the four seasons of part B, not played: 37% of club bowlers' places would start tired, 5% at 50% or more, none at the start of a season. Clubs would rest about 2 to 4 bowlers a season. Once clubs rest players, fewer will be tired.

## A6. Pass marks

**Registered on 31 December 2026, before any code of the rule.** A failed mark is reported as failed, the work stops there, and no mark is moved.

*Played:* careers of 4 seasons on V27, all on auto. Seeds `lcxxvi-tired-01` to `-04`, managed clubs `team-03`, `team-09`, `team-15`, `team-21`. Each is played with tiredness and without (every player always fresh, which is V27 as it was). Seed `lcxxvi-tired-smoke` is for trying the program only.

| | What | Pass |
| --- | --- | --- |
| T1 | Places of bowlers in club elevens that start tired | 20 to 45% above zero; 1 to 8% at 50% tired or more; none for a player who has not bowled |
| T2 | A tired bowler does worse than the same bowler fresh: 400 new matches, every bowler at 60%, against the same seeds fresh | 8 to 26 more runs a match, and the 95% interval is above zero |
| T3 | It is modest: the same 400 seeds, every bowler 5 points a skill worse | the tired runs in T2 are less than 60% of this |
| T4 | Resting beats not resting: every club match with a rested bowler (up to 600, spread evenly), played again on 10 seeds with the eleven V4 would pick, everyone's tiredness as it was | the resting side gives away fewer runs on average, and the 95% interval does not reach a loss of 1 run |
| T5 | Bowlers rested, a club a season | mean 1 to 5 in each tier; no club over 12; at least 60% of clubs rest somebody |
| T6 | A much better tired player still plays | nobody rested who was more than 3.2 points a skill better than their replacement; no captain or always-picked player rested |
| T7 | League scoring, with against without | runs a match from 1% fewer to 3% more; all out batting second at most 3 points either way |
| T8 | Against the level accepted in item 398 | the change in T7 on top of the recorded 6.0% fewer runs and 27.5% all out stays inside 4 to 9% fewer and 25 to 31% |
| T9 | Tiers | runs a match in each tier from 2% fewer to 4% more than without |
| T10 | Home and away | the home side's share of wins within 4 points of without |
| T11 | Internationals | 24 a season; runs a match from 2% fewer to 5% more than without |
| T12 | Processor time for a season | at most 1.10 times without |
| T13 | Save size | the export after season 4 at most 2% larger than without. (W6 stays FAILED and accepted; this is only the increase.) |
| T14 | Legal | every eleven has 11 available players, a keeper and five other bowlers; no break of the laws in any match |
| T15 | Same seed, same career | season 1 twice gives the same bytes; exported and imported at every match day of season 1, it gives the same bytes at the next |
| T16 | Season start | nobody tired in the first round of any of the four seasons |

*Held by unit tests, all of which must pass:*

| | What |
| --- | --- |
| U1 | A match with nobody tired has the same events as before; a tired start is in the set-up, its hash, the saved match and the replay; a changed number is refused |
| U2 | Rest in a match never takes a player above the stamina they came in with |
| U3 | A bad field is refused: a player not picked, zero, over 8,000, a part number, or no field at all |
| U4 | The player's own match starts with the career's numbers through launches V8 and V9, is refused with others, and reopens part-way with the same state |
| U5 | The eleven the player sets is played as set, tired players included |
| U6 | A rested regular loses no "dropped" points, and the season's end works out the same morale from the stored results |
| U7 | Balls bowled in internationals count for the club match after, and the old season's do not count in the new one |
| U8 | `scripts/step13/careers/v26-goldens.ts` gives the same bytes, and V26 never calls V5 |

**What these marks can and cannot show.** T4 has the least room: one bowler a match is changed, and the gain expected is well under 1 run, so it can fail by chance even if the rule is right. T10 rests on about 2,600 matches each way, where chance alone moves it by up to 3 points. Nothing here shows that the game is more fun.

## A7. Results, 31 December 2026

**Four of the 16 marks FAILED: T4, T5, T8 and T9.** Tiredness counts in a match (T2, T3), but resting a tired bowler does not pay (T4) and clubs seldom do it (T5). The rule and the marks are as registered. T5 failed first and the measuring stopped; the owner then asked for the rest to be run (item 416). Rule code `63ff22b`; seasons played at `313446b`, T2 and T3 at `a826114`.

| | Result | Figure |
| --- | --- | --- |
| T4 | **FAIL** | the resting side gives away 0.24 more runs (0.81 either way; the mark needed fewer on average, and no loss of 1 run in the interval). All 193 cases of the 16 seasons, 10 seeds each |
| T5 | **FAIL** | 0.59 / 0.44 / 0.49 bowlers a club a season (tiers 1, 2, 3; mark 1 to 5); 21% of clubs rested somebody (mark 60%); most 6 |
| T8 | **FAIL**, by 0.02 of a point | all out batting second 24.98% (mark 25 to 31%); runs 4.28% fewer than V26 (mark 4 to 9%), inside |
| T9 | **FAIL** | tier 1 4.47% more runs (2.1 either way; mark at most 4%); tiers 2 and 3 0.85% and 0.30% more, inside |
| T1 | PASS | 30.2% of places start tired, 1.3% at 50% or more, none without having bowled |
| T2 | PASS | a whole attack at 60% tired gives away 19.2 more runs a match (3.2 either way), 400 matches |
| T3 | PASS | that is 39% of what 5 points a skill costs (49.2 runs, 3.6 either way) |
| T6 | PASS | dearest rest 2.0 points a skill; no captain or always-picked player rested |
| T7 | PASS | runs 287.1 without, 292.4 with, 1.84% more (1.2 either way); all out batting second 29.2% without, 26.6% with |
| T10 | PASS | the home side wins 50.2% without, 51.6% with |
| T11 | PASS | 24 internationals a season, 4.76% more runs (mark at most 5%) |
| T12 | PASS | 212 s of processor time a season without, 202 s with (load about 5 to 6 on 4 cores both times, so not a claim that it is faster) |
| T13 | PASS | the export after season 4 is 0.70% larger |
| T14 | PASS | no breaks in 5,843 matches |
| T15 | PASS | season 1 twice: 22 of 22 points the same; moved at every match day: 20 of 20 |
| T16 | PASS | nobody tired of 2,220 places in first rounds |

Unit marks U1 to U8 PASS: `tests/unit/tiered-recent-work.test.ts` 14 of 14 at `688191c`, the five affected older files 48 of 48 and `v26-goldens.ts` at `a826114`.

**What never resting anyone costs a player: no cost was found.**

- In the matches where a club would rest somebody, the side that did not rest gave away 0.24 fewer runs (0.81 either way). That cannot be told from zero.
- Its share of wins was 2.3 points higher (1.9 either way). That can be told from zero, but it is a side figure and not a mark.
- A club meets such a match about once in two seasons, so it comes to about 0.01 of a win a season.
- The two parts: being tired costs 0.54 runs (0.64 either way), and the replacement is 0.78 runs worse than the same bowler fresh (0.84 either way). Neither can be told from zero alone.
- This plays single matches again. It does not measure the tiredness that would build up if a club rested nobody for a whole season.

**Why clubs rest so few.** Most clubs have no spare bowler close enough to the tired one. One season on the try-out seed, where each eleven was also picked with a heavier weight (the weight was not played, so these are only a guide):

| Points a skill taken off a bowler who is all tired | Rested, a club a season | Clubs of 24 that rested somebody | Most by one club |
| --- | --- | --- | --- |
| 4 (as built) | 0.71 | 4 | 6 |
| 6 | 1.33 | 6 | 8 |
| 8 | 2.33 | 10 | 12 |
| 12 | 4.08 | 14 | 15 |

- The check added to V5 is not the cause: without it the first three rows are the same.
- A heavier weight alone does not pass T5. At 12 it is still short of 60% of clubs and is over 12 rests by one club. It would also rest bowlers well past T6's 3.2 points.
- The forecast in A5 of 2 to 4 rests a season was too high.

## A8. Item 422: tiredness stays, and no club rests anybody for it

The owner was asked: "Shall I keep tiredness but stop computer clubs resting players for it?" The answer was "1 yes and no", read as: yes, keep tiredness; no resting by clubs.

- **Every eleven the computer picks is V4's**: computer clubs, national sides, and the player's suggested or automatic eleven. V4 is never told who is tired. `LC_SEASON_XI_RESTED_V5` is removed.
- **Unchanged:** how work builds and fades (A2), the start of a match (A3), and the words that show the player who is tired.
- **Morale at the player's club:** a fit regular who is left out while tired still loses no "dropped" points.
- **On auto too:** the player's club keeps that exemption when its eleven is picked automatically, although the computer did not mean to rest anybody.
- **Morale at every other club:** a regular left out loses them, tired or not. No other club ever rests anybody, so the player really was dropped. This is the rule all older careers have.
- **Words the player sees:** at 60% tired or more the label is "Very tired", not "Needs a rest", because T4 did not show that a rest helps. The level's name in the code stays `NEEDS_REST`. The branch `feature/player-scores` uses that level and must show the same words when the two branches join.

### The marks for the re-check

**Registered on 31 December 2026, after the change was built and before any season was played on it.** The thresholds are those of A6, unchanged. Nothing is tuned to make a mark pass, and the failures in A7 stay as recorded.

- **Still apply:** T1, T2, T3 and T7 to T16.
- **No longer apply:** T4, T5 and T6, because nobody is rested.
- **With tiredness:** 16 new seasons under the changed rule, on the seeds and clubs of A6. No row from A7 is used.
- **Without tiredness:** with nobody tired, V5 gave V4's eleven and no regular was ever "rested", so the change cannot alter these seasons. To show it, career 1 is played again for all four seasons. If every figure but the time is the same, the 16 seasons of A7 are used. If any differs, all 16 are played again.
- **T2, T3 and T15** are run again in full.
- **T12** is judged against the seasons used for "without". The time of career 1 played again is given beside it, because the load on the machine differs.
- **Unit marks:** U1 to U8 still apply. U6 is now for the player's club only, and in U8 there is no V5 left to call.

### Results of the re-check, 31 December 2026

**Two of the 13 marks FAILED: T8 and T11.** T9, which failed in A7, passes. Nothing was tuned. The rule is `0092cae`; the program and the marks are `ec05333`. All 32 seasons are new.

| | Result | Figure |
| --- | --- | --- |
| T8 | **FAIL** | runs 3.36% fewer than V26 (mark 4 to 9% fewer). All out batting second 26.7% (mark 25 to 31%), inside |
| T11 | **FAIL** | internationals 5.70% more runs (3.3 either way; mark at most 5%). 24 a season |
| T1 | PASS | 31.6% of places start tired, 2.2% at 50% or more, none without having bowled |
| T2, T3 | PASS | 19.2 more runs a match (3.2 either way), 39% of what 5 points a skill costs: the same 1,200 rows as in A7 |
| T7 | PASS, close | runs 286.0 without, 294.1 with, 2.82% more (1.1 either way; mark at most 3%); all out batting second 28.0% without, 27.2% with |
| T9 | PASS, close | tiers 1, 2, 3: 2.37%, 2.23%, 3.86% more (about 2 either way; mark at most 4%) |
| T10 | PASS | the home side wins 50.5% without, 50.2% with |
| T12 | PASS | 214 s of processor time a season without, 229 s with, 1.07 times. Load about 7 to 11 on 4 cores with tiredness and mostly lower without, which counts against tiredness here |
| T13 | PASS | the export after season 4 is 0.72% larger |
| T14 | PASS | no breaks in 5,867 matches |
| T15 | PASS | season 1 twice: 22 of 22 points the same; moved at every match day: 20 of 20 |
| T16 | PASS | nobody tired of 2,225 places in first rounds |

**The registration was wrong on one point.** It said the change cannot alter seasons without tiredness. Career 1 played again was the same in season 1 only, so, as registered, all 16 were played again and no A7 season is used.

- **Why:** each match's outcome holds the name of the selection rule. That goes into the season's result hash, and the next season's seed is made from that hash.
- **Shown, not guessed:** the new code with only the name put back to V5's gave every club match and international of seasons 1 and 2 exactly as in A7.
- **A7 is still sound.** Its seasons with and without tiredness were played by the same code with the same rule name on both sides.
- In both tables the two sides share their draws in season 1 only. From season 2 the results differ, and so do the seeds.

**Provisional, not used:** the new seasons with tiredness against A7's seasons without gave T7 +2.43%, T8 3.73% fewer runs and 25.5% all out, T9 +3.80 / +1.51 / +2.03%, T11 +6.43% and T12 1.08 times. The same marks passed and failed.

# Part B. The first look and the design it replaced (item 403)

**Superseded on 31 December 2026 by item 407.** The decision changed. The design in B3 and the marks in B4 were not built and not tested: every one is NOT RUN, and none failed. They are kept as they were written.

## B1. What was found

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

## B2. Is another save version needed?

**Not for the design below.** Who bowled how many balls on which day is already in the stored results of the season under way. The name of the selection rule is saved only inside a hash. No field and no format changes.

- It must go in **before** new careers start on V27. After that, a changed rule would pick different elevens in careers already under way, so it would need a new world state.
- **Making tired players play worse would need new formats.** A match request has a fixed list of fields and none is for tiredness. It would take a new roster set-up and engine version at least, with the launch and archive that carry them. That was not started.

## B3. The design, if the owner wants resting anyway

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

## B4. Pass marks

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

## B5. What the owner decides

1. **Leave it out of V27 (recommended).** Resting has no benefit to the club that does it, and a player who never rests anyone gains a little from every rival that does. The owner's "yes" to item 403 was given before this was known.
2. **Build B3 as it stands.** Computer clubs would visibly rotate their bowlers. It is for appearance only, and it has to be ready before new careers start on V27.
3. **Make tiredness matter first, then rest players.** A bowler with too much recent work would start a match short of stamina, for the player's club too. Then resting is a real choice for both sides. It needs its own save version and its own scoring marks, and changes match results.

If the owner wants resting in the game, the recommendation is option 3 after the January playtest, with option 1 for now.
