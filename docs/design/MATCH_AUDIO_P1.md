# Match audio (P1 item 4)

Owner's production directive, P1 item 4: real match audio. Branch `p1/match-audio`, draft pull request, based on `main` at `0195be4`. An audit of the sound the match makes today, then a bounded upgrade. Self-assessed by the agent that built it: **not acceptance and not a listening test**. The container has no audio output, so nobody has heard any of this; statements about how it sounds are [Inference] from the synthesis parameters. Loudness figures are either computed from the gain values in code or measured from the mixed signal in headless Chromium, and say which.

Code revision `5b130ca` (this note and the evidence are in the commit after it). Display and audio only: no change to the engines, models, AI, random draws, commands, worker protocol, contracts, schemas or saved formats. `npm run vectors:check` passes. **No music** was added, chosen or changed: music is the owner's decision (CD-043).

## Audit (on `main` at `0195be4`)

What the match played, and when:

| Event | Sound before this pass |
| --- | --- |
| Dot ball (any: leave, block, edge, wide) | one triangle "boop" 210 to 120 Hz, 65 ms |
| Runs off the bat (1, 2 or 3) | one triangle knock 340 to 165 Hz, 95 ms |
| Four | triangle knock and 0.65 s of band-passed white noise at 1.1 kHz |
| Six | sawtooth strike and 0.9 s of band-passed white noise at 1.3 kHz |
| Wicket (every kind) | square wave 610 Hz, triangle 390 Hz, 0.7 s of noise |
| Milestone, over, innings, result | sine chords; noise for milestone and result |
| Moment stings (CP09) | short sine or triangle figures, 0.16 s after the cue |
| Crowd murmur | a 2 s brown-noise loop at a fixed level (`ui-sound.ts`) |

Missing or weak:

1. **Bat on ball did not depend on the shot.** The recorded trajectory (ground, aerial, edge) and whether the bat touched the ball were ignored: a leave, a forward block and a thick edge all made the same tone, and a pure tone does not read as willow [Inference].
2. **Every wicket made the same sound.** Bowled, lbw, caught, run out and stumped were one square-wave blip (harsh at the top end [Inference]) and a noise burst. No stumps-and-bails sound for a bowled, no pad for an lbw.
3. **No appeals, no groan for a dropped catch.** The record has `dismissalKind` and `fieldOutcome` (`DROP`); neither was used. (Appeals that were turned down are not in the record at all, so they cannot be sounded without an engine change; see owner items.)
4. **Crowd swells were white noise** through one band-pass: a hiss more than a crowd [Inference]. No applause.
5. **The crowd bed was fixed:** the same level in the powerplay, the middle overs and a close finish, and the same in a T20 and a five-day match.
6. **No mixing.** Every cue connected straight to the speakers with its own gain; the crowd bed ran in a **second audio context** (`ui-sound.ts`) that nothing could duck; there was no limiter, so overlapping tails from quick clicks could sum past full scale [Inference: computed worst case 0.65 + sting + bed]. The bed did not dip under a wicket, a boundary or spoken narration.
7. **The bed ignored the first-click rule.** It created its own context as soon as a live match drew with sound left on, before any click (browsers hold it suspended [Inference]).
8. **The last ball of an over lost its sound.** On a single step the dispatcher plays the newest cue, which on the sixth ball is the over bell: a six or a wicket on the last ball of an over made only the bell. Measured in headless Chromium before the fix: 14 of 90 balls reported `OVER_BELL` instead of their own sound.
9. **The bed could not be switched off** without silencing the boundary crowd as well (crowd volume 0).

## What changed

All synthesised in the browser from oscillators and deterministic noise (a 32-bit LCG; nothing calls `Math.random`). No recorded, downloaded or generated audio files.

