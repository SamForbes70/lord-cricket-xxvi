# One-day matches with reviews: what is built, and the owner's answers

Written 30 December 2026. This is the one-day part of [ADR 053](../../decisions/ADR-053-UMPIRES-WHO-CAN-BE-WRONG.md). Everything not said here is as it is for T20. The marks and the result are in [ODI_V3_PASS_MARKS.md](ODI_V3_PASS_MARKS.md).

**The page plays it, saves it, exports it and opens its exports.** Whether a new one-day match between the world's clubs starts this way is one line, `startWithReviews` in `apps/web/src/match/match.worker.ts`. It was changed in a commit of its own, and the owner has approved it (item 400).

## Versions

| Part | Version |
| --- | --- |
| Set-up request: V3's, with the three umpires | `LC_ODI_SETUP_V4` |
| Match engine and manifest | `LC_ODI_MATCH_V3` |
| Match export | `LC_ARCHIVE_V20_ODI_REVIEWS` |
| Everything about appeals that is the same for every umpire | `LC_ODI_REVIEW_POLICY_V1`, with its hash in the manifest |
| The appeal and the review | `LC_ODI_REVIEW_RECORD_V1` |
| What a computer captain is told, and the captain | `LC_ODI_REVIEW_NOTE_V1`, `LC_ODI_REVIEW_CAPTAIN_V1` |
| Umpires, their numbers and draw, review geometry, model, moment, tactical captain, journal | Unchanged |

## Where it is

- **Contracts:** `packages/contracts/src/odi-review.ts`. No union gains a member, and no older schema file changes.
- **Figures:** `packages/data/src/umpires/odi.ts`.
- **Engine, appeal and inspector:** `packages/simulation/src/odi-review-match.ts`, `odi-review-appeal.ts` and `odi-review-inspector.ts`.
- **Captain:** `packages/ai/src/odi-review-captain.ts`. The top five batters, as in T20. "Late" is the last ten overs, the same share of an innings as T20's last four.
- **Each is on an entry of its own,** so a page carries it only when it asks for it.
- **The page:** `apps/web/src/match/review-match.ts` and `review-view.ts` hold what is the same for both formats, and `review-runtime.ts` holds the two engines. That last file is fetched when a T20 or one-day match needs it. The umpires' card, the question, the film, the commentary and the commentators' written lines are the T20 ones, not copies.
- **Page tests:** `tests/unit/odi-reviews-page.test.ts` and `tests/ui/match-reviews-odi.spec.ts`. Both use fixed matches from repeat 520 of the tuning matches.

## What changed in older files

- `odi-match.ts` exports two functions it already had. No other line changed.
- `delivery-inspector.ts` exports the request it already built for a one-day ball. The engine's own copy is private, so a test compares every ball of a match with the ball V2's engine bowls from the same state.
- `t20-review-appeal.ts` has one type made wider. The program it compiles to is the same.
- `archive.ts` knows V20. Its reader's list of which save schema each version may name is now one short rule with the same 20 answers. The match worker had 5 bytes of its size budget left, and V20 did not fit without this. No budget was changed. It now has 64.

## How it differs from T20

- **A one-day match does not record how a ball moved,** only its length. The film will therefore show every leg before going nearly straight on, at most 25 mm sideways between pad and stumps for a ball that was out. Recording movement would need changes to the one-day ball itself.
- **The rates.** A one-day match has about 17 pad balls that are not out for each leg before. The T20 figures would not balance on that, so the one-day figures come from a count of 480 tuning matches. For an umpire whose number is 14 in 100, a clear leg before is given not out 17 times in 100 and a clear edge 18 times. A batter clearly not leg before is given out 7 times in 100, and one who missed the ball 17 times. The first set of figures was kept.

## Faults found

1. **In this build, and corrected before it was committed.** The first version of the V20 reader refused every older export without standing orders. The archive test caught it. The golden test had only written exports, so it now opens each one again too.
2. **In the T20 engine, harmless there.** It refuses an appeal straight after a delivery, which is right only because a T20 ball has a record of its own after it. The one-day engine leaves that check out.
3. **Before V20,** the export writer would have labelled a match with an unknown one-day set-up V9. No such match existed. The two one-day set-ups that have versions of their own are now both checked.

## Not built

- Super overs after a V3 match have no reviews, as in T20.
- Tournaments and careers.

## Questions for the owner, answered 30 December 2026

All three were answered yes, as recommended: items 396, 397 and 400 of [the owner's decisions](../../decisions/OWNER_DECISIONS_2026-12-07.md).

1. **How often should a review change the decision in a one-day match?** You settled once in two matches for T20. A one-day match is two and a half times as long. Recommended: about once a match. The other choices are once in two matches, as in T20, or a little more than once a match, the same for each ball.
2. **May one-day matches show every leg before going nearly straight on?** Recommended: yes for now.
3. **Should new one-day matches start this way once the screens are ready?** Recommended: yes, after you have answered the first question.
