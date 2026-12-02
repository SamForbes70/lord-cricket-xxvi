# Owner decisions, 1 and 2 December 2026

These are the owner's decisions on the production directive "Path to 85%+" (1 December 2026), recorded by the reviewing AI session. The owner accepted the session's recommendations with the words "go with your recommendations" (1 December) and, for merge checks, "go with your recommendation on merge checks" (2 December). The recommendations themselves are written out below so that the record does not depend on the conversation.

## 1. New match models: released one format at a time

- Approved: once a calibration research report (for example `docs/pavilion/stage-d/D1_ODI_CALIBRATION.md`) shows the candidate model against real cricket, the candidate may be released as a new model version in its own pull request.
- A release covers new matches only. Every saved match, career or tournament continues on the model it started with.
- One-day (ODI) first, then red-ball.
- Every metric that lands outside the directive's ±5% band is listed in the release pull request; none is hidden.
- Rare-event targets (for example fourth-innings Test chases of 350 or more) are reported with a confidence interval, because the real data has too few cases for a ±5% claim to mean anything.

## 2. Final holdout check: once per new model, at release

- Calibration work never reads the reserved holdout data.
- The holdout check runs once for each new model, immediately before its release, and its result is published whether it passes or fails.

## 3. Tournament autopilot: measure first

- An earlier agent reported that on the calibrated model the tournament autopilot averaged 142.7 runs for 3.9 wickets, against 102.1 for 6.1 on the synthetic model. That measurement is not stored in the repository and is unverified.
- Decision: no change yet. A batch comparison is run and committed first; any fix follows in its own pull request.

## 4. Human testing stays with the owner

- Stage 16 has four parts. Only the long-career soak can be run by an agent. The observed playtest, the owner-PC measurements and the screen-reader walkthrough need people, and stay NOT RUN until people do them.
- Stage 16 is not to be described as verified on the strength of the soak alone.

## 5. Running order

- Priority 1 (starting with the 2D match view) starts once the three Priority 0 pull requests (long-career soak, CI split, ODI calibration research) are merged and the Windows zip from that build has been sent to the owner.
- Priority 1 runs in parallel with the rest of Priority 0 (the ODI model release, then red-ball calibration research and release).
- The owner receives a Windows zip after the three Priority 0 pull requests merge, and another after the ODI model release.
- Each Priority 0 pull request is merged once its CI is green, after review.

## 6. Merge checks after the CI split (2 December)

Since the CI split (#219, `docs/verification-pass07a/CI_PR_GATE_SPLIT_2026-12-01.md`), pull requests run only the fast `pr-gate` workflow; the full suite (`verify.yml`: Linux `pass07a` with Firefox, the three Windows legs, the `windows-game` package) runs on every push to `main`, nightly and on demand.

- A pull request that changes the game, its user interface, the engine, a model, persisted data or the Windows packaging also needs a green full suite on its branch (`gh workflow run verify.yml --ref <branch>`) before it merges.
- A docs, tooling, CI or research-only pull request may merge on a green `pr-gate`; the full suite then runs on `main` straight after the merge.
- No status check is required by branch protection today. If the owner turns required checks on, the check to require is `pr-gate` (requiring `pass07a` or `windows-browser-acceptance` would block every pull request, because they no longer run on pull requests). Repository settings remain the owner's to change.
