# Player scores and easier team selection

Owner's request 18 (item 406), with request 3. A standing rule for every screen: what is shown changes, never how a match is played, who the computer picks, or a save.

This document was written before the build. Sections 1 to 6 are the design. Section 7 holds the pass marks, set before anything was measured. Results are added in section 8 only after the marks were committed.

## 1. What was wrong

The old rating (`overallRating`) shows the raw skill number. Measured on the shipped players in T20:

| Players | Lowest | 5% | Middle | 95% | Highest |
|---|---|---|---|---|---|
| Three tiers, default names, tier 1 | 47 | 52 | 62 | 74 | 92 |
| Three tiers, default names, tier 3 | 44 | 51 | 62 | 69 | 80 |
| Eight teams | 51 | 55 | 64 | 73 | 79 |
| Greats | 62 | 69 | 76 | 87 | 89 |

Half of all players sit between 58 and 67, so the number says almost nothing. It also favours specialists: an all-rounder can never beat a batter with the same skill, because it takes only the better discipline.

Strike and economy rates show on the player pages, the statistics pages and the three-tier selection list. They are missing from most other places.

## 2. The score

`LC_PLAYER_SCORE_V1`, a display function in `apps/web/src/world/player-score.ts`. Nothing that plays or picks a match reads it. `overallRating`, `playerRating` (tournament auctions) and `publicPlayerRoleRating` (wages) keep their formulas. `overallRating` has no caller in game logic, but the front page's "leading players" order reads the same numbers, so it is left alone.

**Step 1, the four ratings.** The score reads only the player's role and the four ratings the game already shows and scouts already estimate: batting, bowling, fielding and keeping (`summarizeT20SkillAverages`, on the skills of the format shown). It reads nothing else, so no hidden number can be in it.

**Step 2, one number for the job.** The same weights the game has always used for wages and signings:

- batter: 80% batting, 20% fielding
- bowler: 80% bowling, 20% fielding
- all-rounder: 65% the better of batting and bowling, 25% the other, 10% fielding
- keeper: 55% batting, 35% keeping, 10% fielding

**Step 3, spread onto 1 to 100.** A fixed table for each role turns that number into the score with straight lines between fixed points. The points are the same places in each role (the lowest player, the middle player, the top few), taken once and then frozen: the lower points from the three-tier worlds as shipped, the upper ones from a world five simulated seasons on (section 8 says why). That makes it fair: 80 means "as good at their job as an 80 in any other role".

One scale for everything. The same table serves every tier, competition and format, so a tier 3 side does look weaker than a tier 1 side, and the greats sit at the top. The table never moves with the squad on the page.

**What it is not.** A generalisation from skills. It does not know form, the pitch or the opposition, and it is not a forecast. The page says so one tap away.

**Formats.** The score is for the format being picked. Careers are T20, so a career's score is a T20 score and is labelled only "Score". Where a one-day or five-day side is picked, the badge carries the words "One-day" or "Five-day".

**Bands**, always with a word so colour is never alone: 85 and over "Gun", 70 to 84 "Very good", 50 to 69 "Good", 30 to 49 "Handy", under 30 "Raw".

## 3. Hidden ratings (items 54 to 66 and 85)

In a three-tier career the club knows its own players exactly and everybody else only as ranges. Each step of the score rises (never falls) when any of the four ratings rises. So the lowest score a scouted player could have is the score of the low ends of their ranges, and the highest is the score of the high ends. The page shows a best guess between them (item 414): "about 60, could be 41 to 78", in a dashed badge. A screen reader hears "Scouted score out of 100, about 60, could be 41 to 78".

- The page works the score out from the ratings line it already shows ("Batting 40 to 60, bowling 22 to 30, ...") and the public role (`scoreOfLine`). The worker sends nothing new for it, so the score cannot tell more than the line beside it does. For the club's own players the same line is exact.
- The guess is halfway between the lowest and the highest score shown. The page works it out from those two numbers, so it gives nothing away: anyone could do the sum.
- It is the same every time for the same ranges, and the range around it narrows as scouting improves. Sorting by score uses the guess (`scoreOrder`). No screen sorts scouted players by score today.
- A player the club holds no range for shows "Not scouted" and no number.
- In a career saved before scouting, other clubs' players show no score.
- Averages, strike rates and economy rates are public match records, so they are shown for everybody.
- A test changes hidden players' true skills inside their ranges and checks that every byte sent to the page is the same.

## 4. Plain meanings of the selection facts

