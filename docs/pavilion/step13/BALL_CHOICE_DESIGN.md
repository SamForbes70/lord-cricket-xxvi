# The bowler chooses the ball: design

**Status:** a design, 26 December 2026. Nothing here is built, tuned or measured. It answers request 15: the bowler decides the length and kind of each ball, and the result depends on how ready the batter was for it. The trial (stage 2) waits for the second bowling speed trial, whose result is not yet on `feature/bowling-speed-model`.

Every number marked "start" is a starting value for the trial, chosen by judgement. The project has no recorded swing, seam or spin data of its own.

## 1. Today

A ball has a line, a length and an effort. The kind of ball exists as a field (`variationId`) but only `stock` is accepted. The computer captain picks length and effort. A yorker or short ball repeated in a spell loses its value. Nothing else about the ball, or about what the batter expected, counts.

## 2. The balls

**Length:** yorker (pace only), full (the owner's "overpitched"), good, short.

**Kind:** each bowler has a small set, 2 to 5 balls with the stock ball, from the list for their type.

| Bowler | Stock ball | Others they may have | Good for | Poor for |
| --- | --- | --- | --- | --- |
| **Fast** | Straight, seam up | Outswinger, inswinger | New ball, full or good length | Old ball; short |
| | | Out-seamer, in-seamer | A pitch with seam in it, good length | A flat pitch |
| | | Slower ball | A batter who is attacking, late overs | A new batter who is only blocking |
| | | Bouncer | Pushing a batter back before a full ball | A second or third in a row |
| **Medium** | Straight, seam up | Outswinger, inswinger | As above | As above |
| | | Out-cutter, in-cutter | Worn or gripping pitches | A new, hard pitch |
| | | Slower ball | As above | As above |
| **Off spin** | Off break | Overspinner (dips and bounces) | A batter coming down the pitch | A batter playing back |
| | | Arm ball (goes straight on) | A batter playing for turn | Flat pitches, where little turns anyway |
| | | Quicker one | Stopping big hits | A batter who wants pace on the ball |
| | | Carrom ball (goes the other way) | Surprise | When shown often |
| **Leg spin** | Leg break | Overspinner, wrong 'un, flipper | Wickets in the middle overs | When control is poor |
| **Slow left arm** | Left-arm break | Overspinner, arm ball, quicker one | Right-handers | Left-handers, who see it turn in |
| **Left-arm wrist** | Left-arm wrist break | Overspinner, wrong 'un, flipper | Left-handers, and surprise | When control is poor |

**Which way it goes.** A bowler's action does not change with the batter, so the screen names the ball for the batter on strike. A right-hander's outswinger is a left-hander's inswinger. An off break turns in to a right-hander and away from a left-hander. A leg break and a slow left-armer's break do the reverse.

**Spin goes by bowling type, not by bowling hand.** In the three-tier world 28 of 36 off spinners are recorded as left-handed, and 32 of 36 slow left-armers as right-handed. The game already hides the hand for spinners. This design leaves the data alone and ignores the hand for spin.

**Who has what.** Worked out from existing ratings each time, never saved:

- **Variation decides how many.** Spinners have 1, 2 or 3 balls besides the stock ball, for variation under 50, 50 to 64, and 65 or more. Pace bowlers have one more.
- **Control and movement decide which.** Swing needs mostly movement; seam and cutters need both; the slower ball needs variation and control; the quicker one needs control; the wrong 'un and carrom ball need mostly variation. Flipper and carrom ball are harder to earn.
- **Every pace bowler has a natural swing,** in or out. The direction comes from the player's id, as bowling speed does.

Checked against the shipped ratings. Balls in a set, stock ball included:

| World | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- |
| Eight clubs (72 bowlers) | 7 | 27 | 30 | 8 |
| Three tiers (216 bowlers) | 31 | 76 | 86 | 23 |

In the eight-club world 6 of 13 leg spinners have the flipper and 2 of 12 off spinners have the carrom ball.

## 3. Bowling it: does it come out right?

Two things can go wrong.

1. **The length.** The game already draws this for every ball. A harder ball lowers the chance of hitting the length, by control, tiredness and speed. The outcomes and the draw stay the same; only their weights move. Today a missed yorker is mostly a full ball and only sometimes a full toss. The new model makes a full toss the usual miss. Start: of 30 missed yorkers in 100, about 20 full tosses and 10 full balls, for an average bowler.
2. **The movement.** A swinger may not swing, or a wrong 'un may not turn. It is then a straight ball. The chance depends on the bowler's rating for that ball and on the conditions.

The second needs an answer the present draws do not give. It comes from a separate hash of the match's own facts, the method the bowling speed trial uses for each ball's speed. **No random draw is added, removed or moved.** No captain or bowler can see the hash.

## 4. Readiness: did the batter read it?

Each ball gets one of three answers: **picked it**, **played it as it came**, or **fooled**. A readiness score sets the chances. 50 is an even contest: 25 in 100 fooled, 25 picked, 50 neither.

| What counts | How, in plain words | Start |
| --- | --- | --- |
| Batter's ability | Timing, defence, and rating against pace or spin | Half a point for each rating point above or below 60 |
| Being set | A new batter reads less. This grows over the first 20 balls faced | -8 to +8 |
| Expecting it | How often this bowler has bowled this kind and length lately, newest balls counting most | About -25 to +30 |
| Disguise | The bowler's variation rating, and the ball itself (a slower ball or wrong 'un hides better) | +6 to -12 |

