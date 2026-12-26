# Bowling speed and stamina: design

> **Owner decision, 26 December:** approved (items 290 to 293): a new T20 match version, single matches first, then careers.

**Status:** a proposal for the owner. Nothing is built, measured or approved. It answers request 1, and the speed part of request 3, in [OWNER_REQUESTS_2026-12-26.md](OWNER_REQUESTS_2026-12-26.md). Code was read at `602757a`; line numbers are from there. No test suite was run.

## 1. The recommendation

**Build it in two steps: speeds you can see first, then speed and stamina that change matches.**

1. **Show speeds.** Every bowler gets a speed range and every ball a speed on screen. Results do not change, no save changes, and old matches show speeds too.
2. **Make them count.** A new, separately numbered match model adds the Stamina meter, tiring, and the fear of 160. It starts in single T20 matches. Careers follow with their own save version.

**Do not ship the meter in step 1.** The game already tracks tiredness, but so faintly that a meter would hardly move: about 94% left after the hardest possible T20 spell (section 2). It would look broken, or suggest an effect that is not there.

## 2. What the game does today

| Fact | Where |
| --- | --- |
| Players have a bowling style and ratings, including `stamina`. There is no speed. | `packages/contracts/src/core.ts:20-27`, `:35-50` |
| The engine treats FAST and MEDIUM the same: both are "pace". | `packages/simulation/src/generator.ts:137`, `:306` |
| **An effort choice already exists:** Conserve, Normal or Maximum. It can change on any ball and returns to Normal at each new over. | `core.ts:80-86`; `packages/simulation/src/t20-match.ts:27`, `:146`; the control is at `apps/web/src/main.tsx:3200-3217` |
| **In-match tiredness already exists,** as `fatigueBp` from 0 (fresh) to 10,000 (spent). A pace ball adds 20, a spin ball 12, times 0.8, 1.0 or 1.3 for effort. A rested over takes off 15. | `packages/data/src/t20-conditions.ts:2-9`; `t20-match.ts:106-111`, `:176-180`. One-day and five-day do the same: `odi-match.ts:346-361`, `red-ball-match.ts:558-587` |
| The ball model already makes a tired bowler miss his length, move the ball less, and bowl more wides and no-balls. | `generator.ts:140`, `:154`; `packages/data/src/delivery-pack.ts:11`; `packages/data/src/probability-pack.ts:35`, `:42` |
| The `stamina` rating never slows tiring. It is used when captains choose bowlers, and for development and wages. | `packages/ai/src/t20-captain.ts:106-108`; `apps/web/src/editor/editor-fields.ts:58` |
| Every match starts with everyone fresh. The career's own "Fatigue" is separate: it breaks ties in selection and appears on screen, but never enters a match. | `t20-match.ts:102`; `packages/simulation/src/roster-t20-match.ts:100`; `packages/simulation/src/fixture-policy-v2.ts:63` |

**Three surprises follow.**

- **Tiredness is almost nothing.** Four T20 overs at maximum effort add 24 x 26 = 624, or 6%. Ten one-day overs add at most 16%.
- **The computer captain's tired rules cannot fire in T20.** They start at 40% and 70% tired (`t20-captain.ts:211`, `:278`).
- **The effort choice hardly matters.** Over 200 matches the captain finished 0.6 runs an innings behind a side that bowled at maximum effort throughout, with a range of 5.4 behind to 4.1 ahead: no measurable difference ([C5](../stage-c/C5_TACTICS_AND_REFIT.md), section 7). In five-day matches Maximum brings only more wides, no-balls and tiring, because that model has no reward for it (`packages/simulation/src/model-registry.ts:171-172`).

So the owner's idea fixes a real gap: bowling effort is not yet a real decision. **We should strengthen the tiredness that exists, not add a second system.** On screen, Stamina is simply 100% minus tiredness.

## 3. Speed ranges

### Where the request meets real cricket

- **Medium pacers at 135 or more are not medium pacers.** That is fast-medium or fast. If both types bowl 135 to 145 the label means nothing. **Recommended:** medium 122 to 135, fast 135 to 145.
- **162 is faster than any recorded ball.** The usual record is 161.3 km/h, Shoaib Akhtar, 2003 [Unverified: from memory]. As a game ceiling it is fine if 160 stays very rare.
- **Express "145 to 162" is a range across bowlers.** Most should top out in the low 150s. Only a few ever reach 160.
- **A slower ball falls below the range.** The ranges describe normal and flat-out bowling; Conserve is about 8 km/h slower.
- **Spin at 80 to 100 is fair** and stays as asked.

