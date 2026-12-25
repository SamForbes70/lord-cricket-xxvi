# Graphics upgrade plan

24 December 2026. Status: **proposal, waiting for the owner's choice of direction.** Nothing here is built in the game.

Owner's words after playing: "The graphics are naff. When are we upgrading them?"

Three directions were drawn as working HTML mock-ups of the same three screens (title, live match, three-tier career home) at 1920x1080 and 1366x768, with the live match also at 390x844. All of it is original code-drawn work (canvas, SVG and CSS). The mock-ups are not committed; the contact sheets go to the owner with this plan.

## What is wrong today

Seen in a production build of `cf3dae8`, headless Chromium.

| What the player sees | Evidence |
| --- | --- |
| The match has no ground | The ball view is a circle 300 px wide, about 4% of a 1920x1080 screen. No stands, crowd, sky, light or weather. Players are dots |
| The live screen reads as a form | 5,276 px long at 1920 wide and 5,755 px at 1366. The ball, the score and the next decision compete with lists of settings |
| The title does not sell a sports game | Two flat figures stand over a dimmed painting in a box; most of a 1920 screen is empty |
| The three-tier home has no picture | Stacked text panels: no crest, no face, no ground, no league shape |
| Every screen looks the same | Dark green panels with gold edges, whichever club is playing |
| One painting does every job | `apps/web/src/art/aster-quay.webp` is the only one |

The register already records parts of this: CD-009 (portraits), CD-025, CD-029 (no mark), CD-033 (one painting for eight grounds), CD-034 (flat figures) and CD-035 in [CREATIVE_DEFECT_REGISTER.md](CREATIVE_DEFECT_REGISTER.md). The project's own score for original visual identity is 5.5 out of 10 ([CREATIVE_PRODUCTION_REPORT.md](CREATIVE_PRODUCTION_REPORT.md)). The Floodlit work ([VISUAL_OVERHAUL_PLAN.md](../../design/VISUAL_OVERHAUL_PLAN.md)) made the panels consistent; it did not put cricket on the screen.

## The three directions

**A. Night broadcast.** The ground fills the screen, seen from behind the batter: dusk sky, light towers, two-deck stand, crowd, boundary boards, mown stripes, players in club kit with shadows. The ball has a flight, bounce, shadow and trail, and a six lights the boards and the scoreboard. The score, players and buttons sit in one bar below. One delivery is animated.
- Strength: the biggest change from today, and the match becomes the thing you look at.
- Weak: the figures are simple shapes that look stiff up close, the title batter most of all. The crowd repeats. It needs the most building.

**B. Summer poster.** A printed summer poster: flat inks, paper grain, a picket fence, gums, a harbour, a painted scoreboard. The three tiers are the three decks of a grandstand.
- Strength: the most distinctive, the most Australian, and the style where simple figures look deliberate.
- Weak: less tense for a night chase. A light theme means restyling every screen.

**C. Matchday from above.** A drone view with long shadows, a very large score, club colour blocks, and shirts for all 24 clubs on the career home.
- Strength: clearest to read, closest to the current ball view, and the tier ladder is the best of the three.
- Weak: from above, players are small and have no faces. It is the least dramatic, and the title shadow does not read clearly as a batter.

## Recommendation

**A, with two loans:** B's daylight palette and grounds for day matches, and C's rail of 24 shirts for the tier ladder. A fixes the worst fault (no cricket on the screen) and suits T20 at night. This is a design judgement from mock-ups; no player has tested any of them.

## Build stages

Ordered by visible effect for the effort. Sizes are [Inference]: S is one pull request, M two or three, L four or more. Each stage ships on its own.

