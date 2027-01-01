# How to play Lord Penwright KC Cricket 2027

The game was called Lord Cricket XXVI until December 2026. It is the same game, and it finds the saves you already have.

A guide for testing the latest build on a laptop. The clubs, players, grounds and results are fictional: eight clubs in the main world, 24 in the three-tier world. The one exception is the names of a new three-tier career: a tick box, on at first, gives it altered names of real Australian and Indian Premier League clubs and players, and six star players. Untick it for invented names. The game makes no claim to match real cricket.

**Match engines.** A new T20 exhibition with the world's clubs (Quick match, Guided first match or a custom T20 match) uses **calibrated 2026, fifth version** (`calibrated-t20-05`): the fourth version with bowling speeds, stamina and bowlers who choose each ball. Its speeds and its swing, seam and spin are design choices, not measured from real cricket. A new match of this kind also has **umpires who can be wrong and player reviews** (match engine `LC_T20_MATCH_V6`); how often each umpire is wrong is a design choice too. The fourth version (`calibrated-t20-04`), which matches started before it keep, is calibrated 2026 with fields set for the batter on strike, a line choice that matters (off stump brings more edges, bowled and lbw chances, and more fours; leg stump more pad and aerial contact and fewer fours) and batters who get used to a yorker or bouncer repeated in a spell. It does not pass every calibration check either: its one holdout check failed, and that result and every miss are published. Each version's likely total and win chance are measured on it; their post-match notes are not yet, and say they were measured on another engine. A new T20 exhibition with an imported roster, all six T20 scenario challenges, every **new management career**, every **new T20 tournament, tour or auctioned tournament** and every **new T20 rain or player-review exhibition** use **calibrated 2026** (`calibrated-t20-03`), a model calibrated against real men's T20 international ball by ball records that does not pass every calibration check. In a new career every T20 fixture of every season is played on it, and in a new T20 tournament every match is: the matches you play and the ones the computer plays. Everything else uses the synthetic alpha (`synthetic-alpha-01`): careers, tournaments, rain or review matches and imported-roster matches started before this change (for ever, including their later seasons and remaining fixtures), a career copied from a finished single season, one-day matches, one-day tournaments and one-day scenario attempts started before the calibrated one-day model, five-day matches (with or without an imported roster), and every match saved before this change. A new **one-day exhibition** (with the world's clubs or an imported roster), all four **one-day scenario challenges**, every **new one-day rain or player-review exhibition**, and every match of a new **one-day tournament, tour or auctioned tournament**, use **calibrated one-day 2026** (`calibrated-odi-01`), calibrated against real men's ODI ball by ball records; its one holdout check failed and the result is published, so it too does not pass every calibration check. A match, a career and a tournament keep the engine they started with, super overs included. The exhibition set-up screen, the scenario cards, a career's Settings screen, each tournament's page and the Rain and player reviews screen say in plain words which engine is used. **About and support**, linked beside each of those lines and on the title screen, gives its full name and what its checks found, and holds the technical detail of the screen you came from: save formats, check codes and the diagnostic file to send with a problem.

## Start the game

1. Download `lord-penwright-kc-cricket-2027-game-<commit>.zip` and **extract the whole folder** (do not run it from inside the zip preview).
2. **Windows 10 or 11:** double-click `Play-Lord-Penwright-KC-Cricket.bat`. Nothing needs installing: it uses Node.js or Python if you have them, or builds a small launcher (`LordPenwrightKCCricket2027.exe`) with Windows' own .NET compiler. The launcher is unsigned, so Windows SmartScreen may ask you to confirm ("More info", then "Run anyway").
3. **Mac or Linux:** open a terminal in the folder and run `bash start-game.sh` (needs Node.js 18 or later, or Python 3).
4. The game opens on its title screen at **http://127.0.0.1:4180/#title** in its own window. To stop it on Windows, double-click `Stop-Lord-Penwright-KC-Cricket.bat`, or right-click the tray icon and choose Quit Server.

