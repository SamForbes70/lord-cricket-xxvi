# ADR 052: unusual moments that count

## Status

T20 single matches are built on branch `feature/moment-consequences`, 29 December 2026. In force once that branch merges.

One-day matches have `LC_ODI_SETUP_V3`, `LC_ODI_MATCH_V2` and the export `LC_ARCHIVE_V17_ODI_MOMENTS`, by the same rules. What differs, and what was measured, is in [MOMENT_CONSEQUENCES_ODI.md](../pavilion/step13/MOMENT_CONSEQUENCES_ODI.md).

Five-day matches have `LC_RED5_SETUP_V2`, `LC_RED5_MATCH_V2` and the export `LC_ARCHIVE_V18_RED5_MOMENTS`, by the same rules. What differs, such as time lost from the day and not overs, is in [MOMENT_CONSEQUENCES_RED5.md](../pavilion/step13/MOMENT_CONSEQUENCES_RED5.md).

Careers have not changed: [what world state V27 would need](../pavilion/step13/MOMENTS_IN_CAREERS_V27.md) is written down for review.

The owner decided this on 28 December 2026 (items 368 to 371): three kinds of consequence and a scuffed pitch, a target reworked by the game's rain table, two harmless animals and a harmless proposal, the same match whether filmed scenes are on or off, no moments between two computer clubs, and built now. The question paper is [UNUSUAL_MOMENTS_CONSEQUENCES.md](../pavilion/step13/UNUSUAL_MOMENTS_CONSEQUENCES.md).

## Decision

**The match's set-up fixes the moment before the first ball,** and the match writes one event when it happens. Nothing older is widened.

| Part | Version |
| --- | --- |
| Which match has which moment | `LC_UNUSUAL_MOMENT_DRAW_V2` |
| What each moment does | `LC_MOMENT_CONSEQUENCES_V2` |
| Set-up entry and event | `LC_MATCH_MOMENT_V1`, event `MOMENT_OCCURRED` |
| Set-up request | `LC_T20_SETUP_V5` |
| Match engine and manifest | `LC_T20_MATCH_V5` |
| Match export | `LC_ARCHIVE_V16_T20_MOMENTS` |
| Model, conditions, captain and journal | As in [ADR 051](ADR-051-T20-05-SPEED-AND-BALL-CHOICE.md) |

**The draw uses the match's own public name and none of its random numbers.** The set-up's validator works the entry out again and refuses any other, so an edited save or export does not open. V2 has the same matches, overs and places as V1, which chose pictures only and stays for older matches. The guided first match has no moment, and its set-up says why.

**What each kind does in a T20 match**

| Kind | Effect |
| --- | --- |
| Rest | Every player gets 1,000 points of stamina back, out of 10,000. In practice only bowlers have lost any. |
| Damp ball | For the next three overs of that innings the pitch's help to seam and to spin is 1,500 points less, never below nothing. The pitch itself does not change. |
| Over lost | In the first innings both sides have 19 overs. In the second only the chasing side does, and the rain table reworks its target. |
| Scuffed pitch | The pitch's help to spin is 500 points more for the rest of the match. |

**A one-day match loses one over, not three.** V1 of the table took three. In 8,000 paired matches that moved the winning chance of the side batting first by 2.71 points (2.10 to 3.31), beyond the 2.0 allowed: the rain table takes fewer runs off the target than the lost overs were worth to a captain who does not speed up. The target method is the owner's decision and the captain serves every other match, so the number of overs changed. On 8,000 new seeds two overs missed too, at 2.24 (1.67 to 2.82), and one over passed, at 1.03 (0.52 to 1.54). V2 differs from V1 in that figure alone. V1 was never on `main` or in a released build, so there is no reader for it, and a match or export made by a development build with it does not open.

**A moment waits for a safe over.** It comes straight after its planned over, or after the next over that is safe: not one that ends with a wicket, not in the last two overs of a chase, and not with 12 or fewer to win. An over is lost only if the chase is still that far from its end afterwards. If no safe over comes, there is no moment. A replay refuses a match whose event is missing, moved or changed.

**The innings ledger still says 120 balls.** The scoring kernel, the ledger and the delivery generator are frozen and know no other T20 innings, so the engine ends a shorter innings early, as the rain engine does. The real limits are in the match state, `core.moment.ballLimits`. The page's view, the commentary, the likely total, the win chance and the score bar read those. A one-over difference is within what the likely total and win chance tables were measured for: they are read one over further on, and were not measured again.

**The scene follows the match.** A new match shows its scene when its own event says so. With scenes off, the commentary and the report still say what happened. The scenes setting is never sent to the match.

**One export version holds these matches and no others.** The table in `packages/persistence/src/archive.ts` gained a row, and the reader checks that V16 and `LC_T20_MATCH_V5` always come together.

**Who starts one.** Quick matches, custom T20 matches and the guided first match, with the world's clubs. Imported rosters, scenarios, careers, tournaments, tours, auctions, rain and review matches keep the engine they had, and their moments stay pictures.

**The drawings are told, and decide nothing.** Which match stops, and for what, is chosen beside the match (`apps/web/src/match/unusual-choice.ts`), and the words for the card and the report come ready made with the match's own page state. The scenes folder imports no value from the game's packages, which `tests/unit/graphics-isolation.test.ts` checks; its small hash is a copy that a test holds equal to the match's.

**The workers leave out what they do not use.** `apps/web/vite.config.ts` lets the build drop a package module nobody imports a name from. The module that sets up validation for the page's security policy is kept, and so are the checks of every module that is used.

## Consequences

- Every older match, save and export is as it was. Tests pin the hashes of whole V1 and V4 matches made by the code before this change.
- A V5 match cannot be opened by an older build.
- Super overs were not touched. They are played on the pitch as the match left it, so after a lost driver a super over has the scuffed pitch.
- A set-up for measuring can be given any moment. It cannot be saved and opened again, or imported.
- Changing a figure needs a new version of the consequence table.
- What each kind does to results is in [T20_MOMENTS_MEASUREMENT.md](../pavilion/step13/T20_MOMENTS_MEASUREMENT.md).
