# Graphics audit

What the game looked like before the overhaul, taken from 46 pictures of the running game at commit 2eeb58d, and what each part needed. Priority 1 is what a player sees most.

## What may change

| Class | Meaning | Where |
|---|---|---|
| GREEN | Drawing and style only | `apps/web/src/**/*.css`, `stadium/`, `club-art/`, screen markup |
| AMBER | Presentation that sits next to timing or input | `match/MatchCanvas.tsx`, `match/MatchMomentBanner.tsx`, `main.tsx`, settings rows |
| RED | Protected: not changed | `packages/**`, workers, services, saves, formats, engines, random streams, player editor rules |

1,035 protected files were hashed before work began. The result is in `GAMEPLAY_INTEGRITY_REPORT.md`.

## Findings

| Component | Current implementation | Visual weakness | Proposed improvement | Mechanical risk | Priority |
|---|---|---|---|---|---|
| Match ground | Canvas 2D diagram, 200 by 200 units, over a painting | A flat circle with dots; no players, no crowd, no pitch | Drawn stadium with two cameras; keep the diagram as a corner map | Low: reads the published field and last ball | 1 |
| Players | Lettered circles | No bodies, kit or equipment | Posed figures in club kit with pads, helmets, bats and numbers | None | 1 |
| Ball | Line on the diagram | No flight, bounce or shadow | Flight, bounce and shadow from the recorded line, length and direction | Low: own animation clock | 1 |
| Pitch | Text report only | Wear never seen | Wear, cracks and grass from the figures the game already shows | None | 2 |
| Light and weather | One night palette | Every match looks the same | Day, late afternoon, dusk and night; cloud from the forecast shown to the player | None | 2 |
| Crowd | None | Lifeless ground | Seated crowd in both sides' colours that rises for boundaries and wickets | None | 2 |
| Umpire | None | Nothing marks a decision | Umpire figure with signals for the recorded outcome | None | 3 |
| Score bar | Picture behind the figures | Hard to read; status words wrapped | Flat score bug, larger score, no picture | None | 1 |
| Title | Boxed card on an empty page | Looks like a web page | The ground fills the page; one clear action | None | 1 |
| Shared look | Dark green panels, gold edge on everything | Nothing stands out; generic | Navy page, one crimson seam, gold for actions only | None | 1 |
| Headings | Capitals almost everywhere | Tiring to read | Capitals for the screen's name only | None | 2 |
| Navigation | Gold pills | Competes with the real action | Words on a line, underlined in crimson | None | 2 |
| Tables | Narrow, left-aligned, heavy header | Empty half page, cramped columns | Full width, hairlines, figures aligned right | None | 1 |
| Ratings (three-tier) | One sentence | Slow to compare | Figure and bar for each; a scouted range drawn as a range | None: same words | 1 |
| Player page | Portrait beside plain text | Unfinished | Hero panel, details in columns, rating bars | None | 2 |
| Match set-up | Raw form, file input exposed, stray full stop | Unfinished | Banner with the chosen ground, tools in one quiet row | None: same controls | 2 |
| Rain matches | Raw form, plain start button | Unfinished | Panel, four choices across, gold start button | None | 3 |
| Scenario and clubhouse art | Paintings and a repeated pavilion | Different style from the match | The match view's own painter | None | 2 |
| "Leave and go to title" | Its own strip above the page | Wastes the top of every screen | In the masthead's corner | None | 3 |
| Charts | Clear, two series, patterns | Green ground clashed with the new palette | Palette only | None | 3 |
| Phone match screen | Score, ground and controls stacked | Result squeezed into a narrow column | Result on its own line | None | 2 |

## Left as they were

The field diagram, commentary, captions, sounds, every button, shortcut, setting and word a test or screen reader depends on.

## Architecture

The page is React 19 with plain style files, built by Vite, with no graphics library. Matches run in workers: the page sends a choice and receives a finished record of the ball. The drawings read that record and the field the worker publishes. The game works offline and its content rules allow no outside files, so every picture is drawn by code.

## Screens

| Area | Screens |
|---|---|
| Start | Title, match set-up, toss, scenarios, tournaments, rain matches, career choice |
| Match | Ground, tactics, field, scorecard, commentary, analysis, settings, saves, full time, report |
| Eight-team career | Clubhouse, squad, player, office, season, statistics, stories, settings |
| Three-tier career | Home, tables, results, internationals, squad, player, contracts, scouting, history, auction |
| Tools | Player Editor, settings, about, replay viewer |

## Constraints

- Download sizes are limited by `docs/BUNDLE_BUDGETS.json`, and raising one needs the owner's approval.
- The browser tests find controls by their names and roles, so both stayed as they were.
- Hidden information, such as an unscouted rating, may not be drawn.
