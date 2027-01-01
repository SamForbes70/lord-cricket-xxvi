# Spoken commentary

Owner request 17, items 362 and 363. Dot Hathersedge and Barney Trundlewick, now two former champions, are heard as well as read. Whether they are funny, and whether the voices are good enough, is for people to decide; no test here claims it.

## What the player gets

- In a match with Lively commentators, the exchange on the screen is also spoken, one voice after the other, just after the picture shows the ball.
- A wicket or any other big moment cuts in on whatever is being said. A joke or a story never does: if somebody is talking, it is only read.
- The crowd drops under the voices. Mute, the commentary volume and leaving the tab all silence them. Nothing speaks before the first click, or while several overs are played at once.
- "Dot and Barney speak" is in the match's sound settings and in the career settings. It is on by default and kept in the browser (`lcxxvi-commentators-voices`).
- The older setting that reads each ball in the computer's own voice still works, and keeps quiet while Dot and Barney speak.

## How it works

- A recording is the same every time, so a line with a name or a score in it cannot be recorded once. With the voices on, `packages/projections/src/colour/projector.ts` first chooses from lines without either: the fixed lines there already were, and those in `pool-spoken.ts`, `pool-match.ts` and the `pool-yarns-*.ts` files, written for this. If a section has none left it falls back to a written line, which is read and not heard. The words on the screen are always the words spoken.
- Voices on or off, lines not heard before come first ([how](COMMENTARY_VARIETY.md)).
- It is display only. No engine, result, save or random draw is involved.
- The recordings are in `apps/web/src/voices`: files of many short clips, and an index. Nothing is sent anywhere: they come from the game's own address, which is all the page's security policy allows.

## Stored, or fetched when wanted

- `voices-N.bin` holds the lines recorded before owner request 19. They are stored for offline play with the rest of the game, and each file is fetched whole.
- `voices-more-N.bin` holds every newer line. These files are left out of the offline copy (`apps/web/vite.config.ts`). The game asks only for the part with the clip it wants, a few kilobytes. A server that does not know about parts sends the whole file, and the clip is cut out of it; the servers in the Windows zip do that, from the player's own disk.
- A clip that has been fetched is kept in the browser (`lcxxvi-voices-kept`) while at least 100 MB of the browser's allowance is left over, so that saved matches never go short. "Reset game data" clears it.
- A clip that cannot be had is read and not heard. So is one that is not ready when the next ball comes, or four seconds after its moment. Neither is an error.
- Once a clip cannot be fetched, the commentators choose among the stored lines first, from the next entry of the match on, until a clip can be fetched again. The words already said stay, after a reload too: where the change came is kept for each match (`lcxxvi-commentary-at-hand`). So the first line after the connection goes is silent. Lines kept from earlier matches do not count as stored for this, though they are heard if they come up.
- Two tabs showing the same match while the connection goes can choose different words from then on, until one is reloaded.
- In the Windows zip every file is in the game's own folder, so every line can be heard with no connection. `tests/ui/voices-from-folder.spec.ts` serves the built files as the zip does, and plays every one.

## The umpires

Dot and Barney have 35 lines about umpires, for wickets that need one, sixes, fours, wides, no balls and quiet moments. They name nobody, because which three of [the ten umpires](UMPIRES_AND_REVIEWS_DESIGN.md) have the match changes and a recording does not. They say only what every such ball has: a leg before was given out, and a run out or a stumping went upstairs and was out.

## Making the recordings

They were made with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), whose weights are under the Apache 2.0 licence, through `kokoro-onnx`. Neither is part of the game; only the sound is. After changing a line:

    npx tsc -b
    npx tsx scripts/voices/lines.ts > lines.json
    python scripts/voices/record.py lines.json <kokoro-v1.0.onnx> <voices-v1.0.bin> <clips folder> 0 1
    npx tsx scripts/voices/pack.ts <clips folder>

Only new or changed lines are recorded again. New clips go at the end of the last `voices-more` file, so the files a player already has stay the same. `BIT_RATE` in `pack.ts` is the only place the sound quality is set: change it and run the last command again. `RESPELLED` in `record.py` holds the words the voice says wrongly as they are written. It changes nothing on the screen; delete a clip to have it recorded the new way. The unit test fails if a line has no recording, or a recording has no line.

## Measured

`npx tsx scripts/voices/measure.ts`, computer-played matches, with every line recorded:

| | Exchanges a match | Heard | Big moments heard | Talk a match |
| --- | --- | --- | --- | --- |
| Twenty20 (12) | 103 | 93% | 100% | 10 minutes |
| One-day (4) | 159 | 93% | 100% | 15 minutes |
| Five-day (2) | 264 | 96% | 100% | 26 minutes |

The time counts every heard exchange in full, so it is the most a match could have: some are cut short or only read. What is not heard is mostly the score summaries.

There are 6,645 clips at 16 kbit/s (item 409 of the [decision log](../../decisions/OWNER_DECISIONS_2026-12-07.md)): 1,238 stored with the game, 7.3 MB, and 5,407 fetched when wanted, 34.0 MB. The last 367 are 182 for the Brighton lines ([BRIGHTON_DADS_AND_LADS.md](BRIGHTON_DADS_AND_LADS.md)) and 185 for the adult lines ([ADULT_TUNING.md](ADULT_TUNING.md)). The Windows zip holds all of them: it was 33.8 MB with 5,264 clips and should be about 43 MB now (worked out, not built). For a player who has heard nothing before:

| | Fetched in the first match | Heard with no connection all match |
| --- | --- | --- |
| Twenty20 (8) | 0.9 MB | 86% |
| One-day (3) | 1.3 MB | 82% |
| Five-day (2) | 2.4 MB | 75% |

The 4,086 clips recorded for request 19 were measured and played to a speech recogniser. None is clipped, too quiet, or of an implausible length, and none has a pause of a second. No clip was found with a missing or wrong sentence. It is a rough check: the recogniser writes figures as digits, spells names its own way ("Heathersedge", "Trundalwick", "Syon Mills") and mishears single short words. It cannot say whether a line sounds natural. In the first set it missed the name in 35 of the 77 lines where Barney ends on "Dot", so he may say it too softly. The listening review is the owner's.

The 1,078 clips recorded for item 419 and the new cricketers were checked the same way, with the same result. The sounds the voice is given were also searched for words it spells out letter by letter. Three of them had such a fault or a wrong vowel ("Mmmf!", "Shh!", "OW!") and were recorded again. So was one earlier clip, Dot's "Hm?", which was said as the letters H and M.

## Not done

- Players' names and scores out loud.
- The voices are British. The model's list has no Australian one.
