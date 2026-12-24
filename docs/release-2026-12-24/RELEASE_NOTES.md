# Lord Cricket XXVI, alpha of 24 December 2026

An offline cricket management game for your computer. **This is an unfinished alpha. Automated tests check it, but nobody has playtested it yet, so expect rough edges and please tell us about them.**

The clubs, players, grounds and results are fictional. The one exception is an optional set of altered Australian domestic names, which you can choose when you start a three-tier career.

## What is new since the November alpha

- **A three-tier career.** 24 clubs in three tiers, with promotion and relegation, simulated internationals and call-ups, club cash, scouting that shows other clubs' players as ranges, a live auction and contract renewals.
- **People.** Player morale, personality traits, friendships and rivalries, a club captain, and press conferences after your matches.
- **Weather and pitches.** Pitch reports, a match-day forecast, and about 5% of three-tier club matches washed out.
- **Player Editor.** Change players for exhibitions and new careers.
- **Calibrated match models.** New T20 and one-day matches use models fitted to ball by ball records of real men's internationals. They still miss many of their accuracy targets, and those results are published in the repository.
- **Safer saves.** Back up and restore every save in one file, and recover a damaged three-tier career.
- **Its own Windows window,** with an optional installer.
- **Fixed:** a match with player reviews could stop for good after a run-out.

## How to play

Download `lord-cricket-xxvi-windows-a0c2e00.zip` and extract the whole folder first.

- **Windows 10 or 11:** double-click `LordCricketXXVI.exe`. It is not signed, so Windows may warn you: choose "More info", then "Run anyway". If your PC blocks it, use `Play-Lord-Cricket.bat`.
- **Mac or Linux:** run `bash start-game.sh` (needs Node.js 18 or later, or Python 3).

For a quick start, choose **Guided first match**. For the main game, choose **Career**, then **Three-tier world**. `HOW-TO-PLAY.md` in the folder explains the rest.

**If you played the November alpha,** back up your saves first (export each one as an `.lcxxvi` file). The new window keeps its own saves, so careers from the browser do not move across by themselves; the guide explains how to bring them. Older versions of the game cannot open saves made by this one.

## Known limits

- No human playtest, screen-reader walkthrough or check on a range of real PCs has been done. Testing is automated, on Linux and Windows with Chromium and Firefox. It has not been run on macOS or in Safari.
- In the three-tier career you choose your eleven, but cannot yet set the batting order, keeper or captain before a match. You choose your openers during the match, and can turn off routine picks to choose every batter.
- Existing three-tier careers play on without wash-outs unless you add them at the start of a season. That cannot be undone.
- The `VERSION.txt` file in the zip calls this an unreleased build, and says career weather affects five-day matches only. Both lines are out of date.
- Rain-shortened matches and player reviews are for exhibitions only.

Built from commit `a0c2e007f0d5aa1fe832bd982698c1385c21f52b`. SHA-256 of the zip: `df26645607b1c4e9cecf0924af3bf1fad6ba928c63d6cab3ed10dd6fbc3dd67c`.
