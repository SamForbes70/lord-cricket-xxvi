# Stage 8C: press conferences, rule proposal for the owner

Read-only design. Code read at `main` `ef1f669` (18 December 2026: stage 8A and the name layer merged, the stage 8B budget record merged) and at the stage 8B branch `origin/step8/traits` `f308693` (draft pull request #318, not merged; item 168 holds it for its soak). Revised on 18 December 2026 from `main` `7758177` after the owner's answers (items 172 and 173); the 8B branch head is still `f308693`, and the code citations were not re-read for the revision. Nothing is built; every number not settled by items 172 and 173 is a proposal (item 127: "Each stage's rule numbers come to the owner before it is built"). Code claims cite `file:line`; claims on the 8B branch say so. Anything unchecked is marked [Inference] or [Unverified]. Stage 8C is the three-tier career only (item 127); the eight-team career is not touched.

## Changes after the owner's answers (items 172, 173)

The owner answered the page's twelve questions on 18 December (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, items 172 and 173, in draft pull request #327 at the time of this revision [Unverified: that record is not yet on `main`]).

- **Item 172 (Q2): after matches only, plus the season target.** The record reads: "Stage 8C conferences come after each of the managed club's 14 tier matches only, plus the season target question in round 1 and the run-in." The pre-match conference is gone: 14 conferences a season instead of 28.
  - The pre-match OUTLOOK question, its STAKES settlement and the reason code `PRESS_STAKES` are removed. Rules V3 now add 12 reason codes, not 13; morale reason codes V3 are 38, not 39.
  - The first question of every conference is the result (WIN or LOSS). The second is drawn from one merged pool: the old post-match topics (STAR, MISFIRE) and the old pre-match ones (TARGET, CAPTAIN, SLUMP, FORM), their conditions read after the match.
  - The season target is asked as the second question of round 1's conference, and in the run-in (after rounds 9 to 13, the same match days as the old "before rounds 10 to 14") when the club is near a target line. This placement is proposed, not decided: Q13.
  - SLUMP's promise now covers the club's next tier match, so SLUMP is not asked after round 14 (Q16).
  - Answers are sent only by the post-match command PRESS. ADVANCE and APPLY carry no press answers; they only make the assistant answer a conference left open.
  - The press record drops its phase field and holds at most 14 conferences: about 1 KB a season, not 2.1 KB.
  - The worker, `TieredPress.js` and `TieredMorale.js` estimates shrink a little; the soak's strategies and counts follow.
- **Item 173 (Q1, Q3 to Q12): accepted as written.** Two questions a conference, three answers each; the points of section 3; caps of 6 a player and 3 a squad a season, broken promises and missed targets uncapped; the computer's eleven unchanged for a promise, with a warning; computer clubs answer by the public rule, replayed not saved; the opponent manager's answers shown for the club's own fixtures; no media or board reputation; the record in the match-day save only; a one-way upgrade from V17 at an opening, chained after 8B; a Home panel and season list in a lazy `TieredPress.js`, with a measured raise in its own budget-only commit for the owner's approval; the soak of section 11.
- **New questions.** The revision raises five rule choices the answers do not cover: Q13 to Q17 in section 13, each with a recommendation. They are not decided here.

**Headline.** After each of the managed club's 14 tier matches a season, the press asks two questions (one when only the result is eligible), each with three answers (items 125, 172, 173). The first is always about the result; the second is drawn from the topics whose conditions hold, and in round 1 it is always the season target. The questions come from public facts only (the fixture, the table, recent results and the public scorecards) and are picked by a seeded hash, `LC_TIERED_PRESS_V1`, never a random stream. An answer acts only through 8A's morale, as extra events on the match day (the hook 8A left for 8C): praise, criticism, backing a player, a promise of a place in the next match, a season target, and a word for the players who are not in the side. Each answer moves a few players by 1 to 4 points, scaled by the 8B traits where it fits (a Fiery player takes criticism harder, an Ambitious one praise, a Loyal one backing), and a season cap keeps press within 6 points a player and 3 points a squad. Leaving a conference unanswered lets the assistant answer it with the computer clubs' rule. Computer clubs hold the same conferences and answer with a pure rule in `packages/ai` that reads only a public-observation view. Nothing reaches the match engine, a rating or a selection term. The answers are saved in a new press record in the match-day save, so a reload or replay gives the same morale; this needs world state V18, reached from V17 (stage 8B) only, by a one-way upgrade at a season opening. A light arithmetic trial (section 9) shows the caps bound a player's season-end morale to about 9 points either way, so a season's press lowers that player's renewal refusal chance by at most about 2 to 4 points, or raises it by at most about 6.

## 1. What exists and what binds 8C

| Area | What is there | Where |
| --- | --- | --- |
| The owner's press decision | "Press: full press conferences, before and after matches, with several answers to choose from, recorded so replays stay the same." Narrowed by item 172 to after matches only, plus the season target | `docs/decisions/OWNER_DECISIONS_2026-12-07.md:384` (item 125); items 172 and 173 (draft pull request #327) |
| Staging | 8A morale, 8B traits, 8C press, then the eight-team port; rule numbers to the owner first | `OWNER_DECISIONS_2026-12-07.md:386` (item 127) |
| The hook 8A left | Extra events `[playerId, points, reason]` on a match day (`TieredMoraleTracker.events`) and at the season end (`extraEvents` of `tieredMoraleSeasonEnd`); "8B and 8C arrive as rules V2 and V3" | `docs/pavilion/step8/STAGE8A_MORALE_DESIGN.md:48`; on the 8B branch `packages/simulation/src/tiered-morale.ts:49-51`, `:315-316`, `:383`, `:421`, `:492` |
| Traits | Five traits at three levels; scale a driver in tenths with `trunc(points * tenths / 10)`, which swallows 1-point events | 8B branch `packages/contracts/src/tiered-traits.ts:1-30`; `docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md` section 2 |
| Reason codes | V2: 26 codes, the last four from 8B | 8B branch `packages/contracts/src/tiered-traits.ts:54` |
| The world state chain | V17 (8B) is V15's fields with morale state V2 and a nullable name layer; its match-day save holds the progress and the opening's hash only | 8B branch `packages/contracts/src/tiered-traits.ts:118-123`, `:128` |
| How the managed club's match is played | On a match day the user picks an eleven and plays, or "Play to the next match day" leaves the club's match to the computer with the eleven it picks | `apps/web/src/tiered/TieredCareerApp.tsx:350`, `:403`; `apps/web/src/tiered/tiered-runtime.ts:403` |
| Commands to the worker | ADVANCE, PREPARE and APPLY (a played match), CAPTAIN, RENEWALS and others | `apps/web/src/tiered/tiered-career.worker.ts:20-55` |
| Public match facts | Batting lines (runs, balls, dismissed) and bowling lines (runs conceded, wickets) in every scorecard | `packages/contracts/src/ledger.ts:9-30` |
| Season shape | 8 clubs a tier, 14 match days, two up and two down, no playoff | `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md:11` |
| Computer decisions | Pure, deterministic, public-observation-only functions in `packages/ai` (for example the T20 tactical captain) | `packages/ai/src/t20-captain.ts:1` |
| Pronouns | New player-facing lines avoid pronouns | item 164, `OWNER_DECISIONS_2026-12-07.md:462` |

**Fixed rules that bind 8C:** no persisted format is widened (`AGENTS.md:51`); the frozen engines, generator, random stream and probability tables are untouched; morale never changes a rating passed to the engine (item 120); other clubs' morale and unrevealed traits stay hidden (items 124, 160); computer clubs read only public facts and their own players (items 54, 122, 160); existing careers move only by a one-way upgrade offered at a season opening (items 135, 161).

**Media or board reputation.** The options paper's option (c) read "Pre- and post-match press with several questions and board reactions" (`docs/pavilion/step8/STEP8_OPTIONS.md:90`). Item 173 (Q8) settles it: no media or board reputation in 8C.

## 2. When press conferences happen

- **Matches.** One **post-match** conference after each tier fixture of the managed club, after that day's matches: 14 a season (item 172). Internationals have none (the user does not manage a nation). There is no pre-match conference.
- **When the user meets them.** The conference shows on Home after the day is played. Its answers are saved at once by a new command, **PRESS**, as a new revision of the match-day save (as CAPTAIN and RENEWALS save choices today). ADVANCE and APPLY carry no press answers.
- **Unanswered.** A conference the user leaves is answered by the assistant (section 6) when the next match day is played (ADVANCE or APPLY) or the season is closed, and recorded as the assistant's (item 110's pattern: skip means the computer's rule). Nothing is ever left blank in the record. The events count on the day of the match the conference follows, whoever answers and whenever (section 3.3), so answering late changes nothing.
- **The season target.** No separate conference. Round 1's conference asks the target as its second question; in the run-in the target is one of the drawn second questions when the club is near a target line (3.1). Where the round 1 question sits is Q13.
- **A no-result match.** No result question; the conference has only the drawn question when one is eligible, otherwise none is held (Q14). [Inference] This matters more once step 9B's whole-fixture wash-outs (item 171, a flat 5%) are built: about 0.7 of the club's 14 fixtures a season.
- **Season end.** Round 14's conference is answered before "Close the season" (by the assistant if left). A season preview and review conference are not part of 8C (item 172).
- **Computer clubs** hold the same conferences after their own fixtures, answered by the rule of section 6 (item 173, Q6).

## 3. What the user is asked and the answers

Each conference has **two questions** (item 173, Q1), each with **three answers**, A, B and C. The first is fixed: the result. The second is drawn from the eligible topics (3.1). A conference has one question when no second topic is eligible. Question and answer words come in two wordings each, chosen by the same hash, display only.

### 3.1 Topics

Facts are the managed club's own, from public records, read **after the day's matches**: the tier table after the match, its tier results this season including this match, and the public scorecards of its tier matches. A player's **form score** over a span is runs plus 20 per wicket, from the scorecards. "Squad" means the club's squad on that match day.

| Slot | Topic | When it is eligible | Subject |
| --- | --- | --- | --- |
| 1 | WIN or LOSS | The match was won or lost. No first question after a no result (Q14) | The result |
| 2 | TARGET | Round 1: always, and the only slot-2 topic (Q13). Rounds 9 to 13: when the club is within 4 points of a target line in the table after the match (tier 1 top place; tiers 2 and 3 second place; tiers 1 and 2 sixth place, for survival) | The season target: title, promotion or survival (which one: Q17) |
| 2 | CAPTAIN | Rounds 2 to 14: 2 or more tier losses in a row, this match included | The club captain |
| 2 | SLUMP | Rounds 2 to 13: a player picked in 2 or more of the club's last 3 tier matches (this one included) with a form score of 15 or less over them, and not injured or away with the national side after the day | The lowest form score; ties by more matches, then lowest player id |
| 2 | FORM | Rounds 2 to 14: a player with a form score of 90 or more over the last 3 tier matches, this one included | The highest form score; ties by lowest player id |
| 2 | STAR | A player of the club with a match form score of 40 or more | The highest match form score; ties by lowest player id |
| 2 | MISFIRE | The match was lost and a player of the club was out for 2 or fewer, or conceded 36 or more runs without a wicket | The most runs conceded, then the fewest runs, then lowest player id |

When more than one slot-2 topic is eligible, the draw (section 5) picks one with equal weights, in the table's order (Q15). When none is, the conference has one question.

Changes from the first version, by item 172: OUTLOOK is gone; TARGET, CAPTAIN, SLUMP and FORM moved from the pre-match conference of round r + 1 to the post-match conference of round r, so their windows shift back one round (TARGET's run-in "before rounds 10 to 14" becomes "after rounds 9 to 13"; SLUMP stops at round 13 because its promise needs a next match, Q16). Round 1's second question is always TARGET, so CAPTAIN, SLUMP and FORM start at round 2 as before; CAPTAIN and FORM may now also be asked after round 14, which had no following pre-match conference. Over its first rounds FORM's 3-match span holds fewer matches, as in the first version.

### 3.2 Answers and their morale events

Points are before the trait scale (3.3). "Team" events go to every squad player; "same role, not picked" means squad players of the subject's role who were not in the club's eleven for this match. Every event below counts on the day of the match (3.3) except WORD_BROKEN, which counts on the day of the next tier match, and TARGET_MISSED, at the season end.

| Topic | A | B | C |
| --- | --- | --- | --- |
| WIN | "Credit to every player": team +1 (TEAM_PRAISED) | "Pleased, with more to come": nothing | "The whole squad played a part": every squad player not in the eleven +1 (CHANCE) |
| LOSS | "Backing these players": team +1 (TEAM_PRAISED) | "Not good enough; places are open": each player in the eleven -1 (TEAM_CRITICISED); each squad player not in it +1 (CHANCE) | "Credit to the opposition": nothing |
| TARGET | "The aim is TARGET": team +1 (TARGET_SET); at the season end, if the target is missed, -2 to each squad player (TARGET_MISSED, once a season) | "Take it as it comes": nothing | "No pressure on this group": Ambitious players -2, Content players +1 (MODEST_AIMS) |
| CAPTAIN | "Full backing for NAME": the captain +2 (BACKED) | "The captaincy is always under review": the captain -3 (CRITICISED); if the captain is a Natural leader, every other squad player -1 (CAPTAIN_DOUBTED); each other Natural leader in the squad +1 (CHANCE) | "No comment": nothing |
| SLUMP | "NAME plays the next match": the subject +2 (BACKED); on the day of the club's next tier match, if the subject is available and not in the eleven, -4 (WORD_BROKEN) | "Every place is earned": the subject -3 (CRITICISED); same role, not picked +1 each (CHANCE) | "No comment on selection": nothing |
| FORM | "Ready for higher honours": the subject +3 (PRAISED); the subject's rival at the club, if any, -1 (RIVAL_PRAISED) | "A team effort": team +1 (TEAM_PRAISED) | "Focused on the next match": nothing |
| STAR | "NAME was outstanding": the subject +3 (PRAISED); the rival at the club -1 (RIVAL_PRAISED) | "A team performance": team +1 (TEAM_PRAISED) | "Expected of NAME": nothing |
| MISFIRE | "NAME will come good": the subject +2 (BACKED) | "NAME has to do better": the subject -3 (CRITICISED); same role, not picked +1 each (CHANCE) | "No individual comment": nothing |

The numbers are those item 173 accepted (Q3); only the SLUMP answer A wording and its timing change, because the promise is now made after a match for the next one.

**Why criticism is worth choosing.** 8A's refusal curve is about three times steeper below 50 than above (`max(2, 10 - trunc((m - 50) * 8 / 35))` above, `min(35, 10 + trunc((50 - m) * 25 / 35))` below; `STAGE8A_MORALE.md` section 1). A happy regular who loses 3 points barely changes that player's chance of refusing; unhappy squad players who gain 1 point each lower theirs about three times as much. So moving morale from a settled regular to the bench, for example before a squad player's contract year ends, is a real trade. [Inference: from the curve; section 9 gives the numbers for one player.]

**The promise.** SLUMP's answer A is the only promise. It covers the club's **next tier match** (Q16). It is kept if the subject is in that match's eleven, or unavailable (injured, or away with the national side) on that day. If the user leaves that match to the computer, the computer's eleven may leave the subject out and break it; the next match day's selection room says so beside the play buttons ("A place was promised to NAME in the press"). The computer's eleven is not changed to keep it (item 173, Q5). Because SLUMP is not asked after round 14, no promise is open at the season's close.

### 3.3 Reason codes V3, scales and caps (rules `LC_TIERED_MORALE_RULES_V3`)

Rules V3 is rules V2 (8B) with these events. **12 new reason codes**; morale reason codes V3 are V2's 26 followed by these 12 in this order (codes 27 to 38 when counted from 1) [Unverified: whether V2's list is consumed by index or by name; the order is fixed here so either works]:

| Code | Points | Scaled by (tenths at level 0, 1, 2) | Cap group | Line (no pronouns) |
| --- | --- | --- | --- | --- |
| PRESS_PRAISED | +3 | Ambition 5, 10, 15 (gives +1, +3, +4) | Player | "Praised in the press" |
| PRESS_CRITICISED | -3 | Temperament 15, 10, 5 (Fiery -4, Even-tempered -3, Calm -1) | Player | "Criticised in the press" |
| PRESS_BACKED | +2 | Loyalty 5, 10, 15 (+1, +2, +3) | Player | "Backed in the press" |
| PRESS_WORD_BROKEN | -4 | Temperament 15, 10, 5 (-6, -4, -2) | None | "A promised place was not given" |
| PRESS_CHANCE | +1 | none | Player | "Told places are open" |
| PRESS_RIVAL_PRAISED | -1 | none | Player | "Rival praised in the press" |
| PRESS_MODEST_AIMS | -2 or +1 | none (Ambitious -2, Content +1, Keen 0) | Player | "The club's modest aims" |
| PRESS_TEAM_PRAISED | +1 | none | Squad | "The side praised in the press" |
| PRESS_TEAM_CRITICISED | -1 | none | Squad | "The side criticised in the press" |
| PRESS_TARGET_SET | +1 | none | Squad | "Season target set in the press" |
| PRESS_CAPTAIN_DOUBTED | -1 | none | Squad | "Captain questioned in the press" |
| PRESS_TARGET_MISSED | -2 | Ambition 5, 10, 15 (-1, -2, -3) | None (once a season) | "Season target missed" |

Removed by item 172: `PRESS_STAKES` ("Pre-match talk and the result"), which existed only to settle the pre-match OUTLOOK answer. No other code depended on the pre-match conference: TARGET_SET, MODEST_AIMS and TARGET_MISSED stay with the target question, CAPTAIN_DOUBTED with CAPTAIN, WORD_BROKEN with SLUMP. Since nothing of 8C is built, the version labels (`LC_TIERED_MORALE_RULES_V3`, reason codes V3, morale state V3) keep their names; they are defined once, at the build, with the 12 codes.

- **Sociability.** A Private player gets no Squad-group event (the side's praise and criticism, the target and the captain's doubt pass a Private player by); Easy-going and Sociable players get them as written. 1-point events cannot be scaled in tenths (8B design section 2), so sociability acts by this exemption.
- **Leadership.** A Natural leader captain who is questioned unsettles the squad (CAPTAIN_DOUBTED), and the squad's other Natural leaders are told a chance may come.
- **Caps a season** (item 173, Q4). The Player group's running total for each player stays within -6 and +6; the Squad group's within -3 and +3. An event that would pass a cap is cut to the cap (as 8A's "at most +4" for friends). WORD_BROKEN and TARGET_MISSED are not capped: they are the price of a promise or a target. [Inference] With 14 conferences instead of 28 the caps bind less often: a club now meets at most 14 slot-1 questions and 14 slot-2 questions a season, and the Squad group's +3 is still reachable in three conferences.
- **Order on a match day.** (1) The club matches with their result, playing time and drift (8A, 8B). (2) The day's promise resolutions: WORD_BROKEN for each promise made at the managed club's previous conference, by the eleven just played. (3) Post-match events of every club with a tier match that day, by team id, question by question: computer clubs' by the rule of section 6, the managed club's from the record (the user's or the assistant's answers). Press events take no drift of their own (as `TieredMoraleTracker.events`); the next match's drift applies to them as to any morale.
- **The managed club's late answer.** The managed club's step (3) events are known only once PRESS is sent or the assistant answers at the next ADVANCE or APPLY. The morale replay of day r reads the record for day r, so the events land in step (3) of day r whenever they were chosen, and day r + 1 starts from the same morale either way. Between playing day r and answering, Home shows morale without the managed club's press events for that day [Inference: the simplest honest display; the panel says the answers are still open].
- **The season end.** TARGET_MISSED after "Wants to play at a higher level" and before friendships sour, so it counts in this season's refusal chance. A target is missed when: title, not tier 1 champion; promotion, not promoted; survival, relegated. Which target counts when more than one was set in a season is Q17.
- **Reason lines** are 8A's: the driver with the largest total is the player's main reason, so a press line shows when press moved the player most ("Criticised in the press (-4)").

## 4. Morale interaction in numbers

A season's press can move one player by at most 6 points from the Player group and 3 from the Squad group, plus any WORD_BROKEN and TARGET_MISSED. Because the match drift is `trunc((m - 50) / divisor)` with divisors 22, 16 and 11 (8B), it is zero while a player is within 10 to 21 points of 50, so a press point mostly lasts to the season end (section 9). The off-season then keeps three quarters (item 128). Selection points `trunc((m - 50) / 20)` (item 134) change only when press pushes a player across a multiple of 20 from 50 [Inference: rare with a cap of 9]. Item 172 changes none of these bounds; it halves how often a player can be reached.

## 5. Seeded draws (`LC_TIERED_PRESS_V1`)

Every draw is the first 8 hex digits of SHA-256 over canonical bytes, as `LC_TIERED_BOND_V1` and `LC_TIERED_TRAIT_V1` are (8B branch `tiered-morale.ts:139`), never a random stream:

- **Topic** (slot 2, when more than one is eligible): `["LC_TIERED_PRESS_V1", baseSeed, season, fixtureId, teamId, slot, "TOPIC"]` mod the number eligible, in the table's order.
- **Wording** (display only): the same with `"WORDING"`, mod 2.
- **The assistant's and computer clubs' answer draw**: the same with `"ANSWER"`, mod 100, given to the rule of section 6 as a number.

The phase element of the first version's keys is dropped: every conference is post-match. Nothing has been built with the old keys, so the draw keeps its name.

The draw depends on the season and the fixture, not on any answer, so a reload, a replay or a different answer elsewhere never changes a question. A name layer career asks the same questions as a fictional career on the same seed, with the layer's names.

## 6. Computer clubs and the assistant (public information only)

**Rule `LC_TIERED_PRESS_OFFICER_V1`** in a new file `packages/ai/src/tiered-press.ts`: a pure function `adviseTieredPressV1(view): "A" | "B" | "C"` over a public-observation view `TieredPressPublicViewV1`:

`{ topic, roundNumber, tierNumber, clubPlace, lastResults: ("W" | "L" | "N")[] (at most 5, this match included), matchResult: "W" | "L" | "N", inTargetPlaces: boolean | null, draw: 0 to 99 }`

The first version's `phase` and `opponentPlace` fields are dropped: every conference is post-match, and only OUTLOOK read the opponent's place. The view holds no player id, rating, morale, trait or bond, not even the club's own; the subject is named by the simulation's topic step, which reads only the public scorecards. The rule:

| Topic | Answer |
| --- | --- |
| TARGET | Round 1: B. Run-in: A if in the target places after the match, else B. Never C |
| CAPTAIN | A |
| SLUMP | C if draw below 60, else B. Never A, so a computer club never makes a promise its selection rule might break |
| FORM, STAR | A if draw below 50 (FORM) or 60 (STAR), else B |
| WIN | A if draw below 50, else C |
| LOSS | B if 3 or more tier losses in a row and draw below 50; otherwise A if draw below 60, else C |
| MISFIRE | A if draw below 50, else C |

The simulation applies the chosen answer's events to that club's players by rules V3 (traits included): applying a rule to a club's own players is not a decision that reads hidden values, as for 8B's captain rule. Computer answers are not saved: they are worked out again from the public facts and the seed when a season is replayed (item 173, Q6). **The assistant** is the same rule for the managed club, and its answers are saved with source "assistant" so the record is complete.

[Inference: from the rule] The first version argued that OUTLOOK, answered A by strong clubs and C by weak ones, would ease the champion loop of item 153 slightly. With OUTLOOK gone, that lever is gone. The remaining rule is driven by the result: a winning club's WIN answer gives team +1 or bench +1 about evenly; a losing club's LOSS answer gives team +1 about 60% of the time, and a run of losses sometimes moves morale from the eleven to the bench. Both reach the Squad cap of +3 within a few conferences. Press should now be close to neutral for the champion loop; the soak measures it (section 11), it does not tune it.

## 7. What the user sees (lazy chunk `TieredPress.js`)

- **Home, after a match day with the club's fixture:** a "Press conference" panel: "After round 7 on 2027-03-14: won against CLUB." then each question as a fieldset with three radio answers, "Save answers" and "Let the assistant answer". After saving, the lines it produced for the club's players ("NAME: Criticised in the press (-4)"; "Squad: the side praised in the press (+1)"). While the conference is open, the panel says that the assistant answers it if the next match day is played first.
- **Selection room:** no press questions. Only the promise warning beside the play buttons when a promise is open for this match ("A place was promised to NAME in the press").
- **This season's press:** a list in the same chunk of every conference this season: the questions, the answers, who answered (the user or the assistant) and the lines produced.
- **Squad and player page:** the new reason lines in `TieredMorale.js` (12 lines).
- **Other clubs:** the opponent manager's answers to the same fixture's conference shown as one public line each ("CLUB's manager: NAME was outstanding."), with no morale effect shown (item 173, Q7).
- **Hidden information:** the views carry no other club's morale, trait, bond or press points; a computer club's answer appears only as its public words. The leak tests of 8A and 8B are extended to every press reply.
- **Accessibility:** native radio groups with legends, focus moved to the panel heading after saving, as the renewal screen does.

The first version kept pre-match picks in `sessionStorage` until the play command sent them; with PRESS saving at once, nothing is kept in the browser.

All new words avoid pronouns (item 164), including in the opponent lines; the draft lines in sections 3.2 and 3.3 are the proposal and use "NAME", "CLUB" and "TARGET" placeholders only.

## 8. Save versions and existing careers

### 8.1 What is new (nothing existing is widened)

| New version | Why |
| --- | --- |
| Press record V1 `LC_TIERED_PRESS_RECORD_V1` (core and sealed) | One season's conferences of the managed club in play order: `[fixtureId, [[topic, subjectId or null, answer (0 to 2), source (0 user, 1 assistant)], ...]]`, at most 14, sealed with its hash. About 68 bytes a conference, about 1.0 KB a season of JSON [Inference: from the first version's sample record of about 70 bytes a conference, less the phase field] |
| Morale state V3 `LC_TIERED_MORALE_STATE_V3`, rules `LC_TIERED_MORALE_RULES_V3`, reason codes V3 (38 codes) | Morale state V2's fields with reason codes V3, so an opening can carry a press reason as a player's main reason |
| World state V18 `LC_PERSISTENT_WORLD_STATE_V18_PRESS` | V17's fields with morale state V3 (and the name layer as in V17) |
| Match-day V18 `LC_PERSISTENT_WORLD_STATE_V18_PRESS_MATCH_DAY` (core, stored, in memory) | V17's match-day fields plus `press`: the season's press record. The progress version is unchanged |
| Stored opening V9 and export V19 `LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18` | The opening row and the export of a V18 save |
| Draw `LC_TIERED_PRESS_V1`, computer rule `LC_TIERED_PRESS_OFFICER_V1` | Sections 5 and 6 |

The record lives only in the match-day save (item 173, Q9): at the season's close its events are already in the morale the rollover carries, and the next opening starts a new record.

**Checks on every load and import of a V18 save** (new error codes): the record's hash (`PRESS_HASH_MISMATCH`); its season (`PRESS_SEASON`); one conference for each played fixture of the managed club whose topic step gives at least one question, in play order, except that the latest played fixture's conference may still be open and absent (`PRESS_ORDER`); each conference's topics and subjects equal to what the topic step gives from the progress and the seed (`PRESS_TOPIC`); answers 0 to 2 and the source a known value (`PRESS_ANSWER`). A record with an entry for a fixture not yet played, or two entries for one fixture, fails `PRESS_ORDER`. The morale replay of the match day then reads the record. Earlier versions load and validate as before. About 10 to 12 new JSON schemas [Inference: 8B added 17 with a renewal record], so the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` move.

### 8.2 Upgrades (item 135 and 161 pattern; item 173, Q10)

- **New careers** start as V18, with or without the name layer. No new career starts as V17.
- **A V17 career** at a season opening is offered on Home: "Add press conferences. After each of the club's tier matches the press asks one or two questions, and the answers move players' morale a little. Morale, traits, captains, friends and rivals are unchanged. This cannot be undone." with the button "Add press conferences". `migrateTieredWorldStateV17ToV18` changes the morale state's version labels to V3 and keeps every value and the revision; it refuses once the season has started (`MIGRATION_NOT_AT_SEASON_OPENING`). Same bytes twice; the V17 state never changes.
- **A V15 or V16 career** first takes 8B's upgrade at the same opening, then this one; a V14 career takes 8A, 8B and then 8C.
- 8C depends on 8B's V17, which item 168 holds until its soak is checked. 8C is built only on a `main` that has 8B merged.

## 9. Light trial (arithmetic only, scratch)

A short Python script (not committed) applied 8A's match rule, `m = clamp(m + result - trunc((m - 50) / divisor))`, to one regular who plays every match, from 50, over 14 matches, with press events added without drift as the tracker's `events` does, and read the season-end morale and the 8A refusal percent (loyalty Steady). No game code was run; the machine's long soak was not disturbed. The trial was run for the first version and **not re-run** for this revision: none of its rows used OUTLOOK or STAKES, and moving an event from before the match on day r + 1 to after the match on day r changes no row [Inference: in both orders the event is added after day r's drift and before day r + 1's drift]. Two row labels are reworded to the post-match timing.

| Season-end morale (refusal chance) | 7 wins, 7 losses | 10 wins | 4 wins |
| --- | --- | --- | --- |
| No press | 50 (10%) | 56 (9%) | 44 (14%) |
| Praised twice (+3, +3, Keen), after rounds 1 and 2 | 56 (9%) | 62 (8%); Calm 60 (8%) | 50 (10%) |
| Praised twice, after rounds 13 and 14 | 56 (9%) | 62 (8%) | 50 (10%) |
| Criticised twice (Even-tempered -3, -3, or Fiery -4 then -2 at the cap) | 44 (14%) | 50 (10%) | 38 (18%) |
| Side praised three times (+1 each, the Squad cap) | 53 (10%) | 59 (8%) | 47 (12%) |
| Promise made after round 13, broken in round 14 (Even-tempered -4; Fiery -6) | 46 (12%); 44 (14%) | 52 (10%); 50 (10%) | 40 (17%); 38 (18%) |
| Most a season can give (Player +6, Squad +3) | 59 (8%) | 65 (7%) | 53 (10%) |

**What it shows.** (1) Within about 10 points of 50 the drift does nothing, so early and late press count almost the same: praise after rounds 1 and 2 still shows at the season end (only a Calm player, divisor 11, loses 2 of it). (2) The caps hold a player within about 9 points a season: from 50 or 44, the most praise lowers the refusal chance by 2 or 4 points, and the most criticism raises it by about 6 (from 50 to 41, 16%; from 44 to 35, 20%). (3) Criticism costs more than praise gives, because the curve is steeper below 50: two criticisms of a 7 and 7 player add 4 points to the refusal chance; two praises take off 1. This is why criticism comes with CHANCE points for the bench (3.2). NOT RUN: any real season, any computer club, any squad-wide effect, the traits other than temperament and ambition in these rows, and any re-run for this revision.

## 10. Budgets

**Bundle (item 92).** After 8B the limits are those of item 167 (`OWNER_DECISIONS_2026-12-07.md:475`): worker 616,000 raw and 186,200 gzip against 615,939 and 186,121 measured, so 61 and 79 bytes left. If 8B changes before it merges (item 168), these move with it. [Inference, from 8A's growth of 28,463 raw and 9,843 gzip and 8B's of about 16,250 raw and 5,560 gzip, less the pre-match path]:

| File | Estimate |
| --- | --- |
| `tiered-career.worker.js` | +9 to 15 KB raw, +3 to 5 KB gzip (topic step, events and caps, the record and its checks, the PRESS command, V18 load, save and upgrade, the `packages/ai` rule). The first version's +10 to 16 KB less OUTLOOK, STAKES, the phase field and the pre-match answer path in ADVANCE and APPLY |
| `TieredPress.js` (new lazy chunk) | 4 to 7 KB raw, 1.7 to 2.7 KB gzip (the question and answer words, two wordings each, one panel and the season list) |
| `TieredCareerApp.js` | +0.3 to 0.7 KB raw, +0.1 to 0.3 KB gzip (the lazy import, the panel slot, the promise warning, the upgrade offer) |
| `TieredMorale.js` | +0.35 to 0.65 KB raw (12 reason lines) |
| `tiered-portable.js` | +0.1 to 0.2 KB raw (the V19 row) |
| Totals | One more script file and one more precache file [Inference: as 8A's chunk added one of each] |

The words live in the lazy chunk, not the worker: the worker sends topic, wording and answer codes with the public facts. A measured raise is certain; the build brings it in its own commit touching only `docs/BUNDLE_BUDGETS.json`, for the owner's approval (item 173, Q11), as 8A and 8B did.

**Import memory (items 44, 68 and 83; 768 MiB).** The press record is about 1 KB in a match-day save and nothing at an opening; morale state V3 is the same size as V2. [Inference] The 21-season import peak should not move measurably; the build re-measures it with `scripts/step5/tiered-proof-browser-import.ts` on an export V19 made by an upgrade script, as 8B did (the latest measured peak is 629 MiB, item 167).

**Run time.** [Inference] The topic step reads at most the last 3 completions of 24 clubs a match day and the rule is a table lookup; with one conference a fixture instead of two, well under the day advance's cost.

## 11. Soak plan for the build (item 173, Q12)

`scripts/step8/stage8a-morale-soak.ts` (or 8B's `scripts/step8/stage8b-traits-soak.ts`, on the 8B branch only until it merges) gains `--version 18` and `--press assistant | praise | critic | promise-break`. The managed club's answers in the soak come from the named strategy; computer clubs use their rule. Strategies after item 172: `praise` answers A to WIN, LOSS, STAR, FORM, MISFIRE and CAPTAIN and A to TARGET; `critic` answers B to LOSS, SLUMP, CAPTAIN and MISFIRE and the assistant's choice elsewhere; `promise-break` answers A to every SLUMP and plays the next match with the computer's eleven minus the subject when the subject is available. Reported per season:

- Item 153: the tier 1 champion's and the tier 1 bottom four's refusals, team-05's share of tier 1 titles (item 176), most titles by one club, repeat and distinct champions, the longest run (items 84 and 165's measures).
- Refusals at every club and at the managed club; renewals, auction lots and lots sold; squad sizes (18 to 22) and clubs below the floor.
- Morale at season ends (mean, 10th and 90th percentiles, extremes, bands); conferences a season (14 at most for any club; fewer only after a no result); press events a season by code (12 codes); Player and Squad caps held for every player; promises made, kept, excused and broken; targets set and missed; one-question conferences.
- Every season closed twice from the same decisions, the two openings byte-identical; every match-day save reloaded and replayed to the same morale as the straight run (the record is the only new input); and, for the managed club, one season where every conference is answered at the next ADVANCE instead of by PRESS, giving byte-identical openings (the late-answer rule of 3.3).

Runs: six seeds of 20 seasons as V18 with the assistant, against the same seeds as V17 (8B's soak runs, rerun if `main` has moved); two seeds of 10 seasons for each of the three user strategies, with the proposed acceptance that the managed club's season-end mean morale stays within 5 points of the assistant's run; the V17 to V18 upgrade at season 3, twice, old state unchanged; the V15 career through 8B and 8C at one opening; one name layer career of 5 seasons. At most three soaks at once on the 4-core container. [Inference] With half the conferences, each soak season should take a little less time than the first version's estimate.

**Tests the build adds.** `tests/unit/tiered-press.test.ts`: each topic's condition at its edges, including the round windows (TARGET only in round 1 and after rounds 9 to 13, SLUMP never after round 14); a no-result match giving one question or none; each answer's events, scales and the exemption for Private players; both caps; the promise kept, broken and excused by unavailability at the next match; target met and missed by tier; the draw's spread over 10,000 draws; the computer rule reads only its view (a type-level and a runtime check that the view has no player field); a computer club never answers SLUMP with A; an answer sent by PRESS and the same answer given by the assistant at the next ADVANCE giving the same morale; the V17 to V18 upgrade the same twice; a V18 save with a changed answer or topic refused; a record with a conference for an unplayed fixture refused; export V19 imported byte-stable; views carry no other club's press points. Engine checks to show nothing moved: `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine`, and the V15 and V17 season pins. Browser spec `tests/ui/tiered-career-stage8c-press.spec.ts` in Chromium and Firefox: play a match, answer its conference with SLUMP's promise if offered (or a fixed seed where it is), reload, see the same lines; see the promise warning in the next selection room; leave one conference to the assistant by playing on.

## 12. Risks

- **8B not merged.** 8C stacks on V17. If 8B's soak (item 168) leads to changes, 8C's rules V3 follow V2 as merged.
- **Press fatigue.** Item 172 halves the load to 14 conferences a season; the assistant button and playing on remain the way out.
- **The late answer.** The managed club's events for day r may be chosen after day r is shown. The record, not the time of answering, must fix where they land (3.3); a test and a soak row check it.
- **Champion loop (item 153).** Section 6 now expects press to be close to neutral; the soak reports it, not tunes it (item 165's practice).
- **Hidden information.** Subjects are only the club's own players; computer answers show as words only; leak tests on every reply.
- **Budgets.** The worker has 61 bytes left after 8B; a raise is certain.
- **Pronouns and the name layer.** Every new line uses names or no person at all (item 164).
- **Replays.** The morale of a match day now depends on a saved record as well as the completions; a missing or edited record must refuse to load, never fall back silently.
- **Step 9B wash-outs.** If 9B lands first, no-result fixtures become regular; Q14's rule must be in the first build, and the soak should count one-question conferences.

## 13. Owner questions

### 13.1 Answered (items 172 and 173)

| Question | Answer |
| --- | --- |
| Q1 Questions a conference | Two, three answers each (item 173) |
| Q2 Which events | After each of the managed club's 14 tier matches, plus the season target in round 1 and the run-in; no pre-match conference (item 172, "After matches + target"; differs from the page's recommendation) |
| Q3 The answers and their numbers | As written (item 173) |
| Q4 Caps a season | 6 a player, 3 a squad; broken promises and missed targets uncapped (item 173) |
| Q5 A promise when the match is left to the computer | The computer's eleven is unchanged; the page warns (item 173) |
| Q6 Computer clubs | Same conferences, public rule in `packages/ai`, answers replayed not saved (item 173) |
| Q7 Other clubs' answers on screen | The opponent manager's answers for the club's own fixtures (item 173) |
| Q8 Media or board reputation | None in 8C (item 173) |
| Q9 What is saved | The press record in the match-day save only (item 173) |
| Q10 Existing careers | One-way upgrade from V17 at an opening, chained after 8B (item 173) |
| Q11 Screens and the budget raise | Home panel and season list in a lazy `TieredPress.js`; the measured raise in its own budget-only commit for the owner's approval (item 173) |
| Q12 The build's soak | As described in section 11 (item 173) |

### 13.2 New questions from the revision

Each question has a recommended option. **Answered on 18 December (items 177 to 181, on draft pull request 327 when written):** the owner chose the recommended option (a) for all five, Q13 to Q17. The build follows option (a) in each.

**Q13. Where the round 1 season target is asked.** With no pre-match conference, the round 1 target has no pre-match slot. (a) **The second question of round 1's post-match conference is always TARGET; the run-in TARGET is a drawn second question after rounds 9 to 13 (Recommended):** no new command, no new record shape, and the run-in falls on the same match days as before; the cost is that the target is set after the first result is known. (b) A one-question target conference at the season opening, before round 1: needs a press entry with no fixture, which the opening does not hold (item 173, Q9 keeps the record in the match-day save), so a new record shape and check. (c) The target question shown with round 1's selection room and sent with that day's ADVANCE or APPLY: brings back a pre-match send path for one question, which item 172 removed.

**Q14. A conference after a no-result match.** The result question has nothing to ask about. (a) **No result question; the conference has the drawn second question when one is eligible, otherwise no conference; round 1 still asks TARGET as its only question (Recommended):** no new words, and no conference for nothing. (b) A fixed NO_RESULT question with three answers (a new topic, new words and possibly a new reason code). (c) No conference at all after a no result, and a round 1 no result moves the target question to round 2's conference.

**Q15. The merged pool of second questions.** The first version drew pre-match and post-match second questions from separate pools; now there is one. (a) **One pool with equal weights: TARGET (run-in), CAPTAIN, SLUMP, FORM, STAR and MISFIRE, each condition read after the match (Recommended):** the simplest rule, and every topic the owner accepted stays reachable. [Inference] Praise topics (FORM and STAR) may come up more often than before, since a strong match can make both eligible; the soak reports topic counts. (b) STAR and MISFIRE first; the others only when neither holds (keeps the match itself in focus, but CAPTAIN, SLUMP and FORM become rare after wins). (c) As (a) without FORM, which overlaps STAR.

**Q16. What SLUMP's promise covers.** (a) **The club's next tier match; SLUMP is not asked after round 14, so no promise crosses a season's close (Recommended):** the nearest equivalent of "NAME plays today". (b) The next two tier matches, with one WORD_BROKEN at most (a longer promise, harder to keep; SLUMP stops after round 12). (c) As (a), but SLUMP after round 14 is still asked with the promise answer replaced by a plain backing (more words for one round).

**Q17. Which season target counts, and when it is first named.** The first version did not say which target round 1 names, or which counts if the run-in names another. (a) **Round 1 names the tier's usual aim (tier 1 the title, tiers 2 and 3 promotion); the run-in names the nearest target line within 4 points (the higher aim on a tie); TARGET_MISSED judges the last target answered with A, once a season (Recommended):** one target at a time, the latest word standing. (b) Round 1 names survival for tier 1 and 2 clubs in the bottom half of last season's table, the usual aim otherwise; the rest as (a). (c) Every target answered with A is judged, each with its own TARGET_MISSED (uncapped, so up to -4 or more a player in a season).
