# Stage 8C: press conferences, rule proposal for the owner

Read-only design. Code read at `main` `ef1f669` (18 December 2026: stage 8A and the name layer merged, the stage 8B budget record merged) and at the stage 8B branch `origin/step8/traits` `f308693` (draft pull request #318, not merged; item 168 holds it for its soak). Nothing is built or decided; every number is a proposal (item 127: "Each stage's rule numbers come to the owner before it is built"). Code claims cite `file:line`; claims on the 8B branch say so. Anything unchecked is marked [Inference] or [Unverified]. Stage 8C is the three-tier career only (item 127); the eight-team career is not touched.

**Headline.** Before and after each of the managed club's 14 tier matches a season, the press asks one or two questions, each with three answers (item 125). The questions come from public facts only (the fixture, the table, recent results and the public scorecards) and are picked by a seeded hash, `LC_TIERED_PRESS_V1`, never a random stream. An answer acts only through 8A's morale, as extra events on the match day (the hook 8A left for 8C): praise, criticism, backing a player, a promise of a place, talk about the result, a season target, and a word for the players who are not in the side. Each answer moves a few players by 1 to 4 points, scaled by the 8B traits where it fits (a Fiery player takes criticism harder, an Ambitious one praise, a Loyal one backing), and a season cap keeps press within 6 points a player and 3 points a squad. Leaving a conference unanswered lets the assistant answer it with the computer clubs' rule. Computer clubs hold the same conferences and answer with a pure rule in `packages/ai` that reads only a public-observation view. Nothing reaches the match engine, a rating or a selection term. The answers are saved in a new press record in the match-day save, so a reload or replay gives the same morale; this needs world state V18, reached from V17 (stage 8B) only, by a one-way upgrade at a season opening. A light arithmetic trial (section 9) shows the caps bound a player's season-end morale to about 9 points either way, so a season's press lowers that player's renewal refusal chance by at most about 2 to 4 points, or raises it by at most about 6.

## 1. What exists and what binds 8C

| Area | What is there | Where |
| --- | --- | --- |
| The owner's press decision | "Press: full press conferences, before and after matches, with several answers to choose from, recorded so replays stay the same." | `docs/decisions/OWNER_DECISIONS_2026-12-07.md:384` (item 125) |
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

**What item 125 left open.** The options paper's option (c) read "Pre- and post-match press with several questions and board reactions" (`docs/pavilion/step8/STEP8_OPTIONS.md:90`). The recorded choice is "Full press conferences", and item 125's text names no board. [Inference] Whether board reactions were chosen is unclear; this design proposes none and asks (Q8).

## 2. When press conferences happen

- **Matches.** Every tier fixture of the managed club: a **pre-match** conference on the match day before the match, and a **post-match** conference after that day's matches. 14 fixtures a season, so 28 conferences. Internationals have none (the user does not manage a nation).
- **When the user meets them.** The pre-match conference shows on Home with the selection room when the next match day holds the club's fixture; its answers are sent with the command that plays the day (APPLY after a played match, or ADVANCE when the match is left to the computer). The post-match conference shows on Home after the day is played; its answers are saved at once by a new command, PRESS, as a new revision of the match-day save (as CAPTAIN and RENEWALS save choices today).
- **Unanswered.** A conference the user leaves is answered by the assistant (section 6) when the next match day is played or the season is closed, and recorded as the assistant's (item 110's pattern: skip means the computer's rule). Nothing is ever left blank in the record.
- **Season start and end.** No separate conference. The first pre-match conference of a season asks the season target (section 3.1); the last post-match conference is answered before "Close the season". A season preview and a season review conference are a later option (Q2).
- **Computer clubs** hold the same conferences for their own fixtures, answered by the rule of section 6 (Q6).

## 3. What the user is asked and the answers

Each conference has **one or two questions** (Q1), each with **three answers**, A, B and C. The first question of each conference is fixed by the phase; the second is drawn from the topics whose conditions hold (3.3). Question and answer words come in two wordings each, chosen by the same hash, display only.

### 3.1 Topics

Facts are the managed club's own, from public records: the tier table before the match, its tier results this season, and the public scorecards of its tier matches. A player's **form score** over a span is runs plus 20 per wicket, from the scorecards. "Squad" means the club's squad on that match day.

| Phase, slot | Topic | When it is eligible | Subject |
| --- | --- | --- | --- |
| Pre, 1 | OUTLOOK | Always | The opponent (name and table place) |
| Pre, 2 | TARGET | Round 1 always (and only TARGET in round 1); rounds 10 to 14 when the club is within 4 points of a target line (tier 1 top place; tiers 2 and 3 second place; tiers 1 and 2 sixth place, for survival) | The season target: title, promotion or survival |
| Pre, 2 | CAPTAIN | Rounds 2 to 14 after 2 or more tier losses in a row | The club captain |
| Pre, 2 | SLUMP | Rounds 2 to 14: an available player picked in 2 or more of the club's last 3 tier matches with a form score of 15 or less over them | The lowest form score; ties by more matches, then lowest player id |
| Pre, 2 | FORM | Rounds 2 to 14: a player with a form score of 90 or more over the last 3 tier matches | The highest form score; ties by lowest player id |
| Post, 1 | WIN or LOSS | The match was won or lost (no question after a no result) | The result |
| Post, 2 | STAR | A player of the club with a match form score of 40 or more | The highest match form score; ties by lowest player id |
| Post, 2 | MISFIRE | The match was lost and a player of the club was out for 2 or fewer, or conceded 36 or more runs without a wicket | The most runs conceded, then the fewest runs, then lowest player id |

When more than one slot-2 topic is eligible, the draw (section 5) picks one with equal weights. When none is, the conference has one question.

### 3.2 Answers and their morale events

Points are before the trait scale (3.3). "Team" events go to every squad player; "same role, not picked" means squad players of the subject's role who were not in the club's last tier eleven.

| Topic | A | B | C |
| --- | --- | --- | --- |
| OUTLOOK | "Expect to win": after the match, team +1 on a win, -1 on a loss (STAKES) | "One match at a time": nothing | "Play it down": after the match, team -1 on a win, +1 on a loss (STAKES) |
| TARGET | "The aim is TARGET": team +1 now (TARGET_SET); at the season end, if the target is missed, -2 to each squad player (TARGET_MISSED, once a season) | "Take it as it comes": nothing | "No pressure on this group": Ambitious players -2, Content players +1 (MODEST_AIMS) |
| CAPTAIN | "Full backing for NAME": the captain +2 (BACKED) | "The captaincy is always under review": the captain -3 (CRITICISED); if the captain is a Natural leader, every other squad player -1 (CAPTAIN_DOUBTED); each other Natural leader in the squad +1 (CHANCE) | "No comment": nothing |
| SLUMP | "NAME plays today": the subject +2 now (BACKED); after the match, if the subject was available and not in the eleven, -4 (WORD_BROKEN) | "Every place is earned": the subject -3 (CRITICISED); same role, not picked +1 each (CHANCE) | "No comment on selection": nothing |
| FORM | "Ready for higher honours": the subject +3 (PRAISED); the subject's rival at the club, if any, -1 (RIVAL_PRAISED) | "A team effort": team +1 (TEAM_PRAISED) | "Focused on the next match": nothing |
| WIN | "Credit to every player": team +1 (TEAM_PRAISED) | "Pleased, with more to come": nothing | "The whole squad played a part": every squad player not in the eleven +1 (CHANCE) |
| LOSS | "Backing these players": team +1 (TEAM_PRAISED) | "Not good enough; places are open": each player in the eleven -1 (TEAM_CRITICISED); each squad player not in it +1 (CHANCE) | "Credit to the opposition": nothing |
| STAR | "NAME was outstanding": the subject +3 (PRAISED); the rival at the club -1 (RIVAL_PRAISED) | "A team performance": team +1 (TEAM_PRAISED) | "Expected of NAME": nothing |
| MISFIRE | "NAME will come good": the subject +2 (BACKED) | "NAME has to do better": the subject -3 (CRITICISED); same role, not picked +1 each (CHANCE) | "No individual comment": nothing |

**Why criticism is worth choosing.** 8A's refusal curve is about three times steeper below 50 than above (`max(2, 10 - trunc((m - 50) * 8 / 35))` above, `min(35, 10 + trunc((50 - m) * 25 / 35))` below; `STAGE8A_MORALE.md` section 1). A happy regular who loses 3 points barely changes that player's chance of refusing; unhappy squad players who gain 1 point each lower theirs about three times as much. So moving morale from a settled regular to the bench, for example before a squad player's contract year ends, is a real trade. [Inference: from the curve; section 9 gives the numbers for one player.]

**The promise.** SLUMP's answer A is the only promise. It is kept if the subject is in the eleven, or unavailable (injured, or away with the national side) on the day. If the user leaves the match to the computer, the computer's eleven may leave the subject out and break it; the selection room says so beside the play buttons ("A place was promised to NAME in the press"). The computer's eleven is not changed to keep it (Q5).

### 3.3 Reason codes V3, scales and caps (rules `LC_TIERED_MORALE_RULES_V3`)

Rules V3 is rules V2 (8B) with these events. 13 new reason codes; morale reason codes V3 are V2's 26 and these:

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
| PRESS_STAKES | +1 or -1 | none | Squad | "Pre-match talk and the result" |
| PRESS_TARGET_SET | +1 | none | Squad | "Season target set in the press" |
| PRESS_CAPTAIN_DOUBTED | -1 | none | Squad | "Captain questioned in the press" |
| PRESS_TARGET_MISSED | -2 | Ambition 5, 10, 15 (-1, -2, -3) | None (once a season) | "Season target missed" |

- **Sociability.** A Private player gets no Squad-group event (the side's praise, criticism and talk pass a Private player by); Easy-going and Sociable players get them as written. 1-point events cannot be scaled in tenths (8B design section 2), so sociability acts by this exemption.
- **Leadership.** A Natural leader captain who is questioned unsettles the squad (CAPTAIN_DOUBTED), and the squad's other Natural leaders are told a chance may come.
- **Caps a season** (Q4). The Player group's running total for each player stays within -6 and +6; the Squad group's within -3 and +3. An event that would pass a cap is cut to the cap (as 8A's "at most +4" for friends). WORD_BROKEN and TARGET_MISSED are not capped: they are the price of a promise or a target.
- **Order on a match day.** (1) Pre-match events of every club with a tier match that day, by team id, question by question; (2) the club matches with their result, playing time and drift (8A, 8B); (3) the day's resolutions: STAKES by result and WORD_BROKEN by the eleven; (4) post-match events, by team id. Press events take no drift of their own (as `TieredMoraleTracker.events`); the next match's drift applies to them as to any morale.
- **The season end.** TARGET_MISSED after "Wants to play at a higher level" and before friendships sour, so it counts in this season's refusal chance. A target is missed when: title, not tier 1 champion; promotion, not promoted; survival, relegated.
- **Reason lines** are 8A's: the driver with the largest total is the player's main reason, so a press line shows when press moved the player most ("Criticised in the press (-4)").

## 4. Morale interaction in numbers

A season's press can move one player by at most 6 points from the Player group and 3 from the Squad group, plus any WORD_BROKEN and TARGET_MISSED. Because the match drift is `trunc((m - 50) / divisor)` with divisors 22, 16 and 11 (8B), it is zero while a player is within 10 to 21 points of 50, so a press point mostly lasts to the season end (section 9). The off-season then keeps three quarters (item 128). Selection points `trunc((m - 50) / 20)` (item 134) change only when press pushes a player across a multiple of 20 from 50 [Inference: rare with a cap of 9].

## 5. Seeded draws (`LC_TIERED_PRESS_V1`)

Every draw is the first 8 hex digits of SHA-256 over canonical bytes, as `LC_TIERED_BOND_V1` and `LC_TIERED_TRAIT_V1` are (8B branch `tiered-morale.ts:139`), never a random stream:

- **Topic** (slot 2, when more than one is eligible): `["LC_TIERED_PRESS_V1", baseSeed, season, fixtureId, teamId, phase, slot, "TOPIC"]` mod the number eligible, in the table's order.
- **Wording** (display only): the same with `"WORDING"`, mod 2.
- **The assistant's and computer clubs' answer draw**: the same with `"ANSWER"`, mod 100, given to the rule of section 6 as a number.

The draw depends on the season and the fixture, not on any answer, so a reload, a replay or a different answer elsewhere never changes a question. A name layer career asks the same questions as a fictional career on the same seed, with the layer's names.

## 6. Computer clubs and the assistant (public information only)

**Rule `LC_TIERED_PRESS_OFFICER_V1`** in a new file `packages/ai/src/tiered-press.ts`: a pure function `adviseTieredPressV1(view): "A" | "B" | "C"` over a public-observation view `TieredPressPublicViewV1`:

`{ phase, topic, roundNumber, tierNumber, clubPlace, opponentPlace | null, lastResults: ("W" | "L" | "N")[] (at most 5), matchResult: "W" | "L" | "N" | null, inTargetPlaces: boolean | null, draw: 0 to 99 }`

It holds no player id, rating, morale, trait or bond, not even the club's own; the subject is named by the simulation's topic step, which reads only the public scorecards. The rule:

| Topic | Answer |
| --- | --- |
| OUTLOOK | Round 1: B. Otherwise A if the club is 2 or more places above the opponent, C if 2 or more below, else B |
| TARGET | Round 1: B. Run-in: A if in the target places now, else B. Never C |
| CAPTAIN | A |
| SLUMP | C if draw below 60, else B. Never A, so a computer club never makes a promise its selection rule might break |
| FORM, STAR | A if draw below 50 (FORM) or 60 (STAR), else B |
| WIN | A if draw below 50, else C |
| LOSS | B if 3 or more tier losses in a row and draw below 50; otherwise A if draw below 60, else C |
| MISFIRE | A if draw below 50, else C |

The simulation applies the chosen answer's events to that club's players by rules V3 (traits included): applying a rule to a club's own players is not a decision that reads hidden values, as for 8B's captain rule. Computer answers are not saved: they are worked out again from the public facts and the seed when a season is replayed. **The assistant** is the same rule for the managed club, and its answers are saved with source "assistant" so the record is complete.

[Inference: from the rule] Strong clubs tend to answer OUTLOOK with A and weak clubs with C. A gives winners up to +3 a season (the Squad cap); C gives losers up to +3. Because the refusal curve is steeper below 50, the weak clubs' gain lowers their refusals more than the strong clubs' gain lowers theirs, so press would slightly ease the champion loop of item 153 rather than feed it. The soak measures it (section 11).

## 7. What the user sees (lazy chunk `TieredPress.js`)

- **Home, pre-match:** a "Press conference" panel above the selection room: "Round 7 on 2027-03-14: away to CLUB (3rd)." then each question as a fieldset with three radio answers, and "Let the assistant answer". The chosen answers go with "Play match" or "Play to the next match day". Picks made before playing are kept on the page in `sessionStorage` only (a per-viewer convenience; the saved record is the authority).
- **Home, post-match:** the same panel with "Save answers"; after saving, the lines it produced for the club's players ("NAME: Criticised in the press (-4)"; "Squad: the side praised in the press (+1)").
- **This season's press:** a list in the same chunk of every conference this season: the questions, the answers, who answered (the user or the assistant) and the lines produced.
- **Squad and player page:** the new reason lines in `TieredMorale.js` (13 lines).
- **Other clubs:** the opponent manager's answers to the same fixture's conferences shown as one public line each ("CLUB's manager: NAME was outstanding."), with no morale effect shown (Q7).
- **Hidden information:** the views carry no other club's morale, trait, bond or press points; a computer club's answer appears only as its public words. The leak tests of 8A and 8B are extended to every press reply.
- **Accessibility:** native radio groups with legends, focus moved to the panel heading after saving, as the renewal screen does.

All new words avoid pronouns (item 164), including in the opponent lines; the trial's draft lines in sections 3.2 and 3.3 are the proposal and use "NAME", "CLUB" and "TARGET" placeholders only.

## 8. Save versions and existing careers

### 8.1 What is new (nothing existing is widened)

| New version | Why |
| --- | --- |
| Press record V1 `LC_TIERED_PRESS_RECORD_V1` (core and sealed) | One season's conferences of the managed club in play order: `[fixtureId, phase (0 pre, 1 post), [[topic, subjectId or null, answer (0 to 2), source (0 user, 1 assistant)], ...]]`, at most 28, sealed with its hash. About 70 bytes a conference, about 2.1 KB a season of JSON [Inference: from a sample record] |
| Morale state V3 `LC_TIERED_MORALE_STATE_V3`, rules `LC_TIERED_MORALE_RULES_V3`, reason codes V3 | Morale state V2's fields with reason codes V3, so an opening can carry a press reason as a player's main reason |
| World state V18 `LC_PERSISTENT_WORLD_STATE_V18_PRESS` | V17's fields with morale state V3 (and the name layer as in V17) |
| Match-day V18 `LC_PERSISTENT_WORLD_STATE_V18_PRESS_MATCH_DAY` (core, stored, in memory) | V17's match-day fields plus `press`: the season's press record. The progress version is unchanged |
| Stored opening V9 and export V19 `LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18` | The opening row and the export of a V18 save |
| Draw `LC_TIERED_PRESS_V1`, computer rule `LC_TIERED_PRESS_OFFICER_V1` | Sections 5 and 6 |

The record lives only in the match-day save: at the season's close its events are already in the morale the rollover carries, and the next opening starts a new record. Keeping last season's record at the opening (for a later season review) is Q9's option (b).

**Checks on every load and import of a V18 save** (new error codes): the record's hash (`PRESS_HASH_MISMATCH`); its season (`PRESS_SEASON`); one pre and one post conference for each played fixture of the managed club, in play order, plus at most one pending pre-match conference for the next (`PRESS_ORDER`); each conference's topics and subjects equal to what the topic step gives from the progress and the seed (`PRESS_TOPIC`); answers 0 to 2 and the source a known value (`PRESS_ANSWER`). The morale replay of the match day then reads the record. Earlier versions load and validate as before. About 10 to 12 new JSON schemas [Inference: 8B added 17 with a renewal record], so the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` move.

### 8.2 Upgrades (item 135 and 161 pattern)

- **New careers** start as V18, with or without the name layer. No new career starts as V17.
- **A V17 career** at a season opening is offered on Home: "Add press conferences. Before and after each of the club's tier matches the press asks one or two questions, and the answers move players' morale a little. Morale, traits, captains, friends and rivals are unchanged. This cannot be undone." with the button "Add press conferences". `migrateTieredWorldStateV17ToV18` changes the morale state's version labels to V3 and keeps every value and the revision; it refuses once the season has started (`MIGRATION_NOT_AT_SEASON_OPENING`). Same bytes twice; the V17 state never changes.
- **A V15 or V16 career** first takes 8B's upgrade at the same opening, then this one; a V14 career takes 8A, 8B and then 8C (Q10).
- 8C depends on 8B's V17, which item 168 holds until its soak is checked. 8C is built only on a `main` that has 8B merged.

## 9. Light trial (arithmetic only, scratch)

A short Python script (not committed) applied 8A's match rule, `m = clamp(m + result - trunc((m - 50) / divisor))`, to one regular who plays every match, from 50, over 14 matches, with press events added without drift as the tracker's `events` does, and read the season-end morale and the 8A refusal percent (loyalty Steady). No game code was run; the machine's long soak was not disturbed.

| Season-end morale (refusal chance) | 7 wins, 7 losses | 10 wins | 4 wins |
| --- | --- | --- | --- |
| No press | 50 (10%) | 56 (9%) | 44 (14%) |
| Praised twice (+3, +3, Keen), rounds 1 and 2 | 56 (9%) | 62 (8%); Calm 60 (8%) | 50 (10%) |
| Praised twice, rounds 13 and 14 | 56 (9%) | 62 (8%) | 50 (10%) |
| Criticised twice (Even-tempered -3, -3, or Fiery -4 then -2 at the cap) | 44 (14%) | 50 (10%) | 38 (18%) |
| Side praised three times (+1 each, the Squad cap) | 53 (10%) | 59 (8%) | 47 (12%) |
| Promise broken in round 14 (Even-tempered -4; Fiery -6) | 46 (12%); 44 (14%) | 52 (10%); 50 (10%) | 40 (17%); 38 (18%) |
| Most a season can give (Player +6, Squad +3) | 59 (8%) | 65 (7%) | 53 (10%) |

**What it shows.** (1) Within about 10 points of 50 the drift does nothing, so early and late press count almost the same: praise in rounds 1 and 2 still shows at the season end (only a Calm player, divisor 11, loses 2 of it). (2) The caps hold a player within about 9 points a season: from 50 or 44, the most praise lowers the refusal chance by 2 or 4 points, and the most criticism raises it by about 6 (from 50 to 41, 16%; from 44 to 35, 20%). (3) Criticism costs more than praise gives, because the curve is steeper below 50: two criticisms of a 7 and 7 player add 4 points to the refusal chance; two praises take off 1. This is why criticism comes with CHANCE points for the bench (3.2). NOT RUN: any real season, any computer club, any squad-wide effect, the traits other than temperament and ambition in these rows.

## 10. Budgets

**Bundle (item 92).** After 8B the limits are those of item 167 (`OWNER_DECISIONS_2026-12-07.md:475`): worker 616,000 raw and 186,200 gzip against 615,939 and 186,121 measured, so 61 and 79 bytes left. [Inference, from 8A's growth of 28,463 raw and 9,843 gzip and 8B's of about 16,250 raw and 5,560 gzip]:

| File | Estimate |
| --- | --- |
| `tiered-career.worker.js` | +10 to 16 KB raw, +3.5 to 5.5 KB gzip (topic step, events and caps, the record and its checks, V18 load, save and upgrade, the `packages/ai` rule) |
| `TieredPress.js` (new lazy chunk) | 5 to 8 KB raw, 2 to 3 KB gzip (the question and answer words, two wordings each, the panel and the season list) |
| `TieredCareerApp.js` | +0.4 to 0.8 KB raw, +0.15 to 0.3 KB gzip (the lazy import, the panel slot, the upgrade offer) |
| `TieredMorale.js` | +0.4 to 0.7 KB raw (13 reason lines) |
| `tiered-portable.js` | +0.1 to 0.2 KB raw (the V19 row) |
| Totals | One more script file and one more precache file [Inference: as 8A's chunk added one of each] |

The words live in the lazy chunk, not the worker: the worker sends topic, wording and answer codes with the public facts. A measured raise is certain; the build brings it in its own commit touching only `docs/BUNDLE_BUDGETS.json`, as 8A and 8B did (Q11).

**Import memory (items 44, 68 and 83; 768 MiB).** The press record is about 2 KB in a match-day save and nothing at an opening; morale state V3 is the same size as V2. [Inference] The 21-season import peak should not move measurably; the build re-measures it with `scripts/step5/tiered-proof-browser-import.ts` on an export V19 made by an upgrade script, as 8B did (the latest measured peak is 629 MiB, item 167).

**Run time.** [Inference] The topic step reads at most the last 3 completions of 24 clubs a match day and the rule is a table lookup; well under the day advance's cost.

## 11. Soak plan for the build

`scripts/step8/stage8a-morale-soak.ts` (or 8B's `scripts/step8/stage8b-traits-soak.ts`, on the 8B branch only until it merges) gains `--version 18` and `--press assistant | praise | critic | promise-break`. The managed club's answers in the soak come from the named strategy; computer clubs use their rule. Reported per season:

- Item 153: the tier 1 champion's and the tier 1 bottom four's refusals, team-05's share of tier 1 titles, most titles by one club, repeat and distinct champions, the longest run (items 84 and 165's measures).
- Refusals at every club and at the managed club; renewals, auction lots and lots sold; squad sizes (18 to 22) and clubs below the floor.
- Morale at season ends (mean, 10th and 90th percentiles, extremes, bands); press events a season by code; Player and Squad caps held for every player; promises made and broken; targets set and missed.
- Every season closed twice from the same decisions, the two openings byte-identical; and every match-day save reloaded and replayed to the same morale as the straight run (the record is the only new input).

Runs: six seeds of 20 seasons as V18 with the assistant, against the same seeds as V17 (8B's soak runs, rerun if `main` has moved); two seeds of 10 seasons for each of the three user strategies, with the proposed acceptance that the managed club's season-end mean morale stays within 5 points of the assistant's run [proposal, Q12]; the V17 to V18 upgrade at season 3, twice, old state unchanged; the V15 career through 8B and 8C at one opening; one name layer career of 5 seasons. At most three soaks at once on the 4-core container.

**Tests the build adds.** `tests/unit/tiered-press.test.ts`: each topic's condition at its edges; each answer's events, scales and the exemption for Private players; both caps; the promise kept, broken and excused by unavailability; target met and missed by tier; the draw's spread over 10,000 draws; the computer rule reads only its view (a type-level and a runtime check that the view has no player field); a computer club never answers SLUMP with A; the V17 to V18 upgrade the same twice; a V18 save with a changed answer or topic refused; export V19 imported byte-stable; views carry no other club's press points. Engine checks to show nothing moved: `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine`, and the V15 and V17 season pins. Browser spec `tests/ui/tiered-career-stage8c-press.spec.ts` in Chromium and Firefox: answer a pre-match conference, play, answer the post-match one, reload, see the same lines; leave one to the assistant.

## 12. Risks

- **8B not merged.** 8C stacks on V17. If 8B's soak (item 168) leads to changes, 8C's rules V3 follow V2 as merged.
- **Press fatigue.** 28 conferences a season is many clicks. The assistant button and Q1 (one question) are the answers.
- **Champion loop (item 153).** Section 6 argues press eases it slightly; the soak reports it, not tunes it (item 165's practice).
- **Hidden information.** Subjects are only the club's own players; computer answers show as words only; leak tests on every reply.
- **Budgets.** The worker has 61 bytes left after 8B; a raise is certain.
- **Pronouns and the name layer.** Every new line uses names or no person at all (item 164).
- **Replays.** The morale of a match day now depends on a saved record as well as the completions; a missing or edited record must refuse to load, never fall back silently.

## 13. Owner questions

Each question has a recommended option. Nothing below is decided.

**Q1. Questions a conference.** (a) **Two: a fixed first question and one drawn from the eligible topics, three answers each (Recommended):** "full press conferences" (item 125) without a long form every match day. (b) One question a conference. (c) Three a conference (two drawn).

**Q2. Which events.** (a) **Pre and post-match for each of the managed club's 14 tier matches; the season target asked in round 1 and in the run-in (Recommended).** (b) As (a) plus a season preview and a season review conference. (c) Post-match only.

**Q3. The answers and their numbers (section 3).** (a) **Approve as written (Recommended):** praise +3 scaled by ambition, criticism -3 and a broken promise -4 scaled by temperament, backing +2 scaled by loyalty, +1 and -1 team and bench events unscaled, target missed -2 scaled by ambition, Private players exempt from team events. (b) All points halved where they can be (praise and criticism 2, broken promise 3, no team events). (c) As (a) without trait scaling.

**Q4. Caps a season.** (a) **Player group within -6 to +6, Squad group within -3 to +3, a broken promise and a missed target uncapped (Recommended):** the trial bounds a player to about 9 points. (b) Half the caps (3 and 2). (c) No caps.

**Q5. A promise when the match is left to the computer.** (a) **The computer's eleven is unchanged and the promise can break; the selection room warns (Recommended):** no selection policy change. (b) The computer's eleven for the managed club always includes a promised, available player (a new user-eleven policy version, which moves pinned seasons). (c) No promises at all (SLUMP's answer A becomes "Backing NAME" with no condition).

**Q6. Computer clubs.** (a) **They hold the same conferences and answer by the public rule of section 6, in `packages/ai`; their answers are not saved but replayed (Recommended):** item 122's "same rules". (b) Only the managed club has press; computer clubs' morale is as in 8B.

**Q7. Other clubs' answers on screen.** (a) **The opponent manager's answers for the managed club's own fixtures, as public lines with no morale shown (Recommended).** (b) Every club's conferences in the managed club's tier, in "This season's press". (c) None.

**Q8. Media or board reputation.** (a) **None in 8C (Recommended):** item 125 names no board, the game has no board or sacking to give a reputation a consequence, and the morale trade-offs already give every answer a cost. (b) A stored "press standing" that only changes the wording of questions (new opening field). (c) Board confidence with consequences, as its own later stage.

**Q9. What is saved.** (a) **The season's press record in the match-day save only; nothing at an opening (Recommended).** (b) Also keep last season's record at the opening for a later season review (about 2 KB). (c) Keep every season's record in the season history (about 2 KB a season).

**Q10. Existing careers.** (a) **A one-way upgrade offered at a season opening for V17 careers; V15 and V16 take 8B first at the same opening; V14 takes 8A, 8B and 8C (Recommended).** (b) As (a), with one button that takes a V15 or V16 career straight to V18. (c) No upgrade; only new careers get press.

**Q11. Screens and the budget raise.** (a) **Home panel and a season list in a new lazy chunk `TieredPress.js`, reason lines in `TieredMorale.js`, and a measured budget raise in its own budget-only commit (Recommended).** (b) A separate "Press" screen in the career's navigation (more page code in `TieredCareerApp.js`). (c) As (a), but the build first moves the V10 to V14 upgrade paths out of the worker to shrink the raise.

**Q12. The build's soak.** (a) **Six seeds of 20 seasons as V18 with the assistant against V17, two seeds of 10 seasons for each of three user strategies with the managed club's mean morale within 5 points of the assistant's, plus the upgrade and name layer checks (Recommended).** (b) Two seeds of 20 seasons and the strategies on one seed. (c) As (a) and a 10-seed run of tier 1 titles alone.
