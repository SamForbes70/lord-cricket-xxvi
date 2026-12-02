# 2D match canvas (P1 item 1)

Design note, 2 December 2026. Branch `p1/match-canvas-2d`, based on `main` at `3b49b0b`; code commit `df5a6c1`. Evidence files: [verification-p1/match-canvas/](../verification-p1/match-canvas/hash-evidence.json) (measurement results, hash evidence, screenshots).

## What it is

A top-down animated view of the latest ball on the live match screen, headed "Ball view", at the top of the field panel (the right-hand column from 1280 px wide, below the decision on narrower screens). For each ball it draws:

- the ball from the bowler's hand to its bounce and on to the bat (dashed);
- the shot from the bat to where the ball ends, in the outcome's colour (dashed for a lofted shot, dotted for an edge), with the ball raised above its shadow while it is in the air;
- the field: every occupied position, the keeper and the bowler, with the fielder nearest the ball running to it;
- the batters running each run, and a running count;
- the outcome: the rope lights for a four or a six, the stumps break and a ring spreads for a wicket, and the call (Four, Six, Wicket, 2 runs, Dot ball, Wide) settles at the foot of the ground.

One ball takes 1.3 to 2.2 seconds (`CANVAS_TIMING` in `apps/web/src/match/match-canvas-geometry.ts`).

## Display only

It reads the committed highlight cue that the match worker already projects (`view.fieldPresentation.latestHighlight`, built by `buildDeliveryHighlightCues` in `packages/projections/src/field-presentation.ts`) and the projected field positions. It sends no command, keeps no state outside its component, and saves nothing. No file under `packages/simulation`, `packages/data`, `packages/contracts`, `packages/domain`, `packages/persistence` or `packages/projections` changed. The 100-match corpus and the determinism vectors are unchanged ([hash-evidence.json](../verification-p1/match-canvas/hash-evidence.json)).

## Shot direction

Every point is drawn through `cuePointsForDiagram` in the [ADR-041](../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md) display convention, so the canvas, the field diagram, the wagon wheel and the commentary put a ball on the same side, for both hands, and a ball played by a batter of the other hand is reflected into the frame of the batter now on strike. The engine's `FIELD_REGISTRY` orientation is not used and not changed.