| Bowler | Normal | Flat out, best | Share |
| --- | --- | --- | --- |
| Spinner | 82 to 92 | 90 to 100 | All spin styles |
| Medium | 122 to 130 | 128 to 135 | All MEDIUM |
| Fast | 135 to 141 | 139 to 145 | 7 in 8 of FAST |
| Express | 145 to 150 | 150 to 162 | 1 in 8 of FAST |
| Express who can pass 160 | 148 to 150 | 160 to 162 | 1 in 32 of FAST |

### How each bowler gets one

- **Worked out, never saved.** A fixed function, `LC_BOWLING_SPEED_V1`, takes only the player id and bowling style and always gives the same normal speed and best speed. Personality traits already work this way (`packages/projections/src/player-identity-v1.ts:202-218`). Every existing player, save and import gets a speed with nothing new stored.
- **Not worked out from ratings.** In a three-tier career the true ratings of other clubs' players must never reach the page (`docs/HANDOVER.md`, rules; `apps/web/src/match/scouted-match-view.ts:5-22`). A speed built from ratings would leak them. Speed is public, as on a real speed gun, so it must come from public facts.
- **A short list of named speeds wins over the function.** It is needed for the owner's express star at 160 (owner's message of 26 December, passed on by the coordinating session; the name is not in this branch), and for any player based on a well-known quick, whom the function could otherwise make ordinary. It ships with the game as data and is not a save format.
- **Speed does not change with age** in the first version.

**Trial count** (a throwaway script on the shipped worlds, with a sample function): 36 of 480 players in the three-tier world are FAST. One in 8 gave 7 express bowlers, 3 of them able to pass 160. The eight-club world has 11 FAST, giving 3 and 1. The final function will pick different players, so the count must be checked and pinned before release.

### A speed for each ball

- **Inputs:** the bowler's range, the effort in force, the length bowled, and a small wobble from a hash of match id, ball number and bowler. Step 2 adds current stamina.
- **No new random draw.** The match's random stream is not touched. Effort and executed length are already in the match record (`t20-match.ts:163-169`; `packages/contracts/src/scoring.ts:66-68`), so old matches can show speeds.
- **Effort:** Conserve is about 8 below normal, Normal is within 3, Flat out is within 5 of the bowler's best.

## 4. The Stamina meter

A bar from 100% to 0% beside the bowler, on the bowler picker and on the bowling card.

**What each ball costs** (starting values, not measured; a `stamina` rating of 50):

| Speed | 90 | 125 | 138 | 145 | 150 | 155 | 160 | 162 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cost a ball, % | 0.35 | 0.6 | 0.9 | 1.2 | 1.8 | 2.6 | 4.5 | 6.0 |

- **The rating finally counts:** cost x (150 - rating) / 100. A rating of 80 pays 0.7 times; a rating of 35 pays 1.15 times.
- **Recovery:** 3% for each over in the field not bowled. Breaks: 25% at innings changes, lunch and tea; back to 90% overnight. Today's five-day engine gives no recovery at breaks or overnight.
- **Below 40%** the best speed falls 1 km/h for every 4% lost, so 160 is out of reach.
- **Below 20%** Flat out is not offered.

**What that gives,** bowling every second over (arithmetic, not a simulation):

| Bowler | Left after each over |
| --- | --- |
| Fast at 138, rating 50 | 94, 92, 89, 87 after 4 overs; 72 after 10 |
| Express at 150, rating 50 | 89, 81, 74, 66 after 4 overs; 35 after 8 |
| Express at 160, rating 50 | **73, 49,** then below 40 during the third over |
| Express at 160, rating 80 | 81, 65, 49, 33 |

This matches the owner's "couple of overs". An ordinary fast bowler gets through a T20 or one-day quota. An express bowler has to choose when to let go.

**Tired bowling is worse.** The existing terms do this once tiredness is real. At 50% stamina the odds of hitting the planned length fall to about 0.78 times and wides rise to about 1.28 times.

**Names.** The match bar is "Stamina". The rating becomes "Stamina rating". The career's between-match "Fatigue" becomes "Match tiredness", so three things do not share a name.

**Your bowlers show the exact figure. The other club's show Fresh, Tiring or Nearly spent.** Once the rating drives the drain, an exact figure would give the hidden rating away. The match view sends exact tiredness for every player today (`apps/web/src/match/controller.ts:375`), and the ball inspector keeps it for hidden bowlers (`apps/web/src/match/scouted-inspection.ts:26`). That is harmless now. Both must change in step 2.

## 5. The effort choice

