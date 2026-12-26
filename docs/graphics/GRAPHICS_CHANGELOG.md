# Graphics changelog

Everything here is drawing, layout or style. Commits are on the local branch `graphics/overhaul-local`, started from 2eeb58d.

## Live match (aa798ed)

- Every ground is drawn from its name: stands, pavilion, banks, trees, sky, floodlights, advertising boards with the ground's own name, rope, big screen, mown turf and a pitch that shows its wear.
- Two cameras. The first sits behind the batter; it cuts to a high one when the ball leaves the picture.
- Batters, bowler, keeper, fielders and umpire are posed figures in the clubs' kits, with skin and hair that match their portraits and the shirt numbers used elsewhere.
- The ball flies, bounces and throws a shadow, following the line, length and direction the game recorded.
- The crowd wears both sides' colours and stands for boundaries and wickets. The umpire signals. Stumps break when the record says bowled, stumped or run out.
- The result word, key-moment banner and big screen wait 1.25 seconds, so the picture does not give the ball away. The words are on the page at once for screen readers, and no control waits.
- The field diagram is now the corner map. It is unchanged for keyboard and screen-reader use.
- New setting, Graphics quality: Automatic, Ultra, High, Medium, Low, Field map only. Automatic steps down after two slow balls, to the next level that draws a smaller picture.

## Every screen (33beabd, d88874b)

- New palette and shared style: see `GRAPHICS_DESIGN_SYSTEM.md`.
- Title: the ground fills the page.
- Toss, match set-up, scenarios and the clubhouse show the painted ground in place of older pictures.
- Three-tier ratings have a bar under each figure. A scouted range is drawn as a range. The sentence is the same, character for character.
- Three-tier player page: hero panel, details in columns.
- Squad table: columns as wide as their words. Tables fill the page.
- Match set-up: file tools in one row; a stray full stop on its own line is gone.
- Rain matches: one panel, four choices across.
- Match report: larger headline and scores.
- Phones: the result has its own line in the score bar; it was squeezed into a narrow column.
- Very large screens: text and controls grow together.

## Match card, captions and full time (e3e6a96 to 085e188)

- Batter against bowler, with portraits and figures so far, in the empty space beside the controls.
- The corner map shows the bowler running in.
- The caption and the last ball's mark wait for the picture with the big call.
- Full time stands in front of the ground it was won on.
- Scouted ranges, chosen buttons, panel gaps and the three-tier masthead tidied.

## Faults found in my own work and corrected

- Vertical "Leave and go to title" button.
- "Ready for the toss" cut off on phones.
- Second card lower than the first on the Office page.
- Loose letter spacing from a font feature applied to all text.
- Low, Medium and High drew the same picture at 1366 by 768, so the automatic step changed nothing. Low now draws under half the pixels, and levels that would change nothing are skipped.
- One drawing file read club names through the career service. It now reads the plain world file, and `tests/unit/graphics-isolation.test.ts` watches for this.

- Until a crest loaded, its stand-in added the club's initials to a table's words. It is now a plain shield.
- Key moments flashed the first theme's cream over the navy panels.
- Team names in tournament tables looked like tiny column headings.

## World editor

The main game's world editor and typed height and weight were merged in. The title has room for the seventh card.

## Files

No dependency was added. No image, font or sound was added. `git diff --name-status 8c972b2` gives the exact list.

- New: `apps/web/src/stadium/` (`camera.ts`, `figure.ts`, `plate.ts`, `scene.ts`, `venue.ts`, `quality.ts`, `StadiumView.tsx`, `MatchStadium.tsx`, `GroundPicture.tsx`, `StillGround.tsx`, `GraphicsQualitySelect.tsx`), `match/DuelCard.tsx`, `tiered/Ratings.tsx`, `broadcast.css`, three unit tests, `docs/graphics/`.
- Changed: `main.tsx`, the title, home, rain, scenario, editor picker and three-tier screens, `MatchCanvas.tsx`, `MatchMomentBanner.tsx`, `LiveFieldPanel.tsx`, `ground-art.ts`, `TeamCrest.tsx`, and the style files.
- `tiered/tiered-runtime.ts`: one settings row, "Graphics quality".

## Known limits

- A ball's sound plays when the ball is asked for, before the bat meets it in the picture.
- Charts took the new palette but kept their shapes.
- On phones the ground is a narrow strip while a batter or bowler is being picked.
