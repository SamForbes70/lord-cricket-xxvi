# One-day standing orders, stage 1: build note

Built on 24 December 2026 from [ONE_DAY_STANDING_ORDERS.md](ONE_DAY_STANDING_ORDERS.md), whose nine recommendations the owner accepted (item 227, [record](../decisions/OWNER_DECISIONS_2026-12-07.md)).

## What was built

- **Where.** A new single one-day exhibition between the world's clubs on `calibrated-odi-01` keeps an order journal and shows the standing orders panel. Tournaments, tours, scenarios, rosters, rain matches and matches already in progress do not.
- **How.** `packages/ai/src/odi-directives.ts` (`LC_ODI_DIRECTIVE_COMPILER_V1`) turns the orders into the ordinary batting plan command before each ball. The match engine, generator and probability code are unchanged, and a match replays from its commands with the journal removed.
- **Rules.** The three parts are overs 1 to 10, 11 to 40 and 41 to 50. A set tempo stands until the last over, and the panel says so. In the last over every order steps aside. The computer captain is unchanged and gives no orders.
- **"Why?"** names the order behind a ball's plan and the rule version.

| New format | Contents |
|---|---|
| `LC_DIRECTIVE_JOURNAL_V3` | `format: "ODI"`, the one-day captain (V2, with V3 reserved), and the approved batting orders. No bowling orders |
| `LC_ARCHIVE_V13_ODI_DIRECTIVES` | The V9 export plus the journal, always present. Refuses T20, roster and `synthetic-alpha-01` matches, and a match without a journal |

A one-day match without orders still exports as V9, byte for byte: a unit test pins a match and its export recorded on `main` at `cf3dae8`. Importing a V9 file gives no orders, because the file cannot show whether the match began with them.

## Balance check

`scripts/tactical-directives/odo-measure.ts` and `odo-summary.ts`. Each seed is played twice, with the orders on each side, and paired with the same seed without them. Seeds are the frozen corpus from repeat 41 on, outside the calibration repeats and the pilot. Two baselines, as designed: the computer captain's batting plan, and a player who sets nothing (level 2, normal). No real match data was read.

A win is 1 match point and a tie one half. Intervals are 95%, over seeds. With 20 comparisons, about one interval misses zero by chance.

@@RESULTS@@

## Reading

@@READING@@

## Limits

- `calibrated-odi-01` failed its holdout check, and its tactics terms are design values. These figures show balance inside this game, not real one-day cricket.
- Each order was measured alone, for the batters named. Combinations, and Anchor or see-off orders for a named player, were not measured.
- Adding or restoring an order for the player needs only `apps/web/src/match/one-day-orders-offered.ts`; the saved formats already hold the whole approved set.
