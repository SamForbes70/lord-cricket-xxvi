# ADR 053: umpires who can be wrong, and player reviews in T20 matches

## Status

Proposed, 29 December 2026. The contracts, the umpires' numbers, the pass marks, the engine, the computer's review captain, the trial's program and the screens are built on the local branch `feature/umpires-that-err`. New T20 matches with the world's clubs start as V6. The trial was played once and passed every mark it could judge. U10, the frame rate, was measured on the finished screens and passes ([the result](../pavilion/step13/T20_V6_PASS_MARKS.md#the-result)).

It stands on [ADR 052](ADR-052-MOMENTS-THAT-COUNT.md), which was not merged when this was written, and ships only after it merges.

The owner's decisions are items 373 to 379 of [the record](OWNER_DECISIONS_2026-12-07.md). The design is [UMPIRES_AND_REVIEWS_DESIGN.md](../pavilion/step13/UMPIRES_AND_REVIEWS_DESIGN.md), sections 4 to 6.

## Decision

**A new match version beside V5, and nothing older is widened.**

| Part | Version |
| --- | --- |
| Set-up request: V5's, with the three umpires | `LC_T20_SETUP_V6` |
| Match engine and manifest | `LC_T20_MATCH_V6` |
| Match export | `LC_ARCHIVE_V19_T20_REVIEWS` |
| The set-up's umpires entry | `LC_MATCH_UMPIRES_V1` |
| Which three umpires a match has | `LC_UMPIRE_DRAW_V1` |
| How good each umpire is | `LC_UMPIRE_NUMBERS_V1` |
| Everything about appeals that is the same for every umpire | `LC_T20_REVIEW_POLICY_V1`, with its hash in the manifest |
| The zones a ball is judged against | `LC_REVIEW_GEOMETRY_V1` |
| The appeal and the review | `LC_T20_REVIEW_RECORD_V1`, events `APPEAL_DECIDED` and `REVIEW_DECIDED` |
| What a computer captain is told | `LC_T20_REVIEW_NOTE_V1` |
| Model, conditions, moment, tactical captain and journal | As V5 |

A search of every branch in the repository found the ADR number and the three main names used nowhere but in the design. The export's name has an ending because V16 to V18 have one. The shapes are in `packages/contracts/src/t20-review.ts`, an entry of its own so that no page carries them yet, and the numbers in `packages/data/src/umpires/index.ts`.

**The unions stay as they are.** ADR 052 added V5 to `AnyT20MatchSetupRequestSchema` and `AnyT20MatchExecutionManifestSchema`, which changed two older schema files. V6 does not: every older schema file is byte for byte the same. Piece 5 makes new unions for the readers that need V6.

## The umpires

- **The draw** is `umpirePanelFor` in `packages/data/src/umpires/draw.ts`, from the match's name and none of its random numbers. It is the only copy, and the pictures use it too, so the person in the picture is the person in the match. It gives every name the same three umpires as before it moved there.
- **The set-up stores all three,** each with their number and form. The validator works the entry out again and refuses any other, as it does the moment.
- **The umpire at the bowler's end decides** leg before and caught behind. The first of the pair has the even overs of each innings, counting from 0, and the second the odd ones.
- **The number** is clear mistakes in 10,000 close appeals, before any review. The form card says Sharp (up to 12 in 100), Steady (13 to 15) or Bold (16 and over). The player and the computer are given that grade, never the number.
- **The engine never tells the umpire which club is the player's.**

## The engine

`packages/simulation/src/t20-review-match.ts`, on an entry of its own (`@lcxxvi/simulation/t20-review`), so no page or worker carries it yet.

- **V5 plays the match.** The module hands V5's own reducer the match as V5 sees it, sharing one state, and adds the two events and the count of reviews. `t20-match.ts` changed only by exporting two functions it already had.
- **The chain is V6's own,** with V6's manifest in it. V5's engine refuses a V6 session, and the V5 view cannot be saved or replayed as a match.
- **The umpire** is in `t20-review-appeal.ts`. Its draws have the stage name `t20-review-v1`, so no older draw moves. The old review layer (`umpire-reviews.ts`) is unchanged.
- **The places** are drawn to fit the answer, the length and the way the recorded ball moved. From the pitch to the stumps the ball keeps one line. The engine stops if the places give any other answer than the one they were drawn for.
- **The reducer refuses** an appeal without its review, a review without its ball, the wrong umpire, side or count of reviews, and a ball that is not the one decided. Replay uses no random number.
- **The page's filter** is `t20AppealsSeen`, for the worker's side. A right decision or an umpire's call that nobody reviewed comes without its evidence.
- **The delivery inspector** (`inspectT20ReviewDelivery`) puts the umpire's decision on the generator's ball before it checks the record. It does not explain a ball whose evidence the page may not have, because the chances would tell it.
- **The computer's review captain** is `captainReviews` in `packages/ai/src/review-captain.ts` (`LC_T20_REVIEW_CAPTAIN_V1`).

## The commands

`T20CommandV6Schema` is V5's commands and one more: `REVIEW_DECISION`, with the team and yes or no. `T20CommandSchema` is unchanged, so every older match refuses the answer.

- Only the side the decision went against may answer, and only while the match waits. While it waits, no other command is taken.
- `ADVANCE` stops at the appeal, even in the middle of an over. The next `ADVANCE` finishes the over.
- `USER:` is the player, including when the countdown runs out. `AI:` is a computer club.
- **Several overs at once (item 377):** if the player's side is unsure, the program answers no as `SYSTEM` and plays on. The engine takes only "no" from `SYSTEM`. The record therefore shows what the player chose and what was chosen for them.

## What a saved match records

For every close appeal, in this order and with nothing between:

1. **`APPEAL_DECIDED`:** the ball, the kind of appeal, batter, bowler, umpire, the decision, which side may review, how many it has left, and whether its players feel sure.
2. **`REVIEW_DECIDED`:** reviewed or not, the outcome, the evidence, the final decision and the reviews left.
3. **`DELIVERY_RECORDED` and `BALL_RECORDED`,** as in V5, with the ball as finally decided.

If the side has no review left, all are written at once and nobody is asked.

**The evidence** for leg before is the length, three places and three readings. For caught behind it is edge or no edge. The places are whole millimetres for the centre of the ball: where it bounced and where it hit the pad, as distance from the stumps and distance across from the middle stump, and where it would have reached the stumps. Below zero is the off side.

**The places decide.** `readBallPlaces` is the only way a reading is made, and the schema refuses a reading that does not fit its place, or an outcome that does not fit the evidence. The zones are those of the [ICC conditions](https://images.icc-cricket.com/image/upload/prd/yyt7m8uh9c1uehrbvuwb.pdf), appendix D, 3.4.4 to 3.4.6, read again on 29 December 2026:

- Pitching is in line, outside off or outside leg. It has no umpire's call. A full toss has no pitching.
- For the pad and the stumps, the centre inside the zone counts fully, and a ball that only touches it is the umpire's call.
- Every batter in this game plays a stroke, so a pad outside the line is not out on either side.
- No close appeal is placed more than 2.5 m from the stumps, so the ICC's rule about distance (3.4.6.4) never applies.

These checks between fields are in the Zod schemas. The generated JSON schemas hold the shapes and limits only.

**An unreviewed decision has its evidence too,** so the TV can show a wrong one afterwards (item 376). The page is told only when it was wrong.

## The screens

- **What starts as V6:** a quick match, the guided first match, a custom T20 match with the world's clubs, and a match of greats that would have used V5. If the worker cannot load the engine, no match starts and the page says so; it never falls back to V5. Careers, tournaments, scenarios, the rain and review exhibitions and imported rosters are as they were, and so is every older save.
- **The worker** loads the engine on demand (`review-runtime.ts`). The page is given `t20AppealsSeen`, the appeal that waits, the reviews left and each umpire's form. It is never given the hidden evidence, the generator's ball or a number.
- **The page** (`MatchReviews.tsx`) opens the choice from the waiting appeal, so a match closed there asks again. It keeps back the reply that holds the answer until the film is over. The match is saved by then and waits for nobody.
- **The form card** (`UmpiresToday.tsx`) is on the ground picture until the first innings starts, and behind **Reviews left** after that. The umpire upstairs has no grade there, because the cameras decide.
- **Several overs at once** stop only when the player's side is sure. They do not go on by themselves after the answer, as with any other decision.
- **The film starts at the appeal,** not at the ball. The ball itself is shown on the ground once it has been decided.
- **Dot and Barney's lines about reviews** name the umpire or the side, so they are read and not heard: there is no recording of them.

## A match waiting for an answer

The save holds the commands, the events up to `APPEAL_DECIDED`, and a state whose `pending` is that same event. **It holds no place, reading, verdict, edge or final decision, and no fingerprint of one:** with so few possible answers, a fingerprint could be guessed. The generator's trace hash is left out until the delivery is written. The schemas are strict, so none of these can be added, and a test tries each.

When the choice is made, the engine bowls the same ball again from the seed and the same state, and gets the same answer. Closing the game at the prompt changes nothing. The save does hold the seed, as every save does, so this keeps the answer from being shown or read, not from a person who runs the program on it.

## What a computer club sees

A `T20ReviewNote` and nothing else: the kind of appeal, the decision, whether its own players feel sure, reviews and balls left, whether it is batting or bowling, the striker's place in the order, the score, the target and the umpire's form. It names no player, team, match or seed, so nothing can be looked up. The captain is a function of the note alone and uses no random draw. Pass mark U9 swaps the hidden answer and expects the same choice.

## How older builds refuse it

| Given to an older reader | What happens |
| --- | --- |
| A V6 set-up or manifest | The unions do not list it |
| A V6 saved match | `LC_T20_SAVE_SETUP` |
| A V19 export | `ARCHIVE_VERSION_UNSUPPORTED` |
| `REVIEW_DECISION` in an older match | The command list does not have it |
| Either new event in an older match | `LC_T20_UNKNOWN_EVENT` |

`tests/unit/t20-review-contracts.test.ts` checked every row against the code before the screens. This build reads V19, so it refuses a V5 match labelled V19 with `ARCHIVE_VERSION_PINS_MISMATCH` instead. V19 holds V6 matches and no others, with V16's layout and rules, and no other version holds one.

## Consequences

- The scoring kernel, generator, random stream, draw registry, probability tables, and every older engine and saved example are untouched. The new draws will have addresses of their own.
- The numbers in the review policy were tuned on repeats 500 to 549 only, and committed before the result run in [the pass marks](../pavilion/step13/T20_V6_PASS_MARKS.md). They are explained in [T20_V6_FAULTS_AND_QUESTIONS.md](../pavilion/step13/T20_V6_FAULTS_AND_QUESTIONS.md). Once a match can be saved, changing any figure needs a new version.
- What the old layer gets wrong, the test for each, and the open questions are in [T20_V6_FAULTS_AND_QUESTIONS.md](../pavilion/step13/T20_V6_FAULTS_AND_QUESTIONS.md).
- Super overs have no reviews at first.
- Careers, one-day and five-day matches need versions of their own. The career save version goes to the owner first (item 379).
- **Single one-day matches (30 December 2026):** the engine, the export and the page are built. The owner approved starting new matches with it (item 400). See [ODI_V3_BUILD_AND_QUESTIONS.md](../pavilion/step13/ODI_V3_BUILD_AND_QUESTIONS.md).
