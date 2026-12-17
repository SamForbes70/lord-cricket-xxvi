# Stage 8B: personality traits, rule proposal for the owner

Read-only design. Code read at `main` `823e2d0` (17 December 2026: stage 8A, the name layer and the owner's items 151 to 153 merged). Nothing is built or decided; every number is a proposal (items 123 and 127). Code claims cite `file:line` on `823e2d0`; anything unchecked is marked [Inference] or [Unverified]. Stage 8B is the three-tier career only (item 127); the eight-team career and its flavour traits are not touched.

**Headline.** Every player of a three-tier career gets five traits, each at one of three levels: temperament, ambition, loyalty, leadership and sociability. They are drawn from the career's seed when a player first appears, saved with his morale, and can move one level at a time over a career (age, captaincy, a long stay, a move, friendships). Traits act only through 8A's morale and its consequences: how far moods swing, how much tier moves and titles matter, the chance of refusing a renewal (4 points either way), how bonds form, which regular a computer club makes captain, and a small lift for young players under a natural leader. Friendships can sour into rivalries and rivalries can mend into friendships (deferred from 8A, item 132). Nothing reaches the match engine, no rating changes, and traits add no selection term (item 120). The managed club sees its own players' traits exactly; another club's player's traits are revealed one by one from the matches the club has seen of him, its scouting level and its targets, worked out from the scouting state already saved, so nothing new is stored for it (item 124). In a scratch trial of real three-tier seasons (3 seeds, 10 seasons, 8A as built against 8A plus these rules; section 9), refusals stayed where 8A put them (15.5 a season against 16.3), squads stayed 18 to 20 with no club below the floor, about 49 players a season changed a trait, about 0.6 friendships soured and 0.4 rivalries mended a season, and Natural leaders captained 17 to 22 of the 24 clubs. On item 153's figures the tier 1 champion refused 0.47 renewals a season against 0.23, and each bottom-four club 0.85 against 0.94; tier 1 titles were as concentrated (team-05 22 of 30 against 21 of 30). Three seeds of 10 seasons cannot separate these from seed noise.

## 1. The traits (item 123)

Five traits, three levels each, stored as the digits 0, 1 and 2. Level 1 is the middle and changes nothing from 8A.

| Trait | 0 | 1 | 2 | What it acts on |
| --- | --- | --- | --- | --- |
| Temperament | Fiery | Even-tempered | Calm | How far morale swings with each club match (the drift) |
| Ambition | Content | Keen | Ambitious | Tier moves and titles; wanting a higher tier |
| Loyalty | Itchy feet | Steady | Loyal | Renewal refusal chance; feeling underpaid |
| Leadership | Quiet presence | Team player | Natural leader | Captaincy choice and points; young team-mates |
| Sociability | Private | Easy-going | Sociable | Forming, keeping and losing friends; bond flips |

**Why these five.** They are five of the seven words of the "Pavilion Personality" workstream ("Temperament, ambition, leadership, confidence, mentoring, loyalty, player relationships", `docs/pavilion/DIRECTION_2026-11-25.md:68`); mentoring is folded into leadership, and confidence is left out because it would most naturally act on performance, which item 120 rules out. Each one acts on a driver or a rule 8A already has, so the trait is visible in the morale reason lines the player already reads.

**What traits never touch.** No rating, readiness or fatigue value passed to the match engine; no batting order; no selection term (morale's own term, item 134, is unchanged); no player development (development changes ratings, which item 120 keeps off limits); no wage or asking wage (owner question Q12). The ball generator and calibrated model are untouched.

## 2. Effects, with exact numbers (rules `LC_TIERED_MORALE_RULES_V2`)

Rules V2 is rules V1 (`packages/simulation/src/tiered-morale.ts:42-49`, items 128 to 134) with the changes below. A player whose five traits are all at level 1 plays exactly as under rules V1, except for the captaincy order in 2.4 (a tie-break) and the bond flips of section 4.

8A's hook scales a driver in tenths and truncates each event (`tiered-morale.ts:154-157`). Truncation swallows most of a scale on the one-point drivers (`trunc(1 * 13 / 10)` is 1, `trunc(1 * 7 / 10)` is 0), so traits scale only drivers of 2 points or more, and temperament changes the drift divisor instead.

### 2.1 Temperament: the match drift

The match drift `trunc((m - 50) / 16)` (`tiered-morale.ts:278`, item 128) uses a divisor by temperament: **Fiery 22, Even-tempered 16, Calm 11.** A steady `d` points a match settles near `50 + 22d`, `50 + 16d` and `50 + 11d` [Inference: from the rule, as in the 8A design, section 1]. The off-season drift (three quarters of the way back) is unchanged.

### 2.2 Ambition: tiers and titles

| Driver (item 129) | Content | Keen | Ambitious |
| --- | --- | --- | --- |
| Promoted +8 | +4 | +8 | +12 |
| Relegated -8 | -4 | -8 | -12 |
| Tier 1 champion +6 | +3 | +6 | +9 |
| Tier 2 or 3 champion +2 | +1 | +2 | +3 |

Scale in tenths 5, 10, 15. New event, **"Wants to play at a higher level", -3** at the season end (before the refusal draw) for an Ambitious regular of a tier 2 or tier 3 club that was not promoted.

### 2.3 Loyalty: refusals and pay

- **Refusal chance** (item 133): the P2 curve's percent (`tiered-morale.ts:80-82`) **+4 for Itchy feet, 0 for Steady, -4 for Loyal**, then clamped to 1 to 40. At morale 50: 14%, 10%, 6%. The draw is unchanged in form (first 8 hex digits of SHA-256 over version, base seed, season and player, modulo 100) under a new version, `LC_TIERED_RENEWAL_REFUSAL_V3`.
- **Underpaid** (-3, item 129): Itchy feet -4, Steady -3, Loyal -1 (scale 15, 10, 5).

### 2.4 Leadership: captains and young team-mates

- **Computer captain choice** (item 130): a club keeps its captain while he is a regular, as now. A new captain is the regular with the **highest leadership**, then the 8A order (longest tenure, highest seven-skill total, lowest player id; `tiered-morale.ts:456`). The managed club still names its own captain at an opening; the Squad screen shows each player's leadership to help.
- **Captaincy points:** made captain +5 becomes +2, +5, +7; stripped -6 becomes -3, -6, -9 (scale 5, 10, 15).
- **Looked after by the captain:** at each opening, every player aged 22 or under at a club whose captain is a Natural leader gets **+2** ("Looked after by captain NAME"). This is the mentoring of the Pavilion list. It never names a player other than the captain.

### 2.5 Sociability: bonds (item 131)

- **Friend chance** a pair a season: 8A's 4% (+4 same nation, +4 ages within 3 years) **+3 for each Sociable player of the pair, -3 for each Private one**, floor 0. So 0% to 18% a pair a season (8A: 4% to 12%).
- **Friend cap:** a Private player has at most 1 friend; others 2, as now.
- **Played together** (+2 a friend, at most +4) and **a friend left** (-3 a friend, at most -6): scale 5, 10, 15 (Private +1 and -1; Sociable +3 and -4). The caps of 8A apply before the scale.
- Rivals are unchanged by sociability (30% from age 23 against the weakest regular of his role).

### 2.6 Order of the steps

Rules V1's order (`tiered-morale.ts:24-35`) with three insertions: at the season end, after titles and bonds, (a) "Wants to play at a higher level" and (b) the friendship that sours (4.1), both before the refusal draw; at the rollover, after the off-season drift, (c) trait changes (section 3.3), which take effect at the next opening; at the opening, after captains, (d) "Looked after by the captain", and in the bond step (e) the rivalry that mends (4.2).

## 3. Assignment, distribution and change

### 3.1 At world creation, and for youth and free agents

Each trait of each player is drawn once, when the player first appears in a career's morale state (the career's first opening for the starting 480, the opening after a youth graduate or new free agent is made): the first 8 hex digits of SHA-256 over `["LC_TIERED_TRAIT_V1", baseSeed, "INITIAL", playerId, traitIndex]`, modulo 100.

| Trait | Level 0 | Level 1 | Level 2 |
| --- | --- | --- | --- |
| Temperament, Ambition, Loyalty, Sociability | 0 to 24 (25%) | 25 to 74 (50%) | 75 to 99 (25%) |
| Leadership | 0 to 29 (30%) | 30 to 84 (55%) | 85 to 99 (15%) |

The draw depends on the base seed and the player id only, not on the season, so the same player in two careers on the same seed is the same character, a reload changes nothing, and a name layer career (world state V16) has exactly the traits of a fictional career on the same seed (the layer changes names only, items 148 and 150).

### 3.2 The existing flavour traits

Today each player has two of 12 flavour traits from an FNV-1a hash of the player id, never saved, with no effect (`packages/projections/src/player-identity-v1.ts:181-217`), shown only on the eight-team career's player page under "Personality · flavour, not a rating" (`apps/web/src/career/PlayerPage.tsx:679-684`). The three-tier career does not show them [checked: no use in `apps/web/src/tiered/`]. Options (Q4):
- **Keep them for the eight-team page only, unchanged (Recommended).** The eight-team career is frozen and pinned; its port is a later stage (item 127), which can decide then. The three-tier screens show only the five traits.
- **Map:** seed a trait from a flavour word where one clearly implies it (Larrikin and Dressing-room joker to Sociable, Quietly spoken to Private, Fierce competitor to Ambitious, Natural mentor to Natural leader, Local favourite to Loyal, Restless traveller to Itchy feet), the rest drawn. Keeps words and traits in step for the port, but skews the distribution (each word falls on about one player in six) and ties a saved value to a display hash.
- **Replace** the flavour words in both careers: touches the frozen eight-team career, not advised in 8B.

### 3.3 How traits change over a career

At each rollover, after the off-season drift, each live player may change **one** trait by **one** level. The rules are tried in the order below; the first whose condition holds and whose draw (`["LC_TIERED_TRAIT_V1", baseSeed, "CHANGE", season, playerId, ruleCode]`, modulo 100) falls below its chance fires, and no later rule is tried for that player that season. Age is at the new season's calendar year.

| Code | Condition | Chance a season | Change | Line on the player page |
| --- | --- | --- | --- | --- |
| TEMP_MATURES | Fiery, aged 28 or more | 12% | to Even-tempered | "Calmer with age" |
| TEMP_CALMS | Even-tempered, aged 31 or more | 6% | to Calm | "Calmer with age" |
| AMB_FADES | Ambitious, aged 31 or more | 12% | to Keen | "Less driven now" |
| AMB_CONTENT | Keen, aged 33 or more | 10% | to Content | "Less driven now" |
| AMB_RISES | Content or Keen, aged 24 or under, a regular of a club promoted or a tier champion | 15% | up one | "Success has lit a fire" |
| LOY_GROWS | Not Loyal, still at the club with 5 or more seasons there | 10% | up one | "Settled at the club" |
| LOY_FALLS | Not Itchy feet, changed club or became a free agent at this rollover | 20% | down one | "Less attached since the move" |
| LEAD_CAPTAIN | Not a Natural leader, his club's captain all season and still at the club | 15% | up one | "Grown into the captaincy" |
| LEAD_SENIOR | Quiet presence, aged 30 or more, a regular | 8% | to Team player | "Speaks up more now" |
| SOC_FRIENDS | Not Sociable, two friends | 10% | up one | "Enjoys the dressing room" |
| SOC_ALONE | Not Private, no friends, 3 or more seasons at the club | 8% | down one | "Keeps more to themselves" |

Caps: one change a player a season; levels stay within 0 to 2; a change never skips a level. The latest change of each player is kept for 3 seasons for the line on his page. Nothing else changes a trait: not morale, not results directly, not the user.

## 4. Bond flips (deferred from 8A, item 132)

Item 132 recorded: "Bonds do not flip in stage 8A; flips come with the traits of stage 8B." The 8A addendum's hook (A.7, `STAGE8A_ADDENDUM_R3_U2.md:58`) foresaw "a flip rule (a long rivalry turning into friendship, or a friendship souring) ... as bond rules V2".

### 4.1 A friendship sours into a rivalry

At the season end, before the refusal draw, for each friendship of two players at the same club, of the **same role**, where one is a regular and the other a squad player aged 23 or more who played **4 or more fewer** of the club's tier matches (the 8A rivalry gap, item 131), and neither has a rival:

- Chance **15%**, +10 if the squad player is Ambitious, +10 if he is Fiery, -10 if he is Calm, -10 if he is Sociable, floor 0 (so 0% to 35%).
- Draw: `["LC_TIERED_BOND_FLIP_V1", baseSeed, season, "SOUR", idA, idB]`, modulo 100.
- The pair becomes a rivalry (so the friend count falls and the rival cap of 1 holds). Each gets **-2** ("Fell out with NAME"), counted in this season's refusal chance.

### 4.2 A rivalry mends into a friendship

At an opening, a rivalry that 8A would end because **both are now regulars at the same club** (item 131) instead becomes a friendship when both are under their friend cap and the draw `[..., season, "MEND", idA, idB]` falls below:

- **30%**, +10 for each Sociable player, -10 for each Private one, -10 for each Fiery one, floor 0 (so 0% to 50%).
- Each gets **+2** ("Made peace with NAME"). Otherwise the rivalry ends as in 8A.

A rivalry that ends because the two part is never mended, and a bond flips at most once a season. Flips act only through morale, as all bonds do (item 131): no eleven, captain or renewal is chosen for one.

## 5. Visibility (items 124, 59 to 61 and 137)

**Own players:** all five traits exactly, with the latest change line (item 124, item 61).

**Other clubs' players and free agents:** each trait is either shown exactly or "Not yet known". A trait is known to a club when its **insight** into the player reaches the trait's threshold:

- insight = matches seen (the knowledge entry's count, already saved, capped at 24; `packages/contracts/src/tiered-scouting.ts:79-82`, items 60 and 63) + **4** at Good or **8** at Elite scouting this season + **12** while the player is one of the club's targets this season (items 93 to 96).
- thresholds: **Temperament 4** (it shows on the field), **Leadership 8, Ambition 12, Sociability 12, Loyalty 16**.

Matches seen are added at each rollover (`packages/simulation/src/tiered-scouting.ts:217`), so a regular in the club's own tier is known on four traits from the next opening at Basic (about 14 matches) and on all five after a second season; a player from another tier is a blank at Basic, shows temperament at Good, temperament and leadership at Elite, and everything while he is an Elite target (8 + 12 = 20).

Nothing new is saved: the reveal is worked out in the worker from the scouting state each time a view is built. Two consequences (Q7): a club that drops its level can see a trait go back to "Not yet known", and a revealed trait shows its **current** level, so a change shows at once. Range draws (item 64) are untouched.

**Computer clubs** know other clubs' players' traits under the same rule, but no computer decision reads another club's traits in 8B: their elevens, captains, renewals and bids read only their own players (stage 7B; items 54, 122). A computer club reads its own players' traits exactly, for the captain rule and nothing else.

**Item 137's exception** (a friend at another club shows his morale band) is not widened: such a friend's traits follow the reveal rule like anyone else's.

**Leak tests** (the 8A pattern, stage 7B): no view, worker reply or launch copy holds a trait value of another club's player that the managed club has not revealed; an unrevealed trait has no key, not an empty one; the morale view of another club's player stays absent.

## 6. What the player sees

| Screen | Own players | Others |
| --- | --- | --- |
| Squad, morale table (lazy chunk `TieredMorale.js`) | A "Character" column, five short words ("Fiery, Ambitious, Loyal, Natural leader, Sociable"; level 1 words left out, "Even keel" when all are level 1) | none |
| Squad, captain control at an opening | Leadership shown beside "Make captain" | none |
| Player page (`PlayerProfileView`, `apps/web/src/tiered/tiered-views.ts:54-66`) | "Character: Fiery. Keen. Loyal. Natural leader. Easy-going." with one line each on what it does, and the latest change ("Grown into the captaincy, season 6") | Each trait known or "Not yet known", with "Seen in 14 matches; Good scouting" |
| Renewals (`TieredRenewals.js`) | "Chance of refusing" now includes loyalty: "14% (morale 50, itchy feet +4)" | none |
| Scouting (free agents and targets) | none | "Character: 3 of 5 known" and the known words |
| Auction room | unchanged (Q11) | unchanged |

New reason lines (morale reason codes V2): "Wants to play at a higher level (-3)", "Looked after by captain NAME (+2)", "Fell out with NAME (-2)", "Made peace with NAME (+2)". The trait descriptions are written without pronouns, because the name layer has women's clubs (item 146); 8A's lines ("Playing for his country") are a separate question (Q13).

One line per trait on the player page:
- Fiery: "Moods swing further with results and selection." Calm: "Takes the ups and downs in stride."
- Content: "Promotion, relegation and titles matter less." Ambitious: "Promotion, relegation and titles matter more; unsettled below the top tier."
- Itchy feet: "More likely to turn down a new contract." Loyal: "Less likely to turn down a new contract."
- Quiet presence: "Captaincy matters less." Natural leader: "First choice to captain; young team-mates settle under them."
- Private: "Slow to make friends; at most one." Sociable: "Quick to make friends; feels it when one leaves."

## 7. Save versions and existing careers

### 7.1 What is new (nothing existing is widened)

| New version | Why |
| --- | --- |
| Morale state V2 `LC_TIERED_MORALE_STATE_V2` | V1 (`packages/contracts/src/tiered-morale.ts:65-90`) with each player's traits (five digits, `^[0-2]{5}$`, about 8 bytes), the latest trait change of each player within 3 seasons `[playerId, trait, from, to, season, code]`, rules V2, and reason codes V2 (V1's 22 codes plus WANTS_HIGHER_TIER, LOOKED_AFTER, FELL_OUT, MADE_PEACE) |
| Rules `LC_TIERED_MORALE_RULES_V2`; draws `LC_TIERED_TRAIT_V1` and `LC_TIERED_BOND_FLIP_V1` | Sections 2 to 4 |
| Renewal record V3 and refusal draw `LC_TIERED_RENEWAL_REFUSAL_V3` | V2's entry checks `refusalPercent` against the curve of its morale alone (`packages/persistence/src/tiered-world.ts:308`, `:321`); V3's entry also carries the player's loyalty, and the check is the curve plus its adjustment, clamped |
| World state V17 `LC_PERSISTENT_WORLD_STATE_V17_TRAITS`, its match-day version, stored opening V8 and export V18 `LC_PERSISTENT_WORLD_PORTABLE_V18_WORLD_V17` | Section 7.2 |

Selection policy `LC_SEASON_XI_MORALE_V3` is unchanged (traits add no term). The scouting state is unchanged (the reveal is derived). About 12 to 15 new JSON schemas [Inference: 8A added 17], so the schema pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` move.

### 7.2 Keeping the chain single: V15 and V16 both lead to V17

World state V16 is V15 plus a reference to the name layer (`packages/contracts/src/tiered-name-layer.ts:85-88`), and the code treats both as morale careers (`packages/simulation/src/tiered-world-state.ts:640-643`). If 8B stacked traits on each, it would need a V17 (V15 plus traits) and a V18 (V16 plus traits), and every later stage would double again.

**Recommended (V1 of Q9):** one new world state V17 = V15's fields with **morale state V2** and a **`nameLayer` field that is either null or the pinned layer reference**. Because V17 is a new version, the optional field widens nothing: V15 and V16 stay exactly as they are and keep loading. Then:
- a new three-tier career starts as V17, with `nameLayer` null (fictional) or the layer (the name layer world), so new careers never again start as V15 or V16;
- a V15 career reaches V17 with `nameLayer` null and a V16 career with its layer reference kept, by the same upgrade (7.3); the upgrade never adds or removes a layer (as today: "no career is ever upgraded to" V16);
- the eight-team career and its versions are untouched.

**V2 of Q9:** two parallel versions, V17 for V15 careers and V18 for V16 careers. No optional field, but twice the schemas, load paths and tests, and the same doubling at 8C.

### 7.3 Upgrading existing careers (item 135 pattern; Q10)

- **U1 (Recommended):** a one-way upgrade offered on Home at a season opening for a V15 or V16 career: "Add personality traits. Every player gets five traits, drawn as at the start of a career. Morale, captains, friends and rivals stay as they are. This cannot be undone." Traits are drawn by 3.1 (so an upgraded career gets the same traits a new career on its seed would have had at its start, without the changes it would have had since); morale, captains and bonds are carried over unchanged; the season's reasons are kept. The same save upgraded twice gives the same bytes; the V15 or V16 state is never changed. A V14 career first takes the 8A upgrade (unchanged, item 135), then this one at the same opening.
- **U2:** as U1, but a V14 career goes straight to V17 in one step (the 8A replay, then traits): one button, more code in one path.
- **U3:** no upgrade; only new careers get traits.

## 8. Budgets

**Bundle (owner item 92).** On `main` the worker measures 599,688 raw and 180,563 gzip against 599,700 and 180,600 (12 and 37 bytes left; budget commit `b3018b8`), and `TieredCareerApp.js` 41,556 and 10,395 against 41,600 and 10,400 (`docs/BUNDLE_BUDGETS.json:109-110`, `:150-151`). [Inference, from 8A's measured growth of 28,463 raw and 9,843 gzip for the morale rules, three save paths and the replay]: 8B adds about 12 to 18 KB raw and 4 to 6 KB gzip to the worker (trait draws, scales, changes, flips, the reveal, V17 load, validation, save and upgrade paths, renewal record V3); about 1.5 to 2.5 KB raw to `TieredMorale.js` (3,000 and 1,150 budget); 0.6 to 1.2 KB to `TieredCareerApp.js` (profile lines, Scouting's character column, the Home offer); 0.2 to 0.4 KB to `TieredRenewals.js`; and about 0.1 KB gzip to `tiered-portable.js` (the V18 row). A measured raise is certain; the build proposes it in its own budget-only commit (Q12). If the owner prefers no raise, the V10 to V14 upgrade paths can move into an on-demand chunk first (8A's option C).

**Import memory (items 44, 68 and 83; 768 MiB budget).** Traits add about 8 bytes a live player (about 4 to 5 KB) and the latest-change list about 6 to 7 KB [Inference: trial, section 9: about 49 changes a season kept for 3 seasons, about 45 bytes each]: about 11 to 12 KB a stored opening of about 11 MB, about 0.1%. The latest stored measurement is a peak of 596 MiB for the 21-season export V16 (`STAGE8A_MORALE.md` section 5), and the highest before it 658 MiB (7F); this stage's brief quotes about 664 MiB after 8A [Unverified: no such figure is in the repository]. The build re-measures the 21-season import as export V18 with the 8A script (`scripts/step8/stage8a-upgrade-export.ts`) and `scripts/step5/tiered-proof-browser-import.ts`.

## 9. Trial measurements (scratch only)

**Method (simplified model on real code).** A scratch worktree at `main` `51c4d45` (the code of `823e2d0`; the merge between them changed only the decisions file) held a trial module in the simulation package with the rules of sections 2, 3.1, 3.3 and 4, switched on by an environment flag, and a copy of the 8A soak script (`scripts/step8/stage8a-morale-soak.ts`) with item 153's figures added. Nothing was written to the repository; the worktree has been removed. Each run played a world state V15 career for 10 seasons with `team-12` managed: every match on auto, the computer's suggested renewals kept, every auction lot dropped, each season closed twice from the same decisions (the two openings were byte-identical in every season of every run). With the flag off the patched build is 8A as built: seed a's first opening matched an unpatched build of `51c4d45` byte for byte (`9d82553d...`), and seed b gave team-05 ten titles in a row, as the 8A build soak's seed B began (13 in a row, item 140). Seeds `lcxxvi-stage8a-soak-a`, `-b` (the 8A build's) and `-c`; three runs at once on 4 cores, about 6 to 10 minutes a season.

**What is simplified:** traits lived in memory, not in the save; the new reason lines were recorded under the code NEUTRAL; the draws used a trial key, so individual draws will differ in the build; the reveal (section 5) was not simulated, because no decision reads it; the user names no captain and makes no choice; no upgrade was run.

| 10 seasons | V15 a | Traits a | V15 b | Traits b | V15 c | Traits c | V15, 3 seeds | Traits, 3 seeds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Refusals, every club, a season (most) | 16.8 (29) | 16.4 (25) | 14.8 (22) | 15.2 (21) | 17.3 (27) | 15.0 (25) | 16.3 | 15.5 |
| Share of kept players refusing | 12.5% | 12.3% | 10.9% | 11.1% | 12.8% | 10.9% | 12.1% | 11.4% |
| Item 153: tier 1 champion's refusals a season | 0.2 | 0.5 | 0.2 | 0.5 | 0.3 | 0.4 | 0.23 (7 in 30) | 0.47 (14 in 30) |
| Item 153: tier 1 bottom four's refusals a season (a club) | 4.3 (1.07) | 4.0 (1.00) | 3.6 (0.90) | 3.0 (0.75) | 3.4 (0.85) | 3.2 (0.80) | 3.77 (0.94) | 3.40 (0.85) |
| Managed club's refusals (10 seasons) | 6 | 4 | 8 | 9 | 6 | 5 | 20 | 18 |
| Auction lots, sold, a season | 112, 76 | 113, 77 | 113, 75 | 111, 73 | 116, 78 | 110, 73 | 113.5, 76 | 111, 74 |
| Squad sizes at openings; clubs below the floor | 18 to 20; 0 | 18 to 20; 0 | 18 to 20; 0 | 18 to 20; 0 | 18 to 21; 0 | 18 to 20; 0 | | |
| Season-end morale: mean range; lowest, highest | 47.3 to 50.4; 4, 85 | 47.5 to 50.7; 4, 99 | 47.2 to 50.6; 11, 90 | 47.5 to 50.8; 13, 97 | 47.3 to 50.4; 12, 90 | 47.6 to 50.6; 8, 88 | | |
| Share 40 to 59 at season ends | 54% | 56% | 54% | 56% | 51% | 57% | 53% | 56% |
| Bands at season 10 (Very unhappy to Delighted) | 0, 112, 225, 138, 1 | 2, 84, 270, 119, 1 | 1, 97, 255, 121, 4 | 0, 94, 264, 116, 4 | 0, 100, 240, 137, 0 | 0, 89, 277, 112, 0 | | |
| Bonds at season 10 (friends, rivals); caps held | 257, 67; yes | 212, 52; yes | 279, 65; yes | 237, 62; yes | 259, 61; yes | 238, 58; yes | | |
| Friendships soured (eligible pairs), 10 seasons | | 5 (61) | | 8 (62) | | 6 (66) | | 19 (189) |
| Rivalries mended (eligible pairs), 10 seasons | | 6 (24) | | 2 (26) | | 4 (28) | | 12 (78) |
| Captain changes a season | 5.5 | 4.4 | 5.2 | 6.5 | 6.1 | 6.1 | | |
| Natural leaders captaining, openings of seasons 2 and 11 (of 24) | | 20, 19 | | 21, 22 | | 17, 20 | | |
| "Wants to play at a higher level" a season | | 33 | | 37 | | 31 | | 34 |
| "Looked after by the captain" a season | | 91 | | 79 | | 85 | | 85 |
| Trait changes a season | | 50.0 | | 48.6 | | 48.6 | | 49 |
| Tier 1 champions | 05 05 03 05 03 03 05 03 03 19 | 05 03 05 05 05 05 03 05 03 05 | 05 x10 | 05 01 05 05 05 05 05 05 05 05 | 01 05 05 05 05 05 05 05 02 03 | 01 05 04 05 19 05 05 02 05 05 | | |
| Most titles by one club; repeat champions; distinct; longest run | 5; 3; 3; 2 | 7; 3; 2; 4 | 10; 9; 1; 10 | 9; 7; 2; 8 | 7; 6; 4; 7 | 6; 2; 5; 2 | 22; 18; 8; 10 | 22; 12; 9; 8 |
| Item 153: team-05's tier 1 titles | 4 | 7 | 10 | 9 | 7 | 6 | 21 of 30 (70%) | 22 of 30 (73%) |

**Trait changes by rule over 30 seasons** (3 seeds): LOY_FALLS 263, LOY_GROWS 269, TEMP_MATURES 159, TEMP_CALMS 142, AMB_FADES 118, AMB_CONTENT 120, SOC_FRIENDS 173, SOC_ALONE 101, AMB_RISES 61, LEAD_SENIOR 44, LEAD_CAPTAIN 22.

**Trait spread** (live players, levels 0, 1, 2), season 2 opening to season 11 opening, seed a: temperament 125, 265, 136 to 122, 264, 139; ambition 141, 259, 126 to 139, 252, 134; loyalty 132, 269, 125 to 142, 222, 161; leadership 154, 288, 84 to 145, 295, 85; sociability 136, 265, 125 to 161, 192, 172. Seeds b and c moved the same way.

**What the trial shows:**
- Traits leave the 8A balance where it was: refusals, auction size, squad sizes and the morale spread are within the seed-to-seed range of the 8A runs. Calm players and the "Looked after" lift keep slightly more players in the 40 to 59 band (56% against 53%).
- **Item 153:** with traits the tier 1 champion refused about twice as often (14 against 7 in 30 seasons) and each bottom-four club slightly less (0.85 against 0.94 a season), so the measured loop is about halved [Inference: 7 and 14 are small counts; the likely cause is the loyalty spread, which gives Itchy feet players at the champion +4 points]. Tier 1 titles stayed concentrated (22 of 30 most titles by one club both ways; team-05 70% and 73%); repeat champions fell from 18 to 12, all of it from seeds b and c. Not distinguishable from seed noise on 3 seeds of 10 seasons; the build soak (section 10) measures 6 seeds of 20.
- **Flips are rare:** about 6 eligible souring pairs and 2.6 eligible rivalries a season, of which about 10% soured and 15% mended. They give a story line a season or two, not a churn.
- **Friendships are fewer** at season 10 (212 to 238 against 257 to 279): a Private player keeps at most one friend, and soured friendships become rivalries.
- **Loyalty and sociability spread outwards** over 10 seasons: the middle level of loyalty fell from about 50% to about 40% of players and of sociability from about 50% to about 35%, because a stay or two friends pushes one way and a move or none the other. Temperament, ambition and leadership kept their shape. Over 20 seasons this could thin the middle further [Inference]; the build soak watches it, and Q5 (b) and (c) are the simpler alternatives.
- **Leadership decides most captains:** Natural leaders are 15% of players but captain 17 to 22 clubs, because a club picks its Natural leader whenever it needs a new captain and keeps him while he is a regular.

NOT RUN: the reveal, the managed club's own choices, the upgrade, the name layer (it changes names only), more than 3 seeds or 10 seasons, a browser run.

## 10. Soak plan for the build

`scripts/step8/stage8a-morale-soak.ts` gains a V17 mode (`--version 17`, and `--layer` for a V17 career with the name layer), and the build adds a stage 8B soak that reports per season:

- **Item 153:** refusals a season at the tier 1 champion (by the season's champion) and at the tier 1 bottom four (the last four rows of the final tier 1 table), and team-05's share of tier 1 titles; plus most titles by one club, repeat champions, distinct champions and the longest run (item 84).
- Refusals at every club, renewals, auction lots and lots sold; squad sizes at openings (18 to 22), the floor (a keeper and five bowling-capable players) and clubs below it.
- Morale at season ends (mean, 10th and 90th percentile, extremes, bands), bonds (friends, rivals, caps), **flips** (soured and mended, and the pairs eligible for each), captains (changes, and how many are Natural leaders), "Wants to play at a higher level" and "Looked after" counts.
- Traits: the distribution of each trait at every opening (no drift towards one level), changes a season by rule, and the one-change cap.
- Every season closed twice from the same decisions, the two openings byte-identical (8A's check).

Runs: six seeds (the six of item 153) for 20 seasons as V17, compared with the same seeds as V15 from `main` (item 153's runs, rerun for the same code revision if `main` has moved); one V17 name layer career of 5 seasons (the layer's checks); the upgrades V15 to V17 and V16 to V17 at season 3, twice each, with the old state unchanged; and the V14 career taken through 8A and 8B at one opening. At most three soaks at once on the 4-core container [Inference: about 6 minutes a season with three at once, so about 2 hours a 20-season run].

## 11. Risks

- **Item 153's loop.** Traits keep the average refusal chance where 8A put it (loyalty is symmetric, 25% each side), but Natural leaders captain more and keep their own clubs' young players happier; the trial (section 9) and the build soak watch the champion's refusals against the bottom four's.
- **Pinned checks.** V15 and V16 seasons must stay byte-identical (the 8A soak pins and `tests/unit/tiered-morale.test.ts`), and V14 rollovers keep their pins. V17 seasons need new pins.
- **Hidden information.** A trait is a hidden value (item 124): every view, worker reply and launch copy is checked for unrevealed traits, as 8A checks morale.
- **Size.** The worker has 12 bytes left; a raise is certain (section 8).
- **Two copies of the refusal curve.** 8A keeps one in the simulation and one in persistence (`packages/persistence/src/tiered-world.ts:321`, 8A question 6); V3 adds the loyalty adjustment to both, or the curve moves into `@lcxxvi/contracts` first.
- **Women's clubs and pronouns.** The name layer puts women's clubs in tier 2 (item 146); 8B's own lines avoid pronouns (Q13).

## 12. Owner questions

Each question has a recommended option. Nothing below is decided.

**Q1. Which traits.** (a) **Five traits at three levels: temperament, ambition, loyalty, leadership (with mentoring) and sociability (Recommended):** each acts on a driver or rule 8A already has, so its effect shows in reason lines the player already reads. (b) Three traits: temperament, ambition and loyalty; no captaincy or bond effects, so flips would need another driver. (c) Five as (a) plus a separate sixth, "Mentor", for young team-mates, instead of folding mentoring into leadership. (d) Keep traits as words only, with no effect: against item 123.

**Q2. The effect numbers (section 2).** (a) **Approve as written (Recommended):** drift divisor 22, 16, 11; tier and title scale 5, 10, 15 and "Wants to play at a higher level" -3; refusal +4, 0, -4 (clamped 1 to 40) and underpaid scale 15, 10, 5; captaincy scale 5, 10, 15, leaders first for a new captain, +2 for players 22 and under under a Natural leader captain; friend chance +3 or -3 a player, Private cap 1, friend effects scale 5, 10, 15. (b) All trait effects halved (drift 19, 16, 13; scales 8, 10, 12; refusal +2, 0, -2; no "Wants to play at a higher level"). (c) As (a) without the refusal adjustment, so loyalty acts only on pay and the refusal curve stays 8A's.

**Q3. Captains and mentoring.** (a) **A computer club names its Natural leader first when it needs a new captain, the captaincy points scale by leadership, and young players gain +2 under a Natural leader captain (Recommended).** (b) As (a) without the +2 for young players. (c) Leadership changes only the captaincy points; the 8A captain rule is unchanged.

**Q4. Where traits come from, and the flavour words.** (a) **A seeded draw from the base seed and player id: 25%, 50%, 25% a level (leadership 30%, 55%, 15%); the 12 flavour words stay on the eight-team page only, unchanged (Recommended).** (b) As (a), but a flavour word that implies a trait sets it (for example Natural mentor to Natural leader); words and traits match for the later eight-team port, but the spread is uneven. (c) Replace the flavour words in both careers now: touches the frozen eight-team career.

**Q5. How traits change (section 3.3).** (a) **The table as written: age, captaincy, a long stay, a move and friendships; one change a player a season, one level at a time (Recommended):** measured about 49 changes a season of about 530 live players; loyalty and sociability spread outwards over 10 seasons (section 9), which the build soak watches. (b) Age only (temperament and ambition settle). (c) Events only (captaincy, stays, moves, friendships), no age. (d) Traits never change: against item 123.

**Q6. Bond flips (section 4).** (a) **Both: a friendship sours when one friend wins the other's place by 4 or more matches (15%, by traits 0% to 35%, -2 each), and a rivalry mends when both become regulars (30%, by traits 0% to 50%, +2 each) (Recommended).** (b) Mending only. (c) Souring only. (d) No flips.

**Q7. How other clubs' traits are revealed (section 5).** (a) **Worked out from what is already saved: matches seen, plus 4 at Good or 8 at Elite, plus 12 while targeted, against thresholds of 4, 8, 12, 12 and 16; nothing new saved; a level drop can hide a trait again, and a known trait shows its current level (Recommended).** (b) Once revealed, kept: a bit per trait per club per player in a new scouting state version (about 15 to 30 KB an opening [Inference]). (c) Other clubs' traits are never shown.

**Q8. Computer clubs and other clubs' traits.** (a) **No computer decision reads another club's traits in 8B; computer clubs use their own players' traits for the captain rule only (Recommended):** items 54 and 122, and no new loop through recruitment. (b) Computer clubs avoid Itchy feet players at the auction when the trait is revealed to them: new bidding rules, a new auction config version and a replay check.

**Q9. Save versions (section 7.2).** (a) **One world state V17 with an optional name layer reference, reached from both V15 and V16 (Recommended):** one chain from now on, nothing widened. (b) Two parallel versions, V17 for V15 careers and V18 for V16 careers.

**Q10. Existing careers (item 135 pattern; section 7.3).** (a) **U1: an offered one-way upgrade at a season opening for V15 and V16 careers; traits drawn as at a career's start; morale, captains and bonds kept; a V14 career takes the 8A upgrade first, then this one (Recommended).** (b) U2: as (a), with a V14 career going straight to V17 in one step. (c) U3: no upgrade; only new careers get traits.

**Q11. Screens (section 6).** (a) **Squad, the player page, Renewals and the Scouting lists; the auction room unchanged (Recommended):** the auction room chunk has 14 raw and 13 gzip bytes left [Inference: 6,786 and 2,587 measured at 7E against 6,800 and 2,600]. (b) Also show known traits on each auction lot. (c) The player page only.

**Q12. Wages and the budget raise.** (a) **Traits do not change wages or asking wages in 8B, and the build brings a measured budget raise in its own budget-only commit, as for 8A (Recommended).** (b) As (a), but the build first moves the V10 to V14 upgrade paths out of the worker to an on-demand chunk to shrink the raise. (c) Ambitious players ask 10% more and Loyal players 10% less at renewal: changes the economy's numbers and the 90% ceiling (items 111, 116), which then need re-measuring.

**Q13. Pronouns in the new lines.** The name layer puts women's clubs in the career (item 146), and 8A's lines say "his" ("Playing for his country"). (a) **8B's new lines and trait descriptions avoid pronouns; 8A's lines stay as built (Recommended).** (b) As (a), and 8A's lines are reworded without pronouns too (page text only, no format change). (c) Use "she" and "her" for players of the layer's women's clubs (needs the layer's gender in the views).

**Q14. The build's soak (section 10).** (a) **Six seeds, 20 seasons, V17 against V15, reporting item 153's figures, flips and trait spread, with the upgrade and name layer checks (Recommended).** (b) Two seeds for 20 seasons and four for 10. (c) As (a) and also a 10-seed run of tier 1 titles alone.