- **A surprise is worth more than a repeat, so no ball is always best.** Three outswingers in a row make the fourth easier to read and the ball that comes back harder.
- **Only what both sides saw counts.** The batter's expectation comes from balls already bowled and the usual mix for that bowling type. It never uses the bowler's hidden set.
- **Repeats are not charged twice.** The present rule for repeated yorkers and short balls stays. Expecting the same length again then adds nothing more for those two.

**What the answer does.** Fooled raises misses and mistimed shots, start 3,500 basis points, about 1.4 times the odds. Picked lowers them by the same amount. The shape of the ball decides the kind of trouble:

| Ball | When it beats the batter |
| --- | --- |
| Goes away | Edges and plays and misses |
| Comes in | Bowled, lbw and inside edges |
| Dips or arrives slowly | Mistimed in the air |
| Bouncer | Top edges and dots |

**Conditions** change the size of the effect: swing by the age of the ball, seam by the seam in the pitch, turn by the turn in the pitch. An attacking batter has more to gain and more to lose when fooled. The field already decides whether an edge or a skied ball finds someone. The match stage counts through the ball's age, the batter's intent and what the bowler chooses.

**Limits.** Speed, effort, repetition, ball and readiness together never pass the present 7,000 basis points (0.7) on any outcome. A 160 bowler going flat out already uses almost all of that, so their variations add little. The terms are centred, so an average ball to an average batter plays as it does now.

## 5. One over, ball by ball

This is what the player would see. The bowler and batter are invented and **the outcomes are written for illustration, not taken from a match.** The chances are the section 4 start values worked through for this over.

*Over 3. Dry evening, some seam in the pitch. A right-arm fast bowler (control 70, movement 74, variation 66) to a right-hander (timing 64, defence 60, against pace 62) who has faced 9 balls. The bowler has mixed straight balls and outswingers so far. The bowler's set: straight, outswinger, out-seamer, bouncer, in-seamer.*

| Ball | On the pitch | Call | Fooled / picked chance |
| --- | --- | --- | --- |
| 3.1 | The line curves away late | **Outswinger, good length.** Picked it. Defended. Dot | 17 / 33 |
| 3.2 | Fuller, curving away | **Outswinger, full.** Played it as it came. Through cover for 2 | 27 / 23 |
| 3.3 | The same curve again | **Outswinger, good length.** Picked it. Defended. Dot | 14 / 36 |
| 3.4 | Steep bounce, past the shoulder | **Bouncer.** Fooled. Beaten. Dot | 43 / 7 |
| 3.5 | Full, curving away | **Outswinger, full.** Played it as it came. Pushed to cover. Dot | 24 / 26 |
| 3.6 | Starts on the same path, pitches and kinks back in | **In-seamer, good length. FOOLED. Bowled!** | 35 / 15 |

The fourth, fifth and sixth lines are the story: pushed back, drawn forward, then beaten by the one that comes back. The replay draws the earlier outswingers as faint lines, then the wicket ball over them.

- **The same in-seamer to a batter who has seen three of the last six do that:** 18 fooled, 32 picked. The set-up roughly doubled the chance.
- **Six good-length outswingers in a row:** the chance of being fooled falls from 17 to 5, and of being picked rises from 33 to 47.