| Fact | What it is | Where it comes from |
|---|---|---|
| Batting average, strike rate | Runs per dismissal; runs per 100 balls | This season's recorded club matches, or the finished seasons before the first match of a new one |
| Bowling average, economy rate | Runs per wicket; runs per over | The same |
| Form | What the last five innings or spells of this season look like: "In form", "Steady" or "Out of form", with the scores themselves. "Too early" with fewer than three. **Bat:** 30 runs or a quick 20 is a good day; out for under 10 is a poor one. **Ball:** two wickets at under 8 an over, or two overs or more at under 5 an over, is a good day; no wicket at 7 an over or more is a poor one. Two more good days than poor is in form, two more poor than good is out of form. An all-rounder is judged on whichever side of the game has gone better | Saved scorecards. It is a record. The match engine gives nobody a bonus for form, and the page says so |
| Workload | Overs bowled for the club in the seven days before the match | Saved scorecards. A record of work done. The page adds that every player starts every match at full strength |
| Freshness | **Not shown when picking a side.** Section 4.1 | |
| Stamina | The skill rating, 0 to 100, bowlers only. Shown only where the match engine uses it for more than the computer's choices: a quick T20 match on `calibrated-t20-05`, with the game's own players. Not shown in a career, whose matches are played on `calibrated-t20-03` | The player's skills |
| Pitch | How much this ground helps the kind of ball a player bowls: "Pitch suits", "Pitch is fair" or "Pitch gives little help". For a batter: no claim | Section 5 |
| Opposition | How many pace and spin bowlers their squad has, and whether a batter is better against pace or spin | Bowling types are public. Their ratings are not used |

Custom matches and tournaments built from the shipped worlds have no past matches, so there are no averages or form to show. The page says so once, not a made-up figure.

### 4.1 Tiredness between matches does nothing, in either career

The first design showed freshness and warned of tired players. Both were taken out on 31 December 2026, when it was found that the number has no effect.

| | Three tiers | Eight teams |
|---|---|---|
| Places in elevens where the player's tiredness was above zero | 0 of 16,896 (4 seasons) | **0 of 2,464** (2 seasons) |
| Most tiredness straight after a match day, of 10,000 | 499 | 170 |
| Taken off by one night | 2,000 | 1,400 training, 2,000 resting |
| Days between rounds | 1 or more between two matches of one player | 3 |

- **Eight teams:** the figure does move. For the rest of a match day a bowler can read 98% or 99%, and one night puts it back to 100%.
- **In a match it changes nothing.** Every match starts every player at zero (`t20-match.ts`, `roster-t20-match.ts`, `odi-match.ts` and the others), and no career sends its number to the match.
- **In selection it changes nothing either.** The computer uses it only to split two players with equal scores, and it is always 0 against 0. Training does change a player's readiness, which the computer's selection counts.
- **Inside one match** tiredness is real: it builds from the balls bowled that day. That is a different number.

The three-tier figures are from `docs/pavilion/step13/REST_TIRED_PLAYERS.md` on `origin/feature/careers-rest-tired`. The eight-team figures are from `scripts/scores/eight-team-tiredness.ts 2`.

**Where tiredness counts.** The owner has decided it will count in new three-tier careers (item 407), in a later world version that is built on another branch. A career like that sets one optional value on each row, `SelectionRow.freshness` (how tired from 0 to 100, a level, a label and a sentence; `apps/web/src/selection/selection-rows.ts`), filled in `rowOf` in `apps/web/src/tiered/TieredSquad.tsx`. The label, the sentence under More, the sort, the filter, the tired warning and the comparison are built and follow it. Only the level "needs a rest" is a warning about the side; an ordinary amount of bowling is never one. With no value, nothing about freshness is shown, which is every career today.

**Words about tiredness in the eight-team career.** These suggested it matters between matches. They now say only what happens.

| Where | Before | Now |
|---|---|---|
| Squad (`SquadScreen.tsx`) | "Training changes how fresh a player is from day to day, and how their skills move in the off-season." In older careers: "..., and nothing else." | "Practice builds a player's readiness with the bat, with the ball or in the field, which counts when an eleven is suggested." Newer careers add: "It also steers how their skills move in the off-season." |
| Squad training plans (`training-presets.ts`) | "Freshen up: Tired players rest; the others work on their main discipline." | Removed (owner item 420): it was always the same plan as "Balanced". Each plan now says how many players it would change |
| Squad table and player page (`SquadScreen.tsx`, `PlayerPage.tsx`) | A "Fatigue" figure | Removed |
| Skills and averages (`SquadNumbers.tsx`) | The "Fielding and freshness" tab with a "Fresh" column | The "Fielding" tab, without the column |
| Clubhouse (`HomeScreen.tsx`, `clubhouse-front-page.ts`) | "nobody tired" or "3 tired"; "Tired, 25% fatigue" | Removed. "No form, availability or milestone news yet" replaces "No form, fitness or milestone news yet" |
| Before a match, every format (`tactical-briefing.ts`, `TacticalBriefingPanels.tsx`) | "2 of the players picked are tired, which costs movement and accuracy with the ball."; "9 of the 11 picked are fresh or ready."; "Fatigue" and "Condition" columns | Sentences and "Fatigue" removed. "Condition" is now "Batting readiness", which is the number it held, and shows only when a player has some |

