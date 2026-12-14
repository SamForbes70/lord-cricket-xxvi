# Plan step 6: the live T20 auction room

Branch `step6/auction-room`, from `main` at `73f941c`. Inputs: owner items 28, 45, 49 to 55 and 58 to 73 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md) (items 72 and 73, the clock and the bid step, are recorded there by this branch as the eighteenth answer; items 74 to 80, the owner's answers to this pull request's first round of questions, as the nineteenth).

**Headline.** A three-tier career started from now on (world state V12) holds a pre-season T20 auction after every season. The renewals run first, as before; the players not renewed and the free-agent pool are then auctioned one lot at a time in the auction room, before the squad floor top-up and the next opening. A winning bid is a one-off signing fee from club cash (a new cash ledger entry, `AUCTION_SIGNING_FEE`); the wage follows the player's asking wage within the wage budget. Every computer-run club bids on its own scouted estimates, never a true rating. The auction records only the user's decisions (bid or drop out); a lot whose clock runs out is a drop-out; the same decisions always give the same squads, and each auction is sealed into the next opening. A V11 career is offered the auction at a season opening, as the user's choice (owner decision 78, section 4.1); careers saved earlier (world states V8 to V10) and the tournament auction are unchanged.

## 1. The rules

| Rule | Value | Source |
| --- | --- | --- |
| Who is auctioned | Every free agent after the renewals and the expiries: players not renewed and the pool (item 28 rules) | Items 50 and 28 |
| Lot order | A seeded draw per player (SHA-256 of `LC_TIERED_AUCTION_LOT_ORDER_V1`, the base seed, the season and the player id), so the order tells nothing of a rating | Proposed |
| Opening bid | 0k (a player no club bids on stays a free agent) | Proposed |
| Bid step | Each new bid beats the current one by 5% of it, at least 25k, rounded to the nearest 5k (a half up) | Item 73 |
| Fee | Paid from club cash at once; no fee cap and no cash ceiling; no borrowing (a bid above the club's cash is not allowed) | Items 51 and 52 |
| Wage | The player's asking wage, within the wage budget, with the minimum wage kept back for each place still needed to reach 18 | Item 51 |
| Squad | At most 22; a bid is allowed only if the club can still complete a keeper and five bowling-capable players within 22 (B4a); after the auction every club reaches 18 by the existing top-up | Item 55 |
| Computer-run clubs | Bid while their squad is below 20, on the middle of their own scouted ranges (stage 7A), keeping back cash equal to the wage top-up limit of their next tier, with a maximum fixed when the lot opens: an equal share of spendable cash per open place, scaled by believed quality (40 to 80 maps to 0 to 1, capped at 1.5), plus 0.5 for a first keeper and 0.25 for a sixth bowler; floored to 5k and never above cash. They never see the clock. | Items 53 and 54; the numbers proposed |
| Ties | The highest maximum bids first; equal maximums go to the earliest club in the pick order (the weakest first, decision 26) | Proposed |
| Clock | 20 seconds by default; 20, 60, 200 or Off, kept per browser; running out sends a drop-out | Items 53 and 72 |

The config is `TIERED_AUCTION_CONFIG_PROPOSED_V1` (`packages/data/src/tiered-auction.ts`). Its bid step is owner-approved (item 73); the opening bid, the computer target, reserve and valuation numbers are proposed and go to the owner (section 7).

## 2. The engine and the rollover

`runTieredAuction(setup, decisions)` (`packages/simulation/src/tiered-auction.ts`, package entry `@lcxxvi/simulation/auction`) is pure: it replays the user's decisions from the first lot and stops at the first decision it still needs, or at the end. On each lot the computer-run clubs settle first (the club with the highest maximum at or above the next legal bid bids it, until none can); then, while the user's club may bid and does not lead, the engine needs a decision: B bids the next legal bid (and the computers settle again), D drops out. A decision the auction did not ask for is refused.

`advanceTieredCareerAtRollover` (economy V4 only) keeps every club's contracted players and youth graduates in pick order, builds the set-up (each club's cash after the season's payments and scouting, wage budget and wages, squad shape, own exact ratings, reserve; each lot's role, asking wage, every club's belief and the managed club's ranges for the room), runs the auction, applies it (a contract `ct-auc-s###-####` with origin `FREE_AGENT_SIGNING`, an economy ledger `FREE_AGENT_SIGNED` entry with an "Auction: ..." summary, and a V3 cash entry `AUCTION_SIGNING_FEE` for a fee above 0), seals the auction record and then fills each squad to the floor as before. Without every decision it throws `TieredAuctionPending`. The V11 path keeps its order (start, free agents, floor per club) and its bytes.

