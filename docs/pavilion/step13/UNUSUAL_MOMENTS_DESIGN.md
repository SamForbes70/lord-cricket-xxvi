# Unusual moments and the streaker: research and design

> **Owner decision, 26 December:** moments have real consequences (item 298), not the colour-only first release recommended below. T20 and one-day consequences need a new match version.

Design paper for owner requests 10 (unusual moments), 6 (the streaker) and part of 9 (replay cutaways) in [OWNER_REQUESTS_2026-12-26.md](OWNER_REQUESTS_2026-12-26.md). Written 26 December 2026 against revision `0b6f422`. Nothing is built, decided or approved. The code was read, not run: tests, builds and the app are **NOT RUN** for this paper. A claim marked [Unverified] was not checked; [Inference] means worked out from reading.

> **Changed by the owner on 28 December 2026** (item 369): the hedgehog (8) is drawn as a wombat and the squirrel (26) as a kangaroo. No report of a wombat stopping a cricket match was found, and only one short, unconfirmed item about a kangaroo, so both cards say "True story, local cast" and name the animal that really did it.

## 1. Short version

- 42 real incidents are listed in section 2, each with a page that was opened. 18 are chosen for the first catalogue, plus the streaker.
- Everything in the first release is **colour only**: the match stops on screen, a scene plays, play goes on, and no score, clock, draw or save changes. That needs no new engine and no new saved format.
- The choice is a hash of the match's own identity, never a draw from the match random stream. The same match always gets the same moment at the same over.
- Careers get steady spacing: exactly one unusual moment planned in each run of 23 rounds and one streaker in each run of 27, never bunched. Exhibitions use a plain 1 in 23 and 1 in 27 chance.
- Only five-day matches can really lose time, because only they have a clock. T20 and one-day matches have no command for a delay.

## 2. What really happened

How to read the table:

- People and clubs are not named here. Some web addresses contain names; that cannot be avoided if the source is to be checkable. **No name or address goes into the game.**
- "High" means the opened page states the main facts. "Medium" means one weaker source, or one detail is unsettled (said in the row).
- "F" is one long feature on strange stoppages, opened and read in full: [source F](https://africa.espn.com/cricket/story/_/id/25829255/some-stranger-reasons-halting-play). "M" is a list of seven odd interruptions: [source M](https://www.mansworldindia.com/lifestyle/sports/7-times-cricket-matches-were-interrupted-for-bizarre-reasons). M gives a wrong year for incident 14, so it is never the only source where another exists.
- Several well known cricket sites refused the research tool, so some incidents rest on a second-tier page.

| No. | What happened | When, where, level | Source opened | Sure? |
| --- | --- | --- | --- | --- |
| 1 | Bees crossed the ground; everyone lay flat for a few minutes in the 48th over | 2019, Chester-le-Street, World Cup one-day match | F, [second](https://www.thenationalnews.com/sport/cricket/cricket-world-cup-2019-bee-swarm-stops-play-during-south-africa-victory-over-sri-lanka-1.880462) | High |
| 2 | Bees settled in; a beekeeper came with a box of honeycomb; about 65 minutes lost | 2017, Johannesburg, one-day international | F | High |
| 3 | Flying ants stopped play for about half an hour | 2024, Centurion, T20 international | M | Medium |
| 4 | The setting sun shone straight down the pitch and the batters went off | January 2019, Napier, one-day international | F, M | High |
| 5 | Burnt toast set off the fire alarm with 18 needed; about 30 minutes; fire engines came | 2017-18 season, Brisbane, first-class | F, M | High |
| 6 | Burnt gravy emptied the pavilion; two fire engines | June 2007, Manchester, county match | F | High |
| 7 | A lost driver drove a car onto the pitch, which was later passed fit | Late 2017, India, first-class | F | High |
| 8 | A hedgehog walked on; the keeper carried it off in the gloves | July 1957, Gloucester, county championship | F | High |
| 9 | A mouse ran about; its owner came out and scooped it up in a hat | August 1957, Canterbury, county match | F | High |
| 10 | A pig ran across the ground | 1889, English county match, not first-class | F | Medium |
| 11 | A black snake held up play for 20 minutes | 2009, Blacktown near Sydney, under-17 | F, [second](https://www.espn.com/cricket/story/_/id/34711211/ind-vs-sa-2nd-t20i-snake-floodlight-failure-stop-play-guwahati) | High |
| 12 | A snake in the outfield, then a light tower failed the same night; each a short stop | 2 October 2022, Guwahati, T20 international | [source](https://www.espn.com/cricket/story/_/id/34711211/ind-vs-sa-2nd-t20i-snake-floodlight-failure-stop-play-guwahati) | High |
| 13 | Floodlights failed for 35 minutes | 9 February 2025, Cuttack, one-day international | M | High |
| 14 | Lunch was late, so play went on 10 minutes; the menu had the wrong time | 2017, Bloemfontein, Test | F | High |
| 15 | Snow in June: no play on day two | 2 June 1975, Buxton, county championship | F, [second](https://en.wikipedia.org/wiki/Park_Road,_Buxton), [third](https://cricket.lancashirecricket.co.uk/news/2025-news/fifty-year-anniversary-when-snow-stopped-play-derbyshire-v-lancashire-at-buxton/) | High |
| 16 | A solar eclipse; the rest day was moved so nobody played through it | February 1980, Bombay, Test | F | High |
| 17 | A six landed in a spectator's pan of frying squid; ball too greasy, changed after about 10 minutes | 1995, Paarl, domestic first-class | F | High |
| 18 | The cupboard key was mislaid and the match balls were locked in | 1981-82 season, Delhi, Test | F | High |
| 19 | No bails; the groundsman had them in a pocket; eight minutes late | 3 September 1996, Colombo, one-day international | [source](https://www.crictracker.com/september-3-1996-an-odi-game-was-delayed-due-to-missing-bails/?amp=1) | High |
| 20 | A person dressed as a giant cigarette sat behind the bowler's arm; the announcer asked them to sit down | 2007, The Oval, London | F | High |
| 21 | The inner circle had not been painted; players walked off | 8 August 2023, Guyana, T20 international | [source](https://sportscafe.in/cricket/articles/2023/aug/08/wi-vs-ind-twitter-in-splits-as-wi-recreates-iconic-pakistan-blooper-by-forgetting-to-mark-30-yard-circle) | High |
| 22 | The inner circle was too big; out came a tape measure; five minutes | Barbados, women's T20 international (2019, year not on the page) | [source](https://www.cricket.com.au/news/3304400) | High, year medium |
| 23 | Sprinklers came on after one over; fielders tried to block them with their boots; 11 minutes | 23 February 2019, Dehradun, T20 international | [source](https://sportscafe.in/cricket/articles/2019/feb/24/video-ireland-players-run-for-shelter-as-sprinklers-pop-out-in-middle-of-the-game) | High |
| 24 | Sprinklers ended a club match; points shared | 22 November 2020, Warrnambool, Victoria | [source](https://standard.net.au/story/7022783/abrupt-end-to-match-after-sprinklers-turn-on) | High |
| 25 | A dog ran on, stole the ball and was later named player of the month | 11 September 2021, Bready, women's cup semi-final | [source](https://www.petsradar.com/news/dog-steals-ball-during-irish-cricket-match), [second](https://www.irishcentral.com/culture/craic/dazzle-dog-interrupts-womens-all-ireland-cricket-semi-final.amp) | High |
| 26 | A squirrel stopped play for five minutes | 9 March 2016, Cape Town, T20 international | [source](https://www.cricket.com.au/news/3276198) | High |
| 27 | A charging cow; the umpire calmly kept both hands in pockets | June 2017, Cheshire, club match | [source](https://www.cricket.com.au/news/3243437/no-bull-mad-cow-halts-play-in-uk) | High |
| 28 | Three horses broke through the fence and galloped across, twice | June 2023, Devon, village match | [source](https://www.tavistock-today.co.uk/sport/cricket/runaway-horses-disrupt-village-cricket-match-624130) | High |
| 29 | A hot air balloon landed on the outfield | May 2023, Lurgashall, Sussex, under-10s | [source](https://www.altonherald.com/sport/cricket/video-hot-air-balloon-stops-play-for-chiddingfold-under-tens-and-blackheath-under-tens-616063) | High |
| 30 | The third umpire was stuck in a lift; six minutes | 28 December 2023, Melbourne, Test | [source](https://uk.sports.yahoo.com/news/second-australia-v-pakistan-test-143307701.html), [second](https://africa.espn.com/cricket/story/_/id/39194953/play-delayed-australia-pakistan-due-third-umpire-stuck-lift-mcg) | High |
| 31 | One team's bus was stuck in traffic; the other side came on hire bikes; 30 minutes late | 3 June 2025, London, one-day international | [source](https://www.thestar.com.my/sport/cricket/2025/06/03/cricket-third-odi-delayed-after-west-indies-team-get-stuck-in-traffic), [second](https://past.jamaica-gleaner.com/article/sports/20250603/england-west-indies-cricket-match-delayed-traffic-chaos-some-players-arrive) | High |
| 32 | A batter used an aluminium bat; nearly ten minutes of argument; the Law was changed | December 1979, Perth, Test | [source](https://en.wikipedia.org/wiki/ComBat) | High |
| 33 | Spectators mopped a flooded outfield with blankets; the last wickets fell in the final half hour | August 1968, The Oval, Test | [source](https://www.thecricketmonthly.com/story/420241/slippery-when-wet), [second](https://en.wikipedia.org/wiki/Derek_Underwood) | High |
| 34 | An annual match on a sandbank that lasts until the tide returns; the winner is agreed in turn | Since the 1950s, the Solent, England | [source](https://en.wikipedia.org/wiki/Bramble_Bank), [second](https://uk.sports.yahoo.com/news/pictures-waves-stop-play-solent-091831013.html) | High |
| 35 | Cricket on ice, skaters against non-skaters | February 1855, Wateringbury, Kent | [source](https://www.sites.google.com/site/wateringburylocalhistory/topics/cricket/cricket-on-ice-1855) | High |
| 36 | The keeper took off the gloves and took four wickets with underarm lobs; all eleven bowled | August 1884, The Oval, Test | [source](https://www.crictracker.com/august-12-1884-when-an-england-keeper-took-a-4-wicket-haul-with-lob-bowling/?amp=1) | High |
| 37 | An over of five balls by umpires' miscount | 6 October 2023, Hyderabad, World Cup one-day match | [source](https://www.geo.tv/latest/513328-pak-vs-ned-umpires-mistake-leads-to-five-ball-over-anomaly-in-world-cup-2023) | High (its text and caption differ on the city) |
| 38 | One bowler bowled two overs in a row, either side of a break | July 1921, Manchester, and March 1951, Wellington, Tests | [1951](https://cricmash.com/feats/alex-moir-bowls-two-consecutive-overs-in-test-cricket), [1921](https://cricmash.com/flashes-to-remember/ashes-1921-warwick-armstrong-bowls-two-consecutive-overs) | High |
| 39 | Middle stump knocked out, both bails still up; given out | May 2017, Melbourne, winter club match | [source](https://www.cricket.com.au/news/3243818) | High |
| 40 | A six went through the batter's own car window | 20 June 2021, Halifax, Yorkshire, club cup | [source](https://uk.news.yahoo.com/cricketer-hits-six-own-car-145823388.html) | High |
| 41 | A fan put up a one-person tent on the outfield and stepped out in a flying helmet and shorts | June 2015, Canterbury, tour match | [source](https://www.deccanchronicle.com/150626/sports-cricket/article/watch-tent-stops-play-australia-tour-opener) | High |
| 42 | A fan proposed in the stand; the big screen said "decision pending", then "she said yes" | 20 July 2021, Manchester, T20 international | [source](https://uk.sports.yahoo.com/news/decision-pending-cricket-fan-proposes-202306512.html) | High |

**The streaker.** 4 August 1975, Lord's, Test: a man ran on for a bet of 10 pounds, hurdled the stumps and was led away by police, then fined the same amount ([source](https://www.crictracker.com/august-4-1975-when-the-lords-spot-a-streaker-during-a-test-match/?amp=1)). Sure: high. It is commonly told that a radio commentator could not find the word for him [Unverified: seen only in search results]. The owner's two details, the leap over the wickets and the lost commentator, both fit it.

**Other supported ideas kept for later:** a batter timed out because of floods, talking to a manager, or a late flight ([source](https://en.wikipedia.org/wiki/Timed_out)); a skied ball that hit an overhead camera, Brisbane 2018 ([source](https://www.cricket.com.au/news/3292567)); a ball hitting a closed roof, Melbourne ([source](https://www.cricket.com.au/news/3291453)); a side all out for 3, Cheshire 2014 ([source](https://www.cricket.com.au/news/3239768)); a pitch eight feet too long, Melbourne 2016 ([source](https://www.cricket.com.au/news/3240843)); a Test given up after ten days so the visitors could catch their ship, Durban 1939 ([source](https://www.espn.com.au/cricket/story/_/id/22825123/when-10-days-were-not-enough)); a coach who had to field, Abu Dhabi 2024 ([source](https://www.crictracker.com/social-tracker-cricket/watch-south-africa-coach-jp-duminy-comes-out-to-field-against-ireland/?amp=1)); a catch taken while pulling on a sweater, Kingston 1946 ([source](https://www.crictracker.com/august-31-1946-when-a-fielder-took-a-catch-while-pulling-his-sweater-on)); a six into a spectator's beer, Nottingham 2022 ([source](https://uk.sports.yahoo.com/news/zealand-batter-daryl-mitchell-hits-181418383.html)); a back twinge from putting on trousers, Perth 2007 ([source](https://www.cricket.com.au/news/3720352/crickets-list-of-bizarre-off-field-injuries-freak-accidents)).

**Left out:** deaths of people or animals, serious injuries, wartime bombing, bushfire smoke, an air ambulance landing, matches that mocked disability or a player's body, and drink-driving claims. **Dropped for want of support:** 286 runs off one ball (Western Australia, 1890s), balls lodged in shirts and trousers, and a toy tiger that brought out a police helicopter. No page was opened that settles the cricket part of any of them.

## 3. What the code offers today

| Question | Finding | Where |
| --- | --- | --- |
| Can a T20 or one-day match lose time? | No. The commands are teams, toss, innings, batter, bowler, field, plans and advance. There is no clock or delay | `packages/contracts/src/t20-match.ts:15-23`, `packages/contracts/src/odi-match.ts:15-23` |
| Can a five-day match lose time? | Yes. `ADD_RAIN_DELAY` takes 60 to 21,600 seconds, is recorded as a command, and so replays | `packages/contracts/src/red-ball-match.ts:35`, `packages/simulation/src/red-ball-match.ts:1074-1077` |
| What does that delay do? | Moves the clock, handles meals and the close, cuts the final hour, and can end day five as a draw | `packages/simulation/src/red-ball-clock.ts:129-161`, `packages/simulation/src/red-ball-match.ts:733` |
| Can the delay say why? | Not as a field: the payload holds only seconds, and the commentary always says "lost to rain". Adding a field would widen a format | `packages/projections/src/commentary.ts:1563-1573` |
| Is five-day weather automatic? | No. It is looked at only when the player presses "Check the weather" | `apps/web/src/main.tsx:2155-2161`, `apps/web/src/match/match.worker.ts:1496-1528` |
| Rain-shortened T20 and one-day matches | A separate wrapper engine, exhibitions only. One or two stoppages are drawn from the seed; no command adds one | `packages/simulation/src/rain-match.ts:104-130`, `:234`, `:401` |
| Career weather | Whole matches washed out, 5 in 100, from the season seed and fixture id; a public forecast of fair, unsettled or wet | `packages/simulation/src/tiered-weather.ts:50-67`, `packages/data/src/tiered-weather.ts:15` |
| Can a career player rest or be hurt afterwards? | No random injuries by policy. The engine has dated absences (`manualEntries`), but a search of `apps/web/src` found no screen that sets them | `packages/data/src/career-condition.ts:13`, `packages/simulation/src/tiered-season.ts:64` |
| Can a moment move morale? | Reasons are a closed list and morale is part of the saved, checked career state. It needs a new world state version | `packages/contracts/src/tiered-morale.ts:53-57`, `packages/contracts/src/tiered-press.ts:49` |
| Ways of getting out | Bowled, lbw, caught, run out, stumped, hit wicket. No timed out, no dead ball reversal | `packages/contracts/src/core.ts:136` |
| Ball replacement | The 120-second ball change is used when a new ball is taken. No command replaces a lost or damaged ball | `packages/simulation/src/red-ball-match.ts:718`, `:1061-1073` |
| Where a scene can hang | Match moments already compare two views, show one item at most, never queue, and show nothing after a load | `apps/web/src/match/match-moments.ts:80-120`, `:262`, `:303`; `apps/web/src/main.tsx:1024-1051` |
| Does the page know the seed? | No, on purpose. It does know the match id | `apps/web/src/match/protocol.ts:46`, `:507` |
| Country, climate, roof or lights of a ground | Not recorded. A ground has a name, pitch, boundary sizes and outfield speed. Every ground is drawn at night under lights | `packages/data/worlds/fictional-eight-01.json` (`grounds`), `apps/web/src/world/ground-art.ts:1-9`, `:87` |

**Two things to look at separately from this feature:**

1. **The player can add 30 or 60 minutes of rain to a five-day match by hand, whenever they like** (`apps/web/src/main.tsx:2162-2163`). A side holding on for a draw can use up the clock.
2. **"Check the weather" looks as if it fails whenever rain is due** [Inference, not run]. The worker sends a command whose id starts `weather-` inside a request with a different id (`apps/web/src/match/match.worker.ts:1518-1527`, `packages/simulation/src/red5-weather.ts:193`), and the controller refuses a command whose id is not the request's id (`apps/web/src/match/controller-red5.ts:380-384`). One browser test presses the button but does not require rain to fall (`tests/ui/tactical-formats.spec.ts:69-81`), so it would not show this. Check it before phase 3, which would use the same path.

## 4. The three groups of consequence

**(a) Colour only.** The scene plays between two balls. The score, clock, next ball and save are identical with or without it. All 18 moments and the streaker start here.

**(b) Possible now, no new engine or saved format.**

- *Real time lost in a five-day match*, by one recorded `ADD_RAIN_DELAY`. The reason can be read from the command's id (for example `moment-bees-...`), which is already saved, as weather ids are read today (`apps/web/src/match/match.worker.ts:1506-1510`). The commentary would then say bees, not rain. Existing saves have no such ids, so their words do not change.
- *A new face on a stoppage the seed already planned* in a rain exhibition: the overs lost and target stay as drawn, and only the story differs. The screen must not hint at a stoppage before it happens.

**(c) Needs a new engine or saved version.** Overs lost in ordinary T20 and one-day matches; shared points; timed out; dead ball for a camera or roof; a five-ball over; two overs in a row; a substitute or coach fielding; a keeper bowling lobs outside normal plans; a ball changed for damage; tiredness, rest or morale after a moment; and club history that remembers moments. None is in the first plan.

## 5. The chosen catalogue

Every scene uses the game's own drawn figures, crowd and ground, with no real person, club or logo. Each closes with a small fact card: "This really happened. Gloucester, 1957." Commentary lines below are original.

"Where" uses: T = T20, O = one-day, F = five-day. "Time" is what the storyline says; it is real only for F in phase 3, and only if the owner agrees. Moments with "none" never use the clock.

### 5.1 The main 14

| Moment (from no.) | Storyline | Scene | Commentary | Where | Group and time |
| --- | --- | --- | --- | --- | --- |
| 1. The swarm (1, 2) | Bees settle near the stumps. All lie flat until a beekeeper arrives in cricket whites | A dark cloud drifts across; 15 figures drop in turn; the beekeeper strolls on with a box | "Everybody down! Bees have the new ball." / "Best fielding side we have seen all day." | T O F | a, later b: 20 min |
| 2. Sun stopped play (4) | The low sun blinds the batter and the umpires wait it out | Orange glare fills the pitch; the batter shades their eyes; the sun slips behind a stand | "Too much sunshine. Yes, really." | T O F, late in the day; fair or unsettled forecast | a, later b: 15 min |
| 3. Burnt toast (5, 6) | An alarm empties the pavilion. The cause: a player's toast | Lights turn, a fire engine rolls round the rope, a sheepish figure holds up black toast | "The only thing on fire is breakfast." | T O F | a, later b: 30 min |
| 4. The hedgehog (8) | A hedgehog strolls to a good length and the keeper escorts it off | Close view of the small walk; big gloves; a careful trip to the hedge; applause | "Slow, low, and staying very close to the pitch." | T O F; tiers 2 and 3 or exhibitions | a, none |
| 5. Dog on the field (25) | A dog takes the ball and leads the field a dance before its owner arrives | Chase in a figure of eight; three fielders dive and miss; the ball comes back wet | "Lovely hands. Well, lovely teeth." | T O F | a, none |
| 6. Fried ball (17) | After a **real** six, the ball lands in a spectator's pan and is too greasy to use | Replay cutaway: ball drops, splash, cook lifts it out with tongs; umpire sniffs it | "That one has been battered twice." | T O F, only after a six | a, none; the ball does not really change |
| 7. Sprinklers (23, 24) | The watering system starts on its own. Fielders try to hold it back with their boots | Jets rise one by one; players hop and slide; someone finds the tap | "No rain about, but the covers would help." | T O F; fair forecast | a, later b: 11 min |
| 8. Lights out (12, 13) | One tower goes dark and everyone waits | Half the ground dims slowly, phone lights come up in the crowd, the tower returns | "Bad light, and we have the bill to prove it." | T O | a |
| 9. Who has the bails? (18, 19) | Play is late: no bails. The groundsman finds them in a pocket | Umpires search the grass; the long pause; the slow hand into the pocket | "Every search party should start with the trousers." | T O F, before ball one | a, later b: 8 min |
| 10. The wrong circle (21, 22) | The inner circle is missing or too big, so out comes a tape measure | Seen from above: tape stretched, markers shuffled, umpire nods | "Measure twice, bowl once." | T O, after over one | a |
| 11. Umpire in the lift (30) | The third umpire's chair is empty: the lift is stuck | Empty chair with a cup of tea; doors open a crack; a hand waves; cheers on the return | "Decision pending. Umpire also pending." | T O F; tier 1 or exhibitions | a, later b: 6 min |
| 12. Wrong turn (7) | A lost driver follows directions onto the outfield | A small car circles slowly, wipers going; the umpire signals it off like a wide | "Turn around when possible." | T O F; tiers 2 and 3 or exhibitions | a, later b: 10 min |
| 13. Balloon landing (29) | A hot air balloon needs somewhere flat and picks deep midwicket | A great shadow, then the basket settles; passengers wave; the fielder shakes hands | "He is under it! No. It is under him." | F, or T and O in tiers 2 and 3; fair forecast | a, later b: 20 min |
| 14. Arrived by bike (31) | One bus is stuck, so the other team rides in | A row of players on hire bikes, pads over handlebars, one bell ringing | "They have been in good nick, and in bike lanes." | T O F, before the toss is shown | a, none |

### 5.2 The four that can happen in any match

These are the reserve. One is used when a main moment does not fit the match.

| Moment (from no.) | Storyline and scene | Commentary | Group |
| --- | --- | --- | --- |
| 15. The squirrel (26) | A squirrel laps the square, pauses on the pitch, bows to the crowd and leaves by its own route | "Quick between the wickets, and no call." | a, none |
| 16. Costume behind the arm (20) | The batter pulls away: a spectator dressed as a giant pineapple is standing by the sight screen. The announcer asks the fruit to sit | "Would the pineapple please take a seat." | a, none |
| 17. She said yes (42) | A proposal in the stand; the big screen shows "Decision pending", then the answer; both sides clap | "No need to review that one." | a, none |
| 18. The tent (41) | A one-person tent goes up on the outfield. Out steps a fan in goggles and shorts, bows, and is walked off | "Pitched up, on a length, and well outside off." | a, none |

### 5.3 The streaker

1. **The run.** A figure in a long coat steps over the rope and drops the coat. From then on a flapping towel, a player, a sign or the score strip always covers them. The figure is a simple silhouette: nothing is drawn underneath, so nothing can be revealed by a pause or a screenshot.
2. **The commentator gets lost.** "And there is a, well, there is a gentleman, no, a person, a very fresh person." The caption stops, starts again, and gives up.
3. **The chase.** Players stop, hands on hips. Two police and two guards run, and one loses a hat.
4. **The leap.** Over the stumps, bails untouched. The umpire checks them and signals a six for style; a caption says it does not count.
5. **The tackle and the coat.** A soft tumble in the outfield, a coat round the shoulders, a wave, a huge cheer. "Play resumes. Eyes back on the ball, please."

About 12 seconds, with a Skip button from the first moment. Adult figure only, no body jokes, equal chance of either build, and no leering. Group (a) only.

### 5.4 Next wave

Snow in June (15), the cow (27), the horses (28), the metal bat (32), the crowd with blankets after real rain (33), the six through the batter's own car (40) and the six into a beer. The last two suit the replay cutaways of request 9 even without an unusual moment, because they need a real six.

## 6. How a moment is chosen

### 6.1 The rule: `LC_UNUSUAL_MOMENT_DRAW_V1`

A pure function with its own version name. It hashes a fixed text plus recorded facts with SHA-256. It never calls the match random service, the generator or `Math.random`, and nothing it decides is given to an engine.

**Careers.** Let `n` be the club's match number since the career began: `(season number - 1) x 14 + round`.

- *Moments:* matches are taken in blocks of 23. In each block, one match is chosen by hash from the first 17.
- *Streaker:* the same with blocks of 27, chosen from the first 19.
- *Clash:* if both fall on the same match, the streaker keeps it and the moment moves to the next one. It cannot run into another streaker, and it stays inside its own block.

A scratch run of this arithmetic (2,000 made-up careers of 2,484 matches each) gave exactly one moment in 23 matches and one streaker in 27. Moments were 6 to 40 matches apart, and streakers 9 to 45. About 4 in 100 moments moved because of a clash. This was a throwaway check, not a project test.

**What that feels like:** a career season is 14 league matches, so expect a moment about every season and a half, a streaker about every second season, and one or the other about every 12 matches.

**Which moment:** each career has its own hashed order of the main 14, and each block takes the next. The same one cannot return for 14 blocks, or 322 matches. If it does not fit the match (section 6.3), the block's reserve moment is used; those rotate every four blocks. No history has to be saved.

**Exhibitions and tournament matches.** There is no running count to use, so each takes a plain chance from its match id: 1 in 23 and 1 in 27, streaker first if both. About 1 in 12.6 matches has something. By luck, two can come close together.

**When in the match:** an over boundary chosen by hash. T20: after overs 4 to 16 of either innings. One-day: after overs 8 to 40. Five-day: after overs 10 to 70 of the first or second innings. Fixed exceptions are the bails and bikes (start), the circle (after over one) and the fried ball (the first six after its chosen over). If the innings ends first, the reserve moment plays at the break.

### 6.2 Inputs, and one thing to build

The match page has the match id, but the career launch holds a season id and round, **not a season number** (`apps/web/src/match/protocol.ts:141-159`). That launch is a strict saved shape, so it must not gain a field. The career screen, which knows the season, should work out the moment and leave a small note in browser storage beside the launch, keyed by match id, as it already does for the user's order and recent scores (`apps/web/src/career/managed-match.ts:141-146`). If the note is missing, no moment is shown. This is outside every save file and archive.

### 6.3 Which matches and which moments

| Rule | Reason |
| --- | --- |
| Only matches the player opens and plays: careers, exhibitions, tournaments | A moment nobody sees is wasted |
| Not in scenarios | They reuse one fixed match id (`apps/web/src/match/match.worker.ts:153-158`), so the same moment would come every attempt |
| Not in super overs, washed-out matches, the guided first match, or a match played by the computer | No cricket on screen, or a bad time to interrupt |
| Skipped matches do not pass their moment on | The rate per match played stays the same, and skipping gains nothing |
| Never in the last two overs of a chase, with a decision waiting, or during another scene or rain stop; it waits for the next safe over | It must not spoil a finish or hide a choice |
| Format, tier, forecast and "after a six" as listed in section 5 | From facts the game already holds |
| No rule by country, climate, roof or real lights | Not recorded for grounds. Adding them would change the world format |

### 6.4 Reloading, batching and the record

- Reloading gives the same moment at the same over. There is no better one to fish for, and phase 1 gives no gain or loss.
- As with match moments, a loaded match does not replay a scene already passed.
- "Finish match" and "Finish innings" do not stop. The end-of-match report has one line: "Bees stopped play after the 12th over." It is worked out again each time, not saved.
- The choice is not secret from someone who studies the code and the match id. That is acceptable because it carries no advantage.
- The page must never announce a moment ahead of time.
- Changing the catalogue changes future picks for existing careers. Old matches replay identically because moments are not in them, but their report line could differ. Keep V1's list fixed and add a V2 list for later waves, used from the next block.

### 6.5 The setting

**Unusual moments: Full, Brief or Off**, beside Match moments, plus **Streaker: On or Off**. Both live in browser storage like the present choice (`apps/web/src/match/match-moments.ts:314-324`), not in a save. Full plays the scene, Brief shows a one-line caption, and Off shows nothing, including in the report. In phase 1 the setting cannot change a result.

Reduced motion shows one still picture and the words. Every scene has captions, a Skip button and Escape. Nothing flashes more than three times a second; the fire engine and lights-out scenes fade slowly.

## 7. Using the rain and stoppage rules (phase 3)

- Five-day matches only. At the chosen over, the match worker issues one `ADD_RAIN_DELAY` with the time from section 5, through the normal recorded command path.
- Saves, replays and archives already understand it. An older copy of the game would still load it, but would say "rain".
- **It can matter.** On day five it can cut the final hour or turn a win into a draw. Recommended guard: never on day five, and never more than 30 minutes.
- The setting then affects play, so it must be fixed when a match starts. That needs somewhere to keep the choice; the simplest is to issue the command only while the setting is Full. The recorded commands always decide the replay, so a replay is safe either way.
- "Same seed and same choices give the same result" holds, with the setting counted as one of the choices.
- The id prefix `moment-` becomes a rule other code relies on, so it needs a short decision record.
- Do not call this from the page: the page's own rain buttons use ordinary ids, and would be narrated as rain.

## 8. Phases

Sizes are relative: S is one small pull request, M is one full-size stage, L is several.

| Phase | What | Size | New engine or format? |
| --- | --- | --- | --- |
| 1 | The chooser with tests, the 18 moments and streaker as still cards with commentary and fact card, the settings, the report line | M | No |
| 2a | Moving scenes for the streaker and the first six: swarm, toast, hedgehog, dog, sprinklers, lights. Crowd sound from the existing sound designer | L | No |
| 2b | The other twelve scenes, sharing the replay cutaway screen from request 9 | L | No |
| 3 | Real time lost in five-day matches; new faces on planned rain stops in rain exhibitions | M | No, but it can change five-day results |
| 4 | Group (c) ideas, such as morale after a moment, a moments page in club history, or timed out | L each | Yes, each with its own version and decision |

Build request 9's cutaway screen first or together with 2a; it is the same stage, captions, skip and timing. Scenes should load only when needed, as the main bundle has a budget (`docs/BUNDLE_BUDGETS.json`) that only the owner can raise.

Tests to ask for in phase 1: fixed examples of the chooser; spacing over many careers; no repeat inside 14 blocks; every match type has a fitting moment; and a match played with the setting on and off has identical events and hashes.

## 9. Risks

| Risk | Answer |
| --- | --- |
| A joke wears thin | Rare by design, Skip always there, Brief and Off settings |
| The streaker is in poor taste for some players | Own switch, always covered, short, no body jokes |
| Players think the game lost their overs | The caption always says "No overs lost", or gives the real time in phase 3 |
| Night-time art clashes with sun and balloon scenes | Each scene carries its own sky; do not reuse the ground backdrop |
| Bundle size | Separate files loaded on demand; measure before asking for any increase |
| A fact card is wrong | Only facts marked High are used; year and place only. Recheck moment 10's year before it is printed |
| A real person could be recognised | No names, likenesses, kits or sponsors in the game |
| Phase 3 changes a close five-day match | Guards in section 7, and an owner decision first |
| Two features interrupt at once | One shared "may I interrupt now" rule for moments, cutaways and the streaker |

## 10. Decisions for the owner

1. **Should the first release be colour only, with no effect on any score?** Recommended: yes.
2. **Steady spacing in careers (one moment in every 23 matches, one streaker in every 27), or pure luck?** Recommended: steady. Luck can mean three in a month or none for years.
3. **Are 23 and 27 separate counts?** Together they mean something odd about every 12 matches. Recommended: yes, as you asked, then review after playing.
4. **Is the covered, cartoon streaker in section 5.3 right, with its own off switch?** Recommended: yes.
5. **Should moments be on when a player first installs the game?** Recommended: yes, both on.
6. **Show the "This really happened" card with place and year, but no names?** Recommended: yes.
7. **Should moments later cost real time in five-day matches, never on day five and at most 30 minutes?** Recommended: yes, as phase 3, after the weather check in section 3 is looked into.
8. **Should the hand-operated rain buttons in five-day matches stay?** Recommended: remove them from normal play in a separate change.
9. **Should a later version let moments touch morale or club history?** Recommended: not yet. Decide after phase 2.
