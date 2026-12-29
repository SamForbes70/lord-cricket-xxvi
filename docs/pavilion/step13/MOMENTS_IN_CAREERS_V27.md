# Moments that count in careers: what world state V27 would need

**Status:** notes for review, 29 December 2026. Nothing here is built. [ADR 052](../../decisions/ADR-052-MOMENTS-THAT-COUNT.md) covers single T20 matches only. Career moments are still pictures.

This is about the three-tier career, whose newest state is V26. The eight-team career has its own versions and would need the same steps.

## One question first

**Which model do careers play?** They use `calibrated-t20-03`, on the roster engine `LC_T20_MATCH_ROSTER_V3`. That model has tiredness but no stamina rules, and the moments are built only for `calibrated-t20-05`.

- **Recommended: move careers to `-05` and add moments in the same version.** One season start, one new roster engine and one measurement.
- **The other way: keep `-03` and add moments to it.** Rest would take 1,000 points off `fatigueBp`. The code for this is small, but it must be measured again, because the marks were set on `-05`.

## New versions

| Part | Now | New |
| --- | --- | --- |
| World state, opening and match day | V26 | V27, with the two entries below |
| Stored opening | V16 | V17 |
| Career export | V27 | V28 |
| Roster set-up | `LC_T20_ROSTER_SETUP_V3` | `LC_T20_ROSTER_SETUP_V4`, with the `moment` entry |
| Roster engine and manifest | `LC_T20_MATCH_ROSTER_V3` | `LC_T20_MATCH_ROSTER_V4` |
| Match launch, full and page | V6 and V7 | V8 and V9, with the `moment` entry |
| Match export for the player's own fixture | The V3 roster ones | A new number after those taken by one-day and five-day matches |

The version is the pin, as in V26: a V27 season plays the player's fixtures on the new engine. No career is upgraded in the middle of a season. Whether an older career moves at its next season start is the lead's choice; V26 did not do that.

## What the state must hold

Two entries at each season's opening:

1. **`matchesBefore`:** how many matches the club's career had before this season. The draw works in blocks of 23, and a season has 14, so a block runs over two or three seasons.
2. **`owedBlock`:** the block whose moment was planned for an earlier season but pushed on by the runner, or null.

With these, a season needs only its own fixtures. `careerMatchMoment` in `packages/data/src/moments/draw-v2.ts` does not have them yet. It asks for the name of the planned match even when that is in a later season, whose fixtures do not exist. It must stop at the match being asked about, and take `owedBlock` in place of earlier names.

**The key.** V1 uses the save's id. An imported career gets a new one, so its moments would change. V27 should use the career's own `careerId`.

## Who checks the entry

The world does. The fixture, its number and the state give the entry, so:

- the launch carries it from the career worker to the match worker;
- the roster set-up stores it as given, because a match alone cannot check it;
- `playUserTierFixture` works it out again when the result comes back, and refuses the match if it differs, beside the checks on seed, ground, model and elevens.

A match between two computer clubs, and an international, gets the entry with `exempt: "COMPUTER_CLUBS"` and nothing planned. `simulateTierFixture` can also stay on the present engine, which changes less. A washed-out match loses its moment.

## Code that takes 120 balls for granted

Each of these is wrong for an innings of 19 overs:

- **Net run rate:** `tiered-tables.ts` and `tiered-world-state.ts` in the simulation package; `season.ts`, `persistent-world.ts`, `historical-stats.ts` and `tournament.ts` in projections. A side bowled out must be charged its real limit. The scorecard does not hold the limit, so the completion record needs it: a new completion version.
- **Season engine names:** `season-execution.ts` in contracts names `LC_T20_MATCH_V1` as a literal.
- **The page:** `match-report.ts` and `season-review.ts`.
- **Post-match analysis:** the death overs are labelled 16 to 20.

**A rule to decide:** in a chase with a reworked target, what the side batting first is credited with for net run rate. Common practice is the reworked target less one, over the reworked overs. Recommended: do that.

## Tests it would need

- A V26 career plays on, saves and exports to the same bytes.
- One moment in every 23 matches, across a season's end, a promotion and an import.
- A result with another moment, or none, is refused.
- The table after a 19-over match, worked out by hand.
- A new season measured with and without moments.