| Stage | What the player gets | Size | Notes |
| --- | --- | --- | --- |
| 1. Crests and kits | A drawn emblem and a shirt for every club, used on tables, fixtures, squads and the match | S to M | Replaces two initials on a shield. Colours come from the world's club colours. National sides follow [REAL_NATIONS_INTERNATIONALS_DESIGN.md](../step5/REAL_NATIONS_INTERNATIONALS_DESIGN.md); no real emblem is copied |
| 2. Portraits | Larger busts with more faces, hair, ages and club kit | M | Must stay stable for a player across a save |
| 3. Grounds | A drawn ground behind the title, fixture and result screens, with day, dusk and night | M | Stand, skyline and light chosen from the ground's name, as `ground-art.ts` does now |
| 4. The match view | The full-width ground with fielders, ball flight and shadows; score bar below; lists move behind tabs | L | The largest gain and the largest risk. The top-down view stays as a player option |
| 5. Moments | Four, six, wicket, fifty, hundred and result, staged in the ground | S to M | Uses the existing moment list in `match-moments.ts` |
| 6. Menus | New title, career home and match-day screens; then squad, contracts and scouting | M to L | The tier ladder arrives here |

If the owner wants the match to change first, stage 4 can go straight after stage 1. It needs the kits, but not the portraits.

### Stage 1 as built: crests and kits

All drawing is code in `apps/web/src/club-art/`, loaded as one file the first time a crest, shirt or portrait is on screen. Screens use the small wrappers in `apps/web/src/world/`: `TeamCrest`, `PlayerPortrait`, and `ClubKit`, `ClubBanner`, `MatchUp` and `PlayerShirt` in `ClubArt.tsx`.

- Art follows the club's shown name when the name is a known one, and the team id otherwise. A renamed club keeps its own art, and edited colours recolour it.
- To add a club: draw an emblem in `motifs.ts` and add a row in `designs.ts`. `tests/unit/club-art.test.ts` checks that no two clubs share an emblem, or a pattern and collar within a world.
- `kit.ts` holds shirts as plain paths and colours with no React, so the match view can paint the same kits on a canvas. `matchKits` puts the second side in its alternate shirt when the colours clash.
- Shirt numbers are decoration, worked out from the player's id. No save stores one.
- The three-tier view does not carry club colours, so those screens use the first world's colours by team id, and colours edited in a three-tier edit set do not reach the art after the club is picked.
- Nothing moves, so reduced motion needs no separate version. The art is hidden from screen readers wherever the name is written beside it.

## Download size

- Measured, unminified drawing code: A is 21.2 KB gzip (shared drawing 8.2, title figure 2.6, ground 5.6, animated match 4.9). B adds about 6.2 KB and C 5.2 KB to the shared 8.2.
- Finished code covering every shot, ground and weather would be larger: 40 to 70 KB gzip [Inference].
- `main.js` is about 339 KB gzip against a budget of 350 KB, and `TieredCareerApp.js` about 15.4 KB against 15.5 KB. The match view must therefore load as its own file, and the career home will need a budget raise. **Raises are the owner's decision**; each stage would report its measured size first.
- No new fonts: the mock-ups use only the two already in the game. Code-drawn art adds no image files.

## Performance

Measured on mock-up A in headless Chromium, with no graphics card, one core, on a shared machine that was busy at the time:

| Screen | Drawing code per frame, middle and 95th percentile | Time between frames, middle and 95th percentile | Page ready |
| --- | --- | --- | --- |
| 1920x1080 | 3.1 ms, 12.2 ms | 33.4 ms, 83.3 ms | 0.9 s |
| 1366x768 | 3.2 ms, 7.3 ms | 16.7 ms, 33.4 ms | 0.8 s |

So it ran at about 60 frames a second at 1366x768 and about 30 at 1920x1080 here. An ordinary laptop with graphics acceleration should do better [Inference]; **it has not been measured on one.** Rules for the build:

- Draw the ground once and keep it; redraw only players, ball and effects. Prepare it before the first ball, because it takes most of a second here.
- Stop drawing when the ball is dead or the tab is hidden.
- A "simple view" setting, and an automatic drop to it when frames run long.
- One early version took over 200 ms a frame because each shadow used a second canvas. A frame-time check belongs in stage 4.

