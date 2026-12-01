# ADR 041: Shot-sector convention for everything the player sees

## Status

Adopted 1 December 2026. The owner approved the recommendation in [CREATIVE_PRODUCTION_REPORT.md](../pavilion/creative/CREATIVE_PRODUCTION_REPORT.md), "Owner decisions outstanding" ("ADR 013, recorded as one versioned sector definition. Then redraw the live field diagram to it (presentation only)"); the approval reached this change through the session brief, and the owner's own words are not quoted here. Implemented in the pull request from branch `pavilion/shot-sector-convention`. Presentation only: no engine, generator, probability table, model, contract schema or persisted format changes.

## Context

The engine records a shot as a sector from 0 to 7, relative to the batter (`DeliveryRecorded.shotSector`). Two numberings existed and disagreed. File and line references are to `main` at `b581103`, before this change:

| Consumer | Before this change | Orientation |
| --- | --- | --- |
| Generator line weighting, `sectorCategories` (`packages/simulation/src/generator.ts:246-255`) | off line favours 0 to 2, stumps 3 and 4, leg line 5 to 7 | ADR 013 |
| [ADR 013](013-conditional-delivery-provisional-pack-and-address-registry.md) ("off 0,1,2; straight 3,4; leg 5,6,7") | the recorded convention | ADR 013 |
| Commentary sector names, `SECTOR_NAMES` (`packages/projections/src/commentary-phrases.ts:18-27`, used by `packages/projections/src/commentary.ts:98`) | third man, point, cover, mid-off, mid-on, midwicket, square leg, fine leg | ADR 013 |
| Wagon wheel, `SECTOR_REGIONS` and `wheelAngle` (`apps/web/src/match/chart-layout.ts:160-180`, `apps/web/src/match/AnalyticsPanel.tsx:192-236`) | sector 0 drawn behind square on a right-hander's off side | ADR 013 |
| Per-ball announcement, `apps/web/src/match/ball-announcement.ts:52` | the commentary's stroke words for `recordedSector` | ADR 013 |
| Engine field registry, `FIELD_REGISTRY` (`packages/data/src/defaults.ts:37-141`, and `ODI_FIELD_REGISTRY` with long-off 4 at `166-181`; ADR 004) | slips 7, point 6, cover 5, mid-off and mid-on 4, midwicket 3, deep square leg 2, fine leg 1, deep cover 5, long-on 4 | opposite |
| Engine fielder choice, `coveringFielder` and `calibratedFieldCover` (`packages/simulation/src/generator.ts:258-288`), fed `position.sector` from that registry (`packages/simulation/src/t20-match.ts:217`, and the same in `odi-match.ts:639`, `red-ball-match.ts:845`, `rain-match.ts:587`, `t20-super-over.ts:352`) | compares the recorded shot sector directly with the registry sector | opposite |
| Live field diagram, `sectorTargetPointX10` (`packages/projections/src/field-presentation.ts:419`, before) | `(displaySector - 3.5) * 45` degrees: sector 0 drawn behind square on a right-hander's leg side | opposite |
| Unused spoke helper, `sectorEndpoint` (`apps/web/src/match/analytics-geometry.ts:6-9`, before) | `(sector - 3.5) * 45` degrees | opposite |

