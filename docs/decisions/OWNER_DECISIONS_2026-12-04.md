# Owner decisions, 4 December 2026

Recorded by the reviewing AI session. The owner's words were "b, and yes to the new challenges", answering two questions put to them on 4 December 2026: section 13 of `docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md` (pull request #249), and the new one-day scenario checkpoints in pull request #248 (ADR 047).

## 1. `calibrated-t20-04`: accept the field fix's realism cost (option b)

Round 4 (pull request #249) refitted with rotation on a dot as decision 11 of 3 December asked; the refit chose c0 again, and the final candidate `calibrated-t20-04-c4` (identical in every measured match to round 3's `-04-c3`) passes 7 of the 10 pre-registered tests and fails A1, A2 and A3 on train:

- A1 (train): 6 of 32 metrics within ±5%, against 9 for `calibrated-t20-03`;
- A2 (validation): 7 of 32, against 6 for `-03`;
- A3 (train): 6 of 8 adjusted ratios inside their ranges (bowler runs and bowler non-dot below), against 8 for `-03`; validation 7 of 8, against 5.

**Decided: option (b).** The owner accepts these three failures as the cost of the corrected field (field contract 02), so that `-04`, with the field fix, the spell predictability term (k = 1,400) and the off-stump line (s = 3,000, b = 2,000, run cost 1,500), can move towards release. Option (d), a further refit fitting `runs["0"].CONTROL`, is not taken; option (c), a looser choice rule, stays declined.

What this does not change:

- the release rules of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2): `-04` is released in its own pull request, for new matches only; every miss is listed in that pull request, including A1 to A3; the holdout is read once, immediately before release, and its result is published whether it passes or fails;
- no criterion is described as passed that did not pass;
- every saved match, career or tournament stays on the model it started with.

## 2. One-day scenario challenges: the new checkpoints are accepted

Pull request #248 (ADR 047) puts the four one-day scenario challenges on `calibrated-odi-01` with the one-day autopilot V2. The old checkpoints do not occur on the new model, so each challenge has a new seed and a new checkpoint, late in the chase, as listed in ADR 047 (including the retitled "Cup final: two wickets"). **Decided: yes.** The new checkpoints are accepted as they are. Their difficulty labels remain set by hand and unmeasured, as ADR 047 says.

## Still with the owner

These are unchanged and cannot be done by an agent:

- a listening review of the new match audio;
- the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough;
- the music decision (CD-043);
- repository settings.
