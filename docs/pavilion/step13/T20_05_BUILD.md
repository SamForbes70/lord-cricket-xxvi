# calibrated-t20-05: build note

**Status:** being built on `feature/t20-05-release`. **Not released and not switched on.** No screen can start a `-05` match, and a normal set-up refuses one. The numbers in its pack are the trials' values so far and are marked not final.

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
