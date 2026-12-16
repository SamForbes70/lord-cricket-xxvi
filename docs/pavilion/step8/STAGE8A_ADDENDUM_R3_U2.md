# Stage 8A addendum: named friends and rivals (R3) and the replayed upgrade (U2)

Read-only design, a companion to `STAGE8A_MORALE_DESIGN.md` in the same folder. Code read at `main` `f968650`; `main` is now `ea6402d`, which differs only in two documents. The owner has answered the stage 8A questions: Q1 (a), Q2 (a), Q3 C2, Q4 **R3**, Q5 P2 with no re-plan, Q6 S4 with the managed club's suggested eleven weighing morale, Q7 **U2**, Q8 (a). This addendum sets out R3 and U2, which the main paper only sketched, and the questions they leave open. Code claims cite `file:line`; anything unchecked is marked [Inference].

## A. Named friends and rivals (R3)

### A.1 Variants

- **B1, match by match.** Bonds act on every match: +1 when picked alongside a friend, -1 when his rival is picked and he is not, +1 when he is picked and his rival is not. A three-season trial (section B) showed this is too strong. Bonds made 13% of all morale points in season 1 and 27% by season 3. A player picked with a friend every match settles near +16, and a challenger who never displaces his rival near -16 on top of the playing-time loss.
- **B2, season by season (Recommended).** Bonds form at a season opening and act at openings and rollovers only, from facts the season records (matches played, who left, who arrived). They stay a seasoning on results and playing time, at 4% to 11% of morale points (section B), and are cheap to compute and explain.
- **B3, friends only.** As B2 but with no rivals. Simplest, but item 119 names "relationships with team-mates", and rivalry for a place is the most visible one in a squad game.

### A.2 How bonds form (B2)

Bonds are pairs and are symmetric. They form only at a season opening, after the new standings (regular or squad player, main paper 2.2) and captains are set, in player id order. Each draw is the first 8 hex digits of SHA-256 over `["LC_TIERED_BOND_V1", baseSeed, season, kind, idA, idB]`, modulo 100: the same pattern as the refusal draw (`packages/simulation/src/tiered-renewals.ts:66-69`).

