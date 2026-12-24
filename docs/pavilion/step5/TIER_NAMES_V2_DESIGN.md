# The new name list for three-tier careers, and the rest of the invented world: design

**Status: design only.** Nothing is built. Code was read at `main` `cf3dae8`. This page follows owner items 242 to 248 (24 December) and the owner's later direction the same day: remove the fantasy world and keep the Australian one, give the eight-club side grade-cricket names, and add two star players. The player list itself is a separate draft that the owner checks first (item 245); it is not in the repository. New names of formats are working names. Numbers after V21 assume no other stage takes them first.

## Headline

1. **The new list is a second name layer beside the first.** Ratings, roles, ids, seeds and engines do not change. A new career plays exactly the matches it would have played under invented names.
2. **One new save version, V22, on top of the saved batting order (V21).** Every career already started keeps the names it started with.
3. **New careers have no invented-names choice.** The invented pack stays in the code as the ratings base. Two radio buttons go, and about 20 test files need changing.
4. **Youth players and free agents get ordinary names when shown, not in the save.** This leaves every seed and hash alone. The career's nationality ledger already lists them in a fixed order, so no new saved field is needed.
5. **After this build a new three-tier game still shows eight invented nations.** Everything else in section 5 is either fixed by this build or belongs to another mode.
6. **The eight-club side needs its own stage.** Its names are tied to a pinned world, and its scenario and tournament text has names typed in.
7. **The two stars are the one part that changes how the game plays.** Today's editing rules would mark every career "Custom world" and lift the rating limit for every player. That needs the owner's choice (question 2).

## 1. The new layer

| | First layer (kept) | Second layer (new) |
|---|---|---|
| Format | `LC_TIERED_NAME_LAYER_V1` | `LC_TIERED_NAME_LAYER_V2` |
| Id | `australian-domestic-names-24-01` | `australian-indian-names-24-02` |
| Base pack | `fictional-tiers-24-01` | the same pack and hash |
| Tier 2 | eight Women's Big Bash League clubs | eight IPL clubs, altered names (items 243, 244) |
| team-23, tier 3 | ACT women's side | ACT men's side (item 246) |
| Other 15 clubs, 300 players | | copied unchanged |

- **V1 is not widened.** Its competition list, its gender list and its id are fixed values in `packages/contracts/src/tiered-name-layer.ts`. V2 is a new schema with its own lists.
- **V2 competitions:** Sheffield Shield, Big Bash League, WNCL Expansion, Australia Domestic Select, Indian Premier League, Men's Second XI. The build drops any that no club uses. **V2 gender:** Men only.
- **Listed ids:** the 180 new people and 9 new clubs take new listed ids after the V1 range, so one listed id never means two people.
- **Checks:** V2 has its own pins, validator and byte check. The V1 ones stay as they are, because older careers use them.
- **The unaltered names never enter the repository.** The check against them runs outside it.

## 2. The save version

| Part | Now, with V21 | New |
|---|---|---|
| World state and match-day state | V21 | V22 |
| Stored opening | V12 | V13 |
| Portable export | V22 | V23 |

- **What changes in V22:** the `nameLayer` field may hold a V1 reference, a V2 reference or null. A new career always holds V2. Nothing else changes shape.
- **Why a version is needed:** the V17 to V21 schemas accept only the first layer's id, so a V2 reference in them would widen a saved format.
- **Older careers:** V16 to V21 saves with the first list keep it, women's clubs included. V8 to V21 saves without a list keep the invented names. Both open as they do today. No upgrade changes a career's names.
- **If an older career is later upgraded to V22** for another feature, it carries its own reference (V1 or null) across. This is why V22 accepts all three. Older builds refuse a V22 save.
- **Export V23** must keep the wash-out and batting order checks of V22. Those checks are chosen by version name in `packages/persistence/src/tiered-portable.ts`, so V23 must be added to each one.
- **The runtime holds one layer today** (`tiered-runtime.ts`). It must pick the file from the open career's reference, and drop the other when a different career is opened.

## 3. New careers have only the new names

- `create()` in `tiered-runtime.ts` always writes the V2 reference. The worker's `names` option goes.
- `TieredCareerApp.tsx` loses the two radio buttons and their state. The note that names are altered from real clubs and players, and not fictional, stays on the page.
- If the layer file cannot be loaded or fails its hash, a new career is refused with a clear message. It must never fall back to invented names.
- `packages/simulation` keeps creating careers without a layer. Tests, proof runs and old saves need that path, and it is not reachable from the page.

