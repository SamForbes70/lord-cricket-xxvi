# CP13C: each ball spoken as a sentence

Branch `pavilion/spoken-ball-caption`, draft pull request, from `main` at `4995e8b`. Owner direction, 1 December 2026: "go with your recommendations" on the CP13 remaining item "Per-ball spoken summary" ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), self-critique and remaining work; [report](CREATIVE_PRODUCTION_REPORT.md), decisions). This is a self-assessment by the agent that built it. **No screen reader was used**: what a screen reader says is inferred from the live region in the page [Inference].

## What was wrong

After each ball a screen reader heard the visible audio caption, a polite live region: "Audio caption: 0.3 · 1", or "Audio caption: FOUR! 0.1 · 4". It said the ball's number and runs but not who bowled, who faced, how the runs came or the score. A four, six or wicket was then also announced by the CP13 moment line, so a boundary was said twice in two forms. With audio captions hidden (a sound setting), nothing was announced for an ordinary ball at all.

## What changed

- `apps/web/src/match/ball-announcement.ts` (new, pure) builds the announcement from the two views the match worker sent before and after the reply: the delivery highlight (bowler, striker, runs, bat runs, boundary, legality, dismissal, recorded sector, trajectory, length) and the innings ledgers (score, wickets, legal balls, extras, dismissals, batting figures, target, allotted balls, free hit, innings complete). Nothing is simulated or stored, and no engine, model, outcome or saved format changes.
- One ball: "Bowler to Batter, what happened[, the stroke]. Team runs for wickets after overs." then, as they apply, "End of over N.", "Free hit next ball.", "They need N from M balls.", "End of the innings. Team need N to win." Wickets name the dismissal ("out, caught behind by Ulen Wrenthorne") and the out batter's score ("Galen Zornden made 7 from 13 balls", or "goes for a duck"); a run out or a stumping off a wide names who is out ("one run, and Ash Kettering is run out by Halen Normere"). Byes and leg byes are told apart from the change in the innings' extras.
- The stroke words are the commentary's own (`scoringStroke`, `sixStroke`, `fieldedStroke`, now exported from `@lcxxvi/projections`), chosen with the commentary's key (`lcxxvi-commentary:<format>:<match>|<sequence>|<event hash>`), so the announcement and the commentary line for the same ball describe the stroke alike. Checked in a scratch browser run over 30 balls: every stroke in the announcement was the same phrase as in that ball's commentary line.
- `main.tsx`: the CP13 moment line becomes the match announcer (`data-testid="match-announcer"`, `role="status"`, `aria-atomic="true"`, visually hidden, always in the page). It is set once when a reply settles, from the same effect and baseline as the CP04 moments:
  - a single ball: its sentence, then a milestone (fifty, hundred, five wickets), a maiden, a hat-trick or the result when the Match moments setting is not Off. A four, six or wicket is not added, because the sentence already says it.
  - a run of balls (Finish over, Finish innings, Finish match, Next key moment): nothing while it plays; when it ends, its most significant moment (as before) and the score, or the result alone at full time, or the score alone when nothing stood out.
  - a reply that bowled no ball (a toss, a selection, a plan): nothing.
- `AudioControlsPanel.tsx`: the visible audio caption is unchanged on screen ("Audio caption: FOUR! 0.1 · 4") but is no longer a live region, so a ball is never announced twice. Its `quiet` property, which silenced it during runs, is removed.
- Focus is not touched by any of this.

## Before and after

Recorded in the Chromium run of `tests/ui/spoken-ball-caption.spec.ts` at `7613588` (an exhibition, three balls with Next delivery, then Finish over):

| Ball | Before: what was announced | After: what is announced |
| --- | --- | --- |
| 0.1 | "Audio caption: FOUR! 0.1 · 4", then "Four. Vero Glenthorne finds the boundary off Nerin Orinbridge" | "Nerin Orinbridge to Vero Glenthorne, four, driven in the air over mid-on. Copper Vale 4 for 0 after 0.1 overs." |
| 0.2 | "Audio caption: 0.2 · 0" | "Nerin Orinbridge to Vero Glenthorne, no run, glanced to fine leg. Copper Vale 4 for 0 after 0.2 overs." |
| 0.3 | "Audio caption: 0.3 · 1" | "Nerin Orinbridge to Vero Glenthorne, one run, punched off the back foot through point. Copper Vale 5 for 0 after 0.3 overs." |
| Finish over | "Four. Vero Glenthorne finds the boundary off Nerin Orinbridge" | "Four. Vero Glenthorne finds the boundary off Nerin Orinbridge. Copper Vale 10 for 0 after 1 over. End of over 1." |