## 6. Making it cool

Five additions to the present match screen. No new screens and no extra clicks.

1. **The ball's path bends.** The match picture already draws a dotted line from the bowler to the bounce to the batter. It will curve for swing, kink at the bounce for seam and turn, drop late for dip, and run straight when the ball did not do its job. The side and the amount come from the recorded ball.
2. **A quick read.** One short tag beside the present ball call: "Fooled", "Picked it" or "Beaten". Colour is never the only sign. "Beaten" is used only when the record says fooled and the batter missed. If the batter was fooled and hit a four anyway, it says so: "Fooled, and it went for four".
3. **A signature ball.** Each bowler's best ball after the stock one, shown on their card. It gives no bonus. For the other side it appears only after they have bowled it three times in the match, so it never reveals hidden ratings.
4. **The set-up in the replay.** The wicket replay opens with up to three earlier balls from that bowler to that batter as faint paths, then the wicket ball. It shows them only when they were different from the wicket ball. If there was no set-up, it says nothing.
5. **Something for the commentators.** Facts they can use: the ball, whether it came out right, whether it was read, how many of the last six were the same, first time it has been bowled today, and "that is the ball that got them". Example: "Three going away, then the one that comes back. That is a trap." A line is skipped unless its facts are on the record.

The feel should build over the over. Most balls get a quiet tag. The big moment is kept for a fooled batter who is out or beaten by a different ball after at least two alike.

**Rules**

- Everything shown is read from the match record. The picture is a diagram, not ball tracking, and the present note saying so stays.
- With reduced motion, the finished path is drawn at once and the tag does not move. The words carry the same facts.
- Nothing is shown before the ball is bowled: no set, hint, animation or sound for the other side's next ball.
- None of this changes a result, so it cannot bend the balance marks. Turning it all off must give the same match. A test will check that.
- Fast play (finish over, finish innings) skips the paths and keeps the words in the feed.

## 7. Who chooses

| Choice | What it means | Where |
| --- | --- | --- |
| **Bowler's choice** (default) | The bowler picks every ball. No clicks | On from the first ball |
| **Plan for the spell** | The bowler still mixes, but leans one way, for example "Swing it", "Yorkers", "Short stuff", "Change of pace" | The five plan buttons already on screen, with labels that suit the bowler |
| **Call one ball** | One named ball, then back to what was set before | The present Bowling plan section in Tactics |

**How the bowler decides.** For each ball in the set, the bowler weighs how likely it is to come out right, how much the batter expects it, the conditions, the stage of the match, and the batter's intent, as seen in the balls already faced. Better balls are chosen more often, but no choice is certain. The pick between close options comes from the match's own facts, so the same seed and choices give the same match.

- The same rule bowls for the user's side, the computer's side, and matches nobody watches. That is why a user who never touches it is not behind.
- The computer captain keeps choosing the bowler, the field, the effort and the batting.
- The user sees a set only for their own bowlers. The other side's list grows as balls are bowled.

**A leak to close first.** Today, after each ball the computer captain sets its next bowling plan straight away, and that plan is part of what is sent to the page (`advance-with-captains.ts` settles after the last ball; `controller.ts` sends `bowlingPlan`). I did not check whether any panel shows it. In the new version the bowler's ball is chosen inside the same step that bowls it, so there is nothing to send, save or export early.

## 8. What is recorded, and the versions

A delivery's saved record cannot be widened. The new engine therefore writes one extra event straight after each delivery: ball chosen, who chose it, whether the movement came out, whether it was read, and speed. Match screen, feed, replay and export all read that event.

**One match version for speed, stamina and ball choice: `calibrated-t20-05`.** The numbers match the [speed build order](PACE_PHASE_2B_VERSIONS.md) as revised at `9cc4b80` on `feature/bowling-speed-model`. They must be checked again on the day building starts.

