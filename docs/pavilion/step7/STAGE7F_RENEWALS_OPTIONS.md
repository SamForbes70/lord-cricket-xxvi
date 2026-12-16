# Step 7 part (d): your own club's renewal screen, options for the owner

Read-only research on `main` at `29cc7f0`, 16 December 2026. Nothing is built. Game rules are the owner's choice. Paths are relative to the repository root.

## 1. How it works now

**Who decides.** At each rollover, `advanceTieredCareerAtRollover` renews expiring contracts for every club, the managed club included: the loop runs over all 24 teams with no skip for the user's club (`packages/simulation/src/tiered-economy.ts:855-896`), and the lifecycle step is called with `controlledTeamId: null` (`:810`). The ledger summary even reads "AI club ... renewed" for your club (`:894`), and the transition summary hard-codes `humanRenewedCount: 0` (`:1189`). The eight-team world, by contrast, skips the controlled club (`packages/simulation/src/squad-economy.ts:2477`).

**The computer's rule** (`tiered-economy.ts:857-896`): expiring players are ranked by role rating plus a role bonus (keeper +25 if fewer than two keepers run on, bowler +15 if fewer than six); a player aged 35 or more, or past `max(2, expiring minus 2)` renewals, is skipped unless he fills an essential role (first keeper, fifth bowler); a renewal must fit within 90% of the club's budget after youth wages (`:145`, `:883`); the wage is `estimatePlayerMarketWageK` and the term `preferredContractTermSeasons` (3, 2 or 1 seasons by age; `squad-economy.ts:181-208`). Unrenewed contracts become free agents (`tiered-economy.ts:898-915`).

**When.** Inside the rollover, after the money steps, scouting purchases and the season's development and ageing (`tiered-economy.ts:772-810`), and before the auction (`:1058-1110`; `tiered-world-state.ts:782-792`). So renewals already come first, as items 50 and 85(d) expect. The page enters the auction from Home via "Open the auction room" (`apps/web/src/tiered/TieredCareerApp.tsx:329-331`); the runtime refuses to close a V12 or later season any other way (`apps/web/src/tiered/tiered-runtime.ts:423-424`).

**What you see.** The three-tier Contracts screen is read only: player, wage, "Ends after season" (`TieredCareerApp.tsx:618-629`; view `apps/web/src/tiered/tiered-views.ts:48`, `:340`). There is no renewal choice anywhere.

