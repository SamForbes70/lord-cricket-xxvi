# calibrated-t20-05: build note

**Status:** being built on `feature/t20-05-release`. **Not released and not switched on.** No screen can start a `-05` match, and a normal set-up refuses one. The speed and stamina values are the second trial's, which [passed every mark](PACE_TRIAL_2.md) and which the owner accepted on 26 December 2026. The ball values are untuned starting values, so the pack stays marked not final.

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

- **`View.duel` is wired up.** The controller sends `duelViewOf(s, hidden)`, and leaves the field out for any other match. See [what the screen is given](#what-the-screen-is-given).
- **The stamina words match.** The screen uses Fresh from 65% and Tiring from 35%, and `tests/unit/t20-05-duel-engine.test.ts` holds it to `t20StaminaLabel`.
- **`View.fatigueBp` for the computer side is a stand-in** (15%, 50% or 80%), one for each word. Never print it as a percentage.
- **The plan's `length` means nothing unless a ball is called.** The tactical assistant, the post-match notes and the Tactics tab no longer describe it. The commentary still does: see [What is left](#what-is-left).

### Orders that forbid a length

"No yorkers at the death" and "no short balls" work in `-05`, as limits on the bowler's own choice.

- The order is written after the spell in `variationId`: `bowlers-choice.no-short`, `plan-swing.no-yorkers.no-short`. `standingOrderOf` in `ball-record.ts` reads it. The ball record is unchanged.
- The chooser (`packages/data/src/balls/choice.ts`) takes an optional `leftOut`. The trials never give it, and without it the choice is exactly the trials'.
- A ball called by hand still wins, for that one ball.
- The page's order has no limit in it. The standing orders put the limit back before the next ball.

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
| `tests/unit/t20-05-words.test.ts` | The assistant and the post-match notes say what the bowler chose, and give no planned length |
| `tests/unit/t20-05-duel.test.ts`, `t20-05-duel-engine.test.ts` | The duel's view, words and orders |
| `tests/ui/t20-05-duel.spec.ts` | The duel on the page, from a written over |
| `tests/ui/t20-05-unreleased.spec.ts` | A `-05` match through the real worker: orders, a called ball, three overs, saved, reopened and played on |
| `tests/unit/t20-05-eleven.test.ts` | The suggested eleven is the ball trial's swap, for this version and world only |
| `tests/unit/t20-05-saves.test.ts` | Nothing can start one; reopening; export V15 and the one rule |

### The suggested eleven

For a `-05` match, Moonstone Bay is offered with Halen Orinmere batting last, in place of its specialist bowler with the lowest bowling score. The world file and its hash are unchanged, and every other match keeps its present suggestion.

- `suggestedElevenT2005` makes the swap. The catalogue sends it as `suggestedT2005`, and only in the test build for now.
- The set-up page uses it for T20 and goes back to the usual eleven for one-day and five-day matches. An eleven the person has changed is left alone.
- An imported roster keeps the usual suggestion, because it does not play `-05`.

### The test build

`tests/helpers/unreleased-build.ts` builds the page into a temporary folder with `__LCXXVI_UNRELEASED_BUILD__` set to `true`. In that build only, a new T20 exhibition is played on `-05`. `apps/web/vite.config.ts` sets it to `false`, so the build removes the code. The second test in the browser file checks that the game's own build does not contain it and still plays `-04`.

## What is left

1. **Final values.** Change `packages/data/src/t20-05/pack.ts`, whose `balls` come from `packages/data/src/balls/pack.ts`. Set `status` to `FINAL`.
   - **The ball trial's later commits add an input as well as values:** at `273c1a1` the ball rules also ask whether the batter is number eight or lower (`lowerOrder`). When that branch is merged, `t20Ball` in `packages/data/src/t20-05/bowl.ts` and `nextT20Ball` in the engine must pass it. `npx tsc -b` fails until they do, and the ball for ball test then checks it.
2. **Check V9 and the two halves together** on fresh seeds from repeat 340, with marks written first.
3. **Pin the hash** in the registry, as for `-04`, and pin results in a release test.
4. **Likely total and win chance** tables for `-05`. Until then those panels must be hidden, not borrowed from `-04`.
5. **Commentary.** In `packages/projections/src/commentary.ts`, the `BOWLING_PLAN_CHANGED` lines (`bowlingPlanText`) give the plan's length. In a `-05` match they must:
   - give a length only for a called ball (`isCalledBall`);
   - otherwise say the order, with `standingOrderWords` or `orderChangeWords` from `packages/projections/src/ball-orders.ts`, limits included;
   - stay quiet when a standing order only repeats itself at a new over.
6. **Calling a ball when one person runs both sides: done.** The buttons still open on the batter. "Bowling" (or C) goes across to the bowler's, "Batting" (or Escape) comes back, and the Tactics tab names only buttons that are there. Tested in `t20-05-duel.spec.ts`.
7. **Turn it on:** remove the `unreleased` marker and the test build, send `suggestedT2005` always, add `-05` to the start request, then run the full suite, the browser tests and the size limits.

## Checks

Run at `165718d`, one worker at a time, unless a row says otherwise. Only this document changed afterwards.

| Command | Result |
| --- | --- |
| `npx tsc -b`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run schemas:check` | PASS |
| `npm run corpus:node`, compared with `tests/fixtures/t20/node-corpus-oracle.json` without elapsed time | PASS, none of the 100 matches differs |
| `npm run vectors:check`, `npm run probability:check`, `npm run generator:check` | PASS |
| `npx vitest run` on the `-05` files, and the T20 set-up, controller, scenario, directive, post-match and persistence files | PASS |
| `npx vitest run` on the T20 engine, captain, journal and career archive files | PASS at `5ecce76`, before the suggested eleven |
| `t20-05-unreleased.spec.ts` and `t20-05-duel.spec.ts` in Chromium | PASS |
| `npm run budgets:check` | FAIL, 38 limits passed. The limits have not been changed |
| Full unit suite, full browser suite, Firefox, Windows, one-day and five-day corpora | NOT RUN |