The "before" column is the old caption and moment line for the same balls (the caption text is the visible caption, which is unchanged). From a scratch run, a wicket: "Leron Briarstone to Galen Zornden, out, caught behind by Ulen Wrenthorne. Galen Zornden made 7 from 13 balls. Aster Harbour 37 for 1 after 5 overs. End of over 5."

## Tests

- `tests/unit/ball-announcement.test.ts` (new, 23 tests): dots with and without a stroke; one, two and three runs; fours and sixes with the commentary's stroke and without a sector; byes and leg byes; wides (one, and five in all, and before the first legal ball); no-balls (alone, with runs off the bat, with extra runs, and the free hit); a dead ball; every dismissal the game produces (bowled, lbw, caught, caught behind, caught and bowled, stumped, hit wicket, run out of either batter with and without a fielder, stumped off a wide) and a duck; the end of an over (and not after a wide); the end of an innings all out and at the end of the overs, with the target, and a five-day innings without one; the chase; the result added to the last ball and with Match moments Off; a fifty added after a four, a four, six or wicket not repeated, a maiden and a hat-trick; nothing for a reply with no ball; a run of balls with and without its moment; a run that ends the match.
- `tests/ui/spoken-ball-caption.spec.ts` (new): before any ball the announcer is empty; three balls by keyboard each change it exactly once (recorded with a mutation observer) to a sentence, three different sentences, none containing an en or em dash; focus stays on Next delivery or the decision heading; the visible caption still shows "Audio caption:" and has no live role; Finish over changes it exactly once, with the score.
- `tests/ui/keyboard-quick-match-cp13.spec.ts` (changed): the result is read from `match-announcer` (was `moment-announcer`); the test that asserted the audio caption was a polite live region now asserts that the announcer holds the ball's sentence, that the caption has no live role, and that the announcer is the only live region with text beside the stage.

## Checks

Linux container, Node 22, Chromium and Firefox from `/opt/pw-browsers`; browser runs used an untracked copy of `playwright.ui.config.ts` on port 4366 with `--workers 2 --trace off`. Code revision `7613588` (`4a4e352` differs from it only by two logging lines in the new spec); this document was added after it.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Compiled packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `4995e8b`, `4a4e352`, `7613588` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `4a4e352`, `7613588` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `4a4e352`, `7613588` | PASS (exit 0) |
| Build | `npm run build` | `7613588` | PASS (exit 0) |
| Unit suite | `npx vitest run --maxWorkers=2` | `4a4e352` | PASS (exit 0): 169 files, 1,435 tests |
| Chromium, nine specs | `npx playwright test --config <local ui copy> --project chromium --workers 2 --trace off <specs>` | `7613588` | PASS (exit 0): 18 passed |
| Firefox, the same nine specs | `npx playwright test --config <local ui copy> --project firefox --workers 2 --trace off <specs>` | `7613588` | PASS (exit 0): 18 passed |
| After writing two test regular expressions with escapes: `ball-announcement` unit test, `npm run lint`, `npm run typecheck`, `spoken-ball-caption` in Chromium and Firefox | as above | `d8ff8ec` | PASS (exit 0): 23 tests; 1 passed in each browser |
| Full `tests/ui` in either browser, `tests/m4` | | | NOT RUN |
| Hosted CI | | | NOT RUN locally; see the pull request |

The nine specs: `spoken-ball-caption`, `keyboard-quick-match-cp13`, `match`, `accessibility-release-audit`, `audio-stage8`, `audio-cp09`, `finish-over-per-ball`, `pavilion-key-moments`, `commentary-stage7`.

## Remaining

- **Nothing was heard.** A walkthrough with NVDA and VoiceOver is still the next step: the sentence is longer than the old caption, and how each screen reader queues a polite line that changes again before it has finished is not known [Inference]. If the sentences prove too long, the score could move to the end of the over only; that is a design choice to make after listening.
- The rain screen's own last-ball line (`rain-last-ball`) and the super-over panel are separate screens and are unchanged.
- The CP13 remaining-work list and the creative production report's decision row still describe this as open; they are left for whichever of this and the motion setting pull request merges second, because both pull requests would otherwise edit neighbouring lines of those files.
- A ball whose commentary records no shot sector is said without a stroke ("four"), as the commentary also does.
