# Graphics performance report

**Result: at full speed the new match view runs at about the same frame rate as the old diagram. On a simulated slow computer it is slower than the old diagram.**

## How it was measured

Chromium without a graphics card, on a four-core Linux container, so the processor painted every pixel. "Quarter speed" is Chromium's own processor throttle set to 4. Before is commit 2eeb58d and after is 14a60b3. The final commit, 57eb36b, adds the world editor and two small style changes and was not timed again. Runs were made one at a time with nothing else running. Matches are random, so the balls differ. Frame rate and response are the page's own record of each ball.

No physical computer, phone, tablet or graphics card was measured.

## Match

At 1366 pixels wide, 14 balls in each run:

| | Before | After |
|---|---|---|
| Frame rate, full speed, middle ball | 60.0 | 59.6 |
| Frame rate, full speed, slowest ball | 59.4 | 54.6 |
| Frame rate, quarter speed, middle ball | 57.2 | 47.5 |
| Frame rate, quarter speed, slowest ball | 53.0 | 18.4 (the first) |
| Reply to first new frame, full speed | 14 ms | 21 ms |
| Reply to first new frame, quarter speed | 71 ms | 144 ms |

At 2560 pixels wide and full speed, 12 balls on an earlier build (085e188): middle ball 56.3 before and 57.5 after.

Before the Low level was corrected, the middle ball at quarter speed was 31.1.

The target was 60 frames a second. It is met or nearly met at full speed and **not met at quarter speed**. The first ball is the slowest, because the high camera's ground is painted during it.

## Loading and memory

| | Before | After |
|---|---|---|
| Title ready, middle of 5 loads from this computer | 277 ms | 283 ms |
| Memory used by scripts at the start of a match | 19.4 MB | 20.5 MB |
| Memory used by scripts after 30 balls | 20.6 MB | 21.5 MB |

Memory did not keep climbing over 30 balls. Longer play was not measured. These figures do not include the memory the browser uses for painted pictures.

The first visit to the title downloads more than before: 11 files where 9 were allowed. `first-load-budget.spec.ts` fails for that reason and needs the owner's approval of a new limit.

## Download size

| Total | Measured | Limit |
|---|---|---|
| Scripts, compressed | 726,783 bytes | 673,100 |
| Styles, compressed | 37,314 bytes | 32,400 |
| Everything kept for offline play, compressed | 2,192,978 bytes | 2,134,200 |

These totals include the crests and kits this work started from, which are not yet in the main game and also wait for approval.

## What keeps it fast

- The ground is painted once for each camera and reused; only players, ball and crowd reactions are drawn each frame.
- The match view loads only when a match needs it.
- Automatic quality draws a smaller picture after two balls under 40 frames a second.
- The drawing stops between balls, so an idle match uses no animation frames.
- A new ball replaces the one being drawn at once.

## Limits

- Ultra, and windows above 2560 pixels wide, were viewed but not timed.
- Firefox and Safari were not timed.