**Tests that assume the invented names today**

- **The choice itself:** `tests/ui/tiered-career-name-layer.spec.ts` checks that "fictional" is selected first.
- **Names typed in:** `tests/ui/tiered-career-saves.spec.ts` has five.
- **Names read from the invented pack:** the browser specs stage4a, 4b, 7b, 7d, 7e, 7f, 8a, 8b, 8c, 9a, 9b, step6-auction, step6-upgrade and player-editor-e2b-careers. They should read names from the V2 layer through one helper in `tests/ui/tiered-career-helpers.ts`.
- **Need only a run:** 4c, 5a-replay and 7a-scouting use clubs but no pack names.
- **Unit tests stay:** `tiered-name-layer.test.ts` ("a career without the layer is the fictional one"), `tiered-traits.test.ts` and `world-edit-set.test.ts` cover older careers.
- **Old careers need a browser test of their own.** The page can no longer create one, so the spec must import small stored exports: one with no layer and one with V1.

## 4. Youth players and free agents

Today's pools are small: 32 by 32 names for youth (`player-lifecycle.ts`) and 24 by 24 for free agents (`squad-economy.ts`). The names are drawn in the middle of the seeded draws, then saved. Changing the pools would change the saved world and its hashes, and changing their sizes could change later draws.

**Recommended: choose the name when it is shown.**

1. A new pinned list ships 200 ordinary first names and 400 surnames, which gives 80,000 pairs. The mix suits Australian and Indian domestic cricket.
2. Every created player already has one entry in the career's nationality ledger. The ledger is saved, numbered and only ever added to.
3. Walk the ledger in order. Each player's starting pair is a hash of the career's base seed and the player's id.
4. If the pair is already used by the layer, by the career's edit set or by an earlier entry, step to the next pair.

- **Unique for the whole career.** Retired players stay in the ledger, so their names are not reused. A new entry can never change an earlier player's name.
- **Enough names.** The 20-season proof run's ledger was 0.35 MB at season 21, about 1,750 players at 200 bytes each [Inference]. At that rate, 200 seasons would reach about 17,500 [Inference]. The ledger's own limit is 20,000.
- **Same name everywhere.** One function serves the career screens, match screen, replay, auction, renewals and press. The build must test that every created player, emergency youth included, has a ledger entry before being shown.
- **Free text needs care.** Text is swapped by whole name today, and invented names repeat among created players. Text that names a created player must be swapped with that player's id in hand. If two share an invented name in one match, the build must show the right one or fail a test, not leave the invented name.
- **Edit set players** keep the names the set gives them. Saving the ordinary names instead was rejected: a bigger save for the same answer.
- **Only V22 careers with a V2 reference** use this. Older careers keep the names they have shown so far.

## 5. Where an invented name would still show in a new game

| Place | After this build |
|---|---|
| Clubs, grounds and starting players of a new three-tier career | Fixed by the layer |
| Youth players and free agents | Fixed by section 4 |
| Names shared by two players, inside sentences | Fixed by section 4, if tested as described |
| **The eight nations:** club choice, squads, profiles, international tables and results | **Still invented** (section 8) |
| Match screen when browser storage is blocked | Still invented: the names travel by `localStorage` (`display-names.ts`). The build should instead refuse, or ask the career worker again |
| Player editor and world editor on the three-tier world | Still invented unless this build adds the layer to `tiered-base.ts`. Recommended, as part of this build |
| Exhibitions between the 24 clubs | The same: they need the layer too |
| Club colours | Kept. They are not names, but were made for the invented clubs |
| Inside the save and the exported file | Invented names remain, because hashes cover them. Not shown on a screen |
| Quick match, eight-team career, tournaments, rain, scenarios | Still invented (section 7) |
| "About" text, the title page and help lines that say "fictional" | Must be reworded: `main.tsx`, `CareerApp.tsx`, `PitchInspection.tsx`, `RainApp.tsx`, `ScenariosApp.tsx`, `TournamentsApp.tsx`, each when its mode changes |
| Careers already started | Unchanged by design |

## 6. With player and world edit sets

The order stays as items 175 and 197 set it:

1. Start from the invented pack, then apply the V2 layer's names.
2. Any name the edit set gives wins.
3. Tier swaps last: the club's layer entry and home ground move with the club. Players keep their ids, so their names follow them.

- A set made earlier still works, since it is tied to the base pack and not to a layer. The editor should show the V2 names.
- A set may give a player a name the layer also uses. The set check compares names with the invented pack only. With the layer always on, it must compare with the names the player will see.

## 7. The eight-club side

This covers the eight-team career, quick match, tournaments, scenarios and rain. No club or player names are drafted here: many grade cricketers are private amateurs, and the owner is being asked about that separately.

**What pins the names today**

- The world `fictional-eight-01` is pinned by file and canonical hash (`packages/data/src/world-pins.ts`). The T20, one-day, red-ball and rain engines, the season scheduler and the career all check it.
- The pack id is a fixed value in the contracts `competition.ts`, `custom-competition.ts`, `world.ts` and `career.ts`. The hash is stored in saves, schedules and match manifests, and in many test fixtures.
- **So the world file must not be edited.** Changing one name would break every existing save and every recorded match.

**Names read or typed directly**

- `packages/data/src/scenario-pack.ts` and `tournament-pack.ts`: club and player names inside titles, briefings and objectives.
- `apps/web/src/main.tsx`: one ground's picture is chosen by comparing the ground's name. It must compare the ground's id.
- Tactical briefings and the field view (`tactical-briefing.ts`, `field-presentation.ts`) carry names as fields such as `bowlerName`. The swap by id only handles a field called `name`, so these rely on the text swap. Whether saved career stories hold names was not checked [Unverified].

| Route | For | Against |
|---|---|---|
| **A. Display layer (recommended)** | Same method as the three-tier side. Hashes, engines, fixtures and records untouched. Covers all five modes | Every screen must pass through the swap. Scenario and tournament text must be rewritten with ids |
| B. Shipped copy of the world | `LC_NEW_GAME_WORLD_COPY_V1` already lets a quick match or eight-team career use edited names | Tournaments, scenarios and rain do not accept one. Uses the slot the player's own edited world needs. Puts the names inside every save |

**Formats under route A**

- A new layer format for 8 clubs, 160 players and the grounds, with its own pins.
- **Careers already started must keep their names,** so a new eight-team career has to record its layer. The career and its export need one new version each.
- A saved single match, tournament or rain match has no field for a layer. Either each gets a new version, or old ones simply show the new names. Recommended: new names for all of these, since they are short and names do not affect them; only careers are versioned.
- Scenarios are not saved worlds. Their text can change without a format change, but any test pinned to the pack's bytes must move with it.

## 8. The eight nations

They are in `fictional-nations-08-01`: eight names and colours, a home nation for each club, and a nationality for each player.

- **Names only.** Add eight display names to the layer. The change is small, and every view already gets the name from the nation's id. But nationality is part of the game's balance, not of the player: each nation has 60 players, and each club has 14 from its home nation and 6 from six others. Shown as real countries, most players would represent the wrong one.
- **Real nationality.** This needs a new nation pack, a new identity version and new rules. The list is nearly all Australian and Indian, so eight equal pools cannot be filled from it. It would touch the call-ups, the club protection rule, the 60-player pools, youth nationality, the foreign player limit and same-nation tier swaps, and it needs its own proof run.
- **Invented regions with ordinary names,** for example "Northern" and "Coastal" sides. As small as the first route, with no false claim about a real player's country.

## 9. The two star players

This page calls them star one (keeper and batter) and star two (leg-spinning all-rounder, elite fielder). Final ratings are not proposed here; the owner's answers are pending.

**What exists for three-tier careers.** A world edit set can create a player with exact ratings, a nation and traits, replacing one squad member. The format already has a "shipped preset" origin (item 190), not yet used. What stands in the way:

- **The marking.** Any set that changes a rating marks the career "Custom world".
- **The limit.** Such a career lets every player grow to 95, or 100 if Unrestricted, instead of 86 (item 194). Two stars would change the development of all 480 players.
- **The totals.** Realism allows 95 a rating and 810 in total for T20. The best shipped player already totals 809. A leg-spinner who also bats and fields at the top level would probably pass 810 [Inference], which forces Unrestricted.
- **One set a career.** A player's own edit set would push the stars out.
- **Ageing.** Ratings fall from about 31, so the stars fade and retire unless a rule says otherwise.

