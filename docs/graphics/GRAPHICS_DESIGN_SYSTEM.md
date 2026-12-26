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

`scenes/` draws short films in code: the winners' party at a season's end and the replay after some sixes and wickets. It loads only when a scene plays.

| Part | File |
|---|---|
| Shots, cuts, camera, captions | `director.ts` |
| People, faces, hands, clothes | `people.ts`, `casting.ts` |
| Crowd, ground and props | `crowd.ts`, `set.ts` |
| Confetti, fireworks, spray, camera flashes | `effects.ts` |
| The two kinds of scene so far | `party.ts`, `replay.ts` |
| Which balls get a replay | `moments.ts` |
| Playing, skipping, still picture | `ScenePlayer.tsx`, `PartyPlayer.tsx`, `ReplayPlayer.tsx` |

A new scene is a list of shots. Each shot has a name, a length, a camera move, captions, a sentence for screen readers and a drawing that depends only on the time. `ScenePlayer` does the rest: Skip, Escape, Enter, focus, reduced motion and slow computers. Camera flashes stay at least half a second apart.

Players choose which scenes play beside Graphics quality. The choice is kept in the browser, not in a save. Show only what the record says: a replay names a fielder only when one is recorded.

## Rules for new work

1. Read what the page already shows. Do not ask the game for more, and do not show what a scout would not know.
2. A picture is decoration: hide it from screen readers and keep the words beside it.
3. "None" is not zero. Leave a missing figure as the word the game uses.
4. Use the tokens. A new colour needs a reason in this file.
