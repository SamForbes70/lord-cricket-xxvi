/**
 * Lines for the Brighton Dads and Lads (owner request 22; docs/pavilion/step13/BRIGHTON_DADS_AND_LADS.md), written for this
 * game. They are used only in a match that has the club, or one of its two redheads, in it, and are in a pool of
 * their own. They are recorded, with "Penwright" and with both full names wherever a redhead is named.
 *
 * {red} is the redhead the line is about, who has just done what the section says. Nobody else can ever fill it. The game is for
 * adults, and so are these.
 */
export const BRIGHTON_LINES = {
  "red.out": `
B: There goes the redhead, back to the shade. | D: Best place for that complexion, Barney.
D: {red} is out. | B: Ranga down! Somebody tell the fire brigade they can stand easy.
D: You can follow that head all the way to the rooms, can't you? | B: You can follow it from Geelong, Dot.
B: That's put the fire out. | D: Mind the steam.`,
  "red.wicket": `
B: Wicket to the redhead! | D: Never stand between a ranga and a set of stumps.
D: {red} strikes! | B: Red on top, and it strikes. That's not a bowler, Dot. That's a match.
D: Who got that one? | B: Look for the smoke.
B: They say redheads feel the heat. | D: The batter certainly did.`,
  "red.boundary": `
B: Bluey's hit that beautifully! | D: Bluey? | B: Red hair, Dot. In Australia that makes you Bluey. Nobody has ever explained why.
D: That was struck with some temper. | B: It's not temper. It's just the natural colour of the shot.
B: Red hot off the bat! | D: You've been saving that. | B: Since the toss.
D: Nothing ginger about that stroke. | B: Everything ginger about the rest of it, though.
B: That ball's gone to the fence to cool down. | D: So would you, if that head came at you.`,
  "red.catch": `
B: Caught by the redhead! | D: The ball saw something brighter than itself and went over for a look.
D: Safe hands, {red}. | B: Safe hands. Dangerous scalp.`,
  "red.bat": `
B: Why do redheads always ask for the shady end? | D: There isn't a shady end, Barney. | B: And that's why they're always so bloody cross.
D: It's a shame they make {red} wear a helmet. | B: Had to, Dot. Planes were trying to land.
D: What do you call a redhead with a bat and a temper? | B: Careful, Dot. | D: I was going to say, whatever they like.
B: Somebody asked me if {red} was born with that hair. | D: What did you say? | B: I said the poor bloody midwife wore welding goggles.
D: Is it red, would you say, or auburn? | B: At the hairdresser's it's auburn. At the cricket it's ranga.
B: You'd never lose {red} in a crowd. | D: You'd never lose {red} in a fog.
H: I've asked {red} to keep that head off my pitch. | D: Whatever for, Horrie? | H: Scorch marks.
B: They say a redhead steals a soul for every freckle. | D: Then {red} owns most of Melbourne.`,
  "red.bowl": `
B: The redhead's building up steam, Dot. | D: That's not steam, Barney. That's a warning.
D: The umpire's minding {red}'s cap. | B: At arm's length, I hope. You'd want tongs.
B: {red} at the top of the run. Did anybody bring marshmallows? | D: Put the stick down, Barney.
D: Does red hair help a bowler, do you think? | B: Ask the batter. Loses the ball in the glare every time.
B: In the old days a town lit a fire on the hill to warn people. | D: And now? | B: Now they just give {red} the ball.
B: How many redheads does it take to change a light bulb? | D: Go on. | B: None. They just take the cap off.`,
  "red.both": `
D: Two Penwrights in one match. | B: And no hat big enough for either. Imagine the sunscreen bill, Dot.
B: Two Penwrights in the one game. That's not cricket, that's a fire hazard. | D: It's a total fire ban, Barney. Nobody told the Penwrights.
D: If both the Penwrights bat together, what do we call that? | B: A back burn.`,
  "bright.cap": `
D: Why are the Brighton caps pink? | B: The ball was pink and the blue ones had sold out. That's not fashion, Dot. That's stocktaking.
B: Baggy pink, Dot, with your first season sewn on it. | D: Handy. Some of the dads can't remember theirs.
B: Pink cap, pink ball, pink nose. | D: In that order? | B: Depends how Saturday night went.
D: I rather like a baggy pink. | B: I had a baggy pink once, Dot. It was white till I did my own washing.`,
  "bright.club": `
D: Founded in 1842, Brighton. | B: And there's a couple of the dads still waiting for a bat.
B: Every year it's Dads against Lads for the Champions Trophy. | D: Who won? | B: The Lads, first season back. The Dads say that's bollocks, and have asked to see the paperwork.
D: I saw one of these dads stretching before play. | B: That wasn't stretching, Dot. That was the poor old bugger reaching for the esky.
B: In their own league you retire when you get to fifty. | D: Fifty runs? | B: The lads say runs. The dads say years.
D: Thirty-five overs a side, they play at home. Sundays, twelve till five. | B: Perfect. Hungover at noon, sober by drinks, and back on the piss by stumps.
D: Brighton's Club XI won its first flag in 1929/30. | B: And I believe one of the hangovers is still going.
B: Best sledge I ever heard, a lad to his dad: "Bend your back!" | D: And what did the dad say? | B: "I did, son. Nineteen ninety-eight. Bastard never came back."
B: I knew a bloke whose wife said, it's me or Sunday cricket. | D: That's sad, Barney. | B: It was. He missed her terribly, some Mondays.
D: How did that friend of yours get on with the divorce? | B: She got the house, he got the kit bag. Both of them reckon they robbed the other one blind.
D: Who buys the beers at Brighton? | B: Whoever drops the most catches. That's why the dads have a tab.`,
} as const;

