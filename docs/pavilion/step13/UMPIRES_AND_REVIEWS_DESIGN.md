# Umpires you can watch, and reviews: design

Design for owner request 16 ([the owner's words](OWNER_REQUESTS_2026-12-26.md)) and [item 339](../../decisions/OWNER_DECISIONS_2026-12-07.md): the player decides reviews for their own side and the computer decides for the opposition. Written 28 December 2026 against revision `19e6fac`. The owner answered every question in section 7 on 29 December 2026 ([decisions 372 to 379](../../decisions/OWNER_DECISIONS_2026-12-07.md)). Nothing was built when this was written. "DTRS" is read as DRS, the decision review system.

## The short version

- **The game already has reviews, but as four lines of text.** They exist only in the "Rain and player reviews" exhibitions. Everything a TV review needs is already decided there, so the whole show can be built on them without changing one result.
- **Ordinary matches and careers have no umpire's mistakes.** The recorded result is the truth. They can have named umpires and proper signals now. Real reviews need a new match version.
- **That version should be `LC_T20_MATCH_V6`,** built on top of the V5 being made for unusual moments. It should not share V5.
- **Today's review numbers must not be copied into ordinary matches.** In a check for this paper they raised leg-before wickets by 43% in T20 and to two and a half times as many in one-day matches (section 1).
- The order is: umpires and signals, the TV review, then V6. The first two do not wait for V5.

## 1. What exists today

### The review exhibitions

| Question | Answer | Where |
| --- | --- | --- |
| Which matches? | T20 and one-day exhibitions on the `#rain` screen, under `LC_T20_DRS_01` and `LC_ODI_DRS_01`. The rain engine plays them, not the `LC_T20_MATCH_V1` or V4 engine | `packages/contracts/src/reviews.ts:16` and `:17`, `packages/simulation/src/rain-match.ts:605` |
| How many reviews? | Two unsuccessful ones a side in each innings. An umpire's call is not lost | `reviews.ts:19`, `rain-match.ts:650` to `:665` |
| What can be reviewed? | Leg before, and caught behind. Never on a no-ball, wide or free hit. Run outs and stumpings are always right | `packages/simulation/src/umpire-reviews.ts:70` |
| How is a mistake made? | The ball generator decides the truth. A separate layer then draws the umpire's decision from its own address in the random stream, so no other draw moves | `umpire-reviews.ts:39` and `:86` |
| What does the player see? | A sentence with the decision, a sentence saying how sure their players feel, and two buttons. No countdown, picture or named umpire | `apps/web/src/rain/RainApp.tsx:233` |
| What is held back? | The answer never reaches the page before the decision. If nobody reviews, it is never told | `rain-match.ts:144` and `:644` |
| How does the computer decide? | It reviews whenever its players feel sure, whatever the score or the reviews left | `rain-match.ts:802` |

### What a match records about an appeal

| Appeal | Ordinary matches (T20 V1 and V4, one-day, five-day) | Review exhibitions |
| --- | --- | --- |
| Leg before | Given out: the wicket. Not out: nothing. A ball that hits the pad and brings no run is recorded exactly like one that misses everything | The truth, the umpire's call and three readings (pitching, impact, wickets) |
| Caught | The catch and the fielder, or a drop | Thin edges to the keeper also have a truth and an umpire's call |
| Stumped, run out | The wicket, and the end for a run out. A near miss is not recorded | The same |

So a truth separate from the umpire's call exists only in the review exhibitions. In ordinary matches the generator does know that the ball hit the pad (`packages/simulation/src/generator.ts:553`), but only a fingerprint of its working is stored (`packages/simulation/src/t20-match.ts:369`).

### Ball tracking

- **Recorded in every match:** the length. **Also in V4 matches:** the kind of ball, whether it moved in the air or off the pitch, which way, and its speed (`packages/contracts/src/ball-record.ts`).
- **Recorded only in review exhibitions:** the three readings, each one IN, UMPIRE'S CALL or OUT.
- **Recorded nowhere:** where the ball pitched, where it hit the pad, where it would have passed the stumps, how high it was, the edge sound, or how far a batter was from the crease. Any picture of those is drawn, not measured. The present ball picture already says so in its code (`apps/web/src/stadium/flight.ts:7`).

### Pictures, voices and careers

- **Scenes.** The director plays a list of timed shots, and any frame can be drawn alone (`apps/web/src/scenes/director.ts`). `people.ts` draws faces, arms and hands. A leg-before replay already has an umpire raising a finger (`replay.ts:226`), shown for one in five (`moments.ts:10`). The umpire is a nameless grey-haired figure in a sunhat, made afresh each time (`casting.ts:71`).
- **The ground picture** has two small umpires who signal four, six, out, wide and no-ball from the recorded result (`apps/web/src/stadium/scene.ts:149`).
- **Dot and Barney** play recorded clips. Every line needs a recording, and a test fails if one is missing. Names and scores cannot be spoken ([SPOKEN_COMMENTARY](SPOKEN_COMMENTARY.md)).
- **Careers.** A season stores the name of its probability model (`packages/contracts/src/player-lifecycle.ts:286`), and the model decides the match version (`t20-match.ts:101`). Careers use `calibrated-t20-03` on V1. Only new single T20 matches use `calibrated-t20-05` on V4 ([ADR 051](../../decisions/ADR-051-T20-05-SPEED-AND-BALL-CHOICE.md)).

### Three things to know before reusing the review layer

The first is measured: computer captains on both sides, the same seeds with reviews on and off, rain on in both.

| Each match | T20, 200 matches, `calibrated-t20-03` | One-day, 60 matches, `calibrated-odi-01` |
| --- | --- | --- |
| Leg-before wickets, reviews off and on | 0.78 and 1.11 (up 43%) | 0.90 and 2.27 (up 152%) |
| All wickets, off and on | 7.58 and 7.85 | 10.47 and 11.88 |
| Close appeals | 4.3 | 10.4 |
| Reviews taken | 1.2 | 2.7 |
| Decisions overturned | 0.21 (one in five matches) | 0.30 |

1. **It adds wickets.** Of balls that hit the pad and were not out, 15% become an umpire's call and half of those are given out (`umpire-reviews.ts:41` and `:102`). There are many more such balls than true leg-before wickets.
2. **It can contradict itself.** It does not look at the length, so it can say a full toss "pitched outside leg". Tried directly on full tosses, it did.
3. **It keeps runs it should not.** If a batter is wrongly given out and wins the review, any leg byes from the ball still count (`umpire-reviews.ts:143`). Under the ICC conditions the ball is dead once it is given out, and those runs do not count ([source](#sources), 3.7.1).

The old rule sets stay as they are, because saved matches depend on them. V6 must put all three right.

## 2. What the player sees

The real order and signals come from the ICC conditions for the 2026 men's T20 World Cup ([sources](#sources)). The show lasts about 20 seconds besides the choice itself, and Skip works at any time except during the choice.

1. **The appeal** (2 seconds). Bowler and keeper go up. The camera cuts to the umpire, by name: "Perpetua Sprockett, bowler's end". Their quirk shows here.
2. **The decision** (2 seconds). A raised finger, or a shake of the head and "Not out", in that umpire's own style.
3. **The choice.** The picture holds. A panel says: "Given OUT, leg before. Your batter is sure it was not. Reviews left: 2." The buttons are **Review** and **Accept**.
   - A 15-second ring runs down, and the umpire says "Five seconds" after ten. Those are the real times (3.2.2). Running out means Accept.
   - Keys: `1` reviews and `2` accepts, as the match's other choices use numbers. Space and Enter do nothing until a button has focus, so a player tapping Space for the next ball cannot answer by accident.
   - No replay is offered before the choice. Real big screens may not show one either (3.2.4).
   - When it is the computer's choice, its captain or batter is seen thinking, then makes the T sign or walks away.
4. **Upstairs** (1.5 seconds). The umpire draws a TV screen in the air. Cut to the third umpire in the booth, with a mug.
5. **No-ball check** (1.5 seconds). The front foot and the line. "Fair delivery." This is always true, because only fair balls can be reviewed.
6. **Edge trace** (3 seconds). The ball passes the bat over a sound line: flat, or one spike. An edge ends a leg-before review. For a catch, this decides it.
7. **Ball tracking** (5 seconds, leg before only). The path draws itself and three lights come on, one at a time: **Pitching, Impact, Wickets**. The crowd goes quiet before the last.
8. **The verdict** (2 seconds). "Stay with your on-field decision", or "You will need to change your decision".
9. **The signal.** If it is reversed, the umpire touches both shoulders with opposite hands, which is the real "revoke last signal", then gives the new decision. An umpire's call gets its own card: "Umpire's call. The review is kept."

**Run outs and stumpings** go upstairs without costing a review. They are always right, so this is only theatre: the freeze at the crease, a red light, OUT.

**For everybody**

| Setting | What happens |
| --- | --- |
| Reduced motion | One still picture for each step, with a Next button. The same facts in the same order |
| Screen reader | The choice is a dialog with a heading, and time is announced at 15 and 5 seconds. Steps are read one at a time. Today's scene player lists every shot's words as soon as it loads (`ScenePlayer.tsx:109`), which would give away the verdict, so this scene needs its own way |
| Slower players | A "Take your time" setting removes the countdown. Web accessibility guidance says a time limit should be possible to turn off, adjust or extend ([sources](#sources)) |
| Phone | Full screen, as replays are now. Buttons across the bottom, within thumb reach. The three lights stack beside the path |
| Filmed scenes off, or "Celebrations only" | The choice still appears, because it counts. The review is three lines of text and a verdict |
| Hidden tab | The countdown waits |

The score behind the scene, the commentary and the sounds must hold back until the verdict.

## 3. The umpires

Ten invented people, five women and five men. Two stand and a third sits upstairs. They are chosen from the match's own name, so the same match always has the same three.

| Umpire | Look | Signal | Quirk | Lines |
| --- | --- | --- | --- | --- |
| **Bettina Quillfeather**, 61 | Silver bob, glasses on a red cord | Raises the finger as if ordering more tea | Does the crossword between overs | "Three letters, ends in T. Off you go." / "Not out. Also seven across." |
| **Horace Applequist**, 58 | Tall, moustache, four jumpers round his waist | Must first find a free hand | His pockets hold everything | "That's out. Hold my sandwich." / "Not out. Is this your glove?" |
| **Nalini Brindlecombe**, 44 | Dark ringlets, wide hat, yellow boots | A conductor's flick | Hums while she thinks. The tune tells you nothing | "Out, in B flat." / "Not out. From the top, please." |
| **Tavita Marrowfield**, 39 | Broad, bearded, very soft voice | Hand on heart, then the finger | Hates giving bad news | "I'm so sorry. You're ever so out." / "Not out! Oh, I am pleased." |
| **Osric Pockleby**, 67 | Round, sunburnt nose, hat too big | Checks the sky, then points at it | Forecasts the weather, always wrongly | "Out. And it'll snow by tea." / "Not out. Bring a coat." |
| **Perpetua Sprockett**, 52 | Cropped hair, six clickers on her belt | Perfectly upright. She checks | Measures things | "Missing by one biscuit. I measured the biscuit." / "Out. Ninety degrees exactly." |
| **Magnus Featherwick**, 35 | Tied-back hair, spotless whites | A full turn, a pause, the finger | Believes the crowd came for him | "The finger has spoken." / "Not out! Hold your applause." |
| **Hyacinth Dapplegate**, 70 | White bun, whistle, sensible shoes | A teacher's point to the door | Taught half the players and marks their work | "Out. See me afterwards." / "Not out. Good footwork. Seven out of ten." |
| **Cornelius Wigglesby**, 49 | Round afro, bow tie | Pats the bails, then decides | Has named the bails Gerald and Maureen | "Gerald is unharmed. Not out." / "Out. Maureen saw everything." |
| **Dulcie Overwater**, 46 | Freckles, long plait, enormous sunglasses | Starts it, thinks, finishes it | Never quite ends a sentence | "That's... yes. Off you..." / "Not out, because the ball was... well." |

- The jokes are about habits, never about where anyone comes from, their body or how they speak.
- The umpires' lines are captions at first. Dot and Barney react aloud with about 40 new recorded lines that name nobody. At today's average clip size that is roughly 0.3 MB.
- A web search for the names found no cricket umpire. That is weak evidence, so each name is checked again before building. [Unverified]

## 4. Two layers, kept apart

### Layer A: pictures only, no result changes

| Match | What can be shown | What must not be |
| --- | --- | --- |
| Every match | Named umpires, their styles on recorded signals, a bigger finish for a leg-before wicket, a third umpire for recorded run outs and stumpings | A "not out" to an appeal nobody recorded. A review. A mistake |
| Every match, after recorded leg byes | The umpire's leg-bye signal, since the ball certainly hit the pad | Tracking |
| Review exhibitions | All of section 2, with the player's real choice | How accurate each umpire is: those matches have one accuracy for everyone |

No seed, save, command or engine is touched. The choice of umpires uses the match's name and none of its random numbers, as the streaker does.

### Layer B: umpires who can be wrong, in a new match version

**How a mistake is decided**

1. The generator bowls the ball exactly as now. Its answer is **the truth**.
2. A new module decides whether it was a close appeal and places the ball: where it pitched, hit and would have gone, in whole millimetres. The places must fit the truth, the recorded length and the way the ball moved. The three readings are worked out from those places.
3. It draws the umpire's decision, using that umpire's accuracy.
4. It draws how sure the batter or bowler feels.
5. The side it went against may review. The places decide the answer.

Steps 2 to 4 use the game's existing random service at new addresses of their own, as today's layer does. The generator, its list of draws, the tables, the scoring kernel and the random stream are not edited. The same match always has the same mistakes, and closing the game at the prompt cannot change the answer. The umpire is never told which club is the player's.

**Fair on average.** Wrong "out" and wrong "not out" decisions must balance, so that umpires add drama and not wickets. The umpire's calls must balance too. An example from the T20 check: if 30% of true leg-before wickets only clip the stumps, that is 0.23 a match. About 6.3 balls a match hit the pad and are not out (worked out from the appeals counted), so only 3.7% of those should clip, not today's 15%. One-day matches need about 1.5%. The final numbers are set by measuring V6.

**How often.** Recommended: about one decision overturned every two T20 matches, against one in five in today's exhibitions. That needs roughly 14 clear mistakes in every 100 close appeals before reviews, and players who sense a wrong decision a little more often (85%, now 70%). These are starting numbers for the trial. Real umpires are probably better than this. [Unverified]

**Umpires differ.** Clear mistakes in 100 close appeals: Perpetua 10, Bettina 11, Hyacinth 12, Nalini 13, Tavita 14, Dulcie 14, Cornelius 15, Horace 16, Magnus 17, Osric 18. The average is 14. A form card before the match says it in words ("Sharp. Trust her." or "Bold. Keep a review handy."), and the computer reads the same card. The match's set-up stores the three umpires and their numbers, so later changes never alter an old match.

**Reviews in each innings**

| Format | Unsuccessful reviews a side | Checked? |
| --- | --- | --- |
| T20 | 2 | Yes, in the ICC conditions (3.6.1) |
| One-day | 2 | Only in secondary sources |
| Five-day | 3 | Only in secondary sources |
| Super over | None at first. The ICC allows 1 | Yes, in the ICC conditions |

An umpire's call keeps the review (3.6.4). For an umpire's call the original decision stands, whichever way it was. An overturned "out" counts no runs, and an overturned "not out" wipes any runs (3.7).

**How the computer decides.** It is handed a small public note and nothing else: the kind of appeal, the decision, how sure its own players feel, reviews left, overs left, who is batting, the score and the umpire's form card. The player sees the same things. It guards its last review early on and spends it freely near the end. It uses no random draw. The hidden answer is not in the note, and a test proves that changing the answer never changes the choice.

**Run outs and stumpings stay right,** because they go to the third umpire anyway. That leaves fewer mistakes to balance.

**What is recorded.** One event for the appeal and decision, then one for the review or the refusal with the places and readings, then the usual ball events. A match waiting for an answer is saved without it: the answer is worked out again from the seed when the choice is made.

### V6, or share V5?

**A separate V6.** The V5 work was read in `/home/user/lcxxvi-consequences` at `d98e7d3` and not touched. It has the version names, the set-up with its one new `moment` entry, the draw and its tests. No engine code uses it yet. Sharing looks tempting, but:

- V5 has a narrow, approved job: one event, fixed before the first ball. Reviews add a new command, a new pause in play and a computer decision. V5 says its commands are the same as V1's.
- The balance of each must be measured alone. Together, nobody could say which one moved the results.
- V5 would wait for the umpires, or be reopened after matches had been saved with it, which is not allowed.

V6 is V5 plus reviews, so it starts after V5 merges. The V5 builders need change nothing.

| Match | New match version | Set-up | Export |
| --- | --- | --- | --- |
| T20 | `LC_T20_MATCH_V6` | `LC_T20_SETUP_V6`: V5's, plus the umpires | `LC_ARCHIVE_V19` |
| One-day | `LC_ODI_MATCH_V3` | `LC_ODI_SETUP_V4` | `LC_ARCHIVE_V20` |
| Five-day | `LC_RED5_MATCH_V3` | `LC_RED5_SETUP_V3` | `LC_ARCHIVE_V21` |
| Careers | T20 V6 | As T20 | World state V28, and a new season state that names the match version |

These numbers assume that the unusual moments take the ones [their paper](UNUSUAL_MOMENTS_CONSEQUENCES.md) reserves. Check again on the day. T20 also needs its own command list, so that older matches still refuse a review. Careers have a step before this one: they do not yet play `calibrated-t20-05`, the only model V4 and V5 play.

## 5. Keeping the picture honest

1. **The verdict comes first and the picture follows.** The scene is given the recorded readings and draws a path that fits them. It never works out a verdict.
2. **In review exhibitions** only the readings are recorded. The path is placed inside the right band by a fixed rule, and the screen says: "Drawn to match the verdict. The exact spot is not recorded." No distances, speeds or percentages are shown.
3. **In V6** the places are part of the record, and the picture uses those numbers. The label is "Simulated tracking, recorded with this match".
4. **The edge trace** has two shapes only. A spike means the record says edge. A flat line means it says no edge. It never hints.
5. **A full toss** shows no pitching point. If an old exhibition says one "pitched outside leg", the recorded words are shown and the path is left out.
6. **In ordinary matches** there is no tracking screen at all.
7. **A test holds it.** For every combination of readings, the drawn ball is measured against the stumps and must land in the recorded band.

## 6. Order of work

Each piece can merge alone. Sizes are estimates, and new file names are suggestions. For comparison, `replay.ts` is 29 KB of source and the replay player's limit is 19.2 KB as downloaded. Any raised limit comes to the owner first.

| | Piece | Size | Likely new and changed files | Changes results? |
| --- | --- | --- | --- | --- |
| 1 | **The ten umpires.** Looks, styles, captions, names on screen, and signals in replays and on the ground picture | Medium | `umpires.ts` 10 KB, small edits to `casting.ts`, `replay.ts` and `stadium/scene.ts` | No |
| 2 | **The TV review** in the review exhibitions: prompt, countdown, booth, trace, tracking, verdict | Large | `third-umpire.ts` 28 KB, `ReviewPrompt.tsx` 7 KB, `RainApp.tsx`. About 22 KB downloaded, only when needed | No |
| 3 | **Upstairs for run outs and stumpings** in every match, and Dot and Barney's lines | Small | 5 KB, and about 0.3 MB of sound | No |
| 4 | **V6 on paper and in contracts:** decision record, schemas, umpire numbers and pass marks, before any trial | Small | ADR, `t20-review.ts` 6 KB | No |
| 5 | **The V6 engine and the computer's review captain,** with the trial. No screen starts one yet | Large | `umpires-v2.ts` 12 KB, `review-captain.ts` 5 KB, `t20-match.ts` | Only in V6 |
| 6 | **V6 in new single T20 matches,** using the screens from piece 2, with export and reload | Medium | Match worker, protocol, archive | New matches only |
| 7 | **Careers,** from the start of a season | Large | World and season state, career service | New seasons only |
| 8 | **One-day, then five-day** | Large | Their engines | New matches only |

Pieces 1 to 3 can start now. Pieces 4 to 8 wait for V5.

**Tests**

- Layer A: a match gives the same final fingerprint with scenes on, off and skipped. The page never holds the verdict before the choice. Keyboard only, phone, reduced motion and screen reader paths. The countdown's end, pause and off switch.
- V6: the same match replays exactly. Closing at the prompt and reopening gives the same answer. Every older version's saved examples replay byte for byte. The delivery inspector, which checks a recorded ball against the generator (`packages/simulation/src/delivery-inspector.ts`), learns that an umpire may have changed it.

**Pass marks, set now.** Paired V5 and V6 matches with the same seeds: 10,000 T20 matches for piece 5. At the speed of the check above that is about an hour and a half on a quiet machine.

| Measure | Must be |
| --- | --- |
| Leg-before wickets a match | Within 5% of V5 |
| All wickets a match | Within 2% of V5 |
| Runs a match | Within 1% of V5 |
| Wrong "out" against wrong "not out", before reviews | Within 10% of each other |
| Decisions overturned a match | 0.35 to 0.65 if the owner picks B in question 2 |
| Reviews taken a match | 1.0 to 2.5 |
| Mistakes against the home and away sides, and against the player's and computer's sides | No difference beyond chance (95% range includes zero) |
| Each umpire's measured mistakes | Within 2 in 100 of their number |
| Computer's reviews when the hidden answer is swapped | Identical |
| The review scene at phone size in the browser test, with the machine named | 30 frames a second or better |

A missed mark goes to the owner. The mark is not moved.

## 7. Questions for the owner

1. **Shall the TV review go first into the "Rain and player reviews" matches, where it changes no result?** Recommended: yes. You would see it soonest.
2. **How often should a review overturn the umpire?** A: once in five T20 matches, as now. B: once every two matches. C: once every match. Recommended: B. Often enough to matter, rare enough to be a thrill.
3. **After that, shall ordinary new T20 matches have umpires who can be wrong, as a separate new match version after the unusual moments?** Recommended: yes. Old matches stay as they are.
4. **Shall some umpires be better than others, with a form card you can read before the match?** Recommended: yes. It gives you a reason to care who is standing.
5. **If nobody reviews, shall the TV show afterwards that the umpire was wrong?** Recommended: yes, in the new version. It hurts, and that is the fun of it.
6. **When you play several overs at once, when should the game stop and ask you about a review?** A: every time. B: only when your players feel sure. C: never, the computer decides for you. Recommended: B.
7. **Are the ten umpires in section 3 right, names and quirks included?** Recommended: yes. Or name any you want changed.
8. **Once single matches pass their checks, shall careers have reviews too, starting with a new season?** Recommended: yes.

## Sources

Opened on 28 December 2026.

- [ICC Men's T20 World Cup 2026 playing conditions](https://images.icc-cricket.com/image/upload/prd/yyt7m8uh9c1uehrbvuwb.pdf). Read directly. Clause 2.13 (signals); clause 36 (leg before); appendix D, 3.2 (15 seconds, the prompt at ten, no replays first), 3.3 and 3.4 (no-ball, then bat, then pitching, impact and wickets), 3.5 (signals after a review), 3.6 (two unsuccessful reviews, umpire's call kept) and 3.7 (dead ball); the super over appendix, item 12 (one review).
- An [older ICC page for T20 internationals](https://www.icc-cricket.com/news/mens-t20i-match-appendix-d-decision-review-system-drs-and-third-umpire-protocol-3-player-review) says one unsuccessful review. The 2026 document is used here.
- [Decision Review System, Wikipedia](https://en.wikipedia.org/wiki/Decision_Review_System): two in one-day internationals and three in Tests. A secondary source. The ICC documents for those formats were not opened. It also gives 26% of reviews overturned between 2009 and 2017, which is older than today's rules.
- [Timing Adjustable, W3C](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html): time limits.

**How the numbers in section 1 were made.** A throwaway script played `runAutopilotRainMatch` on the compiled code of revision `19e6fac`, seeds `ump-0` onwards, with varied pairs of the eight fictional clubs. It is not in the repository, so the numbers are a guide and not a stored result. V4 and V5 matches were not measured.
