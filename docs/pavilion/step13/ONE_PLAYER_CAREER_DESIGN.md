# One player's career: design

> **Owner decision, 26 December:** waits until after the January playtest and the release, and may have its own save version (items 300 and 301).

26 December 2026. Design only: nothing is built, no format is approved, and no version number is taken. It answers request 7 in [OWNER_REQUESTS_2026-12-26.md](OWNER_REQUESTS_2026-12-26.md).

**In short.** The game can already carry most of this mode. The match engines need no change: the user can make only their own player's choices while the computer captain makes the rest. Three things the owner stresses are missing from the three-tier career: a say in training, any choice of club or personal money, and a reason for morale to matter much. On the present rules, managing a player well would hardly change how good they become. That needs one new growth rule, which has to be measured.

**Recommendation.** Approve the design now. Before the January playtest, build at most a throwaway trial of the match part, with no saves, and only if it holds up nothing in tasks 1 to 7. Build the real mode after the playtest and after release, unless the owner chooses to move it ahead.

How to read this: "[Inference]" marks a conclusion drawn from the code but not tested. "[Calculated]" marks a figure from a small script that copies the growth rule and reads the world files; it is not the game's own code. Paths are from the repository root, and `sim/` means `packages/simulation/src/`.

## 1. What building it now would delay

The owner ruled "No new game modes until tasks 1 to 7 are done" (item 249, `docs/decisions/OWNER_DECISIONS_2026-12-07.md:650`) and left new game modes until after release (item 254, `:655`). Request 7 asks for the mode but does not say it jumps that queue. Building the full mode now would push back:

- the rest of the playability brief and fixes from the five-fan playtest in early January (item 253, `:654`). No human playtest is recorded yet, which `docs/HANDOVER.md` calls the biggest risk;
- the saved-format queue. World states V22 to V24 are reserved, and only one stage that adds a world state may be in the merge queue at a time. This mode would be V25 at the earliest;
- the owner's other six requests of the same day. Three feed this mode: bowling speed and stamina, player likes and dislikes, and the Hall of Fame;
- the release itself.

## 2. What already exists

| Part | What is there | Use here |
| --- | --- | --- |
| Three-tier world | 24 clubs, two up and two down (`packages/data/src/tiered-competition.ts:49`), 14 club rounds a season | Unchanged |
| Playing one fixture yourself | A hook replaces one simulated fixture with the user's match (`sim/tiered-season.ts:73-77`) | Unchanged |
| Accepting that match | Our club's eleven may be the computer's own choice (`sim/tiered-match.ts:250-256`) | Unchanged |
| Picking the eleven | A fixed rule on skills, with a small morale lean (`sim/fixture-policy-v2.ts:37-46`, `sim/tiered-morale.ts:138-157`) | Unchanged |
| Call-ups | Two windows, squads of 13, no user influence (`tiered-competition.ts:52-73`) | Unchanged at first |
| Match commands | Batting plans are kept for each batter, and a bowling plan is for the current bowler (`sim/t20-match.ts:156-162`) | Unchanged |
| Computer captains for both sides | One loop asks each side's captain before every ball (`apps/web/src/match/advance-with-captains.ts:80-89`) | Needs a filter for our player |
| Player editor | Created players, looks, ratings, traits and shot directions, applied before a career starts (`sim/player-edit-set.ts:41-54`) | Unchanged for creation |
| Morale, traits, captains, friends and rivals | Full rules (`sim/tiered-morale.ts:77-85`) | Unchanged at first |
| Wages | Asking wage from ratings, runs and wickets, 1 to 3 seasons (`sim/squad-economy.ts:181-208`) | Reused as the player's pay |
| Contract offers | A back-and-forth exists in the eight-team career only (`sim/squad-economy.ts:1021`, `:1951`) | A pattern to copy |
| Remembered batting order | A small new field in a new world state (`packages/contracts/src/tiered-user-order.ts:22-41`) | Not needed in play; a pattern for the new save |

### What is missing, or works against the idea

1. **Training is automatic.** Every club, the user's included, follows one computer rule (`sim/tiered-lifecycle.ts:211-233`). During the season every player's assignment is stored as rest (`sim/tiered-career-condition.ts:52`).
2. **The automatic training already earns the full bonus for a specialist.** Twelve days in one skill gives the most a season can (`sim/player-lifecycle.ts:881`), and a season runs about 40 days. A user could do little better, and could easily do worse.
3. **The player has no say in where they play.** Players out of contract go to an auction where clubs bid. No agent, offer or personal bank balance exists.
4. **Morale is weak.** It moves selection by at most 2 points a skill and affects refusing a renewal. It never reaches the match engine.
5. **Form does not affect selection.** Runs and wickets raise a wage, but clubs and nations pick on skill.
6. **Fielding has one lever: where they stand.** The engine takes catching and throwing (`sim/t20-match.ts:265-270`) but not ground fielding or stamina, and it has no "dive" or "attempt the catch" choice.
7. **An unsold player stops improving.** They only get a year older, and retire at 35 (`sim/tiered-economy.ts:1044-1061`). [Inference] A teenager who goes unsold is stuck at the same ratings.

