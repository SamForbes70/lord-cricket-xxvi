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
- The recordings are in `apps/web/src/voices`: files of many short clips, and an index. Each file is fetched the first time one of its clips is wanted. They are stored for offline play with the rest of the game. Nothing is sent anywhere.

## The umpires

Dot and Barney have 35 lines about umpires, for wickets that need one, sixes, fours, wides, no balls and quiet moments. They name nobody, because which three of [the ten umpires](UMPIRES_AND_REVIEWS_DESIGN.md) have the match changes and a recording does not. They say only what every such ball has: a leg before was given out, and a run out or a stumping went upstairs and was out.

## Making the recordings

They were made with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), whose weights are under the Apache 2.0 licence, through `kokoro-onnx`. Neither is part of the game; only the sound is. After changing a line:

    npx tsc -b
    npx tsx scripts/voices/lines.ts > lines.json
    python scripts/voices/record.py lines.json <kokoro-v1.0.onnx> <voices-v1.0.bin> <clips folder> 0 1
    npx tsx scripts/voices/pack.ts <clips folder>

Only new or changed lines are recorded again. New clips go at the end of the last file, so the files a player already has stay the same. The unit test fails if a line has no recording, or a recording has no line.

## Measured

Before the lines of owner request 19, which are **not recorded yet**: until they are, most exchanges are read and not heard, and four unit tests fail for want of the recordings.

`npx tsx scripts/voices/measure.ts`, computer-played matches:

| | Exchanges a match | Heard | Big moments heard | Talk a match |
| --- | --- | --- | --- | --- |
| Twenty20 (12) | 103 | 88% | 100% | 8 minutes |
| One-day (4) | 159 | 87% | 100% | 12 minutes |
| Five-day (2) | 264 | 91% | 100% | 22 minutes |

The time counts every heard exchange in full, so it is the most a match could have: some are cut short or only read. What is not heard is mostly the score summaries.

Every recording was also played to a speech recogniser and compared with its words. No clip was found with a missing or wrong sentence, but it is a rough check: the recogniser writes figures as digits and mishears single words. It missed the name in 35 of the 77 lines where Barney ends on "Dot", so he may say it too softly. A second way of recording those lines did worse (52 of 77) and was dropped. The listening review is the owner's.

## Not done

- Players' names and scores out loud.
- The voices are British. The model's list has no Australian one.
