# Unusual moments: real consequences

**Status, 29 December 2026:** built for single T20 matches ([ADR 052](../../decisions/ADR-052-MOMENTS-THAT-COUNT.md)), with the [measurement](T20_MOMENTS_MEASUREMENT.md) beside it. Careers are [notes only](MOMENTS_IN_CAREERS_V27.md).

What follows is the proposal of 28 December 2026 as it was written. When it was written the eleven moments were pictures only: the same match gave the same result with them on or off. The owner decided that moments shall have real consequences ([item 298](../../decisions/OWNER_DECISIONS_2026-12-07.md)). This paper says how, as simply as possible.

> **The owner answered on 28 December 2026** (items 368 to 371): yes to questions 1 to 5, no to 6 and no to 7, so building starts now. The hedgehog became a wombat and the squirrel a kangaroo; both stay harmless. The questions below are kept as they were asked.

## 1. Four rules for every consequence

1. **Decided before the first ball.** The moment, its over and its consequence are fixed when the match starts and kept with the match. The page cannot change them, and loading again cannot fish for a better one.
2. **No side is picked on.** A consequence never names a club. Lost overs come off both innings where they can.
3. **Said in one sentence** on the card: "One over lost for each side" or "The bowlers have had a rest".
4. **Never at the end of a chase.** The safe-over rule stays: not in the last two overs of a chase, nor with 12 or fewer to win. If no safe over comes, there is no moment and no consequence.

## 2. The consequences

Only three kinds are needed. Every match engine already keeps bowlers' tiredness and the life in the pitch, and the game already has a table for lost overs, used by its rain exhibitions.

- **Rest:** the wait gives every bowler back some energy.
- **Damp:** for the next three overs the ball swings and turns less.
- **Overs lost:** in the first innings, both sides lose the same number. In the second, only the chasing side can, and its target is reworked by the rain table.

| Moment | Consequence | T20 | One-day | Five-day |
| --- | --- | --- | --- | --- |
| Bees | Rest | Small rest | Small rest | 20 minutes |
| Burnt toast | Overs lost | 1 over | 1 over (3 when this was approved) | 30 minutes |
| Wombat | None: a gentle one, kept for its charm | None | None | None |
| Dog | Damp: the ball comes back wet | 3 overs | 3 overs | 3 overs |
| Sprinklers | Damp | 3 overs | 3 overs | 3 overs and 11 minutes |
| Lights out | Overs lost | 1 over | 1 over (3 when this was approved) | Does not happen |
| Balloon | Rest | Small rest | Small rest | 20 minutes |
| Kangaroo | None | None | None | None |
| Tent | Rest | Small rest | Small rest | 5 minutes |
| Lost driver | The wheels scuff the pitch: a little more turn for the rest of the match | Yes | Yes | Yes, and 10 minutes |
| Proposal | None in the match. Later, perhaps, a lift in the home crowd | None | None | None |

The one-day figure went from 3 overs to 1 on 29 December 2026, after measuring: [MOMENT_CONSEQUENCES_ODI.md](MOMENT_CONSEQUENCES_ODI.md), sections 4 and 5.

**Likely effect on results.** Not measured. My expectation: rest and damp help one side a little for a few overs and should move the winning chance by a point or two at most. Lost overs matter more: one T20 over is worth roughly eight runs, and a shorter chase is a little more of a lottery. The five-day times can turn a close win into a draw. Before release each kind needs a run of paired matches, the same seeds with and without, with pass marks written first. A sensible mark: no kind moves the winning chance by more than two points on average, and neither side gains overall.

With one moment in 23 matches, and three of the eleven doing nothing, about one match in 32 would be affected.

## 3. Versions needed

Numbers checked in the code on 28 December 2026. Check again on the day building starts.

| Match | New match version | New set-up | New save or export |
| --- | --- | --- | --- |
| T20 | `LC_T20_MATCH_V5` (V1 and V4 are in use; V2 and V3 were skipped) | `LC_T20_SETUP_V5` | Export `LC_ARCHIVE_V16` |
| One-day | `LC_ODI_MATCH_V2` | `LC_ODI_SETUP_V3` | Export `LC_ARCHIVE_V17` |
| Five-day, time only | None: the present `ADD_RAIN_DELAY` command does it | None | None, but the command's name must say "moment", or the commentary says rain |
| Five-day, damp and scuffed pitch | `LC_RED5_MATCH_V2` | `LC_RED5_SETUP_V2` | Export `LC_ARCHIVE_V18` |
| Careers | The T20 version above | The T20 set-up above | World state V27, so that a season knows which match version it plays |

The set-up gains one entry: the moment, its innings, its over and its consequence. The match records one new event when it happens. Super overs are left alone.

**Old matches stay unchanged.** A match always replays on the version it recorded. Old versions keep their code, their set-ups have no moment, and their replays, scorecards and exports stay the same to the last byte. A career moves to the new version only at the start of a season.

**The setting.** Today "Filmed scenes" hides the picture. Once a moment counts, hiding the picture must not remove the consequence, or players could switch it off when it hurts. With scenes off, the commentary and the report would still say what happened.

## 4. Order of work

1. Five-day time lost: small, with no new version, but it needs a short decision record.
2. T20 in single matches: rest, damp and lost overs together, measured before release.
3. Careers, then one-day matches, then the five-day pitch.

## 5. Questions for the owner

1. **Are three kinds of consequence enough: rest, damp and overs lost, plus the scuffed pitch for the lost driver?** Recommended: yes. Each can be said in one sentence.
2. **May the hedgehog, the squirrel and the proposal stay harmless?** Recommended: yes. A surprise is better when you do not know whether it will matter.
3. **When toast or lights stop a chase, may the target be reworked by the game's own rain table?** Recommended: yes. The other way is to let overs be lost only in the first innings, which is simpler but less true to life.
4. **May a five-day match lose up to 30 minutes, but never on the last day?** Recommended: yes.
5. **Should the consequence still happen when a player has turned filmed scenes off?** Recommended: yes, with a line of commentary, so that it is the same match for everybody.
6. **Should a computer against computer match in a career have moments too?** Recommended: no. Nobody would see them.
7. **May this wait until after the January release?** Recommended: yes. It changes results, so it needs measuring first. The pictures can go out now.