- **What the training choices do.** A day of batting, bowling or fielding practice raises that readiness and lets the others fall. Readiness counts in the suggested eleven and in the computer's elevens. It does not change a ball. In newer careers the days of each practice also steer skills in the off-season, and for players past their prime at least 6 days of rest with at least 10 of practice can soften the decline.
- **"Freshen up" was always the same as "Balanced".** It rested a player at 20% tired and the most measured is 1.7%, so it rested nobody. The owner had it removed on 31 December 2026 (item 420, logged on `feature/commentary-variety`). A plan was never saved, so no career changes.

**Words left alone, because they are true.** During a match the briefing, the bowler's workload line and the bowling plans speak of a fresh, tiring or tired bowler. They read the tiredness of that match, which the generator takes from the bowler's movement and accuracy on every ball.

| Engine | How it builds in the match | Read by the ball |
|---|---|---|
| T20 on `synthetic-alpha-01` to `calibrated-t20-04` | By balls bowled and effort (`t20-match.ts`) | Yes |
| T20 on `calibrated-t20-05` | By speed, effort and the stamina rating (`t20-bowling.ts`) | Yes |
| One-day (`odi-match.ts`) | By balls bowled and effort | Yes |
| Red ball (`red-ball-match.ts`) | By balls bowled and effort | Yes |

**The player editor** said stamina is "Not read in a match". It now says that only a quick T20 match reads it (`calibrated-t20-05`). A set with edited ratings plays as a roster on `calibrated-t20-03`, which does not, so the help says that too.

## 5. What the pitch really does

Read from `packages/simulation/src/generator.ts`:

- `effectiveMovementBp`: a pace bowler's movement gains from the ground's seam number and a spinner's from its spin number. The gain is 25% of twice the distance from 50, so 74 instead of 50 is worth about 12 movement points. This is a real edge by bowling type, and it is the only one.
- `calibratedPitchBp`: seam plus spin together moves every ball a little, for all bowlers and batters alike. It favours nobody over another player in the same side.
- A batter's rating against pace or spin is used by the type of bowler, not by the pitch.

So pitch fit is shown for bowlers only, by type and by the ground's number for that type, using the existing bands (`assistanceBand`). For batters the page says who they will face, not that the pitch suits them. The size is measured in section 8 before the words go on the page. If a difference cannot be measured, the words are dropped.

## 6. Every place a player appears

"Exact" is the score. "Range" is the scouted score: a best guess with the lowest and highest it could be. "Rates" means batting average and strike rate, and for bowlers average and economy rate.