**Item 50 versus the code.** Item 50 says "the existing 3-round renewal negotiation runs first" (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:212`). The three-tier economy carries a negotiation window but refuses any offer in it (`tiered-economy.ts:418`), so in practice only the computer rule runs. [Inference] The owner may have pictured the eight-team negotiation; worth confirming.

**The eight-team screen.** `apps/web/src/career/ContractsScreen.tsx:200-345` offers wage, term (1 to 3) and release with buyout, through `CareerApplicationService` (`apps/web/src/career/service.ts`). Offers are resolved in rounds: accepted at or above the asking wage, countered at 85% or more while rounds remain (`squad-economy.ts:2064-2100`, `:2233-2257`; three rounds, `packages/contracts/src/squad-economy.ts:67`). The component is bound to the eight-team service and state, so only its table layout and wording can be reused, not its code [Inference].

**Scouting and leaks.** Item 61 says a club knows its own squad exactly (`OWNER_DECISIONS_2026-12-07.md:233`); stage 7A lists renewals as unchanged for that reason (`docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md:69`). The computer rule reads true skills (`buildPublicMarketPlayerView` copies `player.skills.T20`, `squad-economy.ts:148-163`), but only of the club's own players, so it does not break item 54. A renewal screen showing your own players exactly would not leak. So "scouted estimates for all" covers other clubs' players and free agents, not your own squad. Stage 7B left renewals out of scope (`docs/pavilion/step7/STAGE7B_CLOSE_LEAKS.md:3`). Side note, outside this step: the auction room shows each lot's asking wage (`apps/web/src/tiered/TieredAuctionRoom.tsx:125`), and that wage comes from true skills. [Inference] It hints at a free agent's true rating.

**Formats today.** The newest is world state V13 (`LC_PERSISTENT_WORLD_STATE_V13_TARGETED_SCOUTING`), with its own match-day version, stored opening V4 and export V14 (`packages/contracts/src/tiered-targeting.ts:30-33`). The auction keeps decisions in a settings row, `LC_TIERED_AUCTION_PROGRESS_V1` (`packages/contracts/src/tiered-auction.ts:91-98`), and seals `lastAuction` into the next opening (`:121-125`). The economy ledger already has `CONTRACT_RENEWED` and `CONTRACT_EXPIRED_TO_FREE_AGENCY` (`packages/contracts/src/squad-economy.ts:185-194`).

**Constraining decisions.** Budgets by tier and the user's cash top-up setting (items 11, 19 to 23); contracts are honoured on relegation (item 14); squad 18 to 22 (`packages/contracts/src/player-lifecycle.ts:69-71`), with a keeper and five bowling-capable players (item 55); one market, 35k to 450k (item 13); weakest club picks first (item 26); new persisted versions only (item 55; AGENTS.md); the rules go to the owner before building (item 85); budgets rise only through a measured proposal (items 92, 97); one-way upgrades are offered at a season opening (item 78); an auction under way is not exported (item 79).

## 2. Owner questions

**Q1. What do you decide for each expiring player?**
- (a) **Keep or let go** at the player's asking wage and preferred term, the figures the computer uses. **(Recommended)** It is one choice per player, needs no negotiation state, and can be replayed as a short list. Trade-off: you cannot bargain.
- (b) Keep or let go, and pick the term (1 to 3 seasons) at the asking wage. Trade-off: a little more control, slightly more to store and check.
- (c) Offer a wage and a term; the eight-team rule decides (accept at the asking wage, counter at 85% or more, up to three rounds). Trade-off: closest to item 50's wording, but it needs a negotiation state and a new economy version (offers are refused today, `tiered-economy.ts:418`), and it means several visits per rollover.
- (d) No choice: keep the computer rule and add a read-only "who will be renewed" list. Trade-off: the cheapest option, but it does not deliver part (d).

**Q2. What does the screen show?**
- (a) Exact ratings for your own players (item 61), with age next season, role, current and asking wage, term, last season's matches, runs and wickets, and the computer's suggestion with its reason (for example "first keeper"). **(Recommended)** It is consistent with item 61 and leaks nothing. Trade-off: the suggestion may steer you.
- (b) The same without the computer's suggestion. Trade-off: purer, but harder for a new player.
- (c) Ranges even for your own players. Trade-off: this reverses item 61. Not advised.

**Q3. When, and what if you skip it?**
- (a) At the season's end, as a Renewals step before the auction room, with the ratings and asking wages after the season's development. If you skip it, the computer rule decides for your club, as now. **(Recommended)** The asking wage is fixed only after development (`tiered-economy.ts:810`, `:867-869`), so the figures you see are final, and skipping changes nothing. Trade-off: one more step each off-season.
- (b) At the season opening, before the first match (as targets, item 99). Trade-off: the figures shown would change at the rollover, because development runs then.
- (c) As (a), but a skipped player is let go. Trade-off: harsher, and your squad could fall to the floor top-up.

**Q4. Which limits apply to you?**
- (a) Hard limits only: renewals within the 90% renewal ceiling the computer uses, and the squad at most 22. The age-35 cut and the count cap are computer habits and do not bind you. **(Recommended)** It is fair and simple. Trade-off: you can keep more veterans than a computer club would.
- (b) Every computer rule, including the age cut and `max(2, n minus 2)`. Trade-off: it is symmetric, but it feels arbitrary to you.
- (c) 100% of the budget instead of 90%. Trade-off: no headroom is left for youth and the floor.

**Q5. Can a player refuse?**
- (a) No. A renewal within the limits is always signed; refusals wait for morale in step 8. **(Recommended)** Nothing new to tune, and the replay stays simple.
- (b) A seeded refusal chance (for example higher for players near 33 or after relegation). Trade-off: new numbers to tune before morale exists.

## 3. Build sketch for the recommended set (1a, 2a, 3a, 4a, 5a)

**Engine.** In `advanceTieredCareerAtRollover`, add an optional `renewals` input (decisions keyed by player id); with it, the managed club skips the computer ranking and applies your keeps within the 90% ceiling and the 22 limit. Without decisions it throws `TieredRenewalsPending`, carrying the candidates, as `TieredAuctionPending` does (`tiered-economy.ts:700-708`). Add `previewTieredRenewals` beside `previewTieredAuction` (`tiered-world-state.ts:1197-1215`). The auction preview must then pass the renewal decisions. Write the ledger summary as "renewed by the manager" and set `humanRenewedCount` [Inference: no schema change, because the summary is free text and the field exists].

**Persisted versions (nothing widened).**
- World state V14 (for example `LC_PERSISTENT_WORLD_STATE_V14_RENEWALS`): V13 plus `lastRenewals`, with its match-day version, stored opening V5 and export V15 (`LC_PERSISTENT_WORLD_PORTABLE_V15_WORLD_V14`).
- `LC_TIERED_RENEWAL_RECORD_V1`: season, managed club, and for each player the decision, wage and term, hash-sealed.
- `LC_TIERED_RENEWAL_PROGRESS_V1`: a settings row keyed to the finished save's hash, like the auction's, and not exported (item 79 by analogy; to confirm).
- Economy V4 and cash V3 unchanged [Inference].
- A one-way V13 to V14 upgrade offered at a season opening (item 78 pattern; to confirm). V12 and V13 rollovers must stay byte-identical.

**Page.** A Renewals panel or a lazy `TieredRenewals.js` chunk; the Home button reads "Review renewals" until you confirm, then "Open the auction room" (`TieredCareerApp.tsx:329`); new runtime commands in `tiered-runtime.ts` and `tiered-career.worker.ts`.

**Tests.**
- Unit, `tests/unit/tiered-renewals.test.ts`: the same decisions give the same hashes; no decisions plus a skip equals today's computer result; a released player appears among the auction lots; the ceiling and the 22 limit refuse; a double upgrade gives an identical state; a V13 rollover is unchanged.
- Unit: the schema pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts`.
- Unit: no other club's skills in any renewal message.
- Playwright, `tests/ui/tiered-career-stage7f-renewals.spec.ts` [Inference: the name follows 7A to 7E]: finish a season, keep one player and let one go, reload mid-screen and resume, then see the let-go player in the auction room and the kept one's new end season on Contracts. Run in Chromium and Firefox.

**Budget risk [Inference].** Headroom at 7D and 7E is nearly nil:

| Chunk | Measured / budget | Left | Estimated change | Proposal needed? |
| --- | --- | --- | --- | --- |
| `tiered-career.worker.js` raw | 550,398 / 550,500 | 102 B | +3 to 6 KB (schemas, migration, preview) | Yes |
| `tiered-career.worker.js` gzip | 164,378 / 164,400 | 22 B | +1 to 2 KB | Yes |
| `TieredCareerApp.js` raw | 36,814 / 36,900 | 86 B | +2 to 4 KB if the panel is inline | Yes |
| `TieredCareerApp.js` gzip | 9,257 / 9,300 | 43 B | | Yes |

Sources: `docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md:75-78`, `STAGE7E_AUCTION_DROPOUT.md:59-60`, `docs/BUNDLE_BUDGETS.json`.

A lazy chunk avoids most of the `TieredCareerApp.js` growth, but it raises `total:script files` from 13 to 14 and the offline manifest. `tiered-portable.js` grows a little for export V15 [Unverified: its current measurement].

**Risks.**
- The determinism of the rollover order.
- The auction progress depends on the finished save, so renewals must be locked before the first lot.
- A long Playwright run (a full season).
- The import memory peak (item 83) if the record grows.
- Q1(c) would be about two to three times this size.