## Accessibility

| Text on background | Contrast |
| --- | --- |
| A: white on the bar; muted text on the bar; button text on gold | 18.8; 10.7; 10.5 |
| B: navy on paper; muted text on paper; white on the red button | 11.7; 5.8; 5.0 |
| C: white on green; black on lime; white on orange | 6.5; 16.2; **3.8** |

C's white on orange is below the 4.5 needed for small text and would have to change. These are flat colour pairs; text over a drawn ground needs a solid strip behind it and a check in place.

- **Reduced motion:** no camera movement, confetti or flight; the finished picture is shown at once. The mock-up of A does this.
- **Colour is never the only cue:** fours and sixes carry the number, the striker has a marker, form shows W and L, and relegation places carry words.
- **Kits must differ from each other and the grass.** In the stored 24-club world, 17 of the 276 pairs of main club colours are hard to tell apart (colour difference under 15, CIE76), and some are greens that sink into the grass. Matches need a second shirt chosen by rule, and a light outline on players.
- The canvas stays hidden from screen readers. The spoken ball caption, the scorecard and keyboard control stay as they are.

## What must not change

- Match engines, world generator, probabilities and results. The view reads the committed ball record, as [MATCH_CANVAS_2D.md](../../design/MATCH_CANVAS_2D.md) sets out, and sends no command.
- Save formats. A look is worked out from ids and colours already stored; nothing new is saved.
- The side of the ground a shot is drawn on ([ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md)). Where the record does not say something, such as a ball's exact height, the picture must not state it as fact.
- Offline play, and no downloaded art, real logos, real kits or real likenesses.

## What code-drawn art cannot reach

- Faces a player would remember or believe in. Code gives tidy, similar, cartoon faces.
- Natural bodies: cloth, muscle, weight in a cover drive. Figures work at match distance, not in close-up.
- The feel of a real place: weathered brick, evening haze, a crowd of individuals.

Painted or generated images would lift, in this order:

| Use | Images | Size to ask for |
| --- | --- | --- |
| Title key art, with a batter | 2 (landscape and portrait) | 2560x1440 and 1080x1920 |
| Grounds, no players or text | 8 for tier 1; 24 for every club; double for day and night | 2560x1440 |
| Portraits for the invented stars | 2 | 1024x1280 |
| Portrait set shared by other players | 48 to 96 | 512x640 |

- The smallest set worth having is **12 images**: 2 title, 8 grounds, 2 stars.
- At the present size of about 250 KB a painting, 12 images would add about 3 MB, and 24 grounds alone about 6 MB [Inference].
- The live match should stay code-drawn even then, because it has to follow the ball.
- **No image was generated and no price is given here.** Spending would reverse the owner's standing decision, "Everything stays free" ([OWNER_DECISIONS_2026-11-13.md](../../OWNER_DECISIONS_2026-11-13.md)), so it needs a new one. The licence check in [GROUND_ART_PROMPTS.md](../../design/GROUND_ART_PROMPTS.md) would apply.

## Questions for the owner

1. **Which direction?** (a) A, with B's day grounds and C's shirt rail; (b) A alone; (c) B; (d) C. *Recommended: (a).*
2. **Spend on images?** (a) No, stay free and code-drawn, and look again after stage 3; (b) the set of 12, once a price is quoted; (c) all grounds and portraits. *Recommended: (a). It costs nothing to decide later, and stages 1 to 5 do not depend on it.*
3. **What comes first?** (a) The order above; (b) crests and kits, then straight to the match view. *Recommended: (b), because the match is where the game looks weakest.*
4. **Bundle budgets?** (a) Allow a separate match-view file and bring each measured raise for approval; (b) hold today's limits, which rules out most of stage 6. *Recommended: (a).*
