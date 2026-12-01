# CP13B: the Reduced motion setting reaches every mode screen

Branch `pavilion/motion-setting-reach`, draft pull request, from `main` at `4995e8b`. Owner direction, 1 December 2026: "go with your recommendations" on the CP13 remaining item "Motion on the title, Scenarios, Tournaments and Rain" ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), remaining work; [report](CREATIVE_PRODUCTION_REPORT.md), decisions).

## What was wrong

The Settings page has one game-wide **Reduced motion** checkbox (stored in this browser as `lcxxvi-career-motion`, `reduced` or `full`). CP13 made it reach the whole of the career screens and the Settings page, but the title screen, Scenarios, Tournaments and the Rain and player reviews screen followed only the system's reduced motion request: with the game's setting on and the system not asking, those screens still faded in over 0.3 s and their buttons and title cards still had transitions.

## What changed

- `apps/web/src/motion-setting.ts` (new) holds the setting's key, a reader and writer that tolerate refused storage, and the class name. It reuses the career's key and values, so a choice made before this change carries over and no stored format changes. The match's own **Highlight motion** (`lcxxvi-highlight-motion`, `data-motion="REDUCED"` on the match screen) is unchanged and separate.
- `TitleScreen.tsx`, `scenario/ScenariosApp.tsx`, `tournament/TournamentsApp.tsx` and `rain/RainApp.tsx` (both of its views, the list of rain matches and the match itself) read the setting when they open and put the existing `reduced-motion` class on their root element. The existing `career/career.css` rule under that class stops every animation and transition inside the screen; no second mechanism was added. The rain screen's root also gains `data-testid="rain-screen"` for the test.
- `career/CareerApp.tsx` reads and writes the setting through the same module. The Settings page now says where the setting applies: "Text scale and layout density apply to the career screens. Reduced motion applies to the career screens, the title screen, Scenarios, Tournaments and Rain and player reviews; a match has its own text size, layout and Highlight motion under Match settings."
- The system's reduced motion request still works as before through the stylesheets' media rules, with or without the game's setting.

Not changed: the match screen (it keeps its Highlight motion setting), the roster career screen (`RosterCareerApp.tsx` does not read the career's display settings at all, before or after this change), any engine, model, outcome or save format.

## Tests

- `tests/ui/motion-setting-reach.spec.ts` (new), Chromium and Firefox. Test 1 emulates a system that is not asking for reduced motion, measures the title screen with the setting off as a control (the root's animation is `fl-fade-in` and elements have transitions), turns the setting on through the Settings page checkbox, then on the title, Scenarios, Tournaments and Rain screens, the rain match after "Start match", the rain list after leaving it, and the title and Scenarios reached by in-page links, checks that the screen's root has no animation, that no element in it (or its `::before` and `::after`) has a computed animation or transition duration above zero, and that `getAnimations({ subtree: true })` on the root returns none. Turning the setting off brings the Tournaments fade back. Test 2 emulates the system's reduced motion request with the game's setting off and checks that the same four screens have no fade and no animations, and do not carry the class.
- `tests/unit/motion-setting.test.ts` (new): the key and values, the class, and refused storage.
- Without the application change (the app files stashed and the build redone), test 1 fails at the Settings page wording and test 2 at the missing rain screen test id; with it, both pass.

## Checks

Linux container, Node 22, Chromium and Firefox from `/opt/pw-browsers`; browser runs used an untracked copy of `playwright.ui.config.ts` on port 4365 with `--workers 2 --trace off`. Code revision `fc7433b` (this document was added after it).

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Compiled packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `4995e8b`, `fc7433b` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `fc7433b` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `fc7433b` | PASS (exit 0) |
| Build | `npm run build` | `fc7433b` | PASS (exit 0) |
| Unit test | `npx vitest run tests/unit/motion-setting.test.ts` | `fc7433b` | PASS (exit 0): 3 tests |
| Chromium, eight specs | `npx playwright test --config <local ui copy> --project chromium --workers 2 --trace off <specs>` | `fc7433b` | PASS (exit 0): 30 passed |
| Firefox, the same eight specs | `npx playwright test --config <local ui copy> --project firefox --workers 2 --trace off <specs>` | `fc7433b` | PASS (exit 0): 30 passed |
| Full unit suite, full `tests/ui` in either browser | | | NOT RUN |
| Hosted CI | | | NOT RUN locally; see the pull request |

The eight specs: `motion-setting-reach`, `match`, `accessibility-release-audit`, `keyboard-quick-match-cp13`, `title-front-door-cp12`, `scenario-mode-stage12`, `rain-stage14`, `tournament-stage15`.

## Remaining

- `scripts/cp13-audit.mjs` was not re-run; its "game's own settings set" motion pass did not cover these four screens with the career setting before, and its stored JSON is unchanged.
- The screens read the setting when they open. Changing it takes a visit to the Settings page, so a screen is always opened afresh afterwards; no screen shows the checkbox and its own motion at once.
- Nothing here was seen by a person with a motion sensitivity, and no screen reader was used.