## 3. Creating or choosing the player

Two doors, both at the start of a new three-tier career:

- **Create.** Name, looks, hand, role, bowling style, home nation, personality and favourite shots, using the editor's existing format. The new player replaces a squad player, as the editor already requires.
- **Choose.** Take over a young player already at a club.

The user picks one of three tier 3 clubs that differ in one plain way: weak side and early chances, strong side and a wait, or a side in between.

The starting ratings matter more than any other number. [Calculated] in the opening world:

| Bar to clear (average skill) | Batter | Bowler |
| --- | --- | --- |
| In a tier 3 eleven (sixth-best batter, fourth-best bowler; middle club) | 62.6 | 62.2 |
| The same at the easiest tier 3 club | 58.8 | 58.7 |
| In a tier 1 eleven (middle club) | 65.5 | 64.0 |
| In a national side (middle nation) | 67.5 | 67.8 |

The tiers are close together: only about 3 points separate a tier 3 regular from a tier 1 regular. [Calculated] A batter of 18 who trains and plays every year on today's rules:

| Starting average | Average peak | Chance of ever reaching 67.5 |
| --- | --- | --- |
| 50 | 64.3 | about 0% |
| 54 | 68.3 | 81% |
| 58 | 72.3 | about 100% |

So today the starting number nearly decides the career. Someone starting at 50 or 54 may also spend years out of the side; the table generously assumes they play. These bars are for season 1 only, and the world's later drift was not measured.

**Proposal:** start at about 58, enough to be near selection at a weak club, and make later growth depend on management (section 6). There is a tension here: on today's rule a 58 who trains and plays clears the opening national bar almost every time. So the start and the new growth rule must be set together, from measured careers.

## 4. In a match

**When the user decides**

| Moment | Choice | Exists in the engine |
| --- | --- | --- |
| Our player comes in, or a new over starts with them on strike | How hard to attack (five levels) and intent | Yes |
| Our player is given an over | Line, length and effort | Yes |
| Our side takes the field | Ask for a place: slip, ring or boundary | Yes, by swapping two fielders |
| Everything else | Nothing. The captain decides | Yes |

The user does not choose when their player bats or bowls: the captain does. That keeps it a player's view of the game. A chosen plan stays in force until changed, so nobody has to answer every ball.

**How the rest plays on.** A main button, "Play to my next moment", runs both computer captains and stops when our player comes in, takes strike at a new over, is given the ball, takes a catch, reaches a milestone or gets out. A second button finishes the match.

**What must be added.** Handing over choices works by team and type, not by player (`packages/contracts/src/delegation-journal.ts:3-13`). The new piece is a filter: the computer captain runs our side, but leaves the batting plan alone for our player, and the bowling plan when our player bowls. The commands are the ordinary recorded ones, so the same seed and the same choices give the same match. [Inference] A match resumed after a reload must know it is a one-player match, which probably needs a new match-launch version.

**If our player is left out,** the match is simulated and the user sees the score and the reason.

**A fairness trap.** Simulated matches score lower than watched ones: about 138 in a first innings against about 161 (`docs/pavilion/step12/T20_CAREER_TEMPO.md`, sections 3 and 4). A player whose matches are all watched would build better batting figures, and concede more as a bowler, than equal rivals. Either the newer captain reaches three-tier careers first, or comparisons are marked as not like for like. Waiting is better.

## 5. Between matches

**Training.** One choice a round, not one a day: batting, bowling, fielding, balanced or rest. There are 14 a season, and "keep the same" is always offered.

**Morale and support.** Once a round at most, and only when something happened (dropped, a duck, a five-wicket haul), the user picks one of three replies: back them, push them, or give them space. What works depends on personality traits that already exist. The press rules are a ready pattern for capped, traceable effects (`sim/tiered-press.ts`). The screen shows what each reply did and why.

**Money.** Wages go into the player's own balance. It should buy only a few things that matter: a coach for one skill, a physio, or a mentor. Houses and cars would be decoration. Money must never buy ratings directly.

**Agent and clubs.** At season end the agent brings up to three offers, each showing wage, length, tier and a plain statement of likely role ("you would be their fifth-best bowler"). The central choice is **more money on the bench or less money and a game every week**.

**What the user may know.** Their own player's exact skills. For other clubs, only public facts and scouting words such as "likely regular". The "likely role" line must come from public or scouted figures, never true ratings.

## 6. Making management matter

