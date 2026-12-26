# Bowling speed and stamina: the versions phase 2b needs

**Status:** a list for the owner's approval. None of these exists yet. Phase 2a changed no contract and no saved format.

Phase 2b would release the trial model ([results](PACE_TRIAL.md)) for new single T20 matches. "Free" was checked on this branch and on the 25 most recently changed local branches on 26 December 2026. Check again when building starts, because numbers are taken in order.

## New saved versions

| What | Today's newest | New version | Free? | Why it cannot be avoided |
| --- | --- | --- | --- | --- |
| T20 model | `calibrated-t20-04` | `calibrated-t20-05` | Yes | Every match pins its model and hash. The hash must cover the speed function, the named speeds, the stamina table and the speed terms |
| T20 conditions | `LC_T20_CONDITIONS_V1` | `LC_T20_CONDITIONS_V2` | Yes | Tiredness is worked out differently |
| T20 match manifest | `T20MatchExecutionManifestSchema`, engine `LC_T20_MATCH_V1` | A second manifest, engine `LC_T20_MATCH_V4` | V4 is free. `LC_T20_MATCH_ROSTER_V2` and `V3` exist, so V2 and V3 are skipped to avoid confusion | It fixes the conditions version as one exact value (`packages/contracts/src/t20-match.ts`) |
| Set-up request | `LC_T20_SETUP_V3` | `LC_T20_SETUP_V4` | Yes | V3 means `calibrated-t20-04`. V4 should also name the star pack, if one was used: player id `p103` is a different bowler in other worlds, so a named speed needs the pack as well as the id |
| Super-over record | `LC_T20_SUPER_OVER_RECORD_V3` | `LC_T20_SUPER_OVER_RECORD_V4` | Yes | V3 fixes the model |
| Match export | `LC_ARCHIVE_V13_ODI_DIRECTIVES` | `LC_ARCHIVE_V14_...` | Yes | Older versions refuse a model they do not name. One version can hold matches with and without standing orders if the journal is optional |
| Standing orders journal | `LC_DIRECTIVE_JOURNAL_V3` (one-day) | `LC_DIRECTIVE_JOURNAL_V4` | Yes | A journal pins its model and its captain, and both change |

## New versions that are not saved wrappers

| What | New version | Free? |
| --- | --- | --- |
| Watched captain | `LC_T20_TACTICAL_CAPTAIN_V8`, and `V9` if standing orders again need their own | V8 is not in any code. `C6_CALIBRATED_T20_04.md` once planned it for something that became V7 |
| Unwatched captain | `LC_FIXTURE_CAPTAIN_V4` | Yes |
| Speed function | `LC_BOWLING_SPEED_V1` | Exists since phase 2a. Any change to a speed needs V2 |
| Ball request | One optional speed field, required by the new model and refused for every other. Not saved | Yes |
| Likely total and win chance | New tables for the new model and captain | Yes |
| Decision record | ADR 051 | Yes on this branch, where 050 is the newest |

## What does not need a version

- **Match state.** Stamina fits the existing `fatigueBp` (10,000 less stamina). The lasting cost of overs at 160 can be counted from the recorded balls, as the spell count is today. A unit test shows stamina rebuilt from the recorded balls equals the stamina played.
- **The generator's draws and the event chain** (`LC_T20_EVENT_CHAIN_V1`). No draw or event is added.
- **Careers.** They stay on their present model in phase 2b. Phase 4 needs world state V25 or later, because V22 to V24 are reserved, with its own export.

## Could the same version carry real consequences of unusual moments?

Yes, and it is the cheapest time to do it (owner item 298). The new manifest, export and super-over record are being made anyway. Adding consequences later would need the whole set again. None of this is built. Moments are described in the unusual moments design, sections 4 and 5.

| Consequence | What it would need | Fits the frozen parts? |
| --- | --- | --- |
| **Tiredness or rest** (a long stoppage rests the bowlers; a chase tires one) | One recorded event that changes stamina. The conditions version is new, so its rules can include it | Yes. The easiest of the three |
| **Overs lost** (bees, a failed floodlight, a fire alarm) | One recorded stoppage event with its reason and overs lost, then the revised target rules rain matches use (`rain-match.ts`) | Mostly. The rain engine is a separate rule set with its own record, so the two must be joined, and the chase tables must allow a short match |
| **Dead ball** (a camera wire, a dog on the pitch) | The scoring kernel already accepts a delivery marked `DEAD`. The new engine would commit one without asking the generator for a ball | Yes, if tests confirm the kernel's existing dead ball does all that is needed. It must not be edited |

Rules that would keep it safe:

1. The moment and its consequence are fixed by the match seed before play and recorded as one event type of the new match version, for example `UNUSUAL_MOMENT`, with a kind, a reason and a size. The event names are already open text, but older engines must refuse the new one.
2. It uses a separate hash of public match facts, never the match's random stream. A match with no moment then plays exactly as it would have.
3. Consequences are measured with their own pass marks, apart from speed and stamina.
4. The version reserves the event even if the first release never creates one. That avoids a second set of versions, but the export must be tested with one in it before release.

**The cost:** phase 2b becomes larger, and the speed release would wait for the event's design and tests. Overs lost is the largest part. Tiredness and dead ball are small.
