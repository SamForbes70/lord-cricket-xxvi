# How often the greats win

28 December 2026. Both sides on the computer, fixed seeds, home and away in turn. Read-only script: `scripts/greats/greats-balance.ts`. These are simulated matches, not evidence that the match is fun.

## Clubs against the greats

A lift is added to every rating of the club's players, for that match only, never above 95. The greats and the match engines are not changed.

| Lift for the club | T20: the greats won | One-day: the greats won |
| --- | --- | --- |
| None ("As they are") | 376 of 384 (98%) | 95 of 96 (99%) |
| 8 ("Inspired", offered first) | 279 of 384 (73%) | 90 of 96 (94%) |
| 12 ("The day of their lives") | 197 of 384 (51%), 10 tied | 73 of 96 (76%) |

Lifts of 18 and 24 were also tried in T20 and made the clubs clear favourites. The screen says its chances are for T20 and that the greats win more often over 50 overs.

## The great elevens against each other, T20

| Side | Won of 40 |
| --- | --- |
| Golden Age Greats | 24 |
| Eighties Greats | 21 |
| Globetrotting Greats | 20 |
| Post-War Greats | 18 |
| Seventies Greats | 18 |
| Sixties Greats | 14 |

Forty matches a side is a small sample: the order is a guide only.

## Commands

```
node --import tsx scripts/greats/greats-balance.ts T20 8
node --import tsx scripts/greats/greats-balance.ts T20 8 0 1 8
node --import tsx scripts/greats/greats-balance.ts T20 8 0 1 12
node --import tsx scripts/greats/greats-balance.ts ODI 2
node --import tsx scripts/greats/greats-balance.ts ODI 2 0 1 8
node --import tsx scripts/greats/greats-balance.ts ODI 2 0 1 12
```

NOT RUN: five-day matches, matches played by a person, and the live match captain.

## Where the players came from

For the 33 players added on 28 December, batting hands and bowling types were compared with Wikipedia's player pages (all but Abdul Qadir, whose page did not load). [Unverified] Their Test years are from general knowledge: Wikipedia refused further automated requests. The first 33 players' figures were read from Wikipedia on 26 December. Ratings are opinions within the owner's limits: up to 95, and no more than five skills of a format above 86. Ages are made up. A name that is spelt wrongly or a wrong year is a mistake to report, not a choice, except Don Bradsmen.