The owner says success should be "entirely up to how well you manage them". Today it is not. [Calculated] from a start of 50, a batter reaches about 63.5 at 28 with full training and regular play, and 54.5 with neither. But full training is what the computer already does, so the user starts at the ceiling.

**Proposed new rule, for the user's player only:**

- Good care gives about what a computer-run player gets today from full training and regular play, or a little more.
- Average care gives clearly less, and poor care less again, within fixed yearly limits.
- The exact amounts are not set here. They come from measured careers.
- "Good" means a mix that suits age and role, rest before tiredness builds, regular matches at a testing level, and steady morale.
- The user sees the causes at season end: "Match time +1, too little rest -1".
- Any chance in it uses its own seeded draw, never the match random stream.
- Growth is applied at season close, as now. Ratings do not change in mid-season.

**Why only the user's player?** Changing growth for all 480 players would shift the whole world and need long balance runs. The cost is that the user's player follows a rule nobody else does, and the game should say so openly.

Luck must remain, but not rule. Section 10 gives the test.

## 7. Being picked and dropped fairly

Clubs treat our player like anyone else, with no hidden favour and no hidden handicap.

- **Club selection** stays exactly as it is. A club may use exact ratings for its own squad, which is allowed.
- **Reasons** are shown: "Left out: two batters are rated ahead of you." No rating of a team-mate is shown.
- **Form** would not get our player picked under today's rule. A run of fifties followed by being dropped will feel wrong. Changing that means a new selection rule for every club, which belongs with the separate work on form in national selection.
- **Offers** come from the same wage limits, budgets and scouting beliefs clubs already use.
- **No club need take them.** If no offer comes, none is invented, apart from the trial in section 8.

## 8. The path, and what failure looks like

1. **Tier 3:** earn a place. First match, first fifty or three-wicket haul.
2. **Moving up:** by promotion with the club, or by a better offer.
3. **Tier 1:** become a regular.
4. **International:** squads of 13 are named twice a season. A player can win at most six caps a season, and may miss up to four club rounds. Nothing requires a tier 1 club: [Calculated] 9 of the 48 best-six national batters start in tier 3. The owner described the route as coming "from the tier 1 teams", so this needs a decision (question 6).
5. **A great:** judged at the end. Until the Hall of Fame exists, use a public list: caps, runs or wickets, titles and seasons at the top. Later, use its rating out of 1,000.

**Failure should be a story, not a "game over" screen:** dropped, stuck behind a better player, relegated, released, no offers, or never capped. A player with no offers gets one trial at a tier 3 club at the lowest wage. If that fails, the career ends early.

Careers end by the existing retirement rules: possible from 34, certain at 40. The last screen tells the story, gives a verdict, and offers a new player in the same world.

Injuries do not exist in this design. They would add luck the user cannot manage.

## 9. "Modify anything you like"

Free changes at any time would remove the challenge the owner also asks for. Two clearly named ways to play solve it:

- **Challenge.** Everything can be set at the start within a ratings budget. Afterwards name, looks, shirt number and nickname can change freely; ratings change only through play.
- **Free play.** Anything can be changed at any season opening, up to the editor's limits. The career is permanently marked "Edited" and does not enter the Hall of Fame. A Challenge career may become Free play, never the reverse.

Two cautions. The editor cannot change a career already running, so Free play is new work. And today, starting a career with edited ratings lifts the rating ceiling for every player (`sim/tiered-lifecycle.ts:115-122`), so Challenge needs its budget kept inside the ordinary limits, and that side effect checked.

## 10. Stages

Sizes are relative and are not time estimates. "Large" is like an earlier stage that added a world state: that work brought its own opening, match-day save, stored opening, export and upgrade path.

### Stage 0: match trial, no saves (small)

One exhibition match as one player: the filter, the new stops, and a small panel. No career, no format.

**Measure:** how many balls the user takes part in, how long a match takes, and whether people ask to play another. A bowler has at most 24 balls and many batters fewer, out of about 240. **If this is dull, stop here.**

### Stage 1: the smallest version worth playing (large)

- A new career with one created or chosen player at a tier 3 club.
- The computer runs the club: selection, captaincy, contracts, auction and press.
- The user plays only their player's moments, and picks a training plan each round.
- The new growth rule, with reasons shown.
- At season end: stay, or take one of up to three offers. Wages add up but buy nothing yet.
- Call-ups happen, and internationals are simulated.
- Retirement, a career story and a verdict.

Without the growth rule and the choice of club this would only be a career watched from one seat, so both belong here.

**Measure before merging:**

