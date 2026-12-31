/** Lively commentary, the story of the match: overs, summaries, chases, innings and results. Format as in pool-wickets.ts. */
export const STORY_LINES = {
  "over.maiden": `
D: A maiden. Six balls, no runs, and I don't mind telling you I've gone a bit warm.
B: Maiden over from {bowl}! | D: Frame it. You can never have too many on the wall.
D: Not a run off the over. {score}. If you've ever wondered what a bowler dreams about, it's that, but with a chair.
B: Six dots, Dot! | D: Six of the best. I'd send {bowl} a card.
D: Maiden from {bowl}. The scorer draws a nice little M and somewhere an old bowler feels a breeze.
B: Nothing off it at all! | D: You say nothing. I say everything.
D: Six balls and not a run from {bowl}. That's not an over, that's a locked drawer.
B: A maiden! What's the feeling, Dot? | D: Like finding a clean towel at a cricket club.
D: Maiden over. If I could bottle that I'd put it on toast.
B: Not a single run, Dot! | D: Nor a double, nor a triple. A complete collection of nothing. Gorgeous.
D: Six up, six down, none away. {score}, and I need a moment.`,
  "over.low": `
D: {overR#run} from the over, {score}. Mean as my landlady.
B: Only {overR} off it! | D: That's good housekeeping from {bowl}.
D: {bowl} gives away {overR}. I've known people more generous with their sandwiches.
D: Quiet over. {overR#run}, and {team} are {score}. You could hear a pad creak.
B: {overR} from it! Where have the runs gone, Dot? | D: They're under the sofa with the pens.
D: That's a lovely, stingy little over. {team} {score}.
B: Tight as a drum! | D: {overR#run}. Tight as Barney at the bar.
D: {overR#run} off {bowl}, and not one of them enjoyed. {score}.
D: You'd not put that over on a poster, but you'd put it in a bank. {overR#run}.
B: They can't get it away! | D: {score}. It's the runs they can't get, Barney. The ball's gone out and come back all over.
D: {overR#run} in the over. I'd call that frugal. Barney would call it a wasted opportunity for shouting.
B: Pressure, Dot! | D: {overR#run} off it. It builds up like washing.
D: {score}. Hardly a run in that over. You could have made a sandwich and not missed a thing, and Barney did.
B: {overR#run}! I've had more out of a vending machine! | D: You've had your arm in a vending machine.
D: Not much there for the batters. {overR#run}. That's not an over, it's a hint.
B: Nobody's told {team} it's a scoring game! | D: The bowler told them. In some detail. {overR#run}.
D: {overR#run} from the over. The runs were rationed and they had to sign for them.
B: Squeeze, squeeze, squeeze! | D: He's talking about the bowling. {score}.
D: A miserly one, that. {score}. I felt quite at home.
B: {score}. They're stuck, Dot. | D: They're not stuck. They're being held.
D: {overR#run} in that one. I've had bigger tips, and I once drove a mobile library.
B: That one flew by! | D: It did. {overR#run}, and nobody hurt. {score}.
D: {score}. That over was like my aunt's trifle. You had to dig to find anything in it.
B: Is that a good over, then? | D: {overR#run}? I'd have had it framed.
D: {team} {score}. They're spending runs the way I spend money on hats.
B: Anything to report? | D: {overR#run}, and a pigeon at deep cover. I was following the pigeon.
D: {overR#run} from six balls. {bowl} hands over the cap like someone who's paid the bill and checked it.
B: {bowl} is giving nothing away! | D: {overR#run}, Barney. Nearly nothing. That's how the rich stay rich.
D: Another small one for the scorers. {score}. They'll get through on half a pencil at this rate.
B: Come on, somebody hit something! | D: Careful. That's how people get caught at mid-on.
D: {overR#run}. A good over is like a good neighbour. Quiet, tidy, and you only notice when it's gone.
B: Where's the excitement? | D: It's in there, Barney. {overR#run}. You have to hold it up to the light.
D: {score}, and that over went for about the price of a stamp.
B: I could watch this all day! | D: You've been asked to, Barney. It's the job.`,
  "over.mid": `
D: {overR} off the over. Nobody's happy, nobody's sad. A very cricket sort of over.
B: {team} {score}! | D: He's reading that off the board, but he does it with such feeling.
D: {overR#run} from {bowl}. {score}. Tick along, tick along.
B: {overR} more in the bag! | D: It's a good size of bag. {score}.
D: End of the over, {overR} from it, and it's {score}. If this were a novel we'd be in the bit with the weather.
D: {overR#run}. That's what I'd call a par over. I'd also call it Tuesday.
B: {score} after {overs#over}! | D: And they said you couldn't count past ten without taking your shoes off.
D: {overs} gone, {score}. They're not galloping, but the horse is certainly awake.
B: {overR} there! What did you make of it, Dot? | D: About {overR}.
D: That's {overR} off {bowl}. Nobody will remember it tonight, and it might still win somebody the game.
B: How do we stand? | D: {score}, Barney. How do I stand is with difficulty.
D: A bit for the batters, a bit for the bowler. {overR#run}. Everyone gets a slice.
D: {team} {score}. That's the over, that's the news, and here's Barney with a sigh.
B: Another over in the book! | D: {overR} from it. It's a slow read but I like the characters.
D: {overR} from that over. It moves the score to {score} and Barney to the biscuits.
B: {overR}! I'd take that! | D: You'd take anything that's not nailed down.
D: Over done, {score}. Change ends, straighten your cap, pretend you had a plan.
B: Ticking over nicely, {team}. | D: {overR#run}. Like a fridge.
B: {overR#run} from the over! Solid! | D: Solid is what you say about a table, Barney. But all right.
D: {overR} there. {score}. The sort of over you'd introduce to your parents.
B: {team} keep nibbling away! | D: So do you. There were nine biscuits in that tin.
D: {score} after {overs}. Nothing broken, nothing mended.
B: Still in the balance! | D: It's always in the balance, Barney. That's what they put the scales there for. {score}.
D: That's {overR} more. If you listened to the whole over you've earned a cup of tea. {score}.
B: I feel something brewing, Dot! | D: That's the urn. {team} {score}.
D: {overR#run}. Not a word of complaint from either side, which means they're both worried.`,
  "over.high": `
B: {overR} off the over! {team} are motoring! | D: {score}. Somebody's found third gear.
D: {overR} from that one. {bowl} will be asking for a jumper and a minute alone.
B: That's a good over for {team}, Dot! | D: It is. {overR#run}. I'll be over here, in mourning.
D: {overR#run}. A captain sees an over like that and suddenly remembers the other bowlers' names.
B: {score} and climbing! | D: So is my blood pressure. {overR} off it.
D: {overR}. You'd have to say the batters won that one, and I'd have to say it quietly.
B: They've helped themselves there! | D: {overR} worth. He knows helping yourself when he sees it.
D: {overR} off {bowl}, and that's the sort of over that follows you home. {score}.
B: Tidy sum! | D: {overR#run}. You'd pick that up if you saw it in the street.
D: {team} {score}. {overR} from the over, and the ball has seen more of the ground than Horrie has.
B: {team} are finding the gaps! | D: {overR} from it. They're finding the gaps, the runs and my last nerve.
D: {overR} off the over. When you bowl one like that the walk to fine leg takes about a week.
B: That's shifted things! {score}! | D: Shifted them about {overR} to the left.
D: {overR#run}. The batters will call that a good over. We'll call it a learning experience and never speak of it.
B: Kaboom! {overR} from the over! | D: Somebody write that down. "Kaboom." That's forty years of broadcasting.`,
  "over.huge": `
B: {overR} off the over! {overR}! Somebody open a window! | D: Don't. The ball will come in through it.
D: {overR#run}. {bowl} has my sympathy, my phone number, and the name of a good osteopath.
B: That's a shocker! {overR} from it! | D: It's one bad over, Barney. We've all had one. I had one that lasted most of a July.
D: {overR} from the over. {score}. I've seen bank robbers leave with less.
B: Absolute mayhem! {score}! | D: {overR} off it. The scoreboard's asked for a chair.
D: {overR}. You can hear {bowl}'s figures from here. They're sobbing.
B: {overR}! My pencil's snapped! | D: So has the bowler. {score}.
D: {overR} from it. That's not an over, that's a donation.`,
  "over.wicket": `
D: {overR#run} and {overW#wicket} from the over. {score}. I'd sign for that every day of the week.
B: Drama in that over! {score}! | D: {overW#wicket} in it. That's the only punctuation a bowler needs.
D: End of the over and it's {score}. That one had a plot.
B: A wicket over, Dot! | D: Best kind. {overR#run} off it, and nobody will ask about those.
D: {team} are {score}. {bowl} can stand at fine leg now and accept compliments.
B: That's {bowl}'s over! | D: {overW#wicket}, {overR#run}. If I'd a hat I'd take it off. I'd borrow Barney's but I know where it's been.
D: {score}. An over ago {team} had one more plan than they have now.
B: What a tale that over told! | D: {overR#run}, {overW#wicket}, the end. Good length for a story.
D: {overW#wicket} in the over, {score}. There'll be a bit of quiet pad-strapping going on up there.
D: {overW#wicket} and {overR#run}. That's a better exchange rate than I ever got at the airport.
B: They'll be talking about that over at tea! | D: They'll be talking about the sandwiches at tea. But yes, {score}.
D: A wicket changes the smell of an over. {score}, and the fielders are clapping like they mean it.
B: {score}, Dot! {team} have lost {wkts}! | D: Lost is the word. They were right there a minute ago.
D: That over had {overR#run} in it and {overW#wicket}, and I only really heard about the second bit.
B: How would you mark that one? | D: Out of ten? Eleven, and see me after for a biscuit.
D: End of the over. {team} {score}. Somebody's pads are going on in there and somebody's are going across the room.
B: Good over, bad over? | D: Depends which dressing room you're standing in, Barney. {score}.
D: {score}. A captain gets an over like that and tells everyone it was the plan. It wasn't. It never is.
B: {overW#wicket} down in the over! | D: I could watch that again with the sound off.
D: {team} {score}. That's the trouble with cricket. You're only ever one ball from having to take your cap off.
B: Pass me the pen, Dot, I'm writing that over down! | D: It's {score}. And that's my eyebrow pencil.
D: Bowlers dine out on overs like that one. I've been on the same story since I was twenty-six.
B: What a turn-up! {score}! | D: You say "turn-up" as though wickets were a vegetable.`,
  "over.chase": `
D: {need#run} needed from {ballsLeft#ball}. {score}. You can do your own sweating.
B: {need} to win, {ballsLeft} balls to do it! | D: That's {rrr} an over. I can hear abacuses.
D: {overR} off it. They need {need} from {ballsLeft}. It's not a sprint and it's not a stroll. It's a brisk walk with something in the oven.
B: What's the equation, Dot? | D: {need} from {ballsLeft}. And you owe me for lunch. That's a separate equation.
D: {team} {score}, wanting {need} more from {ballsLeft#ball}. Somebody in that dressing room has a calculator and nobody's allowed to see their face.
B: {need} needed! | D: From {ballsLeft}. {left#wicket} in hand. I'd rather be up here.
D: That's the over. {need#run}, {ballsLeft#ball}, {left#wicket} left. Those are the only three numbers in the world just now.
B: Can {team} do it? | D: {need} from {ballsLeft}. They can do it. So can they not.
D: Required rate, {rrr}. {need} to get. I've had shopping lists with less pressure on them.
B: The sums, please, professor! | D: {need} off {ballsLeft}. Show your working.
D: {overR} from that one leaves {need} from {ballsLeft}. The chase is alive and it's been asking after you.
B: {need#run}, Dot! {ballsLeft} balls! | D: You've got it the right way round for once. I'm proud of you.
D: {overR} off that. {need} still wanted, {ballsLeft#ball} to do it. Somewhere there's a coach with his head in a bucket.
B: Is it tight? | D: {need} from {ballsLeft}. It's as tight as your good trousers.
D: {need} the magic number, {ballsLeft} the other one. {rrr} an over, if you like them mixed together.
B: They've got {left#wicket} left and {need} to get! | D: And two people in the middle who wish we'd stop counting.
D: {score}. It's {need} from {ballsLeft}. Everybody in both dressing rooms is now sitting in a lucky chair.
B: {need} wanted! What's {team}'s best plan? | D: Hit it where they aren't. It's been the best plan since before anyone kept notes.
D: {need} from {ballsLeft}. The chase is ticking. So's my knee, but one thing at a time.`,
  "over.final": `
B: One over left! {team} need {need} to win! | D: I've got one fingernail and I've been saving it for this.
D: Last over coming. {need#run} to win, {left#wicket} in hand. Whoever's bowling this, I hope they had a light lunch.
B: This is it, Dot! {need} from the last over! | D: Six balls. I've known marriages settled with fewer.
D: {need} off the last over. If anyone at home is thinking of putting the bins out, don't.`,
  "sum.powerplay": `
D: That's the powerplay done. {team} {score}, going at {crr}. The field can go back out to where they keep their snacks.
B: End of the powerplay, {score}! | D: Top of the shop is {topBat} with {topRuns}. The fielders can spread out now and stop breathing on people.
D: Powerplay over, {team} {score}. {topBat} has {topRuns} from {topBalls}. That's the starter. Main course to follow.
B: {score} from the powerplay! Is that good? | D: At {crr} an over it's either a very good start or a trap. Ask me in an hour and I'll say I knew.
D: No more powerplay. {score}. Everybody back, and mind the flower beds.
B: That's the powerplay in the books! {score}! | D: {crr} an over. {bestBowl} has {bestW} for {bestR}. {topBat} has {topRuns}. Everybody's had a present.
D: Six overs done, {score}. Those are the overs where batters feel ten feet tall. {topBat} got to {topRuns} feeling it.
B: Powerplay done, Dot! | D: {team} {score}. Now comes the bit in the middle that nobody puts on a poster and everybody loses matches in.
D: End of the powerplay. {score}. The fielders are off to the boundary like children let out of assembly.
B: They can put the fielders back now! | D: They can, and they will. {team} {score}. The gaps that were free are about to start charging.
D: That's your six overs of powerplay. {team} {score}, and {topBat} has {topRuns}. Now they have to do it with people in the way.
B: {score}! How would you mark that powerplay? | D: In pencil. You never know what it's worth until the end.
D: Powerplay finished, {crr} an over. The captain can stop hiding and start arranging.
B: What did you think of the powerplay, Dot? | D: {score}. As a bowler, I think there should be one for us, with extra fielders.
D: {team} have made {score} in the powerplay. {bestBowl} has {bestW} for {bestR}, so somebody enjoyed bowling in it. That's rare. I'd have it stuffed.
B: That's the end of the fun part! | D: For you. {score}. My fun part starts when there's somebody at deep cover.
D: The restrictions are off. {score} after six. It's like when the teacher comes back into the room.
B: {crr} an over in the powerplay! | D: And {wkts#wicket} down. You've got to read both halves of the sentence, Barney.
D: Six overs, {score}. The first bit of a short match is like the first bit of a party. You find out who's going to be trouble. So far, {topBat}, with {topRuns}.
B: Powerplay's up! | D: So's the drawbridge. {team} {score}, and the fielders are heading for the walls.
B: Six overs in, and the field can spread! | D: {team} {score}. It's a strange rule, really. "You can have your fielders back when we've finished hitting it."
D: Powerplay's done, {wkts#wicket} gone, {runs#run} made. Whichever side thinks that's good news is on top.
B: What happens after a powerplay, Dot? | D: Everyone calms down and pushes it for one. {score}. It's like the end of the sales.
D: {score} when the powerplay ended. Write it on something. Somebody will bring it up later, and they'll get it wrong.
B: No more free gaps! | D: {crr} an over with the field up. We'll see what they can do when somebody's guarding the silver.
D: Powerplay over. {score}. That's the free samples finished, and now the batters have got to go in and pay.
B: What's the damage, Dot? | D: {score} from the powerplay, and {wkts#wicket} gone. I'd want a second opinion, but it's not fatal for anybody yet.
D: That's six overs, and the powerplay's done. {team} {score}. Some fielders have got a long walk to the rope, and they're taking their own sweet time.
B: The field's going back! | D: It is. {team} {score}, {crr} an over. It's like the last guests leaving, and finding out what they've broken.
D: Powerplay finished. {topBat} has {topRuns} from {topBalls#ball}. {team} {score}. That's the most of anybody so far, and I'd like to know what {topBat} had for breakfast.
B: Powerplay report, please! | D: Runs, {runs}. Wickets, {wkts}. Conduct, fair. Barney's conduct, see over.
D: {score}, and that's the powerplay put to bed. Nobody's cleaned their teeth.
B: Is {score} a good powerplay? | D: It's a powerplay with {crr} an over in it. I'd not hang it in the hall, but I'd not hide it from the neighbours.
D: The powerplay's gone, and it's left {score} behind it, like an umbrella on a bus. Somebody'll be back for it.
B: That's the powerplay all wrapped up! | D: {team} {score}. {bestBowl} has {bestW} for {bestR}, and would've liked it wrapped up a bit tighter.
D: Out go the fielders, now the powerplay's done. {team} {score}. Deep square leg's delighted. That's nearest the pies.
B: {runs#run} in the powerplay! | D: And {wkts#wicket}. It's like a holiday photo. It depends which bit you crop.
D: End of the powerplay, {score}. If this were a loaf, it'd be about ready to go in the oven.
B: So the captain gets the whole field back! | D: And they'll put it all in the wrong place, and move it about till it's comfy. {team} {score}. I'm the same with a sofa.
D: Six overs, one powerplay, {score}. {topBat} took {topRuns} of them, and never offered them round.
B: Give the powerplay a name, Dot! | D: Middling. {team} {score}, {crr} an over. | B: That's not a name! | D: It is where I come from. There were three in my class.
D: That's the powerplay, then. {team} {score}. Barney had a prediction in a sealed envelope, and he's just quietly eaten it.
B: Six overs! That's the powerplay! | D: {score}. And he's got a sum right. Ring somebody.`,
  "sum.powerplay.od": `
D: Ten overs gone and that's the first powerplay done. {team} {score}, at {crr} an over. {topBat} has {topRuns}. The field can stretch its legs.
B: First powerplay over, Dot! {score}! | D: At {crr} an over. {topBat} {topRuns} from {topBalls}. That's the soup. There are several courses.
D: That's the end of the first powerplay. {team} {score}. Fielders may now return to the shade in an orderly fashion.
B: Ten overs down, {score}! | D: First powerplay finished. {topBat} {topRuns}, {crr} an over. There's a lot more to come, Barney. Pace your snacks.
D: First powerplay done. {score}. More fielders can go out now, and the batters will miss the gaps like old friends.
B: That's ten gone, Dot! | D: {team} {score}. In a one-day match that's the introduction. Nobody's even met the villain yet.
D: End of the first powerplay, {crr} an over. The new ball's lost its shine, and so has Barney's shirt.
B: Good start or bad start? | D: {score} from ten. {topBat} has {topRuns}. It's a start. You only find out what sort when it's far too late.
D: Ten overs, {score}, and the first powerplay's finished. The captain's got more places to put people. Now for some ideas about where.
B: First powerplay's over! | D: {team} {score}, {wkts#wicket} down. Settle in. This format's a roast, not a sausage.`,
  "sum.five": `
D: Let's take stock. {overs} overs, {team} {score}, {crr} an over. {topBat} has {topRuns} from {topBalls}. That's the state of the nation.
B: {overs} overs gone! Where are we, Dot? | D: {score}, Barney. {topBat} leads the way with {topRuns}. You're in the commentary box.
D: For anyone just joining us from the garden: {team} {score} after {overs}, running at {crr}. Leave your boots by the door.
B: Time for the state of play! | D: {team} {score} after {overs} overs. {topBat} {topRuns}. Best with the ball, {bestBowl}, {bestW} for {bestR}.
D: {overs} overs down. {score}, that's {crr} an over. {topBat} top of the pile on {topRuns}, and {bestBowl} has {bestW} for {bestR}.
B: Tell the good people the score! | D: {team} {score} from {overs}. The good people had it already. I've told the rest as well.
D: {overs} overs, {score}. If you've been asleep, that's {crr} an over. If you haven't, budge up.
B: {score} after {overs}! | D: {topBat} has {topRuns} of those. It's nice to see somebody pulling their weight in this company.
D: A quick stocktake. Runs, {runs}. Wickets, {wkts}. Overs, {overs}. Biscuits, two, and I've got my eye on Barney.
B: {overs} overs in the bank. | D: {score}, at {crr}. {topBat} is top scorer with {topRuns} from {topBalls#ball}. The rest is weather.
D: Halfway through my flask, {overs} overs through the innings. {team} {score}.
B: And the picture after {overs}? | D: {team} {score}. In the frame, {topBat}, {topRuns}. Holding the frame, {bestBowl}, {bestW} for {bestR}.
D: {overs} overs in. {team} {score}. {topBat} {topRuns}, {bestBowl} {bestW} for {bestR}. You may now go and check on the oven.
B: It's {score}! {overs} overs! | D: That's {crr} an over. And that's your lot, unless you want to hear about my knee.
D: A little recap for the late arrivals. {score} after {overs}. {topBat} is top scorer with {topRuns}. There's a chair by the door.
B: {overs} overs, Dot! Doesn't time fly? | D: It does. {score}, {crr} an over, and I've still got my first cup.
D: The board says {team} {score}, {overs} overs gone. The board's never wrong. It's the only one of us you can say that about.
B: Let's have the numbers! | D: {runs#run}, {wkts#wicket}, {overs} overs. If you add them together you get nothing useful, but Barney will try.
D: {score} from {overs} overs. {bestBowl} has {bestW} for {bestR}, and has started walking like it.
B: Where have we got to? | D: Page {overs}. {team} {score}, and {topBat} is the main character so far, with {topRuns}.
D: Time for the news. {team} {score}, {crr} an over. In other headlines, {topBat} made {topRuns}, and somebody's found Barney's shoe.
B: Quick, Dot, somebody's just switched on! | D: Hello. {team}, {score}, {overs} overs. Take your coat off, you're letting the cold in.
D: Another five overs folded and put away. {score}, and the run rate's {crr}. You could set a slow watch by it.
B: Sum it up in one word! | D: {score}. That's not a word, but it's quicker than one.
D: Runs per over, {crr}. Wickets down, {wkts}. Top score, {topBat} with {topRuns}. Blood pressure, normal for the time of life.
B: {team} are {score}! What does that tell you? | D: That it's {overs} overs in, and you can read. I'm pleased on both counts.
D: If you drew this innings on a graph it'd say {score} after {overs}, and there'd be a tea ring on it.
B: Who's having the best of it, Dot? | D: With the bat, {topBat}, {topRuns}. With the ball, {bestBowl}, {bestW} for {bestR}. With the cake, you.
D: {overs} overs of it so far. {team} {score}. I've got it all in my notebook, next to a recipe for chutney.
B: How would you describe the innings? | D: {runs#run} long and {wkts#wicket} deep. You could swim in it.
D: A word from the scorer: {team} {score}, {crr} an over. And a second word from the scorer: could Barney stop leaning on the desk.
B: {overs} overs, Dot! Sing it! | D: I won't. {team} {score}. That's as musical as it gets.
D: If anybody asks, it's {score}. If they ask again, it's {crr} an over. If they ask a third time, it's Barney.
B: Give me two facts and a rumour! | D: {team} are {score}. {topBat} has {topRuns}. Somebody's eaten the producer's lunch.
D: {overs} overs, {wkts#wicket}, {runs#run}. I've put the kettle down as a talking point, in case we run out.
B: Who's top of the list? | D: {topBat}, {topRuns} from {topBalls#ball}, the best of them so far. {team} {score}. They've had help, but not a lot.
D: Mark your cards. {score}, {overs} overs, {crr} an over. I like marking cards. It's the nearest I get to art.
D: {overs} overs, {team} {score}. That's what the board says, and I can't find anything to argue with, and I've looked.
B: Score, please, Dot! | D: {score}, off {overs} overs. That'll be two pounds forty.
D: {team} {score}. {topBat} has {topRuns} from {topBalls#ball}. {bestBowl} has {bestW} for {bestR}. There's two people who won't be paying for supper.
B: What do we know so far? | D: {score}, {crr} an over, and that you can't eat a pasty quietly.
D: After {overs} overs, {score}. I say it out loud every so often. It stops it getting away.
B: How's it all looking? | D: {team} {score}, and {topBat} top scorer with {topRuns}. From where you're sat it's looking like the back of my head.
D: {overs} overs, {crr} an over. If that was a taxi meter, you'd be watching it, but you'd not be getting out yet.
B: Headline, Dot! | D: "{team} {score}." | B: And underneath? | D: "Local commentator spills soup."
D: {runs#run}, {wkts#wicket}, {overs} overs. I've checked it with the scorer, and the scorer was quite short with me.
B: Fill us in, Dot! | D: {score}, with {overs} overs gone. {topBat} has {topRuns}. The rest have chipped in like people at a leaving do.
D: This is where I'm meant to say where we are. {team} {score}. {crr} an over. Third floor, second door on the left.
B: {overs} overs! And how's the bowling? | D: {bestBowl} has {bestW} for {bestR}. For a bowler that's as good as flowers.
D: Going round the shelves, then. {topBat}, {topRuns}. {bestBowl}, {bestW} for {bestR}. {team}, {score}. And something at the back that's been there since spring.
B: Is {crr} an over good? | D: It's {crr} better than nothing, Barney. {score}. It'll have to do till the next one.
D: {overs} overs gone by. {score}. That's the kind of thing you could tell a stranger on a bench, and they'd move along a bit.
B: I've run out of fingers, Dot! | D: {score}. {overs} overs. You ran out in the first five minutes.
D: {team}, {score}. {topBat} has made {topRuns} of those, and I've made two pots of tea. We've all been busy.
B: What's it say on the tin? | D: {score}, {overs} overs, {crr} an over. Store in a cool dry place.
D: A quick look in the mirror. {overs} overs gone, {score}. Nobody's got anything in their teeth.
B: Numbers, numbers, numbers! | D: {score}, {overs}, {crr}. If that comes up on a raffle ticket, I want half.
D: {score} from {overs}. {bestBowl} has {bestW} of the wickets for {bestR}, and has asked me to say it slowly.
B: Has anybody been keeping score? | D: Two people and a computer, Barney. They all say {score}. I'd go with that.
D: For anybody doing the ironing, it's {team} {score}, {crr} an over. You've missed a bit on the collar.
B: Where would you put the marker, Dot? | D: On {score}, after {overs} overs. Then I'd put the lid on it, because you've bent the last three.
D: {overs} overs. {team} have {runs#run}, and they've used up {wkts#wicket} getting them. I've known worse bargains. I bought a canoe once.`,
  "sum.chase": `
D: {overs} overs gone in the chase. {team} {score}, needing {need} from {ballsLeft}. That's {rrr} an over, and they've been going at {crr}. You can hear the gears.
B: Where's this chase, Dot? | D: {score} after {overs}. {need} more from {ballsLeft#ball}. Required rate {rrr}. It's a sum with a crowd watching.
D: Stock check. Target {target}. {team} {score}. {need} still to find from {ballsLeft}. {topBat} has {topRuns}.
B: The chase after {overs} overs! {score}! | D: {need} from {ballsLeft}, {left#wicket} left. Somebody hide the good cups.
D: {need} to win from {ballsLeft}. They're scoring at {crr} and they need {rrr}. Put those two numbers in a room and see who comes out.
B: Are {team} winning this? | D: They're {score} chasing {target}. {need} from {ballsLeft}. Ask me when it's finished. I'm very good at that bit.
D: {team} {score}, target {target}, {need} needed at {rrr}. {topBat} has the most of them, with {topRuns}.
B: {overs} overs into the chase! | D: {score}. {need} from {ballsLeft}, {rrr} needed. Best with the ball so far, {bestBowl}, {bestW} for {bestR}.
D: Nearly there, or nowhere near? {score}, chasing {target}. {need} from {ballsLeft#ball}. You decide, I've got a crossword.
B: State of the chase! | D: {score}. {topBat} {topRuns}. {need} to win from {ballsLeft}. Wake whoever's next to you.
D: {team} {score} after {overs}. {need} more needed. The rate's {rrr}, and there's not a sandwich being eaten anywhere.
B: Do the sums for us, Dot! | D: {target} to win, {runs} made, {need} to go, {ballsLeft} balls. You could have done that yourself with a pencil and a quiet room.
D: The chase, for those hiding behind the settee: {score}, and {need} wanted from {ballsLeft}.
B: They want {need} more! | D: The target is {target}, and they have {runs}. You do the taking away. {ballsLeft#ball} left to do the rest.
D: {overs} overs of the chase gone. {need} from {ballsLeft}. The asking rate's {rrr}, and it's not asking politely.
B: How many do they need? | D: {need}. | B: How many balls? | D: {ballsLeft}, and {left#wicket}. It's like being interviewed by a parrot.
D: The bowling side have {score} to look at and {need} to protect. {bestBowl} has {bestW} for {bestR}. They'll take more of that, please.
B: {team} are {score}! | D: And the target's {target}. Between those two numbers there's {ballsLeft#ball} and a lot of swallowing.
D: The equation: {need#run}, {ballsLeft#ball}, {left#wicket}. Barney's trying to solve it for biscuits.
B: What's the word from the middle? | D: {need} from {ballsLeft}. It's not a word, but they're both saying it.
D: Target {target}, score {score}. I've drawn a little picture of it for Barney, with a ladder and a snake.
B: Give me the required rate! | D: {rrr}. | B: Give me something nicer! | D: {topBat} made {topRuns}.
D: They've had {overs} overs at it. {team} {score}, {need} short. That's near enough to dream about and far enough to trip.
B: Would you rather have the runs or the ball? | D: I'd rather have the ball. {need} to defend, {ballsLeft} to do it in, and {left#wicket} to find.
D: Scoring at {crr}, needing {rrr}. Those two numbers ought to be introduced.
B: So where does that leave us? | D: It leaves {team} on {score} and wanting {need}. It leaves me wanting a cushion.
D: {need} more. {ballsLeft} balls. You could write that on a postage stamp, and somebody in there probably has.
B: Read it out again, Dot! | D: {score}. {need} from {ballsLeft}. It hasn't changed since I said it to myself.
D: {score} against a target of {target}. {need} to find, {ballsLeft#ball} to look for them in, and Barney's no help. He can't find his glasses.
B: What are the numbers saying? | D: {need} from {ballsLeft}, at {rrr} an over. They're not saying it very loudly, but I can hear them.
D: That's {overs} overs of this chase. {topBat} made {topRuns}, {bestBowl} took {bestW} for {bestR}, and the rest of the story needs {need#run} or {left#wicket}.
B: Chalk it up, Dot! | D: {team} {score}. Still wanted, {need}. Still to come, {ballsLeft#ball}. Still in the tin, one.
D: They need {need}, and they've {left#wicket} to spend on them. It depends how careful they are with money.
B: {rrr} an over! Would you fancy it? | D: Bowling at it, yes. Batting at it, I'd have a sudden sore back.
D: Target {target}. {team} {score}. That leaves {need#run}, and {ballsLeft#ball}, and one nervous coach walking round and round a bin.
B: How far now, Dot? | D: {need}. You sound like the back seat of a car.
D: {score} after {overs} overs. {need} to go at {rrr} an over. It's like packing a case. It'll all go in, or somebody's leaving their boots behind.
B: What's left in the cupboard? | D: {left#wicket}, {ballsLeft#ball}, and {need#run} to make out of it. I've cooked with less.
D: {team} need {need} from {ballsLeft}. {topBat} has made {topRuns}, and the bowlers have got every one of them written down.
B: Quick update! | D: {score}, needing {target}. {rrr} an over. I'd have been quicker, but you were in the way of the board.
D: {need} still wanted. {ballsLeft} balls to get them. It's not a riddle, but there's people out there frowning at it like one.
B: {score}! Are they on time? | D: They've been going at {crr}, and they need {rrr}. If it was a train, there'd be an announcement by now, one way or the other.
D: This is the chase at {overs} overs. {score}. {need} more. I've sharpened a pencil, and I've got nothing to do with it. I just felt I should.
B: Whose chase is it, Dot? | D: {topBat} has {topRuns} for one lot, {bestBowl} has {bestW} for {bestR} for the other. You could toss a coin, but we've done that.
D: They came out wanting {target}. They've got {runs}. So that's {need} on the shopping list, and {left#wicket} in the purse.
B: Break it to me gently! | D: {need}, from {ballsLeft}, at {rrr}. There. It didn't hurt, did it? It might later.
D: {ballsLeft#ball} left, {need#run} wanted, {left#wicket} standing. If you say it like a nursery rhyme, it's quite soothing.
B: Tell me about the chase! | D: Once upon a time there was a target of {target}. {team} got to {score}. The next page is stuck together.
D: {overs} overs into this chase, {score}. {rrr} an over from here. It's a hill of some sort. I've seen people picnic on hills, and I've seen people roll down them.
B: And what's the other lot after? | D: {left#wicket}, or for {ballsLeft#ball} to go by with something left over from {need}. They're not fussy which.
D: {need} to get. When there's a chase on, you say that number so often it stops being a number. It's more like the name of a relative.
B: How are we doing? | D: "We" are eating a flan. {team} are {score}, chasing {target}, with {ballsLeft#ball} left.
D: At the moment it's {score}, and they want {target}. {bestBowl} has {bestW} for {bestR}, and is standing there like somebody guarding a bridge.
B: Is {rrr} an over a lot? | D: It's nothing, if you're sitting down. {need} from {ballsLeft}. Out there it's got a bit more weight in it.
D: {score}. {need} away. You don't look at all of it at once. You look at the next bit, and hope there's nothing on the path.
B: Shout it out, Dot! | D: I've never shouted a score in my life. {need} from {ballsLeft}. You can do the shouting. You've brought your own.
D: Chasing {target}, {team} have reached {score}. {left#wicket} left in the box. You'd want to go easy with them. They don't do refills.
B: Can I have it as a postcard? | D: "{score}. Need {need}. {ballsLeft} balls. Food good. Wish they'd bowl a yorker."
D: That's {overs} overs. {need} needed at {rrr}, having gone at {crr}. There's two people whispering on the balcony, and they've both looked at the clock.`,
  "sum.red": `
D: {overs} overs in this innings now. {team} {score}, at {crr} an over. {topBat} has {topRuns}. Nobody's in a hurry, and quite right.
B: Shall we do the score, Dot? | D: {team} {score} from {overs} overs. {bestBowl} has {bestW} for {bestR}. We've done the score. Have a biscuit.
D: {score} after {overs}. In this form of the game that's a sentence, not a paragraph.
B: {overs} overs! {score}! | D: {topBat} {topRuns} from {topBalls#ball}. It's coming along like a good stew.
D: For those who've been to work, come home and had their tea: {team} {score} after {overs} overs. {topBat} leads with {topRuns}.
B: And how do we sum that up? | D: {score}. {crr} an over. I've had slower baths, but not many.
D: A look at the board. {team} {score}, {overs} overs. {bestBowl} the pick of them with {bestW} for {bestR}, and Barney the pick of the buffet.
D: {overs} overs, {runs#run}, {wkts#wicket}. Long-form cricket. You could knit a jumper to it, and Horrie has.
B: What's the shape of this innings, Dot? | D: {score}, at {crr}. Sort of pear.
D: Checking in on {team}: {score} from {overs}. {topBat} is top with {topRuns}. Checking in on Barney: asleep with his eyes open.
B: Give us the headlines, Dot! | D: {team} {score} after {overs} overs. {topBat} {topRuns}. The weather's next, and Barney's got the map upside down.
D: {overs} overs in the book, {score}. {bestBowl} has {bestW} for {bestR}. If this were a novel we'd have just found out who owns the house.
B: {score}! Where does the time go? | D: Into the {overs} overs, Barney. That's exactly where it goes.
D: {team}, {score}, {overs} overs. {topBat} made {topRuns} of those, and nobody was in a rush. I've had lodgers like that.
B: Update, please, Dot! | D: {team} {score}, {overs} overs. It's changed since the last time you asked, but not so you'd need to sit down.
D: {overs} overs. {team} {score}. {topBat} has the most with {topRuns}. Water the plants, feed the cat, we'll still be here.
B: {crr} an over! Is that quick? | D: It's as quick as it needs to be. {score}. There's no prize in this game for getting there early.
D: The state of the innings is {score}, after {overs}. The state of Barney is much the same as it was.
B: I've lost count, Dot! | D: {score}. {overs} overs. {bestBowl} has {bestW} for {bestR}. I've written it on your hand, for next time.
D: {team} {score}. In five-day cricket you don't read the score, you visit it, like a relation.
B: {overs} overs! How do the bowlers keep going? | D: Stubbornness and liniment. {score}. {bestBowl}, {bestW} for {bestR}.
D: {runs#run} on the board, {wkts#wicket} down, {overs} overs bowled. It's like a jigsaw. You do the edges first, and somebody's always sat on a piece.`,
  "chase.red": `
D: {need} more to win for {team}, {left#wicket} left. In a five-day match that can take an hour or a lifetime.
B: {need} needed in the last innings! | D: Fourth-innings runs weigh double. Ask anyone who's tried to carry some.
D: {team} want {need} more. {score}. It's an old pitch and an old story, and I never know how it ends.
B: {need} to get! Who's your money on? | D: My money's in the tea urn fund, where it's safe.
D: Fourth innings, {need} wanted. This is where the pitch starts answering back.`,
  "chase.steep": `
D: {need} from {ballsLeft}, that's {rrr} an over. They'll need a following wind and possibly a map.
B: {rrr} an over, Dot! Is it on? | D: Mathematically. So is me winning the pole vault.
D: The rate's {rrr}. There's a time for sensible cricket, and it was about an hour ago.
B: {need} from {ballsLeft}! | D: You don't need a plan now, you need a tail wind and a short boundary.
D: They want {rrr} an over. I've seen it done. I've also seen a dog drive a tractor. Neither ended well for me.`,
  "chase.easy": `
D: {need} needed from {ballsLeft}. Barring locusts and showing off, {team} should be all right. It's the showing off I'd watch.
B: {team} are cruising! | D: {rrr} an over is all they need. That's when somebody plays a shot they saw on a poster.
D: {need} from {ballsLeft#ball}. You could get those in singles and send a postcard.
B: Is it in the bag, Dot? | D: Never say bag. I said bag in a semi-final once and we lost by one run and a dog.
D: {need} to get. This is the part of a chase where batters start thinking about dinner. That's when I liked bowling to them.
B: Surely from here, Dot! | D: Surely is a very dangerous word. {need} from {ballsLeft}.
D: Only {rrr} an over wanted. You'd back them. You'd also not leave yet.`,
  "chase.mid": `
D: {need} from {ballsLeft}. That's what I call a proper chase. Everybody's still talking and nobody's making sense.
B: It's in the balance! | D: {need} to get, {left#wicket} to get them with. I wouldn't bet your tie on it, and I'd love to be rid of your tie.
D: {rrr} an over needed. It's right on the edge where brave and daft look exactly the same.
B: Who's favourite? | D: Whoever panics second.
B: {need} from {ballsLeft}! What are they saying in the middle? | D: "Did you want chips tonight?" It's never about the cricket.
D: {need} wanted at {rrr}. It's not hard and it's not easy. It's like carrying a full bath.
B: Do you feel confident? | D: I feel {need} short, from {ballsLeft}. That's as far as feelings get you.`,
  "tense": `
B: {need} from {ballsLeft}! I've stopped breathing! | D: I noticed. It's been lovely.
D: {need} needed, {ballsLeft#ball} left. Nobody go to the kitchen.
B: I can't watch, Dot! {need} from {ballsLeft}! | D: You're paid to watch. I'm paid to stop you narrating with your eyes shut.
D: {need} from {ballsLeft}. My knee's going, my cup's going, and I'm meant to be the calm one.
B: Heart like a drum! | D: {need} to win. Mine's more of a tambourine.
D: {score}. {need} from {ballsLeft}. This is why people learn to love this silly game.
B: {ballsLeft#ball} to go! {need#run} to win! | D: Say it quieter. It might run away.
D: {need} from {ballsLeft}. Every person in the ground has just remembered they're a coach.
B: Tell me it'll be all right, Dot! | D: It'll be all right for somebody.
D: Here we are then. {need#run}, {ballsLeft#ball}, {left#wicket}. That's the whole of cricket boiled down to a cupful.
B: {need} off {ballsLeft}! My tie's come undone! | D: It was never done, Barney. Watch the ball.
D: {need} wanted, {ballsLeft} to get them. I once bowled in a finish like this and I can still taste the glove I was chewing.`,
  "tense.wkt": `
B: {need} to win, {left#wicket} left! | D: It's not the time, Barney. It's courage they're counting now.
D: {need} wanted, {left#wicket} standing. One good ball does it for one lot, a couple of good hits for the other.
B: How do you bat at a time like this, Dot? | D: One ball at a time, and never look at whoever's padded up. Or used to be.
D: {score}, chasing {target}. Down to the last few, the rest of them pacing, and nobody in that dressing room allowed to change seats.
B: {need} more, Dot! I've bitten through my pencil! | D: That's mine. Yours is behind your ear.
D: {left#wicket} left and {need} to get. You could hear a scone drop.
B: {bowl} to {bat}! {need} to win! | D: Every field change takes a year. I was a captain in one of these. I went in with brown hair.
D: {need}. They keep getting smaller, those numbers, and they keep getting heavier.
B: One mistake, Dot! | D: Don't say it out loud, Barney. The bat can hear you.
D: {score}. I've seen last pairs do this. I've seen last pairs not do this. I've never once seen anybody enjoy it.
B: I want them to win and I want them to lose! | D: That's called being neutral. It's terrible, isn't it?
D: {bat} on strike, {need} needed. In the nets everybody can bat. This is where you find out who meant it.
B: {need}! {left#wicket}! My hands are all clammy! | D: Then let go of my sleeve.`,
  "tense.last": `
B: One ball left! {need} to win! ONE BALL! | D: Well, go on then. Nobody say a word.
D: {need#run} to win, one ball to come. I've waited all day for this and now I'd like to go home.
B: It's come down to the very last ball! {need} needed! | D: Hold my hand, Barney. Not that one, that one's got the scone.`,
  "tense.one": `
B: {need#run} to win, Dot! | D: One good push, and everyone can have their fingernails back.
D: {need} needed. {ballsLeft#ball} to get it. Don't be clever. Nobody be clever.
B: {need}! Just {need}! | D: Hardest bit of the day. It always is.`,
  "drought": `
D: {dry} balls since the last boundary. The rope's getting lonely.
B: No boundary for {dry} balls! | D: The ball boys have started a card game.
D: {dry} balls without a four or a six. {score}. It's a grind. I like a grind. You get to the coffee eventually.
B: Bit of a quiet patch, Dot. | D: {dry} balls without a boundary. Tell the listeners about your holiday. No, don't, they've suffered enough.
D: They've not found the boundary in {dry} balls. It's in the same place it was. It's the big white line, or Horrie wants his paint back.
B: I could murder a boundary! | D: {dry} balls since the last one. You could murder a pork pie as well, and there's more chance.
D: {dry} balls and no boundary. That's {bowl} and friends doing the sort of work nobody writes songs about.
B: Somebody do something! | D: Somebody is. {dry} balls without a boundary is something. It's just not something for you.
B: {dry} balls, Dot, and not a boundary! | D: I know. I've been tapping them out on the desk. It's practically a samba.
D: {dry} balls without a boundary. The rope's starting to take it personally.`,
  "death": `
B: Last few overs, Dot! Time to swing! | D: Horrible time to be a bowler. It's like being a coconut at the fair.
D: Business end of the innings. {score}. Everything goes in the air now, including common sense.
B: Here comes the slog! | D: We say "acceleration" these days, Barney. It means the slog.
D: You bowl your yorker, you miss by a foot, and it's a memory. Then you've got to do it five more times.
B: Crash, bang, wallop time! | D: Two of those are my hips.
D: These are the overs where bowlers earn their money and lose their hair.`,
  "welcome": `
B: Hello, hello, and welcome! Barney Trundlewick here, and beside me, armed with a flask and forty years of grudges, it's Dot Hathersedge! | D: Good day, everyone. I've brought a cushion. That's how long I expect him to talk.
B: Welcome to the cricket! I'm Barney Trundlewick, and this is the great Dot Hathersedge, who's taken more wickets than I've had hot dinners! | D: Not possible, Barney. I've seen you with a hot dinner.
D: Good day. I'm Dot Hathersedge. I used to bowl. This is Barney Trundlewick. He used to be quiet, I'm told, but there are no records. | B: Welcome, everybody! It's {team} and {opp}, and I'm already hoarse!
B: Pull up a chair, everybody! Barney Trundlewick with you, Dot Hathersedge on my left, a fruit cake on my right! | D: I'm the one with more nuts in.
D: Welcome, all. {team} against {opp}. You've got me, Dot Hathersedge, for the cricket, and Barney Trundlewick for the volume. | B: HELLO! | D: There it is.
B: Good day and welcome! {team}, {opp}, and me, Barney Trundlewick, with Dot Hathersedge! | D: He said my name last and himself fourth. For Barney that's modesty.
B: We're on the air! Barney Trundlewick and Dot Hathersedge with you for {team} against {opp}! | D: We've been on the air for ten minutes, Barney. They've heard about your feet.`,
  "toss": `
B: The coin's come down and {tossWin} have won it! | D: That's the only bit of cricket you can win with your eyes shut.
D: {tossWin} win the toss. I called heads for eleven years. My record was dreadful but my thumb was magnificent.
B: {tossWin} win the toss, Dot! Does it matter? | D: If you win the match it was fate. If you lose it was only a coin.
B: Up it goes, down it comes, and {tossWin} win the toss! | D: Best bit of athleticism we'll see all day, that coin.
D: {tossWin} have won the toss. Now they've got to decide what to do, and then spend all day pretending they were sure.
B: The toss goes to {tossWin}! | D: I lost nine in a row once. They made me toss a different coin. Then they made me toss a different captain.
D: It's {tossWin} who win the toss. Horrie says it's a good one to lose. Horrie says that about most things.`,
  "open.first": `
B: Here we go! {team} to bat, and I've got my good pencil out! | D: He's got a pencil. That's nearly a job.
D: {team} are batting. Clean page, sharp pencil, new ball. Nobody has made a mistake yet. Enjoy it, it won't last.
B: Off we go, Dot! {team} with the bat! | D: My favourite moment, this. Everyone's a genius until about ten past.
D: {team} go in first. Somewhere in that room someone's putting their left pad on their right leg and hoping nobody saw.
B: {team} to bat first! Butterflies, Dot? | D: Moths, at my age.
D: Here come {team} to start us off. Always look like you know what you're doing for the first over. After that people have made up their minds.
B: First ball coming up, and I've never been readier! | D: Your headphones aren't plugged in, Barney.`,
  "open.fourth": `
D: Last innings. {team} need {target}, and the pitch has had days to think about it.
B: {target} to win, Dot! | D: It's only a number. It gets bigger every time you look round at it.
B: {team} need {target} in the last innings! | D: It'll be on the big board, on the small board, and on the inside of their eyelids.
D: {target} for {team} to win it. Bowlers have been scuffing up this pitch since the first morning, and now they'd like their money back.`,
  "open.chase": `
B: So it's {target} to win for {team}! | D: It's a simple game, a chase. You want one more than they did. The trouble's all in the getting.
D: {team} need {target}. Everyone in that dressing room has done the division by now, and at least one has got it wrong.
B: {target}, Dot! Get-able? | D: They're all get-able, Barney. That's what they say in the taxi there.
D: {target} is the number. Write it on your hand. Barney has, and he's got soup on it already.
B: {team} to chase {target}! Any advice, Dot? | D: One at a time, and don't look at the scoreboard. They'll all look at the scoreboard.
D: {target} to win. The first lot had all the fun of not knowing. This lot know.
B: Round two! {team} want {target}! | D: Tighten your laces and loosen your collar, Barney.`,
  "open.red": `
D: New innings. {team} to bat. Take the roller off, chase the birds away, and we go again.
B: {team} are in, Dot! | D: A long stand in the field ahead for somebody. I hope they've got good socks.
D: {team} with the bat. In a match this long the first hour's for the bowlers, or so the bowlers tell each other.
B: Fresh innings, fresh legs! | D: Speak for yourself.
B: Here we go again! {team} batting! | D: Openers in, gloves clean, not a run on the board. It won't last.
D: Innings underway for {team}. Plenty of time. That's what you say at the start. Later on you say other things.
B: A new innings is like a new notebook, Dot! | D: And by lunch somebody's spilled tea on it, and it's you.`,
  "break.big": `
D: That's the innings. {team} finish {score}, and {topBat} made {topRuns} of them. The other lot have gone very quiet and very thoughtful.
B: {score}! That's a whopper! | D: It is. {topBat} {topRuns}, {bestBowl} {bestW} for {bestR}. Get the kettle on, and make it a big one.
D: {score}. {topBat} with {topRuns}. If you're batting next, I'd have the soup and not the pie.`,
  "break.mid": `
D: So that's it, {team} {score}. {topBat} top scored with {topRuns}, and {bestBowl} took {bestW} for {bestR}. Tidy your boxes, we'll have a cup of tea and do it all the other way up.
B: Halfway! {score}! | D: {topBat} {topRuns}. {bestBowl} {bestW} for {bestR}. It's the sort of total that gives both captains wind.
D: {score} is the total. Is it enough? Yes, no, and pass the milk.
B: {team} finish on {score}! What's par here? | D: Nobody has ever known what par is, Barney. We say it to sound busy.
D: End of the innings, {score}. {bestBowl} with {bestW} for {bestR} has earned first go at the sandwiches.
B: That's the innings done! {score}! | D: {topBat} {topRuns}, {bestBowl} {bestW} for {bestR}, Barney four sandwiches. Impressive figures all round.
D: {team} close on {score}. One half of the story told, and nobody's read the ending. Go and stretch.`,
  "break.small": `
D: {team}, {score}. That's not a total, it's a phone extension. But I've defended less, and I've lied about it since.
B: Only {score}, Dot! | D: {bestBowl} did the damage, {bestW} for {bestR}. It isn't over. I've seen people trip on a flat floor.
D: {score} all told. {topBat} made {topRuns} of them and will be wanting a word with the rest.
B: {score}! Not many, Dot! | D: No. But I'll tell you who's not laughing, and that's whoever has to open the batting next.
D: {team} have finished on {score}. A small total's a funny thing. It looks tiny until you've lost two wickets.
B: So {score} it is! | D: {bestBowl}, {bestW} for {bestR}. That's a good day out. {topBat} made {topRuns}, which is a good day out in bad company.`,
  "break.red": `
D: That closes the innings. {team} {score}. {topBat} {topRuns}, {bestBowl} {bestW} for {bestR}. Stretch your legs, everyone. Not you, Barney, you'll pull something.
B: Innings done, {score}! | D: {topBat} with {topRuns}, {bestBowl} with {bestW} for {bestR}. That's a chapter. Mark your page.
D: {score}, and the players come off. In five-day cricket you never say goodbye, you say see you after the roller.
B: That's the end of that innings! | D: {score}. {bestBowl} {bestW} for {bestR}. {topBat} {topRuns}. Boots off, feet up, ten minutes.
D: {team}, {score}. You put it in the book, you turn the page, and somebody else has to go and find their pads.`,
  "end.runs": `
B: It's all over! {winner} have won by {margin#run}! | D: Shake hands, count the bails, somebody wake Horrie. Top score, {mBat} with {mRuns}. Best bowling, {mBowl}, {mW} for {mR}. Well played, all of them.
D: {winner} by {margin#run}. {mBat} gave us {mRuns}, {mBowl} took {mW} for {mR}, and Barney gave us a headache. | B: And I'd do it all again tomorrow!
B: {winner} win it! {margin#run} in it at the end! | D: All that arithmetic and that's the answer. Best with the bat, {mBat}, {mRuns}. Good night from me, and turn the urn off, somebody.`,
  "end.any": `
B: And {winner} have won it! | D: They have. Unplug the urn, Barney. | B: Which one's the urn? | D: The one that isn't listening to you.
D: {winner} are the winners. Fold up the chairs, find the lids, and thank you for your company.`,
  "end.runs.big": `
B: {winner} win by {margin#run}! That's a thumping! | D: That's not a win, that's a removal. {mBat} {mRuns}, {mBowl} {mW} for {mR}. Be kind to the other lot on the bus.
D: {margin} runs. {winner} weren't pushed. {mBowl} took {mW} for {mR} and {mBat} made {mRuns}. I've had closer games against my nephew, and he's a gate.`,
  "end.close": `
B: THEY'VE DONE IT! {winner} win by {marginText}! I've lost my voice, my pencil and both my shoes! | D: Under the desk. All of them. What a finish. {mBat} {mRuns}, {mBowl} {mW} for {mR}, and not one dry palm in the place.
D: {winner}, by {marginText}. That's a whisker. That's half a whisker. Somebody lost that match by the width of a good night's sleep. | B: I need a biscuit and a blanket! | D: You've earned the biscuit.
B: {winner} by {marginText}! | D: You sit through a hundred ordinary days for one like that. I wouldn't change any of them. Well, some of the lunches.`,
  "end.wkts": `
B: {winner} win by {margin#wicket}! | D: Job done, bats up, pads off. {mBat} {mRuns}, {mBowl} {mW} for {mR}. Thank you for your company. It was better than his.
D: And that's that. {winner} home by {margin#wicket}. {mBat} the best of the batting with {mRuns}. | B: Until next time, everybody! Mind how you go! | D: Mind the step, Barney. No. There he goes.
B: They've got them! {winner} by {margin#wicket}! | D: {mBowl} took {mW} for {mR}, {mBat} made {mRuns}, and I took a second slice when nobody was looking. Good day all round.`,
  "end.wkts.big": `
B: {winner} by {margin#wicket}! They've done that at a canter! | D: With wickets left over. You could wrap a few up and take them home. {mBat} {mRuns}, {mBowl} {mW} for {mR}.
D: {margin} wickets in hand. Half of that batting side only came for the lunch. Well played, {winner}.`,
  "end.innings": `
B: {winner} by an innings and {margin#run}! | D: They only had to do half the work. That's what we call efficient, and the other side call something else. {mBat} {mRuns}, {mBowl} {mW} for {mR}.
D: An innings and {margin#run}. {winner} batted once and that was plenty. I've been on dates like that.`,
  "end.tie": `
B: It's a TIE! It's a tie! Nobody's won! Everybody's won! What do we do? | D: We put the kettle on, Barney. That's the rarest thing in the shop, that is. Level after all that.
D: A tie. All those balls, all that running about, and not a run between them. I could kiss the scorer. I won't. | B: The scorer's moved away, Dot.`,
  "end.draw": `
B: So it's a draw! | D: People ask how you can play that long and nobody wins. I say you've never been to a family barbecue.
D: Match drawn. Both sides can go home and explain how they were about to win it. I've done it. You need a pencil and a brave face.
B: A draw! Shake hands! | D: There's no shame in it. Some of my best friends are draws.`,
  "end.none": `
D: No result. We've had cake, we've had conversation, and we've very nearly had some cricket.
B: No result! What do we tell people? | D: Tell them it was lovely, and they should have been here for the bit we did have.`,
  "win.hit": `
B: That's it! That's the winning runs! {team} have done it! | D: {bat} hit them, {team} wanted them, and I can finally let go of this cup.
D: And there are the runs. {team} get there, {score}. That's a chase, that is. That's how you leave a room.
B: Home! {team} are home! | D: {score}. Somebody hug somebody. Not me, I've got a hot drink.`,
  "bat.open": `
D: {newBat} to open. You need good eyes, quick feet and a very poor imagination.
B: Here's {newBat}! | D: Opening the batting. It's like answering the door when you know who's knocking.
B: {newBat}'s going in first! Brave, Dot? | D: Opening batters aren't brave. They've just never been told what else there is.
D: {newBat} opens up. Shiny ball, fresh bowlers, and nobody in before you to blame.`,
  "bat.new": `
D: {newBat} in now. Left, right, middle, look around the field like you've bought it.
B: In comes {newBat}! What are you thinking on that walk, Dot? | D: "Don't trip." It's ninety per cent of it.
D: Here's {newBat}. First ball's the longest. The second's not much shorter.
B: {newBat} to the crease! | D: The bowlers always look bigger from there. It's the angle. And the bowlers.
D: {newBat} takes guard at {score}. A very personal thing, a guard. Mine was mostly hope.
B: Good luck, {newBat}! | D: You can't wish them all luck, Barney. The bowlers have feelings.
D: {newBat} next. Gloves on, helmet on, and a last check that you've picked up your own bat.
B: Here comes {newBat}! Why do they all twirl their arms, Dot? | D: So that nobody looks at their knees.
D: So it's {newBat}, with {team} {score}. A good time to be sensible. We'll see if anyone's told {newBat}.
D: {newBat} to the middle. There's a lot of advice on the way out and none of it's any use.
B: It's {newBat}! | D: Say it with less surprise, Barney. It's been on the team sheet all day.
D: In walks {newBat}. Every fielder suddenly finds something interesting to say about nothing at all.
B: {newBat} on the way out! What do you do with your gloves, Dot? | D: You do them up, you undo them, you do them up. It's that or cry.
D: {newBat}, then. {score}. You check the light, you check the field, and you check nobody's put the wrong name on the board.
B: How long to settle in, Dot? | D: About forty balls. {newBat} may be lucky to get four of them for free.
D: Here's {newBat}. New batters look at the sky on the way out. It's not for the light. It's the last thing out there that isn't trying to get you out.
B: Let's have a big hand for {newBat}! | D: Two normal ones will do. They've got to hold a bat.`,
  "bowl.new": `
D: Fresh bowler, {newBowl}. New arm, new ideas, same old grass.
B: {newBowl} to have a trundle! | D: That's your surname, Barney. Don't cheapen it.
D: {newBowl} on for a bowl. The captain said "just give us a couple", which is how I once bowled nineteen.
B: Here's {newBowl}! | D: Watch the first ball. Half of them are a warm-up and the other half are a confession.
D: It's {newBowl} now. You mark out your run, you lick your fingers, you forget which end you're from. Lovely life.
B: The captain's thrown the ball to {newBowl}! | D: They always throw it at your shins. It's a test.
D: Here's {newBowl}. You take the cap off, you hand it over, and everybody can see what you did to your own fringe. That was a long summer.
B: {newBowl} to bowl! Nervous, Dot? | D: The first ball of a spell? Always. It's like ringing somebody up for a date.
D: {newBowl} measuring out a run-up. I used to pace mine twice. The second time I'd find my car keys.
B: Time for {newBowl}! | D: A change of bowling's like a change of pillow. Doesn't fix it, but you feel you've tried.`,
  "rain": `
B: Here comes the rain! {mins#minute} lost! | D: Covers on, kettle on, cardigan on. We've trained for this all our lives.
D: Rain. {mins#minute} gone. Horrie will be out there with the covers, talking to them.
B: Rain's stopped play, Dot! | D: Good. Now we can get some proper commentating done.`,
  "declared": `
B: They've declared! {team} have declared at {score}! | D: That's a captain saying "we've had enough, you have a go". I tried it once with the washing up.
D: Declared, {score}. It's a brave word, "declared". It sounds so certain and it's always a guess.`,
  "followon.yes": `
D: The follow-on is enforced. "Same again, please, and quicker." Ruthless. I like it.
B: They've got to bat again! | D: Straight away. It's like finishing the marathon and being shown the start line.`,
  "followon.no": `
D: Follow-on declined. They'll bat again themselves and give the bowlers a sit-down. As a bowler, I'd like that captain given a medal, or at the very least a scone.
B: No follow-on! | D: The bowlers will have voted. All of them, with their feet, in a bucket.`,
  "newball": `
B: The new ball's been taken! | D: Ooh, look at it. Shiny as a conker. I've gone all peculiar.
D: New ball. The old one goes in a box, having seen terrible things. The new one doesn't know yet.
B: New cherry, Dot! | D: Hard, red and full of promise. I was a bit like that once, minus the promise.`,
} as const;