**If the game window does not open,** the game is usually already running: open **http://127.0.0.1:4180/** in Edge or Chrome yourself. (Builds before 20 November 2026 could stop with "Start-Process : The system cannot find the file specified" on a laptop with one Edge install; that is fixed.)

Saves live in that browser, tied to that address. Clearing browser data deletes them, so keep a backup: **Settings, Save safety, Back up all saves** puts every save in one file, and **Restore from a backup** brings them back one at a time. A single career can also be exported as an `.lcxxvi` file.

### The game's own window (Windows, the `windows-game` zip)

The zip built by the Windows CI (`lord-penwright-kc-cricket-2027-windows-<commit>.zip`) has **LordPenwrightKCCricket2027.exe** with the files it needs beside it. Double-click it (or use the shortcut the installer makes) and the game opens in **its own window** at `http://localhost:4181`, keeping its saves in **`%LOCALAPPDATA%\LordCricketXXVI`** instead of in Edge, so clearing Edge's browsing data no longer deletes them. It needs the free Microsoft Edge WebView2 Runtime, already on Windows 11 and most Windows 10 PCs; without it the program opens the game in Edge on `http://127.0.0.1:4180` as before. It is unsigned, so SmartScreen may ask you to confirm, and it never updates itself: a newer zip and the installer update it.

If Windows' **Smart App Control** is on (Windows Security, App and browser control), it blocks unsigned programs such as `LordPenwrightKCCricket2027.exe` and offers no exception for one program. `Play-Lord-Penwright-KC-Cricket.bat` still works then if Node.js or Python is installed, because it starts no unsigned program; it uses the browser and its saves.

**Your careers do not move by themselves.** The first time the window opens, a notice at the top explains this. To bring careers across: press **Open the old game in Edge** (or start `Play-Lord-Penwright-KC-Cricket.bat`), go to **Settings, Save safety** and press **Back up all saves**; then in the window press **Restore from a backup...** and pick that file. Nothing is deleted from Edge. Press **Hide this message** when you are done. `Play-Lord-Penwright-KC-Cricket.bat` and the other old launch paths still work and still use the browser and its saves.

### Installing it like a normal program (optional, Windows)

Double-click **Install-Lord-Penwright-KC-Cricket.bat** in the unzipped folder. It copies the game to your user folder (`%LOCALAPPDATA%\Programs\LordCricketXXVI`), adds **Start menu** and **desktop** shortcuts with the game's icon, and lists it under **Settings > Apps**, where you can uninstall it. No administrator rights are needed. Run it again from a newer zip to update; that never touches your saves. This works over a copy installed under the old name too: the old program, shortcuts and Apps entry are replaced, and the two folders keep the old name so that your saves stay found. A taskbar pin of the old game has to be pinned again. Uninstalling asks first and keeps your saves (the window's in `%LOCALAPPDATA%\LordCricketXXVI`, and any in your browser) unless you tick **Also delete my saves**; saves in a browser stay there either way. The installer is not signed (the owner chose to keep everything free), so Windows may ask you to confirm the first time.

## Where everything is

The game opens on the **title screen**, at **http://127.0.0.1:4180/#title** or at the plain address with no `#title`:

