/**
 * Owner request 23: the jokes for adults (docs/pavilion/step13/ADULT_TUNING.md). Pub humour, innuendo, sledging, hangovers
 * and marriages, told by Dot, Barney and Horrie about themselves, about people who were never given a name, and about
 * cricket in general. Written as in the other pools, one exchange a line.
 *
 * The rules, held by tests/unit/commentary-adult.test.ts:
 * - No slot, so no line can ever name a player, a side or a figure from the match. No other name from the game or from life.
 * - Nobody in any of them is a child, and nothing is said of the players on the ground.
 * - Language: bloody, bugger, bastard, shit, arse, piss and bollocks, and nothing stronger.
 *
 * The lines are in no other pool, so with the setting "Adult humour" off the commentary is word for word what it was.
 */

/**
 * With the setting on, these older words are said the newer way. The line is still chosen and remembered by its older words,
 * so nothing else about the commentary moves. "Hell" is agreed in "Bloody hell" and nowhere else.
 */
export const ADULT_SWAPS: readonly (readonly [older: string, newer: string])[] = [
  ["B: Crikey! Blimey! And whatever comes after blimey! | D: Quiet, usually. We could try it.", "B: Crikey! Blimey! Bloody hell! | D: In that order, every time."],
  ["B: Three in a row! Oh my goodness! Oh my giddy goodness!", "B: Three in a row! Bugger me!"],
  ["B: Nothing! Not a sausage!", "B: Nothing! Bugger all!"],
  ["B: That raced away like a dog with a sausage!", "B: That's gone like a bloke who's heard his wife's car!"],
  ["B: Not even a wide! That's just rude.", "B: Not even a wide! Tight bastards."],
];
/** And these yarns, by topic, are too tame to tell. */
export const ADULT_UNTOLD: readonly string[] = ["card-trick", "knock-knock"];