- **Friends.** Two players at the same club who have both been there at least 2 seasons (tenure 2 or more, main paper 2.6), each with fewer than 2 friends. Chance 4%, plus 4 if they share a nationality (`nationality` in `packages/data/worlds/fictional-nations-08-01.json`, then the save's `nationalityLedger`), plus 4 if their ages are within 3 years, so at most 12% a pair a season.
- **Rivals.** A squad player aged 23 or more with no rival names, as his rival, the weakest regular of his own role at the club (by the seven skills the selection sums; `fixture-policy-v2.ts:37-46`) who has no rival. The chance is 30%. Roles are KEEPER, BATTER, BOWLER and ALLROUNDER (480 players: 48, 216, 144 and 72 in the starting world).
- **Caps.** At most 2 friends and 1 rival per player, so at most 3 bonds.

### A.3 How bonds end or change

- A rivalry ends at an opening when the two are no longer at the same club, or when both are regulars. It does not flip to friendship in 8A.
- A friendship survives a move. It ends at an opening once the two have been at different clubs for 2 seasons, or when either retires.
- A friendship cannot sour into a rivalry in 8A. Flips are left to 8B (A.7).

### A.4 Morale effects (numbers table for approval)

| Event | When | Points | Reason line |
| --- | --- | --- | --- |
| Played together: he and a friend both played in 7 or more of the club's 14 tier matches | rollover, before the refusal draw | +2 per friend, at most +4 | "Enjoys playing with NAME" |
| Won the place: he played 4 or more tier matches more than his rival | rollover, before the refusal draw | +2 | "Winning his battle with NAME" |
| Lost the place: his rival played 4 or more more than he did | rollover, before the refusal draw | -2 | "Losing out to NAME" |
| A friend left his club (he stayed) | rollover, step (4) | -3 per friend, at most -6 | "Misses NAME" |
| His rival left the club | rollover, step (4) | +1 | "Glad to see NAME go" |
| A friend from another club joined his club, or he joined his friend's | opening | +3 each | "Reunited with NAME" |

Bond events are added to the main paper's season order: "played together" and "rival" go with step (1), before the refusals, so they count in this season's refusal chance. "Left" goes at step (4), and "reunited" at the opening.

### A.5 Computer clubs, selection and renewals (items 120 and 122)

Every club's players have bonds under the same rules. Bonds reach selection and renewals **only through morale**. No eleven picks a friend because he is a friend, and no renewal plan keeps or drops a player for a bond. Strength stays dominant (S4) and no new selection term is needed. A computer club reads only its own players' morale (stage 7B).

### A.6 Hidden information (item 124)

- **Own squad:** the managed club sees its own players' bonds exactly, on the player page ("Friends: NAME (CLUB), NAME. Rival: NAME") and in the reason line.
- **Bonds that cross clubs:** a friend at another club is shown by name and club only. Nothing about that player's other bonds or morale is shown.
- **Other clubs:** other clubs' bonds, among their own players, are never sent to the page. A bond with no own player in it has no key in any view, reply or launch copy.
- **Scouting:** 8A does not reveal bonds through scouting. That is a possible 8B rule, alongside traits.

### A.7 Stored data, bytes and versions

Bonds live inside the not-yet-built `LC_TIERED_MORALE_STATE_V1` (main paper section 7): a list of `[idA, idB, kind, sinceSeason, seasonsApart]` in id order. Nothing extra is saved per match, because "played together" and "won the place" are counted at the rollover from the season's completions.

- **Size, measured in section B:** 313 to 340 pairs (friends and rivals) at season 10, 12.5 to 13.6 KB of JSON. That is about 21 to 23 bytes per live player, on top of the main paper's 12 to 15 KB. [Inference] The total stays under 30 KB per opening, about 0.25% of an 11 MB opening, with no growth per season because ended bonds are dropped.
- **Versions:** the bond draw is versioned `LC_TIERED_BOND_V1`. Because 8A is not built, the bonds go into morale state V1 itself, so no extra record version is needed.

**8B hooks.** The bond rules take, per player, a scale for each chance and effect in tenths (the main paper's 2.8 hook). For example, a sociable trait could double the friend chance and a combative trait could raise the rival chance. A flip rule (a long rivalry turning into friendship, or a friendship souring) can arrive as bond rules V2 without changing 8A careers.

## B. Simulation with the owner's answers

**Method.** This reuses the main paper's scratch script and the patched copy of the compiled simulation (`morale-sim-r3.ts` in this folder). Each run was a closed loop on world state V14, 10 seasons, on three seeds (about 23 minutes a run). It used the owner's answers: drift /16, the approved driver table, P2 refusals for every club with no re-plan, S4 selection for every club eleven, R3 variant B2, and C2 captains for every club, including the managed one. The C2 rule: keep the captain if he is still a regular at the club; otherwise the regular with the longest tenure, then the highest skill total, then player id. The managed club `team-12` was played by the computer, so its auto eleven is the suggestion and weighs morale. It kept the computer's suggested renewals and dropped out of every auction lot.

**What is simplified:**
- The user does not name a captain.
- The underpaid rule is not modelled.
- Nationality is read from the nation pack and the nationality ledger.
- The managed club makes no choices of its own.
- One count is off: 2 of 480 players fall outside 0 to 2 friends, which suggests the cap needs a unit test.

| Measure, 10 seasons | Seed a | Seed b | Seed c |
| --- | --- | --- | --- |
| Season-end morale, mean | 47 to 51 | 47 to 51 | 47 to 51 |
| 10th to 90th percentile | 33 to 66 | 33 to 66 | 33 to 65 |
| Lowest, highest | 2, 93 | 6, 85 | 14, 85 |
| Share 40 to 59 | 53% | 51% | 54% |
| Computer elevens changed by morale | 3.9% (130 of 3,360) | 2.8% (95) | 3.8% (127) |
| Computer renewals refused | 12.9% (162 of 1,259) | 13.3% (169 of 1,272) | 12.1% (155 of 1,276) |
| Managed club: kept, refused | 41, 5 | 49, 4 | 53, 7 |
| Auction lots sold a season | 80 | 81 | 78 |
| Squad sizes | 18 to 20 | 18 to 20 | 18 to 20 |
| Friends per contracted player, seasons 4 to 10 (none, one, two) | 34%, 26%, 40% | 32%, 27%, 41% | 30%, 27%, 44% |
| Players with a rival | 26% | 25% | 25% |
| Pairs at season 10 (friends, rivals) | 262, 61 | 258, 55 | 277, 63 |
| Friend pairs split across clubs at season 10 | 60 | 57 | 41 |
| Bond JSON at season 10 | 13.2 KB | 12.5 KB | 13.6 KB |
| Players moved by a bond event a season (seasons 4 to 10) | 244 | 246 | 249 |
| Bond points as a share of match driver points (from season 3) | 10% to 12% | 9% to 12% | 10% to 12% |

**Bond events a season (seasons 4 to 10, mean of the three seeds):**
- 69 friendships form and about 63 end: about 41 after two seasons apart, 23 on retirement.
- 31 rivalries form and 31 end.
- 88 "played together".
- 57 rivalries decided by 4 or more matches.
- 59 "friend left" and 25 "rival left".
- Reunions are almost never seen (0 or 1 a season), because few players move back to a friend's club within two seasons.

**Selection, refusals and titles:**
- With bonds added, the share of elevens changed (2.8% to 3.9%) and the refusal rate (12% to 13%) are as in the main paper's runs.
- Extremes widen a little (lowest 2, highest 93).
- Tier 1 titles: team-05 won 6 of 10 on seed c and 5 of 10 on seed b. That is more concentrated than the main paper's open run (4 of 10). Item 84's check should be rerun on more seeds [Inference: too few seeds to say morale causes it].

**Trial of B1 (match by match), 3 seasons, one seed:** bond points rose from 13% to 27% of all match points by season 3, which is why B2 is recommended. That trial read nationality only from the ledger (122 to 180 of 480 players known), so it under-counts friendships.

## C. Upgrading a V14 career by replaying its last season (U2)

### C.1 What a V14 save holds of the last finished season

| Needed for the replay | Where it is saved | Enough? |
| --- | --- | --- |
| Every tier match in play order, with both elevens, captains and the result | The completed season record: `tiers[i].completedMatches` (`packages/contracts/src/tiered-world-state.ts:61-71`), loaded with `loadCompletedSeason` (`packages/persistence/src/tiered-world.ts:1309`) from the ref in `completedSeasons`. User-played matches are in record V2 (`packages/simulation/src/tiered-world-state.ts:332`) | Yes |
| Promotions, relegations, champions | `promotedTeamIds`, `relegatedTeamIds`, `championTeamId` (`tiered-world-state.ts:61-71`, contracts) | Yes |
| Internationals played (+1 each) | `internationalCompletions` (contracts `tiered-world-state.ts:122`) | Yes |
| Last season's squads and skills (to set regulars and squad players) | Last season's roster pack. Lifecycle V2 and later embed the current and previous season's packs, and every pack is stored in its own row (`packages/contracts/src/player-lifecycle.ts:34-41`; `loadRosterPack`, `tiered-world.ts:1338`) | Yes [Inference: the previous pack is still embedded or in its row at a V14 opening; to check in the build] |
| Contract year last season, renewals, departures, arrivals, tenure | The economy ledger, every line with its `seasonNumber`, `type`, `teamId` and `playerId` (`packages/contracts/src/squad-economy.ts:185-212`). Rollover lines carry the new season's number (`packages/simulation/src/tiered-economy.ts:849-851`). It keeps up to 50,000 lines (`packages/contracts/src/tiered-renewals.ts:108`) | Yes, while it stays under 50,000 [Inference: about 500 lines a season] |
| The managed club's own renewals and refusals | `lastRenewals` (renewal record V1) | Yes |
| Who was away on international duty for each club match | The season progress's call-up list, not kept once the season closes (the completed record has no `callUps`; `tiered-world-state.ts:109-131`, contracts) | **No**: only the elevens of internationals survive, not the 13-man squads (spares) or the exact dates |
| Pay against asking wage at last season's opening | Not stored | **No** |
| Last season's morale, captains and bonds | Did not exist | **No**, by definition |

### C.2 The replay

At the upgrade, offered at a season opening N with N of 2 or more:

1. **Start.** Every live player at 50, with tenure from the ledger: seasons since his latest `INITIAL_CONTRACT_REGISTERED`, `FREE_AGENT_SIGNED`, `YOUTH_ROOKIE_CONTRACT_SIGNED` or `MINIMUM_SQUAD_TOPUP_SIGNED` line for his present club (`squad-economy.ts:185-194`), counted to season N-1.
2. **Opening of season N-1:**
   - regulars from the N-1 roster pack (main paper 2.2);
   - contract year -2 for each player with a rollover line at season N ending or renewing his contract (`CONTRACT_RENEWED`, `CONTRACT_EXPIRED_TO_FREE_AGENCY`, `CONTRACT_ENDED_ON_RETIREMENT`);
   - new-club +3 for players with a joining line at season N-1;
   - underpaid not applied;
   - no captains, no bonds.
3. **The 14 rounds.** Every tier match in play order, by main paper 2.1 and 2.2, with the drift, and +1 for each international played. **Fallback for call-ups:** in a club match whose date falls within an international window (the first to the last international date of that window, from `internationalCompletions`), a player of a nation in that window who was not picked gets no playing-time points.
4. **Rollover N-1 to N:**
   - titles and tier moves from the record;
   - no refusal draw (V14's draws already happened);
   - +4 for each `CONTRACT_RENEWED` line at season N;
   - no team-mate bond losses (no bonds yet);
   - off-season drift.
5. **Opening N, as for a native V15 career:**
   - new-club reset from the joining lines at season N;
   - contract year from the current contracts;
   - underpaid from the current asking wage;
   - captains by C2 with no +5 at the upgrade (see Q3);
   - bonds formed by A.2 with the derived tenure.

A season-1 opening (no finished season) skips steps 2 to 4, which is the same as a new career. If the record or the pack cannot be loaded, the upgrade is refused with the reason, and the career stays V14 and playable (see Q4).

### C.3 Cost and determinism

- **Load:** one completed season record (168 tier and 24 international completions with scorecards) and one roster pack. [Inference] A few MB, read once, well under the 768 MiB import budget. The replay is arithmetic on about 6,700 player-match entries, milliseconds. A browser measurement is still needed before the build.
- **Determinism:** the replay reads only sealed saved data, has no random step except the bond draw (seeded by base seed, season and pair), and writes a new V15 state. The V14 state is not changed, and the same save upgraded twice gives the same bytes. Tests: upgrade twice and compare; replay against a V15 career played from the same opening (the two should match except on call-ups, underpaid and captains/bonds, so the test pins the size of that difference).

### C.4 What the player is told

The offer, at an opening: "Add morale, captains and team-mates. Your players' morale is worked out from last season's results, selections, contracts and promotions. Two things were not saved and count as neutral: international call-up squads and pay at the start of last season. Captains and friendships start this season. This cannot be undone." After the upgrade, each own player's reason line is the replayed one (for example "Dropped from the side" or "Relegated").

## D. Owner questions (new or still open)

**Q1. Friends and rivals numbers (A.2 to A.4).** (a) **Approve as written (Recommended)**: caps 2 friends and 1 rival; friend chance 4% plus 4 for the same nation and 4 for ages within 3 years, from tenure 2; rival chance 30% from age 23 against the weakest regular of his role; season effects +2 played together (at most +4), ±2 won or lost the place, -3 friend left (at most -6), +1 rival left, +3 reunited. Simulated: about 1.1 friends a player, a quarter with a rival, bonds about a tenth of match points. (b) Match-by-match effects (B1): livelier, but bonds reached 27% of points in 3 seasons. (c) Friends only (B3). (d) As (a) with friendships ending as soon as the two are at different clubs: simpler, but no reunions and no "friend at another club" line.

**Q2. Can bonds flip in 8A?** (a) **No, flips come with 8B traits (Recommended)**: keeps 8A small and leaves the rule to the trait that drives it. (b) A rivalry of 3 seasons becomes a friendship by a seeded 25% draw. (c) A friend who wins your place becomes a rival.

**Q3. Captains of computer clubs, and the first naming.** (a) **Keep the captain while he is a regular at the club; otherwise the regular with the longest tenure, then the highest skill total, then player id, with the +5 for a new captain but no +5 when captains are first named in a new career or at an upgrade (Recommended)**: stable, explainable, and no one-off boost from bookkeeping. (b) As (a), but the first naming also gives +5 (as simulated; 24 players +5 in season 1). (c) The highest skill total among regulars each season: the strongest player captains, but captains change more often and "stripped" -6 fires more.

**Q4. U2 fallbacks.** (a) **Recommended**: call-ups are treated as no playing-time points during international windows for players of nations in the window who were not picked; underpaid is skipped for the replayed season; the upgrade is refused with a reason if the record or pack is missing; a season-1 career gets no replay. This is the nearest workable rule: everything else in C.1 is saved. (b) As (a), but if the record or pack is missing, upgrade with everyone at 50 (the old U1) instead of refusing. (c) Replay the last two seasons where both are saved: closer to a native career, about twice the load, and the earlier season's pack may be only in its row.

**Q5. Bonds shown for a friend at another club.** (a) **Name and club only (Recommended)**: it is your own player's bond; nothing of the other player's morale or bonds. (b) Hide friends at other clubs. (c) Show them and their current morale band: leaks another club's hidden value (item 124), not advised.
