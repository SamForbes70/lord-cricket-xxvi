# Owner decisions, 7 and 8 December 2026

Recorded by the reviewing AI session. The owner's words were "1. yes 2.3 3. a 4. simulated for now 5. yes 6 yes", answering six questions the session put to them about plan step 5 ("multi-tier world and international calendar") of the production directive "Path to 85%+" ([1 December record](OWNER_DECISIONS_2026-12-01.md)). Asked what "2.3" meant, the owner chose "3 tiers of 8". The session's recommendations, which these answers accept, are written out below so that the record does not depend on the conversation.

The step follows the end of red-ball calibration: by the registered stopping rule, red-ball calibration stopped after round 7 and the project moves to plan step 5 (`docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md`, "A12: the registered stopping rule applies" and "For the owner", lines 208 and 213).

## 1. The world may change for plan step 5

**Decided: yes.** Decision 10 of 4 December 2026 ([record](OWNER_DECISIONS_2026-12-04.md)) ended with "the world does not change". That limit is lifted for plan step 5, so a new career world with more clubs, tiers and nations may be designed and, after the owner approves the design, built.

What this does not change: decision 10's A11 team-spread experiment remains a measurement and a proposal only; nothing in the existing eight-team world changes (see decision 5).

## 2. World shape: three tiers of eight

**Decided: three tiers of eight teams, 24 teams in all** (the owner's answer "2.3", clarified as "3 tiers of 8").

The recommendation accepted: each tier is a league of eight clubs playing the same double round robin as today's league (56 fixtures a tier, 168 a season), with promotion and relegation between tiers. All clubs, players, grounds and nations are fictional. How many clubs go up and down each season was not decided; the design puts it to the owner as an open question.

## 3. International format: T20 only

**Decided: option (a), T20 only.**

The recommendation accepted: careers are T20, and red-ball calibration has stopped (E7), so internationals use the same T20 rules and the same T20 gameplay model as the career they belong to. No one-day or red-ball internationals.

## 4. Internationals are simulated, for now

**Decided: "simulated for now".**

The recommendation accepted: international matches are run by the computer, like computer-run club fixtures, and the user does not play them. Players called up to a national side are unavailable to their clubs during the international window. "For now" leaves a later choice open: making internationals playable would be a new owner decision and a new design.

## 5. Existing careers stay exactly as they are

**Decided: yes.**

The recommendation accepted: no existing career is migrated, copied or changed. The multi-tier world is offered only to new careers, next to the current eight-team world, which stays available and unchanged, so a new eight-team career is the same as one started before step 5. The new world needs new versions of its persisted formats; no existing format is widened.

## 6. Stage 1 is the design only

**Decided: yes.**

The recommendation accepted: stage 1 is a documents-only pull request with the design, an ADR marked Proposed and this record. No code, schema, test or data change. The design comes back to the owner, with its open questions, before any code. Later stages (contracts, scheduler and simulation, interface, proof) each go through their own branch and draft pull request and, because they change the game or persisted data, merge only on a green full suite as decided on 2 December ([record](OWNER_DECISIONS_2026-12-01.md), section 6).

## Decisions of 8 December 2026

Recorded by the reviewing AI session. The owner's words were "1 yes, 2. 8 nations 3. Go with recommended 4. as recommended 5. yes 6. Yes 7. yes 8. 5 9. yes 10 150", answering the ten open questions in section 12 of the design ([MULTI_TIER_WORLD_AND_INTERNATIONALS.md](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md), as it stood at `02f63a4` on pull request #266). Asked what "5" meant for question 8, the owner chose "Tier-based money now": money that differs by tier is built into step 5, rather than left for later. They are recorded in this file, not a new one, because they answer the questions this record's decisions led to, as the 1 December record also holds the 2 December answers ([OWNER_DECISIONS_2026-12-01.md](OWNER_DECISIONS_2026-12-01.md)).

Each accepted choice, written out:

1. **Promotion and relegation: two up, two down, no playoff.** At each season rollover the bottom two clubs of tier 1 and of tier 2 go down and the top two of tier 2 and of tier 3 go up, by the existing table order (points, wins, net run rate, head to head, team id).
2. **Eight fictional nations**, each with three clubs, one in each starting tier.
3. **International calendar:** two windows a season; in each window the eight nations play four three-match T20 series, so 12 international matches a window and 24 a season.
4. **National squads and club protection:** squads of 13 (the fixture policy V2 eleven plus a spare keeper and a spare bowling-capable player); a call-up is passed over if it would leave its club, for the window, with fewer than 14 available players, no available keeper, or fewer than six bowling-capable players.
5. **The user may manage any of the 24 clubs**, listed by tier.
6. **Starting world:** today's eight clubs and their 160 players, unchanged, start as tier 1; 16 new fictional clubs start in tiers 2 and 3, generated with a gentle strength gradient.
7. **Archives:** full ball-by-ball archives are kept only for the user's tier and for the internationals of nations that called up one of the user's players; every other match keeps its scorecard and match digest.
8. **Money differs by tier, inside step 5.** This is not what the session recommended ("not in step 5"). The design adds a section on tier-based money (section 13). Its figures and sub-choices (tier budgets, a relegation cushion, wage limits by tier, contracts on relegation, income) are open questions M1 to M5 in section 13.8 of the design and come back to the owner before the design pull request merges.
9. **No user say over call-ups, for now**, consistent with decision 4.
10. **A 150,000 ms simulation-time budget for a 192-match season**, measured as the existing 56-match league budget is. The session had recommended 180,000 ms; the reviewing session had suggested 120,000 ms.

## Still with the owner

- The open questions on tier money ([design](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md), section 13.8), and approval of the design itself ([ADR 050](ADR-050-MULTI-TIER-WORLD-AND-INTERNATIONALS.md), Proposed).
- Unchanged from earlier records: the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough; repository settings.
