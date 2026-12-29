# ADR 053: umpires who can be wrong, and player reviews in T20 matches

## Status

Proposed, 29 December 2026. The contracts, the umpires' numbers and the pass marks are built on the local branch `feature/umpires-that-err`. **There is no engine, no screen and no trial yet,** and no match can be started, saved or exported under these versions.

It stands on [ADR 052](ADR-052-MOMENTS-THAT-COUNT.md), which was not merged when this was written, and starts only after it merges.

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

- **The draw** is the one the pictures already use (`panelFor` in `apps/web/src/scenes/umpire-list.ts`), from the match's name and none of its random numbers. Piece 5 moves it to the data package, so the person in the picture is the person in the match.
- **The set-up stores all three,** each with their number and form. The validator works the entry out again and refuses any other, as it does the moment.
- **The umpire at the bowler's end decides** leg before and caught behind. The first of the pair has the even overs of each innings, counting from 0, and the second the odd ones.
- **The number** is clear mistakes in 10,000 close appeals, before any review. The form card says Sharp (up to 12 in 100), Steady (13 to 15) or Bold (16 and over). The player and the computer are given that grade, never the number.
- **The engine never tells the umpire which club is the player's.**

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

`tests/unit/t20-review-contracts.test.ts` checks every row against today's code. V19 will hold V6 matches and no others, with V16's layout and rules, and no other version will hold one.

## Consequences

- The scoring kernel, generator, random stream, draw registry, probability tables, and every older engine and saved example are untouched. The new draws will have addresses of their own.
- The numbers in the review policy are starting figures. They may be tuned before the result run in [the pass marks](../pavilion/step13/T20_V6_PASS_MARKS.md). Once a match can be saved, changing any figure needs a new version.
- What the old layer gets wrong, the test for each, and the open questions are in [T20_V6_FAULTS_AND_QUESTIONS.md](../pavilion/step13/T20_V6_FAULTS_AND_QUESTIONS.md).
- Super overs have no reviews at first.
- Careers, one-day and five-day matches need versions of their own. The career save version goes to the owner first (item 379).
