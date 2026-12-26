# calibrated-t20-05: build note

**Status:** being built on `feature/t20-05-release`. **Not released and not switched on.** No screen can start a `-05` match, and a normal set-up refuses one. The speed values are the second trial's, which [passed every mark](PACE_TRIAL_2.md). The ball values are untuned starting values. All of them are marked not final.

It follows [the build order](PACE_PHASE_2B_VERSIONS.md) and [the ball design](BALL_CHOICE_DESIGN.md).

## For the screen: the public ball record

**Commit `e2dd8d9`.** The shape is fixed. Build against these files:

| File | What it is |
| --- | --- |
| `packages/contracts/src/ball-record.ts` (import from `@lcxxvi/contracts/ball-record`) | The record, `PublicBall`, `ballSeenBy`, `ballNameTo`, and who may see what |
| `packages/contracts/src/t20-ball-event.ts` | The strict check on the saved event. The page does not need it |
| `tests/fixtures/t20-05/one-over.json` | One full over, as recorded and as each side sees it. Invented |

- The engine writes one `BALL_RECORDED` event straight after each `DELIVERY_RECORDED` event.
- A screen reads `PublicBall` only, never the saved event.
- Both sides see the ball's name, length, path, speed, whether it came out as meant, and whether it was read, as soon as it has been bowled. Before that there is nothing to see.
- Only the bowler's own side sees who chose the ball and the effort.
- The other side's signature ball shows after it has been bowled three times. The other side's stamina is only ever Fresh, Tiring or Nearly spent.

### Added since `e2dd8d9`

**The record's shape has not changed.** These are new names beside it.

| For | Use |
| --- | --- |
| What a plan's `variationId` may say | `BOWLERS_CHOICE`, `SPELL_PLANS`, `isSpellPlan`, `isCalledBall` in the same module |
| Everything about the bowler on now | `t20BowlerOnNow(session)` from `@lcxxvi/simulation`: ball set, signature, stamina, speeds, the balls that can be called, the order, and what it goes back to after a called ball |
| The side the computer captains | `hiddenSide(session)` in `match.worker.ts` |
| Whether a match has any of this | `isBallChoiceMatch(session)` in `side-view.ts` |

- **`View.duel` is not wired up.** The controller's view needs one line: `duel: duelViewOf(s, hidden)`, from `apps/web/src/match/duel-from-session.ts`, where `hidden` is what `computerTeamId` gives. It returns nothing for any other match, so leave the field out then. See [what the screen is given](#what-the-screen-is-given).
- **The stamina words match.** The screen uses Fresh from 65% and Tiring from 35%, and `tests/unit/t20-05-duel-engine.test.ts` holds it to `t20StaminaLabel`.
- **`View.fatigueBp` for the computer side is a stand-in** (15%, 50% or 80%), one for each word. Never print it as a percentage.
- **The plan's `length` means nothing unless a ball is called.** The commentary's plan lines, the tactical assistant and the post-match notes still describe it. They need new words before release.
- Both branches change `protocol.ts`.

### What the screen is given

`duelViewOf(session, hidden)` reads the session and calls `buildDuelView(facts)` in `apps/web/src/match/duel-view.ts`, which is the only way facts reach the page. Its inputs:

| Input | From |
| --- | --- |
| `events` | The session's events. Each `BALL_RECORDED` takes the sequence before its own, which is its delivery's |
| `players` | Both elevens: team, bowling style, batting hand |
| `controls` | Every team except `hidden` |
| `inningsIndex`, `strikerId` | The innings in play |
| `bowler` | `t20BowlerOnNow`: ball set, signature, stamina as a percentage, usual and best speed. Null between overs |
| `order`, `calls` | `t20BowlerOnNow`'s `order`, `then` and `calls`, with the plan's `length` for a called ball |

For the other side's bowler the result holds only the balls seen, the fastest seen, a stamina word and, after three, the signature ball. The order and the calls are left out. The tests change each hidden input and require the same result.

The page sends an order as the present `SET_BOWLING_PLAN` command. `variationId` is `bowlers-choice`, a spell plan or a ball kind; line and effort are kept.

`duelFacts` in `apps/web/src/match/duel-facts.ts` gives the commentary plain facts about a ball, from the same balls the page has.

## What was built

[ADR 051](../../decisions/ADR-051-T20-05-SPEED-AND-BALL-CHOICE.md) lists every version and the reasons. No number in the build order had been taken, and no new speed function version was needed: Halen Orinmere's speeds (usual 149.0, best 161.5 km/h) are in the `-05` pack only.

| Test file | What it holds |
| --- | --- |
| `tests/unit/t20-ball-record.test.ts` | The record, the fixture and who may see what |
| `tests/unit/t20-05-engine.test.ts` | The game plays the trial's matches ball for ball; replay, tampering, orders, super over |
| `tests/unit/t20-05-captain.test.ts` | V9 is the trial's captain; journal V5; what the page is not told |
| `tests/unit/t20-05-saves.test.ts` | Nothing can start one; reopening; export V15 and the one rule |

## What is left

1. **Final values.** Change `packages/data/src/t20-05/pack.ts`, whose `balls` come from `packages/data/src/balls/pack.ts`. Set `status` to `FINAL`.
   - **The ball trial's later commits add an input as well as values:** at `273c1a1` the ball rules also ask whether the batter is number eight or lower (`lowerOrder`). When that branch is merged, `t20Ball` in `packages/data/src/t20-05/bowl.ts` and `nextT20Ball` in the engine must pass it. `npx tsc -b` fails until they do, and the ball for ball test then checks it.
2. **Check V9 and the two halves together** on fresh seeds from repeat 340, with marks written first.
3. **Pin the hash** in the registry, as for `-04`, and pin results in a release test.
4. **Likely total and win chance** tables for `-05`. Until then those panels must be hidden, not borrowed from `-04`.
5. **Screens,** and the words named above.
6. **Turn it on:** remove the `unreleased` marker, add `-05` to the start request, then run the full suite, the browser tests and the size limits.

## Checks

Run at `52de1b4`, one worker at a time. Only this document changed afterwards.

| Command | Result |
| --- | --- |
| `npx tsc -b`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run schemas:check` | PASS |
| `npm run corpus:node`, compared with `tests/fixtures/t20/node-corpus-oracle.json` without elapsed time | PASS, none of the 100 matches differs |
| `npm run vectors:check`, `npm run probability:check`, `npm run generator:check` | PASS |
| `npx vitest run` on the four `-05` test files, both step 13 trials, and the engine, model, captain, journal, archive and persistence files | PASS |
| `npm run budgets:check` | FAIL, 16 limits passed. The limits have not been changed |
| Full unit suite, browser tests, Windows, one-day and five-day corpora | NOT RUN |

The worker's own handling (`match.worker.ts`) is covered only through the functions it calls. No browser test plays a `-05` match yet.
