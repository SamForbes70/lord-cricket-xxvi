/**
 * Yarns that are true only some of the time. The section says when; YARN_CONDITIONS in pool-yarns-format.ts spells it out.
 * See pool-yarns-format.ts for how a line is written.
 */
export const YARN_WHEN = {
  "yarn.if.redball": `
#red-explain D: Somebody's asked how you can play for days and not have a winner. | B: What did you tell them? | D: I asked if they'd ever been to a family lunch.
#red-novel B: This is what I love about the long game. It's like a big thick novel. | D: And you've only ever looked at the pictures.
#red-time D: Nobody's in a hurry in a match like this. | B: I'm in a hurry. | D: You're in a hurry for lunch. It's a different clock.
#red-slow-cooker D: A long match is a slow cooker. You put everything in, you walk away, and you try not to keep lifting the lid. | B: I lift the lid. | D: You live in the pot.
#red-sleep B: The hard part of a match like this is sleeping in between. You lie there playing every ball. | D: I did that for years. I took more wickets lying down than I ever did standing up.
#red-guests D: The long game's the only sport where you can go away, get your hair cut, have something to eat, and come back and be told that you've missed nothing and everything.`,
  "yarn.if.limited": `
#lim-long-game B: Limited overs! In and out, no messing about! | D: It's the only time I've ever heard you praise a limit.
#lim-count D: The good thing about counting the overs is that everybody knows when to go home. | B: And the bad thing? | D: You always tell them another story in the car park.
#lim-bowler-hours D: A bowler gets only so many overs in this kind of match. | B: Is that hard? | D: It's like being asked to a party and shown the clock.
#lim-dots D: They call it a dot ball. In this sort of game they're the most valuable thing you can bowl. | B: And they're named after you! | D: I've never charged for it.
#lim-hurry B: The clever ones never look as if they're rushing. | D: No. A chase is like carrying a full cup of tea. You only spill it when you start to run.
#lim-old-game D: When I started, sixty for one after twenty was a flying start. | B: And now? | D: Now it's a letter to the coach.
#lim-crowd-stay B: They don't leave early from these! | D: They did when you batted. | B: That was to get to their cars. I was hitting them.`,
  "yarn.if.wicket": `
#wkt-new-batter-walk D: That's a long walk in for somebody. | B: What did you use to think about, walking out? | D: Whether I'd done up my trousers.
#wkt-next-in B: There's always one in the dressing room now looking for a glove. | D: There's always one sitting on it.
#wkt-huddle D: What do they say in those huddles? | B: Great things! Tactics! | D: In ours it was mostly, has anyone got a tissue.
#wkt-high-five B: We never had high fives. | D: We did once. Somebody lost a contact lens and we never spoke of it again.
#wkt-dressing-mood D: You'll get a quiet dressing room for a minute or two after a wicket goes. | B: And after that? | D: Somebody puts the kettle on, and everyone's an expert.
#wkt-bowler-face D: Do you know what a bowler thinks when one goes down? | B: I'm wonderful! | D: No. Please don't take me off.
#wkt-sit-down B: I used to sit with my pads on and bounce my knee. | D: We knew. It used to come up on the scoreboard. It shook the building.`,
  "yarn.if.quiet": `
#quiet-listen D: It's gone quiet out there. | B: Nothing's happening. | D: Plenty's happening, Barney. It just isn't making a noise about it.
#quiet-bowler-joy D: Some people find this dull. | B: I'm trying to be brave. | D: I'd have this on a loop at home.
#quiet-pressure D: Do you know what builds up when nobody's scoring? | B: Dust? | D: Pressure. | B: And dust.
#quiet-tap B: You can hear a tap dripping somewhere. | D: That's the batting side's patience.
#quiet-count D: I used to count these. You get to six or seven in a row and the batter's eyes start to go a bit round.
#quiet-barney-bat D: How long could you go without a run, Barney? | B: I once went nine balls. | D: What happened? | B: They sent somebody out to see if I was all right.`,
  "yarn.if.break": `
#break-roller H: They'll want the roller. | D: Which one? | H: They'll say heavy. They always say heavy. Then they look at me as if I'm going to argue. | B: Do you? | H: I just look at the pitch, and shake my head, and give them the heavy.
#break-swap D: That's one innings done. | B: So now it's the other lot's turn to find out how hard it was. | D: And they'll be told all about it by the people who found it easy.
#break-pads B: The openers'll be padding up. | D: And the rest'll be telling them it does nothing. | B: And does it? | D: It never does anything, from a sofa.
#break-sandwich B: How long have I got? | D: Long enough for one sandwich. | B: And how long if I run? | D: Long enough to be sorry about two.
#break-scorer D: The scorers get a rest now. | B: What do they do? | D: Sharpen things.
#break-captains-word D: What did you say to your side between innings? | B: I'd say, everybody up, everybody bright. | D: And what did they say? | B: They'd say, have you got the car keys, because you're sitting on my jacket.`,
  "yarn.if.early": `
#early-new-ball D: There's nothing like a new ball. | B: It's shiny! | D: It's a clean page, Barney. And then somebody goes and writes four on it.
#early-settle B: Have you got everything? | D: I've got a pen, some paper and some cotton wool. | B: What's the cotton wool for? | D: I'm sure it'll come to me.
#early-hope D: I love the start of a match. Nobody's done anything wrong yet. | B: I've spilled my tea. | D: Nobody that matters.
#early-watch-hands D: Watch the bowler's hands in the first few. If they're blowing on their fingers, it's cold. If they're wiping them, it's nerves. | B: And if they're waving? | D: Then they've seen their mum.
#early-prediction B: Shall I tell you how this one's going to go? | D: Please don't. You're the only person I know who's been wrong about a replay.`,
  "yarn.if.over": `
#over-pack-up D: That's that, then. | B: I hate this bit. | D: I know you do. Bring your cup. We'll wash up slowly.
#over-lights B: What do you do when you get home after a match? | D: I sit in the car for a minute first. | B: What for? | D: To let it finish.
#over-thanks D: To the people who put the stumps out, and to the people who'll put them away, thank you. | B: And the pie van! | D: And the pie van.
#over-horrie H: Have they gone? | D: They're all off. | H: Good. | B: What happens now? | H: Now I go and tell it that it did very well.
#over-sleep B: I won't sleep now. | D: You slept in the second hour. | B: I was resting my voice! | D: It was the only thing that was.
#over-same-time D: Same again next time? | B: You'll be here? | D: Somebody has to open the window. | B: It's stuck. | D: So are we, Barney.
#over-scorers D: There'll be two scorers somewhere now, adding it all up and hoping that they agree. | B: And if they don't? | D: Then one of them'll say, I'll put the kettle on, and it'll be all right by the time it's boiled.`,
} as const;
