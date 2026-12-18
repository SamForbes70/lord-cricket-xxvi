# Plan step 8, stage 8B: personality traits

**Headline.** A three-tier career started from now on (world state V17) gives every player five traits at three levels: temperament, ambition, loyalty, leadership and sociability. They are drawn from the career's base seed and the player's id when the player first appears, saved with the morale state, and can move one level at a time over a career. Traits act only through 8A's morale and its consequences: how far moods swing after a match, how much tier moves, titles, captaincy, pay and friends matter, a new "Wants to play at a higher level" for ambitious regulars below tier 1, the renewal refusal chance (4 points either way), how friendships form, which regular a club makes captain, a +2 for young players under a Natural leader captain, and friendships that sour and rivalries that mend. Nothing reaches the match engine, a rating, a selection term, development or a wage (items 120 and 154; item 163: no wage effect). The managed club sees its own players' traits exactly; another club's player's traits are revealed one by one from what its scouting state already holds; computer clubs never read another club's traits. A world state V15 or V16 career plays exactly as before unless the user adds traits at a season opening. The rules are owner items 154 to 165 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, "Thirty-sixth answer") with the design `STAGE8B_TRAITS_DESIGN.md`. This covers the three-tier career only; the eight-team career and its flavour words are unchanged (item 157).

## 1. The rules as built (items 154 to 160)

All in `packages/simulation/src/tiered-traits.ts` (numbers and draws, one table `MORALE_TRAIT_RULES_V2`) and `packages/simulation/src/tiered-morale.ts` (where they act), as rules `LC_TIERED_MORALE_RULES_V2`. A morale state V1 (a V15 or V16 career) runs rules V1 exactly as before.

- **Traits (items 154 and 157).** Five digits 0, 1 or 2 in the order temperament (Fiery, Even-tempered, Calm), ambition (Content, Keen, Ambitious), loyalty (Itchy feet, Steady, Loyal), leadership (Quiet presence, Team player, Natural leader), sociability (Private, Easy-going, Sociable). Level 1 plays as rules V1. Draw: first 8 hex digits of SHA-256 over `["LC_TIERED_TRAIT_V1", baseSeed, "INITIAL", playerId, trait]`, mod 100; 25/50/25% a level, leadership 30/55/15%. Drawn at a career's first opening for every live player, and at each opening for a player new to the career (youth, new free agents). A name layer career has exactly the traits of the fictional career on the same seed.
- **Effect numbers (item 155, design section 2).** Match drift divisor 22, 16, 11 by temperament. Promotion, relegation and titles scaled 5, 10, 15 tenths by ambition, and "Wants to play at a higher level" -3 at the season end for an Ambitious regular of a tier 2 or 3 club not promoted. Refusal chance: 8A's curve +4, 0, -4 by loyalty, clamped 1 to 40, drawn as `LC_TIERED_RENEWAL_REFUSAL_V3`; underpaid scaled 15, 10, 5. Made captain and stripped scaled 5, 10, 15 by leadership. Friend chance +3 for each Sociable player of a pair and -3 for each Private one (floor 0), a Private player's friend cap 1, played together and a friend left scaled 5, 10, 15. Scaling is `trunc(points * tenths / 10)`.
- **Captains and mentoring (item 156).** A club that needs a new captain takes the regular of the highest leadership, then 8A's order. The managed club still names its own. At each opening every other squad player aged 22 or under at a club whose captain is a Natural leader gets +2, "Looked after by captain NAME". Like 8A's captain effects, this is worked out from the stored captains and traits each time the opening's morale is read, not stored.
- **Change rules (item 158, design 3.3).** At each rollover, after the off-season drift, each live player may change one trait by one level: the 11 rules in the design's order, the first whose condition holds and whose draw `["LC_TIERED_TRAIT_V1", baseSeed, "CHANGE", season, playerId, code]` falls below its chance. The latest change of each live player is saved and kept while the opening's season is at most 3 after it, for the line on the player page.
- **Bond flips (item 159, design section 4).** At the season end, after titles and bonds and before the refusal draw, a friendship of two players of one club and role, one a regular and the other a squad player aged 23 or more who played 4 or more fewer tier matches, neither with a rival, sours at 15% (+10 Ambitious, +10 Fiery, -10 Calm, -10 Sociable squad player; floor 0) into a rivalry, -2 each "Fell out with NAME". At an opening, a rivalry that 8A would end because both are now regulars at one club mends at 30% (+10 each Sociable, -10 each Private, -10 each Fiery; floor 0) into a friendship when both are under their friend cap, +2 each "Made peace with NAME"; otherwise it ends as in 8A. Draws `["LC_TIERED_BOND_FLIP_V1", baseSeed, season, SOUR or MEND, lower id, higher id]` mod 100.
- **Reveal (item 160, design section 5).** A club's insight into a player = matches seen in its saved scouting knowledge (at most 24) + 4 at Good or 8 at Elite scouting this season + 12 while the player is its target this season. A trait is known at insight 4 (temperament), 8 (leadership), 12 (ambition, sociability) or 16 (loyalty), and shows its current level. Nothing new is saved. Only the managed club's views use it; no computer decision reads another club's traits (the computer reads its own players' leadership for the captain rule only); `packages/ai` is unchanged.