| Shared with bowling speed | Version |
| --- | --- |
| T20 model; conditions | `calibrated-t20-05`; `LC_T20_CONDITIONS_V2` |
| Match engine and manifest | `LC_T20_MATCH_V4`. Now also accepts the ball names and writes the new event |
| Set-up; super over | `LC_T20_SETUP_V4`; `LC_T20_SUPER_OVER_RECORD_V4` |
| Watched captain; orders journal | `LC_T20_TACTICAL_CAPTAIN_V9`; `LC_DIRECTIVE_JOURNAL_V5` |
| Match export; decision record | `LC_ARCHIVE_V15_...`; ADR 051 |
| Likely total and win chance | New tables, made once from the final joint model |

| Added by ball choice | Why |
| --- | --- |
| `LC_BALL_SET_V1` | The list of balls and who has which. Part of the model's hash |
| `LC_BALL_READ_V1` | Did it come out right, and was it read |
| `LC_BOWLER_CHOICE_V1` | How the bowler picks. It runs inside the engine, so replays depend on it and it can never be edited in place |
| `LC_BOWLING_SPEED_V2` | A slower ball needs its own speed. Not needed if the slower ball is added before V1 is ever released and the owner's speed rule allows it |

**What needs no version:** the player record, the plan command (its ball name is already open text; the engine is what refuses it today), the scoring rules, the random stream and the draws.

**What waits, in order:** T20 careers (world state V25 or later, and the unwatched captain), then tournaments, tours and auctions, then one-day (its own model version), then five-day (ball age, reverse swing and a wearing pitch matter most there). Scenarios, rain and review matches keep their present models.

## 9. What the research says