So a cover drive (recorded sector 2) was named "cover" in the commentary and the wagon wheel but drawn towards deep square leg on the live field diagram, whose own fielders are placed correctly by name (slips and point on a right-hander's off side).

## Decision

ADR 013's grouping is the convention for every display: recorded sector 0 third man, 1 point, 2 cover, 3 mid-off, 4 mid-on, 5 midwicket, 6 square leg, 7 fine leg; off 0 to 2, straight 3 and 4, leg 5 to 7. A left-hander's display sector is `7 - recorded` (unchanged). Every drawing uses one angle for a display sector: `(3.5 - displaySector) * 45` degrees clockwise from straight down the pitch towards the bowler, so display sector 0 is behind square on the right of a diagram drawn with the bowler at the top and the keeper at the bottom.

What changed (presentation only):

- `packages/projections/src/field-presentation.ts`: new `shotSectorDrawingAngle`, used by `sectorTargetPointX10`; the highlight's detail line now names the recorded sector in the commentary's words ("Recorded sector 3, towards cover (RHB display sector 3)"). The slot table's `sector` field keeps the engine registry's value and is documented as data, never used to draw a shot.
- `packages/projections/src/field-presentation.ts` and `apps/web/src/match/LiveFieldPanel.tsx`: new `cuePointsForDiagram`. A ball's points are computed for the hand of the batter who faced it, but the diagram's fielders and side labels follow the batter now on strike; after a single brings a batter of the other hand on strike, the latest ball was drawn on the wrong side of the new diagram. The panel now reflects the ball into the diagram's frame, so it stays under the side label, and by the fielder, that the commentary names.
- `apps/web/src/match/analytics-geometry.ts`: `sectorEndpoint` uses the same angle (it is not used by a screen today).
- `apps/web/src/match/chart-layout.ts`: comment only.
- `tests/unit/shot-sector-convention-adr041.test.ts`: pins that each recorded sector is drawn on the batter's off or leg side as ADR 013 groups it, for both hands; that it lands on the same side as the diagram's fielder of the same name; that a ball stays on its batter's side when a batter of the other hand is on strike; that the live field and wagon wheel angles are equal; and that the engine registry is unchanged.

`LC_FIELD_PRESENTATION_V1` keeps its version: the presentation is computed in the match worker for each view and never saved, exported or hashed, and its schema is unchanged. Only the drawn target point of a recorded sector and the wording of the detail line differ.

## Known engine inconsistency (not changed)

The engine's fielder choice still uses the opposite orientation, because the field registry's sectors were written in it. Checked on `main` at `b581103` by calling `coveringFielder` with the default T20 registry (every rating 50):

| Recorded shot sector (ADR 013) | Fielder chosen, ground | Fielder chosen, aerial |
| --- | --- | --- |
| 0 third man | slip-1 (2,800 bp) | fine-leg (3,500 bp) |
| 1 point | fine-leg (7,000 bp) | fine-leg (10,000 bp) |
| 2 cover | deep-square-leg (7,000 bp) | deep-square-leg (10,000 bp) |
| 3 mid-off | midwicket (10,000 bp) | midwicket (5,000 bp) |
| 4 mid-on | mid-off (10,000 bp) | long-on (10,000 bp) |
| 5 midwicket | cover (10,000 bp) | deep-cover (10,000 bp) |
| 6 square leg | point (10,000 bp) | point (5,000 bp) |
| 7 fine leg | slip-1 (8,000 bp) | slip-1 (2,000 bp) |

The chosen fielder's ratings and depth feed the catch, stop and run-out stages, and the calibrated model's ring and deep cover (`calibratedFieldCover`), so changing either the registry's sectors or `coveringFielder` changes simulated outcomes and stored event hashes. That needs a new model version (and new field registry and set-up versions), which is an owner decision. Until then:

- A catch can be credited to a fielder whose slot is on the other side from where the live field and the wagon wheel draw the ball (for example "driven to cover and is caught by" the deep square leg). The commentary names the catcher, not the catcher's position, and the diagram does not mark which fielder fielded the ball.
- The registry is batter-relative for a right-hander and is not reflected for a left-hander, so the same applies to left-handers.

A future model version should either renumber the registry to ADR 013 (slips and third man near 0, fine leg 7) or map registry sectors with `7 - sector` inside the fielder choice, and record the change in a new field registry identifier. `tests/unit/shot-sector-convention-adr041.test.ts` pins the registry's current sectors so this cannot change silently.

## Evidence that no outcome or stored hash changed

- The diff touches no file under `packages/simulation`, `packages/data`, `packages/contracts`, `packages/domain` or `packages/persistence`.
- `npm run corpus:node` (100 fixed T20 matches with replay and resimulation) on `main` at `b581103` and on this branch: every per-match record identical once `elapsedMs` is removed (results in the pull request).
- The existing replay and compatibility tests pass (listed in the pull request).

## Consequences

- The live field diagram, the wagon wheel, the commentary and the per-ball announcement now agree about the side of every recorded shot, for right- and left-handed batters.
- The fielder choice remains inconsistent with what is drawn, as recorded above, until a new model version.
- Supersedes the "dependency recorded" notes in [CP08](../pavilion/creative/CP08_STATISTICAL_VISUALISATION.md) and [CP10](../pavilion/creative/CP10_COMMENTARY.md).
