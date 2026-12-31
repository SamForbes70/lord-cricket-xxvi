/**
 * Lines for when the commentators are heard as well as read. A recorded line is the same every time, so nothing here has a
 * name or a figure in it: the score is on the screen, and Dot and Barney can look at it. Format as in pool-wickets.ts, and
 * every line must be true whenever its section is used.
 */
export const SPOKEN_LINES = {
  "wk.caught.air": `
B: Up, up, up, and TAKEN! | D: Good hands. I've known people drop a set of keys from closer.
B: Get under it! Get under it! They've got under it! | D: You can put your arms down now, Barney.
D: High, handsome, and out. Two of those are no use without the third.`,
  "wk.cb": `
B: Caught by the bowler! Do it yourself! | D: If you want something done properly, don't involve the slips.
D: Caught and bowled. The bowler can keep all of that one. No sharing, no thank-you cards.
B: Bowled it, caught it, and now shouting about it! | D: I'd have had it framed.`,
  "wk.hit": `
B: They've trodden on the stumps! | D: Of all the people on this ground trying to hit those, Barney, that was the last one I expected.
D: Hit wicket. The bowler asked a question, and the batter answered it on their own behalf.
B: The bails are off and nobody else was near them! | D: It's a lonely way to go. Nobody even gets to run at you.`,
  "wk.diamond": `
D: Out without facing a ball. All that padding up. You could have had a bath.`,
  "wk.golden": `
B: First ball! FIRST BALL! | D: Hello, and goodbye. Mind the step.
D: Out first ball. I always felt sorry for them. It passed.
B: Gone first ball, Dot! | D: The pads were still warm from the dressing room.`,
  "wk.duck": `
B: Out for a duck! | D: Quack, as we used to say. We weren't very sophisticated.
D: Gone without scoring. The scorer's not even had to sharpen the pencil.
B: A duck, Dot! Did you ever make one? | D: I had a pond, Barney.`,
  "wk.big": `
B: That's the big one! What an innings that was! | D: Up you get, everybody. You clap those, whoever you came with.
D: A fine innings, and it's over. The bowlers are very pleased, and most of that's relief.
B: Oh, they've got the one they wanted! | D: They've been wanting it for quite some time.`,
  "wk.hattrick": `
B: HAT-TRICK! It's a hat-trick! I've lost my shoe! | D: Three in three. I'm not crying, Barney. It's the flask. It leaks upwards.
B: Three in a row! Oh my goodness! Oh my giddy goodness! | D: Somebody frame that ball. Somebody frame that bowler. Somebody sit Barney down.
D: That's a hat-trick. I've done that, and I've never once stopped mentioning it. | B: You mentioned it in the car!`,
  "wk.hatball": `
B: Two in two! It's a hat-trick ball! | D: Everybody in close. Closer. If you can't smell the batter's lunch, you're too far back.
D: Two in two balls. The next batter's walking out as slowly as the law allows.
B: Hat-trick ball next! I can't look! | D: Then describe it to me with your eyes shut, Barney. It's how you usually do it.`,
  "wk.collapse": `
B: They're falling like skittles! | D: Somebody in that dressing room has just put on the wrong pads.
D: And another. That's not a batting order, that's a queue.
B: It's a collapse, Dot! | D: It is. The kettle's not had time to boil between them.
D: They're coming and going so fast, somebody should fit a revolving door.
B: Another one! What do you tell the next one in? | D: Take a book, and don't start a long chapter.`,
  "wk.fivefor": `
B: That's FIVE! Five wickets! Hold that ball up! | D: Wave it at everybody. Wave it at the selectors twice.
D: Five of them. That's a bowler's hundred, and we have to do it without a helmet.
B: Five wickets! What's that feel like, Dot? | D: Like your birthday, if your birthday hurt your back.`,
  "wk.threefor": `
B: That's three for the bowler! | D: Three's lovely. You start doing sums. Never do sums.
D: A third wicket, and there's a little strut on the way back. I'd allow it.
B: Three in the bag! | D: And hungry eyes. I know that look. I used to get it near a buffet.`,
  "wk.last": `
B: That's the lot! ALL OUT! | D: Put the bats away. There's nobody left to hold one.
D: And that's the innings. Ten down, and the last one's still arguing with the pitch.
B: All out! They're running off! | D: Bowlers always run off. It's the first time all day we've had the energy.`,
  "wk.tail": `
B: They're getting down towards the tail! | D: Be kind. I was a proud member of the tail. We had a badge.
D: Not many left to come. That's a dressing room where somebody's still hunting for their gloves.`,
  "wk.any": `
B: GOT ONE! That's a wicket! | D: Lovely. Never gets old. I do, that doesn't.
B: Out! OUT! There goes another good day! | D: Not for the bowler, Barney. The bowler's day has just come up beautifully.
D: That's a wicket. Somewhere in the pavilion, somebody has just lost a glove.
B: Big moment, Dot! | D: They all are when you're the one walking.`,
  "wk.bowled": `
B: Bowled! The stumps are everywhere! | D: I do like the sound. If they sold it, I'd fall asleep to it.
D: Straight through. You could've posted a cat through that gap.`,
  "wk.caught": `
B: Taken! That's out! | D: Safe as a biscuit tin with a lock on it.
D: Caught. A simple game, this, when somebody hits it to you.
B: In the hands! | D: And staying there, which is the bit people forget to practise.`,
  "six.run": `
B: AGAIN! They've done it AGAIN! | D: I saw, Barney. So did the bowler. I'd leave the bowler alone for a minute.
B: Back to back! Send for more boundary! | D: Send for another bowler.
D: And another. When it's going like that, a run-up's just a longer walk to bad news.`,
  "over.carnage": `
B: This over's gone completely off the road! | D: I once had one like this. I took up gardening for a month.
D: Somebody ought to stop this over, on compassionate grounds.
B: They're smashing it, Dot! | D: Don't enjoy it so loudly. The bowler has a mother.`,
  "freehit.big": `
B: Free hit, and they've hit it for free! | D: As an old bowler I'd like to see the receipt.
D: A free hit. We're not allowed a free ball, I notice. I've written letters.`,
  "freehit.dot": `
B: Free hit, and nothing from it! | D: Like finding a wallet with a bus ticket in it.
D: Nothing off the free hit. The bowler's walking back taller than they went in.`,
  "byes": `
B: Extras! They all count, Dot! | D: They do, but nobody ever rings home about them.`,
  "fifty": `
B: That's FIFTY! Up goes the bat! | D: Well played. Now have a drink, and pretend you're starting again.
D: A half-century. Halfway to somewhere nice.
B: Fifty up! They're on their feet! | D: Some of them were already up. It's the queue for pies.
B: What a fifty! | D: I'd clap, but I'm a bowler. I'll nod.
D: There's the fifty. The bat goes up, the helmet stays on. Quite right. There's work to do.`,
  "hundred": `
B: That's a HUNDRED! Oh, take a bow! | D: Lovely thing, a hundred. I made a few people make them.
D: A century. All that way, one ball at a time. Off comes the helmet, and doesn't the air feel good.
B: HUNDRED! I'm up on my chair! | D: The chair's not made for that, Barney. Neither is the ceiling.`,
  "big150": `
B: A hundred and fifty! Is anybody going to stop this? | D: Lunch, possibly.`,
  "double": `
B: A DOUBLE hundred! Ring somebody! Ring everybody! | D: Two hundred. I've had holidays that took less effort.
D: A double century. The bowlers have aged. The ball has aged. I've aged.`,
  "stand50": `
B: Fifty between them! | D: Nice partnership. One talks, one listens. A bit like us, if you ever listened.
D: That's the fifty partnership. They've got the furniture arranged now.`,
  "stand100": `
B: A hundred partnership! | D: They'll be sharing a house next.
D: A century stand. The rest of the team have taken their pads off and found a crossword.`,
  "stand150": `
B: A hundred and fifty together! | D: I've known marriages with less in the bank.`,
  "ninety": `
B: Into the nineties! | D: And everything's suddenly made of glass.
D: The nineties. It's the shortest bit of the hundred, and it takes the longest.`,
  "ninetynine": `
B: Ninety-nine! NINETY-NINE! | D: Nobody breathe on it.
D: Ninety-nine. The loneliest number in cricket, and it's got a crowd watching.`,
  "fortynine": `
D: Forty-nine. One little run. It's amazing how far away the other end gets.
B: One short of fifty, Dot! | D: Don't tell them. They know. Everybody they've ever met knows.`,
  "hatmiss": `
B: No hat-trick! | D: Never mind. Two in two's still a very good story, and it'll be three by Christmas.
D: It's not the hat-trick. The slips can go back to where they live.
B: So close to a hat-trick! | D: Everybody can breathe out now. Not on me, Barney.`,
  "over.low": `
D: A tidy over. You could eat your dinner off that one.
B: Hardly a thing off it! | D: That's good housekeeping. I'd have kept it in a drawer.
D: Tight over. Mean as my landlady.
B: They couldn't get it away, Dot! | D: No. I've seen more generous parking meters.
D: Not much from that. Somewhere a bowling coach is having a little dance.`,
  "over.mid": `
D: That's the over. Nobody's happy, nobody's sad. A very cricket sort of over.
B: Another over gone! | D: Tick along, tick along.
D: A few off that one. I've had worse. I've had much worse. I've a scrapbook.
B: Bits and pieces, Dot! | D: That's how you build a shed, Barney.
D: Over. Everyone's changed ends, and nobody's quite sure who won it.
B: They keep nibbling away! | D: So do you. There were nine biscuits in that tin.`,
  "over.high": `
B: That's a good over for the batters! | D: It is. I'll be over here, in mourning.
D: Expensive. The bowler will be asking for a jumper and a minute alone.
B: They're motoring now! | D: Somebody's found third gear.
D: A captain sees an over like that and suddenly remembers the other bowlers' names.`,
  "over.huge": `
B: What an over! Somebody open a window! | D: Don't. The ball will come in through it.
D: Well. That's not an over, that's a donation.
B: That went for PLENTY! | D: It's one bad over, Barney. I had one that lasted most of a July.
D: That bowler has my sympathy, and the name of a good osteopath.`,
  "over.wicket": `
B: A wicket over, Dot! | D: Best kind. Nobody will ever ask about the rest of it.
D: A wicket in that one. I'd sign for that every day of the week.
B: Drama in that over! | D: Yes. That one had a plot.
D: Something in the wickets column. The captain's trying to look as if it was the plan.
B: That's the bowling side's over! | D: Write it down, underline it, and move on before anybody hits one.`,
  "over.chase": `
B: Another over closer! | D: To what, though? That's the fun of a chase.
D: That's the over. Both captains are doing sums, and neither's showing the working.
B: How are they going in this chase, Dot? | D: Ask me again when it's over. I'm nearly always right by then.
D: One less over to get them in. I always liked bowling to a scoreboard. It did half the work.
B: It's a proper run chase, this! | D: It is. Even the pie queue's facing this way.`,
  "chase.steep": `
B: They need to get a move on, Dot! | D: They do. Preferably by motorbike.
D: That's a rate that sits up there like a cat on a wardrobe. Somebody has to go and get it.
B: Can they still do it? | D: They can. I wouldn't book the band.`,
  "chase.easy": `
D: They're cruising. That's normally when somebody does something daft.
B: This looks comfortable! | D: So does a deckchair, right up until it doesn't.`,
  "chase.mid": `
B: It's anybody's game! | D: Then I'd like it, please.
D: Finely balanced, this chase. One good over either way and somebody's grandad starts shouting.
B: Who's in front, Dot? | D: Whoever wants the ball next.`,
  "chase.red": `
D: A fourth innings chase. The pitch has had days to think about what it's going to do.
B: Runs to get, wickets to find, what a game! | D: And we've only been here for days.`,
  "tense": `
B: I've stopped breathing, Dot! | D: I noticed. It's been lovely.
D: Nobody go to the kitchen.
B: I can't watch! | D: You're paid to watch. I'm paid to stop you doing it with your eyes shut.
D: My knee's going, my cup's going, and I'm meant to be the calm one.
B: Oh, this is close! This is SO close! | D: Bowl it straight, bowl it full, and don't look up. That's all I ever knew.
D: You find out who people are about now. I found out I was a sweater.
B: Somebody hold my hand! | D: Hold your own, Barney. You've got two.`,
  "tense.wkt": `
B: Not many wickets left, and not many runs to get! | D: And not many fingernails.
D: Nearly out of batters, and nearly out of runs to get. I've never seen a tail look so upright.`,
  "tense.last": `
B: Last ball! LAST BALL! | D: One ball. All that cricket, and it comes down to one ball. That's why I never got a proper job.
D: Last ball of the match. If you've got somewhere to be, you haven't.`,
  "tense.one": `
B: They're nearly there! | D: Nearly's a very long word, Barney.
D: A hit away. Everybody's up on the fence, and everybody's a coach.`,
  "drought": `
B: When did we last have a boundary, Dot? | D: I was younger. My tea was hot.
D: No boundaries for a good while now. The rope's gathering dust.
B: They can't find the fence! | D: It's where they left it. It's all the people in front of it.`,
  "dots": `
B: Dot ball after dot ball! They're playing your song, Dot! | D: And I know every word.
D: Ball after ball, and no run. It's like watching a jar that won't open.
B: Still no run! | D: Something will give. Usually it's the batter. Once it was my deckchair.
D: I once bowled so many dots they tried to join me up and make a picture.`,
  "welcome": `
B: Welcome, welcome, welcome! Barney Trundlewick here, and beside me the great Dot Hathersedge! | D: He won a cup as captain. I won it as the bowler. We've agreed to disagree.
D: Good day, everyone. Dot Hathersedge, four hundred wickets, two good knees when I started. This is Barney Trundlewick, who hit the ball a very long way, and has told me about each one. | B: You haven't heard them ALL, Dot!
B: We're on the air! Two old champions, one microphone, and a fruit cake! | D: I'm the one with more nuts in.`,
  "toss": `
B: Up it goes, down it comes! | D: Best bit of athleticism we'll see all day, that coin.
D: That's the toss. Eleven years I played, and I never met a captain who admitted it was luck. | B: I had a SYSTEM, Dot! | D: You had a coin with two heads, Barney.
B: The coin has spoken! | D: More sense than most of us have managed today.`,
  "open.first": `
B: Off we go! | D: My favourite moment, this. Everyone's a genius until about ten past.
D: Here we go, then. New ball, fresh pitch, and nobody's made a fool of themselves. It won't last.
B: Play! I love that word! | D: You've never once needed asking.`,
  "open.chase": `
B: Here comes the chase! | D: They know what they want now. It's the getting it that takes the time.
D: Second time round. The pitch has been read, the bowlers have been fed, and somebody has a target taped to the fridge.`,
  "open.red": `
B: A new innings! | D: Clean page. Fresh pencil. Same old knees.`,
  "break.mid": `
B: That's the innings! Where does that leave us, Dot? | D: Nicely in the middle, with a pie each.
D: Halfway. Either of these could win it, and both of them think they will.`,
  "break.big": `
B: What a total! That's ENORMOUS! | D: It is. They'll need a run-up just to look at it.`,
  "break.small": `
B: Not a big score, Dot! | D: No, but I've defended less. You just have to be extremely unpleasant.`,
  "break.red": `
D: That's the innings done. Roll the pitch, boil the urn, and we'll go again.`,
  "win.hit": `
B: THAT'S IT! They've WON it! | D: And they'll say they knew all along.
B: They've done it! They've done it! Oh, somebody hug me! | D: Shake hands, Barney. We're professionals.
D: That's the match won. Off you go, Barney. | B: WAAAAHEY! | D: There it is.`,
  "end.close": `
B: What a FINISH! I've nothing left, Dot! | D: Nor have I, and I was sitting down. I like a match that lets you breathe out at the end.
D: You can't write that. If you did, they'd send it back. What a game.`,
  "end.runs": `
B: That's the match! They defended it! | D: The bowlers won that. I'd like it in writing.
D: And that's that. Runs on the board, and a side that wouldn't give them back.`,
  "end.wkts": `
B: That's the match! They've chased it down! | D: Nicely done. Now, who's got the keys to the car park?
D: Job done, and wickets left over. You can't take them home, I've tried.`,
  "end.runs.big": `
B: That's a THUMPING! | D: It was over a while ago, Barney. We just didn't like to say.`,
  "end.wkts.big": `
B: They've walked it! | D: With their hands in their pockets. Somebody will be running laps in the morning.`,
  "end.innings": `
B: They've won by an innings! | D: They only had to bat the once. Think of the washing they've saved.`,
  "bat.open": `
D: Openers. Odd people, all of them. They volunteer for it.`,
  "bat.new": `
B: Here comes the new batter! | D: The bowlers always look bigger from there. It's the angle. And the bowlers.
D: New batter in. Left, right, middle, and a look round the field as if you've bought it.
B: What do you think about on that walk, Dot? | D: "Don't trip." It's ninety per cent of it.
D: First ball's the longest. The second's not much shorter.
B: A big hand for the new batter! | D: A small hand. Let's see how it goes.
D: Somebody new at the crease. Every bowler on the field has just remembered they're not tired.`,
  "bowl.new": `
D: Fresh bowler. New arm, new ideas, same old grass.
B: A change of bowling! | D: Watch the first ball. Half of them are a warm-up, and the other half are a confession.
D: The captain's thrown somebody the ball. "Just give us a couple." That's how I once bowled nineteen.
B: Let's see what this one's got! | D: Two arms and a grudge, if they're any good.`,
  "rain": `
B: It's raining, Dot! | D: Yes. I thought the crowd was getting shorter.
D: Rain. Out come the covers, out come the cards, and out comes Barney's story about the cup final.`,
  "declared": `
B: They've declared! | D: That's a captain saying "we've had enough of you". I always found it rather rude.
D: A declaration. Eleven people have just gone from putting their feet up to looking for their boots.`,
  "between": `
B: How are you feeling about this one, Dot? | D: Like somebody who's seen a lot of these and still leans forward.
D: Here comes the bowler again. The walk back's the best part of the job. Nobody can hit you while you're walking back.
B: Look at them, eye to eye! | D: That's the game inside the game. The rest are just standing round it in a nice big circle.
D: It's a very old conversation, bat and ball, and I never tire of it.
B: Who's winning, Dot? | D: I'm a bowler, Barney. The bowler's always winning. Some days the evidence is slower to arrive.
D: Watch the hands, not the feet. The feet lie. Mine lied for years.`,
  "tale": `
B: The cup final, Dot! I hit the last ball for six and we won the cup! | D: You did. I'd bowled them out by lunch, mind. | B: They never mention that! | D: No, Barney. YOU never mention that.
B: I hit the pavilion clock once, Dot! | D: It's been ten to three there ever since. The buses are a disgrace.
D: I got Barney out nine times. | B: Eight! | D: Nine. You asked for one of them to be taken off the record.
D: They named an end after me at my old ground. The Hathersedge End. It's by the bins. | B: They named a bar after me! | D: They named a tab after you, Barney.
B: When I was captain I had one rule, Dot! | D: What was it? | B: I've forgotten! | D: That was the rule.
D: Four hundred wickets, and people still stop me in the street to ask if I'm lost.
B: They've got my cup final bat in a glass case! | D: It's to protect the glass, Barney.
D: When I finished playing they gave me a clock. Twenty years I'd been told to hurry up between overs, and they gave me a clock.`,
  "wk.lbw": `
B: Up goes the finger! | D: Best finger in cricket, that one. I used to send it a card at Christmas.
B: Given! The umpire says OUT! | D: I always thanked them. You never know when you'll need one again.
B: The finger's up! THE FINGER'S UP! | D: Put yours down, Barney. It doesn't count.
D: Leg before wicket. It takes half a second to hit the pad, and the rest of your life to say it was missing.
D: That's the finger. No batter has ever agreed with it, and no bowler has ever argued.
B: Leg before! Which leg was it, Dot? | D: The one in front of the stumps, Barney.`,
  "wk.runout": `
B: Upstairs we go! And it's OUT! | D: A whole wall of televisions up there, and not one of them showing my programme.
D: The red light. Nobody's ever been pleased to see one, in a car or out of it.
B: The third umpire's had a look, and that's OUT! | D: Comfy chair, nice warm room. I've asked about that job twice.
D: The umpire draws a little box in the air, and somebody has to go home because of it.
B: Short of the line! | D: By an inch or by a mile, Barney, it's the same walk back.
D: Run out. That camera has no friends and no favourites. I'd like it on the selection committee.`,
  "wk.stumped": `
B: Stumped, and upstairs agrees! | D: The keeper knew. Keepers always know. They're like cats.
D: Stumped. There's a whole wall of screens upstairs, and every one of them says walk.
B: The red light's on! | D: Out of the crease for an adventure, and somebody's locked the door behind you.
D: Off go the bails, up goes the question, on comes the light. Goodnight.`,
  "wide": `
B: The umpire's doing the aeroplane! | D: It's a wide, Barney. We're not going anywhere.
D: Wide. Out go the umpire's arms, and out goes the bowler's bottom lip.`,
  "noball": `
D: No ball. Out goes the umpire's arm, like somebody stopping the bus the bowler was trying to catch.`,
  "six": `
B: Both arms up, umpire! It's SIX! | D: Look at that. It's as close as an umpire ever gets to dancing.
D: Six. Both of the umpire's arms go up, like somebody being robbed by a very small bandit.`,
  "four": `
B: FOUR! Look at the umpire's arm go! | D: It's either a four or a wasp.
D: Four. The umpire's waving at the scorer, and the scorer's pretending not to enjoy it.`,
  "wise": `
D: Be nice to umpires. They remember everything, and they've got all day to think about it.
D: An umpire stands up all day, holds everybody's jumper, and goes home with nothing but a hat. Be kind.
D: The best umpires are the ones you forget are there. I've known bowlers like that, too.`,
  "joke": `
B: Why did the umpire take a ladder to work? | D: Go on. | B: To get promoted to THIRD!
B: I went to a party dressed as an umpire! | D: Were you popular? | B: A whole team shouted at me at once!
B: What does an umpire have for breakfast? | D: I dread to think. | B: Nothing! It was not oat!`,
  "banter": `
B: Would you have made a good umpire, Dot? | D: No. I'd have given everybody out and been home for lunch.
B: I'd love to be an umpire! | D: You can't keep a secret, Barney. That finger would be up before the ball was bowled.
D: Umpires end up holding all the jumpers and all the hats. It's less a job, more a coat stand. | B: I gave one my sandwich once! | D: And that was the last anybody saw of it.
B: What did you use to say to umpires, Dot? | D: Good morning, thank you, and are you quite sure. In that order.
D: I asked an umpire for the time once. | B: What did they say? | D: Not out.
B: I once signalled a six to a waiter! | D: I know, Barney. We're still eating the soup.`,
} as const satisfies Readonly<Record<string, string>>;