| Finding | Source | Used for |
| --- | --- | --- |
| Against the model's average ball, runs were 0.49 for a yorker, 0.61 bouncer, 0.88 good length, 1.19 half volley, 1.32 full toss and 1.46 short | [Bandyopadhyay 2026](https://arxiv.org/abs/2608.18020), table S12, tracked T20 balls. Read | Order of lengths. A missed yorker costs a lot. A bouncer and a merely short ball differ |
| Good length outside off is the commonest powerplay ball (27%), and fuller balls grow at the death | Same, figure 1 text. Read | The bowler's usual mix by stage |
| The kind of ball explained little of the difference in runs beyond length (0.3% against 2.6%), on patchy data | Same, section S2.2. Read | **A caution: kind should matter less than length for runs** |
| Turn away from the batter held runs down for both hands. The wrong 'un and carrom ball held runs down and took wickets against right-handers. The stock leg break cost more | [Kerruish and others 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11985319), T20. Read through a page summary | Away turn, and rarer spin balls |
| Skilled batters use the bowler's hand and arm to read type and length early | [Müller and others 2006](https://doi.org/10.1080/02643290600576595). Abstract | Better batters read more |
| When the ball did not match what the match situation suggested, batters read it less well, and **skilled batters were hurt more** | [Runswick and others 2018](https://researchonline.ljmu.ac.uk/id/eprint/9141/). Abstract | Surprise, and the set-up |
| For two leading Test bowlers, one degree of seam did more than two of swing, because it happens later | [Cricketingview](https://cricketingview.substack.com/p/empire-of-seam), a blog. Read through a page summary | Seam harder to read than swing |
| 53% of balls 40 to 80 overs old barely swung, against 44% in the opening over | [Grimshaw and others 2024](https://www.cambridge.org/core/product/389B2E66A420FF51FAB3EC2186AFE0AE/core-reader). Read through a page summary | Swing fades with age, but modestly |
| Swing was strongest near 70 mph (about 113 km/h) with the seam at 20 degrees | [Mehta 2006](https://www.espncricinfo.com/magazine/content/story/258645.html). **Search extract only; the page would not open** | Medium pacers swing it at least as much as fast bowlers |
| At the death, slower balls did best on a 4 to 6 metre length, and short ones were punished | [Deep Point](https://www.deeppoint-hg.com/p/what-makes-slower-balls-effective), a blog on the IPL. Read through a page summary | Slower ball full, not short |

**[Inference], with no source found:** how fast white-ball swing fades in a T20; every size in sections 3 and 4; the 20 balls to get set; how quickly a batter forgets a ball; which ratings feed which ball; how often movement fails to happen; and how much a surprise is worth in runs or wickets.

One finding pulls against the design. Skilled batters are hurt more by a mismatch, while section 4 gives them more protection throughout. The trial will report both, and may let surprise count for more against better batters.

## 10. Proposed pass marks for the trial

These go in their own file, and are committed before any run, once the speed trial's values are fixed. "Speed model" means those values without ball choice. A mark is judged on the measured value, with its 95% interval beside it.

| Mark | Pass | Why this number | Matches an arm |
| --- | --- | --- | --- |
| B1 overall play, against both `calibrated-t20-04` and the speed model | First innings within 4 runs, wickets within 0.3, chases within 5 in 100 | The speed trial's limits. Checking both stops small shifts adding up | 1,200 |
| B2 bowler's choice against each fixed ball and each fixed plan | Wins at least 52% of decided matches against a fixed ball, 50% against a plan | A ball bowled every time should clearly lose. A plan still mixes, so it may come close | 1,200 |
| B3 every ball has a place | Better than the bowler's other balls in one named situation and worse in another, each by 0.10 runs an over | Below 0.10 a player could not notice it | Same-ball probe, at least 2,000 balls a cell |
| B4 varying beats repeating | The odds of a miss or edge on the third same ball are at most 0.9 of those on the same ball after two others | Large enough to feel, and smaller than the present yorker rule | Probe |
| B5 better bowlers gain more | Choice helps a bowler with variation 75 and control 75 more than one with 50 and 50, with the whole interval above zero | The owner asked for ability to count | 4,000 |
| B6 conditions | Swing gains at least 1.3 times as much in overs 1 to 3 as in overs 10 to 15. Turn gains at least 1.3 times as much on the most as on the least turning ground | Clear, without making a ball useless elsewhere | Probe |
| B7 hands off | An untouched user side plays ball for ball as a computer side. Unwatched is within 5 runs of watched | It is the same rule, so anything else is a fault | 1,200 |
| B8 a good caller | Wins more often than bowler's choice, by no more than 5 in 100 | The limit used for express bowlers: worth doing, not a runaway | 4,000 |
| B9 a careless caller (random balls from the set) | Loses no more than 10 in 100 | A beginner should not be ruined | 1,200 |
| B10 limits | No outcome's terms ever pass 7,000 | The present limit | Every ball |
| B11 old results | Corpus and vectors identical | Nothing existing may change | All |
| B12 speed marks still hold | A 160 bowler's gain and the limit of three overs at 160 pass again | Both features share the 7,000 limit | As the speed trial |

- **4,000 matches** gives about 1.5 wins in 100 either way for B8, from the speed trial's spread. 1,200 gives about 3 in 100 for a win share.
- **Tuning** uses repeats 250 to 299. **The result** is taken once on 300 to 339. I searched the documents and scripts of the local branches on 26 December and found neither range in use. **There is a clash ahead:** the speed build order plans fresh checks "from repeat 244". It must stop at 249 or start at 340.
- The good caller in B8 sees only what a user sees.

## 11. Decisions for the owner

1. **Are these the right balls?** Recommended: yes, section 2 as listed.
2. **Should the bowler choose by default, with plans and single calls optional?** Recommended: yes.
3. **Should the sets come from ratings, with some bowlers having only two balls?** Recommended: yes. It makes a wrong 'un something to notice.
4. **Three answers, "picked it", "played it as it came" and "fooled"?** Recommended: yes. More would be hard to follow.
5. **Should the other side's signature ball stay hidden until it has been bowled three times?** Recommended: yes.
6. **How strong should it be?** Recommended: modest, so a user who calls every ball well wins up to 5 more matches in 100. Length should still matter most for runs.
7. **One new match version with bowling speed?** Recommended: yes, one. Two would double the save, export and testing work.
8. **What happens on 2 January?** The owner has asked for bowling speeds in the playtest (item 313). Holding to one version means speeds wait for the balls. Recommended: decide on 29 December. If the ball trial has passed by then, build both. If not, choose between testing on today's model, and shipping speed first and accepting a second set of versions.

## 12. What is realistic by 2 January 2027

| Part | By 2 January? |
| --- | --- |
| This design, and the owner's answers | Yes |
| The trial and its result | Likely, if the speed result lands soon. The runs share a busy machine, and tuning may need several rounds |
| The joint version playable in single T20 matches | **Doubtful.** The speed release alone is nine build steps, none started. Ball choice adds to the model, engine, screen and tests, and needs a joint check and new win-chance tables |
| Bending paths, tags and replay set-ups | Only with the joint version. They must show recorded facts, and today's matches record no kind of ball |
| Careers, one-day, five-day | No |
