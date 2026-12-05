# Stage E slice E3: the third registered red-ball round, captain V3 and milder team spread (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The research captain V3 lives in `scripts/stage-e/` only and no game path can reach it. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** After reading E2's results ([E2_RED_BALL_ROUND_2.md](E2_RED_BALL_ROUND_2.md), section 6, proposals 2 and 3), the owner answered "1 yes" on 5 December 2026: run one more research step, a captain V3 with retuned constants, registered and measured as in E2, and measure the A11 team-spread offset at milder strengths (k = 1.5 and k = 2). This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md), sections 8, 9 and 10): the captain's rule is to change, through research first and then a separate versioned game pull request for new matches only; weather stays off by default; A11 is a proposal only and the world does not change.

**Base.** Branch `stage-e/red-ball-round-3` from `main` at `a381ff9` (E2 merged as #259), 5 December 2026.

**Names.** The research captain rule is `LC_E3_RESEARCH_RED5_CAPTAIN_V3` (V3). E2's research rule `LC_E2_RESEARCH_RED5_CAPTAIN_V2` is V2; the game's current captain is V1. The model in every arm is E2's chosen candidate f6, the research name `calibrated-red-ball-02` (pack [`fit-e2/f6-pack.json`](fit-e2/f6-pack.json), components SHA-256 `532b3d86b96d56304d1244800f0111a2decc288d8723bffafbb2519dfa2f90f5`), unchanged.

## Part A: registration (committed and pushed before any V3 arm is run)

### A1. What stays fixed

E1's and E2's harness (`scripts/stage-e/e1-red-game.ts`), corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), real train and validation record files (E2's extraction, unchanged, kept outside the repository), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204) and the Wilson intervals for rare events. f6 is not refitted. Weather is off in every arm (owner decision 9); there is no weather arm.

### A2. The V3 rule (`scripts/stage-e/e3-captain.ts`)

V3 is V1 with profile BALANCED in every decision except declarations and the follow-on, which it replaces, as V2 did. It runs through the same step as V2 (`researchCaptainStep`; a unit test shows that with V2's rules it gives V2's command at every state of a whole match). R is V1's own estimate of the overs left in the match (`remainingMatchOvers`, unchanged from E2).

| Decision | V1 (game) | V2 (E2 research) | V3 (this round) |
| --- | --- | --- | --- |
| First-innings declaration (fewer than 10 down) | at 560 runs, or 480 from day 3 | at 650 or more, or 450 or more with fewer than 270 overs left | at **600** or more; or at **A** or more when **6 or more** wickets are down or the innings has lasted **150 overs** or more |
| Third-innings declaration (side ahead overall, fewer than 10 down) | lead 320 (day 4) or 260 (day 5) with 50 overs left, and a day-5 fallback | R >= 60 and lead >= c x R (c = match run rate + 0.5, clamped 3.0 to 4.5), or R >= 90 and lead >= 500 | never with R < **60**; declare when lead >= **κ** x R, or when R >= **90** and lead >= **B** |
| Second and fourth innings | never | never | never |
| Follow-on (lead of 200 or more) | in practice always | when at most 230 overs remain, or lead 300 or more and the side following on lasted under 75 overs | when the lead is **300** or more; otherwise bat again |

**Tuned:** A (first-innings declaration score), κ (third-innings runs per remaining over), B (third-innings big lead). **Fixed at registration:** the 600 cap, 6 wickets, 150 overs, the 60- and 90-over limits and the follow-on lead of 300.

**Why this form** (from E2's V2 diagnosis):
- **Follow-on.** V2's time condition (at most 230 overs left) fired in most follow-on cases, so V2 enforced 88%. In the real train split, enforcement does not rise as the match runs on: it rises with the lead (200 to 299: 16 of 55; 300 to 399: 23 of 34; 400 or more: 7 of 7). V3 drops the time condition and decides on the lead alone. A lead of 300 was the best single threshold on the real train decisions (agreement 72% of the 96 cases; every lead-and-overs rule tried did no better), and on E2's V2 follow-on cases it would have enforced 47%.
- **First-innings declarations.** Real first innings are declared at a median 527 runs with 7 down (train: 10th to 90th percentile 428 to 599 runs, 4 to 9 wickets, 120 to 164 overs). V1 declares only at 560 (or 480 from day 3) and V2 only at 650 or late, so both declare too rarely (10.8% and 7.9% against 20.3%), and V2 lets 7.1% of first innings pass 600 (real 2.6%). V3 declares once the tail is in or the innings is long, and caps at 600, so a 600 is still possible but only for a side that reaches it with five or fewer down inside 150 overs.
- **Third-innings declarations.** V2's c of 3.0 to 4.5 runs an over set targets the game's chasing sides block out, and drew 30.9% of chases (real 15.9%). V3 uses a fixed rate κ of 2.5 or 3.0 (real declared leads over the overs then left, taking 450 overs less those bowled: median 2.8), and a big-lead trigger of 400 or 450 (real declared leads: median 421) in place of V2's 500.

**Disclosure.** The fixed constants were chosen before registration by looking at the real **train** split and at E2's published V1 and V2 game records (measurement seeds, repeats 0 to 9), which are game data, not real data. No validation or holdout record was looked at. The V3 measurement uses the same game seeds as E2's V1 and V2 arms, so that the three captains are compared on identical matches; the follow-on threshold therefore saw those seeds' V2 follow-on cases (only their leads and innings lengths).

### A3. The tuning grid (`V3_GRID`)

Eight grid points, 2 x 2 x 2, every other constant as A2:

| Point | A (first innings) | κ (third innings) | B (big lead) |
| --- | ---: | ---: | ---: |
| g1 | 450 | 2.5 | 400 |
| g2 | 450 | 2.5 | 450 |
| g3 | 450 | 3.0 | 400 |
| g4 | 450 | 3.0 | 450 |
| g5 | 500 | 2.5 | 400 |
| g6 | 500 | 2.5 | 450 |
| g7 | 500 | 3.0 | 400 |
| g8 | 500 | 3.0 | 450 |

Each point plays **400 matches** on the **tuning seeds** (corpus repeats 20 to 23; E2 fitted on repeats 20 and 21, and no measurement seed is among them), f6, V3 on both sides, run mechanically by `scripts/stage-e/e3-tune-run.sh`. 400 rather than E2's 200 because the captain measures are rates on few cases (a follow-on is available in about one match in five).

### A4. The tuning objective (train only)

J_cap = sum of ((game - real train) / scale)^2 over 13 terms (`V3_OBJECTIVE_TERMS`). Each scale is the half-width of the real train split's match-bootstrap 95% interval (E2's bootstrap), and for first innings of 600 or more the half-width of its Wilson 95% interval:

| Term | Real train (95% interval) | Scale |
| --- | --- | ---: |
| Draws, per match | 19.6% (16.7 to 22.8) | 0.0305 |
| Follow-on enforced when available | 47.9% (bootstrap 38.4 to 56.6; Wilson 38.2 to 57.8) | 0.0912 |
| First innings declared | 20.3% (16.8 to 23.9) | 0.0357 |
| Third innings declared | 35.6% (31.5 to 40.5) | 0.0452 |
| First innings of 600 or more, of completed first innings | 2.6% (Wilson 1.5 to 4.6) | 0.0152 |
| Fourth-innings target, mean | 303 (287 to 321) | 17.14 |
| Chase win rate | 30.4% (24.7 to 35.8) | 0.0553 |
| Chase draw rate | 15.9% (12.5 to 19.1) | 0.0329 |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 0.0349 |
| Targets under 150, share of chases | 20.7% (16.1 to 25.2) | 0.0457 |
| Targets 150 to 249 | 14.8% (10.8 to 18.6) | 0.0391 |
| Targets 250 to 349 | 21.2% (17.6 to 25.3) | 0.0386 |
| Targets of 350 or more | 43.4% (38.2 to 49.0) | 0.0541 |

`scripts/stage-e/e3-tune.ts` reads the real **train** file only and refuses any other split.

### A5. The choice

**The grid point with the smallest J_cap** on the tuning seeds is V3 (ties: the earlier point). The choice is committed and pushed before any measurement arm runs and before any validation figure for V3 is computed.

### A6. Measurement after the choice

All on f6, the measurement seeds (repeats 0 to 9, or 0 to 4), weather off:

| Arm | Captain | Matches | How |
| --- | --- | ---: | --- |
| V3 | the chosen grid point | 1,000 (repeats 0 to 9) | new run |
| V2 reference | V2 | 1,000 | E2's records (`m-captain-v2`), reused |
| V1 reference | V1 | 1,000 | E2's records (`m-captain`), reused |
| A11 k = 1.5 | V3 | 500 (repeats 0 to 4) | new run |
| A11 k = 2 | V3 | 500 (repeats 0 to 4) | new run |
| A11 k = 0 reference | V3 | 500 | the V3 arm's repeats 0 to 4 |

**Why the references are reused:** the harness is deterministic and E2's records were made by the same code on the same seeds and candidate. Before this registration, the first 20 matches of repeat 0 were played again for V1 and for V2 with this branch's code: both are byte-for-byte identical to E2's records. Reusing them saves about 80 minutes of a shared machine. A11 uses E2's red-ball offset (`withRedTeamSpread`, unchanged): club offsets round(k x quantile) are -2 to +2 at k = 1.5 and -3 to +3 at k = 2.

### A7. What is reported (no gate, nothing marked passed)

For V3, V2 and V1, against real train and validation: every A4 measure, the follow-on available rate, first- and third-innings declared rates, first innings of 600 or more and successful chases of 350 or more with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss listed, and J_cap on the measurement records. For A11 (k = 0, 1.5, 2): the three team-spread true SDs against real, innings victories, draws, and the band count with every miss. Every miss is listed, on both splits.

### A8. Whether V3 is ready for the game pull request (registered test)

V3 is proposed as ready for the separate, versioned game pull request when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories; and
2. its headline band count against train is at least **31 of 60** (V1's 33 on the same seeds, less 2).

Otherwise it is not proposed, and the misses say what a V4 would need. The test is a proposal to the owner, not an owner gate.

### A9. The A11 proposal rule

A strength k (1.5 or 2) is proposed when, against real train, its between-team runs-per-wicket-scored true SD lies inside the real interval (4.55 to 7.36) and innings victories lie inside theirs (15.0% to 22.0%); if both qualify, the one whose runs-per-wicket-scored SD is nearer real 5.55; if neither, no offset is proposed. The world file changes only in a separate, owner-approved pull request.

### A10. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed. Each arm may run in chunks of 200 matches merged in repeat order (as E2), at most two heavy processes at once on a shared machine. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Pre-registration checks.** A smoke run of grid point g1 on 3 matches of corpus repeat 90 (not a tuning or measurement seed), to check that the driver runs; no metric of it was read. The 20-match reproduction of E2's V1 and V2 records (A6). The unit tests in `tests/unit/stage-e-red-ball-captain-v3.test.ts`.

## Part B: results

### Tuning and choice (A3 to A5)

`scripts/stage-e/e3-tune-run.sh`, run mechanically: 400 matches a grid point on the tuning seeds (corpus repeats 20 to 23), f6, V3 on both sides. Objective outputs and the choice: [`tune-e3/`](tune-e3/) ([`choice.json`](tune-e3/choice.json)). Real train only; no validation figure was computed for any grid point.

| Point | A | κ | B | J_cap (train) | Headline within ±5% of train |
| --- | ---: | ---: | ---: | ---: | ---: |
| g1 | 450 | 2.5 | 400 | 56.6 | 29 |
| g2 | 450 | 2.5 | 450 | 55.5 | 28 |
| g3 | 450 | 3.0 | 400 | 27.7 | 32 |
| **g4** | 450 | 3.0 | 450 | **25.8** | 31 |
| g5 | 500 | 2.5 | 400 | 63.0 | 29 |
| g6 | 500 | 2.5 | 450 | 60.3 | 31 |
| g7 | 500 | 3.0 | 400 | 36.3 | 31 |
| g8 | 500 | 3.0 | 450 | 33.8 | 31 |

**Chosen: g4** (first-innings declaration at 450 with 6 down or 150 overs, cap 600; third innings at 3.0 runs per remaining over or a lead of 450 with 90 overs left; follow-on at a lead of 300). `LC_E3_RESEARCH_RED5_CAPTAIN_V3` means V3 at g4 (`V3_CHOSEN_POINT`). Committed before any measurement arm ran.

- κ = 3.0 beats 2.5 at every A and B: at 2.5 sides declare too early, draws fall to 14% and the chasing side wins 52% of chases. The chosen κ lies at the edge of the grid, so a higher κ was not tried.
- On the tuning seeds g4 still misses the chase win rate (46.7% against 30.4%), first-innings declarations (14.8% against 20.3%) and the follow-on (37.7% against 47.9%); these are the largest J_cap terms.
