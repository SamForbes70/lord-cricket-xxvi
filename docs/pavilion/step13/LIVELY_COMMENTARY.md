# Lively commentary

Two invented commentators now talk over the ball-by-ball feed in a match's Commentary tab. Dot Hathersedge is a dry old bowler. Barney Trundlewick shouts. Horrie Puddifoot, the groundsman, drops in. Whether they are funny is for people to decide; no test here claims it.

## Settings

"Commentary style" sits beside "Commentary" in the match settings and in the career settings. Lively is the default. Classic is the feed on its own, exactly as it was. The choice is kept in the browser (`lcxxvi-match-commentary-style`). In Brief, Lively keeps the big moments and the summaries and drops the chatter. Off is still off.

## How it works

- The feed (`packages/projections/src/commentary.ts`) is unchanged: same schema, same text.
- `packages/projections/src/colour/projector.ts` reads the feed's entries and gives some of them one exchange. It keeps its own count of the match from the facts each entry carries. It never sees ratings, hidden values or later balls.
- The lines are in `pool-wickets.ts`, `pool-runs.ts`, `pool-story.ts` and `pool-offtrack.ts` beside it: about 1,000 exchanges in 121 sections. A section is used only when it is true of the ball. Figures and names come only from `{slots}`, and a line whose facts are missing is skipped.
- A line is chosen by hashing the format, the match id and the entry. The same match always gets the same words. There is no random number and no clock.
- The panel and the lines load with the first match, not with the title screen. If the lines cannot be loaded, the feed stands alone.

Five-day feeds have an entry for the first innings only, and none for later innings or the result. The projector works those out from the balls and the players' sides. A five-day match drawn on time has nothing in its feed to say so, so it gets no closing remark.

## Writing lines

- `D:`, `B:` and `H:` are Dot, Barney and Horrie; ` | ` passes the microphone.
- `{need#run}` gives "one run" or "16 runs". Any other number in a line must be in words.
- Never he or she for a player. Tease what a player just did, not who they are.
- Stories may only be about the commentators and made-up people. No real person, no real brand, no commentator's own phrase.
- A line that looks ahead to the next ball belongs in `between`, `fixname` or `tense`, which know whether the batters have crossed.

## Checks

- `npx vitest run tests/unit/lively-commentary.test.ts` keeps a separate scorebook from the recorded events and holds every figure and name against it. `LCXXVI_LIVELY_MATCHES="100,40,24"` reads that many T20, one-day and five-day matches. The same file proves that Classic is byte for byte the earlier feed and panel.
- `tests/ui/lively-commentary.spec.ts` covers the panel, both settings, 1366x768, 390x844 and 150% text.
- `node --import tsx scripts/lively-commentary.ts measure` prints frequency, repeats and time. `node --import tsx scripts/lively-commentary.ts read T20 15` prints a whole match to read.

## Open

- The new files take the build over the pinned limits in `docs/BUNDLE_BUDGETS.json`. The limits have not been changed; that is the owner's decision.
- The feed itself names the wrong side from the second innings of a five-day match when the team listed second bats first, and gives new openers a position such as "number 13". The lively lines name the right side. The feed's text was left alone here because Classic had to stay identical.