**Recommended route: a small "featured players" pack of its own.** It is pinned, applied before the player's edit set, and recorded in V22 beside the name layer. It does not count as an edit, so there is no marking. Only the two stars get a higher limit, held by their ids. Each replaces a player of the same nation and role, so the nation counts still hold. This needs a new lifecycle model version, since the limit today is one number for everybody. If the owner's answers are late, V22 ships without it and the pack takes the next version.

**What the eight-club side lacks.** Its career accepts edited names and colours only, never ratings, and has no nations and no per-player limit. Exhibitions can already take edited ratings through the roster path. Stars in the eight-team career need a new world version or the same featured pack built again there, plus new balance checks. Scenarios and recorded matches must never include them, because their checkpoints would change.

**Balance.** Both worlds need a before and after run: win rate of the clubs that hold the stars, title share over 20 seasons, wages and auction prices.

## 10. Download cost, measured

| | Raw bytes | Gzip bytes |
|---|---:|---:|
| First layer file, kept for older careers | 137,377 | 10,595 |
| Second layer file, draft | 136,774 | 10,721 |

- **Shipping both adds about 137 KB raw and 10.7 KB gzip, and one file.** The first cannot be dropped while older careers must open.
- The other-files total and the offline precache limits would both be passed, so the build needs approval to raise them (question 4).
- The ordinary-name list is about 5 KB raw [Inference]. The growth of the career worker is not measured.

## 11. Tests

- **Same play:** two careers from one seed, one with V2 and one with no layer, give the same match and season hashes over at least one full season and rollover.
- **Layer:** counts, unique names, pins, ids in world order, and refusal of a changed byte.
- **Saves:** V22 save, load, export and import; V16 to V21 fixtures open with their own names; V1 schemas unchanged; a V21 schema refuses a V2 reference.
- **Created names:** unique over 20 seasons, unchanged after each rollover, reload, export and import, and never equal to a layer name.
- **No invented names:** a browser test that walks every three-tier screen, including a match and its replay, and fails on any name from the invented pack or the old pools. Nations are excepted until section 8 is settled.
- **Edit sets:** the set's name wins; a tier swap moves the V2 club and ground.

## 12. Size and order

All sizes are [Inference]. Step 1 is the owner's check of the draft list.

| Step | What | Size |
|---|---|---|
| 2 | V2 contract, data file, pins and validator | Small |
| 3 | V22, opening V13, export V23, about 10 new schema files. After V21 merges | Medium |
| 4 | Runtime with two layers, the choice removed, editor and exhibitions on V2 names | Medium |
| 5 | Ordinary names for created players | Medium |
| 6 | Tests moved, "no invented names" walk, limits measured | Medium |
| 7 | Nations, by the answer to question 1 | Small for display names, large for real nationality |
| 8 | Featured players, three-tier side, with balance runs | Large |
| 9 | Eight-club layer, its text and its save version | Large |
| 10 | Featured players, eight-club side | Large |

Steps 2 to 6 are one pull request, so no build ships half the names. Steps 7 to 10 are separate.

## Questions for the owner

1. **What should the eight invented nations become?** (a) Ordinary regional side names, display only. (b) Real country names, display only, with most players shown under the wrong country. (c) Real nationalities, with new international rules and a proof run. (d) Leave them for now. **Recommended: (a).** It removes the last invented names from a new three-tier game cheaply and says nothing untrue about a real player.
2. **How should the two stars be allowed above the normal limits?** (a) A featured players pack: only those two go higher, and the career is not marked. (b) A shipped edit set under today's rules: the career is marked "Custom world" and every player can grow to 95 or 100. **Recommended: (a).** It is more work, but the rest of the game stays as it was balanced.
3. **Are the stars in every new career?** (a) Always. (b) A tick box when starting a career, on by default. **Recommended: (b),** so a balanced game without them stays possible.
4. **May the download limits rise for the second name file?** About 137 KB raw, 10.7 KB gzip and one more file, with final numbers measured at the build. (a) Yes. (b) No, and older careers lose their names. **Recommended: (a).**
5. **For the eight-club side, should saved single matches and tournaments also switch to the new names?** (a) Yes; only careers already started keep the old ones. (b) No; everything saved keeps the old names, which needs new versions of several more formats. **Recommended: (a).**