- **Continue** appears once you have something to go back to: it resumes the match or career you played most recently (an unfinished match, or the eight-team or three-tier career you last had open). If you left your careers with Choose career, it opens the list of saved careers instead.
- **Quick match** starts a T20 straight away with the suggested XIs. Quick match, Guided first match and Custom match always start a new match: an unfinished one is kept in **Saved games** in the match's Saves tab (Load it there), and Continue resumes it until you start another.
- **Guided first match** is the same match with a coach above the decisions explaining each one (toss, bat or bowl, batters, bowlers, playing on). Press **End the guide** when you no longer need it.
- The cards below lead to **Career**, **Tournaments**, **Scenarios**, **Rain and reviews**, **Player editor**, **World editor** and **Custom match** (pick the format, ground and both XIs; a custom match starts with you deciding for both teams, and Computer captain in the match's Settings tab hands a side to the computer).
- **Settings**, beside the Sound switch, opens the display, match and sound settings: the career's own Settings screen when a career is open, otherwise the same settings on their own page.

**Career** opens **Start a Career**, the club selection screen (`#career`). Pick a club to start a career; the buttons at the top lead to exhibitions, scenarios, tournaments, rain matches and back to the title screen. Inside a career, the club row is Clubhouse, Squad, Office, Season (Fixtures, Statistics, Stories) and Settings; the row below, "Away from the club", leads to Exhibition, Scenarios, Tournaments, Rain matches, the Title screen and Choose career.

| You want to | Go to | Notes |
| --- | --- | --- |
| Manage a club over many seasons | Pick a club, then **Home** | 14 rounds a season, then the off-season: ageing, youth intake, contracts and retirements. In a new season the computer bats to the situation and chases to the required rate in the matches you do not play |
| Manage one of 24 clubs, with promotion and relegation | **Career**, New career, **Three-tier world** | See [The three-tier career](#the-three-tier-career) below |
| Change players' names, ratings or styles | **Player editor**, then **Use player edits** on the exhibition set-up screen | A set on the three-tier world can also start a new three-tier career. In an exhibition, a set that changes ratings plays as an imported roster, on that roster's match engine. The original players are never changed |
| Change clubs, grounds or pitches | **World editor**, then **Use world edits** on the exhibition set-up screen | See [The world editor](#the-world-editor) below. Exhibitions only for now |
| Choose your XI for a match day | **Home**, before a managed fixture | The selection room offers the regular or an available reserve for one place, with last time out's figures |
| Play your club's match | **Home**, then play the fixture | Play ball by ball, or press **Play captain's highlights** to play in short passages with plans |
| See your squad, youth and contracts | **Squad**, **Contracts** | Promote youth players in Squad; renew contracts and sign free agents in Contracts. Before the first match of a season, the Clubhouse names everyone whose contract ends that season and offers to renew your best XI. The contract window closes when you move on to that match. Closing a season lists who will leave and asks first |
| Read the season and your stories | **Career**, **Fixtures**, **Statistics** | Story cards, past seasons, replays, leaderboards and awards |
| Play a one-off match | **Exhibition matches** | T20, one-day or five-day. A tied T20 or one-day match goes to a super over, played on the match's own engine |
| Try a match situation | **Scenario challenges** | 12 challenges. **Death-overs chase** and **Nineteen to defend** open in captain's highlights |
| Review an umpire's decision | **Quick match**, **Guided first match** or a custom T20 match with the world's clubs | Before the toss, **Today's umpires** shows who is standing and how good each one is: Sharp, Steady or Bold. When leg before or caught behind goes against your side, choose **Review** (1) or **Accept** (2). Each side has two reviews an innings, and keeps one that wins or is umpire's call. The line under the score has **Reviews left**: press it for the umpires again, for filmed scenes on or off, and for more time to choose |
| Play with rain or player reviews | **Rain-affected matches** | T20 or one-day exhibitions with rain, player reviews (DRS), or both |
| Run a tournament | **Tournaments** | Built-in competitions, your own, tours against a touring XI, and auctions before your own tournament. Pick **Your team** to play your matches yourself |
| Use an imported squad list | **Imported roster career** | Load a roster file and play a career with it |
| Change text size, sound, commentary | **Settings** | Text scale, layout, commentary, sound and narration, tactical briefings |

## The three-tier career

Choose **Career**, then **Three-tier world** under New career, then any of the 24 clubs. It is a separate career from the eight-team one, with its own screens: Home, Tables, Results, Internationals, Squad, Contracts, Scouting and History.

- **The season.** Three tiers of eight clubs play 14 rounds each. Two clubs go up and two go down between tiers. The computer plays the internationals, and a called-up player misses two club rounds. In a new career both sides in an international bat to the situation and chase to the required rate.
- **Your matches.** On Home, pick 11 (a wicketkeeper and at least five others who can bowl) and press **Play match**, or press **Let the computer play your match** to leave it to the computer. When your club has no match that day, the button says **Play to the next match day**. When you play the match you choose your two openers, and later batters at key moments; the game sends in the others unless you turn off routine batter and bowler picks.
- **Squad list.** Each player's row gives batting hand and style, ratings against pace and spin, bowling type, and scores and figures from this season's matches. **Sort by** puts the best at any of these first, and **Bats 4** is where a picked player would go in.
- **Batting order, keeper and captain.** Before a match you play, press **Set batting order**. The list starts with the computer's suggestion; **Up** and **Down** move a player, and **Use the suggested order** puts it back. If both your wicketkeepers are picked you can choose which one keeps. You can also name the captain on the day, who is for the record and does not change play. Once you have changed the order, your two openers go in on their own while routine picks are on; you are still asked after the fifth wicket, in the last five overs and in a tight chase, with **Next in your order** marked. Your order, keeper and stand-in captain are remembered once the match is over or rained off, and your next match starts with them: a player who missed a match keeps their place, and a line under **Set batting order** names anyone new to the order and where they bat. The computer still picks who plays, and your club captain leads whenever they play. If you play a match with **Use the suggested order**, your order is forgotten. A match left to the computer uses the computer's eleven and leaves your order alone. An older career can add this with **Remember my batting order** at the start of a season (one with no wash-outs adds those first); it cannot be undone. Until then an order lasts one match. A match you have started keeps the eleven and order it started with.
- **Pitch report.** Home shows the next ground, how the pitch should wear and selection advice.
- **Weather.** In a new career, each club match has a fictional 5% chance of being washed out before a ball is bowled: no result, and 1 point to each club. Home shows a forecast (Fair, Unsettled or Wet) with its chance for your next match and the others in your tier that day. It is a guide, not a promise: you learn of a wash-out when you press **Play match** or play the day.
- **Press.** After each of your club's 14 matches the press asks one or two questions. Your answers move morale a little. If you play on without answering, your assistant answers.
- **Morale and traits.** Squad and player pages show each player's morale with the main reason, and five traits. You name your club captain before a season starts.
- **Scouting.** You see your own players exactly and everyone else as a range. At a season's start you can pay for better scouting and choose players to watch.
- **The end of a season.** Review your own renewals first, then bid in the live auction, then start the next season. The auction clock can be lengthened or turned off.
- **Older careers.** A career saved by an earlier build plays on as it was. At a season's start, Home may offer to add a newer feature; each step cannot be undone, so back up first.
- **More than one career.** **Start another three-tier career** keeps the earlier one. **Saved careers** on Home lists them all, newest save first; press one to open it. A save that cannot be read says so and is kept.
- **A damaged save.** If only the newest save of a career is damaged, it opens at an earlier one and says so. Press **Continue from the earlier save in a new copy** to play on: the copy has "(Recovered)" in its name, and the damaged career is kept.

Practice, promoting youth players by hand, season awards and story cards belong to the eight-team career only.

## The world editor

Open **World editor** from the title screen. Start from the 8-club world or the 24-club, three-tier world; the original is never changed.

- **Clubs and grounds.** Choose a club, then change its name, its two colours, its home ground's name and that ground's pitch. Seam and spin help run from 0 to 100, and 50 is neutral. Bounce variability and moisture are saved, but matches do not use them yet.
- **Modes.** Name Correction allows names and colours only. Realism keeps pitches inside the range of the original grounds. Unrestricted allows any pitch from 0 to 100.
- **Starting tiers (24-club world).** Two clubs of one nation can trade starting tiers. **This does nothing yet:** it is saved for three-tier careers, which cannot start from an edited world yet, and exhibitions ignore it.
- **Players.** Add an edit set made in the Player editor. The world keeps its own copy.
- **Strength and age report.** Shows how the edited world is balanced. It warns only.
- **To play it:** press **Save**, open **Custom match**, choose the world under **World edits** and press **Use world edits**. A world with only new names and colours on the 8-club world plays on the usual match engine. Any other plays as an imported roster, on that roster's match engine.

## Playing a match

The match fits one screen and the page does not scroll. The **ground** fills the main area, the **score bar** is under it (score, equation, batters, bowler, last six balls), and the **controls** are at the right, or at the bottom on a phone: what to decide next, five plan buttons, **Next delivery** and **Finish over**.

- **Tabs.** Tactics, Field, Scorecard, Commentary, Analysis, Settings and Saves are tabs along the top. Each opens over the ground; the score and the controls stay where they are. Press **Ground** to go back. At full time a **Report** tab opens with the player of the match, the post-match analysis and any super over. Text size, sound, the opponent and the keys are under **Settings**; saving, loading, import, export and the diagnostic are under **Saves**.
- **Plan buttons.** While your side bats, the five buttons set the aggression of the batter on strike: Defend, Cautious, Balanced, Positive, Attack. The other batter keeps their own plan. While your side bowls, they are five ready-made bowling plans: Conserve, Channel, Stumps, Yorkers, Short. A coloured edge marks what suits the moment. In a new T20 exhibition with the world's clubs they are about the ball instead: see **Bowling the ball**. **Tactics** has the full plans and field settings.
- **Bowling the ball (new T20 exhibitions with the world's clubs).** Your bowler chooses every ball: what it does and how long it is. You can leave it to them, or lean the spell one way. For a pace bowler: Swing it, Yorkers, Short stuff or Change of pace. For a spinner: Big turn, Full, Quick and flat or Mix it up. **Call a ball** picks one ball yourself, first the kind and then the length, and the bowler takes over again after it. Each bowler has their own balls. The ball bowled is shown with its speed, and sometimes with what the batter made of it: picked it, played it as it came, or fooled. The same ball too often is easier to pick. Bowling flat out is quicker and tires a fast bowler sooner. You are not told what the other side's bowler has planned.
- **Keys.** Each button shows its key on a computer.

| Key | What it does |
| --- | --- |
| Space | Next delivery |
| O | Finish over |
| 1 to 5 | The five plan buttons, left to right |
| C | Call a ball, in a new T20 exhibition with the world's clubs |
| F | Open or close the Field tab |
| S | Open or close the Scorecard tab |
| Esc | Back to the ground |

Keys do nothing while you are typing, choosing from a list or in a dialog. On a button you reached with Tab, Space presses that button. Turn the keys off with **Keyboard shortcuts** under Settings.

- **Toss and choices.** Call the toss, choose to bat or bowl, then pick batters and bowlers when asked. The screen tells you what decision is next.
- **Player cards.** Each batter shows hand, power, defence (and style, where there is room) and ratings against pace and spin, set against the bowler now on, with the latest scores in a career. Each bowler shows pace or spin, control, movement, overs left, today's figures, and whether the batter on strike is weaker or stronger against that type. **Recommended** has its reason beside it: for a batter it is the next in the batting order; for a bowler it is why the computer captain would choose them now. In a three-tier career the other club's batter shows only what they have made today against pace and spin.
- **Captain's highlights.** Choose a batting intent or a bowling plan, then a few balls play out. Play stops at a wicket, a selection, a pressure point or after two overs, with a recap of what happened. **Return to manual pace** goes back to ball by ball.
- **Standing orders (T20 exhibitions).** Under **Edit standing orders** you can give orders that apply before every ball until you change them: a tempo or strike order per batter, a bowler to target or see off, and a spell plan or short-ball quota per bowler. In a new T20 exhibition with the world's clubs you can also tell every bowler to bowl the off-stump line, and tell pace bowlers in overs 16 to 20 to bowl every ball a yorker or no yorkers. **Why?** on a ball names the order that set its plan.
- **Standing orders (one-day exhibitions).** A new one-day exhibition with the world's clubs has batting orders in the same place. For each batter: a tempo by overs 1 to 10, 11 to 40 and 41 to 50 (Anchor, Floater, Finisher or your own levels), and rotate, protect or farm the strike. For the side: a bowler to target and a bowler to see off. **What each order gives and costs** lists what each did in trial games. A tempo you set stands until the last over, even in a chase or a collapse, so change it if the match changes. There are no one-day bowling orders yet, and the opposition captain gives none. A one-day match saved to a file before you gave any order has no standing orders after import.
- **Opponent.** The other side is played by the computer captain. In a new T20 exhibition with the world's players, or a new match in an eight-team career, it paces a chase to the required rate and wins more of them. A match you have already started keeps the captain it began with. Rival captains have tendencies you can read from scouting notes; a match-aware opponent is optional.
- **Bowlers.** Those who can bowl now are listed first. A bowler who cannot shows why (previous over, over limit, or a choice that would leave overs no one could bowl); on a phone, and in Captain's highlights, press **Show all** to see them. While you pick a player, the plan and advance buttons make way for the names; they come back in the same place when play is ready.
- **Field and commentary.** The ground shows the last ball and the field. The Field tab names every position; the Commentary tab follows the play. Sound and narration are optional in Settings.

## Abandoning a career

- **Abandon career** deletes a career you no longer want. It is at the end of **Settings** in an eight-team career, at the end of **Home** in a three-tier career and at the end of an imported squad career. It is also on every row of the saved career lists, so a damaged career that will not open can go too.
- It asks first. The warning names the career and offers **Save a backup first**, a file you can import later to carry on. Without that file the career cannot be brought back.
- Only that career goes. Its matches stay in **Saved games** as exhibitions, and one still under way no longer counts. If the career is open in another tab or window, close it there first.

## If the game is stuck

- **Leave and go to title** is at the top of every screen except the title. It asks first, then stops the match where it is, keeps it in **Saved games** on the match screen and takes you to the title screen, where Continue no longer drops you back into it. It never deletes a save or a career. In a career match it offers two choices: leave and keep the career match as it is, or abandon it (the match is kept as an exhibition in Saved games and the career fixture stays unplayed, as **Abandon career match** does).
- The match screen now says when it is waiting: if the match engine has not answered for 30 seconds, or the match is open in another tab or window (read only), it says so in plain words with what to do.
- **Updating to a new build.** The game keeps an offline copy of itself in the browser. Builds before this fix kept serving that older copy after an update, even after a restart, so a fault already fixed could stay. After installing this build, **close the game window and open it again** (or press **Update now** on the title screen when the banner offers it); the next start then runs the new build. If an older frozen match is still in the way, **Leave and go to title**.
- **Last resort: Settings, Reset game data.** Type RESET and press the button. It downloads a backup file of everything first (recommended, on by default), then clears this game's saves, careers, settings and offline copy in this browser and starts again at the title screen. That backup is a plain copy for recovery by hand; the game does not import it. To keep playing your saves, use **Back up all saves** in Save safety first, which the game can restore.

## A 30-minute test session

1. **Scenario:** play **Death-overs chase** in captain's highlights, then restart and try a different plan.
2. **Career:** pick a club, press **Simulate match** for round 1, then on round 2 use the selection room and press **Play match**.
3. **Exhibition:** play a T20 for a few overs ball by ball, then switch to highlights.
4. **Tournaments:** arrange a tour, choose the touring XI as your team and play its first match.
5. **Save:** in Settings, export the career, then reload the page and check it is still there.

For each step, note anything confusing, slow or broken (with the screen it was on), and whether you would play it again. Those notes are the evidence Stage 16 never collected.

## Known limits

- Tested by automated runs on Linux and Windows (Chromium and Firefox) only. No playtest by a person is recorded yet, and nothing has been run on Safari or macOS.
- Rain-shortened matches are exhibition-only, and so are player reviews: new T20 matches with the world's clubs, and the rain and player reviews screen. Careers, tournaments, scenarios, one-day and five-day matches and super overs have none, and their umpires are never wrong. Tour and auction squads have no super over: a tied knockout goes to the higher-placed side.
- When you play several overs at once, the match stops for a review only if your players are sure. Otherwise the answer is no, and the commentary says so.
- An older build cannot read saves made by this one.
- Edited worlds cannot be used in careers yet. Player edits and edited worlds cannot be moved between computers as single files; a full backup from Save safety includes them.

More detail: [verification-captains-pavilion/PLAY.md](verification-captains-pavilion/PLAY.md) for captaincy, [HANDOVER.md](HANDOVER.md) for where the project stands.