| Place | Shows now | Will show |
|---|---|---|
| **Three-tier career** | | |
| Selection room | Ratings, skills, averages in a sentence | New selection list: exact score, rates, form, overs lately, pitch, details on tap, comparison |
| Batting order editor | Batting numbers, averages in a sentence | Exact score added |
| Squad screen | Ratings with bars | Exact score, rates |
| Contracts | Name, wage | Exact score, rates |
| Renewals | Ratings, runs, wickets | Exact score, last season's rates |
| Auction room, lot | Scouted ranges, estimate | Range |
| Auction room, settled lots | Name, outcome | No score: a list of up to 100 finished sales, and the lot showed it |
| Scouting: free agents and targets | Scouted ranges | Range |
| Player page | Ratings, both rate tables | Exact or range, large |
| Named international squads | Name, club | Range for others, exact for own |
| Match report on Home | Names inside sentences | No score: running text |
| Morale and press | Names in a table or a story | Exact in the morale table; no score inside a news story |
| Replay table | Striker and bowler on each ball | No score: one row for every ball |
| **Eight-team career** | | |
| Clubhouse: selection call | Style, facts, figures | Exact score, rates, form, overs lately, pitch, side by side |
| Clubhouse: squad strip, players to watch | Name, one note | Exact score |
| Squad table | Raw rating, form | Exact score, rates |
| Skills and averages table | One side of the game at a time | Score as a sortable column |
| Academy and retired players | Key skills | Exact score |
| Contracts and free agents | Role and wage | Exact score, rates |
| Contract warning | Name, age, wage | Exact score |
| Player page | Raw rating | Exact score with the format, rates near the top |
| Statistics and leaders | Rates | Exact score beside each name |
| Season review, awards | Name and figures | Exact score in the squad table |
| Match reports, stories | Names in sentences | No score: running text |
| **Imported roster career** | Runs, wickets | Exact score, rates |
| **Custom match set-up** | Skill numbers | The new selection list, score for the chosen format |
| **Greats** | Name, country, years | Exact score for the format |
| **Tournaments and tours** | Team names; players in awards | Exact score beside named players |
| **Tournament auction** | Raw rating, three numbers | Exact score; the auction's own rating stays as "auction rating", since the reserve price uses it |
| **Player editor** | Fourteen skills, radar | Exact score that moves as skills are edited |
| **Rain and super over choices** | Name, facts | Exact score |
| **Scenarios** | Team names | No player is named |
| **Title screen, continue cards** | Team crests | No player is named |
| **Last, once the branches that own them are in** | | |
| Match screen: batter, bowler and study cards, choices | Skills, today's figures | Exact, or range for a hidden player. `feature/careers-new-cricket` owns these files |
| Match scorecards and analysis | Figures, strike and economy rates | Rates are there already; score with the above |
| Hall of Fame | Pavilion Rating | Its own rating from matches played, on a 0 to 999 scale. `feature/hall-of-fame-three-tier` owns it |

## 7. Pass marks, set before measuring

Measured by `scripts/scores/measure-scores.ts`. As first registered, the fixed points came from the two shipped three-tier worlds only, and the eight-team world, the world after five simulated seasons and the greats were checks. After S9 failed, a five-season world shaped the upper points, so S9 is now checked on a second five-season world with another seed (`player-score-check-v1`).

| Mark | Test | Pass |
|---|---|---|
| S1 | Three-tier worlds: players scoring 90 or more | 1% to 6% |
| S2 | Three-tier worlds: players scoring under 15 | 3% to 12% |
| S3 | Three-tier worlds: width of the middle half | 28 points or more |
| S4 | Each role's middle player, both worlds together | Within 6 points of each other |
| S5 | Each role: best player and worst player | 85 or more, and 15 or less |
| S6 | Tiers: middle score falls from tier 1 to 2 to 3 | At least 2 points each step |
| S7 | Greats: middle score | 88 or more |
| S8 | Eight-team world: scores 85 or more, and under 20 | At least 3% of each |
| S9 | After five seasons: still spread | S1 0.5% to 12%, S2 1% to 20%, S3 24 or more |
| S10 | One-day and five-day, three-tier worlds | S1 0.5% to 10%, S2 2% to 20%, S3 26 or more |
| R1 | Batters and keepers, top third by score against bottom third, over simulated T20 matches with random legal elevens | Higher batting average and higher strike rate |
| R2 | Bowlers, the same | Lower economy rate and lower bowling average |
| R3 | All-rounders, the same | Better in at least three of the four figures |
| R4 | The side with the higher average score, when the gap is 8 or more | Wins at least 60% of decided matches |
| P1 | Pace bowlers on the seam ground against the spin ground, all else equal | Lower economy rate or lower average, by more than twice its standard error |
| P2 | Spinners on the spin ground against the seam ground | The same |
| F1 | Form words over every run of five innings or spells in the same matches, for each role | "In form" 10% to 45%, "Out of form" 5% to 45% |
| L1 | A hidden player's true skills changed inside their ranges | The data sent to the page is identical |
| L2 | The true score lies inside the shown range | Always |

A failed mark is reported as failed. If the table is changed after a failure, both the failure and the change are written down.

## 8. Results

Two measurements of 1,500 simulated matches each, by `scripts/scores/measure-scores.ts 1500`. The second used a fresh match seed (`player-score-v2`) and a second five-season world.

**What failed first, and what was changed.**

- **S9 failed.** After five seasons 20.5% of players scored 90 or more, because careers make better players than the game ships with. A 90 has to stay rare, so the table's upper points were taken again from that five-season world.
- **F1 failed for bowlers.** 68.9% of runs were "In form" and 3.6% "Out of form": the first rule called two wickets, or any spell under 6.5 an over, a good day, and a normal T20 spell here goes at about 6.2. The rule is now the one in section 4. With it, adding up both sides of an all-rounder's game put about half of them "Out of form", so an all-rounder is judged on the better side.

