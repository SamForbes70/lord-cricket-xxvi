# Graphics design system

One idea holds the game together: a night broadcast. Navy carries the page, and the ground is the only bright thing on it.

## Files

| File | Holds |
|---|---|
| `floodlit.css` | The raw palette (`--fl-*`) and base component styles |
| `tokens.css` | Named values: type scale, spacing, surfaces, cricket colours, motion, focus |
| `broadcast.css` | The shape of things. Loaded last: seam, panels, navigation, tables, buttons, title, stills |
| `match/one-screen.css` | The live match layout |

## Colour

| Name | Value | Use |
|---|---|---|
| Page | `#091421` | Behind everything |
| Surface | `#101f31`, raised `#172a40` and `#203751` | Panels and controls |
| Text | `#f5f3ee`, muted `#b9c4d0`, faint `#8f9fb0` | Three levels only |
| Crimson | `#c8102e` | Where you are: the seam, the current tab, the lead panel |
| Gold | `#d9b465` | What you can do next, and figures that are being compared |
| Cricket green | `#11372f` | Your own side's row; the turf |
| Sky and vermilion | `#6cc5f0`, `#ff8f6b` | Boundaries and wickets, always with a word or shape as well |

Crimson is never used for text on navy: the pair has too little contrast. Every surface keeps a solid colour under any picture.

## The seam

A crimson band between two rows of stitches sits under the name of every screen. It is the game's own mark, drawn in CSS, and is used once per screen.

## Type

Barlow Condensed for names, scores and headings. Inter for reading. Capitals for the screen's name only. Figures in tables, scores and ratings have equal widths. Sizes are in rem and follow the Text scale setting. On screens wider than 2,300 pixels everything grows together.

## Shape

Corners are 3 to 8 pixels. Panels are flat with a hairline edge: no glow, no gloss. Tables are ledgers: quiet headings, hairlines, figures on the right.

## Motion

| Use | Time |
|---|---|
| Press and hover | 80 ms |
| Tabs and underlines | 180 ms |
| Screens and pictures appearing | 300 to 400 ms |

Everything is off under reduced motion, from the system or from the game's own setting. No animation holds up a control.

## Drawn grounds

`stadium/` paints every ground from its name: the same name gives the same ground. It has its own random numbers and its own clock.

| Part | File |
|---|---|
| Cameras | `camera.ts` |
| Ground, stands, light | `venue.ts` |
| Painting of the still parts | `plate.ts` |
| Figures and poses | `figure.ts` |
| The ball and the live scene | `scene.ts` |
| Quality levels | `quality.ts` |
| Stills for other screens | `StillGround.tsx`, `GroundPicture.tsx` |

Stills show an empty ground, because no match is being played there.

## Filmed scenes

`scenes/` draws short films in code: the winners' party at a season's end, the replay after some sixes and wickets, the auction room, the press interview, and the uninvited runner. The code loads only when a scene is due.

| Part | File |
|---|---|
| Shots, cuts, camera, captions | `director.ts` |
| People, faces, hands, clothes | `people.ts`, `casting.ts` |
| Crowd, ground and props | `crowd.ts`, `set.ts` |
| Confetti, fireworks, spray, camera flashes | `effects.ts` |
| The scenes | `party.ts`, `replay.ts`, `auction.ts`, `press.ts`, `streaker.ts`, `unusual-scenes.ts`, `unusual-more.ts` |
| The television review | `third-umpire.ts` (every step from the appeal to the last signal), `tracking.ts` (the lens, the path and the three lights), `ball-path.ts` (a path that fits the recorded readings, never the other way round), `review-words.ts`; played by `rain/ReviewShow.tsx`. `match/MatchReviews.tsx` watches an ordinary match for it |
| The ten umpires: which three have a match, and how they look on the ground | `umpire-list.ts` |
| The ten umpires filmed, their signals, and the third umpire's room | `umpires.ts` |
| Animals and machines of the unusual moments, and what those scenes share | `unusual-props.ts`, `unusual-company.ts`, `outfield.ts` |
| Which balls get a replay, and which matches get the runner | `moments.ts` |
| Which matches get an unusual moment, which one and when | `match/unusual-choice.ts`, beside the match and not a drawing; the list itself is `unusual-list.ts` |
| Whether a scene may interrupt the match now | `interrupt.ts` |
| Watching a match for them | `MatchReplay.tsx` |
| Playing, skipping, still picture | `ScenePlayer.tsx`, and `InlineScene.tsx` for a picture inside a page |

A new scene is a list of shots. Each shot has a name, a length, a camera move, captions, a sentence for screen readers and a drawing that depends only on the time. `ScenePlayer` does the rest: Skip, Escape, Enter, focus, reduced motion and slow computers. Camera flashes stay at least half a second apart.

A scene beside controls (`AuctionFloor.tsx`, `PressInterview.tsx`) has a place kept for it, so nothing moves. It takes no focus and no key but Escape, sends nothing to the game, and a new bid replaces it at once. The auction clock never waits for it.

The runner appears in about one match in 27, chosen from the match's public name. He changes nothing in the match, is an adult, and wears a barrel from chest to knee in every frame.

Every match has three umpires of the ten, chosen from the match's public name: two on the field, who keep their own ends, and one upstairs. A signal is a drawing at a moment from 0 to 1. Every run out and stumping is replayed and goes upstairs, and the red light always agrees with the record. In an ordinary T20 match an umpire can be wrong ([ADR 053](../decisions/ADR-053-UMPIRES-WHO-CAN-BE-WRONG.md)). Outside those and the review exhibitions no umpire says not out, and nobody asks for a review.

A review is told before the page knows how it ended. The page keeps back the whole reply that holds the answer until the film is over or skipped, so no score, commentary or sound can give it away. A wrong decision that nobody reviewed is shown after its ball, tagged "What the cameras saw", and ends on a card with what it should have been. When several overs are played at once, and with filmed scenes off, both come in words only. The umpires' form card (`match/UmpiresToday.tsx`) shows a grade in a colour and a word, never a number.

An unusual moment comes in one match in 23, never in the runner's match, and waits for the end of an over in which nothing else is happening. In a career the matches are counted from the season and round, so the moments are evenly spread and none comes back until all have been seen. It is a picture only. Every one ends on a card with the place and year of the true story, and only facts marked High in [the design](../pavilion/step13/UNUSUAL_MOMENTS_DESIGN.md) are used. The list in `unusual-list.ts` is fixed: a later wave needs a new version of the draw.

Players choose which scenes play beside Graphics quality. The choice is kept in the browser, not in a save. Show only what the record says: a replay names a fielder only when one is recorded.

## Rules for new work

1. Read what the page already shows. Do not ask the game for more, and do not show what a scout would not know.
2. A picture is decoration: hide it from screen readers and keep the words beside it.
3. "None" is not zero. Leave a missing figure as the word the game uses.
4. Use the tokens. A new colour needs a reason in this file.
