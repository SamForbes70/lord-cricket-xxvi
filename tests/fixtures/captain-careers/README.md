# Fixture captain career fixture

Written by `scripts/rollout/captain-fixtures-from-main.ts` on the build before the new fixture captain reached the eight-team career (`7d2faa96630db3005e1c0b018e7f41bd17c1df9c`):

    npx vitest run --config scripts/rollout/captain-fixtures.vitest.config.ts

| File | What it is |
| --- | --- |
| `career-v7-mid-season.lcxxvi` | a world state V7 career (the default new career on that build) exported as `LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7` after two managed rounds (8 fixtures) |
| `expected.json` | what that build produced after importing the export and playing two more managed rounds |

`tests/unit/career-captain-v3-compat.test.ts` checks them; see `docs/pavilion/step12/T20_CAREER_TEMPO.md` section 4. Do not regenerate them on a later build: they are the record of what that build produced.
