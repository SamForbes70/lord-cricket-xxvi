# Owner decisions, 7 December 2026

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

## Still with the owner

- The open questions in the design ([MULTI_TIER_WORLD_AND_INTERNATIONALS.md](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md), section 12), and approval of the design itself ([ADR 050](ADR-050-MULTI-TIER-WORLD-AND-INTERNATIONALS.md), Proposed).
- Unchanged from earlier records: the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough; repository settings.