### 1.1 Readings the design left open

These follow the design's words; none adds a rule. Each is a place an owner may want a different reading.

- **Season of a change.** The change draw is keyed by the season just played, and the change is recorded with that season. "Kept for 3 seasons" is read as kept while the opening's season minus the recorded season is at most 3.
- **Tenure for LOY_GROWS and SOC_ALONE.** Seasons at the club after the rollover: 8A's tenure (already counted up at the rollover) for a player who stayed, 1 for a player who moved, 0 for a free agent.
- **LOY_FALLS.** "Changed club or became a free agent" is read as a player who had a club and is at another club or none after the rollover; a free agent who signs for a club does not count.
- **Friends for SOC_FRIENDS and SOC_ALONE.** Friendships at the season end (after souring) between players still in the game after the rollover.
- **The Private cap after the upgrade.** The upgrade keeps bonds as they are (design 7.3), so an upgraded Private player may keep 2 friends until one ends; the cap of 1 holds for every new friendship and every mend. The save check of the cap is 8A's (at most 2 friends, 1 rival for everyone).
- **Pronouns (item 164).** The design's line "Keeps more to themselves" (SOC_ALONE) is shown as "Quieter in the dressing room", and the Natural leader's line "young team-mates settle under them" as "young team-mates settle under a Natural leader", so 8B's text has no pronoun. The design gave lines for levels 0 and 2 only; the middle levels have plain lines ("Moods move as most players' do."). 8A's lines are unchanged.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Morale state V2 (`LC_TIERED_MORALE_STATE_V2`, core and sealed), rules `LC_TIERED_MORALE_RULES_V2`, reason codes V2 | V1's player row plus the five trait digits; the latest trait change of each player `[id, trait, from, to, season, code]`; V1's 22 reasons plus WANTS_HIGHER_TIER, LOOKED_AFTER, FELL_OUT, MADE_PEACE |
| Draws `LC_TIERED_TRAIT_V1`, `LC_TIERED_BOND_FLIP_V1` | Section 1 |
| Renewal record V3 (core and sealed) and refusal draw `LC_TIERED_RENEWAL_REFUSAL_V3` | Each entry also carries the player's loyalty; the check is the curve plus its adjustment, clamped |
| World state V17 (`LC_PERSISTENT_WORLD_STATE_V17_TRAITS`, opening, and its match-day save: core, stored, in memory) | V15's fields with morale state V2, `lastRenewals` V1, V2 or V3, and `nameLayer`: null or the pinned layer reference |
| Stored opening V8 | The opening row of a V17 save |
| Export V18 (`LC_PERSISTENT_WORLD_PORTABLE_V18_WORLD_V17`) | Carries a V17 save |