| Question | Pass mark to propose |
| --- | --- |
| Does good care beat average, and average beat poor? Same seeds, scripted choices, whole careers | A clear gap at both steps, on most seeds |
| How often does each reach a cap? | Suggested: good care about half, average about one in five, poor rarely |
| Is one training choice always best? | No single choice wins for every age and role |
| Is the rest of the world unchanged? | Same bars and club finances as an ordinary career, within normal spread |
| Same seed and choices, same result; reload, export and import | Identical |
| Import memory and page size | Within 768 MiB (item 44) and the size limits; `TieredCareerApp` has little room left |

### Stage 2: support, money and agent (medium)

Encouragement, spending, talks over offers, richer personality. May need another saved version, so settle these fields before stage 1 is frozen if possible.

### Stage 3: internationals and greatness (large)

Play the player's own internationals, which needs a new match record, as internationals have no user hook (`sim/tiered-match.ts:328`). Join the Hall of Fame.

### Stage 4: extras (medium each)

Captaincy, Free play editing during a career, bowling speed and stamina, one-day matches, and life after playing.

## 11. The new saved format

Stage 1 needs a new world state. V25 is the next free number if V22 to V24 are used as reserved. It needs its own match-day save, stored opening and export, and the owner's approval. Nothing existing is widened. It would add one record:

- player id, way of playing (Challenge or Free play) and version of the growth rule;
- the training choice for each round;
- balance, and offers received and accepted;
- clubs played for, and the career's end if reached.

**The awkward part is the club.** A save has one controlled club (`packages/contracts/src/tiered-world-state.ts:239`), and nothing found changes it during a career. The user's match, and the kept match records, depend on it. Here the club must follow the player when they move, while contracts and the auction must treat that club as computer-run. [Inference] The code allows a season close with no managed club, so this looks possible, but it is the riskiest wiring in the plan and should be proved first.

Old careers would not convert. This mode starts a new career.

## 12. Screens

| Screen | Holds | Built from |
| --- | --- | --- |
| Create or choose | Player, club, way of playing | Player editor |
| Player home | Next match, picked or not and why, training, morale, balance | New, on the career's layout |
| Match | The normal match page with only our player's controls | Match page and existing plan controls |
| After the match | Their innings, spell and catches, and what changed | New, small |
| Season end | Growth with reasons, offers, stay or go | Development report, new offers panel |
| Career | Clubs, caps, figures, milestones, targets | Player profile |
| Farewell | Story and verdict | New |

Club screens the user no longer controls (renewals, auction, club press) are hidden.

## 13. Risks and weak points

1. **Too little to do in a match.** The main risk, and the reason for stage 0. An all-rounder would be the most fun and a wicketkeeper the least, as keeping has no choices.
2. **Being left out is dull but honest.** Several simulated rounds in a row need to pass quickly.
3. **Blame.** The user will be angry when the computer captain gives them no overs. Showing reasons helps but will not cure it.
4. **Fielding will disappoint.** The owner lists it, and frozen engines leave only position and training.
5. **Balance is hard.** Too generous and everyone becomes a great; too strict and good care feels pointless. The bars are also only a few points apart.
6. **Few caps.** Six a season at most makes "great" slow to earn. The targets must suit the calendar.
7. **Chores.** Fourteen training choices and frequent talks can turn into clicking. Repeat-last and quiet rounds are essential.
8. **It splits attention.** A second career mode means every later career change has two screens to suit and test.

## 14. Checks

| Check | Result |
| --- | --- |
| Code read for the claims above | Done on `docs/owner-requests-26-december` |
| Calculations marked [Calculated] | Script in a scratch folder, not committed; 20,000 trial careers a row; approximates how each skill moves |
| Unit tests, browser tests, build, type check, lint, long career runs | NOT RUN |
| Whether the mode is fun, well balanced or within size limits | NOT TESTED |

## 15. Decisions for the owner

1. **When is it built?** Recommended: the no-save match trial at any time it holds up nothing in tasks 1 to 7, and the full mode after the playtest and release. Even the trial is an exception to item 249, and building the full mode sooner replaces items 249 and 254, so both need the owner's word.
2. **Is a new saved format approved for stage 1, at the next free number (V25 today)?** Recommended: yes in principle, with the exact fields brought back after the match trial.
3. **May the user's player have a growth rule of their own, better with good care and worse with poor?** Recommended: yes, and say so in the game. Without it management barely matters.
4. **Does "modify anything" mean two ways to play, Challenge and Free play?** Recommended: yes, with Free play careers marked "Edited" and kept out of the Hall of Fame.
5. **Must clubs treat the player exactly like any other, even if that means weeks out of the side?** Recommended: yes, with the reason always shown.
6. **Can they be capped from any tier, or only from tier 1?** Recommended: any tier, as now. It rewards a brilliant season lower down, and a tier 1 rule would change selection for all nations.
7. **May internationals be simulated in the first version?** Recommended: yes. Playing them comes in stage 3.
8. **How hard should it be?** Recommended: good care earns a cap about half the time, and greatness is rare.
