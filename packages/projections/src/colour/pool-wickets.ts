/**
 * Lively commentary, wickets. One exchange per line. "D:" is Dot, "B:" is Barney, "H:" is Horrie; " | " passes the
 * microphone. {slots} are filled from the recorded match and nothing else (see facts.ts); a digit may only come from a slot.
 * Lines with a player's name in them never use he or she. The section name says when a line is true.
 */
export const WICKET_LINES = {
  "wk.bowled": `
B: Knocked over! {out} is bowled by {bowl}! | D: The stumps were there the whole time, Barney. They rarely move about.
D: Bowled. {out} gone for {outRuns}. | B: I love that sound. | D: You love it. The rest of us had to stand there and hear it.
B: That's rattled the furniture! | D: {bowl} will be asked to put it all back, too. No. {bowl} will not. That is the beauty of it.
D: {bowl} has posted that one straight through the letterbox. | B: First class! | D: Signed for by {out}.
B: Oh, {out}! Stumps everywhere! | D: Three stumps, Barney. They are exactly where they landed.
D: I have been bowled like that. You look at the pitch, you look at the bat, and then you look for a hole to live in.
B: {bowl} has hit the jackpot! | D: Hit the stumps, Barney. The jackpot is in the raffle, and it's a ham.
D: Straight ball. Missed it. People write whole books on this game and that is chapter one.
B: Bails up, stumps back, {out} off! | D: That's nearly a poem. Stop there, before it gets worse.
D: If you miss, {bowl} hits. It's not much of a philosophy but it has looked after a lot of us.
B: Clean as a whistle! | D: You've never cleaned a whistle in your life. | B: I've never cleaned anything, Dot, but I know it when I see it.
D: {outRuns} from {outBalls#ball}, and the woodwork has the last word.
B: That's the finest ball I've ever seen! | D: You said that on Tuesday. | B: It's been a wonderful week.
D: Lovely. As a bowler I've no notes. As a human being I feel for {out}, but the feeling is passing.
B: {out} looked at those stumps as if they'd been rearranged by burglars. | D: Just the one burglar. Name of {bowl}.
D: Three bits of wood and one job, and {out} left them home alone.`,
  "wk.lbw": `
B: Up goes the finger! {out} is leg before! | D: The loneliest finger in sport.
D: Leg before wicket. {out} has put a pad where the bat was meant to go. Easily done. I've watched people do it with a cup of tea.
B: That was hitting middle, leg, off and the pavilion! | D: One of those would have done.
D: Lbw to {bowl}, and {out} is off for {outRuns}. Every batter who ever lived will tell you it was going down leg.
B: What does lbw actually mean to you, Dot? | D: Justice.
D: I once took five for not many, all lbw. | B: What a day! | D: The umpire had a train to catch.
B: {bowl} went up for that like a kettle! | D: And the umpire has made the tea.
D: Pad first, bat second. That is the wrong order, and {out} has all evening to think about it.
B: Plumb! | D: I had a plumber who took longer to give an answer than that.
D: The pads are there to protect your shins, not your wicket. {out} has just had the reminder.
B: Oh that's stone dead. | D: It's leg before, Barney. {out} is in perfect health and rather cross.
D: Nobody has ever been happy about an lbw at both ends at once. {bowl} is thrilled. {out} would like a word with geometry.
B: I had my hands up here in the box! | D: You had your hands up for the last sandwich. It just happened to coincide.`,
  "wk.caught": `
D: Caught {field}, bowled {bowl}. That's a line for the scorebook and a long walk for {out}.
B: {field} has it! I could throw my tie in the air! | D: Please do. Aim for the car park.
D: {out} departs for {outRuns}. A batter spends all day not hitting it to people. It takes only one lapse in manners.
D: {field} caught that as if somebody had said it was the last scone.
B: {out} has picked out {field}! There's all that grass out there! | D: Acres of it. Horrie mows it specially and nobody uses it.
D: That's a catch that looks simple tomorrow in the paper and wasn't simple at all just now.
B: Safe as houses! | D: You've not seen my house.
D: {bowl} gets the wicket, {field} gets the bruise, {out} gets the walk. Everyone's taken something home.
B: I'd have caught that in my hat! | D: You've never caught anything in that hat except comments.
D: You could hear {field} thinking "mine". It is the shortest and bravest word in cricket.
D: {outRuns} from {outBalls#ball} for {out}, and {field} says goodnight.
B: There's a hush, then there's a roar, then there's me spilling my tea. | D: That's the whole of cricket, that is.
D: In my day you caught it and handed it back and nobody hugged anybody. | B: Did you want a hug? | D: I'd have liked to be asked.
B: Oh, that's a snaffle! | D: Is that a technical term? | B: It is now!
D: {out} will replay that one in the bath tonight. Different ending every time.
B: Taken! Give {field} the keys to the town! | D: It's a small town. {field} may already have them.
D: Pressure, patience, and somebody standing in the right spot. That one goes to {bowl}, with thanks to {field}.`,
  "wk.caught.air": `
B: In the air and taken! {field} has it! {out} is gone! | D: Good hands. I've known people drop a set of keys from closer.
B: Up it goes, and {field} waits, and waits, and puts the kettle on, and takes it! | D: It wasn't up there that long. | B: It was in here, Dot. It was in here.
D: The trouble with hitting it in the air is that the air belongs to everybody. {field} has just claimed a piece of it.
B: That's come down with snow on it! {field} takes it! | D: It's come down with {out}'s afternoon on it.`,
  "wk.caught.edge": `
D: Off the edge and into the hands of {field}. The bat has two edges, and {out} has found out who they work for.
B: Edged and gone! | D: The thinnest of margins. I've had thicker slices of ham in our own sandwiches.
D: {bowl} asked a question, {out} mumbled something, and {field} wrote it down.
B: There's a nick! | D: There was. Now there's a vacancy.
D: That is what you bowl for. Not the ones they hit, not the ones they miss. The ones they nearly miss.
B: A feather! A whisker! | D: You're describing a cat, Barney. It was an edge.
D: {out} went looking for it. Bowlers love a curious batter.
B: Has that just kissed the bat? | D: It has, and {field} has caught them at it.
D: My old coach said bowl it where they can't leave it and can't hit it. He couldn't show me, but he pointed very well.
B: Snick! | D: Snaffle. | B: You're using my word, Dot!`,
  "wk.cb": `
B: Caught and bowled! {bowl} has done the lot! | D: Saves on staff.
D: Hit straight back to {bowl}, who says thank you very much and starts and finishes the job alone.
B: Bowled it, caught it, and I'd not be surprised if {bowl} drove the bus here! | D: That would explain the parking.
D: Caught and bowled is the only wicket where nobody else can claim an assist. Bowlers frame those.
B: Return to sender! | D: Postage paid by {out}.
D: Bowlers' hands get a poor press. {bowl} has just written in to complain.
B: One-person band! | D: Cymbals between the knees and everything.`,
  "wk.stumped": `
B: Stumped! {out} went for a wander! | D: And {field} has locked the back door.
D: {out} was out of the crease for about as long as it takes to regret something.
B: Quick as you like from {field}! | D: Quicker than {out} liked.
D: That's a con, that is. {bowl} is the smooth talker and {field} is the one with the van.
B: Lured, Dot! Lured down the track! | D: By a flighted ball and a promise. We've all been there.
D: Never leave the house without checking you can get back in.
B: Bails off! Out by a mile! | D: Out by enough. It's all the same in the book.
D: Stumped is my favourite. It is the only dismissal that comes with a twist ending.`,
  "wk.runout": `
B: Yes! No! Wait! Oh dear! {out} is run out! | D: Three calls, two batters and no plan.
D: Run out. There's no bowler to blame, no pitch to blame, just two adults and a misunderstanding.
B: {out} is short! | D: Short of the crease, short of a run, and I'd guess short with the other one all through lunch.
D: I've seen better communication between a cat and a vacuum cleaner.
B: It's a run out! | D: It was a walk out from where I'm sitting. It just began as a run.
D: Marriages have ended over less than that. | B: They were only going for a run! | D: That's how it starts.
B: How do you teach running between the wickets, Dot? | D: You don't. You shout a word and hope it's the same word.
D: Somewhere in that was a perfectly good run. They just couldn't agree on where.
B: Somebody's going to be buying the drinks tonight! | D: Somebody's going to be drinking alone.
D: Good fielding, bad arithmetic. {out} goes for {outRuns}.
B: Turn around, turn around! | D: They can't hear you, Barney. Nobody could, that was the trouble.
D: The pitch is twenty-two yards long. It always feels further on the way back.`,
  "wk.hit": `
B: Oh no! {out} has broken the wicket! Hit wicket! | D: Well, somebody had to hit them.
D: Hit wicket. {bowl} gets the credit and doesn't have to do a thing. I dreamed about that my whole career.
B: That's a rare one! | D: Rare as a sensible word from this end of the box.
D: {out} has done {bowl}'s job, and done it very thoroughly.
B: Do they still count it? | D: They do, Barney. There's no discount for doing it yourself.`,
  "wk.diamond": `
B: Out without facing a ball! | D: Diamond duck. All dressed up, long walk out, long walk back, and not one ball for the trouble.
D: {out} has padded up, walked out, taken a look and gone home. I've had dinner parties like that.
B: Zero from zero, Dot! | D: At least the average is mysterious.
D: The only consolation of a diamond duck is that nobody can say you played a bad shot.`,
  "wk.golden": `
B: First ball! {out} is gone first ball! | D: A golden duck. The shiniest thing you never want to be given.
D: One ball. You spend longer than that doing up your second pad.
B: Quack! | D: Barney. | B: Sorry. | D: Quietly, and when {out} is out of earshot.
D: Golden duck for {out}. The dressing-room kettle won't even have boiled.
B: In, out, and the seat's still warm! | D: It's a kindness, in a way. {out} won't have to think of a new excuse to leave early.
D: I made a first-baller once and walked off so fast I passed the next batter's encouragement coming the other way.
B: What do you say to somebody who's out first ball? | D: Nothing. You move your bag off the bench and you look at the floor.
B: Gone first ball! | D: One ball, no runs, no autograph. {out} will be back before the seat's been wiped.`,
  "wk.duck": `
D: {out} goes without scoring, from {outBalls#ball}. The scorers will need the small round pencil.
B: A duck for {out}! | D: They come in all sizes. That one took {outBalls#ball} to hatch.
D: No runs for {out}. Everyone who has played this game has a duck in the cupboard. Some of us have a pond.
B: Oh, that's a big round nothing! | D: Zero, Barney. Give it its proper title.
D: I made so many ducks they sent me a bill. | B: Was that a joke, Dot? | D: Thirty years I've waited to use it.
B: Off the mark, Dot? | D: {out} has left the mark exactly as it was found.
D: You can't fault the tidiness. {out} came, {out} saw, {out} left no trace.`,
  "wk.big": `
D: End of a fine hand. {out}, {outRuns} from {outBalls#ball}. You can put that one on the mantelpiece.
B: What an innings from {out}! {outRuns}! | D: That's a proper day's work. The rest of us have been sitting down.
D: {bowl} has the big one. {out} goes for {outRuns}, and the fielding side can breathe out.
B: I'd have paid to watch that, Dot! | D: You did get in free, and you've claimed the parking.
D: {outRuns} for {out}. There'll be bowlers waking up at three in the morning with that one still going past them.
B: They'll be standing for {out}! | D: I'm standing. My knee needed it, but I'd like {out} to have the credit.
D: Good players make you forget you are waiting for a wicket. {outRuns} runs later, you remember.
B: Applause from this end! | D: That was me closing the biscuit tin. But yes. Well played, {out}.`,
  "wk.hattrick": `
B: HAT-TRICK! It's a hat-trick for {bowl}! Three in three! | D: I'm not crying. It's hay fever. It's indoor hay fever.
B: You beauty! You absolute beauty! It's a hat-trick! | D: What Barney is trying to say is that {bowl} has three wickets in three balls, and I may need to sit down, and I am sitting down.
D: Three balls. Three wickets. {bowl}. Say nothing, Barney. Let me have this one.
B: Three in a row for {bowl}! I've knocked my tea into the monitor! | D: Leave it. Leave it all. That is a hat-trick.`,
  "wk.hatball": `
B: Two in two! {bowl} is on a hat-trick! | D: Everybody up. Everybody in. If you're boiling an egg, let it go.
D: That's two in two balls for {bowl}. The next batter is about to have the longest walk in cricket.
B: Hat-trick ball coming up! I can't look! | D: You're the commentator, Barney. Looking is most of it.
D: Two in two. I've been on a hat-trick eleven times. | B: How many did you get? | D: Eleven lovely afternoons, Barney.
B: {bowl} has two in two and I've got goosebumps! | D: That's the window. But I've got them as well.
D: Two in two for {bowl}. Fielders suddenly standing very close and trying to look casual about it.
D: Two in two. {bowl} is on a hat-trick. My heart's going like a two-stroke mower.
B: Another one straight away! {bowl} is on a HAT-TRICK! | D: Somebody go and get Horrie. He won't watch, but he'll want to stand near it.`,
  "wk.collapse": `
B: It's all falling down! {colW#wicket} for {colR#run}! | D: I've seen deckchairs put up more resistance.
D: {colW#wicket} for {colR#run} in the last {colB#ball}. That's not a batting order, that's a queue.
B: They're dropping like flies! | D: Flies put in a bit more footwork.
D: {team} {score}. Somebody in that dressing room is looking for a second pad and a first idea.
B: {colW} down for {colR}, Dot! What do you say to them? | D: "Next."
D: This is a proper wobble. {colW#wicket} for {colR#run}. You can hear the thigh pads going on from here.
B: Is it panic? | D: It's not panic until somebody runs a bath.
D: Wickets are like buses and biscuits. You wait, and then {colW} have gone and nobody will say who did it.
B: {score}! Where did that come from? | D: From {bowl}'s end, and before that from the kitchen. There's something in the lunch.
D: A collapse is just a partnership in reverse. {colW#wicket} for {colR#run}, and everyone very keen to help.
B: The pavilion door's going round like a hotel's! | D: They might as well take it off and save the hinges.
D: {team} have gone from comfortable to {score} in the time it takes Barney to finish a story.
B: {score}! I've not even had time to sharpen my pencil! | D: They've not had time to sharpen their bats. {colW#wicket} in {colB#ball}.
D: When it goes, it goes. {colW#wicket} for {colR#run}. Nobody remembers who pulled the plug out, but you can hear the gurgle.
B: Somebody stop the rot! | D: You can't stop a rot with a cricket bat, Barney. Most of them haven't tried using one yet.
D: {colW} gone for {colR}. There's a point in a collapse where the next one in stops watching and starts tidying the bag.
B: {team} {score}, Dot! | D: I'm not laughing. This is my resting face. It's been waiting for this.`,
  "wk.fivefor": `
B: Five for {bowl}! That's a five-wicket haul! | D: Hold the ball up, {bowl}. Hold it up. That's what it's for.
D: {bowlW} for {bowlR}. Batters get a hundred and a statue. We get a sore back and this. I'd not swap.
B: {bowl} has a bagful! {bowlW} for {bowlR}! | D: They'll have to help carry the bag.
D: That's five. When I got mine the captain gave me the match ball and a lift home. Best day of my life. The car broke down.`,
  "wk.threefor": `
D: Three now for {bowl}, {bowlW} for {bowlR}. That's not luck, that's a habit.
B: That's a third for {bowl}! | D: The first one's luck, the second's a surprise, and the third one's a reputation.
D: {bowlW} for {bowlR}. {bowl} will be sleeping with the window open tonight, just so the neighbours can ask.
B: {bowl} is on fire! | D: Please don't. We've only just had the box repainted.
D: Three wickets. Next over the captain won't ask, {bowl} will just take the ball. That's when you know.`,
  "wk.last": `
B: And that's the lot! {team} all out for {runs}! | D: Lights off, last one out lock the door.
D: All out, {runs}. Somebody is left not out down there, which is a bit like being the last one at the party with your coat on.
B: Ten down! {team} are done for {runs}! | D: Everybody had a turn, that's the main thing. That's what we tell the under-nines.
D: That's all ten. {runs} on the board, and some fairly quiet unbuckling to come.
B: All out! {runs}! | D: The last one out never gets a proper walk. Everybody else is already going the same way.`,
  "wk.tail": `
D: {score}. We're into the tail now. The bats get newer from here because nobody has used them.
B: Here come the bowlers, Dot! Your lot! | D: My lot can bat. We just save it for special occasions, like never.
D: {wkts} down. This is where the batting order turns into a list of people who were told they wouldn't be needed.
B: What did you average with the bat? | D: Four. It's a lovely number. It has a certain dignity.
D: I batted at eleven for fourteen years. They'd have put me at twelve but someone had to carry the drinks.
B: {score}! {left#wicket} left! | D: And a fair chance somebody in there is still looking for a box.
B: {wkts} down, Dot, and the tail's exposed! | D: You make it sound like something for the vet.
D: {score}. The ones coming in now bat the way I sing. With feeling, and briefly.`,
  "wk.any": `
D: {bowl} has the breakthrough and {out} has the long walk. It's uphill, that walk, on every ground in the world.
B: Gone! {out} is gone! | D: {team} {score}, and the scoreboard operator is up the ladder again.
D: {out} for {outRuns}. The game's a cruel old thing. That's why we bowlers get on with it so well.
B: Wicket! Wicket! Put the kettle down and come back in! | D: They were making me one, Barney. Wave them on.
D: {team} {score}. A wicket changes everything. The field, the mood, and who has to share the last chair by the window.
B: Out! | D: Four thousand words a day, and he saves the best for one syllable.
D: {out} goes, {outRuns} from {outBalls#ball}. Bat under the arm, eyes front, gloves off by the gate. We all know the routine.
B: That's a big one! | D: They're all big ones, Barney. It's the only size they come in.
D: Now then. {score}. That's opened a window, and there's a draught going round the {team} dressing room.
B: {bowl}! What a moment! | D: I'd like it noted that a bowler did that.
D: You work and you work and you get nothing, and then you get {out}. That's bowling. That's also gardening.
B: And they've broken through! | D: Somebody write the time down. Barney's voice has gone up an octave.
D: {out} out, {score}. Every wicket's a little door closing. {bowl} just leaned on that one.
B: {bowl} strikes! | D: You wait for that all day. Then it happens and you've got no idea what to do with your arms.
D: That's one for {bowl}. They'll say {out} got out. Nobody ever says a bowler got in.`,
} as const;
