# Stage 9A: pitch report, home grounds, live pitch wear and selection advice

Build note for plan step 9, stage 9A, as the owner accepted it (item 171 in `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, on branch `decisions/designs-batch-answers`, pull request #327): options A1, A2, A3 and C1 of [the step 9 options paper](STEP9_WEATHER_PITCH_OPTIONS.md). Branch `step9/pitch-display`, from `main` at `7758177`. Code at `80cb125`; the proposed budget raise is its own commit, `304efef`.

**No save format, result or engine change.** Nothing new is persisted, no persisted format is widened, no delivery request, random draw, computer club choice or selection rule reads anything added here. The generator, probability tables, `SCALE = 10000n`, the exp table and the delivery draw registry are untouched, as are the public-observation DTOs in `packages/ai/src/`. The holdout was not read.

## What was built

| Option | What | Where |
| --- | --- | --- |
| A1 | A pitch report for the managed club's next three-tier fixture on the Home screen: the ground (the home club's ground), the existing pitch verdict, banded seam and spin numbers, an overall band and the wear rule | `apps/web/src/match/PitchPanels.tsx` (`NextPitch`), `apps/web/src/tiered/tiered-pitch-view.ts`, `apps/web/src/tiered/TieredCareerApp.tsx` |
| A1 | Every club's home ground character (24 rows: club, tier, ground, verdict headline, seam, spin) on the Tables screen. The three-tier career has no page for another club, so the guide sits with the tables | `PitchPanels.tsx` (`GroundGuide`) |
| A2 | The pitch inspection's weather line and the worker's weather check message, both stale (below) | `apps/web/src/match/PitchInspection.tsx`, `apps/web/src/match/match.worker.ts` |
| A3 | A live pitch wear panel on the match screen for T20, one-day and red-ball matches: wear points, live seam and spin against the ground's starting numbers, the changes so far and the next, the verdict now, and the frozen wear rule with what it adds up to in the format | `PitchPanels.tsx` (`LivePitch`), `View.livePitch` in `apps/web/src/match/protocol.ts`, filled in `controller.ts`, `controller-odi.ts`, `controller-red5.ts` |
| C1 | Selection advice in the pitch report, for the user only, from the verdict and the pace or spin of the picked XI and of the squad available for the fixture. It updates as the user picks. The suggested XI, the computer clubs and every result are unchanged | `pitchSelectionAdvice` in `packages/projections/src/ground-report.ts` |

All three panels are in one lazy chunk, `PitchPanels.js`, shared by the match screen and the three-tier career (one chunk rather than three keeps the script and precache file counts to one more each).

### The stale texts (A2), checked before changing

- `PitchInspection.tsx:31` said "Rain interruptions are disabled for this format; no forecast is available" for T20 and one-day, and "Red-ball delays are not scheduled automatically; no forecast is available" for red ball. Limited-overs rain exists since Stage 14 as opt-in exhibitions (`#rain`, "Rain and reviews" on the title screen, `apps/web/src/TitleScreen.tsx`), and a red-ball match shows an uncertain forecast on the match screen from its first ball (`computeUncertainRed5Forecast`, `apps/web/src/match/controller-red5.ts`, shown in `apps/web/src/main.tsx` as `redball-uncertain-forecast`). Both lines were out of date.
  - Now, exhibition set-up, T20 and one-day: "This match is played without rain. Rain-shortened T20 and one-day matches are played from Rain and reviews on the title screen."
  - Exhibition set-up, red ball: "Weather stays off unless you check it during play: the match screen shows an uncertain forecast, and the weather check brings seeded rain delays only at safe over boundaries."
  - The eight-team career's home screen (new `setting="CAREER"`): "Career matches are played without rain."
- `match.worker.ts:1497` answered a weather check on a limited-overs match with "...limited-overs rain remains disabled." Now: "The weather check is for five-day red-ball matches only. This match is played without rain; rain-shortened T20 and one-day matches are played from Rain and reviews."
- `tests/ui/pitch-inspection.spec.ts` pinned the old words and is updated to the new ones.

## Wording bands (A1), from the actual ground values

The 24 three-tier grounds (`packages/data/worlds/fictional-tiers-24-01.json`) span seam 3,592 to 7,483 bp, spin 3,602 to 7,403 bp, and seam + spin 8,969 to 13,517 bp. 5,000 is neutral.

| Band | Seam or spin assistance (bp) | Words | Seam grounds | Spin grounds |
| --- | --- | --- | --- | --- |
| LOW | 4,500 or below (the pitch verdict's flat line) | little | 8 | 3 |
| NEUTRAL | 4,501 to 5,599 | about neutral | 5 | 7 |
| HIGH | 5,600 (the verdict's "help" line) to 6,999 | strong | 6 | 10 |
| VERY_HIGH | 7,000 and above | very strong | 5 | 4 |

The overall band reads seam + spin against the centre of the calibrated career model's pitch term (2 x 5,600 = 11,200, `packages/data/src/calibrated-t20-delivery-pack.ts`; every three-tier career plays `calibrated-t20-03`, which carries it): BATTING at 10,200 or below (5 grounds), EVEN between (13), BOWLING at 12,200 or above (6). The words say only what that term does: the ball beats the bat a little more or less often, and boundaries come a little less or more easily. The headline and detail are the existing `pitchVerdict` (unchanged). Numbers are shown with one decimal (61.8 / 100) because wear moves them by 0.1 and 0.2 at a time and so the bands and the numbers never disagree at a rounding edge (5,555 bp shows as 55.6, not 56). The band counts are pinned in `tests/unit/stage9a-ground-report.test.ts`.

## The wear rule as shown (A3)

The frozen rule (`LC_T20_CONDITIONS_V1`, `packages/data/src/t20-conditions.ts`; the same numbers in the one-day and red-ball engines): one wear point a legal ball; every 100 points spin +20 bp, seam -10 bp; each match starts from the ground's own numbers. A unit test checks that the words use the engines' own constants. What it adds up to [Inference, from about 240, 600 and 2,700 legal balls]: T20 spin +0.4 and seam -0.2 ("too small to plan around"), one-day +1.2 and -0.6, red ball up to +5.4 and -2.7. No rule changed.

## Selection advice (C1)

Pace is FAST or MEDIUM and everything else is spin, as the engine reads a style (`effectiveMovementBp`, `packages/simulation/src/generator.ts`). The words, by verdict:

- Spinner's pitch: "Consider a second spinner" when fewer than two are picked and another is available; "No spinner is available..." when none is; "That suits this pitch" with two or more.
- Seamer's pitch: "Consider another pace bowler" with fewer than four picked and another available.
- Bowler's pitch (both): a spinner if none is picked, else another pace bowler if fewer than three, else "A mixed attack uses both kinds of help."
- Batting pitch: "Batting depth may count for more than the type of bowler." Even pitch: "Pick your best bowlers of either kind."
- Always last: "Advice only: your picked XI is yours to choose, and computer clubs do not pick by the pitch."

The thresholds (two spinners, four pace, three pace with one spinner) are wording choices for advice text [Inference: usual cricket practice], not game rules; nothing reads them.

## What the page is sent (the step 7B rule)

`TieredView.pitch` (built in the worker by `tieredPitchView`, never saved) carries, for every club, its home ground's id, name, seam and spin (public world-pack data), and for the managed club's own squad only each player's id and "PACE", "SPIN" or null. No rating, skill, scouted value, morale or wage of anyone. `tests/unit/stage9a-ground-report.test.ts` checks the keys and that the JSON holds none of those words. With the name layer, ground and club names are the layer's, as on every other screen (the view is built from the display copy).

## Verification

Local runs in a Linux container (4 cores, 3 busy with another job), Node 22, on `80cb125` unless stated.

| Check | Command | Result |
| --- | --- | --- |
| Type build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Test and tool types | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -p tsconfig.tools.json --noEmit` | PASS (exit 0) |
| Lint and boundaries | `npm run lint` | PASS (exit 0; seven boundaries passed) |
| Bands, wear words, live pitch, advice, pitch view leaks | `npx vitest run tests/unit/stage9a-ground-report.test.ts --maxWorkers=1` | PASS, 10 tests |
| A season with and without the views | `npx vitest run tests/unit/stage9a-pitch-determinism.test.ts --maxWorkers=1` | PASS, 1 test, 174 s. Same world state, season record and digest hashes, same archive count; the opening state read by the views is unchanged |
| CI shard weights | `npx vitest run tests/unit/ci-pr-gate.test.ts --maxWorkers=1` | PASS, 9 tests (the new long file is weighted 174 s in `scripts/ci-unit-weights.json`) |
| Browser spec | `npx playwright test --config playwright.ui.config.ts tests/ui/stage9a-pitch-display.spec.ts --project=chromium` | PASS, 2 tests |
| Bundle | `npm run build && npm run budgets:check` | FAIL on `80cb125` against the current budgets (below); PASS on `304efef` with the proposed raise |
| Updated pitch inspection spec | `tests/ui/pitch-inspection.spec.ts` | NOT RUN locally (one spec allowed on this machine); runs in hosted CI |
| Full unit suite, Firefox, Windows legs, vectors, probability, engine fixtures, `tests/unit/tiered-season-run.test.ts` | `verify.yml` on the branch | NOT RUN locally; see the pull request for the hosted runs |

No file under `packages/simulation/src/`, `packages/data/src/` or `packages/ai/src/` is changed, so `npm run vectors:check`, `npm run probability:check` and `npm run fixtures:engine` have nothing new to read; they run in hosted CI.

## Bundle budgets (owner approval, item 92)

Measured with `npm run build` then `node scripts/bundle-budgets.mjs --measure`, on `main` at `7758177` and on `80cb125`. The raise is its own commit (`304efef`, `docs/BUNDLE_BUDGETS.json` only) and can be dropped.

| File | Main | Stage 9A | Budget now | Proposed |
| --- | --- | --- | --- | --- |
| `TieredCareerApp.js` raw / gzip | 41,556 / 10,398 | 42,040 / 10,518 | 41,600 / 10,400 | 42,100 / 10,600 |
| `tiered-career.worker.js` raw / gzip | 599,688 / 180,562 | 600,763 / 180,909 | 599,700 / 180,600 | 600,800 / 181,000 |
| `PitchPanels.js` (new) raw / gzip | none | 7,088 / 2,721 | none | 7,100 / 2,750 |
| `offline-manifest.json` raw | 1,994 | 2,033 | 2,000 | 2,100 |
| Script files / precache files | 15 / 40 | 16 / 41 | 15 / 40 | 16 / 41 |

`main.js` grows 570 raw (1,358,506 to 1,359,076) and `match.worker.js` 579 raw (1,016,890 to 1,017,469), both within budget. `total:other gzip` measures 85,000 against a budget of 85,000 (it passes, with no headroom). Stage 8B (pull request #318) also raises `TieredCareerApp.js` and the career worker; when it merges first, `main` is merged into this branch and these numbers are measured again.

## Open points

- The ground guide is on the Tables screen because the three-tier career has no page for another club (the options paper says "club page"). Moving it is a layout choice.
- The eight-team career gets the fixed weather line and the live wear panel on its match screen, not the pitch report or advice (Q10 (a): three-tier careers only).
