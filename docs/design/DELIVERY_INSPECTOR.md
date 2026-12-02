# Delivery inspector ("Why did that happen?")

P1 item 2 of the owner's production directive. Branch `p1/delivery-inspector`, based on `main` at `1a98c4b`. Draft pull request, not merged.

## What the player sees

On the live match screen every ball in the commentary feed has a **Why?** button. In a career, every row of the archived ball-by-ball replay table (Fixtures, open a completed match) has one too. The button opens a dialog with four parts:

1. **The ball and its result:** innings, over and ball, batter and bowler, and the result class (dot ball, 1, 2 or 3 runs, four, six, wide or no-ball, wicket).
2. **Chances before the ball:** the chance of each of those eight results, from the same inputs, with the drawn one marked "This ball". Runs include byes and leg byes; a wicket on any ball counts as a wicket.
3. **How the engine drew it:** each random step the engine took for this ball, in order (where the ball landed, legal ball or extra, the batter's contact, bowled or lbw, where the shot went, catching chance, catch taken or dropped, runs, stumping, run out), each with the drawn possibility and its chance. Opening a step lists every possibility and its chance.
4. **What shaped the chances:** the inputs the engine read: phase, score, target and free hit; the batter's defence, timing, power, rotation and the matchup rating used (against pace or against spin), and their batting plan; the bowler's style, control, movement, variation (calibrated models only), fatigue and bowling plan; pitch seam and turn and the movement after pitch and fatigue; the field (ring, boundary, slips) and the keeper's keeping; the model and which calibrated parts it uses. It also says plainly what the engine does not have: no form input, no weather input to a ball in these match types.

## How it stays faithful

The explanation is recomputed, never stored and never approximated.

1. **State before the ball.** The engine's own replay reducer (`replayT20EventsFromInitial`, `replayODIEventsFromInitial`) replays the recorded events before the ball from a fresh session built from the match's set-up. The reducer checks every event hash and every state hash, and the fresh session's genesis hash must equal the match's. No command is executed.
2. **The generator request** is rebuilt from that state with the same field mapping as each engine's private `generate` function.
3. **The engine's own `generateDelivery`** is called with that request. It is a pure function: its random stream is addressed by seed, match, innings, attempt and stage, with no cursor, so calling it again consumes nothing and reads only this ball's own addresses. The SHA-256 of its trace must equal the `traceHash` that the engine wrote into the ball's `DELIVERY_RECORDED` event, and the scored ball must equal the recorded one. If either differs, the dialog says the ball cannot be explained and shows nothing else.
4. **Step chances** are the trace's own masses (out of 2^32), so they are exactly what the engine drew from.
5. **Whole-ball chances** are an exact enumeration of every branch of the generator (no sampling), using the generator's exported category builders and a marked copy of its private ones (`MIRROR` in `packages/simulation/src/delivery-inspector.ts`). On every inspected ball the copy is checked against the engine: along the path the ball took, each step's distribution must equal the trace mass for mass. If any step differs, the whole-ball chances are shown as unavailable rather than approximated.

Unit tests (`tests/unit/delivery-inspector.test.ts`) explain every ball of a seeded `synthetic-alpha-01` T20 match and a seeded `calibrated-t20-03` T20 match, every fifth ball of a seeded one-day match, sampled balls of a roster T20 match and of a session rebuilt from its event chain only (as a career archive replay is). For each ball: the trace hash is verified, each step sums to 1, the distribution sums to 1 within 1e-9, and the drawn result had a positive chance. Independently of the copy, three balls are drawn 6,000 times each through the engine's own `generateDelivery` with other seeds, and the observed result frequencies match the enumerated distribution within five standard errors.

## What it must not do

- **No change to anything simulated.** No engine, generator, model, random stream, `DELIVERY_DRAW_REGISTRY`, AI behaviour, persisted format or hash changed. The 100-match corpus is identical on `main` and the branch, and the determinism vectors pass ([hash evidence](../verification-p1/delivery-inspector/hash-evidence.json)).
- **No hidden information.** The answer carries no seed, random draw or draw address (a unit test checks the returned object). It describes only a ball that has already been bowled, and only what the engine read for that ball. The plans, field and fatigue it shows are on the match screen already; the ratings are the ones the match's set-up recorded. Nothing about a later ball is computed.
- **No help to the computer captains.** The captains, the autopilot and the recommendation code do not import the inspector (a unit test checks the files), and the worker computes it only on the player's request.
- **No widened format.** The worker answers a new read-only `INSPECT_DELIVERY` request on the page-worker protocol, which is never persisted, with its own version literal `LC_DELIVERY_INSPECTOR_V1`. It commits nothing and changes no state, revision or save.

## Coverage

| Match | Covered |
| --- | --- |
| T20 on `synthetic-alpha-01` (quick, custom, scenario, older careers, tournaments) | Yes, every ball tested |
| T20 on `calibrated-t20-03` (new games) | Yes, every ball tested |
| T20 on `calibrated-t20-01` | Same code path; not separately tested |
| Roster T20 (tours, auctions, lifecycle careers) | Yes, sampled balls tested |
| One-day on `synthetic-alpha-01` | Yes, every fifth ball tested |
| Career archive replay (T20) | Yes, through a session rebuilt from its events |
| Five-day red-ball | No: shown as unavailable |
| Super overs, rain-shortened matches | Not tested. Any ball that cannot be reproduced exactly is shown as unavailable, never approximated |

## Accessibility and motion

The dialog is a native modal `<dialog>`: focus moves to its heading, Tab reaches Close and then each step, Enter or Space opens a step, Escape closes it, and focus returns to the **Why?** button that opened it. Each button's accessible name names the ball ("Why? Explain ball 0.3 of innings 1"). The chances are tables with row and column headers; the bars are hidden from screen readers. Nothing in the dialog animates, so it reads the same with reduced motion (the spec checks that no animation runs).

## Cost

Measured in Node in a Linux container: about 20 ms for an early ball and about 450 ms for the last ball of a one-day match, most of it the replay of earlier events; about 130 ms a ball on average across a T20 match. In the browser it runs in the match worker, so the page stays responsive while it works.

## Files

- `packages/simulation/src/delivery-inspector.ts`: the projection.
- `apps/web/src/match/DeliveryInspector.tsx`, `delivery-inspector-text.ts`, `delivery-inspector.css`: the dialog and its words.
- `apps/web/src/match/protocol.ts`, `match.worker.ts`, `CommentaryPanel.tsx`, `apps/web/src/main.tsx`, `apps/web/src/career/CareerApp.tsx`: the request, the worker's answer and the buttons.
- `tests/unit/delivery-inspector.test.ts`, `tests/ui/delivery-inspector.spec.ts`: the tests.
- Screenshots: `docs/verification-p1/delivery-inspector/screenshots/`.

## Open issues

- Red-ball matches are not covered.
- The replay runs from the first event on each request; a long one-day match takes about half a second for its last balls. A cache of replayed states would remove that if it matters.
- The career replay path is unit tested on a session rebuilt from its event chain, but its dialog was not opened in a browser.
- Not run in Firefox or on the owner's PC; not checked with a real screen reader.