The fielder drawn chasing the ball is the occupied position nearest where the ball ends, worked out on the drawing. It is not the fielder the engine chose (ADR-041 records that the engine's fielder choice uses the opposite orientation), so a catch can be drawn at one fielder while the scorecard credits another. The canvas names no fielder.

What the cue does not carry is not invented: a ball with no recorded shot sector goes through to the keeper or into the stumps, and the runs drawn are the runs scored less the one-run penalty of a wide or no ball (at most three are drawn; a run out is drawn as one more attempted run that stops halfway).

## Code

| File | What it does |
| --- | --- |
| `apps/web/src/match/match-canvas-geometry.ts` | Pure geometry and timing: `planDelivery` (one ball's points, chaser, runs, phase times) and `sceneAt` (the scene at a time; any time from `totalMs`, including Infinity, is the end state), the text equivalent and the frame summary. Unit tested in `tests/unit/match-canvas-2d.test.ts`. |
| `apps/web/src/match/MatchCanvas.tsx` | Canvas 2D drawing. The ground and the fielders who do not move are drawn once per ball into an offscreen canvas; each frame copies it and draws the moving parts. |
| `apps/web/src/match/match-canvas-metrics.ts` | Notes when each worker reply arrives and gives the canvas the time from it to the first frame. |
| `apps/web/src/main.tsx` | Calls `noteWorkerReply` first thing in the worker's message handler, and passes the canvas to the field panel. |
| `apps/web/src/match/LiveFieldPanel.tsx` | A `ballView` slot above the field diagram. |
| `scripts/measure-match-canvas.mjs` | The browser measurement used for the figures in the report. |

No new dependency. Canvas 2D and `requestAnimationFrame` only.

## Timing

A new ball's first frame is drawn in a layout effect, in the same task as the render of the reply that carried it, so it is painted with that render. Later frames come from `requestAnimationFrame`, each drawing in a few milliseconds (worst measured 5.4 ms unthrottled). A ball arriving while another is still playing replaces it at once. A re-render with the same ball (a field change, a resize, a reply with no new ball) carries the animation on from where it was and never plays it twice.

The canvas records on its own element, for tests and measurement only: `data-anim-state` (`playing`, `done`, `static`, `idle`), `data-latency-ms` (reply handler start to the first frame drawn), `data-latency-painted-ms` (to the next animation-frame callback, which comes after the first frame has been painted: an upper bound on the time to the screen), `data-fps`, `data-frames`, `data-max-frame-gap-ms`, `data-p95-frame-gap-ms` and `data-max-draw-ms`.

## Accessibility

- Reduced motion: the system's `prefers-reduced-motion`, the match's Highlight motion setting (Reduced motion) and the game's Reduced motion setting (`lcxxvi-career-motion`) each make the canvas draw the ball's end state at once, with no animation. So does a batched advance (Finish innings, Finish match, Next key moment), as the broadcast stage does.
- Text equivalent: the sentence under the canvas ("Ball 3.2: A to B. Played along the ground towards cover. Four runs.") uses the commentary's sector words, and the canvas is an image whose accessible name carries the same sentence. It is not a live region: the match announcer already speaks each ball.
- It never blocks input: the canvas has `pointer-events: none`, takes no focus and holds no control, and the next ball can be asked for while one is still playing.

## Limits

- Measured only in headless Chromium in a shared Linux container (no GPU); not on the owner's PC, Firefox, Safari or a phone. The browser suite runs the spec in Firefox on hosted CI.
- The reply-to-frame time includes React's render of the whole match screen. Under four times CPU throttling one ball in 25 took 152.5 ms to its first frame and two took more than 150 ms to the next frame callback (below). That cost is the match screen's, not the canvas's, and is not changed here.
- Drawing is illustrative, like the field diagram: no measured ball speed, distance or tracking.

## Measured (Chromium, Linux container)

Environment: 4 CPUs shared with other work, no GPU, Node 22.23.4, Playwright 1.56.0, headless Chromium, display at 60 Hz. Command: `node scripts/measure-match-canvas.mjs <outdir> <baseUrl> <balls> <cpuThrottle> <width> <tag>` against `npm run build` served by `node scripts/ui-preview-server.mjs --port=<port>`; one ball at a time with Next delivery. Results: [measure-desktop.json](../verification-p1/match-canvas/measure-desktop.json), [measure-throttle4x.json](../verification-p1/match-canvas/measure-throttle4x.json), [measure-phone.json](../verification-p1/match-canvas/measure-phone.json).

| Run | Reply to first frame drawn (ms) | Reply to next frame callback, after paint (ms) | Frame rate per ball | Worst frame gap | Worst draw |
| --- | --- | --- | --- | --- | --- |
| 1366 px, 40 balls | median 19.1, p95 36.6, max 43.6; none over 150 | median 23.0, max 54.6; none over 150 | 57.8 to 60.0, median 59.5; p95 gap 16.8 ms | 66.7 ms | 5.4 ms |
| 390 px, 12 balls | median 18.9, max 40.6; none over 150 | max 43.8 | 59.4 to 60.0 | 33.3 ms | 3.8 ms |
| 1366 px, CPU throttled 4 times, 25 balls | median 82.2, p95 129.1, max 152.5; 1 over 150 | median 106.5, max 177.7; 2 over 150 | 50.7 to 56.7, median 55.1; p95 gap 33.3 ms | 183.3 ms | 16.3 ms |

Latency runs from `performance.now()` at the start of the worker's message handler; the message event's own timestamp gives the same figure within 0.1 ms. The worker's simulation time before it posts the reply is not counted. Frame rates come from the canvas's own `requestAnimationFrame` timestamps; an independent page-wide `requestAnimationFrame` probe saw the same worst gaps, so the dropped frames are the page's (React rendering the reply for the whole match screen), not the canvas's drawing. So: both targets are met in this environment unthrottled, with an occasional dropped frame; under four times throttling neither is met in full.

## Hash evidence

`LCXXVI_CORPUS_DIR=<dir> npm run corpus:node` on `3b49b0b` and `df5a6c1`: all 300 event, scorecard and chain files byte-identical, every per-match events, scorecard, final event and final state hash equal, 100 of 100 replays and resimulations on both. The printed `recordsSha256` differs only by each record's `elapsedMs` (wall-clock time). `npm run vectors:check`: PASS. No file under `packages/` changed. Details: [hash-evidence.json](../verification-p1/match-canvas/hash-evidence.json).