17 new JSON schemas (678 in all; the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` move with their comments). Every earlier schema file is byte-identical. On every load and import of a V17 save, besides 8A's morale checks: the morale hash; every trait change of a live player, in player order, one level, of a season before the opening's and at most 3 before it, with the player's current level equal to its `to` (`MORALE_TRAIT_CHANGE`); a renewal record V3 only in a V17 save, each percent equal to the curve for its morale plus its loyalty's points, clamped. Earlier versions load and validate as before. New careers start as V17 (with or without the name layer); no new career starts as V15 or V16.

## 3. The upgrade (item 161)

A V15 or V16 career at a season opening shows on Home: "Add personality traits. Every player gets five traits, drawn as at the start of a career. Morale, captains, friends and rivals stay as they are. This cannot be undone." with the button "Add traits". `migrateTieredWorldStateV15OrV16ToV17` draws each player's traits as at a career's start, carries morale, reasons, captains and bonds over unchanged, keeps the name layer (V16) or sets it null (V15), and keeps every other field and the revision. It refuses once the season has started (`MIGRATION_NOT_AT_SEASON_OPENING`). The same state gives the same V17 bytes, and the V15 or V16 state is never changed. A V14 career first takes 8A's upgrade (unchanged), then this one. Checked by unit tests and by the soak script (section 6).

## 4. What the user sees (item 162)

- **Squad:** a "Character" column (the words of the levels away from the middle, "Even keel" when every trait is level 1) and each player's leadership beside "Make captain".
- **Player page:** "Character: Fiery. Keen. Loyal. Natural leader. Easy-going." and one line a trait, with the latest change ("Grown into the captaincy, season 6"). Another club's player or a free agent: each trait known or "Not yet known", with "Seen in 14 matches; Good scouting" (and "; a target").
- **Renewals:** the chance reads "14% (morale 50, itchy feet +4)"; a Steady player's "10% (morale 50)".
- **Scouting:** the free agents' list and the targets show "3 of 5 known: Fiery, Keen, Natural leader" or "None known yet".
- **Auction room:** each lot shows "Character: " and the traits the managed club knows (item 162).
- **New reason lines:** "Wants to play at a higher level (-3)", "Looked after by captain NAME (+2)", "Fell out with NAME (-2)", "Made peace with NAME (+2)".

## 5. Budgets

**Bundle (item 163).** Measured with `npm run build` then `node scripts/bundle-budgets.mjs --measure` on `33d4b9a`; the raise is the separate budget-file-only commit `dcd5fd6`, for the owner to approve.

| File | Budget before | Measured | Proposed |
| --- | --- | --- | --- |
| `tiered-career.worker.js` raw / gzip | 599,700 / 180,600 | 615,939 / 186,121 | 616,000 / 186,200 |
| `TieredMorale.js` raw / gzip | 3,000 / 1,150 | 4,169 / 1,396 | 4,200 / 1,400 |
| `TieredCareerApp.js` raw / gzip | 41,600 / 10,400 | 42,024 / 10,486 | 42,100 / 10,500 |
| `TieredAuctionRoom.js` raw / gzip | 6,800 / 2,600 | 6,898 / 2,615 | 6,900 / 2,700 |
| `TieredRenewals.js` raw / gzip | 6,100 / 2,200 | 6,198 / 2,192 | 6,200 / 2,200 (unchanged) |
| `tiered-portable.js` raw / gzip | 18,100 / 7,500 | 18,241 / 7,513 | 18,300 / 7,600 |

Everything else is within its budget (`main.js` 1,358,506 raw and 331,344 gzip; `tiered-auction.js` 5,006 and 2,355).

**Import memory (768 MiB, not raised).** `scripts/step8/stage8b-upgrade-export.ts` (new) imports the season-21 export V16 of a V15 career (`s21-v16-of-v15.lcxxvi`, stage 8A's input), upgrades it to V17 at the season-21 opening (3.7 s; the same twice; the V15 state unchanged), writes export V18 (64,280,017 bytes, sha256 `febd12d7...`) and re-imports it to the same state (Node import 70 s). `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export s21-v18-of-v16.lcxxvi --season 21 --port 4297`, Chromium 141, on this branch's build at `dcd5fd6`: **PASS, peak PSS 629 MiB** of 768 (peak RSS 855 MiB; before 363 MiB, after 552 MiB; import 63 s; page JS heap at most 21 MiB; no page errors; "Season 21 (2047), tier 2"). One run, with three soak jobs loading the four-core machine; 8A's run of the V16 file peaked at 596 MiB and 7F's 15 runs at 610 to 658 MiB.

## 6. Soak (item 165)

`scripts/step8/stage8b-traits-soak.ts` (new) plays a three-tier career season by season with the computer's rules for every club (the managed club `team-12` keeps the players the computer's rule would keep and drops out of every lot), checks every season's state twice from the same input (replay identical), the friend and rival caps, that no trait moved more than one level or without a recorded change, and that no soured pair is still friends, and writes one row a season. Run in a Linux container (4 cores), at most three jobs at once, at `acfea81` (the simulation code is unchanged since; later commits touch the page, tests, budgets and docs only). Raw outputs stay outside the repository.

**All twelve runs finished** (six seeds, V15 and V17, 20 seasons each). The runs were resumed from per-season checkpoints after two container restarts; a resumed run's seasons 1 to 10 match an unbroken run of the same seed (opening hashes, champions and refusals), so resuming does not change results.

| Seed | Version | Seasons | Refusals a season | Tier 1 champion refusals a season | Bottom four refusals a season (all four) | team-05 tier 1 titles | Most titles | Repeat champions | Distinct champions | Soured (eligible) | Mended (eligible) | Trait changes a season | Squads | Floor breaks | Replay identical | Failed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| a | V15 | 20 | 15.65 | 0.30 | 3.85 | 5 of 20 | 10 | 9 | 5 | n/a | n/a | n/a | 18 to 21 | 0 | yes | False |
| a | V17 | 20 | 14.95 | 0.40 | 2.65 | 6 of 20 | 7 | 8 | 9 | 12 (129) | 2 (53) | 50.5 | 18 to 21 | 0 | yes | False |
| b | V15 | 20 | 14.60 | 0.40 | 3.20 | 13 of 20 | 13 | 14 | 5 | n/a | n/a | n/a | 18 to 21 | 0 | yes | False |
| b | V17 | 20 | 15.95 | 0.40 | 3.25 | 6 of 20 | 6 | 5 | 9 | 11 (99) | 4 (57) | 51.5 | 18 to 20 | 0 | yes | False |
| c | V15 | 20 | 15.65 | 0.20 | 3.65 | 10 of 20 | 10 | 10 | 7 | n/a | n/a | n/a | 18 to 21 | 0 | yes | False |
| c | V17 | 20 | 16.15 | 0.50 | 3.65 | 7 of 20 | 7 | 9 | 6 | 15 (142) | 3 (59) | 53.2 | 18 to 21 | 0 | yes | False |
| d | V15 | 20 | 17.05 | 0.45 | 3.60 | 2 of 20 | 5 | 6 | 11 | n/a | n/a | n/a | 18 to 22 | 0 | yes | False |
| d | V17 | 20 | 17.10 | 0.65 | 3.35 | 7 of 20 | 7 | 4 | 9 | 10 (103) | 4 (45) | 54.7 | 18 to 21 | 0 | yes | False |
| e | V15 | 20 | 17.15 | 0.30 | 3.45 | 5 of 20 | 5 | 8 | 9 | n/a | n/a | n/a | 18 to 21 | 0 | yes | False |
| e | V17 | 20 | 15.40 | 0.20 | 3.60 | 4 of 20 | 4 | 4 | 8 | 19 (139) | 7 (55) | 51.5 | 18 to 21 | 0 | yes | True |
| f | V15 | 20 | 16.80 | 0.20 | 3.55 | 6 of 20 | 7 | 8 | 7 | n/a | n/a | n/a | 18 to 20 | 0 | yes | False |
| f | V17 | 20 | 14.75 | 0.60 | 3.50 | 1 of 20 | 5 | 9 | 8 | 13 (124) | 16 (60) | 52.8 | 18 to 21 | 0 | yes | True |
| all | V15 | 120 | 16.15 | 0.31 | 3.55 | 41 of 120 | 13 | 55 | 44 (sum of seeds) | n/a | n/a | n/a | 18 to 22 | 0 | yes | |
| all | V17 | 120 | 15.72 | 0.46 | 3.33 | 31 of 120 | 7 | 39 | 49 (sum of seeds) | 80 (736) | 36 (329) | 52.4 | 18 to 21 | 0 | yes | |

| Season | Temperament | Ambition | Loyalty | Leadership | Sociability |
|---|---|---|---|---|---|
| 1 | 24/50/26 | 26/50/24 | 26/49/25 | 29/54/16 | 25/50/25 |
| 2 | 24/49/27 | 26/51/23 | 27/49/25 | 29/54/17 | 26/49/25 |
| 3 | 23/49/28 | 26/51/23 | 27/49/24 | 29/54/17 | 27/48/25 |
| 4 | 23/49/28 | 26/51/23 | 27/47/26 | 29/54/16 | 27/46/27 |
| 5 | 22/51/28 | 27/50/23 | 27/46/27 | 29/54/17 | 27/46/27 |
| 6 | 21/51/28 | 27/50/23 | 27/45/28 | 29/54/16 | 27/45/28 |
| 7 | 21/50/29 | 27/50/23 | 27/44/29 | 29/55/17 | 27/44/29 |
| 8 | 22/50/28 | 26/50/24 | 27/43/30 | 29/55/17 | 28/43/29 |
| 9 | 22/50/28 | 26/50/24 | 27/42/31 | 28/55/17 | 28/41/31 |
| 10 | 21/51/28 | 26/50/24 | 27/41/33 | 28/55/17 | 28/40/31 |
| 11 | 21/51/28 | 25/51/24 | 27/40/34 | 28/55/17 | 28/40/32 |
| 12 | 20/52/28 | 26/50/24 | 27/39/34 | 28/55/17 | 29/39/33 |
| 13 | 20/51/29 | 25/51/24 | 26/39/34 | 28/55/17 | 29/38/33 |
| 14 | 20/52/29 | 25/51/24 | 27/39/34 | 28/55/17 | 29/38/33 |
| 15 | 19/52/29 | 25/51/24 | 27/39/34 | 28/55/17 | 29/38/33 |
| 16 | 19/52/29 | 25/51/24 | 28/38/33 | 28/56/16 | 29/38/33 |
| 17 | 19/51/29 | 26/50/24 | 28/39/33 | 28/56/16 | 29/39/32 |
| 18 | 19/52/29 | 26/49/25 | 28/39/32 | 29/56/16 | 29/40/30 |
| 19 | 20/52/28 | 27/48/25 | 28/40/31 | 29/56/15 | 30/41/30 |
| 20 | 20/52/28 | 26/49/25 | 28/40/32 | 30/56/14 | 30/41/29 |

| Seed | Version | team-05 titles, seasons 1 to 10 | team-05 titles, seasons 11 to 20 |
|---|---|---|---|
| a | V15 | 4 | 1 |
| a | V17 | 5 | 1 |
| b | V15 | 10 | 3 |
| b | V17 | 5 | 1 |
| c | V15 | 7 | 3 |
| c | V17 | 7 | 0 |
| d | V15 | 2 | 0 |
| d | V17 | 6 | 1 |
| e | V15 | 5 | 0 |
| e | V17 | 4 | 0 |
| f | V15 | 5 | 1 |
| f | V17 | 1 | 0 |

The trait spread is each trait's levels 0/1/2 in percent at each season's next opening, over the six V17 seeds. The middle levels of loyalty and sociability fall from about 49% to about 40% by season 10 and stay there; Natural leaders fall from 16% to 14%. Natural leaders captained 16 to 24 of the 24 clubs a season (19.8 on average).

What the numbers say [Inference: six seeds; differences below about one refusal a season are within seed noise]:
- Refusals a season are about the same (16.15 V15, 15.72 V17). Tier 1 champions refuse slightly more under V17 (0.46 against 0.31) and the bottom four slightly less (3.33 against 3.55).
- Titles spread a little more under V17: 39 repeat champions against 55, 49 distinct champions against 44, and the most titles by one club 7 against 13. team-05's share falls from 41 to 31 of 120 and, in both versions, mostly comes in seasons 1 to 10 (33 then 8 for V15, 28 then 3 for V17), so it comes from the world pack and fades.
- No floor breaks, squads stay 18 to 22, and every season replays identically.
- Mending is uneven between seeds: seed f mended 16 of 60 eligible pairs, the other seeds 2 to 7.

**The two `Failed: True` rows are false alarms in the soak's own check.** The check says no soured pair may be friends at the next opening, but the approved rule lets a pair that soured at one season's end mend at the next season's opening (a different season). Seed e: the pair soured at the end of season 19 and mended at the opening of season 20. Seed f: the pair soured at the end of season 10 and mended at the opening of season 11. A probe that logged every soured pair's bond at that season's opening and at the previous opening (seeds a, b, c, f, 9 or 10 seasons, 28 sours) found every sour was a single flip in its season: either a friendship formed at that opening, or an older one. None had been a rivalry at the previous opening, so no bond flipped twice in one season (design section 4.2). The soak script now allows that next-opening mend (a friendship dated the next season); the game rules are unchanged.

Other checks, seed a:
- **V15 unchanged:** the 20 season openings of the V15 run have the same opening hashes as the 8A as-built run of item 153 on the same seed (20 of 20).
- **Name layer:** a V17 career with the layer (5 seasons) has the same morale state hash (and so the same traits), refusals, champions and trait spread as the fictional V17 career, every season.
- **Upgrades:** V15 to V17 and V16 to V17 at the season-3 opening, and V14 to V15 to V17 at the same opening: each the same twice, the old state unchanged, every player's traits the career-start draw, morale, captains and bonds kept, the layer kept; each then played on to season 4 with every check passing.

## 7. Verification

Commands in `/home/user/lcxxvi-8b-build` (Linux container, Node 22). PASS means exit 0.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | `33d4b9a` working tree | PASS |
| Lint and boundaries | `npm run lint` | `33d4b9a` working tree | PASS |
| Schemas | `npm run schemas` (678 generated) | `acfea81` plus tests | PASS |
| New and pinned unit tests | `npx vitest run tests/unit/tiered-traits.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | `33d4b9a` | PASS (20, 30 and 84 tests) |
| Full unit suite | hosted CI `pr-gate`, unit shards 1 to 4 | `dcd5fd6` | PASS (the local full run was stopped, not finished) |
| Browser | `npx playwright test --config playwright.ui.config.ts --project=chromium tiered-career-stage8b-traits tiered-career-stage8a-morale tiered-career-stage7f-renewals` | `33d4b9a` build | PASS, 7 tests |
| Bundle budgets | `npm run build` then `npm run budgets:check` | `dcd5fd6` | PASS (91 metrics) after the budget commit |
| Import memory | section 5 | `dcd5fd6` build | PASS, peak 629 MiB |
| Soak | section 6 | `acfea81` | 12 of 12 jobs finished; 10 PASS, 2 flagged by the soak's own check and shown to be allowed next-opening mends |

Not run: Firefox (left to CI `verify`), the owner's PC, a screen reader.