export const ADULT_LINES = {
  "adult.pub": `
B: I once opened the batting with a hangover so bad I could hear the grass growing. | D: How long did you last? | B: Three balls. I middled the second one, and the noise nearly finished me.
B: We went out for one quiet pint the night before a final. | D: And? | B: Well, the first one was quiet.
B: I woke up in my cricket whites once, cap and all. | D: You'd been batting? | B: It was February, Dot. I'd been to a barbecue.
D: They showed me your old bar tab in the club museum. | B: Did they frame it? | D: They've had it bound. It's in two volumes.
B: Did your lot have a curfew on tour? | D: Midnight. | B: And did you stick to it? | D: Always. Some of us were back by midnight the day after.
D: Our captain did all her thinking in the pub. | B: Any good? | D: Bloody brilliant until nine o'clock. After ten we'd four slips, no bowler and a darts team.
B: They've all got recovery drinks these days. | D: You had recovery drinks. | B: No, Dot. It was the drinks I was recovering from.
H: I've brought you a drop of my home brew. | D: Is it strong, Horrie? | H: I spilt some on the outfield in March. There's still bugger all growing there.
D: In my day the ice bath was for the beer. | B: So where did you put the sore bowlers? | D: Next to it. You got in, you got out, and you brought six back with you.
B: We were sponsored by a brewery one season. | D: How did you go? | B: Bottom of the table. Top of their customers.
B: I got back late one night on tour, crept in with the lights off, and climbed into bed with the team manager. | D: What did he say? | B: He said the vice-captaincy had already gone.
D: How can you tell a fast bowler's been out all night? | B: Bowls a bit short? | D: Asks the umpire to mind the bucket.`,
  "adult.home": `
B: My wife found lipstick all over my collar. | D: Oh, Barney. | B: It was mine. I'd been in the club revue. | D: I don't think that's the comfort you think it is.
B: You have to knock a new bat in, so I took mine to bed with me. | D: What did your wife say? | B: She said it was the hardest thing that had been in there for years.
D: A man I was seeing told me I cared more about line and length than I did about him. | B: Was he right? | D: Well, only one of them ever improved with practice.
B: My wife used to love a washout. I'd be home by lunch, and I'd surprise her. | D: Was she pleased? | B: She was bloody astonished. So was the plumber.
B: We spent our honeymoon at a five-day match. | D: How romantic. | B: Nothing happened until the fourth evening, and then bad light stopped play.
B: My wife says I appeal for leg before while I'm asleep. | D: What does she do? | B: Gives me not out and kicks me up the arse.
D: What did you promise in your vows, Barney? | B: To love her, to honour her and to be home by seven. | D: And how's it going? | B: Two out of three. I'd have taken that average.
D: I walked out with a scorer for a year. | B: What went wrong? | D: He kept a book on it. One night he showed me my averages.
D: I was engaged once, to a fella who fielded at silly point. | B: Brave. | D: No helmet, no box and no idea. I gave him the ring back and he dropped that as well.
B: I've been on the sofa since Tuesday. | D: What did you do? | B: She asked if her mother could move in with us, and I sent it upstairs for a review.
B: A marriage is just a very long partnership, Dot. | D: Is it? | B: One of you scores the runs, and the other one gets shouted at for not bloody running.
B: My wife asked me to wear something exciting for our anniversary, so I put on the full kit. | D: And? | B: It took me forty minutes to undo the straps. She'd finished her book.`,
  "adult.sledge": `
D: They've turned the stump microphone down again. | B: What was it this time? | D: Somebody's casserole. I heard bollocks used as a noun, a verb and a recipe.
B: What's the best thing anybody ever said to you out there? | D: That their grandmother bowled quicker. | B: What did you say? | D: I said it must be a bugger, having only the one cricketer in the family.
B: A bowler asked me once how my wife was. | D: That's an old one. | B: I said she's well, thanks, and she says it's an awfully long run-up for what comes out at the end.
D: Our short leg did nothing all day but pass remarks on backsides. | B: Batters' backsides? | D: Three overs on the same arse, once. It was like fielding next to an estate agent.
B: I got hit in the box, and second slip told me not to worry. | D: That was kind. | B: He said it was a very small target and it was unlikely to happen twice.
D: Cruellest sledge of my whole career was, oh, are you still in? | B: I've had worse than that. | D: It came from his own partner.
B: I was fined for language once. | D: What did you say? | B: I said shit. | D: What, to the umpire? | B: To the whole ground, Dot. I'd forgotten they'd put a microphone on me.
D: We had a swear box in our dressing room. | B: Did it raise much? | D: It bought Horrie his heavy roller. | H: And she's a right bastard to steer.
B: They used to call me the night watchman. | D: Because you went in late? | B: Because I came in late, pissed, and one of them had to let me in.
B: What do the slips talk about all day? | D: Dinner, divorce and whose round it is. An edge is an interruption.
B: I'd an answer ready for every sledge I ever got. | D: I never heard you use one. | B: No, they came to me two days later in the shower. I was bloody devastating in that shower.
D: Shortest team talk I ever sat through? Bowl straight, catch the bastards, and whoever's been at my gin, I will find you.`,
  "adult.crowd": `
B: I do love a beer snake. All those empty cups, right the way up the stand. | D: It's the only thing that lot have ever built, and they had to be pissed to do it.
B: I met four fellas at the bar in one pantomime horse. | D: It only takes two. | B: There'd been words. Nobody would be the arse twice.
B: The same bloke heckled me for eleven years. Useless bastard, every time I walked out. And when I retired, he sent flowers. | D: What did the card say? | B: Useless bastard, and a kiss.
D: They'd a song about me at one ground. | B: How did it go? | D: It rhymed Hathersedge with something you can be arrested for behind one.
D: The queue for the ladies was so long at our old ground that I left it, bowled a spell and came back to the same place. | B: How did you bowl? | D: Quickly, Barney. Very quickly.
B: An accountant streaked at one of my matches, in November. | D: Brave man. | B: Cold man. They showed it again in slow motion and I still couldn't tell you.
D: There's always one who has his shirt off by eleven o'clock. | B: And by four? | D: By four he's had nine pints, he's the colour of a new ball, and he's telling a bollard it should've been caught.
D: The members have a very strict dress code. | B: Jacket and tie? | D: And trousers, since nineteen eighty-six. | B: What happened in eighty-six? | D: Lunch.
D: What's the rudest banner you ever had held up at you? | B: It said, Barney, you still owe me for the carpet. | D: That's not rude. | B: You never saw the carpet.
B: A fella proposed to his girlfriend on the big screen. | D: And did she have him? | B: She said yes. His wife was in the other stand, and she said, you bastard.
D: The grass bank's the best seat in any ground. | B: Is it the view? | D: No. It's that you're already lying down when the beer gets to you.
B: I did a turn in the hospitality tent. Two hundred people and a free bar. | D: Did they know their cricket? | B: One fella asked me which of us was the bloody horse.`,
  "adult.box": `
B: I've still got the box from my first season. | D: Does it still fit? | B: To tell you the truth, Dot, it was always a bit roomy.
D: Soft hands, play it late, and never grab at it. | B: Is that batting, or is that marriage? | D: I've only ever had complaints about the batting.
B: I used to spend whole afternoons rubbing a ball on my groin. | D: I know. And then you took up cricket.
H: I've had the big roller out since six, and it's left me stiff as a board. | D: That's more than I needed, Horrie. | H: That's what the wife said.
H: She's gone a bit moist at the one end. | B: Who has? | H: The pitch, you mucky bugger.
D: Our club did one of those charity calendars, with nothing on but our pads. | B: What month were you? | D: November. They said I'd the face of a woman who's put up with weather.
B: Our old physio had the coldest hands in the game. I did my groin once. | D: How long were you out? | B: I was cured before she touched me.
B: I trapped something in my box once. | D: Trapped what? | B: Read the room, Dot.
D: A gentleman writes in to ask what we're wearing. | B: Headphones. | D: Barney. | B: And a cardigan. Why, what have you written back? | D: That you're wearing headphones.
B: Am I allowed to say bollocks on the air? | D: You just have. | B: Oh, bugger. | D: And that's the pair.
D: Your microphone was on for the whole of the tea break. | B: What did they hear? | D: A zip, a sigh, and you saying, come on, old friend, we haven't got all day. | B: It was my lunch bag! | D: It's with the lawyers.
B: My doctor wanted to know if I'm still active. | D: And are you? | B: I told her I go in low down the order these days, and mostly I'm there to see it through to the close.`,
} as const;
