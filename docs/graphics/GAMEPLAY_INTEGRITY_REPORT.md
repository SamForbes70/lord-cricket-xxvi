# Gameplay integrity report

**Result: gameplay equivalence was demonstrated for the 100 seeded matches compared. The 300 per-match event, scorecard and chain files are byte for byte the same before and after.**

## Protected systems

The packages that hold the rules, match engines, random streams, probability tables, computer captains, formats and saves have no changes from this work. The world editor, merged from the main game at 8c972b2, brought its own, and `git diff 8c972b2 57eb36b -- packages` is empty. No dependency was added.

1,035 protected files were hashed before the work. Before the world editor was merged in, 1,034 were identical. The other is `apps/web/src/tiered/tiered-runtime.ts`, whose list of settings gained one row, "Graphics quality".

## Tests

| Check | Result |
|---|---|
| 100 seeded T20 matches, 22,051 attempts, before and on commit 57eb36b (`npm run corpus:node`) | PASS: 300 of 300 files identical. The two summary files differ only in their timings |
| Recorded engine vectors (`npm run vectors:check`) | PASS |
| Delivery generator (`npm run generator:check`) | PASS |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Unit suite, commit 57eb36b | PASS: 2,660 of 2,660 tests in 264 files |
| Browser suite, Chromium | 245 of 246 passed on commit 57eb36b. The failure is the title's download limit: 11 files where 9 are allowed |
| Size limits (`npm run budgets:check`) | FAIL, expected: the drawings are new code. Raising limits needs the owner's approval |
| Firefox, Windows | NOT RUN |

## How the drawings are kept apart

- They receive the field, score and last ball the page already shows, and return nothing.
- They have their own clocks. The game's reply is on the page, and the next ball can be asked for, while a ball is still being drawn.
- They have their own random numbers, seeded by the ground's name. They never touch the match's.
- `tests/unit/graphics-isolation.test.ts` fails if a drawing file imports an engine, captain, worker or save, or uses an untraceable random number.
- Graphics quality is kept in the browser under its own key. It is in no save and no match reads it.

## Saves and input

Save, load, export, import and older-version tests are part of the unit and browser suites above. Keyboard shortcuts, buttons, their names and their order are unchanged, and the same suites press them.

## What a player may notice

The words for a ball's result, its caption and its mark in the last six balls are seen 1.25 seconds after the ball is asked for, when the picture shows it. The score changes at once, and a screen reader is told at once. No control waits. With reduced motion, or with the field map only, nothing is held back.

## Gameplay matters found and left alone

No fault in the game's rules or results was found. One browser test, `match.spec.ts:201`, can fail when its random match loses a wicket on the first ball, because it does not pick the next batter. It is an existing fault in the test.

## Unverified

- The corpus covers T20 matches. One-day and five-day engines are covered by unchanged code and the unit suite, not by a 100 match comparison.
- Sounds still play when the ball is asked for, so a sound can come before its picture. Sound timing was left alone.
- Physical phones, tablets and graphics cards.

## Acceptance checklist

| Item | Result | Evidence |
|---|---|---|
| Same results from the same start, choices and seed | PASS for T20 | 300 of 300 files identical |
| Engine, formats, rules and random streams untouched | PASS | `packages` is the same as the main game's; hashes above |
| Saves load, export and import | PASS | Unit and browser suites |
| Controls and shortcuts unchanged | PASS | Browser suite |
| No existing feature removed | PASS as far as the browser suite covers | Browser suite |
| Every main screen restyled | PASS, two screens not seen by eye | `VISUAL_COMPARISON.md` |
| Seven desktop sizes, phone and tablet viewed | PASS | Pictures at each size |
| Reduced motion respected | PASS | Browser suite |
| Works offline with no outside service | PASS | Browser suite; no dependency added |
| 60 frames a second | Nearly met at full speed; NOT met at quarter speed | `GRAPHICS_PERFORMANCE_REPORT.md` |
| Size limits | FAIL, needs the owner | `npm run budgets:check` |
| Physical devices, Firefox, Safari, screen reader | UNVERIFIED | Not run |
