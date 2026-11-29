# Gameplay model V2: calibrated-t20-01 for new T20 games, 29 November 2026

Status: foundation built (this pull request). Not yet live for players: no screen, career, tournament or off-screen fixture calls the new path. See "Rollout" below.

## Owner decision

On 29 November 2026 the owner instructed: "switch on the calibrated model for new games", and later: "proceed and complete this bit using your best judgement and my full permission". This record is that instruction carried out as far as the repository rules allow. It reverses the 25 November 2026 Stage C decision (option A) that no game set-up, career, save or default may select `calibrated-t20-01`. It does not mark any measurement gate as passed.

## What changed

- A new persisted version identifier, `LC_T20_SETUP_V2` (`T20MatchSetupRequestV2Schema`, `AnyT20MatchSetupRequestSchema` in `packages/contracts/src/world.ts`). Its shape is V1's. A V2 request names a registered gameplay model in `setup.modelId` and `modelHash`.
- `validateT20MatchSetup` accepts V1 and V2. V1 behaves exactly as before (synthetic-alpha-01, checked against the world manifest). V2 looks the model up in the registry and requires `gameplay: true` and a model other than synthetic-alpha-01.
- `MODEL_REGISTRY["calibrated-t20-01"].gameplay` is now `true`. `GAMEPLAY_T20_MODEL_ID` and `GAMEPLAY_T20_MODEL_HASH` name the model that new T20 games use. `calibrated-t20-02` stays research only.
- Update, C7 (aggression balance, `docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md`): `GAMEPLAY_T20_MODEL_ID` and `GAMEPLAY_T20_MODEL_HASH` now name `calibrated-t20-03`, which is `calibrated-t20-01` with one added delivery term so that permanent maximum aggression loses. `calibrated-t20-01` stays a registered gameplay model, unchanged.
- `rehydrateT20Session` rebuilds a V1 request for a save that records synthetic-alpha-01 and a V2 request for a save that records a gameplay model.
- Tests: `tests/unit/t20-gameplay-model-v2.test.ts` (new). Two Stage C registry tests were updated because they asserted the old decision.
- Two generated schemas added: `AnyT20MatchSetupRequestSchema.json`, `T20MatchSetupRequestV2Schema.json`.

## What did not change

- The frozen scoring kernel, engines, generator, random stream and probability tables. The only edits to `t20-match.ts` and `world-setup.ts` are the request-version handling above.
- Every V1 request, save, archive and corpus fixture. The frozen 100-case corpus replays unchanged.
- The pack manifests of `calibrated-t20-01` (skill V5, delivery V2, tactics V1). They still say `RESEARCH_ONLY` and `gameplayIntegrationPermitted: false`. They are hash-pinned, and the measured evidence is recorded against those hashes, so editing them would change the model hash and orphan the evidence. The registry's `gameplay` flag carries the approval instead.
- ODI and red-ball matches. There is no calibrated model for them; they stay on synthetic-alpha-01.
- The persisted literals `modelStatus: "SYNTHETIC_ALPHA"` and the world manifest's `modelId`. They describe the frozen world file, not the match model.

## Compatibility

- A V2 set-up builds exactly the same frozen set-up that `validateT20ResearchMatchSetup` builds for the same request (tested), so existing research evidence applies to the gameplay path.
- Old saves and archives keep V1 and synthetic-alpha-01 for ever.
- A save or archive that records the calibrated model cannot be read by a build from before this change. That is the cost of a new version identifier.

## Evidence status (from the repository's own records; not re-measured here)

From `docs/pavilion/BATTING_POLICY_V3.md` section 5 and the captain V6 records:

- The calibrated model passes 6 of 8 adjusted gates on the whole calibration split (8 of 8 on the fit period, 6 of 8 on the selection period). The final holdout is unread.
- Tactics have much stronger effect than on the live model (for example, weakest eleven loses 85.8% against 56.0%; a two-slip field changes the result 65.1% against 56.1%).
- Correction (29 November 2026): an earlier version of this page said that slog-always wins 92.4% against the calibrated model's default. That misread the table. In `docs/pavilion/BATTING_POLICY_V3.md` section 5 (tactical validation, `calibrated-t20-01`, captain V6, 200 matches each), every percentage is the **good side's** (the captain's) share of decided matches:
  - "Aggression 0 every ball" (blocking): the captain wins 92.4% (87.8 to 95.3). Blocking loses heavily, which is the right direction.
  - "Aggression 4 every ball" (slogging every ball): the captain wins only 45.4% (38.6 to 52.4), with a run difference of -1.9 (-7.4 to 3.6) an innings. The interval includes 50%, so permanent maximum aggression is not shown to be worse than the captain.
  - So at 200 matches slog-always has no measurable cost against sensible captaincy, where real T20 says it should lose. At 1,000 matches (`docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md` section 5b) it is worse than that: the captain wins only 43.5% (40.4 to 46.6), so on `calibrated-t20-01` permanent maximum aggression measurably beats the captain.
  - The fix is `calibrated-t20-03` (C7, same record), under which the captain wins 57.8% (50.7 to 64.6) at 200 matches and 54.3% (51.2 to 57.4) at 1,000.

## Rollout

1. This pull request: the versioned foundation. No player-facing behaviour changes.
2. Next: new standalone T20 matches (quick match, scenarios). Needs the web controller to build V2 requests, the archive and save pins in `apps/web/src/match/protocol.ts` to accept the model, the model labels in scorecard and diagnostic exports and the UI, and a browser run of the Playwright suites (not run in this environment).
3. Then: careers and seasons. A season must use one model for human-played and computer-run fixtures alike. That needs a season state V3, the world state and portable archive versions that accept it, and a V2 completed-match archive. Existing seasons stay on V1.
4. Give permanent maximum aggression a measurable cost (owner order of 29 November 2026: before quick match and scenarios use the calibrated model; see `docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md`).

## Verification record

See the pull request description for exact commands, exit codes and revisions.
