# Adult tuning (owner request 23)

Decisions: owner items 432 and 438 to 442.

The owner: "the audience for this game is 18+ R, and everything should be tuned to that", with language level B. The tone is the owner's too: "it is a deep simulation, a fun game, with a few side laughs for those in the know." The cricket leads, and the adult jokes are the side laughs.

## What was built

| Part | Where |
| --- | --- |
| 60 exchanges for Dot, Barney and Horrie: 12 each on the pub, home, sledging, the crowd and the box | `packages/projections/src/colour/pool-adult.ts` |
| How often they come, and when they may not | `#adult` in `packages/projections/src/colour/projector.ts` |
| One line of clubhouse gossip under a match report, 23 lines | `apps/web/src/career/clubhouse-gossip.ts`, `ClubhouseGossip.tsx` |
| The notice on first start, and the switch "Adult humour" in Settings | `apps/web/src/adult-humour.ts`, `TitleScreen.tsx`, `CareerApp.tsx` |

## The rules for the words

- Allowed: bloody, bugger, bastard, shit, arse, piss, bollocks. Nothing stronger.
- No line has a slot, so none can name a player, a side or a figure from a match. The only names are Dot, Barney and Horrie (and Dot's surname, once).
- The jokes are about the three in the box, about people who were never named, and about cricket in general. Nothing is said of anyone on the ground, because a player in any match may be under 18 on the day.
- No child is in any line, no sex is described, and the subjects the older lines keep off (race, religion, disability, body size and the rest) stay off.
- Gossip is about staff, committee and supporters. Never players.

`tests/unit/commentary-adult.test.ts` holds all of this. It is a word list and a check for names, not a reader: a person should still read new lines.

## How often

- At least 30 balls (five overs) apart in a T20, 45 in a one-day match and 90 in a five-day match, and none in the first 12 balls. After the gap, each quiet moment has an even chance, so some matches have fewer.
- Only in a quiet moment: never on a wicket, a boundary with its own remark, a milestone, or just after two quick wickets.
- Never near the end of a chase: not with 30 or fewer runs wanted, 30 or fewer balls left, or eight wickets down.
- Never the same one twice in a match. A line not heard in this browser comes before one that has been, as with the other lines.
- Counted over whole matches by the test: 1 to 6 in each of 12 T20s, 4 or 5 in each of 3 one-day matches, 8 and 6 in 2 five-day matches.

## Nothing but words

The commentary is worked out from the finished feed by hashing the match and the ball. It draws no random number, and the match, its events and its saves never see it. The test plays a match again and compares events and result. With the switch off, one match of each format is compared, by hash, with the words the code gave before this request: they are the same.

With the switch on, later lines in a match can differ from what they would have been, because an adult line takes the place of another. Moving the switch during a match writes that match's talk again, as the voices switch already does.

## Crowd, sledging and career news

- The game has no captions for sledging or for what the crowd shouts, so nothing was there to make rowdier. Those jokes are the sledging and crowd sections of the pool, and show where the commentary shows: the strip under the picture and the Commentary tab.
- The crowd sentences in the drawn scenes (the streaker, the party) were left alone. They describe the picture.
- Career stories are worked out each time and not saved, but every one rests on recorded facts about named players, so antics do not belong there. The match report is also worked out each time, so the gossip went under it, in both kinds of career. It is chosen from the round or the date. Nothing is saved.
- Antics by named players, or antics with a history ("the kit man again"), would need a stored list in the career save, so a new save version, and a check of each player's age on the day. Not built.

## The notice

"Adults only, 18+. Swearing and pub humour. Turn it off in Settings." It is not an official rating and does not call itself one.

It sits in the box that asks about sound, so first start still has one thing to answer, and either sound button also marks it read (`lcxxvi-adult-notice-read` in browser storage). Someone who answered the sound question before there was a notice gets it alone, once, with "Got it". It is a notice, not a gate: it does not ask for an age, and a link straight to a career or a match does not pass it.

Because it shares the box, no existing browser test needed a change, in one place or many. `tests/ui/adult-humour.spec.ts` checks both forms at 1366x768 and 390x844, by keyboard, with Quick match and Guided first match on the first screen.

## The switch, and the Brighton lines

"Adult humour" is on the Settings page and on unless switched off (`lcxxvi-adult-humour`). Off means no adult lines and no gossip.

The Brighton lines have their own cheeky section, `red.cheeky`, and one condition applies the switch to it. In `#brightonChat`:

```ts
if (this.context.adult === true && who.adult && CHEEKY_RED_LINES_ON[who.name] === true && this.#cheeky < CHEEKY_A_MATCH) ...
```

`use-lively.ts` already passes `adult`, and `continueLivelyCommentary` already compares it. The Brighton tests that expect cheeky lines pass `adult: true`.

## Recording

All 60 are recorded, and so are the older lines said another way: 195 speeches, of which 10 had a recording already, so 185 are new. `npx tsx scripts/voices/lines.ts adult` lists them. They are fetched when wanted and not stored for offline play. While recordings cannot be fetched, none of them is chosen, because it would be read and not heard.

They were checked by program only: each clip exists, is neither silent nor clipped, has a likely length, and was put through a speech recogniser. Nobody has listened to them all.

## Older lines said another way

Approved by the owner. With the switch on, these older lines are said the newer way; with it off they are word for word what they were, and their recordings stay. `ADULT_SWAPS` and `ADULT_UNTOLD` in `pool-adult.ts` hold the list.

| Older | With the switch on |
| --- | --- |
| B: Crikey! Blimey! And whatever comes after blimey! D: Quiet, usually. We could try it. | B: Crikey! Blimey! Bloody hell! D: In that order, every time. |
| B: Three in a row! Oh my goodness! Oh my giddy goodness! | B: Three in a row! Bugger me! |
| B: Nothing! Not a sausage! | B: Nothing! Bugger all! |
| B: That raced away like a dog with a sausage! | B: That's gone like a bloke who's heard his wife's car! |
| B: Not even a wide! That's just rude. (Langport, all out for nought) | B: Not even a wide! Tight bastards. |
| The card trick, and the knock knock joke | Not told |

- The replies not shown stay as they were.
- "Three in a row! You beautiful bastard!" was suggested first and dropped: it spoke to the bowler, who may be under 18.
- "Hell" is allowed in "Bloody hell" and nowhere else. The test holds both rules.
- "Tight bastards" is about the side that bowled Langport out in 1913, and nobody on the ground.
- A line is still chosen, and remembered as heard, by its older words. So moving the switch does not make an old joke new again.

## Size

Before the older lines were changed and the recordings made (the 185 new recordings are 1,024,731 bytes). Measured against a build of the same branch without this request (953e6aa). The limits were raised afterwards, within what the owner approved (item 439).

| File | Before | After | Approved limit |
| --- | --- | --- | --- |
| First load of the title screen | 1,908,625 | 1,909,689 (1,064 more) | 2,145,200 |
| lively-talk.js, raw (fetched when a match is opened) | 489,337 | 499,371 | 489,400: over by 9,971 |
| CommentaryPanel.js, raw | 16,717 | 16,815 | 16,800: over by 15 |
| ClubhouseGossip.js, raw | none | 2,817 | none: a new file |
| TieredDayReport.js, raw | 2,059 | 2,169 | 2,100 |
| All scripts, raw | 3,614,445 | 3,628,969 | 3,674,900 |

## Checks (product code at 0279177, tests at f23c85d)

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Commentary, voice clip and day report unit tests, 10 files, 145 tests | PASS |
| Chromium, one worker: adult-humour, title-front-door-cp12, e5-recommended-plain-language, first-load-budget, tiered-career-day-report | PASS. The gossip test failed once on its own way into Settings, was corrected, and passed alone |
| Chromium: match-report, lively-commentary | PASS on the same product behaviour, before the gossip lines moved to their own file |
| `npm run budgets:check` | FAIL: this request's files above, and the base branch's own growth that waits for the approved limits |
| Firefox, Windows, the whole unit suite, spoken-commentary in a browser | NOT RUN |