- **Keep the three levels,** shown as Conserve, Normal and Flat out, with the expected speed and stamina cost: "Flat out: 156 to 161 km/h, about 24% an over".
- **Chosen for each over.** The existing command carries it, so no new command is needed.
- **Warn before Flat out runs out:** "One more over like this, then he is spent".
- Standing orders already have a spell plan using the same levels (`packages/ai/src/directives.ts:199-206`).

## 6. What speed does to the batter

| Speed | Effect (starting values, not measured) |
| --- | --- |
| Up to 145 | None beyond today's. Ordinary bowlers keep today's balance. |
| 146 to 159 | Misses and edges rise a little with each km/h. So do fours off the pace. |
| **160 or more** | **A clear jump:** odds of a miss or an edge about 1.5 times, or about 1.65 times with today's flat-out effect |

- **Who suffers:** the jump is scaled by the batter's rating against pace. A batter rated 80 feels 0.4 of it, one rated 50 all of it, and a poor tail-ender up to 1.6 times.
- **The cap:** all pace and effort effects together stay within 0.7 logit, the limit the owner set for other bowling effects (`docs/decisions/OWNER_DECISIONS_2026-12-03.md:77-78`).
- **The price:** more fours, less accuracy, and an empty tank.
- **On screen:** the speed flashes, the crowd lifts and the commentary reacts. Commentary must not say a batter is rattled until step 2 makes it true.
- **No injuries.** Careers have no random injuries (`packages/data/src/career-condition.ts:13`), and this does not add them.

## 7. The computer captain

A new captain version is needed. The old ones stay for old matches.

- It opens with its fastest bowler, usually at Normal, with at most one Flat out over with the new ball.
- It saves Flat out for a new batter, a tail-ender or overs 16 to 20, and keeps 45% in hand for them.
- It rests a pace bowler below 35% if another can bowl, and never leaves an innings that cannot be finished.
- When batting, it attacks less against 160 and more against a tiring bowler.
- **It uses public facts only:** the ball speeds, overs bowled and the Fresh, Tiring or Nearly spent label of the other side. It may use its own bowlers' ratings, as it does now.
- **Matches nobody watches need it too.** The present fixture captain never sets effort, and the newer one does so only at the death (`packages/simulation/src/fixture-policy-v3.ts:133-140`). Without this, the player gets a tool the other clubs lack.

## 8. Which matches get what

| Match | Speeds shown | Speed and stamina count |
| --- | --- | --- |
| Any match already saved or finished | Yes | **Never.** It keeps its model and replays identically |
| New single T20 between the world's clubs | Yes | First (phase 2) |
| New single one-day match | Yes | Phase 3, its own model |
| T20 careers, both kinds, and internationals | Yes | Phase 4, new save versions, from a season opening |
| Tournaments, tours, auctions, scenarios, imported teams | Yes | After phase 4, one at a time |
| Rain and player-review matches, super overs | Yes | Not planned: they always bowl at Normal (`rain-match.ts:88`, `t20-super-over.ts:332`) |
| Five-day | Yes | Last. The realistic five-day model waits until after release (item 254). Stamina would matter most here |

## 9. How step 2 is built without touching the frozen parts

Follow the last model release ([ADR 048](../../decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md)), which added terms with no new draw and left older models byte-identical.

- **A new model id** built on `calibrated-t20-04`, plus one new "pace" data pack. Its hash covers the speed function, the named speeds, the drain table and the batter effects, so a replay cannot drift.
- **A new conditions version** beside `LC_T20_CONDITIONS_V1`, used only by the new model. It can reuse the existing `fatigueBp` state, so the match state gains no field.
- **One optional ball-request field** for speed, required by the new model and refused for the others. The spell count was added this way (`packages/contracts/src/generator.ts:65-71`). It is not saved.
- **New versions of the saved wrappers.** The match manifest names the conditions version as a fixed value (`packages/contracts/src/t20-match.ts:6-9`), so it needs a second version. So do the set-up request, the super-over record, the match export and, for a new captain, the standing orders journal. **The owner must approve these.**
- **Numbers are taken when building starts.** World states V22 to V24 are reserved, so careers use V25 or later. Export V13 is already used on the one-day orders branch.

**Careers need two more things.** Match tiredness flows into career "Fatigue" one for one (`packages/simulation/src/offscreen-fixture.ts:243-265`), and players recover 14% to 20% a day (`career-condition.ts:11-12`). A spent bowler would look exhausted for days, so a new rule should carry over about a quarter. And wages, auction bids and computer selection cannot see speed, so express bowlers would be bargains for the player. Fix that in the same phase.