**One mark still fails.** In five-day cricket the middle half of players is 25 points wide and the mark asks for 26. Five-day scores bunch a little more. The table was not changed again to get past it. The owner accepted the miss on 31 December 2026 (item 415), and the mark stays FAILED.

| Mark | First | Second, as built |
|---|---|---|
| S1 | PASS 3.2% | PASS 1.9% |
| S2 | PASS 6.4% | PASS 6.4% |
| S3 | PASS 33 | PASS 28, exactly on the mark |
| S4 | PASS, 52 for every role | PASS, 52 for every role |
| S5 | PASS | PASS, 4 to 99 or 100 in every role |
| S6 | PASS 61, 53, 45 | PASS 57, 52, 45 |
| S7 | PASS 95 | PASS 96 |
| S8 | PASS 10.0%, 5.0% | PASS 4.4%, 5.0% |
| S9 | **FAIL** 20.5% at 90 or more | PASS 7.1%, 2.3%, 28 wide |
| S10 one-day | PASS 3.2%, 7.6%, 32 wide | PASS 1.7%, 7.6%, 27 wide |
| S10 five-day | PASS 3.3%, 3.6%, 31 wide | **FAIL** 1.7%, 3.6%, 25 wide |
| R1 batters, top third against bottom | PASS average 35.2 v 30.4, strike rate 124 v 113 | PASS 35.1 v 30.0, 124 v 112 |
| R1 keepers | PASS 30.5 v 23.9, 121 v 101 | PASS 29.9 v 23.4, 118 v 102 |
| R2 bowlers | PASS average 25.0 v 34.2, economy 5.77 v 7.32 | PASS 24.4 v 35.5, 5.73 v 7.27 |
| R3 all-rounders | PASS 4 of 4 | PASS 4 of 4 |
| R4 | PASS 71.9% of 780 | PASS 71.2% of 721 |
| P1 pace on the seam ground | PASS economy 6.79 v 6.82, average 30.75 v 31.48 | PASS economy 6.82 v 6.85, average 30.57 v 31.39 |
| P2 spin on the spin ground | PASS economy 7.14 v 7.19, average 32.03 v 32.91 | PASS economy 7.20 v 7.25, average 32.81 v 33.82 |
| F1 batters, in form and out of form | PASS 26.3%, 16.1% | PASS 24.8%, 17.9% |
| F1 bowlers | **FAIL** 68.9%, 3.6% | PASS 33.9%, 15.4% |
| F1 all-rounders | PASS 15.9%, 29.8% | PASS 14.5%, 19.4% |
| F1 keepers | PASS 11.0%, 22.6% | PASS 11.5%, 26.3% |
| L1, L2 | PASS, `tests/unit/player-score.test.ts` | PASS |

**The pitch is real but small.** On the most seam-friendly ground against the most spin-friendly one, the right kind of bowler saves about 0.03 to 0.05 runs an over and 0.7 to 1.0 runs a wicket. The gap between a good and a weak bowler is far bigger (1.5 runs an over, 11 runs a wicket). So the selection list says it is a small help and to pick the better bowler first.

**Scouted scores are wide.** With basic scouting a range can be as wide as 4 to 83. The scouts' ranges are 20 points wide on every skill, and most players sit close together, so a small difference in skill is a big difference in score. That is why the range is always shown beside the guess.

**The guess, measured** (`scripts/scores/scouted-guess.ts`). Every player of the shipped three-tier world was scouted 20 times at each width by the game's own rule. The middle of a rating's range does not give the rating away: the true rating is drawn evenly along the range, below the middle about as often as above it. Three guesses were compared by how far they miss the true score on average.

| Scouting | Rating range | Halfway between the two scores, as built | Score at the middle of each rating | 52 for everybody | Exactly right, as built | Score range, average |
|---|---|---|---|---|---|---|
| Basic, unseen | 20 wide | 13.1 | 19.7 | 16.6 | 2.6% | 72 |
| Good, unseen | 14 | 11.8 | 15.2 | 16.6 | 2.3% | 60 |
| Elite, unseen, or Basic at its narrowest | 8 | 8.6 | 9.4 | 16.6 | 3.4% | 40 |
| Elite at its narrowest | 4 | 5.2 | 5.3 | 16.6 | 5.4% | 22 |
| Elite target at its narrowest | 2 | 3.1 | 3.1 | 16.6 | 10.3% | 11 |

With basic scouting the guess is only a little better than calling everybody average. It is worth more as scouting improves.
