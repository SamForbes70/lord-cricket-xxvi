# Lively commentary

Two invented commentators now talk over the ball-by-ball feed in a match's Commentary tab. Dot Hathersedge is a dry old champion bowler. Barney Trundlewick, a former captain, shouts. Horrie Puddifoot, the groundsman, drops in. Whether they are funny is for people to decide; no test here claims it.

They can also be heard: [spoken commentary](SPOKEN_COMMENTARY.md). They remember what this browser has heard and do not say it again until they must: [commentary that does not repeat itself](COMMENTARY_VARIETY.md).

## Settings

"Commentators" sits beside "Commentary" in the match settings and in the career settings. Lively is the default. Classic is the feed on its own, with nobody talking over it. The choice is kept in the browser (`lcxxvi-match-commentary-style`). In Brief, Lively keeps the big moments and the summaries and drops the chatter. Off is still off.

## How it works

- The feed (`packages/projections/src/commentary.ts`) keeps its schema, and its T20 and one-day text is unchanged. Its five-day text was corrected from the second innings on: the side batting, the fourth innings' target, the openers, batting positions and opening bowlers (`tests/unit/five-day-feed-sides.test.ts`).
- `packages/projections/src/colour/projector.ts` reads the feed's entries and gives some of them one exchange. It keeps its own count of the match from the facts each entry carries. It never sees ratings, hidden values or later balls.
- The lines are in `pool-wickets.ts`, `pool-runs.ts`, `pool-story.ts` and `pool-offtrack.ts` beside it, with `pool-spoken.ts`, `pool-match.ts`, `pool-play.ts` and the `pool-yarns-*.ts` files: about 3,000 exchanges. A section is used only when it is true of the ball. Figures and names come only from `{slots}`, and a line whose facts are missing is skipped.
- A line is chosen by hashing the format, the match id and the entry. Lines this browser has not heard come first. The same match always gets the same words. There is no random number and no clock.
- The panel and the lines load with the first match, not with the title screen. If the lines cannot be loaded, the feed stands alone.

Five-day feeds have an entry for the first innings only, and none for later innings or the result. The projector works those out from the balls and the players' sides. A five-day match drawn on time has nothing in its feed to say so either: the match screen tells the commentators the recorded result once play is over, and they sign off on the last entry.

## On the Ground screen

The newest exchange also shows under the picture on the Ground tab (`apps/web/src/match/GroundTalk.tsx`), in Lively with Full or Detailed commentary. Classic, Brief and Off leave it out. It shares the caption's strip: beside the caption on a wide screen, in its place on a phone, where the call underneath repeats the ball. The strip keeps one height of two lines, so the picture does not change size from ball to ball.

- Remarks about the play go when the next ball is bowled. A joke or a story may stay for one ball more.
- What does not fit is cut, whole speeches first, then words, and the strip says there is more in Commentary.
- The words wait for the ball in the picture, as the caption does. With reduced motion they appear at once.
- It is not a live region.
- While a player is being picked or highlights run on a phone, the ground is a narrow strip and the words are left out.

## Writing lines

- `D:`, `B:` and `H:` are Dot, Barney and Horrie; ` | ` passes the microphone.
- `{need#run}` gives "one run" or "16 runs". Any other number in a line must be in words.
- Never he or she for a player. Tease what a player just did, not who they are.
- Stories may only be about the commentators and made-up people. No real person, no real brand, no commentator's own phrase.
- A line must be true every time its section is used, not most times. The projector says when that is. Words that make a claim belong in the claims table of the unit test.
- A yarn starts with its `#topic`. If it leans on another, say so in `yarn-links.ts`.
- A line that looks ahead to the next ball belongs in `between`, `fixname` or `tense`, which know whether the batters have crossed.

## Checks

- `npx vitest run tests/unit/lively-commentary.test.ts` keeps a separate scorebook from the recorded events and holds every figure and name against it. `LCXXVI_LIVELY_MATCHES="100,40,24"` reads that many T20, one-day and five-day matches. The same file holds the Classic feed and panel to recorded digests.
- `tests/ui/lively-commentary.spec.ts` covers the panel, the Ground screen, both settings, 1366x768, 390x844 and 150% text.
- `node --import tsx scripts/lively-commentary.ts measure` prints frequency, repeats and time. `node --import tsx scripts/lively-commentary.ts read T20 15` prints a whole match to read.

## Open

- The new files take the build over the pinned limits in `docs/BUNDLE_BUDGETS.json`. The limits have not been changed; that is the owner's decision.