/**
 * Below the belt: the owner's own joke about the two redheads, as innuendo. Kept apart from everything above so that it can come
 * out in one go, and never said about anyone who is under 18 on the day of the match.
 */
export const CHEEKY_RED_LINES = `
B: The dressing room says it's the same fire downstairs as up, with {red}. | D: The dressing room should learn to look at the bloody ceiling.
D: A listener asks if the collar matches the cuffs, with {red}. | B: Matches? Dot, you can see those cuffs from the highway.
B: Those are the only cricket trousers in the country with a smoke alarm in the front. | D: {red}'s? | B: New batteries every April.
D: Why does the box in {red}'s kit bag say heat resistant? | B: Because the last poor bastard melted.
B: {red} doesn't go in for waxing, I'm told. | D: No? | B: No. Just rings the fire brigade and books a back burn.
D: I'm told it's a bushfire behind a picket fence, {red}, below the belt. | B: Total fire ban from the navel down, Dot.
H: I offered {red} a tidy-up down there with the small mower. | D: Horrie! | H: Couldn't do it. That's not couch grass, that's copper wire. Buggered the blades.
D: Another letter. Is {red} a natural redhead? | B: There's one way to find out. | D: There is bloody well not going to be one way to find out.
B: A mate of mine swore there was a fox loose in the changing room. Scared the shit out of him. | D: And was there? | B: No. {red} had dropped the towel.
D: I see {red} goes out to the middle with a box and a fire blanket. | B: And a bloody big sign saying stand well back.
B: You've heard of the burning bush, Dot. | D: Don't you dare. | B: I'm only saying Moses would have felt at home changing next to {red}.
B: Somebody told {red} to tidy up downstairs for the team photo. | D: Who can see downstairs in a team photo? | B: In that one? It was glowing through the whites.`;

/** The switch for those lines, one for each of the two. Set either to false and they are never said about that person. */
export const CHEEKY_RED_LINES_ON: Readonly<Record<string, boolean>> = { "Julian Penwright": true, "Harry Penwright": true };