## 3. Persisted versions (nothing widened)

| New version | What it is |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V12_AUCTION` and `..._MATCH_DAY` | World state V11 with economy V4 and `lastAuction` (null before the first rollover) |
| `LC_SQUAD_ECONOMY_STATE_V4`, `LC_CLUB_CASH_STATE_V3`, `LC_CLUB_CASH_LEDGER_ENTRY_V3` | Economy V3 with cash state V3, whose ledger adds V3 entries (the only ones that may be auction signing fees) |
| `LC_TIERED_AUCTION_CONFIG_V1`, `LC_TIERED_AUCTION_RECORD_V1` | The rules, and each lot's winner, fee, bid count and the user's decisions, hash-sealed |
| `LC_TIERED_AUCTION_PROGRESS_V1` | An auction under way: the decisions so far, in a settings row bound to the finished save's hash and revision |
| `LC_TIERED_STORED_OPENING_V3` | A V12 opening as stored (same rows as V2) |
| `LC_PERSISTENT_WORLD_PORTABLE_V13_WORLD_V12` | Export V13: export V12's layout for a world state V12 save |

19 new JSON schemas (607 in all); every earlier schema file is byte-identical. On load and import a V12 opening is checked as V11 is, plus the auction record's hash, season, managed club, one lot per player, winners among the 24 clubs, and its fees equal to the ledger's auction signing fees, entry by entry.

## 4. The auction room

When a V12 season is finished, Home's main button reads "Open the auction room". The room (`apps/web/src/tiered/TieredAuctionRoom.tsx`, its own page chunk) shows the lot (name, role, age, last club, asking wage), the user's club's scouted ranges as text, the current bid and its leader, the next legal bid and the club's cash, Bid and Drop out, the clock and its setting, a table of every club's cash, squad size and needs, and the lots settled so far; at the end, the results (sold, unsold, fees, top fee, the user's signings) and "Start the new season".

The worker runs the auction (`apps/web/src/tiered/tiered-auction.ts`, an on-demand worker chunk): the set-up is built once per finished save by running the rollover to the auction, and each decision then replays the auction from the set-up, which takes milliseconds. Only the room view leaves the worker: the user's club's ranges as text, no true rating and no other club's belief. The decisions are saved after each one, so a reload resumes at the same lot and bid. The last decision closes the season and commits the next opening; the progress row is then deleted. The progress row is not exported: an export taken during an auction holds the finished season, and the auction starts again after an import.

Accessibility: native buttons (Bid and Drop out stay focusable while the worker is busy, `aria-disabled` rather than `disabled`); the room's heading takes the focus; a polite status region announces each decision point (lot, leader and bid, next bid), 10 and 5 seconds left, and a drop-out by the clock, never every second; the countdown has `role="timer"` (not announced); with the clock Off the lot waits for the player.

### 4.1 Adding the auction to a V11 career (owner decision 78)

A V11 career at a season opening shows an offer on Home: "Add the pre-season auction? From this season's end, unrenewed players and free agents are auctioned, fees paid from club cash. This cannot be undone." with the button "Add the auction". Nothing happens unless the user presses it; the offer is not shown during a season (after a match day) or to any other version. Pressing it runs `migrateTieredWorldStateV11ToV12` (`packages/simulation/src/tiered-world-state.ts`) and commits the result as the next save; the Home heading then takes the focus.

The upgrade follows the stage 7A V10 to V11 migration, which the owner approved, and adds no rule of its own:

- It is allowed only at a season opening (nothing of the season played), and the revision is kept.
- Every field of the V11 opening is kept. The scouting state stays as it is: each club's level, the user's setting and every range. Every balance stays, and every cash and economy ledger entry keeps its own version and hash. The cash state becomes V3, so from now on it may hold auction signing fees, and the economy becomes V4.
- `lastAuction` is null until the first auction, which is at the end of that season.
- The V11 state is read and never changed. The same V11 save upgraded twice gives byte-identical V12 state. There is no way back.
- At season 1's opening the upgrade gives exactly the state a new V12 career of the same seed starts with.

One check changed to allow this. A V12 opening with finished seasons may now hold no auction record, but only while the career has held no auction: no auction contract in its contracts or economy ledger, and no auction signing fee in its cash ledger. A career that has held an auction must still name its last one at every opening.

No schema or persisted format changed for the upgrade. Tests:

- `tests/unit/tiered-user-match.test.ts` (section 8 of its header) covers the field-by-field comparison and determinism.
- The same file covers an upgraded season 2 opening: stored, loaded, exported as V13 and imported byte-stable.
- The same file closes a career upgraded at season 1's opening with its auction.
- `tests/ui/tiered-career-step6-upgrade.spec.ts` covers the offer taken with the keyboard, the reload and playing on.

## 5. Measurements

### 5.1 Soak: four auctions (`scripts/step6/stage6-auction-soak.ts`)

`NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-auction-soak.ts --seasons 4` (seed `lcxxvi-step6-auction-soak-v1`, managed club `team-12`, a scripted user who bids while the next bid is at most 400k and the club believes the player 55 or better). Each season is played match day by match day, then its auction is held and replayed from the recorded decisions. Exit 0: every replay gave the same next opening byte for byte, every balance stayed at 0 or above, the cash ledger's fees equalled each record's, and every squad held 18 to 22 players with a keeper and five bowling-capable players.

| Auction before season | Lots | Sold (for a fee) | Unsold | Fees | Top fee | User decisions (lots, won) | Cash min, median, max, total | Squads | Floor top-ups | Replay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 115 | 97 (30) | 18 | 5,250k | 450k | 22 (10, 5) | 0, 0, 2,200, 10,601 | 20 to 22 | 0 | identical |
| 3 | 91 | 53 (19) | 38 | 5,675k | 900k | 18 (12, 3) | 0, 325, 3,950, 17,828 | 20 to 22 | 0 | identical |
| 4 | 81 | 49 (30) | 32 | 7,425k | 815k | 18 (11, 2) | 0, 750, 2,310, 20,103 | 20 to 22 | 0 | identical |
| 5 | 93 | 53 (26) | 40 | 8,130k | 990k | 21 (16, 4) | 0, 651, 2,695, 19,826 | 20 to 22 | 0 | identical |

A season took 124 to 135 s to play. The soak runs the rollover to the auction for every decision (19 to 23 previews, 37 to 49 s an auction); the game builds the set-up once and then replays only the auction for each decision. [Inference] Total cash still grows (10,601k to 19,826k after four rollovers) but more slowly once fees are paid: 26,480k of fees over the four auctions, against 21,000k of payments a season. Whether cash still only accumulates is for the 20-season rerun of item 52.

### 5.2 Bundles (`npm run build`, then `npm run budgets:check`)

The owner approved the budgets in decision 74. `docs/BUNDLE_BUDGETS.json` now holds exactly those numbers, plus baseline entries for the two new chunks at their measured sizes. The budgets were not changed with `--update`. The upgrade's code made the worker's raw size and the page chunk's raw size go over at first: 540,338 against 540,000, and 35,250 against 35,000. Two changes brought both back within budget. The two migrations and the two upgrade commands now share their code, and the offer's text is shorter. Measured with `node scripts/bundle-budgets.mjs --measure` on the final tree:

| File | Raw | Gzip | Budget raw / gzip | Result |
| --- | --- | --- | --- | --- |
| `assets/tiered-career.worker.js` | 539,807 (main: 528,750) | 160,934 (main: 157,725) | 540,000 / 162,000 | within |
| `assets/TieredCareerApp.js` | 34,899 (main: 34,144) | 8,783 | 35,000 / 9,000 | within |
| `assets/TieredAuctionRoom.js` (new page chunk) | 5,303 | 2,066 | 5,900 / 2,300 | within |
| `assets/tiered-auction.js` (new worker chunk: engine and room view) | 4,843 | 2,297 | 5,400 / 2,550 | within |
| `assets/tiered-portable.js` | 16,467 (main: 16,203) | 6,775 | 18,000 / 7,300 | within |
| `assets/tiered-explainer.js` | 16,395 | 6,054 | 19,000 / 6,700 | within |
| `offline-manifest.json` | 1,851 | 697 | 1,900 / 780 | within |
| `total:script files` | 13 | | 13 | within |

`budgets:check` passes: 85 metrics are within budget. The worker grew because of the new versions' schemas and checks, the V12 rollover path, the runtime's auction commands and the upgrade. The engine and the room's view are in the on-demand worker chunk, which loads the first time the room opens.

### 5.3 Save size and import memory

A V12 opening adds the auction record (one entry per lot: player id, winner, fee, bid count, decisions; 81 to 115 lots a season in the soak) and one cash ledger entry per fee (19 to 30 a season). [Inference] That is a few tens of kilobytes a season, held once in each opening. The item 37 browser import measurement of a season 21 export was NOT RUN. By owner decision 80 it is measured in the 20-season cash rerun (item 52), not before this merge.

## 6. Checks

Revisions: `b8fb3a9` is the first step 6 commit; `8b73e01` adds the record binding, V12 scouting screens and room clock fixes. The checks marked `8b73e01` ran on that commit (or on the identical working tree just before it was committed).

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Build of all packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `8b73e01` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `8b73e01` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `8b73e01` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `8b73e01` | PASS (607 JSON Schemas verified) |
| Web build | `npm run build` | `8b73e01` working tree | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` | `8b73e01` working tree | FAIL (exit 1, 7 lines; section 5.2 and owner question 1) |
| Auction unit tests | `npx vitest run tests/unit/tiered-auction.test.ts` | `8b73e01` | PASS (15 tests) |
| Related unit tests | `npx vitest run tests/unit/tiered-scouting.test.ts tests/unit/tiered-economy.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts tests/unit/tiered-world-contracts.test.ts tests/unit/tiered-auction.test.ts` | before `b8fb3a9` (same simulation code) | PASS (6 files, 368 tests) |
| Persistence and screens | `npx vitest run tests/unit/tiered-persistence.test.ts tests/unit/tiered-user-match.test.ts tests/unit/tiered-screens.test.ts` | `b8fb3a9` plus the room and screens fixes, before the record binding fix | PASS (3 files, 40 tests) |
| Room in the browser, Chromium | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-step6-auction.spec.ts --project chromium` | `8b73e01` working tree | PASS (1 test, 3.4 min) |
| Room in the browser, Firefox | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-step6-auction.spec.ts --project firefox` | `8b73e01` | PASS (1 test, 3.9 min) |
| Scouting screens, Chromium | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage7a-scouting.spec.ts --project chromium` | `b8fb3a9` plus the screens fix | PASS (1 test) |
| Four-season auction soak | `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-auction-soak.ts --seasons 4 --output <scratch>` | before `b8fb3a9` (same simulation code) | PASS (4 auctions, every replay identical) |
| Full unit gate | CI `verify.yml` | pushed head | NOT RUN locally; dispatched on the branch |
| `tests/unit/tiered-match-day.test.ts` | `npx vitest run tests/unit/tiered-match-day.test.ts` | | NOT RUN locally (in the CI unit gate) |
| Season 21 import memory (item 68) | browser import of a 20-season V12 export | | NOT RUN (owner question 7) |

## 7. Owner answers (nineteenth answer, 14 December) and questions left

The owner answered the eight questions of the first round (items 74 to 80 in the decisions record):

1. Budgets: approved as proposed (item 74, section 5.2).
2. The computer clubs' bidding numbers: accepted for now, to be tuned after the 20-season cash rerun (item 75).
3. Unsold players stay free agents. Only the existing squad floor top-up signs anyone after the auction (item 76).
4. The clock restarts at each decision point (item 77).
5. V11 careers are offered a one-way upgrade at a season opening, built in this pull request (item 78, section 4.1).
6. An auction under way is not exported, for now (item 79).
7. The V12 import memory is measured in the 20-season cash rerun (item 80).
8. The user's own renewals: noted, and not part of this step.

New questions:

- None. The upgrade follows the stage 7A migration (section 4.1) and needs no new rule.