1. **Sound design as data** (`apps/web/src/match/match-sound-design.ts`, pure). `soundPlanFor(cueKind, facts)` returns the layers of a sound (tone or filtered noise, each with delay, attack, decay, level and the volume slider it follows) and how the crowd bed ducks under it. The facts are the ball's recorded `batRuns`, `boundary`, `legality`, `trajectory`, `dismissalKind` and `fieldOutcome`, read from the field presentation the match screen already receives (`recentHighlights`, by event sequence). Without facts a cue makes the standard sound of its kind.
   - **Bat by contact:** `NONE` (no stroke and nothing off the bat: the keeper's gloves), `DEFENCE` (dull and short), `PUSH`, `MIDDLED` (bright crack, ringing body, low knock), `LOFTED` (fuller and longer) and `EDGE` (thin, high nick, then the gloves). Each is a short band-passed noise crack plus two or three decaying sine modes.
   - **Wicket by dismissal:** `STUMPS` (bowled, hit wicket: wood knock and three bails clicks), `PAD_APPEAL` (lbw: low pad thud, then a rising two-band shout as an impression of an appeal, not a voice), `CATCH` (the edge or lofted crack, then the crowd) and `BAILS` (run out, stumped). Each is followed by a crowd swell.
   - **Crowd:** swells in two voice bands and a low rumble with applause from a fixed table of claps (fours 8, sixes 12, milestones 10, result 16). A dropped catch adds a falling "ooh".
   - The bell, innings chord, milestone triad, result arpeggio and interface click keep their notes, now with a short attack so they do not click on.
2. **One mixer** (`audio-manager.ts`). Cues, moment stings and the crowd bed sum into one master gain, then a `DynamicsCompressorNode` used as a gentle limiter (threshold -3 dBFS, ratio 20, attack 2 ms), then the speakers. Each layer's gain is its level x its slider x 0.45. Every cue plan is scaled down (never up) so its summed peak stays at or under 0.6 (-4.4 dBFS) at 100% volumes; the worst case of a cue, a moment sting and the crowd bed together stays under full scale before the limiter (unit test).
3. **Ducking.** The bed dips to 30% under a wicket, 50% under a boundary, milestone or dropped catch, 35% under the result, and to 50% while narration is spoken (about 0.35 s a word), then glides back.
4. **Crowd bed by phase** (`ambienceProfile`). A 4 s deterministic loop (the old murmur, a band of chatter with slow drift, a few distant claps), low-passed at 2.4 kHz. Level: 0.085 x phase multiplier x crowd volume. T20 powerplay 1.08, middle overs 0.9, death overs 1.18, a close chase 1.28 (runs needed within two a ball of the last 36 balls); one-day the same shape at 0.9 of it; red ball a steady 0.7. At defaults that is about -25 to -30 dBFS [computed]. **Reduced motion** (system setting or the match's Reduced motion) keeps the bed steady with no lifts above the format's base [a judgement, not a stated requirement]; a **batched advance** (Finish innings, Finish match, the CP04 quiet state) halves it.
5. **The bed follows the same rules as the cues:** silent while muted or at zero crowd volume, nothing before the first click or key press, paused in a background tab, fades out at the result. It has its own switch in the mixer, **Crowd ambience under live play**, stored per browser under `lcxxvi-crowd-ambience` (on by default, which keeps the old behaviour that the murmur plays whenever sound is on). This is a new display key like the moments setting; it is never part of a save or export, and the `LC_AUDIO_PRESENTATION_V1` preferences object is unchanged.
6. **Last ball of an over:** on a single step, the ball's own sound plays first and the bell 0.45 s after it, as one plan under the same ceiling. The caption and the cue decision stay the bell's, as before; a fast-forward (Finish over and longer) still plays one cue.
7. **Panel record for tests:** `data-last-sound` is `<cue kind>:<sound>:<status>`, `data-last-sound-bell` is `true` when the bell followed, and `data-ambience` is `<status>:<phase>`. The mixer shows "Crowd ambience: Playing (death overs)" and similar. The status pill, captions, volumes and the PLAYED, MUTED_OR_ZERO_VOLUME and fallback statuses are unchanged; the bed adds `OFF`, `PLAYING`, `AWAITING_GESTURE`, `BACKGROUND_TAB_SUPPRESSED` and `UNAVAILABLE` for itself.

`ui-sound.ts` keeps the menu click; its `CrowdAmbience` class is removed (the manager plays the bed) and `crowdBed` is re-exported from the sound design module.

## Asset ledger and byte cost

No third-party audio is used, so there is no source URL, author or licence to record beyond the project's own. The ledger the repository uses for audio is the provenance manifest in `packages/projections/src/audio-cues.ts` (`ORIGINAL_AUDIO_PROVENANCE_MANIFEST`, shown in the mixer). Its ten rows are updated: titles and `synthesisProfile` describe the new synthesis and its variants, `durationMs` is each kind's longest variant (a unit test keeps it in step), and each `sha256` is recomputed from the row as before. Asset ids keep their `-v1` names (they name the cue slot, and the cue contract and tests refer to them); origin stays `ORIGINAL_PROCEDURAL_SYNTH`, licence `MIT_ORIGINAL_LORD_CRICKET_XXVI`.

Why no downloaded files: the manifest contract (`AudioAssetProvenanceSchema`) admits only `MIT_ORIGINAL_LORD_CRICKET_XXVI`, so a CC0 or CC-BY file could not be recorded without widening a contract under a new version, which this pass may not do; and a recording cannot be checked by ear here. OpenGameArt and Freesound answered from the container (HTTP 200); kenney.nl and sonniss.com were refused by the proxy (403). Procedural synthesis was used instead, as the directive prefers.

**Byte cost:** the whole built web app grew from 5,242,016 to 5,255,469 bytes, **+13,453 bytes** (all code; no audio files), measured with `find apps/web/dist -type f | xargs wc -c` after `npm run build` on `0195be4` and on this branch. The crowd bed is generated in memory when sound first plays (4 s mono, about 0.7 MB of float samples at 44.1 kHz), not shipped.

## Nominal loudness [computed from the plans]

Peak bound of each sound (summed layer peaks) at the default volumes (effects 75, crowd 55) and at 100%: dot `DEFENCE` -11.6 / -9.1 dBFS, keeper's gloves -15.5 / -13.0, edge -14.5 / -12.0, push -9.8 / -7.3, middled -7.1 / -4.6, lofted -6.9 / -4.4, four and six -6.9 / -4.4 (the crack; the crowd follows the crowd slider), wicket stumps -9.6 / -7.1, lbw -11.8 / -7.7, caught -6.9 / -4.4, bails -12.7 / -7.7, over bell -10.9 / -8.5, milestone -9.6 / -4.4, result -9.6 / -4.4, click -22.1 / -16.1. Bed at defaults: T20 middle overs -27.5, close chase -24.5, red ball -29.7.

**Measured in headless Chromium** (`scripts/p1-audio-capture.mjs`, an `AnalyserNode` tapped onto the context's destination by an init script; the game unchanged): over 90 balls at default volumes the highest sample reaching the speakers was **0.302 (-10.4 dBFS)**; per sound, the highest was lofted 0.30, caught 0.29, middled four 0.21, stumps 0.19, push 0.17, over bell 0.17, edge 0.10, gloves 0.07. In headless Firefox the tap read 0 throughout (it seems not to render without an audio device [Inference]), while every cue still reported PLAYED.

## Tests

- **Unit** (`tests/unit/match-audio-p1.test.ts`, 22 tests): the contact and dismissal mappings; plans by cue and facts, including a dropped catch and the lbw appeal; purity; every layer well formed (no resonant low-pass); no cue over the 0.6 ceiling at full volume; cue + sting + bed under full scale; each layer following its own slider; duck depths; the bed's phase, calm, quiet and range; the bed silent when muted, at zero crowd or switched off; the bed loop deterministic, bounded and seamless; the manager's bed status through mute, the first click, a phase change (one source), a background tab, the switch and zero crowd volume; a single master limiter as the only path to the speakers; the ball's recorded sound played, the bed ducked and brought back, muted status and caption unchanged; a boundary at zero effects volume playing only its crowd; the bell after the ball's sound on a single step and not in a fast-forward; the manifest valid and its durations in step; and in a live T20 through the real controller, the facts present for every ball cue of 30 or more balls, with more than one bat sound.
- **Browser** (`tests/ui/audio-p1-match.spec.ts`): with sound on, the bed plays under live play, each ball reports `<kind>:<sound>:PLAYED`, a wicket reports one of the four wicket sounds, the last ball of an over reports its own sound with the bell, the bed switch gives `OFF` and back to `PLAYING`, crowd volume 0 and Mute all give `MUTED_OR_ZERO_VOLUME`, and a muted ball still captions; muted by default, balls record `MUTED_OR_ZERO_VOLUME` and the bed stays silent. The existing `audio-cp09.spec.ts` and `audio-stage8.spec.ts` pass unchanged.

## Real-browser check

`scripts/p1-audio-capture.mjs` against a served build of this branch, 90 balls of an exhibition T20 with sound on, 1366x768, in Chromium and Firefox from `/opt/pw-browsers`. Results in [`match-audio-p1/`](match-audio-p1/):

- Chromium: 90 of 90 balls `PLAYED`; sounds heard by the panel: push 19, defence 26, gloves 10, edge 5, lofted dot 6, lofted single 6, middled single 3, middled four 4, lofted four 4, six 1, dropped catch 1, wicket stumps 3, caught 1, lbw 1; no `OVER_BELL` alone (14 over ends reported their ball). Bed `PLAYING:POWERPLAY` from ball 1, `PLAYING:MIDDLE` from ball 36; switched off `OFF:MIDDLE`; muted `MUTED_OR_ZERO_VOLUME:MIDDLE`; no page or console errors; no sideways scroll at 390x844.
- Firefox: 90 of 90 `PLAYED`, the same bed states and panel texts, no errors.
- Screenshots (looked at): `01-audio-panel-sound-on_chromium.png` and `_firefox.png` (mixer open, "Crowd ambience: Playing (middle overs)"), `02-audio-panel-muted_chromium.png` ("Silent (muted or crowd volume at zero)"), `03-audio-panel-mixer_390x844_chromium.png` (before the match: "Off (no live match)"). Metrics: `p1-audio-metrics_chromium.json`, `p1-audio-metrics_firefox.json`.

## Limits and owner items

- **Music (CD-043): owner decision, not attempted.** No title, menu or match music was added or chosen.
- **Listening test: NOT RUN.** Nobody has heard these sounds. A person should listen to every variant at default and full volume on headphones and laptop speakers, in Chromium and Firefox, and to the bed through a whole T20 and a red-ball session. Whether the noise-and-sine bat reads as willow, and the two-band shout as an appeal, is a judgement for a person.
- **Appeals that are turned down** are not in the delivery record, so only lbw wickets get an appeal. Sounding not-out appeals would need the engine to record them: an engine decision for the owner.
- **Crowd size** is not in the match data (no attendance or ground capacity), so the bed follows format and phase only.
- **Free recorded assets** were not used: the provenance contract only admits original MIT assets. Using CC0 or CC-BY recordings would need a new provenance version with source, author and licence fields: an owner decision.
- Super overs, rain-shortened matches and scenarios use the same controllers and audio manager [Inference: not played through in this pass]. The one-day and red-ball beds are unit tested, not played in a browser.