## 10. Phases

Sizes are relative. No time estimate is given.

| Phase | What | New formats | Size |
| --- | --- | --- | --- |
| **1. Speeds on show** | Speed function and named speeds; speed on cards, team and bowler pickers (request 3) and after each ball; fastest ball of the match | **None** | Small to medium, 1 or 2 pull requests |
| **2a. Trial** | The model, drain and captain in a research script only; measure and tune | None | Medium |
| **2b. Single T20s** | Release the model, the meter, bands for opponents, a new captain | Match wrappers (section 9) | Large |
| **3. Single one-day** | The same for one-day, measured separately | Match wrappers | Medium |
| **4. Careers** | T20 careers, unwatched matches, carry-over, wages and bids | World state V25 or later, its export, and the eight-team set | Large |
| **5. Later** | Five-day; a speed field in the Player Editor; speed changing with age | Yes | Large |

Phase 1 needs the usual checks and probably a raise of the download size limits. Phase 1 display code must be tested to leave match events and hashes unchanged.

## 11. Measuring the balance

**Write the pass marks down before any run,** as the project does already. Play both sides of each comparison on the same seeds.

| Comparison | Matches an arm | Pass mark (proposed) |
| --- | --- | --- |
| Old model against new, no express bowlers playing | 400, then 1,000 before release | First innings within 4 runs; wickets within 0.3; chases won within 5 in 100 |
| The same side with one fast bowler swapped for an express bowler of equal ratings | 1,000 | Helps, but by no more than 5 wins in 100 |
| Flat out always, Conserve always and Normal always, each against the new captain | 400 each | The captain is not beaten by any of them |
| The 160 spell: overs at 160 or more in a match, and stamina after | From the same runs | No more than 3 overs for one bowler |
| Unwatched matches against watched ones | 1,120 (20 seasons) | First innings within 5 runs |
| One-day and five-day, when reached | 400 each | Set for each format |

- **A few hundred is enough to screen, not to release.** At 400 matches a win rate is known to about 5 points either way and an average first innings to about 4 runs [estimated from the 1,120-match figures in [T20_CAREER_TEMPO](../step12/T20_CAREER_TEMPO.md)].
- **The swap test is essential.** Express bowlers are too rare to show up in ordinary runs.
- **Old results:** the 100-match corpus and the replay vectors must stay byte-identical.
- **No real data can check the speed effects.** The project's source records no ball speeds (`packages/data/src/calibrated-t20-tactics-pack.ts:8-11`). They are design choices and must be labelled so.
- **Starting points:** `scripts/stage-c/t2004/` and `scripts/step12/t20-tempo-measure.ts`. Likely-total and win-chance tables must be measured again for the new model.

## 12. Risks

- **Express bowlers become a must-have.** The swap test, the stamina cost and later wages are the guards.
- **Too much fiddling.** Asking about effort every over could slow the game. Normal is the default, and the captain can be left in charge.
- **Phase 1 disappoints.** A 161 that does nothing special may feel flat. Say plainly on screen that speeds are for show until phase 2.
- **The hidden stamina rating leaks** through an exact figure. Section 4 covers it; it needs its own test.
- **The queue.** Several stages already wait to add save versions, and only one may merge at a time. Phase 4 joins the end.
- **Older builds cannot open** matches or careers made on the new versions.
- **Tuning by feel.** Every number here is a starting value.

## 13. Decisions only the owner can make

1. **Ship speeds first, for show only, with the meter and effects to follow?** Recommended: yes.
2. **Medium pacers at 122 to 135, not 135 to 145?** Recommended: yes. Fast bowlers stay at 135 to 145.
3. **How rare is express?** Recommended: 1 fast bowler in 8, and 1 in 32 able to pass 160, plus your named stars.
4. **Who gets a named speed?** Recommended: your express star at 160 flat out, and players based on well-known quicks. You approve the list.
5. **Is two overs at 160 right before a bowler is spent?** Recommended: yes for an average stamina rating, about three for a very fit one.
6. **How frightening is 160?** Recommended: misses and edges about one and a half times as likely, less against good players of pace, and no injuries.
7. **Hide the other side's exact stamina?** Recommended: yes, show Fresh, Tiring or Nearly spent.
8. **Approve a new T20 model and its new match save and export versions, for single T20 matches first?** Recommended: yes, once the phase 2a measurements are in front of you.
9. **Careers later, from a new season only, with their own save version?** Recommended: yes.
10. **Leave five-day until after release?** Recommended: yes, in line with item 254.
