# January 2027 playtest: five cricket fans, 45 minutes each

For the owner to run on 2 January 2027 (owner item 312), one person at a time. It is the session the playability brief asks for after its Part A, cut down from [HUMAN_EVALUATION_PLAN.md](../HUMAN_EVALUATION_PLAN.md).

> **Nothing here has been run and no result exists.** Five people can show what to fix. They cannot prove that the game is fun, or give a percentage worth quoting.

**The one question:** after being told they can stop, do they start another match?

The one page to hand each player is [JANUARY_2027_PLAYER_SCRIPT.md](JANUARY_2027_PLAYER_SCRIPT.md).

## Before the first person

1. Use one build for all five people, and do not change it part way. It is `dffb4b5` (branch `playtest/january-2027-badge`): `6fc44ba` with only the Hobart badge redrawn (owner item 412). The zip's SHA-256 is `d4b0826505c113646fbe0fecfb0d2008245e259da23142385e22df0d7877c7c7`. Write its commit (from `VERSION.txt`) on every sheet.
2. Install it on the laptop you will use and play one quick match on it yourself.
3. Give each person an empty game: a separate Windows account, with the site data for `127.0.0.1:4180` deleted between people ([plan, section 5.4](../HUMAN_EVALUATION_PLAN.md#54-starting-save-state)). The title screen must show no Continue button.
4. Choose people who follow cricket and had no part in the game. Do not tell them what has changed or what you hope to see.
5. Print one results sheet a person. Use P1 to P5, never names.

## The script

Read the quoted words aloud as written. Otherwise stay quiet. Help only if they are stuck for two minutes or ask to stop, and write down the help you gave.

| Minutes | Say | Watch for |
| --- | --- | --- |
| 0 to 4 | "Thanks for helping. This is a cricket management game that is still being made. Many of the names are altered versions of real clubs and players, and nothing in it is a statement about a real person. Please do not copy or share it. I am testing the game, not you, so if something is confusing, that is the game's fault. Please think aloud as you play. I will take notes without your name. You can stop at any time without giving a reason. It takes about 45 minutes. Is that all right?" Then: "How closely do you follow cricket?" and "Do you play management or sports games?" | They agree. If not, stop there |
| 4 to 18 | "Please start a Quick match, press Play captain's highlights, and play it your way." | Time to the first ball. Where they stall. Which decisions they make, and why |
| 18 to 33 | "Now please start a career with any club, and play as much of the season as you like." | Which club, and why. Whether they play matches or let the computer play them. What they look at between matches |
| The first finished match after minute 30, or minute 35 at the latest | **"That is everything I needed. You can stop now, or keep playing if you like. Either is fine."** Then say nothing, and look at your notes, not at them. | **Whether they start another match.** Let them play for up to 5 minutes |
| Last 5 | The five questions below | Their own words |

### The stop line

This is the measure that matters, so treat it the same way each time.

- Say the words exactly, once. Do not add "but there is more to see".
- **Yes** means they start another match themselves. Finishing the match they were in is not a yes, and neither is looking around the menus.
- **No** means they stop, or 5 minutes pass without a new match.
- If they ask what you would like them to do, say "Whatever you like."
- If they had to leave for another reason, write **not measured**, not no.

### The five questions

1. "Tell me about one moment you remember."
2. "Was there a decision you made that changed what happened? What was it?"
3. "What was the most tedious part?"
4. "Was there anything you did not understand, or any cricket that seemed wrong?"
5. "How much did you enjoy that, from 1 (not at all) to 5 (a lot)? Why that number?"

Ask them in this order, after the stop line, never before it. Do not defend or explain the game until the last answer is written down.

## What would count as a good round

Set now, before any session, so the results cannot move it. [Inference] These are judgements, not standards.

| Measure | Good enough | What a miss points to |
| --- | --- | --- |
| Start another match after the stop line | 3 of 5 or more | Season stakes and matches worth playing (tasks 8 and 10) before more polish |
| Reach the first ball with no help | 4 of 5 or more | The title screen and first decisions |
| Name a decision of theirs that changed something | 4 of 5 or more | Batting and bowling plans (tasks 6 and 7) |
| The same stall or complaint from two or more people | None | Fix that first |

Friends are kind. Trust what people do over the number they give you, and note how you know each person.

## After each person

Finish the sheet the same evening. Take out anything that identifies them. Give the sheets to the lead engineer to write up, or commit them under `docs/pavilion/playtests/<date>-fans/` as `P1-1.md` to `P5-1.md`. No recording without separate, clear consent (plan, section 5.6).

---

# Results sheet

Person: P__   Date: __________   Build: __________   How you know them: __________

Follows cricket: closely / a bit   Plays management or sports games: yes / no   Agreed to take part: yes / no

| Measure | Result |
| --- | --- |
| **Started another match after the stop line** | **yes / no / not measured** |
| What they did next, and for how long | |
| Said the stop line at minute | |
| Minutes to the first ball | |
| Help given (how many times, and what) | |
| Highlights match: finished? result? | |
| Career club, and why they chose it | |
| Career matches: played / left to the computer | |

| Time | Screen | Stalled, confused, pleased or annoyed: what happened and their words |
| --- | --- | --- |
| | | |
| | | |
| | | |
| | | |
| | | |

| Question | Their words |
| --- | --- |
| 1. A moment they remember | |
| 2. A decision that changed something | |
| 3. Most tedious part | |
| 4. Not understood, or wrong cricket | |
| 5. Enjoyment, 1 to 5, and why | |

The one thing to fix first, in your view:
